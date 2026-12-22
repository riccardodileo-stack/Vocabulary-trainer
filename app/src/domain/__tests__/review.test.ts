import { describe, expect, it } from '@jest/globals';

import { addDays, daysBetween } from '../dates';
import { compareByUrgency, dailyReview, isDue, isMastered, MASTERED_BOX, nextReviewDay, REVIEW_INTERVAL_DAYS, reviewBox, trainingGains } from '../review';
import { statsAfterAnswer } from '../word';
import { makeWord } from './helpers';

const TODAY = '2026-10-29';

describe('dates', () => {
  it('counts days across months and daylight saving', () => {
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2); // DST ends on 25 October in Europe
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(addDays('2026-02-27', 2)).toBe('2026-03-01');
  });
});

describe('spaced repetition', () => {
  it('asks new words at once', () => {
    const word = makeWord('house', ['casa']);
    expect(nextReviewDay(word)).toBeUndefined();
    expect(isDue(word, TODAY)).toBe(true);
  });

  it('waits longer after every correct answer in a row', () => {
    REVIEW_INTERVAL_DAYS.forEach((interval, streak) => {
      const answeredDay = addDays(TODAY, -interval);
      const dueNow = makeWord('house', ['casa'], { streak }, answeredDay);
      const notYet = makeWord('house', ['casa'], { streak }, addDays(answeredDay, 1));

      expect(isDue(dueNow, TODAY)).toBe(true);
      expect(isDue(notYet, TODAY)).toBe(false);
    });
  });

  it('caps the box and marks words as learned', () => {
    const word = makeWord('house', ['casa'], { streak: 12 }, TODAY);
    expect(reviewBox(word)).toBe(MASTERED_BOX);
    // Learned, but it still waits longer and longer
    expect(nextReviewDay(word)).toBe(addDays(TODAY, 128));
    expect(nextReviewDay(makeWord('house', ['casa'], { streak: 6 }, TODAY))).toBe(addDays(TODAY, 32));
    expect(isMastered(word)).toBe(true);
    expect(isMastered(makeWord('cat', ['gatto'], { streak: 2 }, TODAY))).toBe(false);
  });

  it('sends a word back to box 0 after a wrong answer', () => {
    const stats = statsAfterAnswer({ correct: 5, wrong: 0, streak: 5 }, false);
    expect(stats).toMatchObject({ correct: 5, wrong: 1, streak: 0 });
    expect(stats.lastWrongAt).toBe(stats.lastAnsweredAt);
  });

  it('asks a wrong word again the next day', () => {
    const word = makeWord('house', ['casa'], { streak: 0, wrong: 1 }, TODAY);
    expect(isDue(word, TODAY)).toBe(false);
    expect(isDue(word, addDays(TODAY, 1))).toBe(true);
  });

  it('puts the words already started first, the fragile ones before, then the new ones', () => {
    const words = [
      makeWord('new', ['a']),
      makeWord('not yet', ['b'], { streak: 3 }, addDays(TODAY, -1)),
      makeWord('solid, 2 days late', ['c'], { streak: 5 }, addDays(TODAY, -18)),
      makeWord('due today', ['d'], { streak: 1 }, addDays(TODAY, -1)),
      makeWord('fragile, 2 days late', ['e'], { streak: 1 }, addDays(TODAY, -3)),
    ];
    expect(words.sort(compareByUrgency(TODAY)).map((word) => word.term)).toEqual([
      'fragile, 2 days late',
      'due today',
      'solid, 2 days late',
      'new',
      'not yet',
    ]);
  });
});

describe('what a training did', () => {
  it('counts the words that moved up and those just learned', () => {
    const at = (streak: number, halfStep = false) => makeWord(`w${streak}`, ['x'], { streak, halfStep }, TODAY);
    const before = [at(0), at(2), at(4), at(7), at(3)];
    const streaks = [0.5, 0, 5, 8, 3];
    const now = before.map((word, index) => ({
      ...word,
      stats: { ...word.stats, streak: Math.floor(streaks[index]), halfStep: streaks[index] % 1 !== 0 },
    }));
    expect(trainingGains(before, now)).toEqual({ advanced: 3, learned: 1 });
    expect(trainingGains(before, [])).toEqual({ advanced: 0, learned: 0 });
  });
});

describe('the goal of the day', () => {
  const fresh = (count: number) => Array.from({ length: count }, (_, index) => makeWord(`new${index}`, ['x']));
  const done = (count: number) => Array.from({ length: count }, (_, index) => makeWord(`done${index}`, ['x'], { streak: 1 }, TODAY));

  it('counts what is done, what is left and what waits', () => {
    expect(dailyReview(fresh(60), 10, TODAY)).toEqual({ done: 0, target: 10, left: 10, waiting: 50 });
    expect(dailyReview([...done(4), ...fresh(56)], 10, TODAY)).toEqual({ done: 4, target: 10, left: 6, waiting: 50 });
    expect(dailyReview([...done(10), ...fresh(50)], 10, TODAY)).toEqual({ done: 10, target: 10, left: 0, waiting: 50 });
  });

  it('is smaller when there are fewer words, and more than done is fine', () => {
    expect(dailyReview(fresh(3), 10, TODAY)).toEqual({ done: 0, target: 3, left: 3, waiting: 0 });
    expect(dailyReview([...done(15), ...fresh(5)], 10, TODAY)).toEqual({ done: 15, target: 10, left: 0, waiting: 5 });
    expect(dailyReview([], 10, TODAY)).toEqual({ done: 0, target: 0, left: 0, waiting: 0 });
  });

  it('0 means every word', () => {
    expect(dailyReview([...done(2), ...fresh(40)], 0, TODAY)).toEqual({ done: 2, target: 42, left: 40, waiting: 0 });
  });
});
