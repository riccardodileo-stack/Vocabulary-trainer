-- Example sentences of the built-in words (content/wordBank.ts in the app): one per word and
-- language, written by us and parallel (the same sentence in en/it/es/fr/de). They live here and
-- not in the app, so the dictionary can grow without publishing a new version.
-- The app asks for them once when a training or a challenge round starts (3 s at most; without
-- an answer it starts anyway). Data: 20261220220100_bank_examples_data.sql (upsert, can be
-- re-run). To add or fix a sentence: insert ... on conflict (bank_id, lang) do update.

create table if not exists public.bank_examples (
  bank_id text not null check (length(bank_id) between 1 and 80),
  lang text not null check (lang in ('en', 'it', 'es', 'fr', 'de')),
  sentence text not null check (length(sentence) between 1 and 200),
  updated_at timestamptz not null default now(),
  primary key (bank_id, lang)
);

-- RLS on and no policies: read only through the function below
alter table public.bank_examples enable row level security;
revoke all on public.bank_examples from anon, authenticated;

create or replace function public.bank_examples(p_ids text[], p_langs text[])
returns table (bank_id text, lang text, sentence text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if coalesce(array_length(p_ids, 1), 0) > 300 or coalesce(array_length(p_langs, 1), 0) > 5 then
    raise exception 'too_many';
  end if;
  return query
    select e.bank_id, e.lang, e.sentence
    from public.bank_examples e
    where e.bank_id = any (p_ids) and e.lang = any (p_langs);
end;
$$;

revoke all on function public.bank_examples(text[], text[]) from public;
grant execute on function public.bank_examples(text[], text[]) to anon, authenticated;
