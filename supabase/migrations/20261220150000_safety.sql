-- Safety for the stores (Apple 1.2): users can block and report others, and nicknames with
-- offensive words are refused.
--
-- Blocks (user_blocks): whoever blocks someone stops being their friend, their challenges
-- together are cancelled, and the two no longer find each other by nickname nor can send each
-- other requests (in both directions; the blocked one is not told). Undone from the app
-- (Settings > Blocked users).
-- Reports (reports): a user reports another's nickname, photo, dictionary or behaviour; the
-- team gets a mail (Edge Function feedback-mail, {"report": id}) and reads them in the
-- dashboard (Table Editor > reports, status open/closed). The reporter can also block.
-- Nicknames (blocked_words): a nickname containing one of these words is refused by the
-- database itself (create, change, availability check). The list can be extended from the
-- dashboard; short words (under 5 letters) and those marked whole_only must be a whole part of
-- the nickname ("cock_dog" is refused, "peacock" is not), the others anywhere ("xstronzox").

-- ── Nicknames ─────────────────────────────────────────────────────────────

create table public.blocked_words (
  word       text primary key check (word ~ '^[a-zñäöüß]{3,30}$'),
  -- Only as a whole part of the nickname, also when long ("penis" yes, "penisola" no)
  whole_only boolean not null default false
);
alter table public.blocked_words enable row level security;
revoke all on table public.blocked_words from anon, authenticated;

insert into public.blocked_words (word) values
  ('anal'),
  ('arschloch'),
  ('asshole'),
  ('bastard'),
  ('bitch'),
  ('cabron'),
  ('cazzi'),
  ('cazzo'),
  ('cock'),
  ('coglion'),
  ('connard'),
  ('coño'),
  ('culattone'),
  ('cum'),
  ('cunt'),
  ('dick'),
  ('dildo'),
  ('diocane'),
  ('dioporco'),
  ('encule'),
  ('faggot'),
  ('fanculo'),
  ('fica'),
  ('ficken'),
  ('figa'),
  ('fotze'),
  ('froci'),
  ('frocio'),
  ('fuck'),
  ('fuk'),
  ('handicappat'),
  ('heil'),
  ('hitler'),
  ('hure'),
  ('isis'),
  ('jerkoff'),
  ('jihad'),
  ('joder'),
  ('kkk'),
  ('madonnaputt'),
  ('maricon'),
  ('merda'),
  ('merde'),
  ('mierda'),
  ('mignott'),
  ('minchia'),
  ('mongoloid'),
  ('nazi'),
  ('negri'),
  ('negro'),
  ('nigga'),
  ('nigger'),
  ('nique'),
  ('pede'),
  ('pedo'),
  ('pedofil'),
  ('pendejo'),
  ('penis'),
  ('polla'),
  ('pompino'),
  ('porcamadonna'),
  ('porcodio'),
  ('porn'),
  ('porno'),
  ('pussy'),
  ('puta'),
  ('putain'),
  ('puto'),
  ('puttan'),
  ('rape'),
  ('rapist'),
  ('retard'),
  ('ricchion'),
  ('salope'),
  ('scheisse'),
  ('schwuchtel'),
  ('sex'),
  ('shit'),
  ('slut'),
  ('stronz'),
  ('succhiacazz'),
  ('troia'),
  ('vaffanc'),
  ('vagina'),
  ('verga'),
  ('wank'),
  ('whore'),
  ('wichser'),
  ('zoccola')
on conflict do nothing;

-- Words that are also parts of normal words or names
update public.blocked_words set whole_only = true
 where word in ('negro', 'negri', 'penis', 'troia', 'nique', 'verga', 'froci', 'joder', 'figa', 'merde', 'hitler');

