// Example sentences from Tatoeba (tatoeba.org, free, CC BY 2.0 FR or CC0). Asked only when our own
// sentences have none (services/examples.ts). Each one carries its number and its author
// (domain/exampleCredit.ts); a sentence without a clear licence is left out.
// Docs: https://api.tatoeba.org

import { withCredit } from '@/domain/exampleCredit';
import type { ParallelSentence } from '@/domain/exampleMatch';
import { LANGUAGES, type LanguagePair } from '@/domain/languages';

import { cached } from './netCache';

type Licensed = { id: number; text: string; license?: string | null; owner?: string | null };
type TatoebaSentence = Licensed & { translations: Licensed[] };

const API_URL = 'https://api.tatoeba.org/unstable/sentences';

/** "give up" -> "=give =up": exact words, so "boring" doesn't also find "bored". */
function exactQuery(term: string): string {
  const words = term.trim().split(/\s+/).map((word) => `=${word}`);
  return `"${words.join(' ')}"`;
}

/** Sentences asked for: enough to find one with the right meaning. */
const CANDIDATES = 30;

const isFree = (item: Licensed) => item.license === 'CC0 1.0' || item.license === 'CC BY 2.0 FR';

/** CC0 asks for nothing, but saying where a sentence comes from is right anyway. */
const credited = (item: Licensed) =>
  withCredit(item.text.trim(), { id: item.id, author: item.owner ?? '', ...(item.license === 'CC0 1.0' ? { cc0: true as const } : {}) });

/** Short sentences with the word, each with its translations; every text has its credit inside. */
export async function searchTatoeba(pair: LanguagePair, term: string): Promise<ParallelSentence[]> {
  // "tc" and not the old keys: the answers saved by older versions have no authors
  return cached(`tc:${pair.source}:${pair.target}:${term.trim().toLowerCase()}`, async () =>
    (await search(pair, term, CANDIDATES))
      .filter(isFree)
      .map((sentence) => ({ text: credited(sentence), translations: sentence.translations.filter(isFree).map(credited) }))
      .filter((sentence) => sentence.translations.length > 0)
  );
}

async function search({ source, target }: LanguagePair, term: string, limit: number): Promise<TatoebaSentence[]> {
  const params = new URLSearchParams({
    lang: LANGUAGES[source].tatoeba,
    q: exactQuery(term),
    'trans:lang': LANGUAGES[target].tatoeba,
    showtrans: 'matching',
    sort: 'words',
    limit: String(limit),
  });

  const response = await fetch(`${API_URL}?${params}`);
  if (!response.ok) {
    throw new Error(`Tatoeba error ${response.status}`);
  }

  const { data } = (await response.json()) as { data: TatoebaSentence[] };

  return data.filter((sentence) => sentence.translations?.length > 0);
}
