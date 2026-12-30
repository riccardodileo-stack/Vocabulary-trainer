# Dizionario e frasi del nostro server

Genera i dati delle tabelle `dictionary_senses`, `dictionary_synonyms`, `tatoeba_sentences` e
`tatoeba_pairs` (branch `server`, `migrations/20261230100000_own_dictionary.sql`). Con questi l'app
non chiede più significati, sinonimi, tipo di parola e frasi ad altri siti: le parole cercate restano
tra il telefono e il nostro server. Wiktionary e Tatoeba si chiedono solo per le parole che qui non ci sono.

## Da dove vengono i dati

| Dati | Fonte | Licenza |
|---|---|---|
| Dizionario e sinonimi | Wiktionary inglese, estratto in JSON da [kaikki.org](https://kaikki.org) (*Wiktextract*): `English`, `Italian`, `Spanish`, `French`, `German` (`kaikki.org-dictionary-<Lingua>.jsonl.gz`, ~870 MB in tutto) | CC BY-SA 4.0 |
| Parole più usate | [FrequencyWords](https://github.com/hermitdave/FrequencyWords) (`content/2018/<lingua>/<lingua>_50k.txt`), le stesse del modello delle categorie | CC BY-SA 4.0 |
| Frasi | Esportazioni settimanali di [Tatoeba](https://tatoeba.org/downloads): `<lin>_sentences_detailed.tsv.bz2`, `<lin>_sentences_CC0.tsv.bz2`, `<lin>-<lin>_links.tsv.bz2`, `users_sentences.csv`, `user_languages.tar.bz2` | CC BY 2.0 FR (o CC0) |

**Le licenze chiedono**: per Wiktionary e FrequencyWords di citarli e di distribuire i dati ricavati con
la stessa licenza (per questo i file finiscono anche nel repository pubblico `echo-word-data`); per
Tatoeba di citare **l'autore di ogni frase**: lo salviamo con la frase e l'app lo mostra sotto.
Tutte permettono l'uso commerciale.

## Come si generano

```sh
mkdir -p work/kai work/tat work/freq work/out && cd work
# Wiktionary (kaikki.org), una lingua alla volta
for L in English Italian Spanish French German; do
  curl -o kai/$L.jsonl.gz https://kaikki.org/dictionary/$L/kaikki.org-dictionary-$L.jsonl.gz; done
# Tatoeba
T=https://downloads.tatoeba.org/exports
for l in eng ita spa fra deu; do
  curl -o tat/$l.tsv.bz2 $T/per_language/$l/${l}_sentences_detailed.tsv.bz2
  curl -o tat/$l-cc0.tsv.bz2 $T/per_language/$l/${l}_sentences_CC0.tsv.bz2
  for m in eng ita spa fra deu; do [ $l \< $m ] && curl -o tat/$l-$m.tsv.bz2 $T/per_language/$l/$l-${m}_links.tsv.bz2; done
done
curl -o tat/users_sentences.csv $T/users_sentences.csv
curl -o tat/user_languages.tsv.bz2 $T/user_languages.tar.bz2
# parole più usate
for l in en it es fr de; do
  curl -o freq/$l.txt https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/$l/${l}_50k.txt; done

ln -s kai/English.jsonl.gz en.jsonl.gz
python3 ../../topic-model/wiktionary/extract.py          # ~1 min: groups.jsonl
python3 ../dictionary.py kai freq ../../../src/content/blockedWords.ts   # ~3 min: dictionary.tsv, synonyms.tsv
python3 ../sentences.py tat freq ../../../src/content/blockedWords.ts out  # ~25 min, 4 GB di memoria
mv dictionary.tsv synonyms.tsv out/
```

Poi, dalla radice del repository sul branch `server`: `python3 supabase/scripts/load_word_data.py <cartella out>`
(riempie delle copie e alla fine le scambia con le tabelle: l'app non le vede mai a metà).
E aggiornare il repository pubblico `echo-word-data` con i 4 file compressi (`gzip -9`).

## Il dizionario (`dictionary.py`)

1. **Sensi con le traduzioni** (`kind` = `t`): ogni tabella di traduzioni di una parola inglese
   (`groups.jsonl`, di `extract.py`) è un senso, con le sue parole in it/es/fr/de. Una tabella attaccata
   al senso sbagliato perde le categorie (`trust.py`). La **popolarità** è in quante lingue Wiktionary
   traduce quel senso: i sensi quotidiani prima (*stroke*: carezza 65, ictus 45, colpo 30…).
2. **Definizioni delle altre lingue** (`kind` = `d`): ogni senso di una parola italiana, spagnola,
   francese o tedesca con la sua definizione inglese (*casa* → house; home; family…), al massimo 6 per
   parola, solo per le 40.000 parole più usate o per quelle già nelle tabelle.
3. **Tolti**: sensi arcaici, obsoleti, dialettali, volgari, offensivi, sessuali o di droghe (l'app è dai
   14 anni), parole con cifre o simboli, i nomi propri poco tradotti, le parole del filtro dei nick.
4. Dentro un senso, la parola singola prima delle espressioni e la più usata prima della rara.
5. **Sinonimi**: quelli che Wiktionary elenca e le parole che stanno nello stesso senso, ma **solo se
   hanno anche una traduzione in comune** (Wiktionary mescola modi di dire e parenti lontani: *happy* →
   *please*); massimo 12, il più vicino prima.

Risultato del 30/12/2026: ~387.000 sensi, ~79.000 parole con sinonimi. Con le parole della lista
integrata (1204) in tutte le 20 coppie: la parola c'è nel 88–95% dei casi, con la nostra traduzione
nel 77–88%.

## Le frasi (`sentences.py`)

Delle ~4,6 milioni di frasi delle 5 lingue si tengono le **frasi buone**: 3–13 parole, iniziale
maiuscola, un solo punto finale, niente cifre, virgolette, sigle; solo parole tra le 45.000 più usate
(niente refusi né parole straniere); niente violenza, sesso, droghe, insulti, politica e religione come
tema, niente Tatoeba ed esperanto che parlano di sé; solo frasi con un autore e non bocciate dai
revisori. Si preferiscono gli autori **madrelingua**, le frasi approvate e quelle senza nomi propri.

Poi, coppia di lingue per coppia, dalla migliore in giù, si tiene una coppia di frasi solo se **mostra
una parola comune con una sua traduzione** (la parola in una frase, la traduzione nell'altra) e se serve
ancora: al massimo 3 frasi per parola, 1 per traduzione. Risultato: ~148.000 frasi in ~84.000 coppie.
Delle 5.000 parole più usate di ogni lingua ne mancano il 6–9%, quasi tutte escluse apposta (*kill*,
*merda*…) o scritte con il trattino (*peut-être*).

## Il modello che scrive frasi (`sentence-model/`)

Vedi il README della cartella.
