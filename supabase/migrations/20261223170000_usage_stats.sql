-- Anonymous usage statistics: how often people come back, how long they stay, what they do.
-- No user_id: an install is a random code made by the app only for this. Only counts of a few
-- actions, no words or texts. Raw data go away after 6 months.
-- To read it (dashboard only): views usage_daily, usage_retention, usage_frequency, usage_actions.

create table public.usage_installs (
  anon_id   uuid primary key,
  first_day date not null,
  last_day  date not null
);

create table public.usage_sessions (
  id          uuid primary key,
  anon_id     uuid not null references public.usage_installs (anon_id) on delete cascade,
  started_at  timestamptz not null,
  -- Italian day of the start
  day         date not null,
  seconds     integer not null check (seconds between 0 and 86400),
  actions     jsonb not null default '{}',
  platform    text,
  app_version text,
  -- 'free' or 'premium' when the session happened
  plan        text not null default 'free' check (plan in ('free', 'premium'))
);
create index usage_sessions_anon on public.usage_sessions (anon_id);
create index usage_sessions_day on public.usage_sessions (day);

alter table public.usage_installs enable row level security;
alter table public.usage_sessions enable row level security;
revoke all on public.usage_installs, public.usage_sessions from anon, authenticated;

create or replace function public.report_usage(p_usage jsonb)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uuid_re constant text := '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$';
  v_anon uuid;
  s jsonb;
  v_start timestamptz;
  v_day date;
  v_actions jsonb;
begin
  -- An account is needed only for the limit: it is not saved with the data
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if jsonb_typeof(p_usage) is distinct from 'object'
     or coalesce(p_usage ->> 'anon', '') !~ uuid_re
     or jsonb_typeof(p_usage -> 'sessions') is distinct from 'array'
     or jsonb_array_length(p_usage -> 'sessions') > 60 then
    raise exception 'invalid_request';
  end if;
  perform public.hit_rate_limit('usage', 200, interval '1 hour');
  v_anon := (p_usage ->> 'anon')::uuid;

  for s in select * from jsonb_array_elements(p_usage -> 'sessions') loop
    if coalesce(s ->> 'id', '') !~ uuid_re
       or coalesce(s ->> 'startedAt', '') !~ '^\d{13}$'
       or coalesce(s ->> 'seconds', '') !~ '^\d{1,5}$' then
      continue;
    end if;
    v_start := to_timestamp((s ->> 'startedAt')::bigint / 1000.0);
    if v_start > now() + interval '1 day' or v_start < now() - interval '30 days' then continue; end if;
    v_day := (v_start at time zone 'Europe/Rome')::date;
    -- Known actions with a reasonable number only
    select coalesce(jsonb_object_agg(a.key, a.value::int), '{}') into v_actions
      from jsonb_each_text(case when jsonb_typeof(s -> 'actions') = 'object' then s -> 'actions' else '{}' end) a
     where a.key in ('quiz', 'choice', 'quiz_done', 'challenge_play', 'add_word', 'words', 'friends', 'streak', 'medals')
       and a.value ~ '^\d{1,4}$';

    insert into public.usage_installs as i (anon_id, first_day, last_day)
    values (v_anon, v_day, v_day)
    on conflict (anon_id) do update
      set first_day = least(i.first_day, excluded.first_day), last_day = greatest(i.last_day, excluded.last_day);

    insert into public.usage_sessions as u
      (id, anon_id, started_at, day, seconds, actions, platform, app_version, plan)
    values (
      (s ->> 'id')::uuid, v_anon, v_start, v_day, least((s ->> 'seconds')::int, 86400), v_actions,
      left(p_usage ->> 'platform', 20), left(p_usage ->> 'appVersion', 40),
      case when p_usage ->> 'plan' = 'premium' then 'premium' else 'free' end
    )
    -- The open session is sent again as it grows
    on conflict (id) do update
      set seconds = greatest(u.seconds, excluded.seconds), actions = excluded.actions
      where u.anon_id = excluded.anon_id;
  end loop;
end;
$$;
revoke all on function public.report_usage(jsonb) from public, anon;
grant execute on function public.report_usage(jsonb) to authenticated;

-- People, sessions and minutes of each day
create view public.usage_daily with (security_invoker = true) as
  select day, plan,
         count(distinct anon_id) as users,
         count(*) as sessions,
         round(avg(seconds) / 60.0, 1) as minutes_per_session,
         round(sum(seconds) / 60.0 / count(distinct anon_id), 1) as minutes_per_user
    from public.usage_sessions
   group by day, plan
   order by day desc, plan;

-- Of the people first seen in a week, how many opened the app 1, 7 and 30 days later.
-- Only who had the time to get there counts; empty = nobody yet.
create view public.usage_retention with (security_invoker = true) as
  with back as (
    select i.anon_id, i.first_day, n.days,
           exists (select 1 from public.usage_sessions s
                    where s.anon_id = i.anon_id and s.day = i.first_day + n.days) as returned
      from public.usage_installs i
     cross join (values (1), (7), (30)) as n (days)
     where i.first_day + n.days < (now() at time zone 'Europe/Rome')::date
  )
  select date_trunc('week', first_day)::date as week,
         count(distinct anon_id) as users,
         round(100.0 * avg(returned::int) filter (where days = 1)) as day1_pct,
         round(100.0 * avg(returned::int) filter (where days = 7)) as day7_pct,
         round(100.0 * avg(returned::int) filter (where days = 30)) as day30_pct
    from back
   group by 1
   order by 1 desc;

-- Every how many days people come back (days with at least one session, last 90)
create view public.usage_frequency with (security_invoker = true) as
  with days as (
    select distinct anon_id, plan, day from public.usage_sessions
     where day > (now() at time zone 'Europe/Rome')::date - 90
  ), gaps as (
    select anon_id, plan, day - lag(day) over (partition by anon_id order by day) as gap from days
  )
  select plan,
         count(distinct anon_id) as users_who_returned,
         round(avg(gap), 1) as average_days_between,
         percentile_cont(0.5) within group (order by gap) as median_days_between
    from gaps
   where gap is not null
   group by plan;

-- What is done most, last 30 days
create view public.usage_actions with (security_invoker = true) as
  select s.plan, a.key as action, sum(a.value::int) as times, count(distinct s.anon_id) as users
    from public.usage_sessions s
   cross join lateral jsonb_each_text(s.actions) a
   where s.day > (now() at time zone 'Europe/Rome')::date - 30
   group by s.plan, a.key
   order by s.plan, times desc;

revoke all on public.usage_daily, public.usage_retention, public.usage_frequency, public.usage_actions
  from anon, authenticated;

-- The nightly cleanup also drops usage data older than 6 months
create or replace function public.purge_logs()
returns void language sql volatile security definer set search_path = '' as $$
  delete from public.app_errors where last_seen < now() - interval '90 days';
  delete from public.job_runs where at < now() - interval '90 days';
  delete from public.usage_sessions where started_at < now() - interval '180 days';
  delete from public.usage_installs where last_day < (now() - interval '180 days')::date;
$$;
