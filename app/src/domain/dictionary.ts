// Reads the answers of our dictionary (tables dictionary_* on the server, made from Wiktionary by
// design/word-data): the meanings of a word grouped by sense and its kind. Pure functions; the
// calls are in services/dictionary.ts.

import { isPartOfSpeech, type PartOfSpeech } from './partOfSpeech';
import { foldForModel } from './topicClassifier';
import { isTopicId, type TopicId } from './topics';
import { MAX_SENSE_GROUPS, type SenseGroup } from './wiktionarySenses';

/** One sense, as the server sends it. */
export type DictionaryRow = {
  pos: string;
  /** What the sense means, in English; '' or a label like "(medicine)" for the other languages. */
  gloss: string;
  popularity: number;
  topics: string[];
  /** The words of this sense in the studied language. */
  words: string[] | null;
  /** Its words in the native language; null = none (the row still says the kind of word). */
  translations: string[] | null;
};

/** A sense with the categories the dictionary gives it. */
export type DictionaryGroup = SenseGroup & { topics: TopicId[] };

/** Translations shown for a sense at most. */
const MAX_TRANSLATIONS = 4;

/** The form in which two spellings are the same word: as dictionary_key on the server. */
export function dictionaryKey(text: string): string {
  return foldForModel(text).replace(/^to /, '');
}

const kindOf = (row: DictionaryRow): PartOfSpeech => (isPartOfSpeech(row.pos) ? row.pos : 'other');

/**
 * The senses to show, the most common first. A sense that adds nothing to those before it (same
 * kind, no new translation) is left out: the same meaning often comes from two pages.
 */
export function groupsOf(rows: readonly DictionaryRow[]): DictionaryGroup[] {
  const groups: DictionaryGroup[] = [];
  const seen = new Map<PartOfSpeech, Set<string>>();
  for (const row of [...rows].sort((a, b) => b.popularity - a.popularity)) {
    const translations = [...new Set(row.translations ?? [])].slice(0, MAX_TRANSLATIONS);
    const partOfSpeech = kindOf(row);
    const known = seen.get(partOfSpeech) ?? new Set<string>();
    if (translations.length === 0 || translations.every((text) => known.has(dictionaryKey(text)))) continue;
    translations.forEach((text) => known.add(dictionaryKey(text)));
    seen.set(partOfSpeech, known);
    groups.push({ partOfSpeech, gloss: row.gloss, translations, popularity: row.popularity, topics: row.topics.filter(isTopicId) });
    if (groups.length === MAX_SENSE_GROUPS) break;
  }
  return groups;
}

/** The kinds a word can be, the most common first (empty = not in the dictionary). */
export function kindsOf(rows: readonly DictionaryRow[]): PartOfSpeech[] {
  return [...new Set([...rows].sort((a, b) => b.popularity - a.popularity).map(kindOf))];
}
