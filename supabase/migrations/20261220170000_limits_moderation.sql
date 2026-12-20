-- Limits against abuse (spam, scripts) and moderation of profile photos.
--
-- 1. rate_events + hit_rate_limit: per-user counters; over the limit the function raises
--    'rate_limited'. Limits: 30 friend requests a day (by code or nickname), 300 nickname
--    searches an hour (the app searches at every letter typed: about 60 nicknames), 5 nickname
--    changes and 10 profile photos a day. Old events are deleted after 2 days.
-- 2. Moderation (done by the team from the SQL editor, after a report):
--      select public.admin_remove_photo('<user id>', '<report id or null>');
--    takes the photo off the profile, records a strike and tells the user in the app; at the
--    second photo strike the account is suspended (auth ban: they can no longer sign in, and
--    nobody finds them). The answer says which file to delete in Storage → avatars.
--      select public.admin_unsuspend('<user id>');   -- gives the account back
--    Suspended users are hidden from the nickname search.

-- ── 1. Rate limits ──────────────────────────────────────────────────────

create table public.rate_events (
  user_id uuid not null references auth.users (id) on delete cascade,
  action text not null,
  at timestamptz not null default now()
);
create index rate_events_user_action on public.rate_events (user_id, action, at);
alter table public.rate_events enable row level security;
revoke all on public.rate_events from anon, authenticated;

create or replace function public.hit_rate_limit(p_action text, p_max integer, p_window interval)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    return;
  end if;
  -- Cleanup, now and then: nothing is counted over more than a day
  if random() < 0.01 then
    delete from public.rate_events where at < now() - interval '2 days';
  end if;
  if (select count(*) from public.rate_events
       where user_id = me and action = p_action and at > now() - p_window) >= p_max then
    raise exception 'rate_limited';
  end if;
  insert into public.rate_events (user_id, action) values (me, p_action);
end;
$$;
revoke all on function public.hit_rate_limit(text, integer, interval) from public, anon, authenticated;

-- ── 2. Suspension ───────────────────────────────────────────────────────

create or replace function public.is_suspended(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from auth.users where id = p_user and banned_until > now());
$$;
revoke all on function public.is_suspended(uuid) from public, anon, authenticated;

-- Strikes given by the team (kind 'photo' for now)
create table public.moderation_strikes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('photo', 'nickname', 'dictionary', 'behaviour')),
  report_id uuid references public.reports (id) on delete set null,
  created_at timestamptz not null default now()
);
create index moderation_strikes_user on public.moderation_strikes (user_id, kind);
alter table public.moderation_strikes enable row level security;
revoke all on public.moderation_strikes from anon, authenticated;

-- A message for the user, shown once by the app ('photo_removed'). Not in profiles: friends
-- can read profiles, and this is only for the user.
create table public.user_notices (
  user_id uuid primary key references auth.users (id) on delete cascade,
  notice text not null check (notice in ('photo_removed')),
  created_at timestamptz not null default now()
);
alter table public.user_notices enable row level security;
revoke all on public.user_notices from anon, authenticated;

create or replace function public.my_notice()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select notice from public.user_notices where user_id = auth.uid();
$$;
revoke all on function public.my_notice() from public, anon;
grant execute on function public.my_notice() to authenticated;

create or replace function public.dismiss_notice()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.user_notices where user_id = auth.uid();
$$;
revoke all on function public.dismiss_notice() from public, anon;
grant execute on function public.dismiss_notice() to authenticated;

