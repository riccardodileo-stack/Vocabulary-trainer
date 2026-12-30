-- The app no longer asks other sites for words and sentences: they are here.
--   dictionary_senses     one row per sense, with its words in the five languages (Wiktionary)
--   dictionary_synonyms   words with the same meaning, for each word (Wiktionary)
--   tatoeba_sentences     a selection of Tatoeba, each sentence with its author and licence
--   tatoeba_pairs         which sentence translates which
-- The data (dictionary.tsv, synonyms.tsv, sentences.tsv, pairs.tsv) are made by the app's
-- design/word-data and loaded with scripts/load_word_data.py: this file only prepares the tables.
-- Our own sentences stay in bank_examples: search_examples looks there first.
-- No personal data here. RLS on, no rules: read only through the functions below, by who is signed in.

-- ---------------------------------------------------------------------------------------------
-- 1. Keys: the form in which two spellings of a word are the same (no capitals, accents, "to").
--    Same rule as dictionaryKey in app/src/domain/dictionary.ts.

create or replace function public.dictionary_key(p_text text)
returns text
language sql immutable parallel safe
set search_path = ''
as $$
  select regexp_replace(
    replace(translate(lower(btrim(p_text)), 'àáâãäåèéêëìíîïòóôõöùúûüçñ', 'aaaaaaeeeeiiiiooooouuuucn'), '’', ''''),
    '^to ', '')
$$;

create or replace function public.dictionary_keys(en text[], it text[], es text[], fr text[], de text[])
returns text[]
language sql immutable parallel safe
set search_path = ''
as $$
  select array(
    select 'en:' || public.dictionary_key(x) from unnest(en) x union
    select 'it:' || public.dictionary_key(x) from unnest(it) x union
    select 'es:' || public.dictionary_key(x) from unnest(es) x union
    select 'fr:' || public.dictionary_key(x) from unnest(fr) x union
    select 'de:' || public.dictionary_key(x) from unnest(de) x)
$$;

/** The words of a sentence, for the search: lower case and without accents. */
create or replace function public.example_words(p_text text)
returns tsvector
language sql immutable parallel safe
set search_path = ''
as $$
  select to_tsvector('pg_catalog.simple'::regconfig,
    replace(replace(translate(lower(p_text), 'àáâãäåèéêëìíîïòóôõöùúûüçñ', 'aaaaaaeeeeiiiiooooouuuucn'), '’', ' '), '''', ' '))
$$;

-- ---------------------------------------------------------------------------------------------
-- 2. Tables

create table if not exists public.dictionary_senses (
  -- 't' = a sense of an English word with its translations; 'd' = a word of another language and its
  -- definition in English (only two languages filled)
  kind        "char" not null check (kind in ('t', 'd')),
  pos         text not null check (pos in ('noun', 'verb', 'adjective', 'other')),
  gloss       text not null default '',
  -- In how many languages Wiktionary translates it: the everyday senses first
  popularity  smallint not null default 0,
  topics      text[],
  en text[], it text[], es text[], fr text[], de text[]
);
create index if not exists dictionary_senses_keys on public.dictionary_senses
  using gin (public.dictionary_keys(en, it, es, fr, de)) with (fastupdate = off);

create table if not exists public.dictionary_synonyms (
  lang  text not null check (lang in ('en', 'it', 'es', 'fr', 'de')),
  term  text not null,
  words text[] not null,
  primary key (lang, term)
);

create table if not exists public.tatoeba_sentences (
  -- The number on tatoeba.org: with the author it is the credit the licence asks for
  id     integer primary key,
  lang   text not null check (lang in ('en', 'it', 'es', 'fr', 'de')),
  text   text not null check (length(text) between 1 and 200),
  author text not null check (author ~ '^[^][:space:]]{1,40}$'),
  -- true = CC0 (given to everybody), false = CC BY 2.0 FR
  cc0    boolean not null default false
);
create index if not exists tatoeba_sentences_words on public.tatoeba_sentences
  using gin (public.example_words(text)) with (fastupdate = off);

create table if not exists public.tatoeba_pairs (
  a integer not null references public.tatoeba_sentences on delete cascade,
  b integer not null references public.tatoeba_sentences on delete cascade,
  primary key (a, b)
);
create index if not exists tatoeba_pairs_back on public.tatoeba_pairs (b, a);

create index if not exists bank_examples_words on public.bank_examples using gin (public.example_words(sentence));

alter table public.dictionary_senses enable row level security;
alter table public.dictionary_synonyms enable row level security;
alter table public.tatoeba_sentences enable row level security;
alter table public.tatoeba_pairs enable row level security;
revoke all on public.dictionary_senses, public.dictionary_synonyms, public.tatoeba_sentences, public.tatoeba_pairs
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- 3. Functions for the app

/**
 * The senses of a word: its words in the studied language (`words`, more than one = synonyms) and in
 * the native one (`translations`, null when that sense has none: it still says the kind of word).
 */
create or replace function public.dictionary_lookup(p_source text, p_target text, p_term text)
returns table (pos text, gloss text, popularity smallint, topics text[], words text[], translations text[])
language sql stable security definer
set search_path = ''
as $$
  with found as (
    select d.kind, d.pos, d.gloss, d.popularity, d.topics,
      case p_source when 'en' then d.en when 'it' then d.it when 'es' then d.es when 'fr' then d.fr when 'de' then d.de end as words,
      case p_target when 'en' then d.en when 'it' then d.it when 'es' then d.es when 'fr' then d.fr when 'de' then d.de end as translations
    from public.dictionary_senses d
    where p_source <> p_target and length(p_term) between 1 and 80
      and public.dictionary_keys(d.en, d.it, d.es, d.fr, d.de) @> array[p_source || ':' || public.dictionary_key(p_term)]
  )
  select f.pos, f.gloss, f.popularity, coalesce(f.topics, '{}'), f.words, f.translations
  from found f
  -- The definitions of the other languages read backwards ("ictus: stroke" for "stroke") repeat
  -- the same thing many times: only for the English words without translations of their own
  where f.kind = 't' or p_source <> 'en'
     or not exists (select 1 from found t where t.kind = 't' and t.translations is not null)
  order by f.popularity desc, f.gloss
  limit 60
$$;

/** Words of the same language with the same meaning, the closest first. */
create or replace function public.dictionary_synonyms_of(p_lang text, p_term text)
returns text[]
language sql stable security definer
set search_path = ''
as $$
  select coalesce((select s.words from public.dictionary_synonyms s
                   where s.lang = p_lang and s.term = public.dictionary_key(p_term)), '{}')
$$;

/**
 * Sentences with a word, and their translation. `p_roots`: how each word of the term begins
 * (searchRoots in app/src/domain/exampleMatch.ts); the app then keeps the right ones. Ours first
 * (no number), then those of Tatoeba with number, author and licence of both sentences.
 */
create or replace function public.search_examples(p_roots text[], p_source text, p_target text)
returns table (sentence text, translation text,
               sentence_id integer, sentence_author text, sentence_cc0 boolean,
               translation_id integer, translation_author text, translation_cc0 boolean)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  -- Only letters get into the query, so what the app sends can't change its meaning; a single
  -- letter would match half of the sentences
  v_roots text[] := array(
    select r from (select regexp_replace(public.dictionary_key(x), '[^[:alpha:]]', '', 'g') as r, n
                   from unnest(p_roots) with ordinality u(x, n)) c
    where length(r) between 2 and 40 order by n);
  v_query tsquery;
begin
  if coalesce(cardinality(p_roots), 0) > 6 or coalesce(cardinality(v_roots), 0) = 0 or p_source = p_target then
    return;
  end if;
  v_query := to_tsquery('pg_catalog.simple'::regconfig, array_to_string(array(select r || ':*' from unnest(v_roots) r), ' <-> '));
  return query
    (select e.sentence, o.sentence, null::integer, null::text, null::boolean, null::integer, null::text, null::boolean
       from public.bank_examples e
       join public.bank_examples o on o.bank_id = e.bank_id and o.lang = p_target
      where e.lang = p_source and public.example_words(e.sentence) @@ v_query
      order by length(e.sentence), e.bank_id limit 40);
  return query
    with hits as materialized (
      select s.* from public.tatoeba_sentences s where s.lang = p_source and public.example_words(s.text) @@ v_query
    ),
    linked as (
      select h.id as here, p.b as there from hits h join public.tatoeba_pairs p on p.a = h.id
      union
      select h.id, p.a from hits h join public.tatoeba_pairs p on p.b = h.id
    )
    select h.text, o.text, h.id, h.author, h.cc0, o.id, o.author, o.cc0
      from linked l join hits h on h.id = l.here
      join public.tatoeba_sentences o on o.id = l.there and o.lang = p_target
     order by length(h.text), h.id, o.id limit 60;
end;
$$;

revoke all on function public.dictionary_key(text), public.dictionary_keys(text[], text[], text[], text[], text[]),
  public.example_words(text), public.dictionary_lookup(text, text, text), public.dictionary_synonyms_of(text, text),
  public.search_examples(text[], text, text) from public, anon, authenticated;
grant execute on function public.dictionary_lookup(text, text, text), public.dictionary_synonyms_of(text, text),
  public.search_examples(text[], text, text) to authenticated;
