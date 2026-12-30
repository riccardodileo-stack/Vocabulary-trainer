-- Before the release (28/12/2026): the debug doors are closed, and nobody can fill the database, the
-- storage or the mailbox of the project, or show numbers that can't be true. Nothing changes for who
-- uses the app.

-- ---------------------------------------------------------------------------------------------
-- 1. Challenges without tokens were an option for testing that anyone could switch on. The column
--    stays (the functions read it), always false: only the team could change it, from the dashboard.

drop function if exists public.set_challenge_unlimited(boolean);
update public.challenge_rewards set unlimited = false where unlimited;

-- ---------------------------------------------------------------------------------------------
-- 2. The streak is worked out by the phone: a changed app could write any number.

alter table public.streaks add column if not exists head_start integer not null default 0 check (head_start between 0 and 2000);
-- Who trained before the accounts existed keeps the record
update public.streaks s
   set head_start = least(2000, greatest(0, s.best_streak - (current_date - u.created_at::date + 2)))
  from auth.users u
 where u.id = s.user_id;

create or replace function public.save_streak(p_current integer, p_best integer, p_saves integer, p_earned integer, p_used integer, p_last_day date, p_as_of date)
 RETURNS streaks
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  me uuid := auth.uid();
  result public.streaks;
  most integer;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  if not exists (select 1 from public.profiles where id = me) then
    raise exception 'no_profile';
  end if;
  -- The phone's day can be ahead of the server's (time zones), not more than that
  if p_as_of is null or p_as_of > current_date + 1 or (p_last_day is not null and p_last_day > p_as_of) then
    raise exception 'invalid_streak';
  end if;
  if p_current < 0 or p_best < p_current or p_saves not between 0 and 2
     or p_earned < 0 or p_used < 0 or p_used > p_earned then
    raise exception 'invalid_streak';
  end if;

  -- A day of training adds one: a streak can't be longer than the account is old (2 days of margin for
  -- the time zones; head_start = the days trained before the account existed). Cut, not refused: the
  -- phone of an honest user never gets here
  select current_date - u.created_at::date + 2 + coalesce((select k.head_start from public.streaks k where k.user_id = me), 0)
    into most from auth.users u where u.id = me;
  p_current := least(p_current, most);
  p_best := least(p_best, most);

  insert into public.streaks as s
    (user_id, current_streak, best_streak, saves, saves_earned, saves_used, last_training_day, as_of, updated_at)
  values (me, p_current, p_best, p_saves, p_earned, p_used, p_last_day, p_as_of, now())
  on conflict (user_id) do update
    set current_streak = excluded.current_streak,
        best_streak = greatest(s.best_streak, excluded.best_streak),
        saves = excluded.saves,
        saves_earned = excluded.saves_earned,
        saves_used = excluded.saves_used,
        last_training_day = excluded.last_training_day,
        as_of = excluded.as_of,
        updated_at = now()
  returning * into result;
  return result;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- 3. The vocabulary: the rows of deleted words had no limit (millions of empty ones would have filled
--    the database), and neither had the calls.

