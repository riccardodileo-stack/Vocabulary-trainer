// cleanup: called every night by pg_cron (migrations/20261220210000_cleanup.sql).
//
//   POST /functions/v1/cleanup   header x-cleanup-secret: <CLEANUP_SECRET>
//   → { "ok": true, "guests": 2, "files": 5 }
//
// 1. cleanup_guests(): guest accounts with no activity for a month.
// 2. orphan_files(): photos and screenshots nobody points to (older than a day), deleted from
//    Storage here (the database can't delete files).
// Public (no user session), but without the secret it answers 401 and does nothing.

import { createClient } from 'npm:@supabase/supabase-js@2';

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

Deno.serve(async (req) => {
  const secret = Deno.env.get('CLEANUP_SECRET');
  if (!secret || req.headers.get('x-cleanup-secret') !== secret) {
    return reply({ ok: false, error: 'forbidden' }, 401);
  }

  const { data: guests, error: guestError } = await supabase.rpc('cleanup_guests');
  if (guestError) console.error('cleanup_guests', guestError);

  const { data: files, error: filesError } = await supabase.rpc('orphan_files', { p_limit: 1000 });
  if (filesError) console.error('orphan_files', filesError);

  let removed = 0;
  const byBucket = new Map<string, string[]>();
  for (const file of (files ?? []) as { bucket: string; path: string }[]) {
    byBucket.set(file.bucket, [...(byBucket.get(file.bucket) ?? []), file.path]);
  }
  for (const [bucket, paths] of byBucket) {
    for (let i = 0; i < paths.length; i += 100) {
      const { data, error } = await supabase.storage.from(bucket).remove(paths.slice(i, i + 100));
      if (error) console.error('remove', bucket, error);
      removed += data?.length ?? 0;
    }
  }
  console.log(`cleanup: ${guests ?? 0} guests, ${removed} files`);
  return reply({ ok: true, guests: guests ?? 0, files: removed });
});
