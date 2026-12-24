// finish-round: the end of a challenge round, with the written answers checked HERE.
//
//   POST /functions/v1/finish-round   (with the user's session)
//   { "challenge": "<id>", "n": 2, "native": "it",
//     "answers": [{ "given": "casa", "example": true }, { "pick": "house" }, …] }
//   → { "ok": true, "correct": 7, "time_ms": 41200, "answers": [{ "correct": true, "given": "casa" }, …] }
//   → { "ok": false, "error": "not_your_turn" | "invalid_round" | "invalid_answers" | "too_fast" | … }
//
// Before, the app said whether each written answer was right: a changed app could cheat. Now the
// same tolerant check of the app (accents, articles, typos, ./_shared/app/text.ts) runs here on
// the questions saved on the server; multiple choice is checked by the database as before
// (finish_challenge_round_as). `native` is the player's native language: with the built-in list
// the answers are in it (never the studied language itself, see answerLanguage below).

import { supabase } from '../_shared/admin.ts';
import { isKnownWord } from '../_shared/app/knownWords.ts';
import { evaluateAnswer, splitSlashOptions } from '../_shared/app/text.ts';
import type { LanguageCode } from '../_shared/app/types.ts';
import { WORD_BANK } from '../_shared/app/wordBank.ts';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};
const LANGUAGES: LanguageCode[] = ['en', 'it', 'es', 'fr', 'de'];
const BANK = new Map(WORD_BANK.map((entry) => [entry.id, entry]));

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });
}

/** At most `max` bytes: the database counts those ("è" is 2, an emoji 4) and refuses the whole round. */
function cutBytes(text: string, max: number): string {
  let used = 0;
  let result = '';
  for (const letter of text.slice(0, max)) {
    used += new TextEncoder().encode(letter).length;
    if (used > max) break;
    result += letter;
  }
  return result;
}

type Settings = { words?: string; source?: LanguageCode; target?: LanguageCode };
type Question = { bank?: string; term?: string; meanings?: string[]; options?: string[] };

/** Same rule as the app (domain/challenge.ts answerLanguageFor). */
function answerLanguage(settings: Settings, native: LanguageCode): LanguageCode {
  if (settings.words === 'dictionaries' && settings.target) return settings.target;
  if (native !== settings.source) return native;
  return settings.source === 'en' ? 'it' : 'en';
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return reply({ ok: false, error: 'bad_request' }, 405);

  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: auth } = await supabase.auth.getUser(token);
  if (!auth?.user) return reply({ ok: false, error: 'not_signed_in' }, 401);

  const body = await req.json().catch(() => null);
  const challenge = typeof body?.challenge === 'string' ? body.challenge : '';
  const n = Number.isInteger(body?.n) ? body.n : -1;
  const native = LANGUAGES.includes(body?.native) ? (body.native as LanguageCode) : null;
  const answers = Array.isArray(body?.answers) ? body.answers : null;
  if (!challenge || n < 1 || !native || !answers || answers.length > 50) {
    return reply({ ok: false, error: 'invalid_answers' }, 400);
  }

  // The questions as saved by whoever created the round (the database checks again that it's
  // this player's turn on this round)
  const [{ data: c }, { data: round }] = await Promise.all([
    supabase.from('challenges').select('settings, challenger, opponent').eq('id', challenge).maybeSingle(),
    supabase.from('challenge_rounds').select('questions').eq('challenge_id', challenge).eq('n', n).maybeSingle(),
  ]);
  if (!c || !round || (c.challenger !== auth.user.id && c.opponent !== auth.user.id)) {
    return reply({ ok: false, error: 'invalid_round' }, 400);
  }
  const settings = (c.settings ?? {}) as Settings;
  const questions = (round.questions ?? []) as Question[];
  if (answers.length !== questions.length) return reply({ ok: false, error: 'invalid_answers' }, 400);
  const language = answerLanguage(settings, native);

  const checked = questions.map((question, i) => {
    const answer = answers[i] && typeof answers[i] === 'object' ? answers[i] : {};
    const given = typeof answer.given === 'string' ? cutBytes(answer.given, 200) : '';
    const out: Record<string, unknown> = { given, example: answer.example === true };
    if (Array.isArray(question.options)) {
      // Multiple choice: the database compares the option picked
      if (typeof answer.pick === 'string') out.pick = answer.pick.slice(0, 200);
      out.correct = false;
      return out;
    }
    const accepted = question.bank
      ? splitSlashOptions(BANK.get(question.bank)?.text[language] ?? '')
      : (question.meanings ?? []).filter((meaning) => typeof meaning === 'string');
    out.correct =
      given.trim() !== '' &&
      accepted.length > 0 &&
      evaluateAnswer(given, accepted, language, (word) => isKnownWord(word, language)) !== 'wrong';
    return out;
  });

  const { data, error } = await supabase.rpc('finish_challenge_round_as', {
    p_user: auth.user.id,
    p_challenge: challenge,
    p_n: n,
    p_answers: checked,
  });
  if (error) {
    const code = ['not_your_turn', 'invalid_round', 'invalid_answers', 'too_fast'].find((name) => error.message.includes(name));
    if (!code) console.error('finish_challenge_round_as', error);
    return reply({ ok: false, error: code ?? 'unavailable' }, code ? 400 : 503);
  }
  return reply({ ok: true, ...(data as Record<string, unknown>) });
});
