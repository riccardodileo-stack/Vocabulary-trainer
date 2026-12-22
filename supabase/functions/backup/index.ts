// backup: gives the whole database, a page at a time, to scripts/backup/backup.mjs.
//
//   POST /functions/v1/backup   header x-backup-secret: <BACKUP_SECRET>
//   { }                                          → { "tables": [{ "name", "columns" }, …] }
//   { "table": "words", "offset": 0, "limit": 5000 } → { "rows": [ … ] }
//
// Public (no user session), but without the secret it answers 401 and gives nothing. It can only
// read. To revoke it: change BACKUP_SECRET in Edge Functions > Secrets.

import { supabase } from '../_shared/admin.ts';

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}

/** Compares the digests, so the time it takes says nothing about the secret. */
async function sameSecret(given: string, secret: string): Promise<boolean> {
  const digest = async (text: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  const [a, b] = await Promise.all([digest(given), digest(secret)]);
  return a.reduce((difference, byte, i) => difference | (byte ^ b[i]), 0) === 0;
}

Deno.serve(async (req) => {
  const secret = Deno.env.get('BACKUP_SECRET');
  if (req.method !== 'POST' || !secret || secret.length < 32 || !(await sameSecret(req.headers.get('x-backup-secret') ?? '', secret))) {
    return reply({ error: 'forbidden' }, 401);
  }
  const body = await req.json().catch(() => ({}));
  const { data, error } =
    typeof body?.table === 'string'
      ? await supabase.rpc('backup_rows', { p_table: body.table, p_offset: Number(body.offset) || 0, p_limit: Number(body.limit) || 5000 })
      : await supabase.rpc('backup_tables');
  if (error) {
    console.error('backup', error);
    return reply({ error: 'unavailable' }, 503);
  }
  return reply(typeof body?.table === 'string' ? { rows: data } : { tables: data });
});
