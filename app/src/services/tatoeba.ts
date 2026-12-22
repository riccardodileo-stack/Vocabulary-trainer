// Example sentences from Tatoeba (tatoeba.org, free, CC BY licence).
// Docs: https://api.tatoeba.org

import { sentenceForMeanings } from '@/domain/exampleMatch';
import { LANGUAGES, type LanguagePair } from '@/domain/languages';

import { cached } from './netCache';

export type ExampleSentence = {
  id: number;
  text: string;
  translation: string;
};

type TatoebaSentence = {
  id: number;
  text: string;
  translations: { text: string }[];
};

const API_URL = 'https://api.tatoeba.org/unstable/sentences';

/** "give up" -> "=give =up": exact words, so "boring" doesn't also find "bored". */
function exactQuery(term: string): string {
  const words = term.trim().split(/\s+/).map((word) => `=${word}`);
  return `"${words.join(' ')}"`;
}

/** Sentences looked at to find one with the right meaning. */
const CANDIDATES = 30;

/**
 * A short sentence where the word has one of these meanings (its translation contains one of
 * them, see domain/exampleMatch.ts); null when none does: better no example than a misleading one.
 */
export async function fetchExampleForMeanings(
  pair: LanguagePair,
  term: string,
  meanings: string[]
): Promise<{ text: string; translation: string } | null> {
  const key = `tm:${pair.source}:${pair.target}:${term.trim().toLowerCase()}`;
  const found = await cached(key, async () =>
    (await search(pair, term, CANDIDATES)).map((sentence) => ({
      text: sentence.text,
      translations: sentence.translations.map((item) => item.text),
    }))
  );
  return sentenceForMeanings(found, meanings, pair.target);
}

/** Short sentences containing the word, each with a translation in the native language. */
export async function fetchExampleSentences(pair: LanguagePair, term: string, limit = 3): Promise<ExampleSentence[]> {
  return cached(`tt:${pair.source}:${pair.target}:${limit}:${term.trim().toLowerCase()}`, () =>
    loadExampleSentences(pair, term, limit)
  );
}

async function loadExampleSentences(pair: LanguagePair, term: string, limit: number): Promise<ExampleSentence[]> {
  return (await search(pair, term, limit)).map((sentence) => ({
    id: sentence.id,
    text: sentence.text,
    translation: sentence.translations[0].text,
  }));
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

  return data.filter((sentence) => sentence.translations.length > 0);
}
