-- Words of the day: same settings, same words; what one already knows is skipped; other
-- settings from tomorrow; at most 3 replacements a day.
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
  wa jsonb;
  wb jsonb;
  w jsonb;
  first_ids text[];
begin
  perform pg_temp.act_as(a);
  wa := public.daily_words('en', 'it', 'beginner', '{}', '{}');
  perform pg_temp.act_as(b);
  wb := public.daily_words('en', 'it', 'beginner', '{}', '{}');
  perform pg_temp.check(jsonb_array_length(wa -> 'ids') = 5, '5 parole al giorno');
  perform pg_temp.check(wa -> 'ids' = wb -> 'ids', 'stesse impostazioni, stesse parole');
  perform pg_temp.check((wa ->> 'day')::date = public.daily_today(), 'il giorno è quello italiano del server');

  -- C already has the first word of the day: it is skipped, the others are the same
  first_ids := array(select jsonb_array_elements_text(wa -> 'ids'));
  perform pg_temp.act_as(pg_temp.new_user());
  w := public.daily_words('en', 'it', 'beginner', '{}', array[first_ids[1]]);
  perform pg_temp.check(not (w -> 'ids') ? first_ids[1], 'la parola che si ha già viene saltata');
  perform pg_temp.check((w -> 'ids') ? first_ids[2] and (w -> 'ids') ? first_ids[5], 'le altre restano quelle di tutti');

  -- A changes level: same words until tomorrow
  perform pg_temp.act_as(a);
  w := public.daily_words('en', 'it', 'advanced', '{food}', '{}');
  perform pg_temp.check(w -> 'ids' = wa -> 'ids' and w ->> 'level' = 'beginner', 'livello e categorie nuovi valgono da domani');

  -- "I already know it": 3 replacements, then no more; never a word already seen today
  w := public.daily_replace('en', 'it', first_ids[1], array[first_ids[1]]);
  perform pg_temp.check(not (w -> 'ids') ? first_ids[1] and (w ->> 'replaced')::int = 1, 'prima sostituzione');
  w := public.daily_replace('en', 'it', first_ids[2], '{}');
  perform pg_temp.check(not (w -> 'ids') ? first_ids[1] and not (w -> 'ids') ? first_ids[2], 'una parola tolta non torna');
  w := public.daily_replace('en', 'it', first_ids[3], '{}');
  w := public.daily_replace('en', 'it', first_ids[4], '{}');
  perform pg_temp.check((w ->> 'replaced')::int = 3 and (w -> 'ids') ? first_ids[4], 'dopo 3 sostituzioni la parola resta');
  perform pg_temp.check(jsonb_array_length(w -> 'ids') = 5, 'sempre 5 parole');

  -- An app that doesn't say which lists it knows gets only words of the first one
  insert into public.bank_words (id, level, topics, text, list)
  select 'prova-' || n, 'C2', '{sport}', jsonb_build_object('en', 'test' || n, 'it', 'prova' || n), 99 from generate_series(1, 50) n;
  perform pg_temp.act_as(pg_temp.new_user());
  w := public.daily_words('en', 'it', 'advanced', '{sport}', '{}');
  perform pg_temp.check(jsonb_array_length(w -> 'ids') = 5, 'app vecchia: comunque 5 parole');
  perform pg_temp.check(not exists (select 1 from jsonb_array_elements_text(w -> 'ids') i join public.bank_words b on b.id = i where b.list > 1),
                        'app vecchia: nessuna parola che non conosce');
  w := public.daily_replace('en', 'it', w -> 'ids' ->> 0, '{}');
  perform pg_temp.check(not exists (select 1 from jsonb_array_elements_text(w -> 'ids') i join public.bank_words b on b.id = i where b.list > 1),
                        'app vecchia: neanche nelle sostituzioni');
  perform pg_temp.act_as(pg_temp.new_user());
  w := public.daily_words('en', 'it', 'advanced', '{sport}', array(select id from public.bank_words where list < 99), 99);
  perform pg_temp.check(jsonb_array_length(w -> 'ids') = 5 and (w -> 'ids' ->> 0) like 'prova-%', 'app nuova: riceve anche la lista nuova');
end;
$t$;

select 'OK: daily_words' as risultato;

rollback;
