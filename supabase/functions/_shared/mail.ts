// Mails to the team, from the Gmail address of the app (secrets SMTP_USER, SMTP_PASS, FEEDBACK_TO).

import nodemailer from 'npm:nodemailer@6.10.1';

const user = Deno.env.get('SMTP_USER');
const pass = Deno.env.get('SMTP_PASS');

/** False when the secrets are missing: nothing can be sent. */
export const mailConfigured = !!user && !!pass;

export async function sendToTeam(subject: string, html: string): Promise<void> {
  const transport = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass } });
  await transport.sendMail({ from: `Echo feedback <${user}>`, to: Deno.env.get('FEEDBACK_TO') || user, subject, html });
}

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}
