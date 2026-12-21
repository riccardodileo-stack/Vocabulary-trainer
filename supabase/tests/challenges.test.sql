-- Challenges: who wins a round and the match, multiple choice checked by the server, turns,
-- answers too fast, tokens. Two test users play a best of 3.
--
-- Run it in the SQL Editor (or with psql): everything happens in a transaction that is
-- cancelled at the end (rollback), so the test users and data disappear. No error = all the
-- checks passed; otherwise the error says which one ("FALLITO: ...").
-- The helpers (pg_temp.*) are at the top of every file, so each one can be pasted alone.
-- See the server README, "Test del server".

begin;

-- Helpers of the tests (copied at the top of every test file, so each file can be pasted alone
-- in the SQL Editor). They live in pg_temp: they disappear with the session.

-- Act as this user (what auth.uid() returns), like a call from the app
create or replace function pg_temp.act_as(p_user uuid) returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_user::text, ''), true);
  perform set_config('request.jwt.claims', case when p_user is null then '' else json_build_object('sub', p_user, 'role', 'authenticated')::text end, true);
end;
$f$;

-- A test user with a profile (nickname "ztest" + 8 random characters); afterwards acts as them
create or replace function pg_temp.new_user() returns uuid language plpgsql as $f$
declare
  new_id uuid := gen_random_uuid();
  nick text := 'ztest' || substr(md5(random()::text), 1, 8);
begin
  insert into auth.users (id, aud, role, email) values (new_id, 'authenticated', 'authenticated', nick || '@test.invalid');
  perform pg_temp.act_as(new_id);
  perform public.create_profile(nick);
  return new_id;
end;
$f$;

-- Two users as friends
create or replace function pg_temp.make_friends(p_a uuid, p_b uuid) returns void language sql as $f$
  insert into public.friendships (requester, addressee, status) values (p_a, p_b, 'accepted');
$f$;

-- A check: stops everything with "FALLITO: <what>" when false
create or replace function pg_temp.check(p_ok boolean, p_what text) returns void language plpgsql as $f$
begin
  if p_ok is not true then
    raise exception 'FALLITO: %', p_what;
  end if;
end;
$f$;

-- A statement that must fail with an error containing p_error
create or replace function pg_temp.check_error(p_sql text, p_error text, p_what text) returns void language plpgsql as $f$
declare
  failed text;
begin
  begin
    execute p_sql;
  exception when others then
    failed := sqlerrm;
  end;
  if failed is null then
    raise exception 'FALLITO: % (nessun errore, atteso %)', p_what, p_error;
  elsif position(p_error in failed) = 0 then
    raise exception 'FALLITO: % (errore "%", atteso %)', p_what, failed, p_error;
  end if;
end;
$f$;

do $t$
declare
  a uuid := pg_temp.new_user();
  b uuid := pg_temp.new_user();
  c uuid;
  ch public.challenges;
  q jsonb := '[{"bank":"house","options":["house","water","book","dog"]},
               {"bank":"water","options":["house","water","book","dog"]},
               {"term":"book","meanings":["libro"]}]';
  right3 jsonb := '[{"correct":false,"pick":"house"},{"correct":false,"pick":"water"},{"correct":true,"given":"libro"}]';
  -- One wrong pick; "correct": true sent by a cheating app on a choice question doesn't count
  right2 jsonb := '[{"correct":true,"pick":"dog"},{"correct":false,"pick":"water"},{"correct":true,"given":"libro"}]';
  res jsonb;
  tokens_b int;
