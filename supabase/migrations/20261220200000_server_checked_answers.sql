-- Written answers of the challenges checked on the server (before: the app's verdict was kept,
-- so a changed app could cheat). The app now ends a round through the Edge Function finish-round,
-- which checks the written answers with the app's own tolerant check and then calls
-- finish_challenge_round_as (only the service role can). finish_challenge_round (the old way,
-- where the app's verdict on written answers is kept) stays until every tester has the new app:
-- then it is switched off with the migration described in README.md ("Risposte scritte").

create or replace function public.finish_challenge_round_as(p_user uuid, p_challenge uuid, p_n integer, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := p_user;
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
  -- built-in list, or the text of a translation). Written answers: checked by the Edge Function
  -- finish-round with the app's tolerant check (accents, articles, typos), the only caller.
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

  return jsonb_build_object('correct', right_answers, 'time_ms', elapsed, 'answers', checked);
end;
$$;
revoke all on function public.finish_challenge_round_as(uuid, uuid, integer, jsonb) from public, anon, authenticated;
grant execute on function public.finish_challenge_round_as(uuid, uuid, integer, jsonb) to service_role;