/** True when the nickname contains none of the blocked words (also written with 0→o, 1→i…). */
create or replace function public.nickname_is_clean(p_nickname text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with nick as (
    select translate(lower(coalesce(p_nickname, '')), '013457', 'oieast') as plain
  ), parts as (
    select part from nick, regexp_split_to_table(nick.plain, '[^a-zñäöüß]+') as part where part <> ''
  )
  select not exists (
    select 1 from public.blocked_words w, nick
     where (char_length(w.word) >= 5 and not w.whole_only
            and position(w.word in regexp_replace(nick.plain, '[^a-zñäöüß]', '', 'g')) > 0)
        or exists (select 1 from parts where parts.part = w.word)
  );
$$;

create or replace function public.check_nickname_clean()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not public.nickname_is_clean(new.nickname) then
    raise exception 'nickname_not_allowed';
  end if;
  return new;
end;
$$;

create trigger profiles_nickname_clean
  before insert or update of nickname on public.profiles
  for each row execute function public.check_nickname_clean();

/** What the app shows while the nickname is typed: free, taken, not_allowed or invalid. */
create or replace function public.nickname_status(p_nickname text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when coalesce(p_nickname, '') !~ '^[a-z][a-z0-9_.]{2,19}$' then 'invalid'
    when not public.nickname_is_clean(p_nickname) then 'not_allowed'
    when exists (select 1 from public.profiles where nickname = p_nickname and id is distinct from auth.uid()) then 'taken'
    else 'free'
  end;
$$;

-- Older apps: a refused nickname is simply not available
create or replace function public.nickname_available(p_nickname text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.nickname_status(p_nickname) = 'free';
$$;

-- ── Blocks ────────────────────────────────────────────────────────────────

create table public.user_blocks (
  blocker    uuid not null references public.profiles (id) on delete cascade,
  blocked    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create index user_blocks_blocked on public.user_blocks (blocked);
alter table public.user_blocks enable row level security;
revoke all on table public.user_blocks from anon, authenticated;

create or replace function public.blocked_between(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_blocks
     where (blocker = p_a and blocked = p_b) or (blocker = p_b and blocked = p_a)
  );
$$;

create or replace function public.block_user(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  if p_user is null or p_user = me or not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'invalid_user';
  end if;
  insert into public.user_blocks (blocker, blocked) values (me, p_user) on conflict do nothing;
  delete from public.friendships
   where (requester = me and addressee = p_user) or (requester = p_user and addressee = me);
  update public.challenges
     set status = 'cancelled', turn = null, finished_at = now()
   where status = 'active'
     and ((challenger = me and opponent = p_user) or (challenger = p_user and opponent = me));
end;
$$;

create or replace function public.unblock_user(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in';
  end if;
  delete from public.user_blocks where blocker = auth.uid() and blocked = p_user;
end;
$$;

create or replace function public.my_blocked_users()
returns table (id uuid, nickname text, avatar text, photo_path text, blocked_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in';
  end if;
  return query
    select p.id, p.nickname, p.avatar, p.photo_path, b.created_at
      from public.user_blocks b join public.profiles p on p.id = b.blocked
     where b.blocker = auth.uid()
     order by b.created_at desc;
end;
$$;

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
stable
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
     order by (p.nickname = q) desc, length(p.nickname), p.nickname
     limit 10;
end;
$$;

-- ── Reports ───────────────────────────────────────────────────────────────

create table public.reports (
  id                uuid primary key default gen_random_uuid(),
  reporter          uuid references auth.users (id) on delete set null,
  reported          uuid references auth.users (id) on delete set null,
  -- As it was when reported (the nickname may change or the account disappear)
  reported_nickname text,
  reason            text not null check (reason in ('nickname', 'photo', 'dictionary', 'behaviour', 'other')),
  details           text check (char_length(details) <= 1000),
  status            text not null default 'open' check (status in ('open', 'closed')),
  created_at        timestamptz not null default now(),
  mailed_at         timestamptz
);
create index reports_open on public.reports (created_at desc) where status = 'open';
alter table public.reports enable row level security;
revoke all on table public.reports from anon, authenticated;

create or replace function public.report_user(p_user uuid, p_reason text, p_details text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  new_id uuid;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  if p_user is null or p_user = me or not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'invalid_user';
  end if;
  if p_reason is null or p_reason not in ('nickname', 'photo', 'dictionary', 'behaviour', 'other')
     or char_length(coalesce(p_details, '')) > 1000 then
    raise exception 'invalid_report';
  end if;
  if (select count(*) from public.reports where reporter = me and created_at > now() - interval '1 day') >= 20 then
    raise exception 'too_many_reports';
  end if;
  insert into public.reports (reporter, reported, reported_nickname, reason, details)
  values (me, p_user, (select nickname from public.profiles where id = p_user), p_reason, nullif(btrim(coalesce(p_details, '')), ''))
  returning id into new_id;
  return new_id;
end;
$$;

-- Deleting an account: their reports stay (anonymous), the reports about them stay with the
-- nickname of the time (the team may still need them)

revoke all on function public.nickname_is_clean(text) from public, anon, authenticated;
revoke all on function public.check_nickname_clean() from public, anon, authenticated;
revoke all on function public.blocked_between(uuid, uuid) from public, anon, authenticated;
revoke all on function public.nickname_status(text) from public;
grant execute on function public.nickname_status(text) to anon, authenticated;
revoke all on function public.block_user(uuid) from public, anon;
grant execute on function public.block_user(uuid) to authenticated;
revoke all on function public.unblock_user(uuid) from public, anon;
grant execute on function public.unblock_user(uuid) to authenticated;
revoke all on function public.my_blocked_users() from public, anon;
grant execute on function public.my_blocked_users() to authenticated;
revoke all on function public.report_user(uuid, text, text) from public, anon;
grant execute on function public.report_user(uuid, text, text) to authenticated;
