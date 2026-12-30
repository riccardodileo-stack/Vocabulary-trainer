// feedback-mail: mails a new feedback, or a new report about a user, to the team, once.
//
//   POST /functions/v1/feedback-mail   (with the user's session)
//   { "id": "<id given by submit_feedback>" }   a feedback
//   { "report": "<id given by report_user>" }   a report (nickname, photo, dictionary, behaviour)
//   { "content": "<id given by report_content>" } wrong content in a quiz (translation, example…)
//   → { "ok": true } | { "ok": false, "error": "..." }
//
// The app calls it right after submit_feedback. The feedback is already saved: if the mail
// can't leave (no network, secrets missing) nothing is lost, it stays in the table.
// Only the sender of a feedback can have it mailed, and only once (mailed_at). At most MAILS_A_DAY go out
// in a day, all users together: the same Gmail address sends the login codes, and a few fake accounts
// could use up its daily quota. The ones left out stay in the tables; the nightly mail says how many.
//
// Secrets (Project Settings > Edge Functions > Secrets, or `npx supabase secrets set`):
//   SMTP_USER    the Gmail address that sends (echowordkeeper@gmail.com)
//   SMTP_PASS    its app password (Google account > Security > App passwords), never in the code
//   FEEDBACK_TO  where the mails go (optional, default SMTP_USER)

import { supabase } from '../_shared/admin.ts';
import { escapeHtml, mailConfigured, sendToTeam as send } from '../_shared/mail.ts';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};

function reply(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });
}

/** Gmail lets about 500 leave in a day: most are kept for the login codes. */
const MAILS_A_DAY = 100;

type Table = 'feedback' | 'reports' | 'content_reports';

/**
 * Takes the turn of a mail by writing mailed_at before sending: two calls at once send one mail.
 * 'full': enough mails for today.
 */
async function takeTurn(table: Table, id: string): Promise<'mine' | 'already' | 'full'> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const counts = await Promise.all(
    (['feedback', 'reports', 'content_reports'] as const).map((name) =>
      supabase.from(name).select('id', { count: 'exact', head: true }).gt('mailed_at', since)
    )
  );
  if (counts.reduce((sum, { count }) => sum + (count ?? 0), 0) >= MAILS_A_DAY) return 'full';
  const { data } = await supabase.from(table).update({ mailed_at: new Date().toISOString() }).eq('id', id).is('mailed_at', null).select('id');
  return data && data.length > 0 ? 'mine' : 'already';
}

/** The mail did not leave: it can be tried again. */
async function giveBackTurn(table: Table, id: string): Promise<void> {
  await supabase.from(table).update({ mailed_at: null }).eq('id', id);
}

/** Screenshots can be opened from the mail for a week (then from the dashboard). */
const LINK_SECONDS = 7 * 24 * 60 * 60;

