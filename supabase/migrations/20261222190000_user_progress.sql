-- Progress that used to live only on the phone, so a new phone gets it back: training days (the
-- streak), days with a bonus save, record, perfect quizzes, completed blocks, dates of the medals,
-- words marked "I already know it". One row per user, one JSON object: the app knows its shape
-- (app/src/domain/progressSync.ts) and merges the copies of two phones; the server only keeps the
-- last one and its number (rev), so a phone can't overwrite changes it hasn't seen.

create table if not exists public.user_progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  rev integer not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.user_progress enable row level security;
revoke all on public.user_progress from anon, authenticated;

-- save_progress(data, rev): data = null only reads.
-- rev = the number of the copy the phone started from (0 = none on the server).
--   saved     -> {saved: true, rev: <new number>}
--   not saved -> {saved: false, rev, data}: another phone saved in the meantime (or only a
--                read); the app merges and tries again. rev 0 and data null = nothing yet.
create or replace function public.save_progress(p_data jsonb, p_rev integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v_rev integer;
  v_data jsonb;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  perform public.hit_rate_limit('save_progress', 300, interval '1 hour');

  if p_data is not null then
    if jsonb_typeof(p_data) <> 'object' or length(p_data::text) > 300000 then
      raise exception 'invalid_request';
    end if;
    if coalesce(p_rev, 0) = 0 then
      insert into public.user_progress (user_id, data) values (me, p_data)
      on conflict (user_id) do nothing
      returning rev into v_rev;
    else
      update public.user_progress set data = p_data, rev = rev + 1, updated_at = now()
      where user_id = me and rev = p_rev
      returning rev into v_rev;
    end if;
    if v_rev is not null then
      return jsonb_build_object('saved', true, 'rev', v_rev);
    end if;
  end if;

  select rev, data into v_rev, v_data from public.user_progress where user_id = me;
  return jsonb_build_object('saved', false, 'rev', coalesce(v_rev, 0), 'data', v_data);
end;
$$;
revoke all on function public.save_progress(jsonb, integer) from public, anon;
grant execute on function public.save_progress(jsonb, integer) to authenticated;
