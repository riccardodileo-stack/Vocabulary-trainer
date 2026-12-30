# Loads our dictionary and our selection of Tatoeba into the server (migration 20261230100000).
# The files are made by the app's design/word-data (see its README): dictionary.tsv,
# synonyms.tsv, sentences.tsv, pairs.tsv. Each table is filled in a copy and swapped at the end, so the
# app never sees it half empty; it can be run again with new files.
#
#   python3 supabase/scripts/load_word_data.py <folder with the four files>    (from the repo root)
# The files may also be compressed (dictionary.tsv.gz...), as in the public repository echo-word-data.
# Interrupted (closed terminal, network)? Add --resume: it goes on from the rows already in the copies.
# --seconds N stops after about N seconds (exit code 3: run it again with --resume).
#
# Reads project and token from supabase/.temp (never printed). Uses the Management API ("Run a query").
import gzip, json, os, sys, time, urllib.error, urllib.request

ROWS = 2500

def setup():
    ref = open('supabase/.temp/project-ref').read().strip()
    token = open('supabase/.temp/access-token').read().strip()
    def query(sql, landed=None):
        """landed: before a retry, says whether the last try went through anyway (its answer got lost)."""
        request = urllib.request.Request(
            f'https://api.supabase.com/v1/projects/{ref}/database/query',
            data=json.dumps({'query': sql}).encode(),
            headers={'Authorization': f'Bearer {token}', 'content-type': 'application/json', 'user-agent': 'echo-word-data'},
            method='POST')
        for attempt in range(8):
            if attempt and landed and landed():
                return None
            try:
                with urllib.request.urlopen(request, timeout=90) as response:
                    return json.loads(response.read() or b'null')
            except urllib.error.HTTPError as error:
                body = error.read().decode()[:400]
                # Too many requests (the API allows a few per second) or the server busy: wait and retry
                if error.code in (429, 500, 502, 503, 504, 544) and attempt < 7:
                    print(f'  riprovo ({error.code})', flush=True)
                    time.sleep(min(60, 5 * 2 ** attempt))
                    continue
                raise SystemExit(f'HTTP {error.code}: {body}')
            except OSError as error:
                # Network: no answer, connection cut, time out
                if attempt < 7:
                    print(f'  riprovo (rete: {type(error).__name__})', flush=True)
                    time.sleep(min(60, 5 * 2 ** attempt))
                    continue
                raise SystemExit(f'Rete: {error}')
    return query

def array(cell):
    # "{"a","b"}" (or \N) -> list
    if cell == '\\N':
        return None
    return [part for part in cell[2:-2].split('","')] if cell != '{}' else []

TABLES = {
    'dictionary_senses': ('dictionary.tsv', ['kind', 'pos', 'gloss', 'popularity', 'topics', 'en', 'it', 'es', 'fr', 'de'],
                          'kind "char", pos text, gloss text, popularity smallint, topics text[], en text[], it text[], es text[], fr text[], de text[]'),
    'dictionary_synonyms': ('synonyms.tsv', ['lang', 'term', 'words'], 'lang text, term text, words text[]'),
    'tatoeba_sentences': ('sentences.tsv', ['id', 'lang', 'text', 'author', 'cc0'], 'id integer, lang text, text text, author text, cc0 boolean'),
    'tatoeba_pairs': ('pairs.tsv', ['a', 'b'], 'a integer, b integer'),
}
ARRAYS = {'topics', 'en', 'it', 'es', 'fr', 'de', 'words'}

def rows_of(path, columns):
    lines = open(path, encoding='utf-8') if os.path.exists(path) else gzip.open(path + '.gz', 'rt', encoding='utf-8')
    for line in lines:
        cells = line.rstrip('\n').split('\t')
        row = {}
        for name, cell in zip(columns, cells):
            if name in ARRAYS:
                row[name] = array(cell)
            elif name in ('popularity', 'id', 'a', 'b'):
                row[name] = int(cell)
            elif name == 'cc0':
                row[name] = cell == 't'
            else:
                row[name] = cell
        yield row

# Built on the empty copies, before the rows: each batch then adds its part, and no single request
# runs for long (the server stops long requests). Same names as in the migration, with _load.
INDEXES = {
    'dictionary_senses': ['create index {t}_keys on public.{t} using gin (public.dictionary_keys(en, it, es, fr, de)) with (fastupdate = off)'],
    'dictionary_synonyms': ['alter table public.{t} add constraint {t}_pkey primary key (lang, term)'],
    'tatoeba_sentences': ['alter table public.{t} add constraint {t}_pkey primary key (id)',
                          'create index {t}_words on public.{t} using gin (public.example_words(text)) with (fastupdate = off)'],
    'tatoeba_pairs': ['alter table public.{t} add constraint {t}_pkey primary key (a, b)', 'create index {t}_back on public.{t} (b, a)'],
}
RENAME = {
    'dictionary_senses': ['alter index public.dictionary_senses_load_keys rename to dictionary_senses_keys'],
    'dictionary_synonyms': ['alter table public.dictionary_synonyms rename constraint dictionary_synonyms_load_pkey to dictionary_synonyms_pkey'],
    'tatoeba_sentences': ['alter table public.tatoeba_sentences rename constraint tatoeba_sentences_load_pkey to tatoeba_sentences_pkey',
                          'alter index public.tatoeba_sentences_load_words rename to tatoeba_sentences_words'],
    'tatoeba_pairs': ['alter table public.tatoeba_pairs rename constraint tatoeba_pairs_load_pkey to tatoeba_pairs_pkey',
                      'alter index public.tatoeba_pairs_load_back rename to tatoeba_pairs_back'],
}