function block(title: string, text: string | null): string {
  return text ? `<h3 style="margin:16px 0 4px">${title}</h3><p style="white-space:pre-wrap;margin:0">${escapeHtml(text)}</p>` : '';
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return reply({ ok: false, error: 'bad_request' }, 405);

  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: auth } = await supabase.auth.getUser(token);
  if (!auth?.user) return reply({ ok: false, error: 'not_signed_in' }, 401);

  const body = await req.json().catch(() => null);

  // A report: the team must look at it soon (the stores ask for an answer within a day)
  if (typeof body?.report === 'string') {
    const { data: report } = await supabase.from('reports').select('*').eq('id', body.report).maybeSingle();
    if (!report || report.reporter !== auth.user.id) return reply({ ok: false, error: 'not_found' }, 404);
    if (report.mailed_at) return reply({ ok: true, already: true });
    if (!mailConfigured) return reply({ ok: false, error: 'not_configured' }, 503);
    const { data: by } = await supabase.from('profiles').select('nickname').eq('id', report.reporter).maybeSingle();
    const reasons: Record<string, string> = { nickname: 'Nick', photo: 'Foto', dictionary: 'Dizionario', behaviour: 'Comportamento', other: 'Altro' };
    const html = `
      <p><b>Segnalazione: ${escapeHtml(reasons[report.reason] ?? report.reason)}</b></p>
      <p>Segnalato: <b>@${escapeHtml(report.reported_nickname ?? '?')}</b> (id ${report.reported})<br>
      Da: @${escapeHtml(by?.nickname ?? '?')}</p>
      ${block('Dettagli', report.details)}
      <p style="color:#888;font-size:12px;margin-top:24px">
        Da gestire in Table Editor → reports (status open → closed). Per rimuovere un contenuto: cambiare il nick,
        togliere la foto o eliminare l'utente da Authentication → Users.<br>${report.created_at} · id ${report.id}
      </p>`;
    const turn = await takeTurn('reports', report.id);
    if (turn !== 'mine') return reply({ ok: true, [turn]: true });
    try {
      await send(`Segnalazione: @${report.reported_nickname ?? '?'} (${reasons[report.reason] ?? report.reason})`, html);
    } catch (error) {
      console.error('send report mail', error);
      await giveBackTurn('reports', report.id);
      return reply({ ok: false, error: 'mail_failed' }, 502);
    }
    return reply({ ok: true });
  }

  // Wrong content in a quiz: the team fixes the built-in list (or the data of the challenges)
  if (typeof body?.content === 'string') {
    const { data: item } = await supabase.from('content_reports').select('*').eq('id', body.content).maybeSingle();
    if (!item || item.reporter !== auth.user.id) return reply({ ok: false, error: 'not_found' }, 404);
    if (item.mailed_at) return reply({ ok: true, already: true });
    if (!mailConfigured) return reply({ ok: false, error: 'not_configured' }, 503);
    const reasons: Record<string, string> = {
      translation: 'Traduzione sbagliata',
      my_answer: 'La mia risposta era giusta',
      example: "Frase d'esempio sbagliata",
      spelling: 'Errore di scrittura',
    };
    const origins: Record<string, string> = { bank: 'lista integrata', challenge: 'sfida' };
    const reason = reasons[item.reason] ?? item.reason;
    const html = `
      <p><b>${escapeHtml(reason)}</b> · ${escapeHtml(origins[item.origin] ?? item.origin)}${item.bank_id ? ` (id <code>${escapeHtml(item.bank_id)}</code>)` : ''}</p>
      <p>${escapeHtml(item.source_lang)} → ${escapeHtml(item.target_lang)}: <b>${escapeHtml(item.term)}</b>${item.translation ? ` → ${escapeHtml(item.translation)}` : ''}</p>
      ${block('Risposta data', item.given)}
      ${block('Esempio mostrato', item.example)}
      ${block('Dettagli', item.details)}
      <p style="color:#888;font-size:12px;margin-top:24px">
        Le parole della lista integrata sono in app/src/content/wordBank.ts. Gestire in Table Editor → content_reports
        (status open → fixed o rejected).<br>${item.created_at} · id ${item.id}
      </p>`;
    const turn = await takeTurn('content_reports', item.id);
    if (turn !== 'mine') return reply({ ok: true, [turn]: true });
    try {
      await send(`Contenuto: ${reason} — ${item.term} (${item.source_lang}→${item.target_lang})`, html);
    } catch (error) {
      console.error('send content mail', error);
      await giveBackTurn('content_reports', item.id);
      return reply({ ok: false, error: 'mail_failed' }, 502);
    }
    return reply({ ok: true });
  }

  const id = typeof body?.id === 'string' ? body.id : '';
  const { data: row } = await supabase.from('feedback').select('*').eq('id', id).maybeSingle();
  if (!row || row.user_id !== auth.user.id) return reply({ ok: false, error: 'not_found' }, 404);
  if (row.mailed_at) return reply({ ok: true, already: true });

  if (!mailConfigured) return reply({ ok: false, error: 'not_configured' }, 503);

  let screenshot = '';
  if (row.screenshot_path) {
    const { data } = await supabase.storage.from('feedback').createSignedUrl(row.screenshot_path, LINK_SECONDS);
    if (data?.signedUrl) screenshot = `<p><a href="${data.signedUrl}">Apri lo screenshot</a> (link valido 7 giorni)</p>`;
  }
  const stars = row.rating ? '★'.repeat(row.rating) + '☆'.repeat(5 - row.rating) : '–';
  const who = row.nickname ? `@${row.nickname}` : 'utente senza nick';
  const html = `
    <p><b>${escapeHtml(who)}</b> · voto ${stars}</p>
    ${block('Cosa piace', row.liked)}
    ${block('Cosa non piace', row.disliked)}
    ${block('Problemi', row.problems)}
    ${screenshot}
    <p style="color:#888;font-size:12px;margin-top:24px">
      App ${escapeHtml(row.app_version ?? '?')} · ${escapeHtml(row.platform ?? '?')} ${escapeHtml(row.os_version ?? '')} ·
      ${escapeHtml(row.device ?? '?')} · lingua ${escapeHtml(row.ui_language ?? '?')}<br>
      ${row.created_at} · id ${row.id}
    </p>`;

  const turn = await takeTurn('feedback', row.id);
  if (turn !== 'mine') return reply({ ok: true, [turn]: true });
  try {
    await send(`Feedback ${stars} da ${who}`, html);
  } catch (error) {
    console.error('send feedback mail', error);
    await giveBackTurn('feedback', row.id);
    return reply({ ok: false, error: 'mail_failed' }, 502);
  }

  return reply({ ok: true });
});
