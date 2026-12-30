# Echo - WordKeeper — app nativa (iOS + Android)

**Echo - WordKeeper** (sotto l'icona: **Echo**, `name` in `app.json`; nome di lavoro: Vocabulary Trainer) è l'app per costruire il proprio vocabolario in una lingua straniera e ricordarlo nel tempo.
React Native con **Expo** (SDK 58) e **TypeScript**: lo stesso codice genera l'app per iPhone e Android.
Parole e progressi restano sul telefono e funzionano **offline**; una copia del vocabolario, account, amici, serie di giorni e un riepilogo dei tuoi studi per gli amici sono copiati su un server **Supabase** (branch `server`, `supabase/README.md`).

Il README ha due parti:
1. **[In breve](#parte-1--in-breve)** — cosa fa l'app, le scelte di design e come fare le cose più comuni.
2. **[Come funziona davvero](#parte-2--come-funziona-davvero)** — ogni funzione spiegata nel dettaglio, con le regole esatte e i file coinvolti.

---

# Parte 1 — In breve

## Cosa fa

| Schermata | A cosa serve |
|-----------|--------------|
| **Home** | Data e saluto personalizzato, selettore delle lingue, contatori con simboli e fiamma della serie a 1, 10, 100 e 1.000 giorni, con uno 🛡️ per ogni **salvaserie**; toccando la serie sale dal basso **La tua serie** (ultimi 7 giorni, salvaserie, record). Seguono **Ripasso di oggi**, **+ Aggiungi parola** e **Parole del giorno**, con il tasto **Categorie** per scegliere cosa imparare (Cibo, Viaggi, Salute…). |
| **Dizionario** | Il vocabolario della coppia di lingue attiva: ricerca, sezioni **Tutte** ed **Errori** (le parole sbagliate e non ancora imparate), ordine e filtri, barra di "quanto la so" per ogni parola (anche a mezzo trattino) e 🔊 per **sentire la pronuncia**. Tocca una parola per aprirne la pagina (traduzioni, esempi, **sinonimi**, progressi, 🔊); da lì *Modifica*. Aggiungendo una parola che c'è già, o molto simile, l'app avvisa. |
| **Allenati** | Quiz a risposta scritta: direzione (🇬🇧→🇮🇹 o al contrario), quali parole (*di oggi*, *tutte*, *errori*), con il tasto **Filtra** sotto: **categorie** (Informatica, Salute, Cibo…, anche più di una) e **tipo di parola** (sostantivi, verbi, aggettivi, altro), quante domande (10, 20, tutte o **Altro**: un numero a scelta da 1 a 200). Sotto, **Altri esercizi** con le stesse scelte: **Scelta multipla** (le parole con meno di 3 trattini; giusta +½ trattino, sbagliata −1), **Ascolta e scegli** e **Ascolta e scrivi** (dettato). Nel quiz 🔊 fa sentire la parola. |
| **Sfide** | Sfide a turni con gli amici, al meglio di 1, 3, 5 o 7 round: in alto vittorie/sconfitte e il contatore 🛡️ verso un salvaserie (5 vittorie = 1 salvaserie), i **gettoni** (una nuova sfida ne costa uno), **Nuova sfida** e *Avversario casuale* (in arrivo); sotto le sfide divise in **Tocca a te**, **In attesa** e **Storico** (le ultime 10 sfide finite, `HISTORY_LIMIT`). Quando tocca a te, la tab ha un badge con il numero (con 0 non compare). Dettagli nella sezione 9 bis. |
| **Primo avvio** (`app/onboarding/`) | Goricheco saluta, poi quattro domande (lingua da imparare, la tua lingua, livello, temi preferiti) e le **prime parole**, una carta alla volta finché non ne hai aggiunte 10: *Aggiungi* o *La so già*. Dalle risposte l'app capisce il **livello** e sceglie parole che non sai. Poi l'account (con il nome, facoltativo) e il **tour guidato** dell'app. Dettagli nella sezione 9 ter. |
| **Benvenuto** (senza account) | **Registrati o accedi con la mail** (codice di 6 cifre, niente password) oppure **Continua come ospite** (scegli solo nick e immagine: uno dei 12 avatar o una **foto dalla galleria**). Il nick è **unico**: mentre lo scrivi l'app ti dice se è libero. |
| **Utente** | Il tuo nome come titolo della pagina (si cambia toccandolo nella scheda, con la matita accanto: si apre una pagina con il solo nome, `profile/edit?focus=name`); immagine profilo (12 avatar illustrati o una foto) con accanto il nick (`@stefano`), lingua studiata e data di inizio; contatori amici, record di giorni di fila e medaglie (ognuno apre dal basso la sua finestra: **Amici**, **La tua serie**, **Le tue medaglie**), **7 medaglie a 4 livelli** (bronzo, argento, oro, diamante), sezione **Amici** che apre la finestra degli amici: in alto *Aggiungi un amico* (cercando il nick o con il codice amico) e il tuo **codice amico**, sotto richieste e lista amici: toccando un amico si apre il suo **profilo** (lingue, serie, medaglie, categorie preferite, ultime parole imparate, ultimo allenamento); account (ospite o mail) e **Registrati** per gli ospiti. In alto a destra ⚙️ apre le Impostazioni. |
| **Impostazioni** (⚙️ in Utente) | Il tema chiaro/scuro direttamente nella pagina, poi le categorie che si aprono da destra: **Lingue** (lingua studiata, lingua madre, livello delle parole del giorno, lingua dell'app), **Suoni e vibrazione**, **Obiettivo del giorno**, **Notifiche** (promemoria e orario), **Esci o elimina l'account**, **Importa da elenco** (incolla un elenco `parola - traduzione` o scegli un file di testo/CSV), **Backup**. Accanto a ogni categoria si vede il valore attuale (es. `🇬🇧 → 🇮🇹 · B1–B2`, `On`, `18:00`). |
| **Lingue** (selettore 🇬🇧 → 🇮🇹 in Home o nel Dizionario) | Solo le scelte di studio: lingua studiata, lingua madre, livello delle parole del giorno. |

## Le scelte di design, in una riga ciascuna

- **Una sola azione principale al giorno**: in Home il bottone pieno è sempre *Inizia il ripasso*. Tutto il resto è secondario. Chi apre l'app per 2 minuti sa subito cosa fare.
- **Ripasso spaziato (sistema Leitner)** invece di quiz casuali: l'app chiede le parole quando stai per dimenticarle, non tutte ogni volta.
- **Parole del giorno = parole nuove**, 5 al giorno, scelte dal server da una lista integrata (le stesse per chi ha le stesse impostazioni), anche solo delle **categorie** che vuoi imparare.
- **Correzione indulgente ma onesta**: articoli ("la batteria", "to run") e accenti mancanti non sono errori; una lettera sbagliata in una parola lunga vale "Quasi!" e mostra come si scrive.
- **Local-first**: le parole e i progressi vivono sul telefono (le parole in SQLite, il resto in AsyncStorage; backup in un file JSON) e funzionano offline; il server ne tiene una **copia sincronizzata** (sezione 8 bis), così seguono l'account su un altro telefono e gli amici possono sfogliarle. Sul server (Supabase) ci sono anche l'account (ospite o mail), il profilo pubblico (nick unico, codice amico, avatar o foto), gli amici, la serie di giorni (attuale, record, salvaserie), un **riepilogo degli studi** che vedono gli amici (lingue, medaglie, categorie preferite, ultime 20 parole imparate: mai tutto il vocabolario, e si può nascondere) e le categorie delle parole.
- **Accessibile**: tutti i testi hanno contrasto WCAG AA (4.5:1), ogni elemento toccabile è almeno 44 pt, i bottoni-icona hanno un'etichetta per lo screen reader.
- **Uguale su ogni iPhone**: il testo scala con la larghezza dello schermo, quindi le righe vanno a capo negli stessi punti su un iPhone normale e su un Max.
- **Le scelte si muovono, non saltano**: cambiando un'opzione l'indicatore scivola, la spunta compare con un piccolo rimbalzo, i contenuti nuovi entrano in dissolvenza. Animazioni brevi (≤ 260 ms) e disattivate se il telefono ha "Riduci movimento".
- **Due lingue dell'interfaccia** (it, en), **cinque lingue di studio** (en, it, es, fr, de), tema chiaro/scuro.

## Avviare l'app sul telefono

> 📱 Guida dettagliata passo passo per iPhone (Windows, firewall, reti universitarie, problemi comuni): **[SETUP-IPHONE.md](SETUP-IPHONE.md)**.

1. Installa **Expo Go** sul telefono (App Store / Play Store).
2. Nella cartella `app/`:
   ```sh
   npm install      # la prima volta e ogni volta che cambia package.json
   npx expo start
   ```
3. Inquadra il QR code con la fotocamera (iPhone) o con Expo Go (Android).
   Ogni file salvato aggiorna l'app sul telefono in pochi secondi.

Se il telefono non si collega (reti universitarie, firewall di Windows): `npx expo start --tunnel`.

## Far provare l'app agli altri (EAS Update)

Per i tester non si usa il tunnel dal PC: si **pubblica** una versione sui server di Expo (EAS Update) e loro la aprono con **Expo Go**, anche a PC spento. Su Expo Go una versione pubblicata si apre solo se il tester è **membro dell'organizzazione Expo** che possiede il progetto, con il suo account personale (nessuna password condivisa). La guida per i tester è il documento "Echo - WordKeeper: guida per chi prova l'app".

**Una volta sola** (da `app/`):

1. `npx eas-cli@latest login` con il tuo account Expo (membro dell'organizzazione).
2. `npx eas-cli@latest init` → quando chiede il proprietario scegli **l'organizzazione**, non il tuo account. Scrive in `app.json` `owner` ed `extra.eas.projectId`.
3. In `app.json` aggiungi `"runtimeVersion": "exposdk:58.0.0"` e `"updates": { "url": "https://u.expo.dev/<projectId>" }` (lo stesso `projectId` del punto 2). Il `runtimeVersion` deve essere **esattamente** quello dell'SDK (`exposdk:58.0.0`): è quello che Expo Go sa aprire. Con una *policy* (es. `appVersion`, che `eas update` propone di aggiungere da solo) l'aggiornamento non si apre in Expo Go. Quando si aggiorna l'SDK, si aggiorna anche questo numero; con l'APK si useranno gli stessi numeri finché si usa anche Expo Go. Anche `web.output` è `single` (non `server`): `eas update` esporta pure il web e il render lato server falliva (`window is not defined`).
4. Su expo.dev → organizzazione → **Members** invita ogni tester (deve prima crearsi un account Expo gratuito).

**Ogni volta che vuoi far provare una nuova versione**:

```sh
npm run pubblica -- "cosa c'è di nuovo"
```

(= `eas update --branch tester --environment preview --platform all --message …`). Alla fine il comando stampa il link alla pagina dell'aggiornamento su expo.dev: lì **Preview** mostra il QR da mandare ai tester. Chi ha già aperto l'app la chiude del tutto e la riapre per scaricare la nuova versione.

**Chi ha quale versione**: a ogni apertura (al massimo una volta all'ora) l'app dice al server quale aggiornamento sta usando (`services/appVersion.ts`, `hooks/useVersionReport.ts`). Si legge su Supabase → *Table Editor* → vista **`versions_in_use`**: una riga per telefono, con nick, piattaforma, quando è stata pubblicata la versione, prima e ultima apertura, e `up_to_date`. L'app non sa quando un aggiornamento è stato scaricato: vale la prima apertura. In sviluppo e sul web non si manda niente.

**Statistiche d'uso anonime**: durata delle sessioni e conteggio di poche azioni (`domain/usage.ts`, `services/usage.ts`, `hooks/useUsageStats.ts`), con un codice casuale non collegato all'account; si spengono da Impostazioni → Privacy. Si leggono su Supabase → *Table Editor* → viste **`usage_daily`**, **`usage_retention`**, **`usage_frequency`**, **`usage_actions`** (migrazione `20261223170000_usage_stats.sql`). Il piano è per ora sempre `free`. In sviluppo e sul web non si manda niente.

Limiti: funziona finché l'app usa solo librerie incluse in Expo Go (come ora). Il piano gratuito di EAS ha un tetto di utenti al mese per gli aggiornamenti, ampio per qualche tester.

## L'APK per Android

```sh
npm run apk
```

(= `eas build --platform android --profile tester`, da `app/`). Lo costruisce Expo sui suoi server; alla fine il comando dà un link da mandare ai tester: si apre sul telefono, si scarica e si installa (Android chiede di permettere le app da *Origini sconosciute*). La prima volta chiede di creare la **chiave di firma**: rispondere sì e lasciarla a Expo. Serve sempre la stessa per aggiornare un'app già installata, quindi non va mai rigenerata.

- **Profili** (`eas.json`): `tester` fa un `.apk` che riceve gli stessi aggiornamenti di Expo Go (canale `tester`: basta `npm run pubblica`); `production` fa l'`.aab` per il Play Store, con un canale suo e il numero di versione che sale da solo.
- **Quando serve un APK nuovo** e non basta `npm run pubblica`: se cambiano le librerie native, l'icona, i permessi, i plugin o la versione dell'SDK (tutto quello che sta in `app.json`, tranne poche eccezioni). In quel caso si cambia anche `runtimeVersion`, o l'aggiornamento arriverebbe a un APK che non lo sa aprire.
- **Nome del pacchetto**: `com.shiningbulbs.echo`. Dopo la pubblicazione sul Play Store non si può più cambiare.
- **Permessi** (`android.blockedPermissions`): tolti microfono, fotocamera, memoria, finestre sopra le altre app e musica in sottofondo, che alcune librerie aggiungono da sole e l'app non usa. Restano internet, vibrazione, notifiche e l'avvio del telefono (per i promemoria).
- **`allowBackup: false`**: Android non copia i dati dell'app (compreso l'accesso all'account) nel backup di Google. Parole e progressi sono già sul server.
- **Icona, schermata di avvio e icona delle notifiche** vengono dalla mascotte: `design/icon/icon.mjs` ne ricava i disegni e `icon.py` i PNG di `assets/images`.
- **`expo-sqlite` è fissato a `58.0.14`** (senza `~`): dalla 58.0.15 è compilato per un `expo-modules-core` più nuovo del nostro e l'APK si chiude appena aperto (`Cannot find native module 'ExpoSQLite'`); in Expo Go non si vede, perché lì la parte nativa è quella di Expo Go. `expo.install.exclude` in `package.json` evita che `npx expo install --fix` lo aggiorni da solo. Per sbloccarlo: togliere l'esclusione, aggiornare **insieme** tutti i pacchetti (`npx expo install --fix`) e riprovare l'APK. Per lo stesso motivo **ogni volta che si aggiornano i pacchetti va aperto un APK vero**, non basta Expo Go.
- **Expo Go e APK sono due app diverse**: chi passa dall'una all'altra non ritrova i dati. Con un account registrato basta entrare con la mail (*Ho già un account*: parole, progressi e lingue tornano da soli); da **ospite** l'account non si recupera, quindi prima bisogna registrarsi dentro Expo Go.
- `expo-asset` è tra le dipendenze anche se il codice non lo usa: `expo-audio` ne ha bisogno e fuori da Expo Go senza potrebbe chiudersi.

## Prima di fare commit

```sh
npm run typecheck   # controllo dei tipi (tsc)
npm run lint        # stile del codice
npm test            # test della logica (jest)
npm run server-copies -- --check   # se hai cambiato text.ts, wordBank.ts o topicModel.ts
```

> ⚠️ Dopo aver scaricato queste modifiche serve **`npm install`**: sono stati aggiunti `expo-sqlite` (le parole sul telefono), `@supabase/supabase-js`, `react-native-url-polyfill` (account e server) ed `expo-image-manipulator` (rimpicciolisce le foto prima di caricarle), tutti funzionano in Expo Go; `expo-audio` (suoni), `expo-haptics` (vibrazione), `expo-notifications` (promemoria) ed `expo-image-picker` (foto profilo), oltre a `jest`, `jest-expo` e `@jest/globals` per i test. Sono tutti inclusi in Expo Go: non serve una development build.

## "Voglio…" → dove mettere le mani

| Voglio…                                                   | File                                                             |
|-----------------------------------------------------------|------------------------------------------------------------------|
| cambiare un colore (chiaro o scuro)                       | `src/theme/colors.ts` (controlla il contrasto, vedi Parte 2)     |
| cambiare spaziature, raggi, dimensioni di testo e icone   | `src/theme/tokens.ts`                                            |
| cambiare o aggiungere un testo                            | `src/i18n/en.ts` **e** `src/i18n/it.ts`                          |
| aggiungere parole del giorno                              | una lista nuova in fondo a `src/content/wordBank.ts` (`LISTS`)   |
| rigenerare le categorie prese da Wiktionary               | `design/topic-model/wiktionary/` (vedi il suo README)            |
| rigenerare dizionario e frasi del server                  | `design/word-data/` (vedi il suo README)                          |
| aggiungere frasi d'esempio nostre                         | `bank_examples` sul server; per scriverne tante: `design/word-data/sentence-model/` |
| parole del giorno (scelte dal server)                     | `src/services/dailyWords.ts` + funzioni `daily_words`/`daily_replace` (branch `server`) |
| cambiare quante parole del giorno al giorno               | `DAILY_WORDS_COUNT` in `src/domain/dailyWords.ts`                |
| cambiare gli intervalli del ripasso                       | `REVIEW_INTERVAL_DAYS` in `src/domain/review.ts`                 |
| cambiare quando una risposta è giusta / "quasi"           | `evaluateAnswer` in `src/domain/text.ts`                         |
| cambiare quando una parola esce dagli "errori"            | `MISTAKE_CLEAR_STREAK` in `src/domain/quiz.ts`                   |
| cambiare ogni quanti giorni si guadagna un salvaserie     | `DAYS_PER_SAVE` e `MAX_SAVES` in `src/domain/activity.ts` (se cambi `MAX_SAVES`, anche il controllo `saves between 0 and 2` sul server) |
| cambiare una regola del server (nick, amici, foto, serie, profilo visto dagli amici) | una nuova migrazione in `supabase/migrations/` sul branch `server` |
| cambiare le opzioni "numero di domande"                   | `QUIZ_COUNTS` in `src/domain/quiz.ts`                            |
| riconoscere un altro formato di elenco da importare       | `SEPARATORS` in `src/domain/wordList.ts` (+ un caso in `wordList.test.ts`) |
| cambiare per quanto restano salvate le risposte dei siti  | `MAX_AGE_MS` e `MAX_ENTRIES` in `src/services/netCache.ts`       |
| aggiungere una lingua dell'interfaccia                    | nuovo `src/i18n/xx.ts` + `TRANSLATIONS` in `src/i18n/index.ts`   |
| aggiungere una lingua da studiare                         | `src/domain/languages.ts` + una colonna in `wordBank.ts` + nomi in `en.ts`/`it.ts` |
| aggiungere un campo alla parola                           | `src/domain/word.ts` + `version`/`migrate` in `src/store/wordStore.ts` |
| aggiungere una preferenza                                 | `src/store/settingsStore.ts` + la pagina della sua categoria in `src/app/settings/` |
| aggiungere una categoria di impostazioni                  | nuovo file in `src/app/settings/`, titolo in `settings/_layout.tsx`, riga in `settings/index.tsx` |
| cambiare o aggiungere un avatar                           | `design/avatars/` (generatore, vedi il suo README) + `src/content/avatars.ts` |
| aggiungere una medaglia o cambiarne i livelli             | `ACHIEVEMENT_RULES` (`targets`) in `src/domain/achievements.ts` + testi in `achievements` di `en.ts`/`it.ts` |
| cambiare i suoni                                          | i file in `assets/sounds/` (stessi nomi)                         |
| cambiare le vibrazioni                                    | `PATTERNS` in `services/haptics.ts`                              |
| cambiare il testo o gli orari del promemoria              | `reminder` in `en.ts`/`it.ts`; `REMINDER_TIMES` in `src/app/settings/notifications.tsx` |
| cambiare le tab o le loro icone                           | `src/app/(tabs)/_layout.tsx`                                     |
| aggiungere una pagina                                     | nuovo file in `src/app/`                                         |
| aggiungere un componente grafico                          | `src/components/` (usa token e `useTheme()`, vedi Parte 2)       |

## ⚠️ Regole

1. **I dati si modificano solo con le azioni degli store**, mai modificando gli oggetti direttamente.
2. **Se cambi la forma dei dati salvati**, aumenta `version` nello store e aggiungi un passo a `migrate`, altrimenti chi ha già l'app perde i dati.
3. **Ogni testo visibile passa da `useT()`**, mai scritto nel componente.
4. **Ogni colore passa da `useTheme()`**, ogni numero di layout da `theme/tokens.ts`.
5. In `src/app/` vanno **solo schermate**. La logica pura sta in `src/domain/` (niente React) ed è coperta dai test.
6. Ogni nuovo store salvato va aggiunto a `PERSISTED_STORES` in `src/store/useStoresHydrated.ts`.
7. **Le regole del server stanno nel database** (funzioni in `supabase/migrations/`, branch `server`): l'app le chiama con `supabase.rpc(...)` da `src/services/`. Nell'app c'è solo la chiave pubblica (`anon`), **mai** la `service_role`.
8. **Tasto indietro: solo la freccia.** Lo stack principale (`app/_layout.tsx`) e quelli delle tab (`navigation/tabStackOptions.ts`) usano `headerBackButtonDisplayMode: 'minimal'`: altrimenti iOS scrive accanto alla freccia il nome della schermata precedente (per le tab, `(tabs)`).
9. **Niente emoji nei bottoni e nelle righe**: icone con `Icon` (`components/Icon.tsx`: una per significato) o, per i disegni di una sezione, `SymbolView` (vedi `CHALLENGE_SYMBOLS`). `SymbolView` si importa da `@/components/SymbolView`, **mai da `expo-symbols`**: su Android quello ingrandisce il simbolo con la dimensione dei caratteri del telefono e lo taglia. Dopo aver usato un nome Android nuovo: `npm run symbols` (altrimenti TypeScript lo segna come errore).

---

# Parte 2 — Come funziona davvero

## 1. Architettura

```
                ┌────────────────────────── src/app/ (schermate, Expo Router) ──────────────────────────┐
                │  Home · Dizionario · Allenati · Quiz · Utente · Impostazioni                            │
                └──────────────┬───────────────────────────────┬────────────────────────────────────────┘
                     legge/azioni                         usa componenti
                               ▼                               ▼
   src/hooks/ ──► src/store/ (zustand + persist)      src/components/ (design system) ◄── src/theme/
   useDailyWords   wordStore · settingsStore                                                 colori, token
   useAccount…     activityStore · dailyStore
   useStreakSync   profileStore · accountStore
                               │ chiama funzioni pure
                               ▼
                   src/domain/  (zero React, zero salvataggio, testato)
                   word · quiz · review · text · dates · dailyWords · activity · backup · account
                               ▲
   src/services/ ──────────────┘   (mondo esterno: file, server Supabase: supabase · account ·
                                    streaks · topicServer · dictionary · ourSentences; Wiktionary
                                    e Tatoeba solo per le parole che il nostro server non ha)
   src/content/wordBank.ts          (dati: lista integrata delle parole del giorno)
```

Perché così:
- **`domain/` è puro**: date e numeri entrano come parametri (es. `today`), quindi le regole si testano senza telefono e senza orologio. È la parte che cambia più spesso, ed è quella coperta dai test.
- **`services/` isola il mondo esterno**: le parole del giorno dal server, i backup, Supabase: se cambia la sorgente, cambia solo quel file. Anche il server Supabase si usa solo da qui, sessione e canale in tempo reale compresi (`currentUserId`, `verifiedUser`, `watchSession` in `services/account.ts`, `listenToChallenges` in `services/challenges.ts`): nessuna schermata o hook importa `services/supabase.ts`.
- **Gli store sono sottili**: tengono i dati e chiamano il dominio (es. `recordAnswer` usa `statsAfterAnswer`).
- **Pezzi condivisi invece di copie**: quiz scritto e scelta multipla usano la stessa logica di round (`hooks/useTrainingRound.ts`: domande, errori, esempio usato, frasi d'esempio all'inizio, fine round con suono, "Ancora", "Termina") e la stessa schermata di fine (`components/TrainingResults.tsx`), con `hooks/useContentReport.ts` e `contentItemOfWord` (`domain/contentReport.ts`) per "Segnala un problema". Le schermate lunghe sono divise in componenti per area: `components/challenge/` (ruota, risposte a scelta, risultato del round) e `components/friends/` (riga di una persona, aggiungi un amico, il tuo codice, statistiche e sfide di un amico).
- **Un solo ascolto del ritorno in primo piano** (`hooks/foreground.ts`): le sincronizzazioni (sfide e richieste di amicizia, parole, serie, riepilogo del profilo) si registrano lì, e un ritorno entro **30 secondi** dall'uscita non ricarica nulla (prima ogni rientro, anche dopo un'occhiata a un messaggio, mandava 6–8 richieste insieme). Il canale in tempo reale delle sfide si riapre invece ogni volta.

### Dati salvati sul telefono

| Chiave | Store | Contenuto | Versione |
|---|---|---|---|
| `words` → database `words.db` | `wordStore` | (SQLite, vedi sotto) tutte le parole di tutte le coppie + per la sincronizzazione: parole cambiate da mandare (`dirty`), parole cancellate da comunicare (`tombstones`), account e posizione dell'ultima sincronizzazione (`syncedAs`) | 7 |
| `settings` | `settingsStore` | tema, lingue, livello parole del giorno, obiettivo del giorno, promemoria già proposto, suoni, vibrazione e intensità, promemoria (attivo e ora), ultime scelte del quiz (numero di domande, tematiche, tipi) | 1 |
| `activity` | `activityStore` | giorni in cui ti sei allenato (max 2.000; da qui si calcolano serie e salvaserie), giorni dei **salvaserie vinti** con le sfide, record di giorni di fila, quiz perfetti | 2 |
| `daily` | `dailyStore` | ultima lista di parole del giorno ricevuta dal server per coppia (giorno, livello, categorie, sostituzioni usate) + parole segnate "la so già" | 1 |
| `achievements` | `achievementStore` | data in cui è stato raggiunto ogni livello di ogni medaglia | 1 |
| `onboarding` | `onboardingStore` | se le domande del primo avvio e il tour sono stati fatti, e di quali sezioni si è già visto il tour (quello in corso resta in memoria) | 2 |
| `challenges` | `challengeStore` | copia dal server di vittorie, sconfitte, contatore del salvaserie, data del prossimo salvaserie vinto, quante sfide aspettano te (badge) | 1 |
| `profile` | `profileStore` | copia del profilo del server (id nascosto, nick, codice amico, avatar o foto con il suo percorso sul server, ospite o mail) + nome (solo sul telefono), contatori amici e richieste, data di inizio | 5 |
| `sb-…-auth-token` | supabase-js | la sessione dell'account (si rinnova da sola) | — |
| `net:…`, `net-index` | `services/netCache.ts` | risposte del nostro dizionario e delle nostre frasi, e delle rare richieste a Wiktionary e Tatoeba (30 giorni, max 600) | — |
| `progress-sync` | `progressSyncStore` | i progressi com'erano all'ultima sincronizzazione con il server, per sapere cosa è cambiato da allora | 1 |
| `app-errors` | `services/errorReports.ts` | errori dell'app in attesa di essere mandati (al massimo 10) | — |
| `bank-examples` | `services/bankExamples.ts` | le nostre frasi d'esempio della lista integrata già scaricate (30 giorni) | — |
| `celebrated-challenges` | `services/celebrations.ts` | le sfide finite già festeggiate (suono e coriandoli una volta sola), ultime 200 | — |

Tutto è in AsyncStorage, una voce per store, tranne le parole.

**Le parole sono in SQLite** (`src/store/wordStorage.ts`, `expo-sqlite`, inclusa in Expo Go): una riga per parola (`words`: id, parola in JSON) più versione, `dirty`, `tombstones` e `syncedAs` (tabella `state`). Prima erano una voce sola di AsyncStorage, riscritta per intero a ogni risposta e, su Android, illeggibile oltre circa 2 MB (stima: 4.000 parole).
- **Cosa si scrive**: solo le parole cambiate, riconosciute perché non sono più lo stesso oggetto. Per questo un'azione di `wordStore` non deve mai modificare una parola sul posto né ricreare quelle che non cambia. Parola e segno "da mandare" si salvano insieme o per niente; se una scrittura fallisce si riprova con la modifica dopo.
- **Passaggio dal vecchio salvataggio**: al primo avvio le parole si copiano dalla voce `words` di AsyncStorage, che resta com'era come copia di sicurezza. Si potrà cancellare quando tutti avranno usato la versione con SQLite.
- **Se il database non si apre**, per quella volta l'app usa la vecchia voce e la sincronizzazione con il server rimette quello che manca; l'errore arriva al team (sezione 8 quater).
- **Aggiungere un campo alla parola** funziona come prima: `version` e `migrate` in `wordStore.ts`, niente da cambiare nelle tabelle.
- **Web** (solo per sviluppare): resta AsyncStorage (`wordDatabase.web.ts`).

All'avvio la splash screen resta visibile finché tutti gli store non sono caricati (`useStoresHydrated`).

### Il modello `Word`

```ts
{
  id, sourceLang: 'en', targetLang: 'it',
  term: 'battery',                                   // parola nella lingua studiata
  meanings: [{ text: 'batteria', note?: 'elettrica', examples: [], topics: ['tech'], topicsByUser?: true },
             { text: 'pila', examples: [], topics: [] }],
  stats: { correct, wrong, streak, lastWrongAt?, lastAnsweredAt? },
  level?: 'B1', tags: [], createdAt, updatedAt,      // updatedAt: ultima modifica (anche una risposta)
  topics: ['tech'],                                  // categorie di tutte le traduzioni insieme
  partOfSpeech: 'noun', partOfSpeechSource: 'dictionary', // noun | verb | adjective | other; guess | dictionary | user
}
```
Ogni coppia di lingue (es. 🇬🇧→🇮🇹) è un vocabolario separato. La coppia attiva = *lingua studiata → lingua madre* (Impostazioni).

**Migrazione v1 → v2** (`wordStore.migrate`): la v2 aggiunge `stats.lastAnsweredAt`. Per le parole esistenti si usa `lastWrongAt` se c'è; le parole mai sbagliate diventano "nuove" e quindi entrano subito nel ripasso.

**Migrazione v2 → v3**: aggiunge tematiche e tipo di parola. Al primo avvio ogni parola già salvata riceve le tematiche suggerite dalla rete neurale e il tipo stimato offline (`withClassification` in `domain/word.ts`); poi il tipo viene controllato su Wiktionary in sottofondo (vedi §4 bis). Anche i backup vecchi vengono classificati quando li importi.

**Migrazione v6 → v7**: arriva la sincronizzazione col server. Ogni parola riceve `updatedAt` (la più recente tra creazione e ultima risposta); alla prima sincronizzazione con l'account vengono mandate tutte.

**Migrazione v3 → v4 → v5**: nuovo modello delle categorie e categorie **per significato**: ogni traduzione riceve le sue; se avevi scelto a mano le categorie della parola, vanno a tutte le sue traduzioni (poi le puoi separare). Quando si rigenera il modello (`design/topic-model`) si aggiunge un passo che ricalcola quelle automatiche.

## 2. Ripasso spaziato (Leitner)

File: `src/domain/review.ts`.

Ogni parola sta in una **"scatola"** che è semplicemente il suo `streak` (risposte giuste di fila), con un massimo di 5:

| Giuste di fila (streak) | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8+ |
|---|---|---|---|---|---|---|---|---|---|
| Dopo quanti giorni la richiede | 1 | 1 | 2 | 4 | 8 | 16 | 32 | 64 | 128 |

L'utente vede 5 trattini: dalla quinta giusta la parola è **imparata**. Gli intervalli dopo servono a non riempire il ripasso di parole che sai già: con 16 giorni fissi, 5 parole nuove al giorno portavano in un anno a circa 187 ripassi al giorno, così circa 73 (simulazione, 90% di giuste).

- Risposta **giusta** (o "quasi") → `streak + 1` → la parola sale di scatola e torna più tardi.
- Risposta **sbagliata** → `streak = 0` → torna **domani**.
- **Scelta multipla** (più facile, `statsAfterChoice` in `domain/word.ts`): giusta = **mezzo trattino** (`stats.halfStep`; due giuste = una scatola), mai oltre la scatola 3 (`CHOICE_MAX_BOX`): da lì la parola va scritta e la scelta multipla non la chiede più. Sbagliata = **un trattino in meno** (2½ → 1½), non a 0. Una risposta scritta giusta tiene il mezzo trattino, una sbagliata lo toglie. Il mezzo trattino si vede come metà segmento in `MasteryMeter` e resta nei backup.
- Parola **mai chiesta** → è subito tra quelle "da imparare".
- **Imparata** 🏆 = scatola 5 (5 giuste di fila). È il numero "imparate" in Home e la barra piena nella lista.
- I conti sono in **giorni di calendario**, non in ore (`domain/dates.ts`): una parola ripassata alle 23:50 con intervallo 1 torna disponibile alle 00:00, e i cambi di ora legale non spostano nulla.

**Ordine del ripasso** (`compareByUrgency`):
1. le parole **già iniziate** che oggi vanno ripassate, dalle più fragili: conta il ritardo in proporzione all'attesa (un giorno pesa molto su una parola vista ieri, poco su una che torna ogni 16 giorni);
2. le **nuove**, solo nei posti rimasti: poche parole viste spesso, invece di tante viste di rado.

Scelte così, vengono chieste in ordine casuale.

**Obiettivo del giorno** (`dailyReview`, `dailyGoal` in `settingsStore`): 5, 10, 15, 20, 30 o tutte. Si cambia dal bersaglio sulla scheda del ripasso in Home (`app/daily-goal.tsx`) o da Impostazioni → *Obiettivo del giorno*. Di serie 10; chi usava già l'app parte da 20. La scheda mostra quante parole hai fatto oggi (contano tutte quelle a cui hai risposto oggi in un allenamento che le muove), quante ne mancano e quante restano in attesa. Raggiunto l'obiettivo il ripasso è finito; *Allenati ancora* ne chiede altrettante.

> Si è scelto Leitner e non SM-2 (Anki) perché non richiede dati in più (usa lo `streak` che esisteva già), è spiegabile in una tabella e non chiede all'utente di valutare "quanto era facile".

## 3. Parole del giorno

File: `src/content/wordBank.ts` (dati), `src/domain/dailyWords.ts` (regole), `src/services/dailyWords.ts` (sorgente), `src/store/dailyStore.ts` (memoria), `src/hooks/useDailyWords.ts` (collante), `src/components/DailyWordsCard.tsx` (UI).

### La lista integrata
1204 parole, dall'A1 al C2 (113 A1, 161 A2, 273 B1, 297 B2, 210 C1, 150 C2), **ogni riga è un concetto in tutte e cinque le lingue**, con le sue categorie:
```ts
['B1', 'battery', 'batteria / pila', 'batería / pila', 'batterie / pile', 'Batterie', ['tech']],
//      en         it                 es                fr                 de          categorie
```
Le prime 258 sono parole generali (alcune con una categoria evidente: *kitchen* → Casa, Cibo); seguono **circa 45 parole per ognuna delle 12 categorie**, scritte apposta: per ogni categoria circa 15 di livello A, 20 di livello B e 10 di livello C (un test controlla che ce ne siano almeno 10 per gruppo). Le traduzioni sono state confrontate con le tabelle di Wiktionary.
Così la stessa lista funziona per qualunque coppia: se studi italiano con lingua madre inglese, la parola è `batteria` e la traduzione `battery`. Le alternative separate da ` / ` sono: la **prima** è la parola suggerita, **tutte** sono accettate come traduzione.

### Come vengono scelte
1. Si tengono le parole del **livello** scelto (Impostazioni: Tutti / A1–A2 / B1–B2 / C1–C2) e, se ne hai scelte, delle **categorie** (almeno una in comune; le parole generali escono solo con *Tutte*).
2. Si tolgono quelle **già nel vocabolario** (qualsiasi alternativa) e quelle segnate **"La so già"**.
   Si tolgono anche le parole **scritte uguali nelle due lingue** (`isSameInBothLanguages` in `domain/dailyWords.ts`): maiuscole, accenti e articoli a parte, in qualsiasi alternativa (*computer* = *computer*, *médico* = *medico*, *hotel* = *albergo / hotel*). Non c'è niente da imparare: non escono nelle parole del giorno, nelle prime parole del primo avvio, nei contatori delle categorie né nei round delle sfide con la lista integrata (`buildBankRound`, nella coppia lingua studiata → madrelingua di chi crea il round). Se l'utente le aggiunge da sé restano; quelle già salvate prima non vengono toccate. Sono tra 12 e 94 parole su 802 secondo la coppia (es ↔ de 12, en ↔ it 31, it ↔ es 94).
3. Si mescolano con un ordine fisso per il giorno (sul server: md5 di giorno, coppia, livello, categorie e id): lo stesso giorno, con le stesse impostazioni, l'ordine è lo stesso per tutti; il giorno dopo cambia.
4. Si prendono le prime 5, saltando i doppioni: in alcune lingue due concetti hanno la stessa parola (*improve* e *enhance* → "migliorare") e non devono uscire insieme.

Il risultato viene **salvato** in `dailyStore` (con giorno, livello e categorie): così aggiungendo una parola la lista non cambia sotto le dita.

**Scelte dal server** (`services/dailyWords.ts` → funzioni `daily_words` e `daily_replace` di Supabase, `migrations/20261220230000_daily_words.sql` nel branch `server`):
- **5 al giorno per coppia di lingue**; il giorno lo decide il server, **ora italiana per tutti** (mezzanotte di Roma): cambiare la data del telefono non dà parole nuove. La lista del giorno di ogni utente è salvata sul server (`daily_batches`).
- **Stesse parole per chi ha le stesse impostazioni**: l'ordine del giorno dipende solo da giorno, coppia, livello e categorie (md5 di questi + id); ognuno riceve le prime 5 di quell'ordine che non ha già. Le parole da saltare le calcola il telefono (`dailyExcludedIds` in `domain/dailyWords.ts`: già nel dizionario, segnate "La so già", scritte uguali nelle due lingue) e manda solo i loro **id**: il dizionario non esce dal telefono. Chi parte da zero ha esattamente le stesse 5 degli altri.
- **Cambiare livello o categorie vale da domani**: il server restituisce la lista già fatta oggi; la card, le Impostazioni e la finestra delle categorie lo dicono. Eccezione: una lista vuota (categorie esaurite) si rifà subito con le nuove scelte.
- **"La so già"** segna la parola e chiede al server di sostituirla con la successiva dell'ordine (stesse impostazioni della lista di oggi, mai una già uscita o sostituita oggi), **al massimo 3 volte al giorno** (contate dal server, `replaced`). Finite le sostituzioni la parola resta solo segnata (con *Annulla*). Sotto la lista: *"La so già" la sostituisce con un'altra parola (ancora N oggi)*.
- **Senza rete**: si vede l'ultima lista ricevuta se è di oggi (salvata in `dailyStore`), altrimenti *Connettiti a internet per ricevere le parole di oggi* con *Riprova*. Serve un account (anche ospite): il server riconosce l'utente.
- Il server conosce la lista integrata in una sua copia (`bank_words`, stessi id di `content/wordBank.ts`): **una parola nuova va aggiunta in tutti e due** (il README del server dice come). **Versioni della lista** (`LISTS` in `content/wordBank.ts`): ogni parola ha il numero della lista con cui è entrata (1 = le prime 802, 2 = le 402 di dicembre 2026). L'app manda `p_list` (`BANK_LIST`, l'ultima lista che conosce) e il server sceglie solo tra quelle; un'app più vecchia, che non lo manda, riceve la lista 1. Così le parole nuove si caricano **subito**, senza aspettare che tutti aggiornino. Finché convivono versioni diverse, chi ha liste diverse può avere parole del giorno diverse anche con le stesse impostazioni.
- **Aggiungere parole**: una lista nuova in fondo (`LIST_3`) e in `LISTS`, mai righe in una lista già pubblicata (un test controlla le quantità). **Sfide**: i round usano solo le liste fino a `CHALLENGE_LIST` (ora 1), perché l'avversario può avere un'app vecchia che salterebbe le domande che non conosce; si alza nella versione successiva, quando tutti hanno quella che ha portato la lista.
- `pickDailySuggestions` (calcolo sul telefono) resta solo per le prime parole del primo avvio (`domain/onboarding.ts`).
- Prima ogni cambio di livello ne generava 5 nuove, e tornando al livello di prima ne uscivano ancora altre: la lista salvata era una sola e veniva sovrascritta.

### Le categorie
Nella card, accanto al titolo, il tasto **Categorie** (verde con il numero quando ne hai scelte) apre dal basso *Cosa vuoi imparare?* (`app/daily-topics.tsx`, *form sheet*): le 12 categorie, se ne possono scegliere più d'una, *Tutte* = nessun filtro. Accanto a ognuna quante parole nuove restano al tuo livello (`remainingCount`). La scelta è salvata (`dailyTopics` in `settingsStore`) e vale **dalle parole di domani** (vedi sopra). Sotto il titolo della card compaiono le categorie scelte (`🍝 Cibo · ✈️ Viaggi`). Se le parole di quelle categorie al tuo livello sono finite, la card lo dice e offre *Cambia categorie*.

Una parola aggiunta da qui arriva nel dizionario **già con la sua categoria** (quella della lista, sicura), su ogni traduzione; si può cambiare come sempre.

### Le azioni
- **+ Aggiungi** → crea la parola (con il livello CEFR) nel vocabolario. Diventa "nuova", quindi entra nel ripasso di oggi.
- **La so già** → l'id finisce in `knownIds` (per lingua studiata) e non verrà più proposto. **Annulla** lo toglie. In Impostazioni si possono riproporre tutte.
- **Allenati sulle N parole nuove** → apre il quiz solo su quelle (`ids=` nei parametri del quiz).
- Se il livello è esaurito, la card lo dice e suggerisce di cambiare livello.

### Copie sul server
Il server ha copie di file dell'app: `text.ts`, `wordBank.ts` e `topicModel.ts` (per controllare le risposte scritte delle sfide come fa l'app, funzione `finish-round`) e la lista integrata nella tabella `bank_words` (parole del giorno). Le **parole del giorno non si generano a mano**: le sceglie il server da solo ogni giorno, per ogni utente, dalla lista che ha già. Questi passi servono **solo quando cambia la lista** (parole aggiunte o corrette) o il controllo delle risposte; se la lista non cambia, non c'è niente da fare.

Le copie **non si fanno a mano**: dopo aver cambiato uno di quei file (per esempio aggiungendo parole alla lista):
```sh
npm run server-copies              # scrive le copie in ../supabase/.temp/server-copies/supabase/
npm run server-copies -- --check   # le confronta con il branch server (esce con errore se diverse)
```
Poi i file scritti vanno portati nel branch `server` (stessi percorsi), `seed/bank_words.sql` va eseguito nel SQL Editor e `finish-round` ripubblicata (README del server, "Copie dei file dell'app"). Il `--check` controlla anche che `knownWords.ts` del server usi le stesse `foldForModel` e `fnv1a` di `domain/topicClassifier.ts`.

## 4. Il quiz

File: `src/domain/quiz.ts`, `src/app/quiz.tsx` (nello stack principale, sopra le tab: *Termina* e *Fine* tornano a dove il quiz è stato aperto, Home o Allenamento, e il quiz si chiude davvero).

**Parametri della rotta** (così Home può aprire direttamente un quiz):
`/quiz?direction=forward|backward&mode=due|all|mistakes&count=10&ids=a,b,c` (+ `&exercise=dictation` per *Ascolta e scrivi*)

| Modalità | Parole usate |
|---|---|
| `due` — Di oggi | da ripassare oggi, nell'ordine della sezione 2 |
| `all` — Tutte | tutte, in ordine casuale |
| `mistakes` — Errori | sbagliate almeno una volta e non ancora corrette con **2 giuste di fila** |

**Direzioni**
- *Avanti* (🇬🇧→🇮🇹): mostra la parola, accetta **una qualsiasi** delle sue traduzioni.
- *Indietro* (🇮🇹→🇬🇧): mostra **una** traduzione a caso e accetta **tutte** le parole del vocabolario con quella traduzione (chiedendo "noioso" valgono sia *boring* che *dull*). Due parole con la stessa traduzione non generano due domande uguali.

**Numero di domande**: 10, 20, *Tutte* o *Altro*. Con *Altro* compare un selettore − [numero] + (si può anche scrivere il numero): da 1 a 200 (`clampQuizCount` in `domain/quiz.ts`). Se le parole disponibili sono meno, il quiz le chiede tutte. L'ultima scelta e il numero personalizzato restano salvati (`quizCountChoice`, `quizCustomCount` in `settingsStore`).

**Durante il quiz**: barra di avanzamento; *Non lo so* conta come errore; **Termina** (in alto) chiude il quiz e mostra il risultato delle sole domande risposte. Dopo la risposta compaiono le frasi di esempio della parola, con la parola in grassetto (e la traduzione in grassetto nella frase tradotta).

**Dopo la risposta** (`components/AnswerCard.tsx`, uguale nella scelta multipla): scheda verde, arancio (*Quasi!*) o rossa, la risposta giusta in grande una volta sola con le **lettere mancate** evidenziate (`domain/answerMarks.ts`; niente se è proprio un'altra parola) e i trattini della parola che si muovono (`components/MasteryChange.tsx`).

**Gli errori alla fine** (`hooks/useTrainingRound.ts`, fase `review`): dopo l'ultima domanda le parole sbagliate vengono chieste ancora una volta, con *Rivediamo gli errori* e il tasto **Salta** (`components/ReviewBanner.tsx`). Serve solo a fissarle: **non cambia niente**, né il punteggio, né i trattini, né i contatori di errori e giuste. Conta la prima risposta: l'errore resta (+1 agli errori, trattini a zero) e la parola torna domani. Se le salti, o chiudi prima con *Termina*, nei risultati c'è *Rivedi gli errori*.

**Risultati** (`components/TrainingResults.tsx`): punteggio, **cosa hai ottenuto** (`components/TrainingGains.tsx`, `trainingGains` in `domain/review.ts`: parole avanzate, parole imparate, obiettivo di oggi; non negli esercizi che non muovono le parole), **due bottoni principali** (*Fine* e *Allenati ancora*, solo se c'è ancora qualcosa da chiedere; se hai saltato gli errori, *Rivedi gli errori* e *Fine*), l'elenco degli errori e, in piccolo, il resto.

Ogni risposta aggiorna subito le statistiche della parola e segna oggi come giorno di allenamento.

**Pronuncia** (`services/speech.ts`, `components/SpeakButton.tsx`): 🔊 legge la parola con le **voci del telefono** (`expo-speech`: gratis, offline, funziona in Expo Go), un po' più lenta del normale, con la voce della lingua studiata (🇬🇧 `en-GB`, 🇮🇹 `it-IT`…); di "colour / color" legge solo la prima forma, e il bottone pulsa mentre parla. Si trova nel Dizionario (in ogni riga, `size="sm"`, e accanto alla parola in *Modifica*), nel quiz accanto alla parola studiata (solo in direzione Avanti: la traduzione è nella tua lingua) e dopo ogni risposta, in entrambe le direzioni.

### Mostra un esempio

Nel quiz scritto e nella scelta multipla (non nel dettato né in *Ascolta e scegli*: la frase darebbe la risposta) sotto la domanda c'è *Mostra un esempio* (`components/ExampleHint.tsx`, `services/exampleHint.ts`). La frase è nella lingua della domanda: nella lingua studiata quando si chiede la parola studiata, nella traduzione quando si chiede al contrario (l'altra conterrebbe la risposta), con la parola della domanda evidenziata. Viene dagli esempi salvati nella parola (`exampleForQuestion` in `domain/highlight.ts`), poi, per le parole della lista integrata, dalle **nostre frasi** sul server (sotto), poi da **tutte le frasi del nostro server** (`findExample` in `services/examples.ts`: le nostre di ogni parola e la nostra selezione di Tatoeba, sezione 7) e solo per ultimo dal sito di Tatoeba. Una frase vale **solo se la sua traduzione contiene una delle traduzioni della parola** (regole in `domain/exampleMatch.ts`: anche verbi coniugati): *blunt* salvata come "diretto" mostra "He's very blunt" e non le forbici "spuntate". Meglio nessuna frase che una fuorviante. Sotto una frase di Tatoeba c'è il suo autore (sezione 7). Vale anche per i round delle sfide; se non c'è nulla compare *Nessun esempio trovato* e non costa niente. Il prezzo, scritto in piccolo accanto al tasto: con l'esempio usato una risposta giusta **non fa avanzare la parola** (conta comunque come giorno di allenamento); una sbagliata la fa scendere come sempre. Nelle sfide costa anche 3 secondi (sezione 9 bis).

**Le nostre frasi d'esempio** (`services/bankExamples.ts`, tabella `bank_examples` sul server): ogni parola della lista integrata (`content/wordBank.ts`, 1204 parole) ha una frase scritta da noi in tutte e 5 le lingue, parallele (la stessa frase in en/it/es/fr/de), che fa capire un po' il senso della parola. Stanno sul server e non nell'app, così si possono aggiungere o correggere senza pubblicare una versione nuova. **Si chiedono all'inizio** di un allenamento (quiz scritto e scelta multipla: `useBankExamplesReady` in `hooks/useBankExamples.ts`, con *Preparo le frasi d'esempio…* sopra la pagina) o alla creazione di un round di sfida (`withExamples`), con **una sola richiesta** per le parole del round e un'attesa di **3 secondi al massimo** (`BANK_EXAMPLES_TIMEOUT_MS`): senza risposta si parte lo stesso. Le frasi arrivate restano sul telefono (AsyncStorage `bank-examples`, richieste di nuovo dopo 30 giorni per prendere le correzioni): dalla seconda volta si parte subito, anche senza rete. Le parole aggiunte a mano che coincidono con una della lista (stessa parola e traduzione, `bankEntryOfWord`) usano la stessa frase. Per aggiungere una frase: vedi il README del server (`bank_examples`).

### Risposte giuste che non avevi salvato

Nel quiz scritto (studiata → tua lingua, senza filtro di categoria e non nel dettato) una risposta sbagliata viene cercata tra le **altre traduzioni** della parola: se c'è, sotto *Sbagliato* compare *Anche «smussato» può andare bene. La aggiungo alle traduzioni?* con *Sì, aggiungila* (`components/SynonymOffer.tsx`): la parola torna com'era, la risposta conta come giusta e la traduzione si aggiunge. Decide l'utente, perché anche i dizionari sbagliano. Chi non risponde ritrova la proposta nel riepilogo finale, sotto l'errore.
- **Fonti** (`services/synonyms.ts`): la nostra lista integrata e il nostro dizionario (sezione 7; Wiktionary solo per le parole che non ha). Al server va solo la parola studiata, mai la risposta. Le traduzioni si chiedono **all'avvio**, insieme alle frasi d'esempio e con lo stesso limite di **3 secondi in tutto**; si aspettano solo le prime 10 domande (`SYNONYMS_WAITED`), le altre arrivano mentre si gioca. Restano sul telefono 30 giorni.
- **Confronto** (`domain/synonyms.ts`): maiuscole, articoli e accenti non contano, i refusi sì (non devono entrare nel dizionario); si salva la grafia del dizionario.
- Se nessuna fonte conosce la traduzione resta *Segnala un problema* → *La mia risposta era giusta*. Nelle sfide non c'è: le regole restano uguali per entrambi.

### Segnala un problema

Dopo ogni risposta (quiz scritto, dettato, scelta multipla, *Ascolta e scegli*) c'è il tasto **Segnala un problema** per quella parola. Alla fine di un allenamento e nel riepilogo di un round delle sfide c'è un solo tasto **Segnala un problema** in fondo, giallo (`Button` con `tone="warning"`): la finestra chiede prima *Per quale parola?* con l'elenco delle parole del round, prima quelle sbagliate con la risposta data (`orderForReport`), poi il problema; *← Scegli un'altra parola* torna all'elenco. La finestra è `components/ContentReportSheet.tsx`, la logica `domain/contentReport.ts`:
- **Parola scritta dall'utente** (non trovata nella lista integrata con la stessa traduzione, `bankEntryOfWord`): *Correggi la parola* apre la modifica sopra il quiz (`app/edit-word/[id].tsx`, il quiz resta dov'era) e, dopo una risposta sbagliata, *La mia risposta era giusta*. Niente arriva al team.
- **Parola della lista integrata** (aggiunta dalle parole del giorno o dal primo avvio) **o di una sfida**: si sceglie il motivo (*Traduzione sbagliata*, *La mia risposta era giusta* solo se c'era una risposta, *Frase d'esempio sbagliata* solo se c'era un esempio, *Errore di scrittura*), si possono aggiungere dettagli e la segnalazione va al team (`reportContent` in `services/safety.ts` → tabella `content_reports` e mail). Al massimo 30 al giorno.
- ***La mia risposta era giusta*** subito dopo una risposta negli allenamenti conta come giusta (dalla fine del round si manda solo la segnalazione): le statistiche della parola tornano a prima della risposta e si registra una risposta giusta (non con l'esempio usato né nel dettato, che non spostano la parola), la parola esce dagli errori del quiz e, se la risposta era una traduzione, si aggiunge alle traduzioni della parola. Nelle sfide no: si manda solo la segnalazione.

### Altri esercizi

In Allenamento, sotto il quiz scritto, la sezione **Altri esercizi** (`components/ExerciseCard.tsx`) usa la direzione, i filtri e il numero di domande scelti sopra.

| Esercizio | Schermata | Cosa si fa | Trattini |
|---|---|---|---|
| 🔤 **Scelta multipla** | `app/choice.tsx?kind=choice` | si vede la parola (o la traduzione, all'indietro) e si sceglie tra 4 risposte | solo le parole **sotto i 3 trattini**, le più urgenti prima (ignora *da imparare/tutte/errori*); giusta +½, sbagliata −1: si vede dai trattini che si muovono |
| 🎧 **Ascolta e scegli** | `app/choice.tsx?kind=listen` | si sente la parola studiata (parte da sola, 🔊 per riascoltare) e si sceglie la traduzione; la parola scritta compare solo dopo la risposta | non cambiano: è allenamento (conta come giorno di serie) |
| ✍️ **Ascolta e scrivi** | `app/quiz.tsx?exercise=dictation` | dettato: si sente la parola e la si scrive come si scrive (stessa correzione del quiz, "quasi" compreso; `buildDictation`) | non cambiano: è allenamento |

**Le risposte sbagliate della scelta multipla** (`domain/choiceQuiz.ts`) devono somigliare a quella giusta, così non si indovina per esclusione: la prima è la più **simile nella scrittura** (distanza di modifica, somiglianza ≥ 0,5: *pensiero* / *pensione*), le altre si scelgono per punteggio: stesso **tipo di parola** (2), una **categoria** in comune (1), dalle **tue parole** (½); a parità di punteggio a caso. Se la parola giusta è un verbo, un nome o un aggettivo, **almeno una sbagliata è dello stesso tipo** (quando ce n'è una). Le parole della lista integrata non hanno il tipo salvato: lo ricava `bankKind` (`domain/bankKind.ts`) dall'inglese e dal tedesco (*to …* = verbo, maiuscola in tedesco = nome, altrimenti aggettivo, tranne i pochi avverbi elencati lì: se ne aggiungi uno alla lista, aggiungilo anche lì). Vale per allenamenti e sfide. Non compaiono mai risposte che sarebbero giuste anch'esse (sinonimi, altre traduzioni). Con poche parole si pescano anche dalla lista integrata (`WORD_BANK`); senza almeno una risposta sbagliata la domanda viene saltata. Dopo una risposta giusta si passa da soli alla domanda dopo; dopo una sbagliata si aspetta *Avanti*. Risultati, *Rifai gli errori* e *Allenati ancora* come nel quiz.

## 4 bis. Categorie (tematiche) e tipo di parola

File: `domain/topics.ts`, `domain/topicClassifier.ts`, `domain/partOfSpeech.ts`, `services/dictionary.ts`, `hooks/useWordKindCheck.ts`, `components/ChoiceChips.tsx`.

**12 categorie**: 💻 Informatica · 🩺 Medicina e salute · 🍝 Cibo e cucina · ✈️ Viaggi e trasporti · 💼 Lavoro ed economia · 🏠 Casa e oggetti · 🌿 Natura e animali · 👪 Persone e famiglia · 🎓 Scuola e scienza · ⚽ Sport e tempo libero · 🎨 Arte e cultura · 😊 Emozioni e carattere.

**Le categorie sono di ogni significato, non della parola**: *stroke* = *ictus* → Salute, = *bracciata* → Sport, = *colpo* → nessuna. Ogni traduzione può averne più d'una (*pollame* = Cibo + Natura) o nessuna (*sempre*). Le categorie della parola (`word.topics`) sono quelle di tutte le sue traduzioni insieme e servono ai filtri e ai contatori.

**Chi le decide** (`suggestMeaningTopics`, gira sul telefono, offline, funziona in Expo Go): due fonti, i **sensi di Wiktionary** e una **rete neurale**, in quest'ordine:
- la **coppia** parola + traduzione è nei sensi di Wiktionary (*stroke* = *ictus* → Salute, *court* = *campo* → Sport, anche tra lingue senza inglese: *Schlaganfall* = *ictus*) → quelle categorie;
- la rete conosce la **traduzione** → le sue categorie (anche nessuna, *caserma*);
- Wiktionary conosce la **traduzione** da sola → le sue categorie abituali;
- se la parola ha un'unica traduzione, la parola studiata (prima la rete, poi Wiktionary).

**Il server** (`hooks/useServerTopicCheck.ts`, `services/topicServer.ts`, `services/serverConfig.ts`): le traduzioni rimaste **senza categoria** sul telefono (parole rare, coppie nuove: *stroke* = *bracciata*) vengono chieste mentre scrivi (vedi sotto) o, se eri senza rete, in background, una alla volta, alla funzione `classify-meaning` del server Supabase (branch `server`, `supabase/README.md`). Il server risponde dalla sua tabella (~408.000 coppie di Wiktionary, tutte, anche le rare); una coppia che non c'è riceve `not_found` e resta la stima del telefono (nessun modello di linguaggio: Gemini è stato tolto il 21/11/2026, le sue condizioni non permettono il piano gratuito con utenti nell'UE né app usate da minori). Ogni traduzione viene chiesta una volta sola (`meaning.topicsChecked`); senza rete si riprova al prossimo avvio; le categorie scelte a mano non vengono mai toccate. `services/serverContract.ts` è la copia del formato di domanda e risposta del server: se cambia uno, va copiato nell'altro. In `serverConfig.ts` c'è solo la chiave pubblica `anon` (le regole del database decidono cosa permette): le chiavi segrete non vanno mai nell'app.

**I sensi di Wiktionary** (`content/senseTopics.ts`, generato da `design/topic-model/wiktionary/`, vedi il suo README): dall'estratto di Wiktionary di kaikki.org si prendono, per ogni senso di ogni parola inglese, le etichette di settore (*medicine*, *cricket*…) e la tabella delle traduzioni; le etichette diventano le 12 categorie. Nell'app ~37.000 parole e ~50.000 coppie (le 50.000 parole più usate per lingua), 1,4 MB, aperte una lingua alla volta quando servono. Su un campione casuale sono giuste circa 9 volte su 10; le parole quotidiane (*cane*, *mela*) spesso non hanno etichetta e restano alla rete. La versione 6 dei dati salvati ricalcola le categorie automatiche delle parole già salvate (quelle scelte a mano restano).

**La rete neurale**:
1. al computer, un modello di linguaggio (Qwen2.5) ha etichettato un campione di parole e una rete addestrata su quelle etichette ha classificato le 75.000 parole più usate delle 5 lingue, con una soglia severa (meglio nessuna categoria che una sbagliata): il risultato è nell'app come lessico **per lingua** (`content/topicModel.ts`, generato);
2. per le parole non nel lessico c'è una piccola rete "studente" (gruppi di lettere → 24 neuroni → 12 categorie) che riconosce pezzi come *cardio*, *program*, *cucin*, e conta solo quando è sicura;
3. decide la **traduzione**; la parola studiata aiuta solo se ha un'unica traduzione che la rete non conosce (*rash* = *eruzione cutanea* → Salute). Al massimo 3 per significato.
4. Se la traduzione arriva da Wiktionary con un'etichetta di settore (*(medicine)*, *(tennis)*), la categoria arriva da lì (`topicsOfLabel`).
Misure di qualità, come è stata addestrata e come rigenerarla: `design/topic-model/README.md`. Quando ci sarà il server, la stessa funzione può chiedere a lui (modello più grande) senza toccare il resto.

**Nel modulo della parola**: ogni carta di traduzione ha la riga *Categorie: 🩺 Salute · Modifica* (`components/MeaningTopics.tsx`); *Modifica* apre le 12 categorie da spuntare. Finché non le tocchi seguono la traduzione mentre scrivi. Se il telefono non ne trova, circa un secondo dopo l'ultimo tasto le chiede al server (`hooks/useServerTopics.ts`), senza aspettare il salvataggio. Se nemmeno lui la conosce ma ce n'è una **probabile** (`likelyMeaningTopic`: abbastanza sicura: sulla lista integrata è giusta circa 7 volte su 10 in tutte le coppie insieme, poco più di 5 tra inglese e italiano; mai *Emozioni* e *Lavoro*, che da incerte sono quasi sempre sbagliate) la riga dice *Forse Casa?* e, aprendo, quella categoria ha un colore a metà tra scelta e non scelta, con un leggero lampeggio. Conta solo se la tocchi: salvando senza toccarla la parola resta senza categoria; scelte a mano (`meaning.topicsByUser`) non cambiano più, *Usa i suggerimenti* torna a quelle automatiche.

**Tipo di parola** (sostantivo, verbo, aggettivo, altro):
- *stima offline* (`guessPartOfSpeech`): "to run" → verbo; "il libro", "das Haus" → sostantivo; traduzione all'infinito ("correre") → verbo; finali tipiche (*-ous/-oso* → aggettivo, *-tion/-zione* → sostantivo); senza indizi → sostantivo.
- *dizionario* (`fetchPartOfSpeech` in `services/dictionary.ts`): i tipi della parola e della sua prima traduzione nel nostro dizionario (Wiktionary solo se non la conosce), sceglie quello in comune (*boring* = sost./verbo/agg., *noioso* = agg./sost. → aggettivo).
- `partOfSpeechSource` dice chi l'ha deciso: `guess` → `dictionary` → `user`. All'avvio `useWordKindCheck` controlla nel dizionario, una alla volta e con calma (una ogni 0,4 s), le parole ancora `guess`; senza rete riprova al prossimo avvio. Una scelta fatta a mano non viene mai cambiata.

**Tipo di parola nel modulo**: si compila da solo mentre scrivi (il dizionario viene chiesto 0,8 s dopo l'ultimo tasto); se lo tocchi vale la tua scelta (`user`).

**Nel quiz** (Allenamento): sotto *Di oggi / Tutte / Errori* c'è il tasto **Filtra** (`components/FilterButton.tsx`; diventa verde con il numero di filtri attivi). Apre dal basso la finestra *Filtra le parole* (`app/quiz-filters.tsx`, *form sheet*) con due menu: **Categorie** e **Tipo di parola**, se ne possono scegliere più d'uno (*Tutte*/*Tutti* = nessun filtro). Accanto a ogni scelta c'è quante parole dà con le altre scelte attuali; una parola entra se **almeno una delle sue traduzioni** ha una delle categorie scelte e se è di **uno** dei tipi scelti (`matchesFilters` in `domain/quiz.ts`). Il quiz chiede **solo le traduzioni di quelle categorie** (`meaningsInScope`): in un quiz di Salute *stroke* vuole *ictus*, non *colpo*, e sotto la parola compare *🩺 Medicina e salute* per dire quale significato si chiede. Accanto al tasto compare il riassunto (`🍝 Cibo · 🌿 Natura · Sostantivi`) con *Azzera*. Le scelte restano salvate. Nella rotta: `/quiz?…&topics=tech,food&kinds=verb`.

**Blocchi** raggruppa le parole della coppia attiva per data di aggiunta, in gruppi da 50. I completamenti di ogni blocco sono salvati sul dispositivo. In Dizionario → Cronologico i gruppi sono separati da piccoli tratteggi.

## 5. Come viene corretta una risposta

File: `src/domain/text.ts` → `evaluateAnswer(risposta, accettate, lingua)` restituisce `correct`, `almost` o `wrong`.

1. Si normalizza: minuscole, spazi doppi, apostrofo tipografico `’` → `'`.
2. Si toglie l'**articolo iniziale** della lingua della risposta: `the/a/an/to` (en), `il/lo/la/i/gli/le/l'/un/uno/una/un'` (it), `el/la/los/las/un/una…` (es), `le/la/les/l'/un/une/des/se/s'` (fr), `der/die/das/ein/eine/einen` (de). Vale su entrambi i lati: "to give up" = "give up".
3. Si può scrivere più di una risposta con `/` ("pila / batteria"): **tutte** devono essere giuste.
4. Per ogni risposta:
   - uguale a una accettata → **correct**
   - uguale togliendo gli accenti ("citta" per "città") → **almost**
   - uguale togliendo spazi e trattini ("icecream", "ice-cream" per "ice cream") → **almost**
   - con un **errore di battitura** (`isForgivenTypo`, la lunghezza che conta è quella della risposta giusta) → **almost**:
     - **12 caratteri o più** (parole lunghe, espressioni): fino a **2** errori ("frae la spsea");
     - **6–11**: **un** errore qualsiasi: lettera sbagliata, mancante, in più, o due lettere scambiate ("bateria", "batterai");
     - **4–5**: solo un **errore di dito** (`isKeySlip`): un tasto **vicino** a quello giusto ("csne", "canr"), due lettere scambiate ("cnae"), una lettera ripetuta o una doppia mancata ("caane", "gato"), un tasto vicino in più ("canre"). I tasti vicini sono quelli delle tastiere QWERTY, QWERTZ e AZERTY insieme (`areNeighbourKeys`), perché la tastiera dipende dal telefono e non dalla lingua della risposta;
     - **3 lettere o meno**: nessuna tolleranza.
   - altrimenti → **wrong**

   Un errore non è mai perdonato (tranne il caso dei 2 errori nelle espressioni lunghe) se scrive **un'altra parola vera** della lingua della risposta: "nano" per "mano", "tavolo" per "tavola". Le parole vere sono le ~15.000 più usate per lingua del modello delle categorie (`isKnownWord` in `domain/topicClassifier.ts`), passate a `evaluateAnswer` dal quiz e dalle sfide. "casa"/"cosa" resta sbagliato anche perché *o* è lontana da *a*.
5. "Almost" **conta come giusta** per le statistiche, ma il quiz mostra *"Quasi! Attenzione a come si scrive: …"*.

## 6. Serie di giorni 🔥

File: `src/domain/activity.ts`, `src/store/activityStore.ts`, `src/app/streak.tsx`, `src/hooks/useStreakSync.ts`, `src/services/streaks.ts`.
Un giorno conta se hai **completato almeno un quiz** (risposto a tutte le domande: `markAnswered` in `hooks/useTrainingRound.ts`; il ripasso degli errori è facoltativo) o un round di sfida. Uscire prima o premere *Termina* a metà non basta: le parole restano aggiornate, il giorno no, e la schermata finale lo dice. La serie è il numero di giorni di allenamento di fila fino a oggi; **non si azzera finché oggi non è finito** (se ti sei allenato ieri e oggi non ancora, la serie resta).

**Salvaserie 🛡️** (`streakStatus`): ogni **7 giorni di fila** se ne guadagna uno, se ne tengono al massimo **2** (con 2 in tasca non se ne guadagnano altri). Se salti un giorno ne viene usato uno da solo e la serie continua: il giorno saltato non aggiunge 1, ma non la interrompe. Se i giorni saltati sono più dei salvaserie, la serie riparte da 0 e i salvaserie restano. Non si salva niente in più: serie, salvaserie, giorni salvati e i totali (**guadagnati** e **usati** da sempre) si ricalcolano ogni volta dai giorni di allenamento, quindi valgono anche per le serie passate (il record conta anche i giorni salvati).

**Dove si vede.** In Home, accanto alla fiamma, uno 🛡️ per ogni salvaserie; toccando la serie (o il record in Utente) sale dal basso **La tua serie** (`app/streak.tsx`, *form sheet*): gli ultimi 7 giorni (✓ allenamento, 🛡️ giorno salvato, cerchio tratteggiato = oggi ancora da fare), i salvaserie con la barra verso il prossimo, quanti ne hai guadagnati e usati finora, il record.

**Sul server** (tabella `streaks`, una riga per utente): serie attuale, record, salvaserie disponibili, guadagnati, usati, ultimo giorno di allenamento e il giorno del calcolo (`as_of`). Il telefono li calcola (`streakSnapshot`) e li manda con `save_streak` (`useStreakSync`, montato in `app/_layout.tsx` solo con un account): all'apertura dell'app, quando torna in primo piano (il giorno può essere cambiato) e 2 secondi dopo un nuovo giorno di allenamento; numeri uguali all'ultimo invio non vengono rimandati. Offline non succede nulla: ci riprova alla prossima occasione. Il record sul server non scende mai: su un telefono nuovo (o dopo aver reinstallato l'app) torna in `activityStore`. Gli amici la vedono nel tuo profilo (sezione 9), a meno che tu non nasconda le statistiche in Impostazioni → Privacy; servirà anche per le sfide.

## 7. Dizionario: lista, dettaglio, esempi

- **Lista** (`words/index.tsx`, regole in `domain/wordBrowse.ts`): `FlatList` virtualizzata (fluida con centinaia di parole; le righe hanno come chiave la **posizione** e non la parola: cambiando ordine restano al loro posto e cambia solo il contenuto), ricerca su parola/traduzioni/tag e due sezioni: **Tutte** ed **Errori** (sbagliate almeno una volta e **non ancora imparate**: imparandola una parola esce, sbagliandola di nuovo rientra), con il contatore *N errori* e *Allenati su queste* (un quiz con le prime 20 della lista). **Ordina** (`word-order.tsx`): A–Z, più/meno recenti, meno/più conosciute (divise in gruppi per trattini) e, in Errori, più errori. **Filtra** (`word-filters.tsx`): quanto le conosci, categorie, tipo di parola. Ogni sezione ha il suo ordine e i suoi filtri (`store/browseStore.ts`): l'ordine resta salvato, i filtri durano finché l'app è aperta. ⚠️ *Errori* in Allenamento è più stretto: toglie una parola dopo 2 risposte giuste di fila (`MISTAKE_CLEAR_STREAK`). Tra una sezione e l'altra la lista sfuma ed entra dal lato della sua linguetta (`hooks/useSectionSwap.ts`: quella nuova si disegna mentre non si vede nulla), e il contatore in alto passa da *N parole* a *N errori* (`CountPill`). Le righe formano **un'unica scheda** con linee sottili (ogni riga disegna il suo pezzo di cornice, così la lista resta virtualizzata): a sinistra parola e traduzione, a destra, sempre nello stesso posto, la barra a 5 segmenti della scatola Leitner e 🔊. Una parola imparata ha la stella al posto della barra e il bordo dorato. Il numero di errori si vede solo in *Errori*.
- **Pagina della parola** (`words/[id].tsx`), da leggere: parola con 🔊, tipo e livello, traduzioni con nota e categorie, esempi (se non ce ne sono, *Mostra un esempio* ne cerca uno: `services/exampleHint.ts`), card **Progressi** (giuste/sbagliate, prossimo ripasso: oggi / domani / tra N giorni) ed *Elimina parola*. **Modifica**, in alto a destra, apre il modulo in una finestra dal basso (`edit-word/[id].tsx`, la stessa dei quiz).
- **Sinonimi** (nella pagina della parola, `components/WordSynonyms.tsx`): subito, senza rete, le parole del dizionario con la **stessa traduzione**; con *Cerca sinonimi* (`lookUpSynonyms` in `services/synonyms.ts`) le parole con lo stesso significato nella lingua studiata, da Wiktionary (`{{syn|…}}`, sezioni *Synonyms* e il suo *Thesaurus*; senza quelle segnate volgari, antiquate o rare), e le **altre traduzioni** (le stesse fonti del quiz). Un tocco aggiunge: una parola nuova apre *Aggiungi parola* già scritta, una traduzione si aggiunge alla parola.
- **Nuova parola**: niente duplicati nella stessa coppia. Mentre scrivi, `findSameWord` (`domain/word.ts`) avvisa se la parola **c'è già** (maiuscole, spazi e tipo di apostrofo non contano) o se ce n'è una **molto simile** ("to run" / "run", un accento, una delle forme di "colour / color"), con *Modifica quella*; solo quella identica non si può salvare. Anche `addWord` non crea mai doppioni: aggiunge le traduzioni mancanti.
- **Limiti** (`domain/limits.ts`): parola 120 caratteri, traduzione e nota 200. Sul server una parola occupa al massimo 16.000 byte: quella troppo grande (una pagina incollata negli esempi) viene mandata con meno esempi (`fitWord`), sul telefono resta intera. Senza, il server rifiutava tutto il gruppo e la sincronizzazione si fermava.
- **Cerca significati** (sotto il campo *Parola*, `components/MeaningFinder.tsx`): le traduzioni **divise per senso** dal **nostro dizionario** (`fetchSenses` in `services/dictionary.ts`, `groupsOf` in `domain/dictionary.ts`, sotto): *stroke* → (accarezzare) carezza · (loss of brain function) ictus · (act of hitting) colpo…, anche tra lingue senza inglese (*Schlaganfall* → *ictus*). I sensi sono **ordinati dal più comune** (in quante lingue Wiktionary traduce quel senso: i sensi d'uso quotidiano in decine, quelli rari in poche); dentro un senso le parole singole vengono prima delle espressioni e le più usate prima delle rare. Un senso che non aggiunge traduzioni nuove non si ripete. Mostra i primi 5 sensi con tipo di parola e spiegazione (in inglese, per le altre lingue solo l'etichetta: *(medicine)*), *Mostra altri N significati* per gli altri; l'etichetta di settore porta con sé la categoria. Toccando una traduzione va nel primo campo vuoto, o in una traduzione nuova; quelle già presenti hanno ✓. Se il nostro dizionario non ha la parola si chiede a Wiktionary (`services/wiktionary.ts`, solo con l'inglese da una parte), poi alla lista integrata; se nessuno la conosce, l'utente la scrive.
- **Il nostro dizionario** (server, tabelle `dictionary_senses` e `dictionary_synonyms`, funzioni `dictionary_lookup` e `dictionary_synonyms_of`, branch `server`): ~387.000 sensi con le parole nelle 5 lingue, fatti dall'estratto di Wiktionary di kaikki.org (CC BY-SA 4.0) da `design/word-data/` (vedi il suo README). Le parole che l'utente cerca restano tra il telefono e il nostro server. Copre ~90% delle parole della lista integrata in ogni coppia, con la nostra traduzione nell'80–88%. Niente sensi arcaici, volgari, sessuali o di droghe (app dai 14 anni).
- **Frasi di esempio** (`components/ExampleFinder.tsx`, `findExamples` in `services/examples.ts`): dalle frasi del nostro server (`searchOurSentences` in `services/ourSentences.ts`, funzione `search_examples`): le **nostre** (`bank_examples`, sezione 4) e una **selezione di Tatoeba** (`tatoeba_sentences`, ~147.000 frasi corte in 83.000 coppie, scelte da `design/word-data/sentences.py`: frasi controllate, autori madrelingua prima, niente nomi propri, violenza, sesso, droghe, politica o religione, e per ogni parola comune poche frasi che la mostrano con una sua traduzione). Al massimo 3, prima quelle con la traduzione già scritta, con la traduzione nella lingua madre; ogni frase aggiunta va sotto la traduzione che contiene. Solo se il server non ne ha si chiede al sito di Tatoeba.
- **Autori delle frasi di Tatoeba** (licenza CC BY 2.0 FR: chiede di citare l'autore; alcune sono CC0): il **credito viaggia dentro la frase**, in fondo: `Take the umbrella. [Tatoeba #13362854 glossboss]` (`domain/exampleCredit.ts`). Così resta attaccato alla frase ovunque vada (parola salvata, altri telefoni, backup, sfide) senza campi nuovi. L'app non lo mostra così: sotto le frasi c'è una riga piccola *Da Tatoeba.org: n. 13362854 di glossboss (CC BY 2.0 FR)* (`ExampleCredits` in `components/ExampleSentence.tsx`), con i numeri che aprono la pagina della frase dove serve (dizionario, ricerca delle frasi; non durante una domanda). Le nostre frasi non hanno credito. Le frasi aggiunte prima del 30/12/2026 non hanno l'autore: vengono dal sito, che lo mostra.
- **Parola in grassetto negli esempi** (`domain/highlight.ts`, componente `HighlightedText`): nella frase la parola studiata, nella traduzione i suoi significati. Trova anche altre forme (*noioso → noiose*, *run → running*, *try → tries*) senza prendere parole diverse (*run* non evidenzia *runway*); ignora maiuscole, accenti e l'articolo o il "to" iniziale; una parola di più termini (*give up*) è in grassetto solo dove compare intera.
- Niente più link a WordReference e Reverso: i significati e gli esempi si vedono direttamente nell'app.
- **Memoria delle risposte** (`services/netCache.ts`): le risposte del nostro dizionario, delle nostre frasi e delle rare richieste a Wiktionary e Tatoeba restano salvate sul telefono per **30 giorni** (al massimo le ultime **600**, le più vecchie vengono tolte). Cercare di nuovo la stessa parola è immediato e funziona **senza rete**. Se la rete non va si usa anche una risposta scaduta, meglio di niente. Ogni risposta è una voce di AsyncStorage `net:<chiave>:<lingue>:<parola>`, con l'elenco in `net-index`; non entra nel backup. Per cambiare durata o numero: `MAX_AGE_MS` e `MAX_ENTRIES`.

## 8. Backup

File: `src/domain/backup.ts`, `src/services/backupFiles.ts`.
- **Esporta**: file JSON `{ app, version: 2, exportedAt, words }` condiviso col foglio di condivisione (File, AirDrop, mail…). Include statistiche, livello e date di ripasso.
- **Importa**: accetta il formato dell'app e quello della **vecchia PWA** (`{ english, italian }`, importato come Inglese → Italiano). Una parola già presente non viene duplicata: si aggiungono solo le traduzioni mancanti.

## 8 bis. Vocabolario sul server

File: `src/domain/wordSync.ts`, `src/hooks/useWordSync.ts`, `src/services/words.ts`, `src/store/wordStore.ts`; sul server `sync_words` e `friend_words` (branch `server`, `supabase/README.md`).

- **Il telefono resta il posto delle parole**: tutto funziona offline come prima, il server ne tiene una copia. Ogni account ha la sua (anche gli **ospiti**).
- **Quando**: `useWordSync` (montato in `app/_layout.tsx` solo con un account) sincronizza all'apertura, quando l'app torna in primo piano (dopo almeno 30 secondi fuori, `hooks/foreground.ts`) e 4 secondi dopo un cambiamento. Offline o con un errore non succede nulla: ci riprova alla prossima occasione.
- **Cosa parte**: ogni azione di `wordStore` passa da `changed()`, che segna l'ora della modifica (`updatedAt`) e mette la parola tra quelle da mandare (`dirty`); una parola cancellata lascia una "lapide" (`tombstones`: id e ora) finché il server non la conosce, così sparisce anche dagli altri telefoni. Si mandano solo i cambiamenti (al massimo 500 per chiamata) e si ricevono le parole cambiate sul server dall'ultima volta (`syncedAs.cursor`, chiesto con 2 minuti di margine), 1.000 per pagina.
- **Unire** (`mergeServerWords`): vince sempre la modifica **più recente** (anche una cancellazione). La prima volta con un account (o con un account diverso sullo stesso telefono) si manda tutto e si riceve tutto: le parole dei due lati restano insieme; la stessa parola presente sui due lati (stessa coppia, stessa parola senza maiuscole e accenti) diventa una sola, quella modificata più di recente, e l'altra copia viene cancellata anche sul server. ⚠️ Uscendo, le parole restano sul telefono: se entra un altro account, alla prima sincronizzazione finiscono anche nel suo vocabolario.
- **Limiti del server**: 10.000 parole per account, 16 KB per parola; oltre, la sincronizzazione si ferma (l'app continua a funzionare).
- **Dizionario di un amico** (`src/app/friend-words/[id].tsx`): dal profilo di un amico, *Sfoglia il dizionario* (solo se condivide le statistiche) apre le sue parole (al massimo 3.000, in ordine alfabetico; per ognuna parola, traduzioni con nota, categorie, tipo, livello: mai statistiche o esempi) con una ricerca. **+ Aggiungi** copia una parola nel tuo vocabolario (nella stessa coppia, con le sue traduzioni; categorie e tipo vengono ricalcolati); compare solo se le traduzioni sono nella tua lingua madre. Le parole che hai già sono segnate *Ce l'hai*.

## 8 ter. Progressi sul server

File: `src/domain/progressSync.ts` (regole), `src/services/progress.ts`, `src/hooks/useProgressSync.ts` (quando), `src/store/progressSyncStore.ts`; tabella `user_progress` sul server.

Oltre alle parole seguono l'account: **giorni di allenamento** (quindi serie e salvaserie), giorni dei salvaserie vinti, record, **quiz perfetti**, blocchi completati, **date delle medaglie**, parole segnate **"La so già"**. Si inviano all'apertura, al ritorno in primo piano e 5 secondi dopo una modifica; senza rete tutto continua sul telefono e parte la volta dopo.

Il server tiene una sola copia numerata (`rev`) e rifiuta chi parte da una vecchia: il telefono allora la unisce alla sua e riprova. **Come si uniscono due telefoni** (`mergeProgress`, partendo dall'ultima copia che avevano in comune): i giorni si sommano senza doppioni, i conteggi aggiungono solo ciò che è stato fatto da allora, delle medaglie vale la prima data, una parola tolta da "La so già" non torna.

**Aggiungere un dato**: in `Progress` (tipo, `parseProgress`, `mergeProgress`) e in `readLocal`/`writeLocal` di `useProgressSync.ts`. Sul server non serve niente. Impostazioni, lingue e promemoria restano solo sul telefono.

## 8 quater. Errori

Se una schermata si rompe compare *Qualcosa è andato storto* con *Riprova* e *Torna alla Home* (`components/ErrorScreen.tsx`, esportata come `ErrorBoundary` da `app/_layout.tsx`: copre tutte le schermate). Quell'errore, e quelli fuori dalle schermate (un tocco, un timer), vanno al team (`services/errorReports.ts` → `report_app_error`): messaggio, schermata (senza id), versione, aggiornamento, sistema. **Niente utente e niente parole.** Prima si salvano sul telefono, così non si perdono senza rete o se l'app si chiude. Lo stesso errore conta una volta per apertura; ogni notte arriva una mail con quelli nuovi (README del server, `cleanup`). In sviluppo non si manda niente: li mostra Metro.

Limiti: solo errori JavaScript. I crash della parte nativa richiedono un servizio come Sentry, da valutare con la build propria.

## 9. Utente: profilo, medaglie, amici

File: `src/app/(tabs)/profile/index.tsx` (profilo), `src/app/(tabs)/profile/edit.tsx` (modifica), `src/app/friends.tsx` (amici), `src/store/profileStore.ts`, `src/domain/achievements.ts`.

**Account** (`hooks/useAccountSession.ts`, `services/account.ts`, `services/supabase.ts`, `store/accountStore.ts`, `app/welcome/`). Per usare l'app serve un account; ce ne sono due tipi, entrambi utenti di Supabase con un **id nascosto** (UUID) che è la chiave di tutto:
- **Ospite** (*Continua come ospite*): un utente anonimo di Supabase, creato scegliendo solo nick e avatar. Se cancelli l'app o cambi telefono l'account si perde: lo dicono la schermata iniziale e la pagina Utente. Un account ospite che non apre l'app per **un mese** viene eliminato dal server con tutti i suoi dati (pulizia notturna, README del server).
- **Registrato con la mail**: si scrive la mail, arriva un **codice di 6 cifre**, lo si scrive nell'app. Lo stesso modulo serve per registrarsi e per rientrare su un altro telefono. Un ospite può **registrarsi in qualsiasi momento** (Utente → *Registrati con la mail*, `profile/register.tsx`): resta **lo stesso account** (stesso id, nick, codice amico e amici).
- **Google e Apple** arriveranno con la *development build* (Expo Go non basta; Apple richiede l'account sviluppatore, e l'App Store chiede Apple se c'è Google).

**Il flusso.** `app/_layout.tsx` usa `Stack.Protected`: senza account esistono solo le schermate `welcome/` (scelta → ospite / mail → nick e avatar), con l'account solo l'app. `useAccountSession` legge la sessione salvata (supabase-js in AsyncStorage) all'avvio: se il profilo copiato sul telefono è dello stesso account l'app si apre **subito, anche offline**, e il profilo si aggiorna dal server in background; un account nuovo senza profilo va a scegliere il nick (`welcome/profile.tsx`). *Esci* chiude la sessione (da ospite l'account si perde, l'app avvisa); *Elimina account* cancella sul server account, profilo, foto, amicizie, serie e riepilogo degli studi (richiesto dall'App Store). Uscendo, **le parole si tolgono dal telefono** dopo aver controllato che siano tutte sul server; eliminando l'account si sceglie se tenerle (dettagli nella sezione 14, *Uscire dall'account*). Eliminando l'account si cancella tutto quello che è sul server: profilo, foto, parole, amici, serie, sfide e gli screenshot dei feedback; i feedback restano, anonimi (`deleteAccount` in `services/account.ts`).

**Profilo.** Il server tiene la parte pubblica (nick, codice amico, immagine); il telefono ne tiene una copia (`profileStore`, per vederla offline) più il nome, che resta solo sul telefono. La chiave di tutto è l'**id nascosto**, non il nick: amicizie e serie puntano all'id, quindi cambiando nick gli amici vedono subito quello nuovo e il codice amico non cambia.

**Foto profilo.** Si sceglie dalla galleria (ritaglio quadrato) già alla creazione del profilo (`components/ProfilePictureChooser.tsx`) o dopo in *Modifica profilo*. Viene **rimpicciolita a 512×512 JPEG** (~60 KB, `expo-image-manipulator`) e caricata nello **storage di Supabase**, bucket `avatars`, nella cartella dell'utente: `<id nascosto>/<nome casuale>.jpg` (`uploadProfilePhoto` in `services/account.ts`). Il profilo salva il percorso (`photo_path`); gli amici la vedono nella lista amici. Il nome è casuale a ogni foto, così nessuna cache mostra quella vecchia; la foto precedente viene cancellata dal server. Sul telefono resta anche la copia locale (si vede offline); su un telefono nuovo si scarica dal server. Tornando a un avatar disegnato la foto viene tolta dal profilo e cancellata; con *Elimina account* vengono cancellate anche le foto.

| Campo | Cos'è | Regole (`domain/profile.ts`) |
|---|---|---|
| **Nome** | come ti chiami, è il titolo della pagina Utente e il saluto in Home | testo libero, max 30 caratteri |
| **Nick** | il tuo nome pubblico e **unico** (`@stefano`) | 3–20 caratteri: lettere senza accenti, numeri, `_` e `.`, deve iniziare con una lettera. Si salva in minuscolo e senza `@` (`@Stefano` = `stefano`). L'**unicità la garantisce il database**; mentre scrivi, `NicknameField` controlla prima la forma e poi (mezzo secondo dopo l'ultimo tasto) se è libero e permesso (`nickname_status`: libero, preso, vietato) |
| **Email** | la mail dell'account (solo per i registrati) | si vede in Utente → Account; si imposta registrandosi |
| **Codice amico** | es. `K7M2-X9PQ`: con questo gli amici ti aggiungono anche se cambi nick | lo **assegna il server**, unico, **mai modificabile**. 8 caratteri senza quelli che si confondono (niente 0/O, 1/I/L). Il codice che il telefono aveva già creato prima degli account viene tenuto se è libero |

La **versione 3** di `profileStore` trasforma il vecchio "nome utente" in *nome*, aggiunge il nick vuoto e crea il codice amico per chi aveva già l'app; la **versione 4** aggiunge id dell'account, ospite/mail e richieste di amicizia; la **versione 5** il percorso della foto sul server. Chi aveva già l'app trova nick, avatar e codice già compilati nella schermata *Continua come ospite*.

**Amici** (`src/app/friends.tsx`): si apre dal basso (*form sheet*, come la serie e le medaglie) toccando il contatore *amici* o la sezione **Amici** in Utente. In alto **Aggiungi un amico** e **il tuo codice amico** (con *Condividi*), sotto le **richieste ricevute** (*Accetta* / *Rifiuta*), **i tuoi amici** (toccandone uno si apre il suo profilo, vedi sotto) e le **richieste mandate** (*Annulla*). Per aggiungere c'è un solo campo, *Nick o codice amico*. Scrivendo almeno 3 caratteri di un **nick** (`@` e maiuscole non contano) l'app cerca sul server, mezzo secondo dopo l'ultimo tasto, e mostra fino a 10 persone il cui nick inizia così, con foto o avatar e un pulsante: *Aggiungi*, *Accetta* (se ti aveva già chiesto lui), oppure la scritta *Richiesta mandata* / *Amici ✓*. Se il testo è un **codice amico** completo (`abcd efgh` va bene, diventa `ABCD-EFGH`) compare *Manda richiesta a ABCD-EFGH*. In entrambi i casi gli arriva una **richiesta da accettare**. Se lui ti aveva già mandato una richiesta, diventate amici subito. La finestra si aggiorna ogni volta che la apri. In Utente la sezione Amici mostra quanti amici hai e le richieste da accettare. La ricerca per nick mostra solo nick e immagine (mai id o codice amico); un codice si può solo cercare esatto.

**Profilo di un amico** (`src/app/friend/[id].tsx`, `domain/friendProfile.ts`, `services/profileStats.ts`): toccando un amico nella finestra Amici se ne apre un'altra dal basso, sopra la prima. In alto foto o avatar, nick e **ultimo allenamento** (*oggi*, *ieri*, *N giorni fa*, *mai*); poi **serie attuale** e **record**, le **lingue che studia** (bandiera, parole e parole imparate per lingua, più la madrelingua), le sue **7 medaglie** con il livello raggiunto (le stesse di Utente, senza aprire il dettaglio), le **categorie preferite** (le 5 con più parole) e le **ultime parole imparate** (al massimo 20). Poi la sezione **Sfide tra voi**: partite giocate, vinte e perse, e le **ultime 5 partite** (vinta/persa/pari, round vinti, data; *tempo scaduto* se uno non ha giocato in tempo), e il pulsante **Sfida**, che apre una nuova sfida già con lui scelto. La sezione si vede sempre, anche se l'amico nasconde le statistiche: sono partite anche tue. In fondo *Rimuovi dagli amici* (con conferma) e *Chiudi*. Tutto arriva in una sola chiamata, `friend_profile`, che risponde solo se siete amici.

- **Cosa parte dal telefono.** Mai tutto il vocabolario: solo un **riepilogo** calcolato sul telefono (`buildProfileStats`): per ogni lingua quante parole e quante imparate, il valore di ogni medaglia (i livelli li calcola l'app di chi guarda, con gli stessi traguardi), le 5 categorie con più parole, le ultime 20 parole imparate (solo la parola e la lingua, tagliata a 40 caratteri) e la madrelingua. Lo manda `useProfileStatsSync` (montato in `app/_layout.tsx` solo con un account): all'apertura, quando l'app torna in primo piano (dopo almeno 30 secondi fuori, `hooks/foreground.ts`) e 5 secondi dopo un cambiamento di parole, medaglie o madrelingua; un riepilogo uguale all'ultimo inviato non viene rimandato, offline ci riprova alla prossima occasione. Il server rifiuta riepiloghi troppo grandi.
- **Serie di un amico.** Il server ha i numeri dell'ultima volta che il suo telefono era acceso: l'app li porta a oggi (`friendStreakToday`): ogni giorno saltato da allora usa un salvaserie e, finiti quelli, la serie è a 0. Oggi non conta mai come saltato.
- **Privacy.** In Impostazioni → *Privacy* c'è *Mostra le mie statistiche agli amici* (**spento di serie**, `settingsStore.shareStats`: privacy by default, art. 25 GDPR; la versione 2 di `settingsStore` lo spegne anche a chi l'aveva acceso di serie e gli rifà la domanda). Spento, il riepilogo sul server viene **svuotato** subito e gli amici vedono solo nick e immagine, con la scritta "🔒 @nick tiene private le sue statistiche"; anche la serie e il **dizionario** (sezione 8 bis) diventano invisibili agli amici. Acceso, gli amici possono anche sfogliare il dizionario e copiarne le parole. **Vale nei due sensi**: chi nasconde le proprie non vede statistiche, serie e dizionario degli amici (nick, immagine e sfide tra i due sì); al loro posto c'è il riquadro con *Mostra i miei*, che accende la condivisione. Lo controlla il server (`shares_stats`, migrazione `20261223130000_stats_both_ways.sql`): `friend_profile` risponde `friend_shares` e `viewer_shares`, `friend_words` l'errore `viewer_hidden`. **Domanda con il primo amico**: quando nella scheda Amici compare il primo amico (che tu abbia accettato o che abbia accettato te), in cima c'è una volta sola il riquadro "Vuoi che i tuoi amici vedano i tuoi progressi … e il tuo dizionario, da cui possono copiare parole?", con *Sì, mostrali* (accende la condivisione) e *Non ora* (`settingsStore.privacyNoteSeen`). Se l'avevi già accesa da Impostazioni, il riquadro dice solo cosa vedono gli amici, con *Ho capito*. Il tour non ha un passo sulla privacy: la nomina solo nel passo Impostazioni. Chi non è amico (anche con una richiesta in attesa) non vede mai nulla di tutto questo.
- Un amico che non ha ancora aggiornato l'app non ha un riepilogo: si vede "non ha ancora condiviso statistiche".

**Immagine.** Si sceglie fra 12 avatar illustrati (6 donne e 6 uomini con carnagioni, capelli, età e accessori diversi: occhiali, barba, velo, turbante) oppure una foto dalla galleria. Gli avatar sono disegnati in codice: il generatore e i sorgenti SVG sono in `design/avatars/` (fuori dall'app), i PNG usati dall'app in `assets/avatars/`, l'elenco in `content/avatars.ts`. Un profilo nuovo parte con un avatar a caso; la versione 2 di `profileStore` sostituisce i vecchi avatar-animale con un avatar a caso. La foto è ritagliata quadrata e viene **copiata nei documenti dell'app** (`services/profilePhoto.ts`): la copia del selettore sta in una cache che il sistema può svuotare. Quando la foto viene sostituita o rimossa, il file vecchio viene cancellato. Le modifiche valgono solo premendo **Salva**.

**Medaglie.** 9 obiettivi, ognuno con **4 livelli**: 🥉 bronzo, 🥈 argento, 🥇 oro, 💎 diamante. Sono calcolati ogni volta dai dati che l'app ha già, quindi non possono "sfasarsi":

| Medaglia | Misura | Bronzo | Argento | Oro | Diamante |
|---|---|---|---|---|---|
| 📚 Vocabolario | parole nel dizionario (tutte le lingue) | 20 | 100 | 500 | 1000 |
| 🏆 Imparate | parole con 5 risposte giuste di fila (la metà del Vocabolario) | 10 | 50 | 250 | 500 |
| 🔥 Costanza | **record** di giorni di fila (se la serie si interrompe il livello resta) | 3 | 7 | 30 | 100 |
| 🎯 Precisione | risposte giuste in totale | 50 | 250 | 1000 | 5000 |
| 🎉 Quiz perfetti | quiz completati di almeno 5 domande senza errori | 1 | 5 | 20 | 50 |
| 🌍 Poliglotta | lingue studiate con almeno una parola | 2 | 3 | 4 | 5 |
| ⚔️ Sfidante | sfide vinte (dal server, `challengeStore`) | 1 | 5 | 25 | 100 |
| 👥 Compagnia | amici aggiunti (dal server, `profileStore`) | 5 | 20 | 50 | 100 |
| 🧭 Esploratore | categorie con almeno 50 parole imparate | 2 | 5 | 8 | 12 |

Ogni medaglia mostra: il cerchio del colore del livello raggiunto (grigio e sbiadito se nessuno), quattro pallini per i livelli, il nome del livello e una barra verso il **prossimo** livello, nel suo colore: è riempita per `valore / obiettivo` (es. `120/500` verso l'oro = 24%), la stessa proporzione dei numeri scritti sotto. Toccandola sale dal basso una **finestra della medaglia** (`src/app/medal/[id].tsx`, presentata come *form sheet* nativo): i tuoi progressi (es. `120 / 500`, anche oltre il diamante: `1240 / 1000`), e per ognuno dei quattro livelli l'obiettivo, la **data in cui l'hai raggiunto** oppure quanti ne mancano (`Ne mancano 380 · 120/500`), con una barra sul prossimo livello.

**Serie del giorno** (`components/StreakCelebration.tsx`): al primo quiz completato della giornata la serie sale (`markToday` in `activityStore`) e, sulla schermata finale, si apre una finestra: l'icona della serie (`components/StreakFlame.tsx`) parte spenta, si riempie dal basso e fa scintille, con il suono `fire.wav` e la vibrazione `fire` (la fiamma è piena a 0,95 s in tutti e tre: `FLAME_*` nel componente, `LIT_S` in `design/sounds/fire.py`, `fire` in `haptics.ts`), il numero passa da ieri a oggi e il giorno si riempie nella settimana; coriandoli ogni 7 giorni. Viene prima delle medaglie. Per provarla: Impostazioni → Debug → *Prova gli eventi*. Quando può aprirsi una finestra lo decide `hooks/useCelebrationTurn.ts`.

**Traguardi della serie** (`domain/streakParty.ts`, `components/StreakParty.tsx`): a 7, 14, 30 (e ogni 30), 100 e 365 giorni (e ogni 365) la stessa fiamma continua con delle **vampate**, una in più a ogni traguardo: ognuna la fa crescere, manda un'onda e scintille e aggiunge qualcosa.

| Traguardo | Vampate | In più rispetto a prima |
|---|---|---|
| 7 giorni | 1 | cuore di fuoco, due fiammelle ai lati, titolo, coriandoli |
| 14 giorni | 2 | altre due fiammelle, raggi che girano |
| 30, 60, 90… | 3 | due fiamme dietro, fuoco lungo il fondo dello schermo |
| 100 | 4 | fuochi d'artificio |
| 365, 730… | 5 | tutto in oro, lampo dorato, più fuochi, tre piogge di coriandoli |

Ogni traguardo ha il suo suono (`streak-*.wav`, da `design/sounds/streak.py`: il fuoco di sempre più una nota per vampata) e la sua vibrazione; i tempi di immagine, suono e vibrazione sono in `flareMs`. Le altre settimane intere (21, 28…) hanno la finestra normale con i coriandoli. Sui telefoni modesti (`lightGraphics.ts`) ci sono meno pezzi. Per provarli: Impostazioni → Debug → *Traguardi della serie*.

**Medaglia vinta** (`components/MedalCelebration.tsx`, `store/celebrationStore.ts`): si apre una finestra con la medaglia, coriandoli, suono e vibrazione. **Aspetta che tu abbia finito**: durante un quiz (`useBusy`), un round di sfida, il tour o con una pagina aperta sopra le tab le medaglie restano in coda. Di una medaglia si mostra solo il livello più alto. Non si festeggiano quelle arrivate da un altro telefono o da un'importazione: si riconoscono perché il valore salta di più di 3 in un colpo (`MAX_STEP`, `reachedNow` in `domain/achievements.ts`); per *Esploratore*, che ha numeri piccoli, si guarda anche il salto delle parole imparate.

**Date dei livelli.** Le medaglie sono calcolate, ma le date vanno salvate: `achievementStore` tiene la data di ogni livello (`"words:silver"` → data). Le registra `AchievementTracker` (`hooks/useAchievements.ts`), un componente invisibile nel layout principale che, ogni volta che cambiano parole o attività, data i livelli appena raggiunti, ovunque tu sia nell'app. Per i livelli raggiunti prima che le date esistessero si usa la stima migliore: per *Vocabolario* il giorno in cui hai aggiunto l'N-esima parola, per *Costanza* il giorno in cui hai completato la prima serie abbastanza lunga; per gli altri la data del primo avvio con questa versione. Il riquadro *medaglie* in alto conta i **livelli** conquistati: ogni livello vale uno, quindi una medaglia d'oro conta 3 (bronzo + argento + oro), su un totale di 9 × 4 = 36 (es. `8/36`). Toccandolo sale dal basso la finestra **Le tue medaglie** (`src/app/medals.tsx`): il totale e, dal diamante al bronzo, quante medaglie hanno quel livello (`2 su 9`) con le loro icone (`tierCounts` in `domain/achievements.ts`). Nella griglia ogni medaglia ha sempre la riga del livello (vuota se non ancora raggiunto), così sono tutte alte uguali e allineate. Il record di giorni e i quiz perfetti sono salvati in `activityStore`; la sua versione 2 ricostruisce il record dai giorni già salvati, quindi chi aveva già l'app non perde nulla.

**Sicurezza tra utenti** (richiesta dagli store per le app in cui gli utenti vedono nick, foto e dizionari degli altri; `services/safety.ts`, server `migrations/20261220150000_safety.sql`):
- **Nick vietati.** Il server rifiuta i nick con parole offensive (italiano, inglese, spagnolo, francese, tedesco; anche scritte con numeri al posto delle lettere, es. `c4zz0`). `NicknameField` lo dice mentre si scrive (*✗ Questo nick non è permesso*, da `nickname_status`), e se si prova comunque il server risponde `nickname_not_allowed` (`accountProblem` → `nicknameNotAllowed`). L'elenco delle parole è sul server (tabella `blocked_words`): si aggiorna senza pubblicare l'app.
- **Nome.** Lo stesso filtro vale per il nome (`domain/nameFilter.ts`, elenco in `content/blockedWords.ts`), ma sul telefono, perché il nome non ne esce: lo vede solo l'utente. Cognomi e nomi veri come *Verga* o *Negri* passano. Se si aggiunge una parola a `blocked_words` sul server va aggiunta anche lì.
- **Segnala** (`app/report/[id].tsx`, finestra dal basso): dal profilo di un amico (*Segnala*, in fondo), dal suo dizionario (*Segnala* accanto al titolo, motivo già scelto: *Parole offensive nel dizionario*) e da una richiesta di amicizia (*Rifiuta* → *Segnala*). Si sceglie il motivo (nick, foto, dizionario, comportamento, altro), si possono aggiungere dettagli e con un interruttore bloccare anche l'utente. La segnalazione resta sul server (tabella `reports`) e arriva per mail al team (`feedback-mail`); chi è segnalato non lo sa. Al massimo 20 al giorno.
- **Blocca** (`hooks/useBlockUser.ts`, chiede conferma): dal profilo di un amico e da una richiesta di amicizia (*Rifiuta* → *Rifiuta e blocca*). Chi è bloccato non è più amico, la sfida in corso tra i due vale come abbandonata da chi blocca (persa, se era stata accettata) e non ci si trova più né ci si può mandare richieste; non viene avvisato. **Impostazioni → Privacy → Utenti bloccati** (`settings/blocked.tsx`) li elenca con *Sblocca*.
- **Limiti contro l'abuso** (sul server, `migrations/*_limits_moderation.sql`): 30 richieste di amicizia al giorno, 300 ricerche per nick all'ora (una per lettera scritta: circa 60 nick), 5 cambi di nick e 10 foto al giorno. Oltre il limite il server risponde `rate_limited` (`accountProblem` → *Hai fatto questa operazione troppe volte: riprova più tardi*).
- **Foto tolta e sospensione.** Dopo una segnalazione il team toglie la foto dal server (`admin_remove_photo`, vedi il README del server). Al login successivo l'app mostra una volta *La tua foto è stata tolta* (`components/ModerationNotice.tsx`, dalla funzione `my_notice`, poi `dismiss_notice`); il profilo torna a un avatar disegnato da solo. Alla seconda foto tolta l'account è sospeso: l'accesso viene rifiutato e l'app dice *Questo account è sospeso…* (`accountProblem` → `suspended`, dal messaggio "User is banned" di Supabase).
- **Almeno 14 anni.** Per creare l'account (ospite o con la mail) bisogna attivare *Ho almeno 14 anni* (`components/AgeConfirm.tsx`), sotto c'è scritto che sotto i 14 anni serve il permesso di un genitore (in Italia è l'età per acconsentire da soli al trattamento dei dati). Sotto ancora, quando le pagine sono pubblicate, "Creando l'account accetti i Termini d'uso. Come usiamo i tuoi dati: Informativa privacy" con i link (`components/LegalLinks.tsx`).

## 9 bis. Sfide ⚔️

**Regole.** Si sfida un amico, a turni (non serve essere connessi insieme). La partita è **al meglio di N round**, con N scelto da chi sfida tra **1, 3, 5 o 7** (di serie 5; le sfide create prima della scelta sono da 5): vince chi ne vince più della metà (2 su 3, 3 su 5, 4 su 7; se dopo l'ultimo round nessuno ci arriva, per esempio per pareggi, vince chi ne ha di più, altrimenti è pari). Il numero è in `settings.rounds` (`CHALLENGE_ROUND_CHOICES`, `roundsToWin` in `domain/challenge.ts`; sul server `challenge_rounds_of`). Un round lo vince chi dà **più risposte giuste**; a parità, chi ci ha messo **meno tempo** (misurato dal server, dall'inizio alla fine del round). Ognuno ha **48 ore** per il suo turno: se scadono, perde chi doveva giocare (se lo sfidato non ha mai risposto, la sfida scade senza vincitori). Al massimo 30 sfide aperte e una sola alla volta con lo stesso amico. **Nessuna parola si ripete tra i round della stessa sfida**: chi crea un round conosce le domande di quelli prima (li ha giocati tutti) e le esclude (`usedWordsOf`, parametro `used` di `buildBankRound` e `buildDictionaryRound`). Se le parole nuove non bastano: con la lista integrata si allarga al livello e poi a tutta la lista (le ripetizioni solo se finisce anche quella); dal dizionario si completa con parole della lista integrata non ancora uscite.

**Gettoni.** Lanciare una **nuova sfida costa 1 gettone** e **accettarla costa 1 gettone** allo sfidato: lo paga la prima volta che apre il round 1 (*Gioca il round 1*, sotto c'è scritto "Accettare costa 1 gettone"); senza gettoni il tasto è spento e la sfida aspetta (se scadono le 48 ore lo sfidante riprende il suo); rifiutare è gratis e il gettone dello sfidato non viene mai restituito. Una volta accettata, lasciare la sfida è una resa per chiunque. Giocare i round successivi è sempre gratis (così una partita già iniziata non si blocca mai). Se ne hanno al massimo **5**, ne torna **uno ogni 4 ore** e **ogni vittoria accorcia di 2 ore** l'attesa del prossimo. Una sfida annullata, rifiutata o scaduta senza risposta restituisce il gettone. Li conta il server (`challenge_rewards.tokens`, calcolati quando vengono letti: nessun job programmato) e li rifiuta con `no_tokens`; l'app li mostra nella scheda Sfide (biglietti colorati o grigi e "il prossimo tra 2 h 15 min") e in Nuova sfida ("Costa 1 gettone"), e disattiva *Nuova sfida* quando sono finiti.

**Impostazioni** (le sceglie chi sfida, `app/challenge/new.tsx`): l'amico, le **parole** (*Lista integrata*: lingua, livello, categorie — **Tutte** oppure **Filtra**, che apre le categorie da scegliere — e, se vuoi, una **categoria a caso ogni round**; oppure *Dizionari alternati*: un round con le parole del tuo vocabolario, uno con quelle del suo, sulla coppia di lingue attiva, con un avviso se l'amico non studia la stessa coppia), il **tipo di quiz** (*Scelta multipla* o *Scritto*), il **numero di round** (1, 3, 5 o 7, di serie 5) e le **parole per round** (8, da 3 a 20).

**Come si gioca.** Chi sfida gioca subito il round 1; poi tocca all'amico, che gioca lo stesso round e crea il successivo, e così via (`app/challenge/[id].tsx`: punteggio, round con i risultati di entrambi, *Gioca il round N*, *Annulla*/*Rifiuta*/*Arrenditi*, *Rivincita*). Le domande le prepara il telefono di chi crea il round (`domain/challenge.ts`) e le salva sul server: con la lista integrata solo gli **id** delle parole, così ognuno vede le traduzioni nella **sua madrelingua** (se è proprio la lingua delle parole, risponde in italiano per l'inglese e in inglese per le altre: `answerLanguageFor`, stessa regola in `finish-round`; la pagina della sfida lo dice, con un tasto per cambiare lingua, e chi crea la sfida è avvisato se l'amico è in questo caso e condivide le statistiche); con i dizionari la parola e le sue traduzioni. Il risultato dell'altro si vede solo dopo aver giocato lo stesso round. Con la categoria a caso, prima del round una **ruota** (`components/TopicWheel.tsx`) con le categorie della sfida gira e si ferma su quella del round (già decisa da chi ha creato il round: la ruota la mostra soltanto, ed è la stessa per tutti e due); il tempo parte solo quando premi **Inizia il round** (con *Riduci movimento* la ruota si ferma subito). La categoria estratta resta al suo posto, dritta, e si ingrandisce a intermittenza. Il **suono** della ruota (un tic ogni volta che una linea passa sotto la freccia e un rintocco quando si ferma) è un file per ogni numero di categorie (`assets/sounds/wheel-2.wav` … `wheel-12.wav`, generati da `design/sounds/wheel.py`): la ruota gira sempre dello stesso angolo, nello stesso tempo e con la stessa curva, quindi ogni tic cade esattamente quando la linea passa. La ruota aspetta che il suono sia caricato e poi partono insieme (se non si carica entro 0,8 s gira in silenzio). Se cambi durata, angolo o curva in `TopicWheel.tsx`, cambiali anche in `wheel.py` e rigenera i file. Il round si gioca in `app/challenge/play.tsx` (cronometro, niente "indietro"); alla fine si vede chi ha vinto il round e la lista delle parole, con **+ Aggiungi** per mettere nel proprio dizionario quelle sbagliate ("ruba la parola").

**Esempio.** Sotto la parola c'è *Mostra un esempio*: una frase con la parola, nella lingua studiata (senza traduzione, che sarebbe la risposta), con la parola evidenziata (`components/ExampleHint.tsx`, lo stesso degli esercizi). Accanto, in piccolo, il prezzo: **3 secondi** in più sul tempo del round (`EXAMPLE_PENALTY_SECONDS`; il cronometro sullo schermo li aggiunge subito, il server li somma al tempo che misura: ogni risposta mandata con `example: true` vale `challenge_example_ms()`) e una risposta giusta **non fa avanzare la parola nel tuo dizionario** (una sbagliata la fa scendere come sempre). Le frasi le sceglie il telefono di chi crea il round e le salva con le domande (`example`, max 200 caratteri), così i due giocatori vedono la stessa: per le parole del dizionario il primo esempio salvato nella parola, per quelle della lista integrata la nostra frase (sezione *Mostra un esempio*), solo per le altre una frase di Tatoeba (`services/challengeExamples.ts`: tutto chiesto insieme, al massimo **3 secondi** di attesa con *Preparo la sfida…* sopra la pagina; senza rete il round parte lo stesso e quelle domande non hanno il tasto). Le sfide create prima di questa versione non hanno esempi.

**Cosa ci guadagni.**
- Una sfida giocata conta come **giorno di allenamento** (serie 🔥).
- Le parole che sono anche nel tuo dizionario **avanzano o scendono** come negli esercizi: scritto +1/0, scelta multipla +½/−1.
- Medaglia **⚔️ Sfidante** (sfide vinte).
- **Salvaserie vinti**: ogni vittoria aggiunge 1 al contatore; a **5** diventa un salvaserie 🛡️, al massimo **uno ogni 4 giorni** e solo se hai spazio (massimo 2): altrimenti il contatore resta a 5 e il salvaserie arriva appena c'è posto. Lo prende `useChallengeSync` (`claim_challenge_save` sul server) e lo salva come giorno in `activityStore.bonusSaveDays`; `streakStatus` lo aggiunge ai salvaserie guadagnati da quel giorno.

**Se qualcosa va storto.** Le risposte di un round restano sullo schermo finché il server non le ha: senza connessione compare *Invia di nuovo le risposte* e, se erano arrivate ma si era persa la conferma, si vede direttamente il risultato. Gli errori del server diventano un messaggio in `services/challengeProblem.ts` (turno cambiato, sfida che non esiste più, app da aggiornare).

**Sincronizzazione.** `useChallengeSync` (montato in `app/_layout.tsx` solo con un account) legge le sfide e le ricompense all'apertura e quando l'app torna in primo piano (dopo almeno 30 secondi fuori, `hooks/foreground.ts`); la scheda Sfide le rilegge ogni volta che la apri, la pagina di una sfida ogni volta che torna visibile, e tutte e due **trascinando verso il basso** (`hooks/usePullToRefresh.tsx`). **In tempo reale** (`hooks/useChallengeRealtime.ts`): con l'app in primo piano resta aperto il canale privato Realtime dell'utente (`user:<id>`, Supabase). Quando una sua sfida cambia (l'amico gioca o crea un round, accetta, rifiuta, abbandona, scade il tempo) il server ci manda un messaggio con il solo id della sfida (trigger `challenges_notify`); l'app rilegge con le funzioni di sempre: il pallino della scheda Sfide, la lista (se aperta), la pagina di quella sfida (se aperta) e, nella schermata di fine round mentre aspetti l'altro, il suo risultato appena finisce (con suono e coriandoli). Messaggi ravvicinati diventano una sola lettura (400 ms). In sottofondo il canale si chiude; al rientro si rilegge tutto comunque. Il canale di un altro utente non si può ascoltare (regola su `realtime.messages`). Con l'app chiusa non arriva niente: per quello serviranno le notifiche push. Senza rete la scheda lo dice e mostra l'ultimo bilancio salvato.

**Dove mettere le mani.** Regole e numeri (`CHALLENGE_COUNT_*`, `ROUNDS_TO_WIN`, `WINS_PER_SAVE`, `DAYS_BETWEEN_WON_SAVES`, `MAX_TOKENS`, `TOKEN_HOURS`, `WIN_TOKEN_HOURS`) in `domain/challenge.ts` (le regole del server sono in `supabase/migrations/20261127200000_challenges.sql` e `20261201120000_challenge_tokens.sql`: se cambi un numero, cambialo anche lì); chiamate al server in `services/challenges.ts`; testi in `challenges` di `en.ts`/`it.ts`. Nelle schermate delle sfide niente emoji: i simboli (SF Symbols su iOS, Material Symbols su Android e web, come quelli dei salvaserie) sono in `CHALLENGE_SYMBOLS` di `components/ChallengeParts.tsx`; `Button` e `ListRow` accettano un simbolo come icona.

## 9 ter. Primo avvio e tour guidato

**Le domande** (`app/onboarding/`, stack mostrato solo finché `onboardingStore.setupDone` è falso, prima dell'account): Goricheco saluta (`index.tsx`, con *Ho già un account* per saltare tutto), poi *Che lingua vuoi imparare?* (`learn.tsx`), *Qual è la tua lingua?* (`native.tsx`, preimpostata con quella del telefono), *Come te la cavi?* (`level.tsx`: principiante A1–A2, intermedio B1–B2, avanzato C1–C2, non lo so = lo si scopre con le prime parole) e i temi (`topics.tsx`, facoltativi). Le risposte vanno direttamente nelle impostazioni (lingue, livello e categorie delle parole del giorno), quindi si cambiano poi come sempre. La cornice comune (passo N di 5, titolo, *Continua*) è `components/OnboardingFrame.tsx`.

**Chi ha già un account** salta le domande (`skipSetup`): alla prima sincronizzazione si aprono le lingue della coppia con più parole (`mainPair`, `takeLanguages` in `hooks/useWordSync.ts`), altrimenti chi studia una coppia diversa da quella predefinita troverebbe il dizionario vuoto.

**Le prime parole** (`words.tsx`): una carta alla volta della lista integrata, con livello, traduzione, categorie e 🔊. *Aggiungi* la mette nel dizionario, *La so già* la segna come conosciuta (le parole del giorno non la propongono più). Le carte continuano **finché non ce ne sono 10 aggiunte** (`FIRST_WORDS_GOAL`; al massimo 40 carte, per chi le sa quasi tutte), ma si può uscire quando si vuole (*Salta*, poi *Basta così*; dal riepilogo si torna con *Vedi altre parole*). Prima quelle dei temi scelti, poi le altre dello stesso livello (`firstWordQueues` in `domain/onboarding.ts`), mai quelle già nel dizionario. Le risposte restano in `onboardingStore.firstWords` fino alla fine: tornando indietro o chiudendo l'app non si riparte da zero.

**Il livello si capisce dalle risposte** (`domain/levelFinder.ts`): *La so già* su una parola B1 fa pensare a un livello più alto, *Aggiungi* no. Dopo ogni risposta si ricalcola quanto è probabile ogni livello (partendo da quello dichiarato, che le risposte possono smentire) e la carta dopo arriva dal livello che l'utente comincia a non sapere, in media il 35% di probabilità di conoscerla: né ovvia né troppo difficile. Dopo almeno 5 risposte (`MIN_LEVEL_ANSWERS`) il riepilogo propone il livello trovato (A1–A2, B1–B2, C1–C2), già selezionato e da cambiare se non convince: *Continua* lo salva come livello delle parole del giorno. Simulando utenti che ogni tanto sbagliano (600 per caso), il livello proposto è quello giusto tra l'85% e il 100% delle volte; il caso peggiore, 69%, è chi conosce solo l'A1 ma si dichiara avanzato. Servono in media 11-20 carte. Poi l'account (ospite o mail): nick, **nome facoltativo** (`NameField`, resta sul telefono) e immagine.

**Chi aveva già l'app** non vede niente: un'installazione senza il dato salvato (`null`) con un account o delle parole è considerata già avviata (`useOnboardingCheck` in `hooks/useOnboarding.ts`).

**Il tour** (`components/tour/`): la prima volta che si entra nell'app dopo le domande ne parte uno **breve**, di 5 passi sulla Home (`useTourAutoStart`, dopo 1,2 s). **Le altre sezioni si spiegano da sole la prima volta che si aprono** (`useSectionTours`: Dizionario, Allenamento, Sfide, Utente con le Impostazioni). Chi salta il primo non vede gli altri; chi aveva già fatto il tour lungo nemmeno. Quello **completo** si rivede da Impostazioni → *Rivedi il tour dell'app*. Quali passi per quale tour: `tourSteps` in `domain/onboarding.ts`. Tutto lo schermo diventa più scuro tranne l'elemento di cui si parla (una "finestra" che scivola da un elemento all'altro), e sotto o sopra c'è la nuvoletta di Goricheco con *Indietro*, *Avanti*, *Salta* e, solo in quello completo, *Salta questa parte*. È in un `Modal` trasparente, quindi copre anche la barra delle tab e mentre è aperto non si tocca altro. I passi (`TOUR_STEPS` in `domain/onboarding.ts`, testi in `tour` di `en.ts`/`it.ts`) sono divisi in parti: Home (progressi, aggiungi parola, ripasso, parole del giorno, lingue), Dizionario, Allenati, Sfide, Utente e Impostazioni (l'ingranaggio di Utente: cosa c'è nelle impostazioni e come mandare un feedback). Le impostazioni sono una finestra a parte che il tour non può aprire sopra di sé, quindi quei due passi illuminano l'ingranaggio e mostrano nella nuvoletta il percorso (*Utente › Impostazioni › Dicci cosa ne pensi*), costruito con i nomi veri di tab e pagine. Ogni passo dice la scheda e l'elemento: il tour apre la scheda da solo, scorre la pagina fino all'elemento e ne misura la posizione. Gli elementi sono segnati nelle schermate con `<TourTarget id="…">` (`components/tour/TourTarget.tsx`), che si registra in `components/tour/registry.ts`; `Screen` dà al tour la sua `ScrollView` (contesto `ScreenScroll`). Se un elemento non c'è (es. dizionario vuoto) la nuvoletta compare da sola al centro.

**Perché resti fluido** (`TourOverlay.tsx`): lo scuro sono **quattro rettangoli** (sopra, sotto, a sinistra e a destra della finestra) spostati e schiacciati solo con trasformazioni, sul thread dell'interfaccia (prima era un unico riquadro con un bordo enorme e arrotondato, che il telefono doveva ridisegnare a ogni fotogramma). Tra un passo e l'altro non sparisce nulla: finestra e nuvoletta scivolano al posto nuovo (320 ms), la nuvoletta si attenua mentre cerca l'elemento (i tasti sono spenti per evitare doppi tocchi), le parole cambiano con una dissolvenza e Goricheco fa un piccolo saltello. Quattro piccoli pezzi d'angolo (anche loro solo trasformazioni) arrotondano gli angoli della finestra come quelli della nuvoletta. La pagina scorre solo se l'elemento non è già ben visibile (`locateTarget` in `registry.ts`), e lo porta appena sotto l'intestazione: su iOS la cima della pagina è *sopra* lo 0 (sotto intestazione e barra di stato), quindi `Screen` misura quanto spazio c'è sopra il contenuto (`ScreenTopInset`) e durante il tour permette di scorrere fin lì (`scrollToOverflowEnabled`); prima gli elementi in cima, come le lingue in Home o i gettoni in Sfide, finivano sotto l'intestazione. Vale anche per le liste (`ListScreen`, es. il Dizionario). In più `TourTarget` conosce l'altezza dell'intestazione della sua schermata (`HeaderHeightContext`): se dopo lo scorrimento l'elemento è ancora in parte sotto, la pagina scorre del pezzo mancante e se lo ricorda. Mezzo secondo dopo aver illuminato un elemento il tour lo misura di nuovo e sposta la finestra se la pagina si è assestata (una lista che carica, un'intestazione che cambia altezza). Mentre il tour è aperto il Goricheco 3D della Home è in pausa (`visible` di `GorichecoHome`): animava una scena WebGL sotto lo scuro e rallentava tutto.

**Per provarlo**: Impostazioni → Debug → *Rifai il primo avvio* (domande, prime parole e tour, senza uscire dall'account e senza cancellare le parole). Debug c'è solo avviando l'app dal computer.

**Aggiungere un passo**: un `<TourTarget id="scheda.elemento">` intorno all'elemento, una riga in `TOUR_STEPS` e il testo in `tour.steps` di `en.ts` e `it.ts`.

## 10. Impostazioni

File: `src/app/settings/`. Le impostazioni hanno una loro navigazione dentro la finestra modale (`settings/_layout.tsx`): la pagina principale (`index.tsx`) ha il tema e l'elenco delle categorie, e ogni categoria è una pagina che entra da destra con il tasto indietro.

| Pagina | Contenuto |
|---|---|
| `index.tsx` | tema (Sistema / Chiaro / Scuro) + **Iniziale** (*Maiuscola* / *Minuscola*, con l'esempio *Mela, cane* / *mela, cane* sotto, vedi sotto) + categorie con il valore attuale a destra + **Aiutaci a migliorare** → *Dicci cosa ne pensi* (`feedback.tsx`, vedi sotto) + **Privacy**: *Mostra le mie statistiche agli amici* (vedi sezione 9) e *Utenti bloccati* (`blocked.tsx`) + *Rivedi il tour dell'app* + **Informazioni**: *Informativa privacy*, *Termini d'uso*, *Eliminare l'account dal web* (si vedono solo quando i loro indirizzi sono in `content/legal.ts`, vuoti finché le pagine non sono pubblicate) e *Crediti e licenze* (`credits.tsx`) + **Debug** (solo avviando l'app dal computer: *Rifai il primo avvio*, sezione 9 ter, e le prove di `debug.tsx`) |
| `languages.tsx` | lingua studiata, lingua madre, livello delle parole del giorno (`components/StudySettings.tsx`, lo stesso della finestra Lingue della Home) e lingua dell'app |
| `sounds.tsx` | **Suoni e vibrazione**: due interruttori separati e l'intensità della vibrazione; riattivandoli si sente un suono / una vibrazione d'esempio. Nella lista delle impostazioni: On, Off, Solo suoni, Solo vibrazione |
| `notifications.tsx` | promemoria giornaliero e orario |
| `goal.tsx` | obiettivo del giorno (sezione 2) |
| `account.tsx` | uscire o eliminare l'account |
| `import-list.tsx` | **Importa da elenco**: vedi sotto |
| `backup.tsx` | esporta e importa |
| `feedback.tsx` | feedback per il team: vedi sotto |
| `blocked.tsx` | utenti bloccati, con *Sblocca* (sezione 9) |
| `debug.tsx` | **Debug** (solo avviando l'app dal computer, `__DEV__`: nelle versioni pubblicate non c'è, nemmeno con un link): apre a comando le finestre (serie, serie e medaglia, foto tolta), ogni medaglia per livello, le schermate finali, tutti i suoni, le vibrazioni, le voci, una notifica dopo 5 secondi e i tour |
| `credits.tsx` | **Crediti e licenze**: le fonti dei dati con la loro licenza (Wiktionary e l'estratto di kaikki.org, FrequencyWords: CC BY-SA 4.0; Tatoeba: CC BY 2.0 FR, con l'autore sotto ogni frase), chi ha fatto avatar, Goricheco, suoni e icone, e le librerie open source (tutte MIT). Elenchi in `content/legal.ts`: se aggiungi una fonte di dati o una libreria, aggiungila lì. Le licenze CC BY-SA chiedono di citare la fonte e di distribuire con la stessa licenza i dati ricavati (categorie, coppie di traduzioni, dizionario e sinonimi sul server): per questo sono pubblicati anche in un repository pubblico **`echo-word-data`** (file + README + LICENSE), il cui indirizzo va in `OPEN_DATA_URL` (`content/legal.ts`; vuoto = link nascosto). **Se rigeneri quei file, aggiorna anche il repository** |

"Fine" chiude tutta la finestra (è la prima pagina del suo stack, quindi tornare indietro la chiude).

**Iniziale** (`settingsStore.letterCase`, `displayCase` in `domain/text.ts`, `hooks/useDisplayCase.ts`): parole e traduzioni si vedono con l'**iniziale maiuscola** (di serie) o **minuscola**, ovunque: dizionario, quiz e altri esercizi (domande, opzioni, correzioni, riepilogo), sfide, parole del giorno, primo avvio, parole imparate, dizionario degli amici, anteprima di Importa da elenco. Cambia **solo come si vedono**: le parole salvate, i backup e il controllo delle risposte (che ignora già le maiuscole) restano uguali, quindi si può cambiare quando si vuole. Ogni traduzione di "mela / pomo" riceve la sua iniziale. Con la minuscola restano maiuscoli il **tedesco** (i nomi si scrivono sempre con la maiuscola), le **sigle** (*TV*, *USA*) e l'inglese *I* (*I'm*). Restano come sono scritti i campi che si modificano (Aggiungi/Modifica parola). Una schermata nuova che mostra parole usa `const show = useDisplayCase()` e `show(testo, lingua)`.

**Feedback** (`settings/feedback.tsx`, `domain/feedback.ts`, `services/feedback.ts`): un voto da 1 a 5 stelle (toccando di nuovo la stessa stella si toglie), *Cosa ti piace*, *Cosa non ti piace*, *Problemi* (max 2.000 caratteri l'uno) e uno **screenshot** scelto dalla galleria (rimpicciolito a 1080 px di larghezza, JPEG). Tutto facoltativo, ma qualcosa ci deve essere. Insieme partono da soli nick, versione dell'app, sistema e versione, modello del telefono e lingua dell'app (lo dice la schermata). Il feedback finisce nella tabella `feedback` del server (lo screenshot nel bucket privato `feedback`) e poi la funzione `feedback-mail` lo manda per mail al team; se la mail non parte il feedback resta comunque salvato. Al massimo 10 al giorno per utente. Dopo l'invio: *Grazie!* e la possibilità di scriverne un altro.

**Importa da elenco** (`settings/import-list.tsx`, `domain/wordList.ts`): si incolla un elenco o si sceglie un file di testo/CSV, **una parola per riga** seguita dalle traduzioni, per la coppia di lingue attiva. Separatori riconosciuti, nell'ordine: tabulazione, trattino (`stroke - colpo, ictus`, anche – e —), `=`, `;`, `:` e la virgola; le traduzioni si dividono con virgola, `;` o `|`. Righe vuote, commenti (`# …`), elenchi puntati e numeri (`- `, `• `, `1. `) vengono ignorati; la stessa parola scritta due volte diventa una sola con tutte le traduzioni; al massimo 2.000 righe. Mentre scrivi si vede l'anteprima (prime 5 parole) e quante righe non hanno traduzione. *Aggiungi N parole* usa la stessa fusione del backup (`mergeWords`): una parola già presente non si duplica, riceve solo le traduzioni mancanti. Tipo di parola e categorie vengono assegnati come per ogni parola nuova (stima offline, poi Wiktionary e il server in background).

## 11. Suoni, vibrazione e promemoria

**Suoni** (`services/sounds.ts`, file in `assets/sounds/`): un suono breve per risposta giusta o "quasi", uno per risposta sbagliata, quelli di fine allenamento e di fine sfida (sotto) e i tic della ruota delle sfide (sezione 9 bis). Sono toni sintetici generati apposta, quindi senza problemi di licenza. Rispettano l'interruttore silenzioso del telefono, si mescolano con la musica che stai ascoltando e si spengono in Impostazioni. Quando li riattivi senti subito un esempio.

**Vibrazione** (`services/haptics.ts`, libreria `expo-haptics`, inclusa in Expo Go): accesa di default, si spegne in Impostazioni → *Suoni e vibrazione* indipendentemente dai suoni. Ogni momento ha uno schema suo, pensato per riconoscerlo senza guardare, e parte **nello stesso punto del codice del suono o dell'animazione**, quindi insieme a ciò che si vede:

| Momento | Dove | Schema |
|---|---|---|
| tic della ruota | `components/TopicWheel.tsx` | `selection` (il più leggero), uno per linea che passa sotto la freccia: stessi tempi del suono (`domain/wheelTicks.ts`, stessa formula di `wheel.py`); tic a meno di 60 ms dal precedente vengono saltati (diventerebbero un ronzio) |
| la ruota si ferma | `TopicWheel.tsx` | colpo pesante (`Heavy`) |
| aggiorna trascinando in giù | `hooks/usePullToRefresh.tsx` | colpo leggero (`Light`) |
| risposta giusta / "quasi" | `quiz.tsx`, `choice.tsx`, `challenge/play.tsx` | colpo medio (`Medium`) |
| risposta sbagliata | stessi | due colpi morbidi (`Soft`) a 110 ms: più leggera della giusta |
| parola aggiunta, "La so già" | parole del giorno, onboarding, nuova parola, parole di un amico, "ruba la parola" | colpo secco (`Rigid`) |
| fine: perfetto | come il suono (`outcomeHaptic` in `domain/outcome.ts`) | `success`, poi un colpo pesante |
| fine: ottimo, vinto | | `success` |
| fine: discreto, pari, tocca all'altro | | colpo leggero |
| fine: da ripassare, perso | | un colpo morbido (leggero, non punitivo) |
| la fiamma della serie | `components/StreakCelebration.tsx` | crepitii leggeri che crescono, colpo pesante quando si accende |
| medaglia (nuovo livello) | `components/MedalCelebration.tsx`, quando si apre la finestra | colpo pesante, poi `success` |

*Intensità*: Impostazioni → *Suoni e vibrazione* → **Leggera / Normale / Forte** (`settingsStore.hapticsStrength`, normale di serie). Su iOS cambia il tipo di colpo (il sistema non ha un volume). Su Android `expo-haptics` chiede al motore meno di un terzo della potenza, e i telefoni più vecchi non sanno regolarla: Normale e Forte usano `Vibration` di React Native, a potenza piena e con le durate in `LENGTHS`; Leggera resta `expo-haptics`.

*Distanziate*: due schemi non si sovrappongono mai: uno che arriva mentre l'altro è in corso aspetta la fine più una pausa di 120 ms (es. ultima risposta → fine quiz → medaglia si sentono come tre cose distinte). Uno che dovrebbe aspettare più di 0,9 s viene saltato, perché non corrisponderebbe più allo schermo; i tic della ruota non aspettano mai, si saltano. La medaglia vibra solo per un livello raggiunto **adesso** (non per quelli recuperati all'apertura dell'app o arrivati con le parole da un altro telefono). Su un telefono senza motore di vibrazione, o su una build senza `expo-haptics`, non succede niente.

**Schermate di fine** (`domain/outcome.ts`, `components/OutcomeCard.tsx`, `components/Confetti.tsx`): la scheda in alto cambia colore, simbolo, Goricheco e suono con il risultato.

| Risultato | Dove | Colore e simbolo | Goricheco | Suono | Coriandoli |
|---|---|---|---|---|---|
| **Perfetto** (100%) | fine allenamento | blu, stella | contento | `perfect.wav` (arpeggio lungo) | sì |
| **Ottimo** (≥ 80%) | fine allenamento | verde scuro, pollice su | contento | `win.wav` (fanfara) | sì |
| **Discreto** (≥ 50%) | fine allenamento | verdino, spunta | curioso | `finish.wav` | no |
| **Da ripassare** (< 50%) | fine allenamento | rosso, freccia circolare | assonnato | `lose.wav` (discesa morbida) | no |
| **Vinto** | round o partita di una sfida | oro, trofeo | contento | `win.wav` | sì |
| **Perso** | round o partita | rosso, bandiera | assonnato | `lose.wav` | no |
| **Pari** | round o partita | grigio, uguale | curioso | `finish.wav` | no |
| **Tocca all'altro** | round non ancora giocato dall'altro | verde app, clessidra | — | `finish.wav` | no |

Allenamenti: quiz scritto, dettato, scelta multipla, *Ascolta e scegli* (*Termina* prima della fine mostra la scheda senza suono). Sfide: il round in `challenge/play.tsx` (il suono parte quando si sa anche il risultato dell'altro); la partita in `challenge/[id].tsx`, finita o vinta per tempo scaduto: suono e coriandoli **solo la prima volta** che la pagina si apre su quel telefono (AsyncStorage `celebrated-challenges`, `services/celebrations.ts`). Colori `outcome…` in `theme/colors.ts`; i coriandoli non compaiono con *Riduci movimento*. I tre suoni nuovi sono toni sintetici come gli altri.

*Ritardo e suoni persi*: caricare un suono e preparare l'audio richiede un attimo. `soundsForScreen()` (nell'effetto di quiz e scelta multipla) carica i suoni e tiene **attiva la sessione audio** finché la schermata è aperta: prima iOS la spegneva dopo ogni suono e il successivo partiva in ritardo o tagliato. Ogni suono si **riavvolge appena finisce**, così `play()` parte subito, e ha **due lettori** (uno su Android, dove ognuno costa caro): un suono chiesto di nuovo mentre suona ancora (due risposte veloci) usa il secondo invece di perdersi (solo giusto e sbagliato: gli altri ne hanno uno).

*Suoni che si ripetevano su Android*: lì un suono finito "vuole ancora suonare", e riavvolgerlo lo fa ripartire all'infinito. `rewind` in `sounds.ts` lo mette **prima in pausa**. Sempre su Android la sessione audio non si spegne all'uscita da una schermata: le finestre che si aprono dopo (serie, medaglie) resterebbero mute.

**Promemoria** (`domain/reminderPlan.ts`, `hooks/useReminderSync.ts`, `services/reminders.ts`): notifiche locali all'ora scelta (8:00, 13:00, 18:00, 21:00 o un'altra). Le programma il telefono: nessun server, funzionano offline e in Expo Go.
- **Cosa dice**: quante parole ci sono da ripassare quel giorno (al massimo l'obiettivo); se la serie finirebbe quella sera e non c'è un salvaserie, *La tua serie è a rischio*; se non c'è niente da ripassare, le parole del giorno.
- **Quando tace**: nei giorni in cui ti sei già allenato. Dopo 14 giorni senza aprire l'app smette.
- **Come**: si preparano 14 notifiche alla volta e si rifanno 1,5 secondi dopo un allenamento o un cambio di impostazioni, e quando torni nell'app, solo se è cambiato qualcosa.
- **Proposta**: dopo un quiz completato, una volta sola, una nostra finestra *Vuoi che te lo ricordi domani?* (`components/ReminderOffer.tsx`), dopo quelle della serie e delle medaglie. Il permesso del telefono si chiede solo dopo il sì; l'esito compare nella stessa finestra.
- Il permesso viene chiesto **solo quando attivi l'interruttore**, mai all'avvio. Se lo neghi, l'interruttore torna spento e un messaggio spiega come riattivarlo dalle impostazioni del telefono.
- **Canale su Android**: nell'Expo Go di SDK 58 crearlo fallisce sempre. L'errore viene ignorato apposta (`prepareChannel`): le notifiche arrivano lo stesso sul canale predefinito. Nell'APK il canale c'è, con il nome nella lingua dell'app. Prima bloccava l'interruttore senza dire nulla.
- `useReminderSync` (nel layout principale) riprogramma la notifica quando cambi ora o lingua dell'app e la cancella quando la spegni. Aspetta che le impostazioni salvate siano caricate, altrimenti all'avvio i valori predefiniti la cancellerebbero.
- Il testo è generico ("È ora di ripassare! 🧠"): la notifica è programmata in anticipo, quindi non può sapere quante parole avrai da ripassare quel giorno.

## 12. Design system

File: `src/theme/` e `src/components/`.

### Token (`theme/tokens.ts`)
| Gruppo | Valori |
|---|---|
| `spacing` | xs 4 · sm 8 · md 12 · lg 16 · xl 24 · xxl 32 |
| `radius` | sm 12 · md 18 · lg 24 · pill |
| `fontSize` | caption 12 · small 14 · body 16 · large 18 · title 22 · hero 30 · display 40 |
| `fontWeight` | regular 500 · bold 700 · heavy 800 |
| `iconSize` | sm 18 · md 22 · lg 26 |
| `touchTarget` | 44 (minimo per qualsiasi cosa toccabile) |
| `barHeight` | 8 (barre di avanzamento) |
| `motion` | `spring` (indicatori che si spostano) · `fast` 180 ms (dissolvenze) · `normal` 260 ms (barre, contenuti nuovi) |

**Testo proporzionale allo schermo**: i `fontSize` sono pensati per uno schermo largo 393 pt (iPhone 15/16/17). `textScale` (`useTheme()`, `theme/index.ts`) li moltiplica per `larghezza / 393`, limitato tra 0.9 e 1.1, e `AppText` / `TextField` lo applicano da soli. Così una scritta che va a capo su un iPhone normale va a capo nello stesso punto su un Max. Le dimensioni di sistema scelte dall'utente (Testo più grande) si sommano come prima.

### Animazioni
Tutte con Reanimated e i token `motion`; con "Riduci movimento" attivo Reanimated le salta.

| Dove | Cosa si muove |
|---|---|
| `SegmentedControl` (ovunque) | la parte in rilievo scivola sotto l'opzione scelta |
| `OptionList` (lingue) | la spunta compare con un rimbalzo, quella vecchia sfuma |
| `SelectableCircle` (avatar in Modifica profilo) | l'anello cresce attorno all'avatar scelto; l'anteprima grande sfuma nel nuovo |
| `Section` | il suggerimento sotto (es. la spiegazione della modalità del quiz) sfuma nel nuovo testo |
| `ProgressBar` | la barra scorre al nuovo valore (quiz, finestra medaglia) |
| `MasteryChange` | dopo una risposta i trattini si riempiono o si svuotano |
| `StreakCelebration` | la fiamma si accende e il numero sale, al primo allenamento del giorno |
| `MedalCelebration` | la medaglia compare con un rimbalzo e una luce dietro; coriandoli |
| `GoalBar` | la barra dell'obiettivo in Home cresce quando torni da un quiz |
| `Appear` | contenuto che compare: orario del promemoria, selettore del numero di domande, esito della risposta, bottoni delle parole del giorno, domanda successiva (da destra) |

`Screen` avvolge il contenuto in `LayoutAnimationConfig skipEntering`: quando una pagina si apre tutto è già al suo posto, si animano solo i cambi successivi.

### Colori (`theme/colors.ts`)
Stessi nomi in chiaro e scuro, i componenti usano solo i nomi:

| Nome | Uso |
|---|---|
| `background`, `card`, `cardMuted`, `border`, `track` | superfici, bordi, parte vuota delle barre |
| `text`, `textMuted` | testo principale e secondario |
| `accent` | verde menta del marchio, **solo decorazione** (barre, segmenti) |
| `primary`, `primaryStrong`, `primarySoft`, `onPrimary` | azioni: testo verde, bottoni pieni, sfondi tenui |
| `danger(Soft)`, `warning(Soft)` | eliminazione/errori, avvisi |
| `bronze`, `silver`, `gold`, `diamond` (+ `…Soft`) | livelli delle medaglie: anello, pallini, barre (solo decorazione) |

**Perché due verdi in chiaro**: il menta originale (`#2fbf71`) con testo bianco ha contrasto 2.4:1 (illeggibile per molti). Ora i bottoni e i testi verdi usano `#167a46` (5.4:1) e il menta resta per le decorazioni. Anche il rosso è passato da `#ff3b30` (3.5:1) a `#d70015` (5.4:1). In scuro tutti i valori erano già sopra 4.5:1.

### Componenti
| Componente | Quando usarlo |
|---|---|
| `AppText` | **sempre** al posto di `<Text>`: varianti `display, hero, title, body, bodyBold, small, caption` + `color` del tema |
| `Button` | toni `primary` (una per schermata), `secondary`, `danger`; taglie `md` (larghezza piena) e `sm` (azioni dentro una riga) |
| `IconButton` | bottone solo-icona rotondo 44 pt; `accessibilityLabel` obbligatoria |
| `HeaderButton` | testo o simbolo nell'intestazione ("+", "Fine", "Termina") |
| `Card` | blocco di contenuto; con `onPress` diventa tutta toccabile; `tone="primary"` per evidenziare |
| `Pill` | etichetta piccola (livello, "2 errori", "Aggiunta ✓") |
| `SegmentedControl` | 2–4 scelte esclusive su una riga, con indicatore che scivola |
| `ChoiceChips` | scelte a chip che vanno a capo, una o più (con chip *Tutte* opzionale e contatore); il colore sfuma quando cambi |
| `NumberStepper` | − [numero] + per un numero intero tra un minimo e un massimo (si può anche scrivere) |
| `SelectableCircle` | scelta rotonda in una griglia (avatar) con anello animato |
| `Appear` | fa entrare/uscire con un'animazione un contenuto che compare dopo una scelta |
| `OptionList` | elenco con spunta (stile Impostazioni iOS) |
| `ListGroup` + `ListRow` | righe raggruppate con icona, valore a destra, freccia o interruttore (Impostazioni, Account) |
| `Avatar` | immagine profilo rotonda: avatar disegnato o foto, con anello opzionale |
| `MedalBadge` | una medaglia a 4 livelli: cerchio del colore del livello, pallini, barra verso il prossimo |
| `StudySettings` | lingua studiata, lingua madre e livello: usato nella finestra Lingue e nelle Impostazioni |
| `Section` | titolo maiuscoletto + contenuto + suggerimento |
| `TextField` | campo di testo con i colori del tema |
| `StatTile` | un numero grande con etichetta; 2–3 in fila |
| `ProgressBar` | avanzamento 0–1, annunciato dallo screen reader |
| `MasteryMeter` | 5 segmenti = scatola Leitner della parola (`half` riempie metà del successivo) |
| `SpeakButton` | 🔊 rotondo che legge una parola; taglie `sm` (righe), `md`, `lg` (esercizi di ascolto); pulsa mentre parla |
| `ExerciseCard` | un esercizio da avviare: icona, nome, una riga di descrizione, freccia |
| `Screen` / `ListScreen` | pagina scorrevole / lista lunga virtualizzata, con swipe tra le tab |
| `HighlightedText` | testo con alcune parole in grassetto (la parola studiata negli esempi) |
| `DailyWordsCard`, `WordStatsCard`, `WordForm`, `MeaningFinder`, `ExampleFinder`, `LanguagePairChip` | blocchi specifici dell'app |

### Accessibilità
- Contrasto AA su tutti i testi (vedi sopra).
- Minimo 44 pt per bottoni, segmenti, chip e bottoni-icona.
- Etichette per screen reader su icone e azioni ripetute ("Aggiungi *quiet* alle mie parole").
- La barra di avanzamento e il misuratore annunciano il loro valore; il risultato della risposta è una *live region*.
- I campi che devono essere pronti per scrivere (risposta del quiz, nuova parola) prendono il focus **solo a fine animazione** (`hooks/useFocusAfterTransition.ts`), non con `autoFocus`: su iOS la tastiera aperta durante l'animazione faceva scorrere la pagina sotto l'intestazione.
- `Screen` mette lo ScrollView come prima vista della schermata (il contenitore extra serve solo alle tab per lo swipe): iOS calcola da lì lo spazio sotto l'intestazione.

## 13. Test

`npm test` esegue 324 test, in `src/domain/__tests__/`, `src/services/__tests__/`, `src/hooks/__tests__/` e `src/store/__tests__/` (questi con un vero SQLite, quello di Node 22.13 o successivo): correzione delle risposte, intervalli del ripasso e cambi d'ora legale, costruzione dei quiz e sinonimi, scelta delle parole del giorno e integrità della lista (id unici, ogni parola in tutte le lingue, abbastanza parole per livello e per categoria, filtro per categorie), serie di giorni, salvaserie (guadagnati, usati) e record, dati della serie per il server, medaglie, passaggio fra i livelli e stima delle date, controllo di email e nick (anche il nick vietato), testo della ricerca per nick, formato del codice amico, categorie dalla rete e dai sensi di Wiktionary, lettura degli elenchi di parole da importare, riepilogo per gli amici e lettura del profilo di un amico (valori non validi scartati), serie di un amico portata a oggi, memoria delle risposte dei siti (con un AsyncStorage finto), mezzo trattino della scelta multipla, somiglianza delle risposte e scelta di quelle sbagliate, domande a scelta multipla e dettato, lettura dei parametri del quiz, sfide (round dalla lista integrata e dai dizionari, risposte nella propria madrelingua, chi vince un round, quando mostrare la ruota della categoria, gettoni e attesa del prossimo, sfide tra due amici (bilancio e ultime partite), lettura delle risposte del server, quando si può prendere un salvaserie vinto e come copre un giorno saltato), prime parole del primo avvio e parti del tour, sincronizzazione del vocabolario (cosa mandare, la modifica più recente vince, cancellazioni, due copie della stessa parola, parole del server non valide), iniziale maiuscola o minuscola (tedesco, sigle, *I*), esempi delle sfide (dal dizionario, dal server, parola cercata) e controlli del feedback.
Sono test della logica pura: girano in un secondo, senza telefono.

## 14. Limiti noti e prossimi passi

- **Sfide**: per ora solo con gli amici e senza notifiche push (c'è il badge sulla tab, solo quando qualche sfida aspetta te: con 0 non compare).
- **Richieste di amicizia**: senza notifiche push; la tab **Utente** ha un badge con il numero di richieste da accettare (contate all'apertura, quando l'app torna in primo piano (dopo almeno 30 secondi fuori, `hooks/foreground.ts`) e aprendo il profilo; con 0 non compare). Mancano l'**avversario casuale** e la notifica "tocca a te" (serve una development build). Tutte le risposte le controlla il server: la **scelta multipla** il database (l'app manda l'opzione scelta, `pick`), quelle **scritte** la funzione `finish-round`, con una copia dello stesso controllo tollerante dell'app (accenti, articoli, errori di battitura, parole vere). L'app chiude il round con `finishChallengeRound` (`services/challenges.ts`), che manda le risposte senza il proprio verdetto, e nel riepilogo mostra i verdetti del server. Se cambiano `domain/text.ts`, `content/wordBank.ts` o `content/topicModel.ts` le copie del server si rigenerano con `npm run server-copies` (sezione *Copie sul server*). Un round finito in meno di 0,5 s a domanda viene rifiutato (`too_fast`).
- **Android** (branch `Android`):
  - **Barra delle tab**: `app/(tabs)/_layout.tsx` usa la nostra (`components/FloatingTabBar.tsx`: a pillola, sospesa, senza sfocatura, nascosta con la tastiera aperta); iOS tiene quella di sistema in `_layout.ios.tsx`. **Una tab nuova va in tutti e due.** Lo spazio coperto dalla barra arriva alle pagine da `navigation/tabBarSpace.ts`.
  - **Dimensione dei caratteri del telefono**: i testi crescono al massimo del 30% (`MAX_TEXT_GROWTH`), i titoli meno, i numeri grandi niente (`MAX_GROWTH` in `AppText.tsx`). `fixed` su `AppText` la ignora: barra, selettori, contatori. Vale anche su iOS. Android a volte fa sparire i testi con `adjustsFontSizeToFit`: `AppText` lo usa solo su iOS, i selettori e le schede calcolano la misura.
  - **Barre di sistema**: `Screen` aggiunge lo spazio in basso e, con `noHeader`, quello sotto l'orologio. I colori di orologio e batteria li mette il layout principale (`StatusBar`): in Expo Go ci pensa Expo Go, nell'APK restavano bianchi su bianco.
  - **Tastiera**: se la richiesta arriva mentre la pagina si sta ancora montando, Android mette il cursore ma non apre la tastiera: `useFocusAfterTransition` controlla e richiede. Android non sposta la pagina. `Screen` la accorcia (`hooks/useKeyboardSpace.ts`) e porta in vista il campo in cui si scrive; `keyboardReveal` = quanto deve vedersi sotto il campo. Nei fogli dal basso (`sheet`) ci pensa il sistema. Nel quiz e nei round scritti la **parola** resta sempre visibile insieme al campo: `keepVisible` di `Screen` vince su `keyboardReveal`, e con `useWritingRoom()` la pagina si stringe mentre si scrive.
  - **Fogli dal basso**: il sistema non disegna maniglia e angoli rotondi. Li mette `navigation/AndroidSheet.tsx`, applicato a tutti dal layout principale; un foglio nuovo usa `...sheetContent`, `...sheetHeights()` e `SHEET_RADIUS` come gli altri. **Il dito dentro la pagina la scorre; con la pagina già in cima, tirando giù si chiude il foglio** (o dalla maniglia). Le altezze vengono da `sheetHeights(…)`; la `ScrollView`/`FlatList` di un foglio nuovo deve avere `{...useSheetScroll()}` e `sheetPage` nel `contentContainerStyle` (`navigation/sheetScroll.ts`; con `Screen` basta `sheet`). Il foglio lascia anche lo spazio per i tasti di sistema e per la tastiera: le pagine non aggiungono `insets.bottom`.
  - **Uguale su ogni telefono**: ogni produttore ridisegna i pezzi di sistema, quindi su Android quelli che si vedono sono nostri (iOS tiene i suoi):
    - **intestazione** (`navigation/AndroidHeader.tsx`), come su iOS: titolo al centro, indietro tondo, azione a destra in una pillola; la prima pagina di una scheda (`headerLargeTitle`) ha il titolo grande, che lascia il posto a quello piccolo quando si scorre (lo dice `Screen` con `setHeaderScrolled`). Una pila nuova di pagine mette `...headerOptions` nelle sue `screenOptions`;
    - **font**: Roboto dentro l'app (`theme/fonts.ts`, un file per peso, ridotto agli alfabeti latino, greco e cirillico). Passa da `withAppFont`, già in `AppText` e `TextField`;
    - **messaggi e conferme**: `showDialog` (`services/dialog.ts`), stessi argomenti di `Alert.alert`, che **non va più usato**;
    - **interruttori**: `AppSwitch`;
    - **bandiere**: si scrivono sempre come emoji (`LANGUAGES[…].flag`); `AppText` mette al loro posto le immagini di `assets/flags` (`components/flags.tsx`). Una lingua nuova vuole la sua.
  - Restano di sistema, perché chi usa il telefono si aspetta i suoi: tastiera, tasto indietro, permessi, notifiche, scelta di foto, file e ora.
  - **Tour**: Android misura le posizioni da sotto la barra di stato. `registry.ts` misura anche l'angolo dello schermo e lo toglie, e scorre solo fra 0 e il fondo della pagina.
  - **Tasto indietro**: durante il round di una sfida non fa niente (il tempo corre sul server); altrove torna indietro o chiude il foglio.
  - **Telefoni vecchi o modesti** (`services/lightGraphics.ts`: meno di 4,5 GB di memoria o Android prima del 10): Goricheco è un'immagine ferma nella posa giusta (`assets/mascot/poses`, fatte da `design/mascot`), perché quello vivo è una pagina web intera ridisegnata di continuo. Sugli altri Android parte dopo 0,7 s, quando la schermata è già aperta (`useLater`), e intanto c'è l'immagine.
  - **Velocità**: niente lavori lunghi in un colpo solo. Quelli tolti, da non rimettere: i suoni preparati tutti insieme all'apertura del quiz (ora uno alla volta, `loadPlayers`), il vocabolario dei temi spacchettato alla prima risposta (ora si cerca dentro il testo, `maskOf` in `topicClassifier.ts`), l'orologio delle sfide che ridisegnava la pagina 10 volte al secondo (ora è un componente a parte), un'animazione pronta in ogni riga del dizionario (`SpeakButton`), tema e larghezza dello schermo seguiti da ogni singolo testo (ora una volta sola, `LookProvider` in `theme/index.ts`).
  - **Expo Go è più lento dell'app vera**: compila il codice sul telefono a ogni avvio, e `npx expo start` aggiunge i controlli di sviluppo. Per giudicare la velocità: `npx expo start --no-dev --minify`, o meglio l'APK.
  - **Niente `elevation` su un elemento messo sotto altri**: Android lo disegna sopra (copriva la voce scelta nei selettori).
  - **Audio**: i suoni seguono il volume dei contenuti multimediali anche in vibrazione (su iOS il tasto silenzioso). A `expo-speech` va passata la lingua senza il paese.
- **Versione web**: non è un obiettivo. Funziona per prove veloci (`npx expo start --web`) e usa la stessa barra delle tab di Android.
- **Parole del giorno**: la lista integrata ha 1204 parole (circa 85 per categoria). Con una sola categoria e un livello singolo bastano per pochi giorni (es. Cibo C1–C2: 20 parole = 4 giorni). Il passo naturale è il server descritto sopra (o allungare la lista: basta aggiungere righe).
- **Categorie da Wiktionary**: le parole rare (fuori dalle 50.000 più usate, es. *bracciata*) non sono nell'app per tenerla leggera: le chiede al server, che ha l'elenco completo.
- **Serie sul server**: è una fotografia dell'ultima volta che l'app è stata aperta (`as_of`). Se uno non apre l'app per giorni, sul server la serie resta quella vecchia anche se nel frattempo si è interrotta: chi la mostra (sfide, classifiche) deve guardare `as_of` e `last_training_day`.
- **Ricerca per nick**: chiunque abbia l'app può trovare un nick per inizio (vede nick e immagine). Se serve più privacy si può limitare al nick esatto.
- **Categorie automatiche**: con la soglia severa, sulle parole difficili di prova 9 categorie proposte su 10 sono giuste, ma ne trova circa metà (dettagli in `design/topic-model/README.md`): molte traduzioni restano senza categoria e si spuntano a mano. Con il server si può usare un modello più grande.
- **Dizionario**: le spiegazioni dei sensi sono in inglese (per le parole non inglesi spesso solo un'etichetta); le parole rare che non ha si chiedono ancora a Wiktionary, solo se c'è l'inglese da una parte. Tradurre le spiegazioni è un lavoro da fare.
- **Tipo di parola**: senza connessione resta la stima offline, che sbaglia spesso con gli aggettivi senza finale tipica (*big*, *tired* → sostantivo). Si corregge da sola appena c'è rete (nostro dizionario).
- **Login con la mail**: le mail con il codice partono da un Gmail (`echowordkeeper@gmail.com`) collegato a Supabase: possono finire nello **spam** e il limite è di 30 mail all'ora (~500 al giorno per Gmail). Prima della pubblicazione conviene un servizio di posta con un vostro dominio (vedi `supabase/README.md`).
- **Uscire dall'account** (`settings/account.tsx`, `hooks/leaveAccount.ts`): toglie dal telefono parole, progressi, nome e immagine (lingue e impostazioni restano), altrimenti passerebbero al prossimo account che entra. Prima manda al server quello che manca e **rilegge tutto il vocabolario** per controllare che ogni parola ci sia, nell'ultima versione: se no non esce e non toglie nulla. L'ospite, che non può rientrare, è avvisato che perde tutto e può registrarsi. Se è il server a chiudere la sessione le parole restano. Eliminando l'account si sceglie se tenerle.
- **Versione web**: i messaggi di conferma (`showDialog`, es. *Esci*, *Rimuovi*) sul web non compaiono; sul telefono sì.
- **Notifiche push** (mandate da un server, per esempio "un amico ti ha sfidato"): richiedono una development build. Il promemoria giornaliero locale invece funziona già.
