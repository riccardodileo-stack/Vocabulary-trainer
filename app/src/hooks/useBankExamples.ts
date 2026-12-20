// Waits (at most a few seconds, see services/bankExamples.ts) for the example sentences of the
// built-in words of a round before it starts. True as soon as they are here, or the time is up.

import { useEffect, useState } from 'react';

import { WORD_BANK } from '@/content/wordBank';
import { bankEntryOfWord } from '@/domain/contentReport';
import type { LanguageCode } from '@/domain/languages';
import type { Word } from '@/domain/word';
import { hasBankExamples, prefetchBankExamples } from '@/services/bankExamples';

/** The built-in words among these (by term and translation, as for the reports). */
export function bankIdsOfWords(words: Word[]): string[] {
  return [...new Set(words.flatMap((word) => bankEntryOfWord(word, WORD_BANK)?.id ?? []))];
}

export function useBankExamplesReady(ids: string[], langs: LanguageCode[]): boolean {
  const request = `${langs.join(',')}:${ids.join(',')}`;
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const [langPart, idPart] = [request.slice(0, request.indexOf(':')), request.slice(request.indexOf(':') + 1)];
    prefetchBankExamples(idPart ? idPart.split(',') : [], langPart.split(',') as LanguageCode[]).then(() => {
      if (alive) setDone(request);
    });
    return () => {
      alive = false;
    };
  }, [request]);

  return done === request || hasBankExamples(ids, langs);
}
