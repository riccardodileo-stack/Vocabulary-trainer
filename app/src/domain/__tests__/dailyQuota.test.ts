import { describe, expect, it, jest } from '@jest/globals';

import { WORD_BANK } from '@/content/wordBank';

import { fetchDailyBatch } from '@/services/dailyWords';
import { dailyExcludedIds, settingsFromTomorrow } from '../dailyWords';

jest.mock('@/services/supabase', () => ({
  supabase: {
    rpc: async () => ({
      data: { day: '2026-12-20', level: 'beginner', topics: [], ids: ['house', 'not-in-this-app', 'water'], replaced: 1 },
      error: null,
    }),
  },
}));

const pair = { source: 'en' as const, target: 'it' as const };
const batch = { level: 'beginner' as const, topics: [], suggestions: [1, 2, 3, 4, 5] };

describe('words of the day from the server', () => {
  it('says when new settings apply from tomorrow', () => {
    expect(settingsFromTomorrow(batch, 'beginner', [])).toBe(false);
    expect(settingsFromTomorrow(batch, 'intermediate', [])).toBe(true);
    expect(settingsFromTomorrow(batch, 'beginner', ['food'])).toBe(true);
    // An empty batch is refilled by the server at once
    expect(settingsFromTomorrow({ ...batch, suggestions: [] }, 'intermediate', [])).toBe(false);
  });

  it('sends only ids of words the user already has, knows or that are the same in both languages', () => {
    const excluded = dailyExcludedIds(WORD_BANK, {
      pair,
      level: 'beginner',
      topics: [],
      knownIds: new Set(['water']),
      vocabularyTerms: new Set(['house']),
    });
    expect(excluded).toContain('water');
    expect(excluded).toContain('house');
    expect(excluded).toContain('computer');
    expect(excluded).not.toContain('book');
  });

  it('turns the ids of the server into words, skipping unknown ones', async () => {
    const result = await fetchDailyBatch(pair, 'beginner', [], []);
    expect(result.suggestions.map((item) => item.id)).toEqual(['house', 'water']);
    expect(result.suggestions[0].term).toBe('house');
    expect(result.replaced).toBe(1);
  });
});