def main():
    args = sys.argv[1:]
    resume = '--resume' in args
    seconds = float(args[args.index('--seconds') + 1]) if '--seconds' in args else None
    folder = [a for i, a in enumerate(args) if not a.startswith('--') and (i == 0 or args[i - 1] != '--seconds')][0]
    started = time.time()
    query = setup()
    lines = {}
    # Pairs point to sentences: the sentences first, then the pairs; and swapped together
    for table in ('dictionary_senses', 'dictionary_synonyms', 'tatoeba_sentences', 'tatoeba_pairs'):
        name, columns, types = TABLES[table]
        load = f'{table}_load'
        there = query(f"select to_regclass('public.{load}') is not null there")[0]['there']
        if resume and there:
            # Batches go in file order, each whole or not at all: the rows there are the first ones of the file
            done = int(query(f'select count(*) n from public.{load}')[0]['n'])
        else:
            query(f'drop table if exists public.{load}; create table public.{load} (like public.{table} including defaults including constraints);'
                  f' alter table public.{load} enable row level security; revoke all on public.{load} from public, anon, authenticated; '
                  + '; '.join(i.format(t=load) for i in INDEXES[table]) + ';')
            done = 0
        skip = done
        batch = []
        def send():
            nonlocal done
            data = json.dumps(batch, ensure_ascii=False).replace('$', '')
            def landed():
                # The rows are already there: the try went through, only its answer was lost
                count = int(query(f'select count(*) n from public.{load}')[0]['n'])
                if count not in (done, done + len(batch)):
                    raise SystemExit(f'{load}: {count} righe, attese {done} o {done + len(batch)}. Tabelle vere non toccate: rilanciare.')
                return count == done + len(batch)
            query(f'insert into public.{load} ({", ".join(columns)}) select {", ".join(columns)} '
                  f'from jsonb_to_recordset($json${data}$json$::jsonb) as x({types});', landed)
            done += len(batch)
            print(f'{table}: {done}', flush=True)
        def time_up():
            if seconds and time.time() - started > seconds:
                print(f'DA CONTINUARE ({table}: {done}): rilanciare con --resume', flush=True)
                sys.exit(3)
        for row in rows_of(os.path.join(folder, name), columns):
            if skip:
                skip -= 1
                continue
            batch.append(row)
            if len(batch) == ROWS:
                send(); batch = []
                time_up()
        if batch:
            send()
        lines[table] = done
        time_up()
    # A batch sent twice (a retry after an answer that got lost) or one missing: the real tables are not touched
    counts = query('select ' + ', '.join(f'(select count(*) from public.{t}_load) {t}' for t in lines))[0]
    wrong = {t: (counts[t], n) for t, n in lines.items() if int(counts[t]) != n}
    if wrong:
        raise SystemExit(f'Le copie non tornano (righe nel database, righe nei file): {wrong}. Tabelle vere non toccate: rilanciare.')
    # The swap: the copies take the place of the tables, all together
    query('begin;\n'
          'drop table public.tatoeba_pairs, public.tatoeba_sentences, public.dictionary_synonyms, public.dictionary_senses;\n'
          + ''.join(f'alter table public.{t}_load rename to {t};\n' for t in lines)
          + ''.join(r + ';\n' for t in lines for r in RENAME[t])
          + 'alter table public.tatoeba_pairs add constraint tatoeba_pairs_a_fkey foreign key (a) references public.tatoeba_sentences on delete cascade,\n'
          '  add constraint tatoeba_pairs_b_fkey foreign key (b) references public.tatoeba_sentences on delete cascade;\n'
          'commit;')
    query('analyze public.dictionary_senses; analyze public.dictionary_synonyms; analyze public.tatoeba_sentences; analyze public.tatoeba_pairs;')
    print(query("select relname, pg_size_pretty(pg_total_relation_size(oid)) from pg_class where relkind = 'r' and relname in "
                "('dictionary_senses', 'dictionary_synonyms', 'tatoeba_sentences', 'tatoeba_pairs')"))
    print(query("select (select count(*) from public.dictionary_lookup('en', 'it', 'stroke')) stroke, "
                "(select count(*) from public.tatoeba_sentences) sentences, "
                "pg_size_pretty(pg_database_size(current_database())) database"))

if __name__ == '__main__':
    main()
