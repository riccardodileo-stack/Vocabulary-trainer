-- Words of the day chosen by the server, so that changing the phone's date gives nothing new
-- and everybody with the same settings gets the same words on the same day.
--
-- bank_words: the built-in list of the app (app/src/content/wordBank.ts), same ids. Data in
--   20261220230100_bank_words_data.sql (upsert, can be re-run). A word added to the list goes
--   in wordBank.ts AND here (the app shows only the ids it knows).
-- daily_batches: the words of each user for each day and language pair (5, at most 3 of them
--   replaced with "I already know it"). The day is the Italian one (Europe/Rome) for everybody.
--
-- The order of the day is the same for everybody with the same pair, level and categories
-- (md5 of day, pair, level, categories, id): each user gets the first 5 of that order he
-- doesn't already know (`p_exclude`: ids in his vocabulary, marked as known, or written the
-- same in the two languages, computed by the app, which has the vocabulary). Once made, the
-- batch of the day doesn't change: other settings count from tomorrow (except an empty batch).

create table if not exists public.bank_words (
  id text primary key check (length(id) between 1 and 80),
  level text not null check (level in ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  topics text[] not null default '{}',
  text jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.bank_words enable row level security;
revoke all on public.bank_words from anon, authenticated;

create table if not exists public.daily_batches (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  source text not null check (source in ('en', 'it', 'es', 'fr', 'de')),
  target text not null check (target in ('en', 'it', 'es', 'fr', 'de')),
  level text not null check (level in ('all', 'beginner', 'intermediate', 'advanced')),
  topics text[] not null default '{}',
  ids text[] not null default '{}',
  replaced int not null default 0 check (replaced between 0 and 3),
  -- The words replaced today: never back the same day
  dropped text[] not null default '{}',
  created_at timestamptz not null default now(),
  primary key (user_id, day, source, target)
);
alter table public.daily_batches enable row level security;
revoke all on public.daily_batches from anon, authenticated;

-- Today, for everybody: the day in Italy
create or replace function public.daily_today()
returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'Europe/Rome')::date
$$;

-- The first p_count words of the shared order of the day, without p_exclude and without words
-- written like one of p_exclude (two concepts with the same word: improve / enhance -> migliorare)
create or replace function public.daily_pick(
  p_day date, p_source text, p_target text, p_level text, p_topics text[], p_exclude text[], p_count int
)
returns text[]
language sql
stable
set search_path = ''
as $$
  with excluded_terms as (
    select lower(trim(split_part(b.text ->> p_source, '/', 1))) as term
    from public.bank_words b where b.id = any (p_exclude)
  ),
  candidates as (
    select b.id,
           lower(trim(split_part(b.text ->> p_source, '/', 1))) as term,
           md5(p_day::text || '|' || p_source || '|' || p_target || '|' || p_level || '|'
               || array_to_string(array(select unnest(p_topics) order by 1), ',') || '|' || b.id) as rank
    from public.bank_words b
    where coalesce(b.text ->> p_source, '') <> '' and coalesce(b.text ->> p_target, '') <> ''
      and not (b.id = any (p_exclude))
      and (cardinality(p_topics) = 0 or b.topics && p_topics)
      and case p_level
            when 'beginner' then b.level in ('A1', 'A2')
            when 'intermediate' then b.level in ('B1', 'B2')
            when 'advanced' then b.level in ('C1', 'C2')
            else true
          end
  ),
  firsts as (
    select distinct on (term) id, rank from candidates
    where term not in (select term from excluded_terms)
    order by term, rank
  )
  select coalesce(array_agg(id order by rank), '{}') from (select id, rank from firsts order by rank limit p_count) chosen
$$;

revoke all on function public.daily_pick(date, text, text, text, text[], text[], int) from public, anon, authenticated;

create or replace function public.daily_batch_json(b public.daily_batches)
returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('day', b.day, 'level', b.level, 'topics', to_jsonb(b.topics), 'ids', to_jsonb(b.ids), 'replaced', b.replaced)
$$;
revoke all on function public.daily_batch_json(public.daily_batches) from public, anon, authenticated;

-- Today's words of the user for a pair: the saved ones, or (first time today, or today's
-- batch empty and the settings changed) new ones with these settings.
create or replace function public.daily_words(p_source text, p_target text, p_level text, p_topics text[], p_exclude text[])
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_day date := public.daily_today();
  v_topics text[] := array(select distinct t from unnest(coalesce(p_topics, '{}')) t order by 1);
  v_batch public.daily_batches;
