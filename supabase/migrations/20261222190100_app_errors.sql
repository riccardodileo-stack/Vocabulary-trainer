-- Errors of the app on the users' phones, and how the nightly jobs went: before, nobody knew
-- about them. No user is saved with an error: only what broke, where, on which version. The same
-- error is one row with a counter. The function `cleanup` mails the team every night when there
-- are new ones, and when a part of the cleanup fails.

create table if not exists public.app_errors (
  id text primary key,
  message text not null,
  place text not null default '',
  stack text,
  fatal boolean not null default false,
  count integer not null default 1,
  -- App version, update, system: of the last time
  context jsonb not null default '{}',
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  mailed_at timestamptz
);
alter table public.app_errors enable row level security;
revoke all on public.app_errors from anon, authenticated;
grant select, insert, update, delete on public.app_errors to service_role;

create or replace function public.report_app_error(p_error jsonb)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_message text := left(coalesce(nullif(trim(p_error ->> 'message'), ''), '?'), 300);
  v_place text := left(coalesce(p_error ->> 'place', ''), 200);
begin
  -- With an account only (guests too), so the limit counts
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if jsonb_typeof(p_error) <> 'object' then raise exception 'invalid_request'; end if;
  perform public.hit_rate_limit('app_error', 20, interval '1 hour');

  -- Numbers don't make a different error ("index 3 out of range" / "index 7 out of range")
  insert into public.app_errors as e (id, message, place, stack, fatal, context)
  values (
    md5(regexp_replace(v_message, '[0-9]+', '#', 'g') || '|' || v_place),
    v_message, v_place, left(p_error ->> 'stack', 4000), coalesce((p_error ->> 'fatal')::boolean, false),
    jsonb_build_object(
      'appVersion', left(p_error ->> 'appVersion', 40), 'update', left(p_error ->> 'update', 60),
      'platform', left(p_error ->> 'platform', 20), 'osVersion', left(p_error ->> 'osVersion', 40))
  )
  on conflict (id) do update
    set count = e.count + 1, last_seen = now(), stack = excluded.stack, context = excluded.context,
        fatal = e.fatal or excluded.fatal;
end;
$$;
revoke all on function public.report_app_error(jsonb) from public, anon;
grant execute on function public.report_app_error(jsonb) to authenticated;

-- One row per run of a nightly job
create table if not exists public.job_runs (
  id bigint generated always as identity primary key,
  job text not null,
  ok boolean not null,
  details jsonb not null default '{}',
  at timestamptz not null default now()
);
alter table public.job_runs enable row level security;
revoke all on public.job_runs from anon, authenticated;
grant select, insert, delete on public.job_runs to service_role;

-- Errors not seen for 90 days and runs older than 90 days go away
create or replace function public.purge_logs()
returns void language sql volatile security definer set search_path = '' as $$
  delete from public.app_errors where last_seen < now() - interval '90 days';
  delete from public.job_runs where at < now() - interval '90 days';
$$;
revoke all on function public.purge_logs() from public, anon, authenticated;
grant execute on function public.purge_logs() to service_role;

-- Missing indexes on references to users and reports: deleting an account looked at whole tables
create index if not exists challenges_turn on public.challenges (turn);
create index if not exists challenges_winner on public.challenges (winner);
create index if not exists challenge_rounds_creator on public.challenge_rounds (creator);
create index if not exists challenge_plays_player on public.challenge_plays (player);
create index if not exists reports_reporter on public.reports (reporter);
create index if not exists reports_reported on public.reports (reported);
create index if not exists moderation_strikes_report on public.moderation_strikes (report_id);
create index if not exists content_reports_reporter on public.content_reports (reporter);
