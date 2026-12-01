-- Tokens for challenges and the history of the matches between two friends.
--
-- Tokens (challenge_rewards.tokens): starting a new challenge costs 1 token; answering a
-- challenge and playing its rounds is always free (a match already going on is never blocked).
-- - at most 5 tokens; one comes back every 4 hours (counted from token_from);
-- - a win brings the next token 2 hours closer (token_from moves back 2 hours);
-- - a challenge withdrawn, declined or expired before being answered gives the token back.
-- The tokens are worked out when they are read (challenge_refill): no scheduled jobs.
--
-- DEBUG (to remove before the release): challenge_rewards.unlimited and set_challenge_unlimited
-- let a tester start challenges without tokens (Settings -> Debug in the app).
--
-- friend_profile now also returns the record (played, won, lost, draws) and the last 5 matches
-- between the two (history).

alter table public.challenge_rewards
  add column tokens integer not null default 5 check (tokens between 0 and 5),
  add column token_from timestamptz not null default now(),
  add column unlimited boolean not null default false;

-- ---------------------------------------------------------------------------------------------
-- Internal helpers (not callable by users)

-- The user's row with the tokens brought up to date (one every 4 hours since token_from, at
-- most 5); creates the row the first time.
create or replace function public.challenge_refill(p_user uuid)
returns public.challenge_rewards
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.challenge_rewards;
  gained integer;
begin
  insert into public.challenge_rewards (user_id) values (p_user) on conflict (user_id) do nothing;
  select * into r from public.challenge_rewards where user_id = p_user for update;
  if r.tokens >= 5 then
    return r;
  end if;
  gained := floor(extract(epoch from (now() - r.token_from)) / (4 * 3600));
  if gained > 0 then
    update public.challenge_rewards
       set tokens = least(5, tokens + gained),
           token_from = case when tokens + gained >= 5 then now() else token_from + gained * interval '4 hours' end
     where user_id = p_user
    returning * into r;
  end if;
  return r;
end;
$$;