begin
  perform pg_temp.make_friends(a, b);

  -- Round 1: A creates and plays (3 right in 10 s), B plays (2 right): A takes it
  perform pg_temp.act_as(a);
  c := public.create_challenge(b, '{"words":"bank","quiz":"choice","source":"en","count":3,"rounds":3}', q);
  perform public.start_challenge_round(c, 1);
  perform pg_temp.check_error(format('select public.finish_challenge_round_as(%L, %L, 1, %L)', a, c, right3), 'too_fast',
    'una manche finita subito viene rifiutata');
  update public.challenge_plays set started_at = now() - interval '10 seconds' where challenge_id = c and player = a;
  res := public.finish_challenge_round_as(a, c, 1, right3);
  perform pg_temp.check((res ->> 'correct')::int = 3, 'A: 3 risposte giuste su 3');
  perform pg_temp.check_error(format('select public.finish_challenge_round_as(%L, %L, 1, %L)', a, c, right3), 'not_your_turn',
    'A non può giocare due volte di fila');

  perform pg_temp.act_as(b);
  select tokens into tokens_b from public.challenge_refill(b);
  perform public.start_challenge_round(c, 1);
  perform pg_temp.check((select tokens from public.challenge_rewards where user_id = b) = tokens_b - 1,
    'accettare la sfida costa un gettone a B');
  update public.challenge_plays set started_at = now() - interval '5 seconds' where challenge_id = c and player = b;
  res := public.finish_challenge_round_as(b, c, 1, right2);
  perform pg_temp.check((res ->> 'correct')::int = 2, 'B: 2 giuste su 3, la scelta sbagliata non conta anche se l''app manda "correct": true');
  select * into ch from public.challenges where id = c;
  perform pg_temp.check(ch.challenger_rounds = 1 and ch.opponent_rounds = 0, 'manche 1 ad A (più risposte giuste, anche se più lento)');
  perform pg_temp.check(ch.status = 'active' and ch.turn = b, 'la sfida continua e la manche 2 la crea B (ha giocato per secondo)');

  -- Round 2: same right answers, B faster: B takes it
  perform public.create_challenge_round(c, 2, q);
  perform public.start_challenge_round(c, 2);
  update public.challenge_plays set started_at = now() - interval '8 seconds' where challenge_id = c and n = 2 and player = b;
  perform public.finish_challenge_round_as(b, c, 2, right3);
  perform pg_temp.act_as(a);
  perform public.start_challenge_round(c, 2);
  update public.challenge_plays set started_at = now() - interval '9 seconds' where challenge_id = c and n = 2 and player = a;
  perform public.finish_challenge_round_as(a, c, 2, right3);
  select * into ch from public.challenges where id = c;
  perform pg_temp.check(ch.challenger_rounds = 1 and ch.opponent_rounds = 1, 'a parità di risposte giuste vince il più veloce (B)');
  perform pg_temp.check(ch.status = 'active' and ch.turn = a, 'manche 3 da creare: tocca ad A');

  -- Round 3: A wins the round and the match
  perform public.create_challenge_round(c, 3, q);
  perform public.start_challenge_round(c, 3);
  update public.challenge_plays set started_at = now() - interval '6 seconds' where challenge_id = c and n = 3 and player = a;
  perform public.finish_challenge_round_as(a, c, 3, right3);
  perform pg_temp.act_as(b);
  perform public.start_challenge_round(c, 3);
  update public.challenge_plays set started_at = now() - interval '6 seconds' where challenge_id = c and n = 3 and player = b;
  perform public.finish_challenge_round_as(b, c, 3, right2);
  select * into ch from public.challenges where id = c;
  perform pg_temp.check(ch.status = 'finished' and ch.winner = a and ch.challenger_rounds = 2,
    'al meglio di 3: A vince 2-1 e la sfida è finita');
  perform pg_temp.check((select wins from public.challenge_rewards where user_id = a) >= 1, 'la vittoria è contata per A');
  perform pg_temp.check((select losses from public.challenge_rewards where user_id = b) >= 1, 'la sconfitta è contata per B');

  -- Not friends: no challenge
  perform pg_temp.act_as(pg_temp.new_user());
  perform pg_temp.check_error(format('select public.create_challenge(%L, %L, %L)', a,
    '{"words":"bank","quiz":"choice","source":"en","count":3}', q), 'not_friends', 'non si sfida chi non è amico');
end;
$t$;

select 'OK: challenges' as risultato;

rollback;
