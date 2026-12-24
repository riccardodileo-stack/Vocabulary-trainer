-- Small closures after the security check of 24/12/2026. Nothing changes for who uses the app.

-- ---------------------------------------------------------------------------------------------
-- 1. finish_challenge_round: here the app itself said whether a written answer was right, so a changed
--    app could always win. Since 20/12 the rounds end through the Edge Function finish-round, which
--    checks the answers and calls finish_challenge_round_as: the old door is closed.

revoke execute on function public.finish_challenge_round(uuid, integer, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- 2. The first tables were created with every right for the roles of the app; the rules (RLS) already
--    refuse any writing, but a rule added by mistake one day would open them. Only reading is left.

do $$
declare
  t text;
begin
  foreach t in array array['profiles', 'friendships', 'streaks', 'profile_stats', 'challenges', 'challenge_rounds',
                           'challenge_plays', 'challenge_rewards', 'meaning_topics'] loop
    execute format('revoke insert, update, delete, truncate, references, trigger on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------------------------
-- 3. profiles: read directly only one's own (the app does only that). Before, a request sent and not
--    answered yet was enough to read the whole row of the other, friend code included. The data of
--    friends come from my_friends, friend_profile and challenge_detail, which give what is needed.

drop policy if exists "own profile and friends" on public.profiles;
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- 4. The questions of a round are written by the phone of who creates it: a changed app could send some
--    that the other can't play, and win when the time runs out. Their shape is checked when saved.

create or replace function public.challenge_questions_ok(p_questions jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(p_questions) = 'array' and not exists (
    select 1 from jsonb_array_elements(case when jsonb_typeof(p_questions) = 'array' then p_questions else '[]' end) q
     where jsonb_typeof(q) is distinct from 'object'
        -- "is not true": a missing field gives null, and null must count as wrong
        or (
          (jsonb_typeof(q -> 'bank') = 'string' and length(q ->> 'bank') between 1 and 80)
          or (jsonb_typeof(q -> 'term') = 'string' and btrim(q ->> 'term') <> ''
              and jsonb_typeof(q -> 'meanings') = 'array' and jsonb_array_length(q -> 'meanings') >= 1
              and not jsonb_path_exists(q, '$.meanings[*] ? (@.type() != "string")'))
        ) is not true
        or (q ? 'options' and (
          jsonb_typeof(q -> 'options') = 'array' and jsonb_array_length(q -> 'options') between 2 and 6
          and not jsonb_path_exists(q, '$.options[*] ? (@.type() != "string")')
          -- One of the options must be right
          and case when q ? 'bank' then (q -> 'options') ? (q ->> 'bank')
              else exists (
                select 1 from jsonb_array_elements_text(q -> 'meanings') m, regexp_split_to_table(m, '\s*/\s*') part,
                              jsonb_array_elements_text(q -> 'options') o
                 where lower(btrim(part)) = lower(btrim(o)))
              end) is not true)
        or (q ? 'example' and jsonb_typeof(q -> 'example') is distinct from 'string')
  );
$$;

create or replace function public.check_challenge_questions()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not public.challenge_questions_ok(new.questions) then
    raise exception 'invalid_round';
  end if;
  return new;
end;
$$;

revoke all on function public.challenge_questions_ok(jsonb) from public, anon, authenticated;
revoke all on function public.check_challenge_questions() from public, anon, authenticated;

drop trigger if exists challenge_rounds_check on public.challenge_rounds;
create trigger challenge_rounds_check before insert on public.challenge_rounds
  for each row execute function public.check_challenge_questions();

-- ---------------------------------------------------------------------------------------------
-- 5. sync_words, as before (20261214180000_words_sync.sql) with two changes: a word the table refuses no
--    longer stops all the others, and a vocabulary also has a limit in weight.

create or replace function public.sync_words(p_changes jsonb, p_since timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  item jsonb;
  rows jsonb;
  last_seen timestamptz;
  page integer := 1000;
  total integer;
  bytes bigint;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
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

  select count(*) filter (where not deleted), coalesce(sum(pg_column_size(data)), 0) into total, bytes
    from public.words where user_id = me;
  -- Also in weight (as saved, compressed): 10,000 words full of text would fill the database
  if total > public.words_limit() or bytes > 20 * 1024 * 1024 then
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

-- ---------------------------------------------------------------------------------------------
-- 6. block_user: blocking cancelled the challenges in progress, so who was losing could avoid the defeat.
--    Now it counts as leaving them (leave_challenge): lost if the friend had accepted, otherwise withdrawn.

create or replace function public.block_user(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v_id uuid;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  if p_user is null or p_user = me or not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'invalid_user';
  end if;
  -- A challenge whose time has already run out is closed first, with its own result
  perform public.challenge_expire(me);
  for v_id in
    select id from public.challenges
     where status = 'active'
       and ((challenger = me and opponent = p_user) or (challenger = p_user and opponent = me))
  loop
    perform public.leave_challenge(v_id);
  end loop;
  insert into public.user_blocks (blocker, blocked) values (me, p_user) on conflict do nothing;
  delete from public.friendships
   where (requester = me and addressee = p_user) or (requester = p_user and addressee = me);
end;
$$;