create or replace function public.admin_remove_photo(p_user uuid, p_report uuid default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  path text;
  strikes integer;
begin
  select photo_path into path from public.profiles where id = p_user;
  if not found then
    return 'Utente non trovato';
  end if;
  update public.profiles set photo_path = null, updated_at = now() where id = p_user;
  insert into public.user_notices (user_id, notice) values (p_user, 'photo_removed')
  on conflict (user_id) do update set notice = excluded.notice, created_at = now();
  insert into public.moderation_strikes (user_id, kind, report_id) values (p_user, 'photo', p_report);
  if p_report is not null then
    update public.reports set status = 'closed' where id = p_report;
  end if;
  select count(*) into strikes from public.moderation_strikes where user_id = p_user and kind = 'photo';
  if strikes >= 2 then
    update auth.users set banned_until = 'infinity' where id = p_user;
    -- Their challenges stop: nobody can play against a suspended account
    update public.challenges set status = 'cancelled', turn = null, finished_at = now()
     where status = 'active' and (challenger = p_user or opponent = p_user);
  end if;
  return format('Foto tolta (avviso n. %s%s). %s',
    strikes,
    case when strikes >= 2 then ', account sospeso' else '' end,
    case when path is null then 'Il profilo non aveva una foto.'
         else 'Cancella il file in Storage → avatars → ' || path end);
end;
$$;
revoke all on function public.admin_remove_photo(uuid, uuid) from public, anon, authenticated;

create or replace function public.admin_unsuspend(p_user uuid)
returns text
language sql
security definer
set search_path = ''
as $$
  update auth.users set banned_until = null where id = p_user;
  select 'Account riattivato (gli avvisi restano in moderation_strikes)';
$$;
revoke all on function public.admin_unsuspend(uuid) from public, anon, authenticated;

-- ── 3. Functions with the limits ────────────────────────────────────────

create or replace function public.send_friend_request(p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  other uuid;
  existing public.friendships;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  if not exists (select 1 from public.profiles where id = me) then
    raise exception 'no_profile';
  end if;
  -- Also counts requests by nickname (send_friend_request_by_nick calls this function)
  perform public.hit_rate_limit('friend_request', 30, interval '1 day');
  select id into other from public.profiles where friend_code = upper(trim(p_code));
  if other is null then
    return 'not_found';
  end if;
  if other = me then
    return 'self';
  end if;
  -- Blocked (either way): as if the person didn't exist
  if public.blocked_between(me, other) then
    return 'not_found';
  end if;
  select * into existing from public.friendships
   where (requester = me and addressee = other) or (requester = other and addressee = me);
  if found then
    if existing.status = 'accepted' then
      return 'already_friends';
    elsif existing.requester = me then
      return 'already_sent';
    else
      update public.friendships set status = 'accepted', accepted_at = now()
       where requester = other and addressee = me;
      return 'accepted';
    end if;
  end if;
  if (select count(*) from public.friendships where requester = me and status = 'pending') >= 50 then
    return 'too_many';
  end if;
  -- Nobody can be flooded with requests (e.g. from many guest accounts)
  if (select count(*) from public.friendships where addressee = other and status = 'pending') >= 100 then
    return 'too_many';
  end if;
  insert into public.friendships (requester, addressee) values (me, other);
  return 'sent';
end;
$$;

create or replace function public.search_profiles(p_query text)
returns table (nickname text, avatar text, photo_path text, relation text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  q text := lower(trim(both from coalesce(p_query, '')));
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  q := ltrim(q, '@');
  -- Same characters as a nickname: anything else can't match (and _ . are escaped below)
  if q !~ '^[a-z0-9_.]{3,20}$' then
    return;
  end if;
  -- The app searches while you type (one call per letter): 300 calls ≈ 60 nicknames typed
  perform public.hit_rate_limit('search', 300, interval '1 hour');
  return query
    select p.nickname, p.avatar, p.photo_path,
           case when f.status = 'accepted' then 'friend'
                when f.requester = me then 'outgoing'
                when f.addressee = me then 'incoming'
                else 'none' end
      from public.profiles p
      left join public.friendships f
        on (f.requester = me and f.addressee = p.id) or (f.requester = p.id and f.addressee = me)
     where p.nickname like replace(q, '_', '\_') || '%'
       and p.id <> me
       and not public.blocked_between(me, p.id)
       and not public.is_suspended(p.id)
     order by (p.nickname = q) desc, length(p.nickname), p.nickname
     limit 10;
end;
$$;

create or replace function public.update_profile(
  p_nickname text default null,
  p_avatar text default null,
  p_photo_path text default null
)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  current public.profiles;
  result public.profiles;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  if p_nickname is not null and p_nickname !~ '^[a-z][a-z0-9_.]{2,19}$' then
    raise exception 'invalid_nickname';
  end if;
  if p_photo_path is not null and p_photo_path <> '' and not public.valid_photo_path(p_photo_path) then
    raise exception 'invalid_photo';
  end if;
  select * into current from public.profiles where id = me;
  if not found then
    raise exception 'no_profile';
  end if;
  if p_nickname is not null and p_nickname <> current.nickname then
    perform public.hit_rate_limit('nickname', 5, interval '1 day');
  end if;
  if p_photo_path is not null and p_photo_path <> '' and p_photo_path is distinct from current.photo_path then
    perform public.hit_rate_limit('photo', 10, interval '1 day');
  end if;
  update public.profiles
     set nickname = coalesce(p_nickname, nickname),
         avatar = case
           when p_avatar is null then avatar
           when p_avatar ~ '^[a-z0-9-]{1,40}$' then p_avatar
           else null
         end,
         photo_path = case
           when p_photo_path is null then photo_path
           when p_photo_path = '' then null
           else p_photo_path
         end,
         updated_at = now()
   where id = me
  returning * into result;
  return result;
exception
  when unique_violation then
    raise exception 'nickname_taken';
end;
$$;
revoke all on function public.update_profile(text, text, text) from public, anon;
grant execute on function public.update_profile(text, text, text) to authenticated;
revoke all on function public.search_profiles(text) from public, anon;
grant execute on function public.search_profiles(text) to authenticated;
revoke all on function public.send_friend_request(text) from public, anon;
grant execute on function public.send_friend_request(text) to authenticated;
