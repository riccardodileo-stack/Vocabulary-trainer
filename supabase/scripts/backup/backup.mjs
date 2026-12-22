// Backup of the server on this computer: every table of the database (accounts included, without
// passwords) and the profile photos, in one compressed file.
//
//   node backup.mjs              saves the backup and checks it, keeps the last 3
//   node backup.mjs --categorie  also saves the table of the word categories (408,000 rows that
//                                don't change: once is enough), in a file of its own
//
// It asks the Edge Function `backup` with the secret in the file .segreto next to this script:
// it can only read, and it is not the key of the project. How to use the file: ripristina.mjs.
// Installed in <repo>/backup/ (ignored by git: the files hold personal data). Needs only Node.

import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';

const HERE = dirname(fileURLToPath(import.meta.url));
const FILES = join(HERE, 'copie');
const LOG = join(HERE, 'registro.txt');
const PROJECT = 'https://siwureexhbcmfznposll.supabase.co';
const KEEP = 3;
const PAGE = 5000;
/** Saved apart, on request: static data, 80% of the database. */
const CATEGORIES = 'meaning_topics';

function log(text) {
  const line = `${new Date().toLocaleString('it-IT')}  ${text}`;
  console.log(line);
  appendFileSync(LOG, `${line}\n`);
}

async function ask(body) {
  const secret = readFileSync(join(HERE, '.segreto'), 'utf8').trim();
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(`${PROJECT}/functions/v1/backup`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-backup-secret': secret },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(60_000),
      });
      if (response.status === 401) throw Object.assign(new Error('il segreto non è valido'), { final: true });
      if (!response.ok) throw new Error(`il server risponde ${response.status}`);
      return await response.json();
    } catch (error) {
      if (error.final || attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 5000));
    }
  }
}

async function readTable(name, limit = PAGE) {
  const rows = [];
  for (let offset = 0; ; offset += limit) {
    const page = (await ask({ table: name, offset, limit })).rows;
    rows.push(...page);
    if (page.length < limit) return rows;
  }
}

/** Written, read back and compared: a file that can't be read is not a backup. */
function save(path, content) {
  const text = JSON.stringify(content);
  writeFileSync(path, gzipSync(text));
  if (gunzipSync(readFileSync(path)).toString('utf8') !== text) throw new Error('il file scritto non si rilegge');
  return `${(readFileSync(path).length / 1024 / 1024).toFixed(1)} MB`;
}

/** Day and time of this backup on this computer, in the name of the file: 2026-12-22_18-00. */
const now = new Date().toLocaleString('sv-SE').slice(0, 16).replace(' ', '_').replace(':', '-');

async function main() {
  mkdirSync(FILES, { recursive: true });

  if (process.argv.includes('--categorie')) {
    const rows = await readTable(CATEGORIES, 20_000);
    if (rows.length < 100_000) throw new Error(`solo ${rows.length} categorie`);
    log(`categorie salvate: ${rows.length} righe, ${save(join(FILES, 'categorie.json.gz'), { table: CATEGORIES, rows })}`);
    return;
  }

  const { tables } = await ask({});
  const saved = {};
  for (const name of ['auth.users', 'auth.identities']) saved[name] = await readTable(name);
  for (const { name } of tables) if (name !== CATEGORIES) saved[name] = await readTable(name);

  // The profile photos (public files of the bucket avatars)
  const photos = {};
  for (const { photo_path: path } of saved.profiles) {
    if (!path) continue;
    const response = await fetch(`${PROJECT}/storage/v1/object/public/avatars/${path}`);
    if (response.ok) photos[path] = Buffer.from(await response.arrayBuffer()).toString('base64');
  }

  if (saved['auth.users'].length === 0 || saved.bank_words.length === 0) throw new Error('il server ha dato tabelle vuote');
  const columns = Object.fromEntries(tables.map((table) => [table.name, table.columns]));
  const size = save(join(FILES, `echo-${now}.json.gz`), { savedAt: new Date().toISOString(), columns, tables: saved, photos });
  log(`backup riuscito: ${saved['auth.users'].length} account, ${saved.words.length} parole, ${Object.keys(photos).length} foto, ${size}`);

  // The nightly cleanup mails its own errors, but not if it doesn't run at all
  const last = saved.job_runs.map((run) => run.at).sort().at(-1);
  if (!last || Date.now() - Date.parse(last) > 3 * 24 * 60 * 60 * 1000) log('ATTENZIONE: la pulizia notturna del server non gira da più di 3 giorni');

  // Only now that the new one is safe: a failed backup never deletes a good one
  const old = readdirSync(FILES).filter((file) => /^echo-\d{4}-\d{2}-\d{2}(_\d{2}-\d{2})?\.json\.gz$/.test(file)).sort().slice(0, -KEEP);
  for (const file of old) rmSync(join(FILES, file));
}

if (!existsSync(join(HERE, '.segreto'))) {
  console.error('Manca il file .segreto accanto a questo script (README del server, "Backup").');
  process.exitCode = 1;
} else {
  main().catch((error) => {
    log(`BACKUP NON RIUSCITO: ${error.message}`);
    process.exitCode = 1;
  });
}
