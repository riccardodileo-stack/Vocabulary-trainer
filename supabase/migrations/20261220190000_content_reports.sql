-- Reports of wrong content seen in a quiz or a challenge: a wrong translation, an answer that
-- should be accepted, a wrong example sentence, a spelling mistake. Only for words that come from
-- the app (built-in list, challenges): the words the user wrote themselves they correct alone.
-- Saved here and mailed to the team (feedback-mail with { "content": id }). Max 30 a day.

create table public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid references auth.users (id) on delete set null,
  reason text not null check (reason in ('translation', 'my_answer', 'example', 'spelling')),
  origin text not null check (origin in ('bank', 'challenge')),
  bank_id text check (char_length(bank_id) <= 80),
  source_lang text not null check (source_lang in ('en', 'it', 'es', 'fr', 'de')),
  target_lang text not null check (target_lang in ('en', 'it', 'es', 'fr', 'de')),
  term text not null check (char_length(term) between 1 and 200),
  translation text check (char_length(translation) <= 500),
  given text check (char_length(given) <= 200),
  example text check (char_length(example) <= 1000),
  details text check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'fixed', 'rejected')),
  created_at timestamptz not null default now(),
  mailed_at timestamptz
);
create index content_reports_open on public.content_reports (created_at desc) where status = 'open';
alter table public.content_reports enable row level security;
revoke all on public.content_reports from anon, authenticated;

create or replace function public.report_content(
  p_reason text,
  p_origin text,
  p_bank_id text,
  p_source_lang text,
  p_target_lang text,
  p_term text,
  p_translation text,
  p_given text,
  p_example text,
  p_details text
)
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
  perform public.hit_rate_limit('content_report', 30, interval '1 day');
  insert into public.content_reports
    (reporter, reason, origin, bank_id, source_lang, target_lang, term, translation, given, example, details)
  values
    (me, p_reason, p_origin, nullif(trim(p_bank_id), ''), p_source_lang, p_target_lang, trim(p_term),
     nullif(trim(p_translation), ''), nullif(trim(p_given), ''), nullif(trim(p_example), ''), nullif(trim(p_details), ''))
  returning id into new_id;
  return new_id;
exception
  when check_violation or not_null_violation then
    raise exception 'invalid_report';
end;
$$;
revoke all on function public.report_content(text, text, text, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.report_content(text, text, text, text, text, text, text, text, text, text) to authenticated;
