-- Challenges: the number of rounds is chosen when starting (best of 1, 3, 5 or 7; before it
-- was always 5) and the "Show an example" help costs 3 seconds on the round's time.
--
-- settings.rounds: 1, 3, 5 or 7 (missing in older challenges = 5). The match ends when one
-- player has more than half of the rounds, or after the last one.
-- Answers: {"correct", "given", "pick", "example": true}; every answer with "example" adds
-- challenge_example_ms() to the time measured by the server.

alter table public.challenge_rounds drop constraint if exists challenge_rounds_n_check;
alter table public.challenge_rounds add constraint challenge_rounds_n_check check (n between 1 and 7);

create or replace function public.challenge_rounds_of(p_settings jsonb)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case when p_settings ->> 'rounds' in ('1', '3', '5', '7') then (p_settings ->> 'rounds')::integer else 5 end
$$;

/** Milliseconds added to the round's time for each example used. */
create or replace function public.challenge_example_ms()
returns integer
language sql
immutable
set search_path = ''
as $$ select 3000 $$;

revoke all on function public.challenge_rounds_of(jsonb) from public, anon, authenticated;
revoke all on function public.challenge_example_ms() from public, anon, authenticated;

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
     or (p_settings ->> 'count')::numeric not between 3 and 20
     -- Number of rounds (best of 1, 3, 5 or 7); missing = 5, as before
     or (p_settings ? 'rounds' and coalesce(p_settings ->> 'rounds', '') not in ('1', '3', '5', '7')) then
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
  if p_n < 2 or p_n > public.challenge_rounds_of(c.settings)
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
  q jsonb;
  a jsonb;
  pick text;
  ok boolean;
  checked jsonb := '[]'::jsonb;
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

  -- At most one hour counts: a round left open stays slow but doesn't overflow
  elapsed := least(extract(epoch from (now() - play.started_at)) * 1000, 3600000)::integer;
  -- Faster than a person can answer (the app shows each answer for 0.7 s): sent by a script
  if elapsed < 500 * jsonb_array_length(r.questions) then
    raise exception 'too_fast';
  end if;
  -- Each "Show an example" used costs 3 seconds
  elapsed := elapsed + public.challenge_example_ms() * (
    select count(*) from jsonb_array_elements(p_answers) x where jsonb_typeof(x) = 'object' and (x ->> 'example') = 'true'
  );

  -- Right or wrong. Multiple choice: checked here from the option picked (the id of the
  -- built-in list, or the text of a translation), whatever the app says. Written answers need
  -- the app's tolerant check (accents, articles, typos): the app's verdict is kept.
  right_answers := 0;
  for i in 0 .. jsonb_array_length(r.questions) - 1 loop
    q := r.questions -> i;
    a := p_answers -> i;
    if jsonb_typeof(a) is distinct from 'object' or jsonb_typeof(a -> 'correct') is distinct from 'boolean'
       or octet_length(coalesce(a ->> 'given', '')) > 200 then
      raise exception 'invalid_answers';
    end if;
    if jsonb_typeof(q -> 'options') = 'array' then
      pick := a ->> 'pick';
      ok := pick is not null and (q -> 'options') ? pick and (
        case
          when q ? 'bank' then pick = q ->> 'bank'
          else exists (
            select 1
              from jsonb_array_elements_text(q -> 'meanings') meaning,
                   regexp_split_to_table(meaning, '\s*/\s*') part
             where lower(trim(part)) = lower(trim(pick))
          )
        end
      );
    else
      ok := (a ->> 'correct')::boolean;
    end if;
    if ok then
      right_answers := right_answers + 1;
    end if;
    checked := checked || jsonb_build_array(
      jsonb_build_object('correct', ok, 'given', left(coalesce(a ->> 'given', ''), 100))
      || case when (a ->> 'example') = 'true' then jsonb_build_object('example', true) else '{}'::jsonb end
    );
  end loop;
  update public.challenge_plays
     set finished_at = now(), correct = right_answers, time_ms = elapsed, answers = checked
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

    -- Best of N: over when one can't be caught any more, or after the last round
    if ch_rounds >= public.challenge_rounds_of(c.settings) / 2 + 1
       or op_rounds >= public.challenge_rounds_of(c.settings) / 2 + 1
       or p_n >= public.challenge_rounds_of(c.settings) then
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

