// Turns a backup into SQL files that put the data back in an EMPTY project with the same tables
// (all the migrations already run). It touches no server: it only writes files.
//
//   node ripristina.mjs copie/echo-2026-12-22_18-00.json.gz
//   → ripristino/01.sql, 02.sql, … to run in order in the SQL Editor of the new project,
//     and ripristino/foto/ with the photos to upload to Storage → avatars
//
// Rows already there are left as they are (on conflict do nothing), so a file can be run again.

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'ripristino');
/** The SQL Editor doesn't like very long texts. */
const MAX_FILE = 800_000;
const MAX_ROWS = 500;

const file = process.argv[2];
if (!file) {
  console.error('Scrivi quale copia: node ripristina.mjs copie/echo-AAAA-MM-GG_OO-MM.json.gz');
  process.exit(1);
}
const backup = JSON.parse(gunzipSync(readFileSync(file)).toString('utf8'));
if (backup.table) {
  // The file of the categories: a single table
  backup.tables = { [backup.table]: backup.rows };
  backup.columns = { [backup.table]: Object.keys(backup.rows[0]) };
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'foto'), { recursive: true });

// Triggers and references are off while loading: the data already obeyed them
const START = "begin;\nset local session_replication_role = 'replica';\n\n";
const files = [];
let current = START;
const close = () => {
  if (current !== START) files.push(`${current}commit;\n`);
  current = START;
};

const quote = (text) => `'${text.replace(/'/g, "''")}'`;
const ident = (name) => `"${name.replace(/"/g, '""')}"`;

for (const [table, rows] of Object.entries(backup.tables)) {
  if (rows.length === 0) continue;
  const target = table.includes('.') ? table : `public.${ident(table)}`;
  const columns = (backup.columns[table] ?? Object.keys(rows[0])).map(ident).join(', ');
  for (let i = 0; i < rows.length; i += MAX_ROWS) {
    const sql =
      `insert into ${target} (${columns}) overriding system value\n` +
      `select ${columns} from jsonb_populate_recordset(null::${target}, ${quote(JSON.stringify(rows.slice(i, i + MAX_ROWS)))}::jsonb)\n` +
      `on conflict do nothing;\n\n`;
    if (current.length + sql.length > MAX_FILE) close();
    current += sql;
  }
}
// Automatic numbers go on from the last one saved
current += `do $$
declare c record;
begin
  for c in select table_name, column_name from information_schema.columns where table_schema = 'public' and is_identity = 'YES' loop
    execute format('select setval(pg_get_serial_sequence(%L, %L), greatest((select max(%I) from public.%I), 1))', 'public.' || c.table_name, c.column_name, c.column_name, c.table_name);
  end loop;
end $$;\n\n`;
close();

files.forEach((sql, i) => writeFileSync(join(OUT, `${String(i + 1).padStart(2, '0')}.sql`), sql));
for (const [path, base64] of Object.entries(backup.photos ?? {})) {
  mkdirSync(dirname(join(OUT, 'foto', path)), { recursive: true });
  writeFileSync(join(OUT, 'foto', path), Buffer.from(base64, 'base64'));
}
console.log(`Scritti ${files.length} file SQL e ${Object.keys(backup.photos ?? {}).length} foto in ${OUT}`);
