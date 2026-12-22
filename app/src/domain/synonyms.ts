// Other right translations of a word, from the dictionaries (services/synonyms.ts): when a
// written answer isn't among the word's translations but is among these, the quiz offers to add it.
// Pure functions.

import type { LanguageCode } from './languages';
import { evaluateAnswer, normalizeText, removeAccents, splitSlashOptions } from './text';

/** Without accents, for an answer that only misses them. */
const plain = (text: string) => removeAccents(normalizeText(text));

/**
 * The dictionary's spelling of the answer, if it is one of the `synonyms` and not yet one of the
 * word's own translations; null otherwise. Articles, case and accents don't matter, but typos do:
 * a wrong spelling must not end up in the vocabulary.
 */
export function matchingSynonym(
  given: string,
  synonyms: readonly string[],
  own: readonly string[],
  language?: LanguageCode
): string | null {
  const answer = given.trim();
  if (!answer || splitSlashOptions(answer).length !== 1) return null;
  const same = (text: string) =>
    evaluateAnswer(answer, [text], language) === 'correct' || evaluateAnswer(plain(answer), [plain(text)], language) === 'correct';
  if (own.flatMap(splitSlashOptions).some(same)) return null;
  return synonyms.flatMap(splitSlashOptions).find(same) ?? null;
}
