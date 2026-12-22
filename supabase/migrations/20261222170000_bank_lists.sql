-- Lists of the built-in words. An app doesn't know the words added after it was published: with
-- them among the words of the day it would show fewer than 5. So each word has the number of the
-- list it was added with (LISTS in app/src/content/wordBank.ts), the app says the newest list it
-- knows (p_list) and gets only words up to that. Apps from before this don't send it: list 1.
-- Then run seed/bank_words.sql: it can be run as soon as the new list exists, without waiting
-- for everybody to update.

alter table public.bank_words add column if not exists list int not null default 1 check (list >= 1);

-- New parameter = another function: the old ones go, or a call without p_list would be ambiguous
drop function if exists public.daily_words(text, text, text, text[], text[]);
drop function if exists public.daily_replace(text, text, text, text[]);
drop function if exists public.daily_pick(date, text, text, text, text[], text[], int);

create or replace function public.daily_pick(
  p_day date, p_source text, p_target text, p_level text, p_topics text[], p_exclude text[], p_count int, p_list int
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
      and b.list <= p_list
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
revoke all on function public.daily_pick(date, text, text, text, text[], text[], int, int) from public, anon, authenticated;

create or replace function public.daily_words(p_source text, p_target text, p_level text, p_topics text[], p_exclude text[], p_list int default 1)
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
          public.daily_pick(v_day, p_source, p_target, p_level, v_topics, coalesce(p_exclude, '{}'), 5, coalesce(p_list, 1)))
  on conflict (user_id, day, source, target) do update
    set level = excluded.level, topics = excluded.topics, ids = excluded.ids
  returning * into v_batch;
  return public.daily_batch_json(v_batch);
end;
$$;

create or replace function public.daily_replace(p_source text, p_target text, p_id text, p_exclude text[], p_list int default 1)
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
                              coalesce(p_exclude, '{}') || v_batch.ids || v_batch.dropped, 1, coalesce(p_list, 1));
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

revoke all on function public.daily_words(text, text, text, text[], text[], int) from public, anon;
revoke all on function public.daily_replace(text, text, text, text[], int) from public, anon;
grant execute on function public.daily_words(text, text, text, text[], text[], int) to authenticated;
grant execute on function public.daily_replace(text, text, text, text[], int) to authenticated;
