// Chooses, among the sentences with a word (ours or of Tatoeba), one where the word has the meaning the user studies:
// its translation must contain one of the word's translations. "Blunt" saved as "diretto" gets
// "He's very blunt" (È molto diretto) and not "The scissors are blunt" (Le forbici sono spuntate).
// Pure functions.

import { splitCredit } from './exampleCredit';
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

/** A sentence in the studied language and the same one in the native language, also in more ways. */
export type ParallelSentence = { text: string; translations: string[] };

/** Endings that make another form of the same word, by language (texts without accents). */
const ENDINGS: Record<LanguageCode, RegExp> = {
  en: /^(?:s|es|d|ed|ing)$/,
  it: /^(?:e|i|h[ei])$/,
  es: /^(?:s|es)$/,
  fr: /^(?:s|x|e|es)$/,
  de: /^(?:e|n|en|er|es|s|em|ern|st|t)$/,
};
/** The last vowel changes with gender and number: rosso, rossa, rossi, rosse. */
const LAST_VOWEL: Partial<Record<LanguageCode, RegExp>> = { it: /^h?[aeio]$/, es: /^[aeo]s?$/ };

/**
 * Whether a word of a sentence is the word looked for. Stricter than the bold of highlight.ts, that
 * looks at sentences already right: here "car" must not find "care", nor "pane" find "panna".
 */
function isSameWord(token: string, word: string, language: LanguageCode): boolean {
  if (token === word) return true;
  if (token.startsWith(word) && ENDINGS[language].test(token.slice(word.length))) return true;
  const root = verbRoot(word, language);
  if (root && token.startsWith(root) && token.length <= root.length + MAX_ENDING) return true;
  const stem = word.slice(0, -1);
  const last = word[word.length - 1];
  if (stem.length < 2 || !token.startsWith(stem)) return false;
  const ending = token.slice(stem.length);
  if (language === 'en') {
    if (last === 'y') return ending === 'ies' || ending === 'ied';
    // make -> making; run -> running
    return (last === 'e' && ending === 'ing') || (ending.startsWith(last + last) && /^(?:ed|ing)$/.test(ending.slice(2)));
  }
  return !!LAST_VOWEL[language]?.test(ending) && /[aeio]/.test(last);
}

/** The words of a text, lower case and without accents; "l'acqua" is two. */
const wordsIn = (text: string): string[] => removeAccents(splitCredit(text).text.toLowerCase()).match(/\p{L}+/gu) ?? [];

/** Whether the word itself is in the sentence, also in another form (all its words, in a row). */
export function mentionsTerm(text: string, term: string, language: LanguageCode): boolean {
  const tokens = wordsIn(text);
  const words = wordsIn(stripLeadingWord(term.trim(), language));
  if (words.length === 0) return false;
  return tokens.some((_, start) => words.every((word, k) => tokens[start + k] !== undefined && isSameWord(tokens[start + k], word, language)));
}

/** Whether the word is there exactly as written: those sentences come first. */
export function mentionsExactly(text: string, term: string, language: LanguageCode): boolean {
  return ` ${wordsIn(text).join(' ')} `.includes(` ${wordsIn(stripLeadingWord(term.trim(), language)).join(' ')} `);
}

/** The first sentence with the right meaning, and the translation that shows it; null = none. */
export function sentenceForMeanings<T extends ParallelSentence>(
  sentences: readonly T[],
  meanings: readonly string[],
  language: LanguageCode
): { text: string; translation: string } | null {
  for (const sentence of sentences) {
    const translation = sentence.translations.find((text) => mentionsMeaning(splitCredit(text).text, meanings, language));
    if (translation) return { text: sentence.text, translation };
  }
  return null;
}

/** The sentences to offer: first those with the meanings written so far, then the others. */
export function orderByMeaning(
  sentences: readonly ParallelSentence[],
  meanings: readonly string[],
  language: LanguageCode
): { text: string; translation: string }[] {
  const right: { text: string; translation: string }[] = [];
  const others: { text: string; translation: string }[] = [];
  for (const sentence of sentences) {
    const match = sentenceForMeanings([sentence], meanings, language);
    if (match) right.push(match);
    else if (sentence.translations[0]) others.push({ text: sentence.text, translation: sentence.translations[0] });
  }
  return [...right, ...others];
}

/** Letters of a word sent to the server, that looks for the words starting like this. */
const SEARCH_ROOT = 4;

/**
 * What to look for in our sentences on the server: for each word of the term, how its forms begin
 * ("to carry on" -> ["carr", "on"], "correre" -> ["corr"]). The server's answer is wide:
 * mentionsTerm then keeps the right ones.
 */
export function searchRoots(term: string, language: LanguageCode): string[] {
  const words = removeAccents(stripLeadingWord(term.trim().toLowerCase(), language)).match(/\p{L}+/gu) ?? [];
  if (words.length === 1) return [verbRoot(words[0], language) ?? cutEnd(words[0])];
  return words.slice(0, 6).map(cutEnd);
}

/** Without the last letter, that changes in other forms, when enough letters remain. */
const cutEnd = (word: string) => (word.length > SEARCH_ROOT ? word.slice(0, -1) : word);
