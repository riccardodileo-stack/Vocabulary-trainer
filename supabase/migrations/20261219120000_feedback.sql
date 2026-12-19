-- Feedback from the app (Settings > Feedback): what the user likes, what they don't like,
-- problems, a 1-5 rating and an optional screenshot. Read in the dashboard (Table Editor >
-- feedback); every new one is also mailed to the team by the Edge Function feedback-mail.
--
-- Written only by submit_feedback (checks and a daily limit); nobody reads the table from the
-- app. Screenshots: private bucket "feedback", in the sender's folder "<user id>/<random>.jpg";
-- the user can only add files there, the team opens them from the dashboard (or the link in
-- the mail, valid 7 days).

create table public.feedback (
  id             uuid primary key default gen_random_uuid(),
  -- Kept when the account is deleted (the feedback stays useful), without who sent it
  user_id        uuid references auth.users (id) on delete set null,
  nickname       text,
  liked          text check (char_length(liked) <= 2000),
  disliked       text check (char_length(disliked) <= 2000),
  problems       text check (char_length(problems) <= 2000),
  rating         smallint check (rating between 1 and 5),
  screenshot_path text,
  -- Where it comes from: app version, platform, system version, phone model, app language
  app_version    text check (char_length(app_version) <= 40),
  platform       text check (char_length(platform) <= 20),
  os_version     text check (char_length(os_version) <= 40),
  device         text check (char_length(device) <= 80),
  ui_language    text check (char_length(ui_language) <= 10),
  created_at     timestamptz not null default now(),
  -- Set by feedback-mail once the mail has left (never mailed twice)
  mailed_at      timestamptz
);

create index feedback_created on public.feedback (created_at desc);
create index feedback_user_day on public.feedback (user_id, created_at);

alter table public.feedback enable row level security;
revoke all on table public.feedback from anon, authenticated;

-- ── Screenshots ──────────────────────────────────────────────────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('feedback', 'feedback', false, 3145728, array['image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "feedback: owner uploads"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'feedback' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ── Sending ──────────────────────────────────────────────────────────────

/** At most this many feedbacks per user per day. */
create or replace function public.feedback_daily_limit()
returns integer
language sql
immutable
set search_path = ''
as $$ select 10 $$;

create or replace function public.submit_feedback(
  p_liked text,
  p_disliked text,
  p_problems text,
  p_rating integer,
  p_screenshot text,
  p_context jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  liked text := nullif(btrim(coalesce(p_liked, '')), '');
  disliked text := nullif(btrim(coalesce(p_disliked, '')), '');
  problems text := nullif(btrim(coalesce(p_problems, '')), '');
  ctx jsonb := case when jsonb_typeof(p_context) = 'object' then p_context else '{}'::jsonb end;
  new_id uuid;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  if liked is null and disliked is null and problems is null and p_rating is null and p_screenshot is null then
    raise exception 'empty_feedback';
  end if;
  if p_rating is not null and p_rating not between 1 and 5 then
    raise exception 'invalid_feedback';
  end if;
  if char_length(coalesce(liked, '')) > 2000 or char_length(coalesce(disliked, '')) > 2000
     or char_length(coalesce(problems, '')) > 2000 then
    raise exception 'invalid_feedback';
  end if;
  -- Only a file in the sender's own folder of the bucket
  if p_screenshot is not null and (
       p_screenshot !~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]{1,64}\.(jpg|png)$'
       or split_part(p_screenshot, '/', 1) <> me::text) then
    raise exception 'invalid_feedback';
  end if;
  if (select count(*) from public.feedback
       where user_id = me and created_at > now() - interval '1 day') >= public.feedback_daily_limit() then
    raise exception 'too_many_feedback';
  end if;

  insert into public.feedback (user_id, nickname, liked, disliked, problems, rating, screenshot_path,
                               app_version, platform, os_version, device, ui_language)
  values (
    me,
    (select nickname from public.profiles where id = me),
    liked, disliked, problems, p_rating, p_screenshot,
    left(ctx ->> 'appVersion', 40),
    left(ctx ->> 'platform', 20),
    left(ctx ->> 'osVersion', 40),
    left(ctx ->> 'device', 80),
    left(ctx ->> 'uiLanguage', 10)
  )
  returning id into new_id;
  return new_id;
end;
$$;

revoke all on function public.submit_feedback(text, text, text, integer, text, jsonb) from public, anon;
grant execute on function public.submit_feedback(text, text, text, integer, text, jsonb) to authenticated;
revoke all on function public.feedback_daily_limit() from public, anon, authenticated;
