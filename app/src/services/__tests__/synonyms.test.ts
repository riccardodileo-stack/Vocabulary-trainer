import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { Word } from '@/domain/word';

import { findSynonym, prefetchSynonyms, resetSynonymsForTests, SYNONYMS_WAITED } from '../synonyms';

const mockSenses = jest.fn<(pair: unknown, term: string) => Promise<{ translations: string[] }[]>>();
const mockMeanings = jest.fn<(pair: unknown, term: string) => Promise<string[]>>();
jest.mock('../wiktionary', () => ({ fetchSenses: (pair: unknown, term: string) => mockSenses(pair, term) }));
jest.mock('../meanings', () => ({ fetchMeanings: (pair: unknown, term: string) => mockMeanings(pair, term) }));
jest.mock('../bankExamples', () => ({ BANK_EXAMPLES_TIMEOUT_MS: 3000 }));

const PAIR = { source: 'en', target: 'it' } as const;
const word = (term: string, meaning: string) =>
  ({ id: term, sourceLang: 'en', targetLang: 'it', term, meanings: [{ text: meaning, examples: [] }] }) as unknown as Word;

beforeEach(() => {
  resetSynonymsForTests();
  mockSenses.mockReset().mockResolvedValue([]);
  mockMeanings.mockReset().mockResolvedValue([]);
});

describe('findSynonym', () => {
  it('uses Wiktionary and MyMemory, asked once', async () => {
    mockSenses.mockResolvedValue([{ translations: ['colpo'] }]);
    mockMeanings.mockResolvedValue(['ictus']);
    await prefetchSynonyms(['stroke'], PAIR);
    expect(await findSynonym(word('stroke', 'bracciata'), 'ictus')).toBe('ictus');
    expect(await findSynonym(word('stroke', 'bracciata'), 'colpo')).toBe('colpo');
    expect(mockSenses).toHaveBeenCalledTimes(1);
  });

  it('uses our own list too, also offline', async () => {
    mockSenses.mockRejectedValue(new Error('offline'));
    mockMeanings.mockRejectedValue(new Error('offline'));
    expect(await findSynonym(word('Heightened', 'Accresciuto'), 'intensificato')).toBe('intensificato');
    expect(await findSynonym(word('Blunt', 'Diretto'), 'affilato')).toBeNull();
  });
});

describe('prefetchSynonyms', () => {
  it('starts anyway after the limit when the sites are slow', async () => {
    mockSenses.mockReturnValue(new Promise(() => undefined));
    const start = Date.now();
    await prefetchSynonyms(['slow'], PAIR, 50);
    expect(Date.now() - start).toBeLessThan(1000);
  });

  it('waits only for the first questions, the others go on in the background', async () => {
    const slow = `w${SYNONYMS_WAITED}`;
    mockSenses.mockImplementation((_pair, term) => (term === slow ? new Promise(() => undefined) : Promise.resolve([])));
    const terms = Array.from({ length: SYNONYMS_WAITED + 1 }, (_, i) => `w${i}`);
    const start = Date.now();
    await prefetchSynonyms(terms, PAIR, 2000);
    expect(Date.now() - start).toBeLessThan(1000);
  });
});
