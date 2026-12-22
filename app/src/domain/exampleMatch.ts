// Chooses, among the sentences of Tatoeba, one where the word has the meaning the user studies:
// its translation must contain one of the word's translations. "Blunt" saved as "diretto" gets
// "He's very blunt" (È molto diretto) and not "The scissors are blunt" (Le forbici sono spuntate).
// Pure functions.

import { highlightTerms } from './highlight';
import type { LanguageCode } from './languages';
import { removeAccents, splitSlashOptions, stripLeadingWord } from './text';

/** Infinitive endings: conjugated forms change them ("correre" -> "corro", "laufen" -> "läuft"). */
const INFINITIVE: Partial<Record<LanguageCode, RegExp>> = {
  it: /(?:ar|er|ir|or|ur)(?:e|si|mi|ti|ci|vi)$/,
  es: /(?:ar|er|ir)(?:se)?$/,
  fr: /(?:er|ir|re|oir)$/,
  de: /(?:e?n)$/,
};
const MIN_ROOT = 4;
/** Letters a conjugated form may add to the root. */
const MAX_ENDING = 6;

/** The part of a one-word verb that stays in its forms, or null (not a verb, or too short). */
function verbRoot(meaning: string, language: LanguageCode): string | null {
  const word = removeAccents(stripLeadingWord(meaning.trim(), language));
  // German nouns are capitalised: "Garten" is not a verb
  if (/\s/.test(word) || (language === 'de' && word[0] !== word[0]?.toLowerCase())) return null;
  const root = word.toLowerCase().replace(INFINITIVE[language] ?? /$^/, '');
  return root !== word.toLowerCase() && root.length >= MIN_ROOT ? root : null;
}

/** Whether `text` contains one of the meanings, also in another form. */
export function mentionsMeaning(text: string, meanings: readonly string[], language: LanguageCode): boolean {
  const options = meanings.flatMap(splitSlashOptions);
  if (highlightTerms(text, options, language).some((part) => part.bold)) return true;
  const roots = options.map((option) => verbRoot(option, language)).filter((root): root is string => root !== null);
  if (roots.length === 0) return false;
  const tokens = removeAccents(text.toLowerCase()).match(/\p{L}+/gu) ?? [];
  return tokens.some((token) => roots.some((root) => token.startsWith(root) && token.length <= root.length + MAX_ENDING));
}

/** The first sentence with the right meaning, and the translation that shows it; null = none. */
export function sentenceForMeanings<T extends { text: string; translations: string[] }>(
  sentences: readonly T[],
  meanings: readonly string[],
  language: LanguageCode
): { text: string; translation: string } | null {
  for (const sentence of sentences) {
    const translation = sentence.translations.find((text) => mentionsMeaning(text, meanings, language));
    if (translation) return { text: sentence.text, translation };
  }
  return null;
}
