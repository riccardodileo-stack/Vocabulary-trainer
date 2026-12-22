-- Progress of the user on the server (nothing overwritten by an old copy), errors of the app
-- (counted, without the user, limited) and the functions of the backup.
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
  r jsonb;
  n int;
begin
  -- Progress: read, first copy, next copies
  perform pg_temp.act_as(a);
  r := public.save_progress(null, 0);
  perform pg_temp.check(r = '{"saved": false, "rev": 0, "data": null}', 'niente sul server la prima volta');
  r := public.save_progress('{"days": ["2026-12-20"]}', 0);
  perform pg_temp.check((r ->> 'saved')::boolean and (r ->> 'rev')::int = 1, 'prima copia');
  r := public.save_progress('{"days": ["2026-12-20", "2026-12-21"]}', 1);
  perform pg_temp.check((r ->> 'saved')::boolean and (r ->> 'rev')::int = 2, 'seconda copia');

  -- Another phone that hasn't seen the last copy: nothing is overwritten, it gets the last one
  r := public.save_progress('{"days": []}', 1);
  perform pg_temp.check(not (r ->> 'saved')::boolean and (r ->> 'rev')::int = 2 and jsonb_array_length(r -> 'data' -> 'days') = 2, 'una copia vecchia non sovrascrive');
  r := public.save_progress('{"days": []}', 0);
  perform pg_temp.check(not (r ->> 'saved')::boolean and (r ->> 'rev')::int = 2, 'neanche da un telefono nuovo');

  perform pg_temp.act_as(b);
  r := public.save_progress(null, 0);
  perform pg_temp.check(r -> 'data' = 'null', 'ognuno vede solo i suoi progressi');
  perform pg_temp.check_error('select public.save_progress(''[1]'', 0)', 'invalid_request', 'solo oggetti');
  perform pg_temp.check_error(format('select public.save_progress(jsonb_build_object(''x'', %L), 0)', repeat('x', 300001)), 'invalid_request', 'grandezza massima');

  -- Errors of the app: the same one is one row, without the user
  perform public.report_app_error('{"message": "prova: index 3 out of range", "place": "quiz", "fatal": true, "platform": "ios"}');
  perform public.report_app_error('{"message": "prova: index 7 out of range", "place": "quiz"}');
  select count into n from public.app_errors where message like 'prova: index%';
  perform pg_temp.check(n = 2, 'lo stesso errore si conta una volta sola');
  for i in 1..18 loop perform public.report_app_error('{"message": "prova: altro"}'); end loop;
  perform pg_temp.check_error('select public.report_app_error(''{"message": "prova"}'')', 'rate_limited', 'al massimo 20 errori all''ora');

  -- The backup knows every table, the ones referred to first, and no passwords
  r := public.backup_tables();
  perform pg_temp.check((select min(o) from jsonb_array_elements(r) with ordinality x(t, o) where t ->> 'name' = 'profiles')
                      < (select min(o) from jsonb_array_elements(r) with ordinality x(t, o) where t ->> 'name' = 'challenge_plays'), 'backup: prima le tabelle a cui si riferiscono le altre');
  perform pg_temp.check(not has_function_privilege('authenticated', 'public.backup_rows(text, integer, integer)', 'execute')
                    and not has_function_privilege('anon', 'public.backup_rows(text, integer, integer)', 'execute'), 'backup: non per gli utenti');
  perform pg_temp.check_error('select public.backup_rows(''auth.sessions'', 0, 10)', 'invalid_request', 'backup: niente sessioni');
end;
$t$;

select 'OK: progress' as risultato;

rollback;
