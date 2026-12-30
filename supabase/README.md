# Server (Supabase)

Il server dell'app: database Postgres, login (ospiti e mail), storage delle foto e funzioni in TypeScript (*Edge Functions*).
Vive tutto in questa cartella e nel branch `server`: non tocca l'app.

## Cosa c'è

| File | A cosa serve |
|---|---|
| `config.toml` | configurazione del server locale (porte, login…) |
| `migrations/` | lo schema del database, un file per ogni modifica, in ordine di data |
| `seed.sql` | qualche riga di prova, caricata **solo** nel database locale |
| `templates/code.html` | testo della mail con il codice di 6 cifre (da caricare nel pannello, vedi *Login*) |
| `functions/_shared/contract.ts` | cosa ricevono e restituiscono le funzioni: lo stesso file andrà nell'app |
| `functions/classify-meaning/` | categorie e tipo di una traduzione, dalla tabella `meaning_topics` |

### Tabelle

- **`meaning_topics`**: una riga per *(lingua di partenza, lingua di arrivo, parola, traduzione)* → categorie (max 3) e tipo di parola, con chi le ha decise (`dictionary`, `model`, `user`). Condivisa da tutti: una coppia chiesta una volta non viene mai più chiesta al modello. Leggibile da tutti, scrivibile solo dalle funzioni. Le parole sono salvate in **forma chiave** (`keyForm` in `classify.ts`, uguale a `dictionaryForm` nell'app): minuscole, senza articolo o "to" iniziale, senza accenti (*"to bake"* → `bake`, *"la città"* → `citta`).
  Contiene già le **~408.000 coppie dei sensi di Wiktionary** (`source = 'dictionary'`, nelle due direzioni), caricate con `scripts/load_wiktionary.py` da `pairs.json` (generato da `app/design/topic-model/wiktionary/build.py`): la maggior parte delle domande non arriva mai al modello.
- ~~`model_usage` e `take_model_call`~~: tolti con `20261201150000_security.sql` (servivano a Gemini, tolto il 21/11/2026).

- **`profiles`**: il profilo pubblico di ogni utente (ospite o registrato): `id` = l'id nascosto dell'utente (`auth.users`), `nickname` **unico** (minuscolo, 3–20 caratteri `a-z 0-9 _ .`, inizia con una lettera), `friend_code` **unico** dato dal server (`K7M2-X9PQ`, mai modificato), `avatar` (id di un avatar disegnato, usato quando non c'è una foto). La chiave è l'`id`, non il nick: amicizie e serie puntano all'id, quindi il nick si può cambiare senza rompere nulla (e un nick lasciato libero da qualcuno non eredita i suoi amici).
- **`profiles.photo_path`** e bucket di storage **`avatars`** (`migrations/20261116200000_profile_photos.sql`): la foto profilo, nella cartella dell'utente `<id>/<nome casuale>.jpg` (JPEG/PNG/WebP, max 1 MB; l'app manda 512×512 JPEG). Lettura pubblica (si trova solo conoscendo il percorso, che vedono solo amici e richieste); scrivere, sostituire e cancellare solo nella propria cartella. Le funzioni accettano solo percorsi nella cartella di chi chiama (`invalid_photo` altrimenti).
- **`friendships`**: amicizie e richieste: `requester` → `addressee`, `status` `pending` o `accepted`. Una sola riga per coppia di utenti.
- **`streaks`** (`migrations/20261116220000_streaks.sql`): la serie di giorni di ogni utente, una riga per utente: `current_streak` (serie attuale), `best_streak` (record, **non scende mai**), `saves` (salvaserie disponibili, 0–2), `saves_earned` e `saves_used` (salvaserie guadagnati e usati da sempre), `last_training_day`, `as_of` (il giorno del telefono in cui i numeri sono stati calcolati) e `updated_at`. La calcola il telefono dai suoi giorni di allenamento (l'app è *local-first*) e la manda con `save_streak`; il server controlla solo che i numeri siano coerenti (`best ≥ current`, `used ≤ earned`, `as_of` non nel futuro). Ognuno legge la propria riga e quelle degli amici (non delle richieste), tranne quelle di chi nasconde le statistiche (`stats_hidden`); chi nasconde le proprie legge solo la sua (`shares_stats`). ⚠️ È una fotografia: se l'app non viene aperta per giorni la serie resta quella dell'ultimo `as_of` (l'app di chi guarda la porta a oggi contando i salvaserie).
- **Sfide** (`migrations/20261127200000_challenges.sql`): **`challenges`** (chi sfida, lo sfidato, `settings` jsonb, `status` `active`/`finished`/`declined`/`cancelled`/`expired`, di chi è il turno e fino a quando — 48 ore —, round vinti da ognuno, vincitore), **`challenge_rounds`** (numero 1–5, chi l'ha creato, categoria, `questions` jsonb: max 20 domande e 20 KB; ogni domanda può avere `example`, la frase del tasto *Mostra un esempio*, scelta dal telefono che crea il round), **`challenge_plays`** (una riga per giocatore e round: inizio e fine misurati dal server, risposte giuste, tempo in ms, risposte date) e **`challenge_rewards`** (per utente: vittorie, sconfitte, contatore 0–5 verso il salvaserie, ultimo salvaserie preso, quanti presi; da `20261201120000_challenge_tokens.sql` anche i **gettoni**: `tokens` 0–5, `token_from` da quando conta il prossimo, `unlimited` solo per il debug). Nessuno legge le tabelle direttamente (RLS senza regole): solo le funzioni qui sotto.
- **`profile_stats`** (`migrations/20261121120000_friend_profiles.sql`): il **riepilogo degli studi** che vedono gli amici, una riga per utente: `share` (l'interruttore *Mostra le mie statistiche agli amici*), `native_language`, `languages` (`[{code, words, learned}]`, max 10), `medals` (`{words: 320, streak: 12, …}`: il valore di ogni medaglia, i livelli li calcola l'app), `topics` (`[{id, words}]`, le 5 categorie con più parole), `learned_words` (`[{term, lang}]`, le ultime 20 parole imparate) e `updated_at`. Mai il vocabolario intero: il riepilogo intero non può superare 8.000 byte. Lo calcola e lo manda il telefono con `save_profile_stats`; con `share = false` viene svuotato. Nessuno legge le righe degli altri direttamente: gli amici passano da `friend_profile`. **Vale nei due sensi** (`migrations/20261223130000_stats_both_ways.sql`): chi nasconde le proprie statistiche (`shares_stats` falso, anche se la riga non c'è ancora) non vede statistiche, serie e dizionario degli amici.
- **`words`** (`migrations/20261214180000_words_sync.sql`): la **copia del vocabolario** di ogni utente (anche ospite), una riga per parola: `user_id`, `id` (l'id della parola dato dall'app), `source` e `target` (la coppia), `data` (la parola intera come la salva l'app, max 16 KB), `updated_at` (ora dell'ultima modifica sul telefono: vince la più recente), `deleted` (cancellata: la riga resta perché gli altri telefoni lo sappiano) e `server_updated_at` (quando è cambiata sul server: serve per chiedere solo le novità). Al massimo 10.000 parole per utente (`words_limit()`). Nessuno la legge direttamente (RLS senza regole, permessi tolti): solo `sync_words` e `friend_words`.
- **`app_versions`** (`migrations/20261223150000_app_versions.sql`): quale versione dell’app ha ogni utente, una riga per telefono e aggiornamento, con prima e ultima apertura (`report_app_version`). Si legge dalla vista `versions_in_use`; non aperta da 6 mesi = cancellata.
- **`usage_installs`** e **`usage_sessions`** (`migrations/20261223170000_usage_stats.sql`): statistiche d’uso anonime (durata delle sessioni, conteggio di poche azioni, piano `free`/`premium`), con un codice casuale senza `user_id` (`report_usage`). Si leggono dalle viste `usage_daily`, `usage_retention`, `usage_frequency`, `usage_actions`; cancellate dopo 6 mesi dalla pulizia notturna.
- **`feedback`** (`migrations/20261219120000_feedback.sql`): i feedback mandati dall'app (Impostazioni → *Dicci cosa ne pensi*): `liked`, `disliked`, `problems` (max 2.000 caratteri), `rating` (1–5), `screenshot_path`, il nick al momento dell'invio, `app_version`, `platform`, `os_version`, `device`, `ui_language`, `created_at` e `mailed_at` (quando è partita la mail). Si leggono in *Table Editor → feedback*. Se l'utente cancella l'account il feedback resta, senza `user_id`. Nessuno la legge dall'app (RLS senza regole, permessi tolti). Gli **screenshot** sono nel bucket **privato** `feedback` (`<id utente>/<nome casuale>.jpg`, JPEG/PNG, max 3 MB): l'utente può solo caricare nella sua cartella; si aprono da *Storage → feedback* o dal link nella mail (valido 7 giorni).
- **`user_blocks`** (`migrations/20261220150000_safety.sql`): chi ha bloccato chi (`blocker`, `blocked`, `created_at`). Chi blocca smette di essere amico dell'altro, la sfida in corso tra i due vale come abbandonata da chi blocca (`leave_challenge`: persa se era stata accettata, altrimenti ritirata) e i due non si trovano più nella ricerca per nick né possono mandarsi richieste (a chi è bloccato la richiesta risponde `not_found`, come se il codice non esistesse). Il bloccato non viene avvisato.
- **`reports`** (stesso file): le segnalazioni (`reporter`, `reported`, `reported_nickname` al momento della segnalazione, `reason` tra `nickname`/`photo`/`dictionary`/`behaviour`/`other`, `details` max 1.000 caratteri, `status` `open`/`closed`, `created_at`, `mailed_at`). Arrivano anche per mail (`feedback-mail`). Si gestiscono da *Table Editor → reports*: si toglie il contenuto (nick, foto) o si cancella l'utente da *Authentication → Users*, poi `status = closed`. Le regole degli store chiedono di agire entro 24 ore.
- **`blocked_words`** (stesso file): le parole offensive (IT, EN, ES, FR, DE) vietate nei nick. Un nick è rifiutato se una parola di almeno 5 lettere compare dentro il nick (anche scritta con 0→o, 1→i, 3→e, 4→a, 5→s, 7→t) o se una parola corta è un pezzo intero del nick (separato da `_`, `.` o numeri). Le parole con `whole_only = true` (es. `penis`, `figa`) contano solo intere, perché stanno dentro parole normali (`penisola`, `figaro`). Per aggiungerne una: *Table Editor → blocked_words*. Un trigger su `profiles` rifiuta i nick vietati con `nickname_not_allowed`.
- **`content_reports`** (`migrations/20261220190000_content_reports.sql`): i contenuti sbagliati segnalati dopo una risposta in un quiz o nel riepilogo di una sfida (*Segnala un problema*): `reason` tra `translation` (traduzione sbagliata), `my_answer` (la risposta data era giusta), `example`, `spelling`; `origin` `bank` (lista integrata) o `challenge`; `bank_id` (id nella lista integrata, se noto), lingue, parola, traduzione mostrata, risposta data, esempio, dettagli, `status` `open`/`fixed`/`rejected`. Arrivano anche per mail. Le parole scritte dall'utente non arrivano qui: le corregge lui. La lista integrata si corregge in `app/src/content/wordBank.ts`.
- **`bank_examples`** (`migrations/20261220220000_bank_examples.sql`, dati in `20261220220100_bank_examples_data.sql` e, per le 402 parole B1-C2 di dicembre 2026, `20261222150000_bank_examples_b1_c2.sql`): le frasi d'esempio delle parole della lista integrata, scritte da noi, una per parola e lingua (`bank_id` = id in `wordBank.ts`, `lang` en/it/es/fr/de, `sentence` max 200 caratteri); 1204 parole × 5 lingue, parallele. RLS senza regole: si leggono solo con **`bank_examples(p_ids text[], p_langs text[])`** (anon e utenti; max 300 id e 5 lingue a chiamata). L'app le chiede all'inizio di un allenamento o di un round di sfida (3 secondi al massimo) e le salva sul telefono per 30 giorni. **Aggiungere o correggere una frase** (SQL Editor), senza aggiornare l'app:
  ```sql
  insert into public.bank_examples (bank_id, lang, sentence) values
    ('chess', 'it', 'Negli scacchi la regina è il pezzo più forte.')
  on conflict (bank_id, lang) do update set sentence = excluded.sentence, updated_at = now();
  ```
  Una parola nuova della lista va prima aggiunta anche in `wordBank.ts` (l'app conosce solo quelle); i telefoni prendono le correzioni entro 30 giorni (le frasi nuove subito).
- **Dizionario e frasi nostri** (`migrations/20261230100000_own_dictionary.sql`, dati caricati con `scripts/load_word_data.py`): l'app non chiede più parole e frasi ad altri siti, salvo le parole che qui non ci sono.
  - **`dictionary_senses`**: ~387.000 sensi (`kind` `t` = senso di una parola inglese con le traduzioni, `d` = parola di un'altra lingua con la definizione in inglese), `pos`, `gloss` (spiegazione in inglese o etichetta), `popularity` (in quante lingue Wiktionary traduce quel senso), `topics`, e le parole nelle 5 lingue (`en`…`de`, array). Indice GIN su `dictionary_keys(...)`: le parole in forma chiave (`dictionary_key`: minuscole, senza accenti né "to").
  - **`dictionary_synonyms`**: per ogni parola comune (`lang`, `term` in forma chiave) le parole della stessa lingua con lo stesso significato, la più vicina prima.
  - **`tatoeba_sentences`** (`id` = numero su tatoeba.org, `lang`, `text`, `author`, `cc0`) e **`tatoeba_pairs`** (`a`, `b`): ~147.000 frasi di Tatoeba in ~83.000 coppie, scelte per mostrare le parole comuni. **La licenza (CC BY 2.0 FR) chiede di citare l'autore**: l'app lo mostra sotto ogni frase.
  - Funzioni (utenti con account o ospiti): **`dictionary_lookup(p_source, p_target, p_term)`** (sensi ordinati dal più comune, max 60), **`dictionary_synonyms_of(p_lang, p_term)`**, **`search_examples(p_roots, p_source, p_target)`** (frasi con la parola: prima le nostre di `bank_examples`, poi quelle di Tatoeba con numero, autore e licenza; `p_roots` = come iniziano le parole cercate, l'app poi tiene quelle giuste). Indici di ricerca sul testo (`example_words`) di `bank_examples` e `tatoeba_sentences`.
  - I dati vengono da `app/design/word-data` (README lì): Wiktionary (estratto di kaikki.org, CC BY-SA 4.0) e le esportazioni settimanali di Tatoeba. **Per aggiornarli**: rigenerare i 4 file `.tsv`, poi `python3 supabase/scripts/load_word_data.py <cartella>` dalla radice del repository: riempie delle copie e alla fine le scambia con le tabelle, l'app non le vede mai a metà. Circa 135 MB nel database. Ricordarsi di aggiornare anche il repository pubblico `echo-word-data` (licenza CC BY-SA).
- **Sfide in tempo reale** (`migrations/20261221100000_challenge_realtime.sql`): il trigger `challenges_notify` (dopo insert/update su `challenges`) manda con `realtime.send` un messaggio privato `challenge` con `{"id": <sfida>}` sui canali `user:<challenger>` e `user:<opponent>`; se Realtime fallisce la sfida si salva comunque. La regola "own user channel" su `realtime.messages` lascia ascoltare a ogni utente solo il proprio canale (provato: il proprio si apre, quello di un altro risponde *Unauthorized*). L'app usa `hooks/useChallengeRealtime.ts`. Piano gratuito: 200 connessioni contemporanee, 2 milioni di messaggi al mese.
- **Parole del giorno** (`migrations/20261220230000_daily_words.sql`, dati in `20261220230100_bank_words_data.sql`): **`bank_words`** è la copia della lista integrata dell'app (`id`, `level`, `topics`, `text` jsonb con le 5 lingue; stessi id di `wordBank.ts`), **`daily_batches`** le parole di ogni utente per giorno e coppia di lingue (`ids` 5, `level` e `topics` con cui sono state scelte, `replaced` 0–3 e `dropped`, le parole tolte con "La so già"). RLS senza regole: solo le funzioni.
  - **`daily_words(p_source, p_target, p_level, p_topics, p_exclude)`** (utenti, anche ospiti): la lista di oggi; se non c'è (o è vuota e le impostazioni sono cambiate) la crea. Il giorno è `daily_today()` = data di Roma, per tutti. Le altre impostazioni valgono dal giorno dopo.
  - **`daily_replace(p_source, p_target, p_id, p_exclude)`**: "La so già", mette al posto di `p_id` la parola successiva, al massimo 3 volte al giorno; senza sostituzioni o parole restituisce la lista com'è.
  - `daily_pick` (interna): l'ordine del giorno è `md5(giorno|source|target|livello|categorie|id)`, uguale per tutti con le stesse impostazioni; si saltano `p_exclude` (id che il telefono manda: già nel dizionario, già note, scritte uguali nelle due lingue) e le parole scritte come quelle saltate. Limite: 300 chiamate all'ora per utente (`hit_rate_limit('daily_words')`).
  - Il cron `daily-batches-cleanup` (03:27 UTC) cancella le liste più vecchie di 7 giorni.
  - **Parola nuova nella lista**: aggiungila in `app/src/content/wordBank.ts`, poi segui "Copie dei file dell'app" (genera `seed/bank_words.sql`); eventualmente aggiungi la sua frase in `bank_examples`. Le versioni dell'app che non conoscono ancora l'id la saltano.
- **`rate_events`** (`migrations/20261220170000_limits_moderation.sql`): i contatori dei limiti per utente (`hit_rate_limit`, che oltre il limite risponde `rate_limited`): 30 richieste di amicizia al giorno (per codice o nick), 300 ricerche per nick all'ora (l'app cerca a ogni lettera: circa 60 nick), 5 cambi di nick e 10 foto profilo al giorno. Gli eventi più vecchi di 2 giorni si cancellano da soli.
- **`moderation_strikes`** e **`user_notices`** (stesso file): gli avvisi dati dal team (per ora per le foto) e il messaggio che l'app mostra una volta all'utente (`my_notice`, `dismiss_notice`). Gli utenti sospesi (`auth.users.banned_until`) non compaiono nella ricerca per nick.
- **Eliminare l'account** (`delete_my_account`, `migrations/20261220120000_account_deletion.sql`): cancella l'utente e, a cascata, profilo, parole, amicizie, serie, statistiche, gettoni e sfide. I feedback restano ma anonimi (via nick e screenshot). Prima della chiamata l'app cancella i file dell'utente nei bucket `avatars` e `feedback` (può elencare e cancellare solo la propria cartella).
- **Nick nella dashboard**: il trigger `profiles_nickname_to_account` copia il nick in `auth.users.raw_user_meta_data.display_name`, così in *Authentication → Users* si vede accanto alla mail (aggiornato quando il nick cambia).

I codici amico non si possono sfogliare (solo cercare esatti). I nick sì, ma solo per inizio (`search_profiles`, almeno 3 caratteri, massimo 10 risultati), che dà nick, avatar e foto, mai id o codice. Ognuno vede il proprio profilo completo e quelli di amici e richieste; tutte le scritture passano dalle funzioni qui sotto (`security definer`), che controllano le regole.

### Moderazione (dal team, nell'SQL Editor)

Quando una segnalazione su una **foto** è fondata:

```sql
select public.admin_remove_photo('<id utente>', '<id segnalazione o null>');
```

Toglie la foto dal profilo, registra un avviso, chiude la segnalazione e fa comparire all'utente *La tua foto è stata tolta*. Al **secondo** avviso per foto l'account viene **sospeso** (non può più accedere, non compare nelle ricerche, le sue sfide in corso vengono annullate). La risposta dice quale file cancellare a mano in *Storage → avatars* (il database non può cancellare i file). Per ridare l'account: `select public.admin_unsuspend('<id utente>');`. Nick offensivi: cambiarlo da *Table Editor → profiles*; casi gravi: sospendere da *Authentication → Users → Ban user*. Solo il team (ruolo `postgres` / `service_role`) può usare queste funzioni.

### Funzioni per account, amici e serie (`migrations/20261116190000_profiles_friends.sql` e successive)

| Funzione | Chi | Cosa fa |
|---|---|---|
| `nickname_available(nick)` | anche senza login | `true` se il nick ha la forma giusta ed è libero |
| `create_profile(nick, avatar, codice, foto)` | utente loggato | crea il profilo; tiene il codice amico proposto dall'app se libero, altrimenti ne crea uno; errori `nickname_taken`, `invalid_nickname`, `invalid_photo` |
| `update_profile(nick, avatar, foto)` | utente loggato | cambia nick, avatar e/o foto (`''` = togli la foto) |
| `send_friend_request(codice)` | utente loggato | risponde `sent`, `accepted` (lui ti aveva già chiesto), `already_friends`, `already_sent`, `not_found`, `self`, `too_many` (50 richieste in attesa) |
| `search_profiles(testo)` | utente loggato | fino a 10 profili il cui nick inizia col testo (min 3 caratteri, `@` e maiuscole ignorati; prima il nick esatto), con `relation`: `none`, `friend`, `incoming`, `outgoing`. Indice `profiles_nickname_prefix` (`migrations/20261116210000_friend_search.sql`) |
| `send_friend_request_by_nick(nick)` | utente loggato | come `send_friend_request`, col nick esatto al posto del codice |
| `respond_friend_request(id, accetta)` | chi ha ricevuto | accetta o rifiuta |
| `remove_friend(id)` | utente loggato | toglie un amico o annulla una richiesta |
| `my_friends()` | utente loggato | amici e richieste con nick, avatar e foto: `friend`, `incoming`, `outgoing` |
| `nickname_status(nickname)` | tutti (anche senza login) | `free`, `taken`, `not_allowed` (parola vietata) o `invalid`; `nickname_available` ora risponde `true` solo se `free` |
| `block_user(utente)` / `unblock_user(utente)` | utente loggato | blocca (toglie l'amicizia; la sfida in corso conta come abbandonata) / sblocca |
| `my_blocked_users()` | utente loggato | gli utenti bloccati: `id`, `nickname`, `avatar`, `photo_path`, `blocked_at` |
| `report_user(utente, motivo, dettagli)` | utente loggato | salva una segnalazione e risponde con l'id; errori `invalid_user`, `invalid_report`, `too_many_reports` (più di 20 in 24 ore) |
| `report_content(motivo, origine, id lista, lingua, lingua, parola, traduzione, risposta, esempio, dettagli)` | utente loggato | segnala un contenuto sbagliato; risponde con l'id. Errori `invalid_report`, `rate_limited` (più di 30 al giorno) |
| `delete_my_account()` | utente loggato | cancella l'utente (e con lui profilo, amicizie, serie e riepilogo; le foto le cancella prima l'app) |
| `save_streak(attuale, record, salvaserie, guadagnati, usati, ultimo_giorno, as_of)` | utente loggato | salva la serie (`migrations/20261116220000_streaks.sql`) e restituisce la riga: il record è il più alto mai ricevuto, così un telefono nuovo se lo riprende; `invalid_streak` se i numeri non tornano |
| `save_profile_stats(share, madrelingua, lingue, medaglie, categorie, parole)` | utente loggato | salva il riepilogo degli studi (`migrations/20261121120000_friend_profiles.sql`); con `share = false` lo svuota e nasconde agli amici anche la serie |
| `sync_words(changes, since)` | utente loggato (anche ospite) | manda fino a 500 cambiamenti `[{id, source, target, data, updated_at, deleted}]` (ognuno vince solo se più recente di quello salvato; `updated_at` nel futuro viene limitato a domani) e risponde con le parole cambiate sul server dopo `since` (`null` = tutte), 1.000 per pagina: `{cursor, more, words: [{id, data, updated_at, deleted}]}`. Errori `invalid_words`, `too_many_words` (`migrations/20261214180000_words_sync.sql`) |
| `friend_words(id)` | un amico | il suo dizionario: fino a 3.000 parole non cancellate, in ordine alfabetico, solo `{id, source, target, term, meanings: [{text, note}], topics, partOfSpeech, level}` (mai statistiche o esempi). Errori `not_friends`, `hidden` (se nasconde le statistiche), `viewer_hidden` (se le nasconde chi chiede) |
| `submit_feedback(liked, disliked, problems, rating, screenshot, context)` | utente loggato (anche ospite) | salva un feedback (`migrations/20261219120000_feedback.sql`); serve almeno un testo, il voto o lo screenshot; lo screenshot deve essere nella cartella di chi manda; `context` = `{appVersion, platform, osVersion, device, uiLanguage}`. Risponde con l'id. Errori `empty_feedback`, `invalid_feedback`, `too_many_feedback` (più di 10 in 24 ore) |
| `friend_profile(id)` | un amico | in una sola risposta: nick, avatar, foto, `friends_since`, `shared`, `streak` (attuale, record, salvaserie, ultimo giorno, `as_of`) e `stats` (il riepilogo); `streak` e `stats` sono `null` se uno dei due nasconde le proprie o se l'amico non le ha ancora mandate. `shared` è vero solo se le mostrano entrambi; `friend_shares` e `viewer_shares` dicono chi dei due le mostra. Errore `not_friends` se non siete amici (anche con una richiesta in attesa) |

### Funzioni delle sfide (`migrations/20261127200000_challenges.sql`)

| Funzione | Cosa fa |
|---|---|
| `create_challenge(amico, impostazioni, domande, categoria)` | crea la sfida con il round 1 (che gioca subito chi sfida) e restituisce l'id; errori `not_friends`, `invalid_challenge`, `already_playing` (c'è già una sfida aperta con lui), `too_many` (30 aperte) |
| `create_challenge_round(sfida, n, domande, categoria)` | crea il round successivo (lo fa chi ha appena giocato il round precedente per secondo); `not_your_turn`, `invalid_round` |
| `start_challenge_round(sfida, n)` | segna l'inizio (per il tempo) e restituisce domande, categoria e impostazioni |
| `finish_challenge_round_as(…)` (solo la funzione `finish-round`) | segna la fine, salva risposte giuste e tempo (max 1 ora), passa il turno; quando hanno giocato entrambi assegna il round e, a 3 round vinti o dopo il 5°, chiude la sfida e aggiorna `challenge_rewards` |
| `leave_challenge(sfida)` | annulla (chi sfida, prima della risposta), rifiuta (lo sfidato) o si arrende (sconfitta): `cancelled`, `declined`, `lost` |
| `my_challenges()` | le proprie sfide (aperte e ultime finite) con l'avversario, i round vinti e `next`: `play`, `create` o `wait` |
| `challenge_detail(sfida)` | una sfida con tutti i round; i risultati dell'altro si vedono solo dopo aver giocato lo stesso round |
| `my_challenge_rewards()` | vittorie, sconfitte, contatore, data del prossimo salvaserie possibile, `tokens`, `max_tokens`, `next_token_at` (quando torna il prossimo gettone) |
| `claim_challenge_save()` | prende un salvaserie se il contatore è a 5 e sono passati 4 giorni dall'ultimo (l'app lo chiede solo se c'è posto) |

**Gettone dello sfidato** (`migrations/20261219170000_challenge_accept_token.sql`): `start_challenge_round` fa pagare 1 gettone allo sfidato la prima volta che apre il round 1 (`no_tokens` se non ne ha); non viene mai restituito. `leave_challenge` considera accettata la sfida da quando lo sfidato ha aperto il round 1: da lì lasciarla è una resa.

**Numero di round ed esempi** (`migrations/20261219150000_challenge_rounds_examples.sql`): `settings.rounds` = 1, 3, 5 o 7 (`create_challenge` rifiuta altri valori con `invalid_challenge`; senza = 5, come le sfide create prima). `challenge_rounds_of(settings)` lo legge; la partita finisce quando uno ha vinto più della metà dei round o dopo l'ultimo, e `create_challenge_round` non accetta round oltre. In `finish_challenge_round` ogni risposta con `"example": true` (tasto *Mostra un esempio*) aggiunge `challenge_example_ms()` = 3.000 ms al tempo del round, e resta segnata nelle risposte salvate.

Le sfide scadute vengono chiuse da `challenge_expire` ogni volta che uno dei due le legge. `friend_profile` restituisce anche `record` (`{played, won, lost, draws}`: le sfide finite contro quell'amico, senza quelle annullate, rifiutate o scadute senza risposta) e `history` (le ultime 5: `id`, `status`, `winner` `me`/`them`/`null`, round vinti da ognuno, `finished_at`).

**Gettoni** (`migrations/20261201120000_challenge_tokens.sql`): `create_challenge` costa 1 gettone (errore `no_tokens` se finiti); rispondere e giocare i round è gratis. Massimo 5, uno torna ogni 4 ore (contate da `token_from`), una vittoria sposta `token_from` indietro di 2 ore (`challenge_award`), una sfida annullata, rifiutata o scaduta senza risposta restituisce il gettone (`challenge_refund`). Il conto lo fa `challenge_refill` ogni volta che i gettoni vengono letti o usati: nessun job programmato.

### `feedback-mail`

`functions/feedback-mail/index.ts`: l'app la chiama subito dopo `submit_feedback` con `{ "id": "…" }`, dopo `report_user` con `{ "report": "…" }` e dopo `report_content` con `{ "content": "…" }` (mail "Contenuto: motivo — parola") (mail "Segnalazione: @nick (motivo)" con chi segnala, i dettagli e cosa fare). Manda il feedback per mail al team (voto, i tre testi, link allo screenshot, versione, telefono) da Gmail (SMTP `smtp.gmail.com:465`) e segna `mailed_at`, così non parte mai due volte. Solo chi ha mandato il feedback può farlo spedire. Se la mail non parte il feedback resta nella tabella.

**Segreti da impostare una volta** (*Project Settings → Edge Functions → Secrets*, oppure `npx supabase secrets set NOME=valore`): `SMTP_USER` (l'indirizzo che manda, `echowordkeeper@gmail.com`), `SMTP_PASS` (una **password per le app** di quell'account Google: *Account Google → Sicurezza → Password per le app*; mai nel codice né in chat), `FEEDBACK_TO` (facoltativo: dove arrivano, di serie `SMTP_USER`). Senza segreti la funzione risponde `not_configured` e i feedback si leggono solo dalla tabella. Con la password normale dell'account Gmail rifiuta (`534 Application-specific password required`, nei log della funzione) e la funzione risponde `mail_failed`: serve la verifica in due passaggi attiva e una password per le app (16 lettere).

### `apri`

`functions/apri/index.ts`: il **link per i tester**, `https://siwureexhbcmfznposll.supabase.co/functions/v1/apri`. Risponde con un reindirizzamento (302) all'indirizzo `exp://u.expo.dev/<projectId>?runtime-version=exposdk%3A58.0.0&channel-name=tester`: il telefono chiede di aprirlo in Expo Go e parte l'ultima versione pubblicata sul canale `tester`. Serve perché l'indirizzo `exp://` non è cliccabile in chat, mail e documenti e Safari non lo apre se incollato; questo invece è un link normale. È **pubblico** (pubblicato senza controllo del JWT, `--no-verify-jwt`): non contiene nulla di riservato e Expo Go chiede comunque di far parte dell'organizzazione. Se cambia la versione dell'SDK (`runtimeVersion` in `app.json`) o il canale, va aggiornata la costante qui.

### `finish-round` (risposte scritte delle sfide controllate qui)

`functions/finish-round/index.ts`: l'app chiude un round chiamando questa funzione con `{ challenge, n, native, answers: [{ given, pick, example }] }`. La funzione legge le domande salvate sul server e giudica le **risposte scritte** con lo stesso controllo tollerante dell'app (accenti, articoli, errori di battitura, parole vere), poi salva il round con `finish_challenge_round_as` (solo service role; la scelta multipla la controlla il database come prima). Risponde `{ ok, correct, time_ms, answers }`: i verdetti del server sono quelli che contano. Prima il telefono diceva se una risposta scritta era giusta e un'app modificata poteva barare.

Il controllo usa **copie** di file dell'app in `functions/_shared/app/` (`text.ts`, `wordBank.ts`, `topicModel.ts`, `types.ts`, generate; `knownWords.ts`, scritto a mano). Vedi "Copie dei file dell'app" qui sotto.

### Test del server

In `tests/` ci sono test ripetibili delle funzioni che decidono le cose importanti:

| File | Cosa controlla |
|---|---|
| `challenges.test.sql` | una sfida al meglio di 3 tra due utenti di prova: manche vinta da chi ha più risposte giuste, a parità dal più veloce; la scelta multipla controllata dal server (un'app che manda `"correct": true` su una scelta sbagliata non conta); turni (`not_your_turn`), manche troppo veloci (`too_fast`), gettone per accettare, fine della sfida con vittoria e sconfitta contate, niente sfide tra non amici |
| `daily_words.test.sql` | parole del giorno: 5, uguali per chi ha le stesse impostazioni, giorno italiano, parole già note saltate, nuove impostazioni da domani, al massimo 3 sostituzioni senza ripetere parole |
| `moderation.test.sql` | foto tolta (segnalazione chiusa, avviso), sospensione al secondo avviso con le sfide fermate, riattivazione; limite per utente (`rate_limited`); nick non validi o con parole vietate |

**Come si lanciano**: incollare un file nel SQL Editor di Supabase ed eseguirlo. Tutto avviene in una transazione annullata alla fine (`rollback`): gli utenti e i dati di prova spariscono, il database resta com'era. Se in fondo compare `OK: <nome>` i controlli sono passati; altrimenti l'errore dice quale è fallito (`FALLITO: …`). Vanno lanciati **dopo ogni migration** che tocca sfide, parole del giorno, moderazione o limiti (si possono lanciare anche su un Postgres locale con `psql -f`). Ogni file ha in cima i suoi aiutanti (`pg_temp.new_user`, `act_as`, `check`, `check_error`), così si può incollare da solo; per un nuovo controllo si aggiunge una riga `perform pg_temp.check(<condizione>, '<cosa>')`.

Ultimo giro (21/12/2026): tutti e tre `OK`, sul database locale e su quello online.

### Copie dei file dell'app

Alcuni file del server **sono generati dall'app** e non vanno modificati qui: `functions/_shared/app/text.ts`, `wordBank.ts`, `topicModel.ts`, `types.ts` e `seed/bank_words.sql` (la lista integrata nella tabella `bank_words`, per le parole del giorno). Le **parole del giorno non si generano a mano**: le sceglie il server da solo ogni giorno, per ogni utente, dalla lista che ha già. Questi passi servono **solo quando cambia la lista** (parole aggiunte o corrette) o il controllo delle risposte; se la lista non cambia, non c'è niente da fare. Dopo una modifica nell'app a `src/domain/text.ts`, `src/content/wordBank.ts` o `src/content/topicModel.ts`:

1. Nel branch `porting_app`, cartella `app/`: `npm run server-copies` (scrive i file in `supabase/.temp/server-copies/supabase/`).
2. Portarli nel branch `server` agli stessi percorsi e fare commit.
3. Ripubblicare la funzione: `npx supabase functions deploy finish-round`.
4. Eseguire `seed/bank_words.sql` nel SQL Editor (aggiorna solo le righe cambiate, si può rilanciare). Non serve aspettare che tutti aggiornino: ogni parola ha il numero della sua lista (colonna `list`, `migrations/20261222170000_bank_lists.sql`) e `daily_words` / `daily_replace` danno solo le liste che l'app dice di conoscere (`p_list`; se manca, la 1).

`npm run server-copies -- --check` confronta le copie con il branch `server` (esce con errore se sono diverse) e controlla che `knownWords.ts` usi ancora le stesse `foldForModel` e `fnv1a` di `app/src/domain/topicClassifier.ts`; se cambiano, quel file si aggiorna a mano.

La vecchia `finish_challenge_round` (dove il verdetto delle risposte scritte lo dava l'app) è **chiusa dal 24/12/2026** (`migrations/20261224100000_hardening.sql`): un'app di prima del 20/12 non può più finire un round, va aggiornata.

### Progressi, errori e backup

- **`user_progress`** (`migrations/20261222190000_user_progress.sql`): una riga per utente con i progressi che prima stavano solo sul telefono (`data`, il cui formato lo conosce l'app: `domain/progressSync.ts`) e il numero della copia (`rev`). `save_progress(data, rev)` salva solo se `rev` è l'ultimo, altrimenti restituisce la copia del server da unire; con `data` null legge soltanto. Massimo 300.000 caratteri e 300 chiamate all'ora.
- **`app_errors`** (`migrations/20261222190100_app_errors.sql`): gli errori dell'app, una riga per errore con quante volte (`count`), dove, versione e sistema dell'ultima; **senza utente**. Arrivano da `report_app_error` (con un account, max 20 all'ora). Dopo averne risolto uno si può cancellare la riga: se torna, arriva un'altra mail.
- **`job_runs`** (stesso file): l'esito vero di ogni pulizia notturna (`ok`, `details`).
- **`backup`** (`functions/backup/index.ts`, `migrations/20261222190200_backup.sql`): dà tutte le tabelle, una pagina alla volta, a chi ha il segreto `BACKUP_SECRET`. Sola lettura; degli account solo id, mail e date, niente codici né sessioni.

### Backup

Il piano gratuito non ne fa: li fa un computer del team, ogni settimana, con `scripts/backup/`.

**Prima volta** (già fatta sul PC di Stefano, cartella `backup/` in cima al repo, ignorata da git perché contiene dati personali): copiare lì i quattro file di `scripts/backup/`, scrivere il segreto in `backup/.segreto`, tasto destro su `attiva-backup-settimanale.ps1` → *Esegui con PowerShell*. Da allora parte ogni domenica alle 18, o alla prima accensione dopo.

- **A mano**: `node backup.mjs` nella cartella `backup/`. Le copie sono in `backup/copie/`, con data e ora nel nome (`echo-2026-12-22_18-00.json.gz`; le ultime 3: la più vecchia si elimina da sola, solo dopo che la nuova è riuscita; contano anche quelle fatte a mano), gli esiti in `backup/registro.txt`: guardarlo ogni tanto.
- **Fermarlo**: tasto destro su `ferma-backup-settimanale.ps1` → *Esegui con PowerShell*. Le copie restano; per ripartire si rilancia `attiva-backup-settimanale.ps1`.
- **Dentro**: account, tutte le tabelle, foto profilo. **Fuori**: screenshot dei feedback e `meaning_topics` (non cambia: `node backup.mjs --categorie`, una volta sola).
- **Ripristinare** in un progetto nuovo: applicare tutte le migration, poi `node ripristina.mjs copie/echo-AAAA-MM-GG_OO-MM.json.gz` ed eseguire in ordine i file SQL di `ripristino/` nel SQL Editor; caricare le foto in *Storage → avatars*. Chi entra con la mail ritrova tutto; gli ospiti no, perché la loro sessione vale solo sul vecchio progetto. Provato il 22/12/2026 su un database vuoto: dati identici.
- **Togliere l'accesso** a un computer: cambiare `BACKUP_SECRET` in *Edge Functions → Secrets*.

### Chiavi

L'app usa la chiave **publishable** (`sb_publishable_…`, pubblica), le funzioni la **secret** (`SUPABASE_SECRET_KEYS`, data da Supabase, letta in `functions/_shared/admin.ts`). Le vecchie `anon` e `service_role` Supabase le ritira a inizio 2027. **Restano accese finché qualcuno usa un'app di prima del 22/12/2026**; poi si spengono in *Settings → API Keys* (si possono riaccendere, se qualcosa si ferma).

### `cleanup` (pulizia ogni notte)

`functions/cleanup/index.ts`, chiamata alle 03:17 UTC da `pg_cron` (`migrations/20261220210000_cleanup.sql`) con il segreto `CLEANUP_SECRET` (in *Edge Functions → Secrets* e in *Vault* come `cleanup_secret`: stesso valore, generato a caso, mai scritto da nessuna parte). È pubblica ma senza segreto risponde 401. Fa quattro cose:
1. `cleanup_guests()`: elimina gli **account ospite inattivi da più di un mese** (ultimo accesso o ultimo rinnovo della sessione, cioè ogni apertura dell'app) con tutti i loro dati; i feedback restano anonimi.
2. `orphan_files()`: cancella da Storage i file a cui non punta più nessuno, più vecchi di un giorno: foto profilo sostituite, tolte dal team o di account eliminati (`avatars`), screenshot di feedback anonimizzati (`feedback`).
3. `purge_logs()`: errori dell'app non più visti ed esiti più vecchi di 90 giorni.
4. **Una mail al team** se ci sono errori nuovi nell'app o se uno dei passi non è riuscito.

L'esito è in `job_runs` (`pg_cron` sa solo che la chiamata è partita). Se la funzione non gira per niente lo segnala il backup settimanale nel suo registro. Per cambiare l'orario: `select cron.alter_job((select jobid from cron.job where jobname = 'nightly-cleanup'), schedule := '…');`.

### Login

- **Ospiti**: *anonymous sign-ins* attivi (online e in `config.toml`). Un ospite che si registra con la mail resta lo stesso utente (stesso id).
- **Mail con codice di 6 cifre** (niente link): l'app chiama `signInWithOtp` (accesso o nuovo account) o `updateUser({ email })` (ospite che si registra), poi `verifyOtp` con il codice. Codice di 6 cifre, valido 15 minuti (già impostato online).
- ✅ **Servizio di posta attivo** (16/11/2026): SMTP di Gmail (`echowordkeeper@gmail.com`, mittente "Echo - WordKeeper"), al massimo 30 mail all'ora (*Authentication → Rate Limits*), e i testi delle mail caricati (*Confirm signup*, *Magic Link*, *Change Email Address* → `templates/code.html`, oggetto con il codice). Gmail è pensato per la posta personale: le mail possono finire nello spam e il limite è ~500 al giorno. Per la pubblicazione meglio un servizio con un dominio vostro (es. Resend, Brevo): cambiano solo i campi SMTP.
- Come è stato configurato (per rifarlo o cambiarlo; sul piano gratuito i testi si possono cambiare solo con un SMTP proprio):
  1. un servizio SMTP gratuito, per i test il più semplice è **Gmail**: account Google → Sicurezza → verifica in due passaggi attiva → *Password per le app* → crea "Supabase";
  2. pannello Supabase → **Authentication → Emails → SMTP Settings** → attiva *custom SMTP*: host `smtp.gmail.com`, porta `465`, utente = il tuo indirizzo Gmail, password = la password per le app, mittente = lo stesso indirizzo, nome "Echo - WordKeeper";
  3. **Authentication → Emails → Templates**: in *Confirm signup*, *Magic Link* e *Change Email Address* metti come oggetto `{{ .Token }} è il tuo codice per Echo - WordKeeper` e come testo il contenuto di `templates/code.html`.
- Google e Apple: quando ci sarà la development build.

### `classify-meaning`

```
POST /functions/v1/classify-meaning
{ "sourceLang": "en", "targetLang": "it", "term": "stroke", "translation": "ictus" }
→ { "ok": true, "topics": ["health"], "partOfSpeech": "noun", "source": "dictionary", "cached": true }
```
1. se la coppia è in `meaning_topics` (le coppie di Wiktionary, più le risposte salvate prima) risponde da lì;
2. altrimenti `{ ok: false, error: "not_found" }` (HTTP 404): l'app tiene la sua stima offline e non richiede più quella traduzione;
3. se il database non risponde: `{ ok: false, error: "unavailable" }` (HTTP 503) e l'app riprova un altro giorno.

**Niente modello di linguaggio** (dal 21/11/2026). Prima, per le coppie mai viste, la funzione chiedeva a Gemini. È stato tolto perché le condizioni dell'API Gemini non permettono il piano gratuito se l'app ha utenti nell'UE, e non permettono app rivolte o probabilmente usate da minori di 18 anni. Le righe `source = 'model'` già salvate restano valide. Se un giorno servisse di nuovo un modello: un fornitore le cui condizioni ammettano minori, oppure un modello aperto ospitato da voi.

## Lavorare in locale

Serve Docker Desktop acceso. Dalla cartella del repo:

```powershell
npx supabase start          # avvia tutto in locale (la prima volta scarica qualche GB)
npx supabase db reset       # ricrea il database locale: applica migrations/ e seed.sql
npx supabase status         # indirizzi e chiavi locali (API URL, anon key, Studio)
```
Studio, il pannello per vedere le tabelle, è su http://127.0.0.1:54323.

**Provare la funzione.** Non servono chiavi (risponde solo dal database). Poi:

```powershell
npx supabase functions serve              # lascialo aperto: si ricarica a ogni salvataggio
```
In un altro PowerShell (`<ANON_KEY>` = la *anon key* di `npx supabase status`):

```powershell
$headers = @{ Authorization = "Bearer <ANON_KEY>" }
$body = '{"sourceLang":"en","targetLang":"it","term":"stroke","translation":"ictus"}'
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:54321/functions/v1/classify-meaning -Headers $headers -ContentType 'application/json' -Body $body
```
*stroke/ictus* è nel `seed.sql`, quindi risponde subito con `cached: True`. Prova poi una coppia nuova, per esempio `"term":"wound","translation":"ferita"`: la prima volta risponde il modello (`cached: False`), la seconda il database.

**Test** (servono Deno, https://deno.com, oppure `npm i -g deno`):
```powershell
deno test supabase/functions/classify-meaning/classify.test.ts
```

## Pubblicare sul progetto online

Stato attuale (22/12/2026): tutte le migrations applicate (fino a `20261222190200_backup.sql`; le funzioni sono tutte ripubblicate con la chiave nuova. Fino a `20261221100000_challenge_realtime.sql`: profili, amici, foto, ricerca per nick, serie, profilo degli amici, sfide, gettoni e storico delle sfide, controlli di sicurezza, vocabolario sul server e nick accanto alla mail nella dashboard, feedback, numero di round e costo degli esempi nelle sfide, gettone anche per chi accetta, cancellazione completa dell'account, blocco e segnalazione degli utenti, filtro dei nick offensivi, limiti contro l'abuso e sospensione per le foto, segnalazione dei contenuti sbagliati, risposte scritte delle sfide controllate sul server, pulizia notturna, frasi d'esempio della lista integrata, parole del giorno scelte dal server (provate online con un ospite di prova, poi cancellato), sfide in tempo reale; provate online con due utenti di prova, poi cancellati), ospiti attivi (al massimo 10 nuovi all'ora per indirizzo IP), `classify-meaning` pubblicata nella versione senza Gemini (v8, 21/11/2026; la chiave `GEMINI_API_KEY` è stata tolta dai segreti), `apri` pubblicata (v1, 20/12/2026, pubblica), `finish-round` e `cleanup` pubblicate (v1, 20/12/2026; `cleanup` pubblica, con il suo segreto), `feedback-mail` pubblicata (v6, 20/12/2026, anche per le segnalazioni di utenti e contenuti; segreti `SMTP_USER` e `SMTP_PASS` impostati, ma `SMTP_PASS` deve essere una password per le app, vedi sotto), coppie di Wiktionary caricate. L'app (`porting_app`) usa già tutto.

```powershell
npx supabase db push                                  # applica le nuove migrations al database online
npx supabase functions deploy classify-meaning        # senza Docker: aggiungi --use-api
npx supabase functions deploy feedback-mail
npx supabase functions deploy apri --no-verify-jwt
npx supabase functions deploy finish-round
npx supabase functions deploy cleanup --no-verify-jwt
npx supabase functions deploy backup --no-verify-jwt
```
`seed.sql` online **non** viene caricato.

**Ricaricare le coppie di Wiktionary** (dopo averle rigenerate; non tocca le righe `model` e `user`):
```powershell
$env:SUPABASE_ACCESS_TOKEN = "sbp_..."   # token del progetto, permesso Database read-write
python supabase/scripts/load_wiktionary.py siwureexhbcmfznposll percorso\pairs.json
```

**Provare la funzione online** (`<ANON_KEY>`: Project Settings → API, o `src/services/serverConfig.ts` nell'app):
```powershell
$headers = @{ Authorization = "Bearer <ANON_KEY>" }
Invoke-RestMethod -Method Post -Uri https://siwureexhbcmfznposll.supabase.co/functions/v1/classify-meaning -Headers $headers -ContentType 'application/json' -Body '{"sourceLang":"en","targetLang":"it","term":"court","translation":"campo"}'
```
Risponde `source: dictionary` (dalla tabella). Se il modello non risponde, `message` dice perché (chiave sbagliata, modello sconosciuto…).

## Sicurezza (revisione del 01/12/2026, aggiornata il 20/12/2026)

Come è protetto il server, e cosa resta da fare prima della pubblicazione.

- **Tabelle**: RLS attiva su tutte; le uniche regole permettono di **leggere** (il proprio profilo e quello di amici e richieste, le amicizie proprie, la propria serie e quella degli amici che non la nascondono, `meaning_topics` a tutti). Nessuno scrive direttamente: tutte le scritture passano dalle funzioni `security definer` con `search_path = ''`, che controllano chi chiama (`auth.uid()`). Le funzioni interne (`challenge_award`, `challenge_expire`, `challenge_refill`, `challenge_refund`, `new_friend_code`, `valid_photo_path`) non sono chiamabili da fuori, così come `hit_rate_limit`, `is_suspended` e le funzioni `admin_*`; senza login solo `nickname_available` e `nickname_status`. Controllato online il 20/12/2026: RLS attiva su tutte le 14 tabelle, nessuna funzione `security definer` senza `search_path`.
- **Foto**: bucket `avatars` con lettura pubblica (si trova solo conoscendo il percorso), scrittura solo nella propria cartella, max 512 KB, solo JPEG (l'app manda circa 60 KB), al massimo 10 file per utente; gli screenshot dei feedback 20 al giorno (`has_room_for_file`).
- **Sfide**: le risposte a scelta multipla le controlla il database (`pick`), le scritte la funzione `finish-round` con il controllo dell'app; un round più veloce di 0,5 s a domanda viene rifiutato (`too_fast`).
- **Richieste di amicizia**: max 50 mandate in attesa per utente e max 100 ricevute in attesa per utente (contro i flood da tanti account ospite).
- **Limiti per utente** (`rate_events`): vedi sopra. **Moderazione**: segnalazioni, blocchi, nick vietati, foto tolte con sospensione al secondo avviso (sezione *Moderazione*).
- **Login**: codice di 6 cifre valido 15 minuti, limiti di Supabase per IP (10 ospiti/ora, 30 mail/ora per tutto il progetto, 30 verifiche); password non usate (minimo 8 caratteri e riautenticazione per cambiarla, nel caso).
- **Segreti**: nel repo e nella sua storia ci sono solo la chiave pubblica (`anon`, ora *publishable*) e segnaposto; il token personale sta solo in `supabase/.temp` (ignorato da git).

**Controllo del 28/12/2026, prima del rilascio** (`migrations/20261228100000_release_security.sql`):
- **Letture dirette**: l'app legge da sola solo il proprio profilo; su tutte le altre tabelle è stato tolto anche il permesso di leggere (prima `meaning_topics`, 77 MB, si poteva scaricare senza account, fino a finire il traffico del mese). Una tabella nuova nasce chiusa: se l'app deve leggerla, serve un `grant select` oltre alla regola.
- **Serie**: `save_streak` taglia i numeri impossibili: una serie non può essere più lunga dell'età dell'account + 2 giorni (+ `streaks.head_start`, i giorni di chi si allenava prima che ci fossero gli account).
- **Parole**: al massimo 900 sincronizzazioni all'ora e 30.000 righe per utente contando anche le parole cancellate (prima quelle non avevano limite).
- **Sfide**: due richieste nello stesso momento non fanno più pagare due gettoni allo sfidato né aprono due sfide tra gli stessi amici (indice `challenges_one_active`).
- **Mail**: `feedback-mail` manda al massimo 100 mail al giorno in tutto (`MAILS_A_DAY`), per non consumare la quota di Gmail che serve ai codici di accesso; ogni mail parte una volta sola anche con due chiamate insieme.
- **Nick riservati**: nessuno può spacciarsi per il team (`echo`, `admin`, `support`, `staff`… come parola intera; `shiningbulbs` e `wordkeeper` ovunque): sono in `blocked_words`.
- **Avvisi**: la pulizia notturna chiede `project_health()` e scrive al team se il database supera 350 MB (il piano gratuito ne ha 500), i file 700 MB, o se ci sono segnalazioni rimaste senza mail. Cancella fino a 10.000 file orfani a notte.

**Da fare prima della pubblicazione**
1. Fatto il 28/12/2026: `set_challenge_unlimited` non esiste più e la pagina Debug c'è solo avviando l'app dal computer. La colonna `unlimited` resta, sempre falsa.
2. Attivare il **CAPTCHA** (Turnstile) per tutti gli accessi: serve anche un pezzo nell'app. Rimandato: come farlo è nel documento "cose da fare prima del lancio".
3. Fatto il 20/12/2026 (`finish-round`); la vecchia `finish_challenge_round` è chiusa dal 24/12/2026.

**Controllo del 24/12/2026** (`migrations/20261224100000_hardening.sql`): `profiles` si legge direttamente solo per sé (prima bastava una richiesta in attesa per leggere la riga dell'altro, codice amico compreso); tolti ai ruoli dell'app i permessi di scrittura sulle prime tabelle (già fermati dalla RLS); il trigger `challenge_rounds_check` rifiuta (`invalid_round`) le domande che l'altro non potrebbe giocare; `sync_words` salta la parola che la tabella rifiuta invece di fermare tutte le altre e ha un limite di 20 MB per utente. **Ancora aperto**: `set_challenge_unlimited` (gettoni illimitati, Debug) la può usare chiunque; da togliere o limitare prima dell'uscita.
4. Servizio di posta con un dominio vostro al posto di Gmail; impostare `site_url` (ora `localhost`) sul dominio.
5. Controllo automatico delle foto (Sightengine o OpenAI moderation): rimandato, per ora le foto si tolgono dopo una segnalazione.
6. Fatto il 20/12/2026: le foto rimaste nel bucket le cancella la pulizia notturna (`cleanup`).

## Regole

- **Mai modificare una migration già pubblicata** (`db push`): per cambiare lo schema si crea un nuovo file con `npx supabase migration new nome-modifica`.
- La chiave **secret** (`sb_secret_…`, prima `service_role`) non va mai nel repo né nell'app. Nell'app va solo la **publishable key**, che è pubblica: la proteggono le regole di accesso (*Row Level Security*), da attivare su **ogni** tabella nuova.
- `functions/.env` non va nel repo (è in `.gitignore`); `.env.example` sì.
- Se `supabase start` dice che una porta è *forbidden* (Windows la tiene riservata): `net stop winnat` e `net start winnat` da PowerShell amministratore, oppure cambia le porte in `config.toml`.
- Il progetto gratuito **si mette in pausa dopo 7 giorni senza traffico**: si riattiva dal pannello di Supabase.

## Prossimi passi

1. ~~Riempire `meaning_topics` con i sensi di Wiktionary~~ (fatto).
2. ~~L'app chiede `classify-meaning` in background per le traduzioni rimaste senza categoria~~ (fatto: `useServerTopicCheck` in `porting_app`).
3. ~~Login (ospiti e mail), profili e amici~~ (fatto, anche il servizio di posta per i codici).
4. ~~Foto profilo, ricerca amici per nick, serie e salvaserie~~ (fatto).
5. ~~Profilo degli amici (riepilogo degli studi, privacy)~~ (fatto).
6. ~~Sfide tra amici, gettoni, storico~~ (fatto). Prossimi: avversario casuale e notifiche push "tocca a te" (con la development build); eventualmente correzione delle risposte sul server.
7. Google e Apple, con la development build.
