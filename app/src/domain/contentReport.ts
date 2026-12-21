// Reporting wrong content seen in a quiz (components/ContentReportSheet.tsx). Words the user wrote
// themselves are corrected by the user; words of the built-in list (daily words, first words)
// and of the challenges are reported to the team (services/safety.ts reportContent).

import type { BankEntry } from '../content/wordBank';
import { normalizeText, splitSlashOptions } from './text';
import { meaningsToText, type Word } from './word';

export type ContentReason = 'translation' | 'my_answer' | 'example' | 'spelling';

export const CONTENT_REASONS: ContentReason[] = ['translation', 'my_answer', 'example', 'spelling'];

/** What was asked, as shown to the user. */
export type ContentItem = {
  sourceLang: Word['sourceLang'];
  targetLang: Word['targetLang'];
  term: string;
  /** The translations shown, "a / b". */
  translation: string;
  /** What the user answered (empty = skipped or not a written answer). */
  given?: string;
  /** The example sentence shown, if any. */
  example?: string;
  /** 'bank' = built-in list, 'challenge' = a word of a challenge round, 'own' = written by the user. */
  origin: 'bank' | 'challenge' | 'own';
  bankId?: string;
  /** The word in the user's dictionary (own words: "Correct the word" opens it). */
  wordId?: string;
};

/** The words of a round to choose from: the wrong ones first, then in the order they were asked. */
export function orderForReport(items: ContentItem[]): ContentItem[] {
  return [...items.filter((item) => !!item.given?.trim()), ...items.filter((item) => !item.given?.trim())];
}

/**
 * The built-in list entry a dictionary word comes from (added from the daily words or the
 * first words), if any: same studied word and at least one of its translations.
 */
export function bankEntryOfWord(
  word: Pick<Word, 'sourceLang' | 'targetLang' | 'term'> & { meanings: { text: string }[] },
  bank: BankEntry[]
): BankEntry | undefined {
  const term = normalizeText(word.term);
  const meanings = new Set(word.meanings.map((meaning) => normalizeText(meaning.text)));
  return bank.find(
    (entry) =>
      splitSlashOptions(entry.text[word.sourceLang] ?? '').some((text) => normalizeText(text) === term) &&
      splitSlashOptions(entry.text[word.targetLang] ?? '').some((text) => meanings.has(normalizeText(text)))
  );
}

/**
 * What "Report a problem" shows for a word asked in an exercise (written quiz, multiple choice):
 * a word of the built-in list is reported to the team, an own word is corrected by the user.
 * `given` = the wrong answer, if any.
 */
export function contentItemOfWord(word: Word, bank: BankEntry[], given?: string): ContentItem {
  const entry = bankEntryOfWord(word, bank);
  return {
    sourceLang: word.sourceLang,
    targetLang: word.targetLang,
    term: word.term,
    translation: meaningsToText(word),
    given: given?.trim() || undefined,
    example: word.meanings.flatMap((meaning) => meaning.examples)[0],
    origin: entry ? 'bank' : 'own',
    bankId: entry?.id,
    wordId: word.id,
  };
}

/** Reasons that make sense for this item: "my answer was right" needs an answer, "example" an example. */
export function reasonsFor(item: ContentItem): ContentReason[] {
  return CONTENT_REASONS.filter(
    (reason) => (reason !== 'my_answer' || !!item.given?.trim()) && (reason !== 'example' || !!item.example?.trim())
  );
}
