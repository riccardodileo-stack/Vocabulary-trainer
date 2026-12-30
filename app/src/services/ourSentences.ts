// Looks for a word in the sentences on our server: those we wrote (table bank_examples) and a
// selection of Tatoeba with its authors (tatoeba_sentences), so also a word added by the user finds
// an example without asking anybody else. Each one comes with its translation.

import { withCredit } from '@/domain/exampleCredit';
import { mentionsExactly, mentionsTerm, searchRoots, type ParallelSentence } from '@/domain/exampleMatch';
import type { LanguagePair } from '@/domain/languages';

import { cached } from './netCache';
import { supabase } from './supabase';

/** Number, author and licence only for the sentences of Tatoeba. */
type Row = {
  sentence: string;
  translation: string;
  sentence_id: number | null;
  sentence_author: string | null;
  sentence_cc0: boolean | null;
  translation_id: number | null;
  translation_author: string | null;
  translation_cc0: boolean | null;
};

const credited = (text: string, id: number | null, author: string | null, cc0: boolean | null) =>
  withCredit(text, id === null ? undefined : { id, author: author ?? '', ...(cc0 ? { cc0: true as const } : {}) });

/** The sentences with this word, ours first, then the shortest (empty if none). Throws on network errors. */
export async function searchOurSentences(pair: LanguagePair, term: string): Promise<ParallelSentence[]> {
  const roots = searchRoots(term, pair.source);
  if (roots.join('').length < 2) return [];
  const found = await cached(`os:${pair.source}:${pair.target}:${roots.join(' ')}`, async () => {
    const { data, error } = await supabase.rpc('search_examples', { p_roots: roots, p_source: pair.source, p_target: pair.target });
    if (error) throw error;
    return ((data ?? []) as Row[]).map((row) => ({
      text: credited(row.sentence, row.sentence_id, row.sentence_author, row.sentence_cc0),
      translations: [credited(row.translation, row.translation_id, row.translation_author, row.translation_cc0)],
    }));
  });
  const right = found.filter((item) => mentionsTerm(item.text, term, pair.source));
  const exact = right.filter((item) => mentionsExactly(item.text, term, pair.source));
  return [...exact, ...right.filter((item) => !exact.includes(item))];
}
