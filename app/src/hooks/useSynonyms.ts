// Asks for the other translations of the words of a written quiz when it starts
// (services/synonyms.ts). True when the first ones are here, or after 3 seconds.

import { useEffect, useState } from 'react';

import type { LanguageCode } from '@/domain/languages';
import { prefetchSynonyms } from '@/services/synonyms';

/** `terms` = the studied words in the order they are asked; empty = nothing to wait for. */
export function useSynonymsReady(terms: string[], source: LanguageCode, target: LanguageCode): boolean {
  const request = JSON.stringify([source, target, terms]);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const [from, to, words] = JSON.parse(request) as [LanguageCode, LanguageCode, string[]];
    prefetchSynonyms(words, { source: from, target: to }).then(() => {
      if (alive) setDone(request);
    });
    return () => {
      alive = false;
    };
  }, [request]);

  return terms.length === 0 || done === request;
}