begin
  if v_user is null then raise exception 'not_signed_in'; end if;
  if p_level not in ('all', 'beginner', 'intermediate', 'advanced') or coalesce(cardinality(p_exclude), 0) > 2000 then
    raise exception 'invalid_request';
  end if;
  perform public.hit_rate_limit('daily_words', 300, interval '1 hour');

  select * into v_batch from public.daily_batches
  where user_id = v_user and day = v_day and source = p_source and target = p_target;

  if found and (cardinality(v_batch.ids) > 0 or (v_batch.level = p_level and v_batch.topics = v_topics)) then
    return public.daily_batch_json(v_batch);
  end if;

  insert into public.daily_batches (user_id, day, source, target, level, topics, ids)
  values (v_user, v_day, p_source, p_target, p_level, v_topics,
          public.daily_pick(v_day, p_source, p_target, p_level, v_topics, coalesce(p_exclude, '{}'), 5))
  on conflict (user_id, day, source, target) do update
    set level = excluded.level, topics = excluded.topics, ids = excluded.ids
  returning * into v_batch;
  return public.daily_batch_json(v_batch);
end;
$$;

-- "I already know it": puts the next word of the shared order (same settings as the batch) in
-- the place of p_id, at most 3 times a day. Without replacements left or words, the batch as it is.
create or replace function public.daily_replace(p_source text, p_target text, p_id text, p_exclude text[])
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_batch public.daily_batches;
  v_next text[];
begin
  if v_user is null then raise exception 'not_signed_in'; end if;
  if coalesce(cardinality(p_exclude), 0) > 2000 then raise exception 'invalid_request'; end if;
  perform public.hit_rate_limit('daily_words', 300, interval '1 hour');

  select * into v_batch from public.daily_batches
  where user_id = v_user and day = public.daily_today() and source = p_source and target = p_target
  for update;
  if not found then raise exception 'no_batch'; end if;
  if v_batch.replaced >= 3 or not (p_id = any (v_batch.ids)) then
    return public.daily_batch_json(v_batch);
  end if;

  v_next := public.daily_pick(v_batch.day, p_source, p_target, v_batch.level, v_batch.topics,
                              coalesce(p_exclude, '{}') || v_batch.ids || v_batch.dropped, 1);
  if cardinality(v_next) = 0 then
    return public.daily_batch_json(v_batch);
  end if;

  update public.daily_batches
    set ids = array_replace(ids, p_id, v_next[1]), replaced = replaced + 1, dropped = dropped || p_id
    where user_id = v_user and day = v_batch.day and source = p_source and target = p_target
    returning * into v_batch;
  return public.daily_batch_json(v_batch);
end;
$$;

revoke all on function public.daily_words(text, text, text, text[], text[]) from public, anon;
revoke all on function public.daily_replace(text, text, text, text[]) from public, anon;
grant execute on function public.daily_words(text, text, text, text[], text[]) to authenticated;
grant execute on function public.daily_replace(text, text, text, text[]) to authenticated;

-- Old batches are of no use: the nightly cleanup keeps the last 7 days
create or replace function public.cleanup_daily_batches()
returns int language sql volatile security definer set search_path = '' as $$
  with gone as (delete from public.daily_batches where day < public.daily_today() - 7 returning 1)
  select count(*)::int from gone
$$;
revoke all on function public.cleanup_daily_batches() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('daily-batches-cleanup', '27 3 * * *', 'select public.cleanup_daily_batches()');
  end if;
end;
$$;
