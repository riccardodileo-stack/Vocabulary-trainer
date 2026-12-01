-- Challenges between friends: a match of up to 5 rounds (the first to win 3), played in turns.
--
-- How a match goes (Quizduello style):
-- - the challenger chooses the settings (words from the built-in list or from the two
--   vocabularies in turn, written or multiple choice, words per round, language, level,
--   topics, random topic each round) and creates round 1, then plays it;
-- - the opponent plays the same round; then it's still their turn: they create round 2 and play
--   it, the challenger plays it and creates round 3, and so on;
-- - a round is won by more right answers; with the same number, by less time. The time is
--   measured here: from start_round (the questions are handed out) to finish_round;
-- - 48 hours per turn: after that the player in turn loses the match (expired). A challenge
--   never answered expires with no winner (no free wins by challenging inactive friends).
--
-- The questions are made by the phone of the round's creator (it has the words) and saved
-- here as they are, so both players get the same ones: ids of the built-in list, or the words of
-- the creator's vocabulary for that round only. Right or wrong is decided on the phone (written
-- answers need the app's tolerant check): fine between friends.
--
-- Rewards (challenge_rewards): wins and losses, and a counter of wins towards a streak save:
-- 5 wins = 1 save, claimed by the phone (claim_challenge_save) when it has room for it, at
-- most one every 4 days.
--
-- Everything goes through the functions below (security definer): no direct access to the tables.

create table public.challenges (
  id              uuid primary key default gen_random_uuid(),
  challenger      uuid not null references public.profiles (id) on delete cascade,
  opponent        uuid not null references public.profiles (id) on delete cascade,
  settings        jsonb not null check (jsonb_typeof(settings) = 'object' and octet_length(settings::text) <= 2000),
  status          text not null default 'active' check (status in ('active', 'finished', 'declined', 'cancelled', 'expired')),
  -- Who has to act now (play a round, or create the next one); null when over
  turn            uuid references public.profiles (id) on delete cascade,
  turn_deadline   timestamptz,
  challenger_rounds integer not null default 0,
  opponent_rounds integer not null default 0,
  winner          uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  finished_at     timestamptz,
  check (challenger <> opponent)
);

create index challenges_challenger on public.challenges (challenger);
create index challenges_opponent on public.challenges (opponent);

create table public.challenge_rounds (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  n            integer not null check (n between 1 and 5),
  creator      uuid not null references public.profiles (id) on delete cascade,
  -- The topic of this round when the settings ask for a random topic each round
  topic        text check (topic ~ '^[a-z]{2,20}$'),
  questions    jsonb not null check (
    jsonb_typeof(questions) = 'array'
    and jsonb_array_length(questions) between 1 and 20
    and octet_length(questions::text) <= 20000
  ),
  created_at   timestamptz not null default now(),
  primary key (challenge_id, n)
);

create table public.challenge_plays (
  challenge_id uuid not null,
  n            integer not null,
  player       uuid not null references public.profiles (id) on delete cascade,
  started_at   timestamptz not null default now(),
  finished_at  timestamptz,
  correct      integer check (correct >= 0),
  time_ms      integer check (time_ms >= 0),
  -- [{"correct": true, "given": "mela"}, ...] in the order of the questions
  answers      jsonb check (answers is null or (jsonb_typeof(answers) = 'array' and octet_length(answers::text) <= 10000)),
  primary key (challenge_id, n, player),
  foreign key (challenge_id, n) references public.challenge_rounds (challenge_id, n) on delete cascade
);

create table public.challenge_rewards (
  user_id      uuid primary key references public.profiles (id) on delete cascade,
  wins         integer not null default 0 check (wins >= 0),
  losses       integer not null default 0 check (losses >= 0),
  -- Wins towards the next streak save (5 = one save ready to claim)
  save_counter integer not null default 0 check (save_counter between 0 and 5),
  last_save_at timestamptz,
  saves_claimed integer not null default 0 check (saves_claimed >= 0)
);

