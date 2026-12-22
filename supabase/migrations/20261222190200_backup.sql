-- Reading everything for the backup (Edge Function `backup`, called every week by
-- scripts/backup/backup.mjs on a computer of the team). Only for the service role.
-- Left out: meaning_topics (408,000 rows that come from scripts/load_wiktionary.py and don't
-- change; the script saves them on request), counters and lists of the day, which are of no use later.
-- Of auth.users only what is needed to give the accounts back: no passwords, no codes, no sessions.

create or replace function public.backup_tables()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with recursive tables as (
    select c.oid, c.relname::text as name from pg_catalog.pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
      and c.relname not in ('rate_events', 'daily_batches', 'model_usage')
  ),
  -- Tables a table refers to come first, so the backup can be loaded in this order
  depth(oid, d) as (
    select oid, 0 from tables
    union
    select f.conrelid, depth.d + 1 from depth
    join pg_catalog.pg_constraint f on f.confrelid = depth.oid and f.contype = 'f' and f.conrelid <> f.confrelid
    where depth.d < 20
  )
  select jsonb_agg(jsonb_build_object(
           'name', t.name,
           'columns', (select jsonb_agg(a.attname order by a.attnum) from pg_catalog.pg_attribute a
                       where a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped and a.attgenerated = '')
         ) order by (select max(d) from depth where depth.oid = t.oid), t.name)
  from tables t
$$;

create or replace function public.backup_rows(p_table text, p_offset integer, p_limit integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_order text;
  v_rows jsonb;
begin
  if p_limit not between 1 and 20000 or p_offset < 0 then raise exception 'invalid_request'; end if;
  if p_table = 'auth.users' then
    select coalesce(jsonb_agg(to_jsonb(x)), '[]') into v_rows from (
      select id, instance_id, aud, role, email, email_confirmed_at, is_anonymous, raw_app_meta_data, raw_user_meta_data,
             banned_until, last_sign_in_at, created_at, updated_at
      from auth.users order by id offset p_offset limit p_limit) x;
    return v_rows;
  elsif p_table = 'auth.identities' then
    select coalesce(jsonb_agg(to_jsonb(x)), '[]') into v_rows from (
      select id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
      from auth.identities order by id offset p_offset limit p_limit) x;
    return v_rows;
  end if;
  if not exists (select 1 from pg_catalog.pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and relname = p_table) then
    raise exception 'invalid_request';
  end if;
  -- By primary key, so the pages don't overlap
  select string_agg(format('%I', a.attname), ', ' order by a.attnum) into v_order
  from pg_catalog.pg_index i join pg_catalog.pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey)
  where i.indrelid = format('public.%I', p_table)::regclass and i.indisprimary;
  execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from (select * from public.%I order by %s offset $1 limit $2) x',
                 p_table, coalesce(v_order, 'ctid'))
    into v_rows using p_offset, p_limit;
  return v_rows;
end;
$$;
revoke all on function public.backup_tables() from public, anon, authenticated;
revoke all on function public.backup_rows(text, integer, integer) from public, anon, authenticated;
grant execute on function public.backup_tables() to service_role;
grant execute on function public.backup_rows(text, integer, integer) to service_role;
