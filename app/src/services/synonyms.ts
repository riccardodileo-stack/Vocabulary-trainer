// Other right translations of the words of a written quiz, to recognise an answer that is right
// but not saved with the word (domain/synonyms.ts). From our own list, Wiktionary and MyMemory.
// They are asked for when the round starts, together with the example sentences and with the same
// limit (3 s at most, see prefetchBankExamples); what is late goes on in the background.
// The answers of the two sites stay on the phone for a month (services/netCache.ts).

import { WORD_BANK, type BankEntry } from '@/content/wordBank';
import type { LanguageCode, LanguagePair } from '@/domain/languages';
import { distinctWords, matchingSynonym } from '@/domain/synonyms';
import { isNameClean } from '@/domain/nameFilter';
import { normalizeText, splitSlashOptions } from '@/domain/text';
import { belongsToPair, type Word } from '@/domain/word';

import { BANK_EXAMPLES_TIMEOUT_MS } from './bankExamples';
import { fetchMeanings } from './meanings';
import { fetchSenses, fetchSynonyms } from './wiktionary';

/** Only the first questions are waited for: the others have time to arrive during the quiz. */
export const SYNONYMS_WAITED = 10;
/** Words asked for at the same time (kind to free services). */
const PARALLEL = 4;

/** Requests of this session, by pair and word: the quiz and the check of an answer share them. */
const requests = new Map<string, Promise<string[]>>();

/** Our list by word, one language at a time: read once instead of whole for every word of a quiz. */
const ownWords = new Map<LanguageCode, Map<string, BankEntry[]>>();

function ownEntries(language: LanguageCode): Map<string, BankEntry[]> {
  let byWord = ownWords.get(language);
  if (!byWord) {
    byWord = new Map();
    for (const entry of WORD_BANK) {
      for (const text of new Set(splitSlashOptions(entry.text[language]).map(normalizeText))) {
        byWord.set(text, [...(byWord.get(text) ?? []), entry]);
      }
    }
    ownWords.set(language, byWord);
  }
  return byWord;
}

function ownList({ source, target }: LanguagePair, term: string): string[] {
  return (ownEntries(source).get(normalizeText(term)) ?? []).flatMap((entry) => splitSlashOptions(entry.text[target]));
}

async function load(pair: LanguagePair, term: string): Promise<string[]> {
  const [senses, meanings] = await Promise.allSettled([fetchSenses(pair, term), fetchMeanings(pair, term)]);
  if (senses.status === 'rejected' && meanings.status === 'rejected') {
    // Offline: asked again next time
    requests.delete(keyOf(pair, term));
  }
  return [
    ...ownList(pair, term),
    ...(senses.status === 'fulfilled' ? senses.value.flatMap((group) => group.translations) : []),
    ...(meanings.status === 'fulfilled' ? meanings.value : []),
  ];
}

const keyOf = (pair: LanguagePair, term: string) => `${pair.source}:${pair.target}:${normalizeText(term)}`;

/** The other translations of a word. Never throws. */
function synonymsOf(pair: LanguagePair, term: string): Promise<string[]> {
  const first = splitSlashOptions(term)[0] ?? term;
  const key = keyOf(pair, first);
  let request = requests.get(key);
  if (!request) {
    request = load(pair, first);
    requests.set(key, request);
  }
  return request;
}

/** Asks for the translations of these words; waits for the first ones, `timeoutMs` at most. */
export async function prefetchSynonyms(terms: string[], pair: LanguagePair, timeoutMs = BANK_EXAMPLES_TIMEOUT_MS): Promise<void> {
  if (terms.length === 0) return;
  let next = 0;
  let waiting = Math.min(terms.length, SYNONYMS_WAITED);
  let timer: ReturnType<typeof setTimeout> | undefined;
  await new Promise<void>((resolve) => {
    timer = setTimeout(resolve, timeoutMs);
    const work = async () => {
      while (next < terms.length) {
        const i = next++;
        await synonymsOf(pair, terms[i]);
        if (i < SYNONYMS_WAITED && --waiting === 0) resolve();
      }
    };
    for (let k = 0; k < PARALLEL; k++) void work();
  });
  clearTimeout(timer);
}

/** The translation to offer after a wrong answer, or null. Waits for the dictionaries if needed. */
export async function findSynonym(word: Word, given: string): Promise<string | null> {
  const synonyms = await synonymsOf({ source: word.sourceLang, target: word.targetLang }, word.term);
  return matchingSynonym(given, synonyms, word.meanings.map((meaning) => meaning.text), word.targetLang);
}

/** Shown at most, of each kind: beyond these they are less and less alike. */
const SHOWN = 10;

/** Words of the vocabulary with a translation in common ("big" and "large" = grande): no network needed. */
export function wordsWithSameTranslation(words: readonly Word[], word: Word): Word[] {
  const pair = { source: word.sourceLang, target: word.targetLang };
  const keys = (item: Word) => item.meanings.flatMap((meaning) => splitSlashOptions(meaning.text)).map(normalizeText);
  const own = new Set(keys(word));
  return words.filter((other) => other.id !== word.id && belongsToPair(other, pair) && keys(other).some((key) => own.has(key))).slice(0, SHOWN);
}

export type SynonymsFound = {
  /** Words of the studied language with the same meaning. */
  words: string[];
  /** Other translations, not saved with the word. */
  translations: string[];
};

/** "Look for synonyms" in the page of a word. Throws when nothing could be asked (offline). */
export async function lookUpSynonyms(word: Word): Promise<SynonymsFound> {
  const pair = { source: word.sourceLang, target: word.targetLang };
  const [words, translations] = await Promise.allSettled([fetchSynonyms(pair.source, word.term), synonymsOf(pair, word.term)]);
  const found: SynonymsFound = {
    words: distinctWords((words.status === 'fulfilled' ? words.value : []).filter(isNameClean), [word.term], pair.source, SHOWN),
    translations: distinctWords(
      (translations.status === 'fulfilled' ? translations.value : []).filter(isNameClean),
      word.meanings.map((meaning) => meaning.text),
      pair.target,
      SHOWN
    ),
  };
  if (words.status === 'rejected' && found.translations.length === 0) throw words.reason;
  return found;
}

/** Only for the tests. */
export function resetSynonymsForTests() {
  requests.clear();
}
