// feedback-mail: mails a new feedback to the team, once.
//
//   POST /functions/v1/feedback-mail   (with the user's session)
//   { "id": "<id given by submit_feedback>" }
//   → { "ok": true } | { "ok": false, "error": "..." }
//
// The app calls it right after submit_feedback. The feedback is already saved: if the mail
// can't leave (no network, secrets missing) nothing is lost, it stays in the table.
// Only the sender of a feedback can have it mailed, and only once (mailed_at).
//
// Secrets (Project Settings > Edge Functions > Secrets, or `npx supabase secrets set`):
//   SMTP_USER    the Gmail address that sends (echowordkeeper@gmail.com)
//   SMTP_PASS    its app password (Google account > Security > App passwords), never in the code
//   FEEDBACK_TO  where the mails go (optional, default SMTP_USER)

import { createClient } from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};

function reply(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });
}

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

/** Screenshots can be opened from the mail for a week (then from the dashboard). */
const LINK_SECONDS = 7 * 24 * 60 * 60;

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}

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
  const id = typeof body?.id === 'string' ? body.id : '';
  const { data: row } = await supabase.from('feedback').select('*').eq('id', id).maybeSingle();
  if (!row || row.user_id !== auth.user.id) return reply({ ok: false, error: 'not_found' }, 404);
  if (row.mailed_at) return reply({ ok: true, already: true });

  const user = Deno.env.get('SMTP_USER');
  const pass = Deno.env.get('SMTP_PASS');
  if (!user || !pass) return reply({ ok: false, error: 'not_configured' }, 503);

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

  try {
    const transport = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass } });
    await transport.sendMail({
      from: `Echo feedback <${user}>`,
      to: Deno.env.get('FEEDBACK_TO') || user,
      subject: `Feedback ${stars} da ${who}`,
      html,
    });
  } catch (error) {
    console.error('send feedback mail', error);
    return reply({ ok: false, error: 'mail_failed' }, 502);
  }

  await supabase.from('feedback').update({ mailed_at: new Date().toISOString() }).eq('id', row.id);
  return reply({ ok: true });
});
