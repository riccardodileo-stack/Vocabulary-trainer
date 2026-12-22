// Other right translations of the words of a written quiz, to recognise an answer that is right
// but not saved with the word (domain/synonyms.ts). From our own list, Wiktionary and MyMemory.
// They are asked for when the round starts, together with the example sentences and with the same
// limit (3 s at most, see prefetchBankExamples); what is late goes on in the background.
// The answers of the two sites stay on the phone for a month (services/netCache.ts).

import { WORD_BANK } from '@/content/wordBank';
import type { LanguagePair } from '@/domain/languages';
import { matchingSynonym } from '@/domain/synonyms';
import { normalizeText, splitSlashOptions } from '@/domain/text';
import type { Word } from '@/domain/word';

import { BANK_EXAMPLES_TIMEOUT_MS } from './bankExamples';
import { fetchMeanings } from './meanings';
import { fetchSenses } from './wiktionary';

/** Only the first questions are waited for: the others have time to arrive during the quiz. */
export const SYNONYMS_WAITED = 10;
/** Words asked for at the same time (kind to free services). */
const PARALLEL = 4;

/** Requests of this session, by pair and word: the quiz and the check of an answer share them. */
const requests = new Map<string, Promise<string[]>>();

function ownList({ source, target }: LanguagePair, term: string): string[] {
  const wanted = normalizeText(term);
  return WORD_BANK.filter((entry) => splitSlashOptions(entry.text[source]).some((text) => normalizeText(text) === wanted)).flatMap(
    (entry) => splitSlashOptions(entry.text[target])
  );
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

/** Only for the tests. */
export function resetSynonymsForTests() {
  requests.clear();
}
