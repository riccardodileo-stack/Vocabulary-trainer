import { describe, expect, it } from '@jest/globals';

import { mergeProgress, NO_PROGRESS, parseProgress, sameProgress, type Progress } from '../progressSync';

const progress = (part: Partial<Progress>): Progress => ({ ...NO_PROGRESS, ...part });

describe('mergeProgress', () => {
  it('gives a new phone everything back', () => {
    const server = progress({
      days: ['2026-12-20', '2026-12-21'],
      bestStreak: 9,
      perfectQuizzes: 4,
      blockCompletions: { w1: 2 },
      reachedAt: { 'words:bronze': '2026-11-01T10:00:00.000Z' },
      knownIds: { en: ['house'] },
    });
    expect(sameProgress(mergeProgress(NO_PROGRESS, NO_PROGRESS, server), server)).toBe(true);
  });

  it('adds up what two phones did since the last sync', () => {
    const base = progress({ days: ['2026-12-20'], perfectQuizzes: 5, blockCompletions: { w1: 1 } });
    const local = progress({ days: ['2026-12-20', '2026-12-22'], perfectQuizzes: 7, blockCompletions: { w1: 2 } });
    const server = progress({ days: ['2026-12-20', '2026-12-21'], perfectQuizzes: 6, blockCompletions: { w1: 1, w2: 1 } });
    const merged = mergeProgress(base, local, server);
    expect(merged.days).toEqual(['2026-12-20', '2026-12-21', '2026-12-22']);
    expect(merged.perfectQuizzes).toBe(8);
    expect(merged.blockCompletions).toEqual({ w1: 2, w2: 1 });
  });

  it('changes nothing when done twice', () => {
    const synced = progress({ days: ['2026-12-20'], perfectQuizzes: 5, knownIds: { en: ['house'] } });
    expect(sameProgress(mergeProgress(synced, synced, synced), synced)).toBe(true);
  });

  it('keeps the first date of a medal', () => {
    const early = { 'words:bronze': '2026-11-01T10:00:00.000Z' };
    const late = { 'words:bronze': '2026-12-01T10:00:00.000Z' };
    expect(mergeProgress(NO_PROGRESS, progress({ reachedAt: late }), progress({ reachedAt: early })).reachedAt).toEqual(early);
  });

  it('does not bring back a word taken off "I already know it"', () => {
    const base = progress({ knownIds: { en: ['house', 'water'] } });
    const local = progress({ knownIds: { en: ['water', 'sun'] } });
    const server = progress({ knownIds: { en: ['house', 'water', 'moon'], de: ['haus'] } });
    expect(mergeProgress(base, local, server).knownIds).toEqual({ de: ['haus'], en: ['moon', 'sun', 'water'] });
  });
});

describe('parseProgress', () => {
  it('leaves out what it does not understand', () => {
    expect(parseProgress(null)).toEqual(NO_PROGRESS);
    expect(
      parseProgress({ days: ['2026-12-20', 'ieri', 3], perfectQuizzes: -2, bestStreak: 'x', reachedAt: { a: 'mai' }, knownIds: { xx: ['a'], en: ['house', 1] } })
    ).toEqual({ ...NO_PROGRESS, days: ['2026-12-20'], knownIds: { en: ['house'] } });
  });
});
