// What to say when the server refuses something about a challenge.

import { accountProblem } from '@/domain/account';
import type { Translations } from '@/i18n/en';

const codeOf = (error: unknown) => String((error as { message?: unknown } | null)?.message ?? '');

/** The turn, the round or the challenge are no longer as the phone knows them: it has to be read again. */
export function isOutOfDate(error: unknown): boolean {
  return /not_your_turn|invalid_round|not_active|not_found/.test(codeOf(error));
}

export function challengeProblem(t: Translations, error: unknown): string {
  const code = codeOf(error);
  const known = (['already_playing', 'too_many', 'not_friends', 'no_tokens'] as const).find((name) => code.includes(name));
  if (known) return t.challenges.errors[known];
  if (code.includes('not_found')) return t.challenges.errors.gone;
  if (isOutOfDate(error)) return t.challenges.errors.notYourTurn;
  return t.account.problems[accountProblem(error)];
}
