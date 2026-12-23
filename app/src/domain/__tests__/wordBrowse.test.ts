import { describe, expect, it } from '@jest/globals';

import { browseWords, isMistake, knowledgeGroup, NO_FILTERS, type BrowseSection, type WordFilters, type WordOrder } from '../wordBrowse';
import { makeWord } from './helpers';

const DAY = '2026-12-20';
const fresh = { ...makeWord('zebra', ['zebra']), createdAt: '2026-12-05T10:00:00Z', topics: ['nature' as const] };
const half = { ...makeWord('dog', ['cane'], { streak: 1, halfStep: true, wrong: 1 }, DAY), createdAt: '2026-12-01T10:00:00Z' };
const one = { ...makeWord('élan', ['slancio'], { streak: 1, wrong: 4 }, DAY), createdAt: '2026-12-03T10:00:00Z' };
const learned = { ...makeWord('apple', ['mela'], { streak: 6, wrong: 9 }, DAY), createdAt: '2026-12-02T10:00:00Z' };
const words = [fresh, half, one, learned];

const show = (section: BrowseSection, order: WordOrder, filters: Partial<WordFilters> = {}, search = '') =>
  browseWords(words, { section, order, filters: { ...NO_FILTERS, ...filters }, search }).map((word) => word.term);

describe('the dictionary page', () => {
  it('sorts all the words', () => {
    expect(show('all', 'alphabetical')).toEqual(['apple', 'dog', 'élan', 'zebra']);
    expect(show('all', 'recent')).toEqual(['zebra', 'élan', 'apple', 'dog']);
    expect(show('all', 'oldest')).toEqual(['dog', 'apple', 'élan', 'zebra']);
    expect(show('all', 'leastKnown')).toEqual(['zebra', 'élan', 'dog', 'apple']);
    expect(show('all', 'mostKnown')).toEqual(['apple', 'dog', 'élan', 'zebra']);
    expect([fresh, half, one, learned].map(knowledgeGroup)).toEqual([-1, 1, 1, 5]);
  });

  it('keeps a mistake until the word is learned', () => {
    expect(show('mistakes', 'mostMistakes')).toEqual(['élan', 'dog']);
    expect(isMistake(learned)).toBe(false);
    expect(isMistake({ ...learned, stats: { ...learned.stats, streak: 0 } })).toBe(true);
  });

  it('puts filters and search together', () => {
    expect(show('all', 'alphabetical', { knowledge: ['new', 'learned'] })).toEqual(['apple', 'zebra']);
    expect(show('all', 'alphabetical', { topics: ['nature'], knowledge: ['learned'] })).toEqual([]);
    expect(show('all', 'alphabetical', { knowledge: ['learning'] }, 'cane')).toEqual(['dog']);
  });
});
