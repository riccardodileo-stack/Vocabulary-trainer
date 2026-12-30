// Example sentences for a word: from our server (services/ourSentences.ts), and from the site of
// Tatoeba only when ours have none. So most words never leave our server.

import { orderByMeaning, sentenceForMeanings } from '@/domain/exampleMatch';
import type { LanguagePair } from '@/domain/languages';
import { splitSlashOptions } from '@/domain/text';

import { searchOurSentences } from './ourSentences';
import { searchTatoeba } from './tatoeba';

/** A sentence and its translation; those of Tatoeba have their credit inside (domain/exampleCredit.ts). */
export type FoundExample = { text: string; translation: string };

/**
 * A short sentence where the word has one of these meanings (its translation contains one of
 * them, see domain/exampleMatch.ts); null when none does: better no example than a misleading one.
 */
export async function findExample(pair: LanguagePair, term: string, meanings: string[]): Promise<FoundExample | null> {
  const word = splitSlashOptions(term)[0] ?? term;
  // Our server unreachable: Tatoeba may still answer
  const ours = sentenceForMeanings(await searchOurSentences(pair, word).catch(() => []), meanings, pair.target);
  return ours ?? sentenceForMeanings(await searchTatoeba(pair, word), meanings, pair.target);
}

/** The sentences to choose from while adding a word: with the meanings written so far first. */
export async function findExamples(pair: LanguagePair, term: string, meanings: string[], limit = 3): Promise<FoundExample[]> {
  const word = splitSlashOptions(term)[0] ?? term;
  const written = meanings.filter((meaning) => meaning.trim());
  const ours = orderByMeaning(await searchOurSentences(pair, word).catch(() => []), written, pair.target);
  const right = ours.filter((item) => written.length === 0 || sentenceForMeanings([{ text: item.text, translations: [item.translation] }], written, pair.target));
  if (right.length >= limit) return right.slice(0, limit);
  // The ones of ours with another meaning come last: they are shown only if nothing better arrives
  const others = await searchTatoeba(pair, word).catch((error) => {
    if (ours.length > 0) return [];
    throw error;
  });
  return [...right, ...orderByMeaning(others, written, pair.target), ...ours.filter((item) => !right.includes(item))].slice(0, limit);
}
