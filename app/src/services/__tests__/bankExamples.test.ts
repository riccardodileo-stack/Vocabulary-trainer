import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { WORD_BANK } from '@/content/wordBank';
import type { StoredQuestion } from '@/domain/challenge';

import { bankExample, hasBankExamples, prefetchBankExamples, resetBankExamplesForTests } from '../bankExamples';
import { withExamples } from '../challengeExamples';

const mockStorage = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: async (key: string) => mockStorage.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      mockStorage.set(key, value);
    },
  },
}));

type Row = { bank_id: string; lang: string; sentence: string };
const SERVER: Row[] = [
  { bank_id: 'chess', lang: 'en', sentence: 'In chess the queen is the strongest piece.' },
  { bank_id: 'chess', lang: 'it', sentence: 'Negli scacchi la regina è il pezzo più forte.' },
  { bank_id: 'sad', lang: 'en', sentence: 'She was sad when her friend moved away.' },
];
const mockRpc = jest.fn(async (_name: string, args: { p_ids: string[]; p_langs: string[] }) => ({
  data: SERVER.filter((row) => args.p_ids.includes(row.bank_id) && args.p_langs.includes(row.lang)),
  error: null,
}));
jest.mock('../supabase', () => ({ supabase: { rpc: (name: string, args: never) => mockRpc(name, args) } }));

const mockTatoeba = jest.fn(async () => [{ id: 1, text: 'A sentence from Tatoeba.', translation: 'Una frase.' }]);
jest.mock('../tatoeba', () => ({ fetchExampleForMeanings: async () => (await mockTatoeba())[0] ?? null }));

beforeEach(() => {
  mockStorage.clear();
  mockRpc.mockClear();
  mockTatoeba.mockClear();
  resetBankExamplesForTests();
});

describe('bank examples', () => {
  it('asks the server once and then answers from the phone', async () => {
    await prefetchBankExamples(['chess', 'sad'], ['it']);
    expect(bankExample('chess', 'it')).toBe('Negli scacchi la regina è il pezzo più forte.');
    expect(bankExample('sad', 'it')).toBeUndefined();
    expect(hasBankExamples(['chess', 'sad'], ['it'])).toBe(true);
    await prefetchBankExamples(['chess', 'sad'], ['it']);
    expect(mockRpc).toHaveBeenCalledTimes(1);
    // After a restart the saved sentences are still there
    resetBankExamplesForTests();
    await prefetchBankExamples(['chess'], ['it']);
    expect(mockRpc).toHaveBeenCalledTimes(1);
    expect(bankExample('chess', 'it')).toContain('scacchi');
  });

  it('gives up after the timeout and starts without', async () => {
    mockRpc.mockImplementationOnce(() => new Promise(() => undefined));
    const started = Date.now();
    await prefetchBankExamples(['chess'], ['en'], 50);
    expect(Date.now() - started).toBeLessThan(1000);
    expect(bankExample('chess', 'en')).toBeUndefined();
  });

  it('never throws when the server fails', async () => {
    mockRpc.mockImplementationOnce(async () => {
      throw new Error('offline');
    });
    await expect(prefetchBankExamples(['chess'], ['en'])).resolves.toBeUndefined();
    expect(hasBankExamples(['chess'], ['en'])).toBe(false);
  });

  it('gives challenge rounds our sentences, and Tatoeba only to the other words', async () => {
    expect(WORD_BANK.some((entry) => entry.id === 'chess')).toBe(true);
    const questions: StoredQuestion[] = [
      { bank: 'chess' },
      { term: 'xylophonist', meanings: ['xilofonista'] },
      { term: 'own', meanings: ['proprio'], example: 'My own example.' },
    ];
    const result = await withExamples(questions, WORD_BANK, { source: 'en', target: 'it' });
    expect(result[0].example).toBe('In chess the queen is the strongest piece.');
    expect(result[1].example).toBe('A sentence from Tatoeba.');
    expect(result[2].example).toBe('My own example.');
    expect(mockTatoeba).toHaveBeenCalledTimes(1);
  });
});