create or replace function public.sync_words(p_changes jsonb, p_since timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  me uuid := auth.uid();
  item jsonb;
  rows jsonb;
  last_seen timestamptz;
  page integer := 1000;
  total integer;
  saved integer;
  bytes bigint;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  -- Far above any real use (one call every 4 seconds)
  perform public.hit_rate_limit('sync_words', 900, interval '1 hour');
  if jsonb_typeof(coalesce(p_changes, '[]'::jsonb)) is distinct from 'array' or jsonb_array_length(coalesce(p_changes, '[]'::jsonb)) > 500 then
    raise exception 'invalid_words';
  end if;

  for item in select * from jsonb_array_elements(coalesce(p_changes, '[]'::jsonb)) loop
    if jsonb_typeof(item) is distinct from 'object'
       or jsonb_typeof(item -> 'id') is distinct from 'string'
       or jsonb_typeof(item -> 'source') is distinct from 'string'
       or jsonb_typeof(item -> 'target') is distinct from 'string'
       or jsonb_typeof(item -> 'data') is distinct from 'object'
       or jsonb_typeof(item -> 'updated_at') is distinct from 'string' then
      raise exception 'invalid_words';
    end if;
    begin
      insert into public.words as w (user_id, id, source, target, data, updated_at, deleted, server_updated_at)
      values (
        me,
        item ->> 'id',
        item ->> 'source',
        item ->> 'target',
        item -> 'data',
        -- A phone with its clock in the future can't win forever
        least((item ->> 'updated_at')::timestamptz, now() + interval '1 day'),
        coalesce((item ->> 'deleted')::boolean, false),
        clock_timestamp()
      )
      on conflict (user_id, id) do update
        set source = excluded.source,
            target = excluded.target,
            data = excluded.data,
            updated_at = excluded.updated_at,
            deleted = excluded.deleted,
            server_updated_at = clock_timestamp()
        where w.updated_at < excluded.updated_at;
    exception when check_violation then
      -- One word too big for the table: it stays on the phone only, the others are saved
      null;
    end;
  end loop;

  select count(*) filter (where not deleted), count(*), coalesce(sum(pg_column_size(data)), 0) into total, saved, bytes
    from public.words where user_id = me;
  -- Also in weight (as saved, compressed): 10,000 words full of text would fill the database
  -- and the rows of deleted words, which weigh almost nothing, are counted too
  if total > public.words_limit() or saved > 3 * public.words_limit() or bytes > 20 * 1024 * 1024 then
    raise exception 'too_many_words';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', x.id, 'data', x.data, 'updated_at', x.updated_at, 'deleted', x.deleted
         ) order by x.server_updated_at), '[]'::jsonb),
         max(x.server_updated_at)
    into rows, last_seen
    from (
      select id, data, updated_at, deleted, server_updated_at
        from public.words
       where user_id = me and (p_since is null or server_updated_at > p_since)
       order by server_updated_at
       limit page
    ) x;

  return jsonb_build_object(
    'cursor', coalesce(last_seen, p_since, now()),
    'more', jsonb_array_length(rows) = page,
    'words', rows
  );
end;
$$;

-- The categories chosen for the words of the day are saved too
alter table public.daily_batches drop constraint if exists daily_batches_topics_short;
alter table public.daily_batches add constraint daily_batches_topics_short
  check (cardinality(topics) <= 20 and octet_length(array_to_string(topics, ',')) <= 400);

-- ---------------------------------------------------------------------------------------------
-- 4. Challenges: with two calls at the same moment the opponent could pay two tokens for the same
--    challenge, and two friends could have two challenges open.

