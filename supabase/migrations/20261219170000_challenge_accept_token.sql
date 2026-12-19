-- Accepting a challenge costs a token too (before only the challenger paid).
--
-- The opponent pays when opening round 1 the first time (start_challenge_round); without
-- tokens the answer is no_tokens and the challenge waits for one (after 48 hours it expires and
-- the challenger gets their token back, as before). The opponent's token is never given back.
-- leave_challenge: once the opponent has opened round 1 the challenge counts as accepted, so
-- leaving it is a defeat for whoever leaves (no more free cancel after the other has paid).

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
  wallet public.challenge_rewards;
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
  -- Accepting costs a token: the opponent pays when opening round 1 the first time (not when
  -- reopening it, not with the debug option "unlimited"). Without tokens: no_tokens, the
  -- challenge waits (and expires after 48 hours, giving the challenger's token back).
  if me = c.opponent and p_n = 1
     and not exists (select 1 from public.challenge_plays where challenge_id = c.id and n = 1 and player = me) then
    wallet := public.challenge_refill(me);
    if not wallet.unlimited then
      if wallet.tokens < 1 then
        raise exception 'no_tokens';
      end if;
      update public.challenge_rewards
         set tokens = tokens - 1,
             token_from = case when tokens >= 5 then now() else token_from end
       where user_id = me;
    end if;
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
  -- Accepted = the opponent opened round 1 (and paid its token): from then on leaving is a defeat
  answered := exists (
    select 1 from public.challenge_plays where challenge_id = c.id and player = c.opponent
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
