-- Moderation and limits: a photo removed twice suspends the account (and stops its challenges),
-- reactivation; per-user limits; nicknames.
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
  bad uuid := pg_temp.new_user();
  friend uuid := pg_temp.new_user();
  rep uuid;
  c uuid;
begin
  perform pg_temp.make_friends(bad, friend);
  perform pg_temp.act_as(bad);
  c := public.create_challenge(friend, '{"words":"bank","quiz":"choice","source":"en","count":3}',
    '[{"bank":"house","options":["house","water"]},{"bank":"water","options":["house","water"]},{"bank":"book","options":["book","dog"]}]');
  update public.profiles set photo_path = gen_random_uuid() || '/photo.jpg' where id = bad;
  insert into public.reports (reporter, reported, reason) values (friend, bad, 'photo') returning id into rep;

  perform public.admin_remove_photo(bad, rep);
  perform pg_temp.check((select photo_path from public.profiles where id = bad) is null, 'la foto è tolta');
  perform pg_temp.check((select status from public.reports where id = rep) = 'closed', 'la segnalazione è chiusa');
  perform pg_temp.check((select notice from public.user_notices where user_id = bad) = 'photo_removed', 'l''utente riceve l''avviso');
  perform pg_temp.check(not public.is_suspended(bad), 'al primo avviso l''account non è sospeso');

  perform public.admin_remove_photo(bad);
  perform pg_temp.check(public.is_suspended(bad), 'al secondo avviso l''account è sospeso');
  perform pg_temp.check((select status from public.challenges where id = c) = 'cancelled', 'le sue sfide si fermano');
  perform public.admin_unsuspend(bad);
  perform pg_temp.check(not public.is_suspended(bad), 'riattivazione');

  -- Per-user limits
  perform pg_temp.act_as(friend);
  perform public.hit_rate_limit('test', 3, interval '1 hour');
  perform public.hit_rate_limit('test', 3, interval '1 hour');
  perform public.hit_rate_limit('test', 3, interval '1 hour');
  perform pg_temp.check_error($$select public.hit_rate_limit('test', 3, interval '1 hour')$$, 'rate_limited', 'oltre il limite: rate_limited');

  -- Nicknames
  perform pg_temp.check_error($$select public.update_profile(p_nickname => 'Ab')$$, 'nickname', 'nick troppo corto o con maiuscole: rifiutato');
  perform pg_temp.check_error($$select public.update_profile(p_nickname => 'ciao ciao')$$, 'nickname', 'nick con uno spazio: rifiutato');
  perform pg_temp.check(not public.nickname_is_clean('xx' || (select word from public.blocked_words where char_length(word) >= 5 and not whole_only limit 1)),
    'una parola vietata dentro il nick viene riconosciuta');
  perform pg_temp.check(public.nickname_is_clean('stefano_92'), 'un nick normale va bene');
end;
$t$;

select 'OK: moderation' as risultato;

rollback;
