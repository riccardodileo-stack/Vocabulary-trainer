-- Which version of the app each user has: one row per phone and update, with the first and the
-- last time it was opened. Sent by the app when it opens (report_app_version). To know who still
-- has an old version and since when somebody has the new one. The app can't know when an update was
-- downloaded: the first opening is the closest thing.
-- To read it: view `versions_in_use` (dashboard only).

create table public.app_versions (
  user_id         uuid not null references auth.users (id) on delete cascade,
  -- A random number made by the app on that phone, not an identifier of the phone
  install_id      uuid not null,
  -- Id of the update published with EAS; 'embedded' = the version inside the build
  update_id       text not null check (char_length(update_id) between 1 and 64),
  published_at    timestamptz,
  app_version     text check (char_length(app_version) <= 40),
  platform        text check (char_length(platform) <= 20),
  os_version      text check (char_length(os_version) <= 40),
  first_opened_at timestamptz not null default now(),
  last_opened_at  timestamptz not null default now(),
  primary key (user_id, install_id, update_id)
);
alter table public.app_versions enable row level security;
revoke all on public.app_versions from anon, authenticated;

create or replace function public.report_app_version(p_version jsonb)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if jsonb_typeof(p_version) is distinct from 'object'
     or coalesce(p_version ->> 'install', '') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
    raise exception 'invalid_request';
  end if;
  perform public.hit_rate_limit('app_version', 30, interval '1 hour');

  insert into public.app_versions as v
    (user_id, install_id, update_id, published_at, app_version, platform, os_version)
  values (
    me,
    (p_version ->> 'install')::uuid,
    left(coalesce(nullif(p_version ->> 'update', ''), 'embedded'), 64),
    case when p_version ->> 'publishedAt' ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$' then (p_version ->> 'publishedAt')::timestamptz end,
    left(p_version ->> 'appVersion', 40),
    left(p_version ->> 'platform', 20),
    left(p_version ->> 'osVersion', 40)
  )
  on conflict (user_id, install_id, update_id) do update
    set last_opened_at = now(), app_version = excluded.app_version,
        platform = excluded.platform, os_version = excluded.os_version;

  -- Not opened for six months: no longer needed
  delete from public.app_versions where last_opened_at < now() - interval '180 days';
end;
$$;
revoke all on function public.report_app_version(jsonb) from public, anon;
grant execute on function public.report_app_version(jsonb) to authenticated;

-- One row per phone, with the version opened last. up_to_date: it is the latest published among
-- the ones seen on that platform. Italian time.
create view public.versions_in_use with (security_invoker = true) as
  select p.nickname,
         v.platform,
         v.os_version,
         v.published_at at time zone 'Europe/Rome' as published,
         v.first_opened_at at time zone 'Europe/Rome' as first_opened,
         v.last_opened_at at time zone 'Europe/Rome' as last_opened,
         v.published_at is not distinct from
           (select max(o.published_at) from public.app_versions o where o.platform = v.platform) as up_to_date,
         v.update_id,
         v.user_id
    from (select distinct on (user_id, install_id) * from public.app_versions
           order by user_id, install_id, last_opened_at desc) v
    left join public.profiles p on p.id = v.user_id
   order by v.last_opened_at desc;
revoke all on public.versions_in_use from anon, authenticated;
