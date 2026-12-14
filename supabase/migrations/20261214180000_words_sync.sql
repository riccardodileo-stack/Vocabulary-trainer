-- The vocabulary on the server, and the nickname shown in the dashboard.
--
-- 1. words: a copy of each user's vocabulary, so it is not lost with the phone and comes back
--    on every phone signed in to the same account (guests too: a guest who registers with the
--    mail keeps the same account, so keeps the words). The app keeps working on the phone, also
--    offline, and syncs in the background (sync_words):
--    - each word is the app's whole Word object (data), with the time it was last changed on a
--      phone (updated_at): the most recent change wins;
--    - a deleted word stays as a "deleted" row, so the other phones remove it too;
--    - server_updated_at says when the server received it: a phone asks for what arrived since
--      its last sync.
-- 2. friend_words: friends can browse each other's vocabulary (not who hides their stats).
-- 3. The nickname is copied into the account's metadata (display_name), so the dashboard's
--    Authentication -> Users shows it next to the mail.

create table public.words (
  user_id uuid not null references auth.users (id) on delete cascade,
  -- The id the app gave the word
  id text not null check (char_length(id) between 1 and 64),
  source text not null check (source ~ '^[a-z]{2}$'),
  target text not null check (target ~ '^[a-z]{2}$'),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 16000),
  -- When the word was last changed on a phone (the most recent change wins)
  updated_at timestamptz not null,
  deleted boolean not null default false,
  -- When the server received it (what a phone asks for since its last sync)
  server_updated_at timestamptz not null default clock_timestamp(),
  primary key (user_id, id)
);

create index words_user_server_updated on public.words (user_id, server_updated_at);

alter table public.words enable row level security;
-- Only through the functions below: no direct reads or writes, not even of one's own rows
revoke all on table public.words from anon, authenticated;
-- No rules: nobody reads or writes the table directly, only through the functions below.

/** Most words (not deleted) one account can have. */
create or replace function public.words_limit()
returns integer
language sql
immutable
as $$ select 10000 $$;

-- ---------------------------------------------------------------------------------------------
-- sync_words(changes, since): sends the phone's changes and returns what the server has newer.
--   changes: [{id, source, target, data, updated_at, deleted}] (at most 500 a call)
--   since: the cursor of the last sync (null = everything)
-- Returns {cursor, more, words: [{id, data, updated_at, deleted}]}: at most 1000 rows a call;
-- with more = true the phone asks again with the new cursor.
-- Errors: not_signed_in, invalid_words, too_many_words.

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
  end loop;

  select count(*) into total from public.words where user_id = me and not deleted;
  if total > public.words_limit() then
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
-- friend_words(friend): a friend's vocabulary (not the deleted words, not their progress), if
-- they are friends and the friend doesn't hide their stats. At most 3000 words.
-- Errors: not_friends, hidden.

create or replace function public.friend_words(p_friend uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  if not exists (
    select 1 from public.friendships f
     where f.status = 'accepted'
       and ((f.requester = me and f.addressee = p_friend) or (f.addressee = me and f.requester = p_friend))
  ) then
    raise exception 'not_friends';
  end if;
  if public.stats_hidden(p_friend) then
    raise exception 'hidden';
  end if;

  return coalesce((
    select jsonb_agg(item order by lower(item ->> 'term'))
      from (
        select jsonb_build_object(
                 'id', w.id,
                 'source', w.source,
                 'target', w.target,
                 'term', w.data ->> 'term',
                 -- Translations and notes, without examples or progress
                 'meanings', coalesce((
                   select jsonb_agg(jsonb_build_object('text', m ->> 'text', 'note', m ->> 'note'))
                     from jsonb_array_elements(case when jsonb_typeof(w.data -> 'meanings') = 'array' then w.data -> 'meanings' else '[]'::jsonb end) m
                    where jsonb_typeof(m -> 'text') = 'string'
                 ), '[]'::jsonb),
                 'topics', case when jsonb_typeof(w.data -> 'topics') = 'array' then w.data -> 'topics' else '[]'::jsonb end,
                 'partOfSpeech', w.data ->> 'partOfSpeech',
                 'level', w.data ->> 'level'
               ) as item
          from public.words w
         where w.user_id = p_friend and not w.deleted and jsonb_typeof(w.data -> 'term') = 'string'
         order by w.updated_at desc
         limit 3000
      ) last_words
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.sync_words(jsonb, timestamptz) from public, anon;
grant execute on function public.sync_words(jsonb, timestamptz) to authenticated;
revoke all on function public.friend_words(uuid) from public, anon;
grant execute on function public.friend_words(uuid) to authenticated;
revoke all on function public.words_limit() from public, anon;

-- ---------------------------------------------------------------------------------------------
-- The nickname as the account's display name (dashboard: Authentication -> Users).

create or replace function public.copy_nickname_to_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update auth.users
     set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('display_name', new.nickname)
   where id = new.id;
  return new;
end;
$$;

revoke all on function public.copy_nickname_to_account() from public, anon, authenticated;

create trigger profiles_nickname_to_account
  after insert or update of nickname on public.profiles
  for each row execute function public.copy_nickname_to_account();

-- The profiles made before this
update auth.users u
   set raw_user_meta_data = coalesce(u.raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('display_name', p.nickname)
  from public.profiles p
 where p.id = u.id;