-- Gives a token back (a challenge that was never answered).
create or replace function public.challenge_refund(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.challenge_refill(p_user);
  update public.challenge_rewards
     set tokens = least(5, tokens + 1),
         token_from = case when tokens + 1 >= 5 then now() else token_from end
   where user_id = p_user and not unlimited;
end;
$$;

revoke all on function public.challenge_refill(uuid) from public, anon, authenticated;
revoke all on function public.challenge_refund(uuid) from public, anon, authenticated;

create or replace function public.challenge_award(p_winner uuid, p_loser uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_winner is not null then
    insert into public.challenge_rewards as r (user_id, wins, save_counter)
    values (p_winner, 1, 1)
    on conflict (user_id) do update
      set wins = r.wins + 1, save_counter = least(r.save_counter + 1, 5);
    -- A win brings the next token 2 hours closer
    perform public.challenge_refill(p_winner);
    update public.challenge_rewards
       set token_from = token_from - interval '2 hours'
     where user_id = p_winner and tokens < 5;
    perform public.challenge_refill(p_winner);
  end if;
  if p_loser is not null then
    insert into public.challenge_rewards as r (user_id, losses)
    values (p_loser, 1)
    on conflict (user_id) do update set losses = r.losses + 1;
  end if;
end;
$$;

create or replace function public.challenge_expire(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.challenges;
  answered boolean;
  v_loser uuid;
  v_winner uuid;
begin
  for c in
    select * from public.challenges
     where status = 'active' and turn_deadline < now() and p_user in (challenger, opponent)
     for update
  loop
    answered := exists (
      select 1 from public.challenge_plays
       where challenge_id = c.id and player = c.opponent and finished_at is not null
    );
    v_loser := c.turn;
    v_winner := case when v_loser = c.challenger then c.opponent else c.challenger end;
    if not answered then
      update public.challenges
         set status = 'expired', turn = null, turn_deadline = null, finished_at = now(), updated_at = now()
       where id = c.id;
      -- Never answered: the challenger gets the token back
      perform public.challenge_refund(c.challenger);
    else
      update public.challenges
         set status = 'expired', winner = v_winner, turn = null, turn_deadline = null,
             finished_at = now(), updated_at = now()
       where id = c.id;
      perform public.challenge_award(v_winner, v_loser);
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Functions for the app (as before, with the tokens). create_challenge has a new error: no_tokens.

create or replace function public.create_challenge(p_opponent uuid, p_settings jsonb, p_questions jsonb, p_topic text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  new_id uuid;
  r public.challenge_rewards;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  if not exists (
    select 1 from public.friendships f
     where f.status = 'accepted'
       and ((f.requester = me and f.addressee = p_opponent) or (f.requester = p_opponent and f.addressee = me))
  ) then
    raise exception 'not_friends';
  end if;
  if jsonb_typeof(p_settings) is distinct from 'object'
     or coalesce(p_settings ->> 'words', '') not in ('bank', 'dictionaries')
     or coalesce(p_settings ->> 'quiz', '') not in ('written', 'choice')
     or coalesce(p_settings ->> 'source', '') !~ '^[a-z]{2}$'
     or jsonb_typeof(p_settings -> 'count') is distinct from 'number'
     or (p_settings ->> 'count')::numeric not between 3 and 20 then
    raise exception 'invalid_challenge';
  end if;
  if exists (
    select 1 from public.challenges
     where status = 'active'
       and ((challenger = me and opponent = p_opponent) or (challenger = p_opponent and opponent = me))
  ) then
    raise exception 'already_playing';
  end if;
  if (select count(*) from public.challenges where status = 'active' and me in (challenger, opponent)) >= 30 then
    raise exception 'too_many';
  end if;

  -- A new challenge costs a token (not with the debug option "unlimited")
  r := public.challenge_refill(me);
  if not r.unlimited then
    if r.tokens < 1 then
      raise exception 'no_tokens';
    end if;
    update public.challenge_rewards
       set tokens = tokens - 1,
           token_from = case when tokens >= 5 then now() else token_from end
     where user_id = me;
  end if;

  insert into public.challenges (challenger, opponent, settings, turn, turn_deadline)
  values (me, p_opponent, p_settings, me, now() + interval '48 hours')
  returning id into new_id;

  insert into public.challenge_rounds (challenge_id, n, creator, topic, questions)
  values (new_id, 1, me, p_topic, p_questions);
  return new_id;
end;
$$;

create or replace function public.leave_challenge(p_challenge uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  c public.challenges;
  other uuid;
  answered boolean;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  select * into c from public.challenges where id = p_challenge and me in (challenger, opponent) for update;
  if not found or c.status <> 'active' then
    raise exception 'not_active';
  end if;
  other := case when me = c.challenger then c.opponent else c.challenger end;
  answered := exists (
    select 1 from public.challenge_plays where challenge_id = c.id and player = c.opponent and finished_at is not null
  );
  if not answered then
    update public.challenges
       set status = case when me = c.challenger then 'cancelled' else 'declined' end,
           turn = null, turn_deadline = null, finished_at = now(), updated_at = now()
     where id = c.id;
    -- Withdrawn before being answered: the challenger gets the token back
    perform public.challenge_refund(c.challenger);
    return case when me = c.challenger then 'cancelled' else 'declined' end;
  end if;
  update public.challenges
     set status = 'finished', winner = other, turn = null, turn_deadline = null, finished_at = now(), updated_at = now()
   where id = c.id;
  perform public.challenge_award(other, me);
  return 'lost';
end;
$$;

create or replace function public.my_challenge_rewards()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  r public.challenge_rewards;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  r := public.challenge_refill(me);
  return jsonb_build_object(
    'wins', coalesce(r.wins, 0),
    'losses', coalesce(r.losses, 0),
    'save_counter', coalesce(r.save_counter, 0),
    'last_save_at', r.last_save_at,
    'next_save_at', case when r.last_save_at is null then null else r.last_save_at + interval '4 days' end,
    'saves_claimed', coalesce(r.saves_claimed, 0),
    'tokens', r.tokens,
    'max_tokens', 5,
    'next_token_at', case when r.tokens < 5 then r.token_from + interval '4 hours' end,
    'unlimited', r.unlimited
  );
end;
$$;

create or replace function public.friend_profile(p_friend uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  since timestamptz;
  p public.profiles;
  s public.profile_stats;
  st public.streaks;
  sharing boolean;
  played integer;
  won integer;
  lost integer;
  history jsonb;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;

  select coalesce(f.accepted_at, f.created_at) into since
    from public.friendships f
   where f.status = 'accepted'
     and ((f.requester = me and f.addressee = p_friend) or (f.requester = p_friend and f.addressee = me));
  if not found then
    raise exception 'not_friends';
  end if;

  select * into p from public.profiles where id = p_friend;
  if not found then
    raise exception 'not_friends';
  end if;
  select * into s from public.profile_stats where user_id = p_friend;
  select * into st from public.streaks where user_id = p_friend;
  sharing := coalesce(s.share, true);

  -- Matches between the two that were played to the end (not withdrawn, not expired unanswered)
  select count(*), count(*) filter (where winner = me), count(*) filter (where winner = p_friend)
    into played, won, lost
    from public.challenges
   where ((challenger = me and opponent = p_friend) or (challenger = p_friend and opponent = me))
     and (status = 'finished' or (status = 'expired' and winner is not null));

  select coalesce(jsonb_agg(item order by (item ->> 'finished_at') desc), '[]'::jsonb) into history
    from (
      select jsonb_build_object(
               'id', c.id,
               'status', c.status,
               'winner', case when c.winner is null then null when c.winner = me then 'me' else 'them' end,
               'my_rounds', case when c.challenger = me then c.challenger_rounds else c.opponent_rounds end,
               'their_rounds', case when c.challenger = me then c.opponent_rounds else c.challenger_rounds end,
               'finished_at', c.finished_at
             ) as item
        from public.challenges c
       where ((c.challenger = me and c.opponent = p_friend) or (c.challenger = p_friend and c.opponent = me))
         and (c.status = 'finished' or (c.status = 'expired' and c.winner is not null))
       order by c.finished_at desc
       limit 5
    ) last_five;

  return jsonb_build_object(
    'id', p.id,
    'nickname', p.nickname,
    'avatar', p.avatar,
    'photo_path', p.photo_path,
    'friends_since', since,
    'shared', sharing,
    'record', jsonb_build_object('played', played, 'won', won, 'lost', lost, 'draws', played - won - lost),
    'history', history,
    'streak', case when sharing and st.user_id is not null then jsonb_build_object(
      'current', st.current_streak,
      'best', st.best_streak,
      'saves', st.saves,
      'last_training_day', st.last_training_day,
      'as_of', st.as_of
    ) end,
    'stats', case when sharing and s.user_id is not null then jsonb_build_object(
      'native_language', s.native_language,
      'languages', s.languages,
      'medals', s.medals,
      'topics', s.topics,
      'learned_words', s.learned_words,
      'updated_at', s.updated_at
    ) end
  );
end;
$$;

-- DEBUG, to remove before the release: challenges without tokens for the caller.
create or replace function public.set_challenge_unlimited(p_on boolean)
returns boolean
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
  perform public.challenge_refill(me);
  update public.challenge_rewards set unlimited = coalesce(p_on, false) where user_id = me;
  return coalesce(p_on, false);
end;
$$;

revoke all on function public.set_challenge_unlimited(boolean) from public, anon;
grant execute on function public.set_challenge_unlimited(boolean) to authenticated;