alter table public.challenges enable row level security;
alter table public.challenge_rounds enable row level security;
alter table public.challenge_plays enable row level security;
alter table public.challenge_rewards enable row level security;
-- No policies: only the functions below read and write these tables.

comment on table public.challenges is 'Challenges between friends (see the functions in 20261127200000_challenges.sql).';

-- ---------------------------------------------------------------------------------------------
-- Internal helpers (not callable by users)

-- One more win for one player and one more loss for the other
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
  end if;
  if p_loser is not null then
    insert into public.challenge_rewards as r (user_id, losses)
    values (p_loser, 1)
    on conflict (user_id) do update set losses = r.losses + 1;
  end if;
end;
$$;

-- Ends the challenges of a user whose turn ran out (48 hours). A challenge the opponent never
-- answered expires without a winner; otherwise the player in turn loses.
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

revoke all on function public.challenge_award(uuid, uuid) from public, anon, authenticated;
revoke all on function public.challenge_expire(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Functions for the app

-- Starts a challenge against a friend, with its settings and round 1 (made by the app).
-- Errors: not_signed_in, not_friends, invalid_challenge, already_playing (a match with this
-- friend is still going on), too_many (30 active challenges).
create or replace function public.create_challenge(p_opponent uuid, p_settings jsonb, p_questions jsonb, p_topic text default null)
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

  insert into public.challenges (challenger, opponent, settings, turn, turn_deadline)
  values (me, p_opponent, p_settings, me, now() + interval '48 hours')
  returning id into new_id;

  insert into public.challenge_rounds (challenge_id, n, creator, topic, questions)
  values (new_id, 1, me, p_topic, p_questions);
  return new_id;
end;
$$;

-- Creates the next round (made by the app), when it's the caller's turn and the previous
-- round has been played by both. Errors: not_your_turn, invalid_round.
create or replace function public.create_challenge_round(p_challenge uuid, p_n integer, p_questions jsonb, p_topic text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  c public.challenges;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  perform public.challenge_expire(me);
  select * into c from public.challenges where id = p_challenge and me in (challenger, opponent) for update;
  if not found or c.status <> 'active' or c.turn <> me then
    raise exception 'not_your_turn';
  end if;
  -- The previous round finished by both players, this one not created yet
  if p_n < 2 or p_n > 5
     or exists (select 1 from public.challenge_rounds where challenge_id = c.id and n = p_n)
     or (select count(*) from public.challenge_plays
          where challenge_id = c.id and n = p_n - 1 and finished_at is not null) <> 2 then
    raise exception 'invalid_round';
  end if;
  insert into public.challenge_rounds (challenge_id, n, creator, topic, questions)
  values (c.id, p_n, me, p_topic, p_questions);
  update public.challenges set updated_at = now() where id = c.id;
end;
$$;

-- Hands out the questions of a round to the player in turn and starts their clock (the first
-- time only: opening the round again doesn't restart it). Errors: not_your_turn, invalid_round.
create or replace function public.start_challenge_round(p_challenge uuid, p_n integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  c public.challenges;
  r public.challenge_rounds;
  play public.challenge_plays;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  perform public.challenge_expire(me);
  select * into c from public.challenges where id = p_challenge and me in (challenger, opponent);
  if not found or c.status <> 'active' or c.turn <> me then
    raise exception 'not_your_turn';
  end if;
  select * into r from public.challenge_rounds where challenge_id = c.id and n = p_n;
  if not found then
    raise exception 'invalid_round';
  end if;
  insert into public.challenge_plays (challenge_id, n, player) values (c.id, p_n, me)
  on conflict do nothing;
  select * into play from public.challenge_plays where challenge_id = c.id and n = p_n and player = me;
  if play.finished_at is not null then
    raise exception 'invalid_round';
  end if;
  return jsonb_build_object(
    'n', r.n,
    'topic', r.topic,
    'questions', r.questions,
    'started_at', play.started_at,
    'settings', c.settings
  );
end;
$$;

-- Saves the answers of a round. When both have played it, the round goes to whoever got more
-- right (or, with the same number, was faster) and the match may be over; the turn moves on.
-- Errors: not_your_turn, invalid_round, invalid_answers.
create or replace function public.finish_challenge_round(p_challenge uuid, p_n integer, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  c public.challenges;
  r public.challenge_rounds;
  play public.challenge_plays;
  other uuid;
  theirs public.challenge_plays;
  right_answers integer;
  elapsed integer;
  mine_wins boolean;
  round_winner uuid;
  ch_rounds integer;
  op_rounds integer;
  match_winner uuid;
  over boolean := false;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  perform public.challenge_expire(me);
  select * into c from public.challenges where id = p_challenge and me in (challenger, opponent) for update;
  if not found or c.status <> 'active' or c.turn <> me then
    raise exception 'not_your_turn';
  end if;
  select * into r from public.challenge_rounds where challenge_id = c.id and n = p_n;
  select * into play from public.challenge_plays where challenge_id = c.id and n = p_n and player = me;
  if r.challenge_id is null or play.challenge_id is null or play.finished_at is not null then
    raise exception 'invalid_round';
  end if;
  if jsonb_typeof(p_answers) is distinct from 'array'
     or jsonb_array_length(p_answers) <> jsonb_array_length(r.questions)
     or octet_length(p_answers::text) > 10000 then
    raise exception 'invalid_answers';
  end if;

  select count(*) into right_answers from jsonb_array_elements(p_answers) a where (a ->> 'correct')::boolean is true;
  -- At most one hour counts: a round left open stays slow but doesn't overflow
  elapsed := least(extract(epoch from (now() - play.started_at)) * 1000, 3600000)::integer;
  update public.challenge_plays
     set finished_at = now(), correct = right_answers, time_ms = elapsed, answers = p_answers
   where challenge_id = c.id and n = p_n and player = me;

  other := case when me = c.challenger then c.opponent else c.challenger end;
  select * into theirs from public.challenge_plays where challenge_id = c.id and n = p_n and player = other;

  if theirs.finished_at is null then
    -- The other player plays this round now
    update public.challenges
       set turn = other, turn_deadline = now() + interval '48 hours', updated_at = now()
     where id = c.id;
  else
    -- Both played: who takes the round
    if right_answers <> theirs.correct then
      mine_wins := right_answers > theirs.correct;
    elsif elapsed <> theirs.time_ms then
      mine_wins := elapsed < theirs.time_ms;
    end if;
    round_winner := case when mine_wins is true then me when mine_wins is false then other end;
    ch_rounds := c.challenger_rounds + case when round_winner = c.challenger then 1 else 0 end;
    op_rounds := c.opponent_rounds + case when round_winner = c.opponent then 1 else 0 end;

    if ch_rounds >= 3 or op_rounds >= 3 or p_n >= 5 then
      over := true;
      match_winner := case when ch_rounds > op_rounds then c.challenger when op_rounds > ch_rounds then c.opponent end;
    end if;

    if over then
      update public.challenges
         set challenger_rounds = ch_rounds, opponent_rounds = op_rounds, status = 'finished',
             winner = match_winner, turn = null, turn_deadline = null, finished_at = now(), updated_at = now()
       where id = c.id;
      if match_winner is not null then
        perform public.challenge_award(match_winner, case when match_winner = c.challenger then c.opponent else c.challenger end);
      end if;
    else
      -- The one who played second creates the next round
      update public.challenges
         set challenger_rounds = ch_rounds, opponent_rounds = op_rounds,
             turn = me, turn_deadline = now() + interval '48 hours', updated_at = now()
       where id = c.id;
    end if;
  end if;

  return jsonb_build_object('correct', right_answers, 'time_ms', elapsed);
end;
$$;

-- Leaves a challenge. Before the opponent has played anything it is simply withdrawn
-- (cancelled by the challenger, declined by the opponent); later it is lost (the other wins).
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
    return case when me = c.challenger then 'cancelled' else 'declined' end;
  end if;
  update public.challenges
     set status = 'finished', winner = other, turn = null, turn_deadline = null, finished_at = now(), updated_at = now()
   where id = c.id;
  perform public.challenge_award(other, me);
  return 'lost';
end;
$$;

-- The caller's challenges: the active ones (their turn first) and the last 20 finished, with
-- what each player has to do. "next" is play (a round to play), create (the next round to
-- make), wait (the other's turn) or null (over).
create or replace function public.my_challenges()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  result jsonb;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  perform public.challenge_expire(me);

  with mine as (
    select c.*,
           case when c.challenger = me then c.opponent else c.challenger end as other,
           (select max(n) from public.challenge_rounds r where r.challenge_id = c.id) as rounds
      from public.challenges c
     where me in (c.challenger, c.opponent)
  ), listed as (
    select * from mine where status = 'active'
    union all
    (select * from mine where status <> 'active' order by finished_at desc nulls last limit 20)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', l.id,
           'status', l.status,
           'settings', l.settings,
           'challenger', l.challenger = me,
           'opponent', jsonb_build_object('id', p.id, 'nickname', p.nickname, 'avatar', p.avatar, 'photo_path', p.photo_path),
           'my_rounds', case when l.challenger = me then l.challenger_rounds else l.opponent_rounds end,
           'their_rounds', case when l.challenger = me then l.opponent_rounds else l.challenger_rounds end,
           'round', coalesce(l.rounds, 0),
           'next', case
              when l.status <> 'active' then null
              when l.turn <> me then 'wait'
              when exists (select 1 from public.challenge_plays pl
                            where pl.challenge_id = l.id and pl.n = l.rounds and pl.player = me and pl.finished_at is not null)
                then 'create'
              else 'play' end,
           'turn_deadline', l.turn_deadline,
           'winner', case when l.winner is null then null when l.winner = me then 'me' else 'them' end,
           'created_at', l.created_at,
           'finished_at', l.finished_at
         ) order by (l.status = 'active' and l.turn = me) desc, (l.status = 'active') desc,
                    coalesce(l.finished_at, l.updated_at) desc), '[]'::jsonb)
    into result
    from listed l
    join public.profiles p on p.id = l.other;
  return result;
end;
$$;

-- One challenge with its rounds. The other player's answers of a round are shown only after
-- the caller has played it too (no peeking). Error: not_found.
create or replace function public.challenge_detail(p_challenge uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  c public.challenges;
  other uuid;
  p public.profiles;
  rounds jsonb;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  perform public.challenge_expire(me);
  select * into c from public.challenges where id = p_challenge and me in (challenger, opponent);
  if not found then
    raise exception 'not_found';
  end if;
  other := case when c.challenger = me then c.opponent else c.challenger end;
  select * into p from public.profiles where id = other;

  select coalesce(jsonb_agg(jsonb_build_object(
           'n', r.n,
           'created_by_me', r.creator = me,
           'topic', r.topic,
           'questions', case when mine.finished_at is not null then r.questions end,
           'mine', case when mine.player is null then null else jsonb_build_object(
              'finished', mine.finished_at is not null, 'correct', mine.correct, 'time_ms', mine.time_ms, 'answers', mine.answers) end,
           'theirs', case when theirs.player is null then null else jsonb_build_object(
              'finished', theirs.finished_at is not null,
              'correct', case when mine.finished_at is not null then theirs.correct end,
              'time_ms', case when mine.finished_at is not null then theirs.time_ms end,
              'answers', case when mine.finished_at is not null then theirs.answers end) end
         ) order by r.n), '[]'::jsonb)
    into rounds
    from public.challenge_rounds r
    left join public.challenge_plays mine on mine.challenge_id = r.challenge_id and mine.n = r.n and mine.player = me
    left join public.challenge_plays theirs on theirs.challenge_id = r.challenge_id and theirs.n = r.n and theirs.player = other
   where r.challenge_id = c.id;

  return jsonb_build_object(
    'id', c.id,
    'status', c.status,
    'settings', c.settings,
    'challenger', c.challenger = me,
    'opponent', jsonb_build_object('id', p.id, 'nickname', p.nickname, 'avatar', p.avatar, 'photo_path', p.photo_path),
    'my_rounds', case when c.challenger = me then c.challenger_rounds else c.opponent_rounds end,
    'their_rounds', case when c.challenger = me then c.opponent_rounds else c.challenger_rounds end,
    'my_turn', c.status = 'active' and c.turn = me,
    'turn_deadline', c.turn_deadline,
    'winner', case when c.winner is null then null when c.winner = me then 'me' else 'them' end,
    'rounds', rounds
  );
end;
$$;

-- Wins, losses and the counter towards the next streak save.
create or replace function public.my_challenge_rewards()
returns jsonb
language plpgsql
stable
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
  select * into r from public.challenge_rewards where user_id = me;
  return jsonb_build_object(
    'wins', coalesce(r.wins, 0),
    'losses', coalesce(r.losses, 0),
    'save_counter', coalesce(r.save_counter, 0),
    'last_save_at', r.last_save_at,
    'next_save_at', case when r.last_save_at is null then null else r.last_save_at + interval '4 days' end,
    'saves_claimed', coalesce(r.saves_claimed, 0)
  );
end;
$$;

-- Turns 5 wins into a streak save, at most one every 4 days. The app calls it only when the
-- user has room for a save (fewer than the maximum): otherwise the counter waits at 5.
-- Returns true when the save was given.
create or replace function public.claim_challenge_save()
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
  update public.challenge_rewards
     set save_counter = 0, last_save_at = now(), saves_claimed = saves_claimed + 1
   where user_id = me
     and save_counter >= 5
     and (last_save_at is null or last_save_at <= now() - interval '4 days');
  return found;
end;
$$;

revoke all on function public.create_challenge(uuid, jsonb, jsonb, text) from public, anon;
revoke all on function public.create_challenge_round(uuid, integer, jsonb, text) from public, anon;
revoke all on function public.start_challenge_round(uuid, integer) from public, anon;
revoke all on function public.finish_challenge_round(uuid, integer, jsonb) from public, anon;
revoke all on function public.leave_challenge(uuid) from public, anon;
revoke all on function public.my_challenges() from public, anon;
revoke all on function public.challenge_detail(uuid) from public, anon;
revoke all on function public.my_challenge_rewards() from public, anon;
revoke all on function public.claim_challenge_save() from public, anon;
grant execute on function public.create_challenge(uuid, jsonb, jsonb, text) to authenticated;
grant execute on function public.create_challenge_round(uuid, integer, jsonb, text) to authenticated;
grant execute on function public.start_challenge_round(uuid, integer) to authenticated;
grant execute on function public.finish_challenge_round(uuid, integer, jsonb) to authenticated;
grant execute on function public.leave_challenge(uuid) to authenticated;
grant execute on function public.my_challenges() to authenticated;
grant execute on function public.challenge_detail(uuid) to authenticated;
grant execute on function public.my_challenge_rewards() to authenticated;
grant execute on function public.claim_challenge_save() to authenticated;

-- ---------------------------------------------------------------------------------------------
-- The profile of a friend also shows the record of the matches between the two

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
  won integer;
  lost integer;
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

  select count(*) filter (where winner = me), count(*) filter (where winner = p_friend)
    into won, lost
    from public.challenges
   where (challenger = me and opponent = p_friend) or (challenger = p_friend and opponent = me);

  return jsonb_build_object(
    'id', p.id,
    'nickname', p.nickname,
    'avatar', p.avatar,
    'photo_path', p.photo_path,
    'friends_since', since,
    'shared', sharing,
    'record', jsonb_build_object('won', won, 'lost', lost),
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
