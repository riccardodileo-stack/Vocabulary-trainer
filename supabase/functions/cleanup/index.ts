// cleanup: called every night by pg_cron (migrations/20261220210000_cleanup.sql).
//
//   POST /functions/v1/cleanup   header x-cleanup-secret: <CLEANUP_SECRET>
//   → { "ok": true, "guests": 2, "files": 5, "errors": 0 }
//
// 1. cleanup_guests(): guest accounts with no activity for a month.
// 2. orphan_files(): photos and screenshots nobody points to (older than a day), deleted from
//    Storage here (the database can't delete files).
// 3. purge_logs(): app errors and job runs older than 90 days.
// 4. project_health(): how full the free plan is, and the reports of the day whose mail did not leave.
// 5. A mail to the team if the app had new errors (table app_errors), a step above failed or point 4
//    has something to say.
// The outcome of every night is a row of job_runs: pg_cron only knows that the call left.
// Public (no user session), but without the secret it answers 401 and does nothing.

import { supabase } from '../_shared/admin.ts';
import { escapeHtml, mailConfigured, sendToTeam } from '../_shared/mail.ts';

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

/** The free plan holds 500 MB of database and 1 GB of files: a warning well before. */
const DATABASE_WARNING_MB = 350;
const FILES_WARNING_MB = 700;
/** Files deleted in a night: 10 rounds of 1000. */
const FILE_ROUNDS = 10;

type Health = { database_mb: number; files_mb: number; not_mailed: number };

function healthNotes(health: Health | null): string[] {
  if (!health) return [];
  return [
    health.database_mb >= DATABASE_WARNING_MB ? `Il database occupa ${health.database_mb} MB: il piano gratuito ne ha 500, poi si blocca.` : '',
    health.files_mb >= FILES_WARNING_MB ? `Foto e screenshot occupano ${health.files_mb} MB: il piano gratuito ne ha 1000.` : '',
    health.not_mailed > 0 ? `${health.not_mailed} tra feedback e segnalazioni di oggi senza mail: guardale in Table Editor (feedback, reports, content_reports).` : '',
  ].filter(Boolean);
}

type AppError = {
  id: string;
  message: string;
  place: string;
  fatal: boolean;
  count: number;
  context: Record<string, string | null>;
};

function errorsHtml(errors: AppError[]): string {
  const items = errors.map(
    (error) =>
      `<li style="margin-bottom:12px"><b>${escapeHtml(error.message)}</b><br>${escapeHtml(error.place || '?')} · ${error.count} volte${
        error.fatal ? ' · ha bloccato l’app' : ''
      }<br><span style="color:#888">App ${escapeHtml(error.context.appVersion ?? '?')} · ${escapeHtml(error.context.platform ?? '?')} ${escapeHtml(
        error.context.osVersion ?? ''
      )} · aggiornamento ${escapeHtml(error.context.update ?? '?')}</span></li>`
  );
  return `<p>Errori nuovi sui telefoni degli utenti:</p><ul>${items.join('')}</ul>
    <p style="color:#888;font-size:12px">I dettagli tecnici sono in Table Editor → app_errors.</p>`;
}

Deno.serve(async (req) => {
  const secret = Deno.env.get('CLEANUP_SECRET');
  if (!secret || req.headers.get('x-cleanup-secret') !== secret) {
    return reply({ ok: false, error: 'forbidden' }, 401);
  }
  const problems: string[] = [];
  const failed = (step: string, error: unknown) => {
    console.error(step, error);
    problems.push(`${step}: ${(error as { message?: string })?.message ?? String(error)}`);
  };

  const { data: guests, error: guestError } = await supabase.rpc('cleanup_guests');
  if (guestError) failed('cleanup_guests', guestError);

  let removed = 0;
  for (let round = 0; round < FILE_ROUNDS; round += 1) {
    const { data: files, error: filesError } = await supabase.rpc('orphan_files', { p_limit: 1000 });
    if (filesError) failed('orphan_files', filesError);
    const byBucket = new Map<string, string[]>();
    for (const file of (files ?? []) as { bucket: string; path: string }[]) {
      byBucket.set(file.bucket, [...(byBucket.get(file.bucket) ?? []), file.path]);
    }
    let gone = 0;
    for (const [bucket, paths] of byBucket) {
      for (let i = 0; i < paths.length; i += 100) {
        const { data, error } = await supabase.storage.from(bucket).remove(paths.slice(i, i + 100));
        if (error) failed(`remove ${bucket}`, error);
        gone += data?.length ?? 0;
      }
    }
    removed += gone;
    // The last ones, or files that can't be removed: tomorrow
    if ((files ?? []).length < 1000 || gone === 0) break;
  }

  const { error: purgeError } = await supabase.rpc('purge_logs');
  if (purgeError) failed('purge_logs', purgeError);

  // The new errors of the app, the most frequent first (20 in a mail at most)
  const { data: errors, error: errorsError } = await supabase
    .from('app_errors')
    .select('id, message, place, fatal, count, context')
    .is('mailed_at', null)
    .order('count', { ascending: false })
    .limit(20);
  if (errorsError) failed('app_errors', errorsError);
  const fresh = (errors ?? []) as AppError[];

  const { data: health, error: healthError } = await supabase.rpc('project_health');
  if (healthError) failed('project_health', healthError);
  const notes = healthNotes(health as Health | null);

  if (mailConfigured && (fresh.length > 0 || problems.length > 0 || notes.length > 0)) {
    try {
      const subject = [
        problems.length > 0 ? 'pulizia notturna non riuscita' : '',
        fresh.length > 0 ? `${fresh.length} ${fresh.length === 1 ? 'errore nuovo' : 'errori nuovi'} nell'app` : '',
        notes.length > 0 ? 'da controllare sul server' : '',
      ].filter(Boolean);
      await sendToTeam(
        `Echo: ${subject.join(', ')}`,
        (problems.length > 0 ? `<p>Pulizia notturna, passi non riusciti:</p><ul>${problems.map((text) => `<li>${escapeHtml(text)}</li>`).join('')}</ul>` : '') +
          (notes.length > 0 ? `<ul>${notes.map((text) => `<li>${escapeHtml(text)}</li>`).join('')}</ul>` : '') +
          (fresh.length > 0 ? errorsHtml(fresh) : '')
      );
      if (fresh.length > 0) {
        await supabase.from('app_errors').update({ mailed_at: new Date().toISOString() }).in('id', fresh.map((error) => error.id));
      }
    } catch (error) {
      failed('mail', error);
    }
  }

  const details = { guests: guests ?? 0, files: removed, errors: fresh.length, problems, health };
  const { error: logError } = await supabase.from('job_runs').insert({ job: 'cleanup', ok: problems.length === 0, details });
  if (logError) console.error('job_runs', logError);
  console.log(`cleanup: ${details.guests} guests, ${removed} files, ${fresh.length} new errors, ${problems.length} problems`);
  return reply({ ok: problems.length === 0, ...details });
});