create or replace function public.start_challenge_round(p_challenge uuid, p_n integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  me uuid := auth.uid();
  c public.challenges;
  r public.challenge_rounds;
  play public.challenge_plays;
  wallet public.challenge_rewards;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  perform public.challenge_expire(me);
  -- Locked: two calls at once (a double tap, a retry) would make the opponent pay two tokens
  select * into c from public.challenges where id = p_challenge and me in (challenger, opponent) for update;
  if not found or c.status <> 'active' or c.turn <> me then
    raise exception 'not_your_turn';
  end if;
  select * into r from public.challenge_rounds where challenge_id = c.id and n = p_n;
  if not found then
    raise exception 'invalid_round';
  end if;
  -- Accepting costs a token: the opponent pays when opening round 1 the first time (not when
  -- reopening it). Without tokens: no_tokens, the
  -- challenge waits (and expires after 48 hours, giving the challenger's token back).
  if me = c.opponent and p_n = 1
     and not exists (select 1 from public.challenge_plays where challenge_id = c.id and n = 1 and player = me) then
    wallet := public.challenge_refill(me);
    if not wallet.unlimited then
      if wallet.tokens < 1 then
        raise exception 'no_tokens';
      end if;
      update public.challenge_rewards
         set tokens = tokens - 1,
             token_from = case when tokens >= 5 then now() else token_from end
       where user_id = me;
    end if;
  end if;
  insert into public.challenge_plays (challenge_id, n, player) values (c.id, p_n, me)
  on conflict do nothing;
  select * into play from public.challenge_plays where challenge_id = c.id and n = p_n and player = me;
  if play.finished_at is not null then
    raise exception 'invalid_round';
  end if;
  return jsonb_build_object(
    'n', r.n,
    'topic', r.topic,
    'questions', r.questions,
    'started_at', play.started_at,
    'settings', c.settings
  );
end;
$$;

create unique index if not exists challenges_one_active
  on public.challenges (least(challenger, opponent), greatest(challenger, opponent)) where status = 'active';

-- ---------------------------------------------------------------------------------------------
-- 5. Files: each user has his own folder, but could fill it without end. The app keeps one photo and
--    sends JPEGs of about 60 KB; the files nobody uses go away every night (orphan_files), the
--    screenshots stay with their feedback (10 a day).

update storage.buckets set file_size_limit = 524288, allowed_mime_types = array['image/jpeg'] where id = 'avatars';

create or replace function public.has_room_for_file(p_bucket text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and (
    select count(*) from storage.objects o
     where o.bucket_id = p_bucket and o.name like auth.uid()::text || '/%'
       and (p_bucket = 'avatars' or o.created_at > now() - interval '1 day')
  ) < case when p_bucket = 'avatars' then 10 else 20 end;
$$;
revoke all on function public.has_room_for_file(text) from public, anon;
grant execute on function public.has_room_for_file(text) to authenticated;

drop policy if exists "avatars: owner uploads" on storage.objects;
create policy "avatars: owner uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text and public.has_room_for_file('avatars'));
drop policy if exists "feedback: owner uploads" on storage.objects;
create policy "feedback: owner uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'feedback' and (storage.foldername(name))[1] = (select auth.uid())::text and public.has_room_for_file('feedback'));

-- ---------------------------------------------------------------------------------------------
-- 6. The app reads directly only its own profile: everything else goes through the functions. The other
--    tables could be read too, each with its rule; meaning_topics by anyone, whole (77 MB a time: enough
--    downloads and the project runs out of its monthly traffic).

drop policy if exists "meaning_topics are readable by everyone" on public.meaning_topics;
revoke select on all tables in schema public from anon, authenticated;
grant select on public.profiles to authenticated;
-- A new table is closed until someone opens it on purpose
alter default privileges in schema public revoke all on tables from anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- 7. Nobody can pass for the team in a nick (whole words: "echo_support" no, "echoes" yes).

insert into public.blocked_words (word, whole_only) values
  ('shiningbulbs', false), ('wordkeeper', false),
  ('echo', true), ('admin', true), ('administrator', true), ('amministratore', true), ('moderator', true), ('moderatore', true),
  ('support', true), ('supporto', true), ('assistenza', true), ('staff', true), ('official', true), ('ufficiale', true), ('system', true)
on conflict (word) do nothing;

-- ---------------------------------------------------------------------------------------------
-- 8. For the nightly mail: how full the database is, and the reports whose mail was not sent (the
--    function feedback-mail stops at a number of mails a day, see there).

create or replace function public.project_health()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'database_mb', (select round(sum(pg_database_size(d.datname)) / 1024 / 1024) from pg_catalog.pg_database d),
    'files_mb', (select round(coalesce(sum((o.metadata ->> 'size')::bigint), 0) / 1024 / 1024) from storage.objects o),
    'not_mailed', (select count(*) from public.feedback where mailed_at is null and created_at > now() - interval '1 day')
      + (select count(*) from public.reports where mailed_at is null and created_at > now() - interval '1 day')
      + (select count(*) from public.content_reports where mailed_at is null and created_at > now() - interval '1 day')
  );
$$;
revoke all on function public.project_health() from public, anon, authenticated;
grant execute on function public.project_health() to service_role;
