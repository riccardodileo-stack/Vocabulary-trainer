// Spaced repetition (Leitner system).
//
// Every correct answer in a row moves a word to the next step; every step waits longer before
// the word is asked again. A wrong answer sends it back to the start: asked again the next day.
// The step is simply the word's current streak, so no extra data is stored.
//
//   right in a row:  0     1     2     3     4     5     6     7     8+
//   wait (days):     1     1     2     4     8     16    32    64    128
//
// The user sees 5 steps (the meter): from the fifth on the word is "learned", and the longer
// waits keep the learned words from filling the review more and more.
// A word that was never asked is due at once.

import { addDays, daysBetween, dayKey, dayKeyOf, type DayKey } from './dates';
import type { Word } from './word';

export const REVIEW_INTERVAL_DAYS = [1, 1, 2, 4, 8, 16, 32, 64, 128] as const;

/** Box from which a word counts as "learned" in the stats: the last one of the meter. */
export const MASTERED_BOX = 5;

/** The box shown to the user, from 0 to MASTERED_BOX. */
export function reviewBox(word: Word): number {
  return Math.min(word.stats.streak, MASTERED_BOX);
}

export function isMastered(word: Word): boolean {
  return reviewBox(word) >= MASTERED_BOX;
}

export function isNew(word: Word): boolean {
  return word.stats.lastAnsweredAt === undefined;
}

/** Days before the word is asked again, from its last answer. */
export function reviewInterval(word: Word): number {
  return REVIEW_INTERVAL_DAYS[Math.min(word.stats.streak, REVIEW_INTERVAL_DAYS.length - 1)];
}

/** The day the word should be asked again, or undefined if it was never asked. */
export function nextReviewDay(word: Word): DayKey | undefined {
  const { lastAnsweredAt } = word.stats;
  if (!lastAnsweredAt) {
    return undefined;
  }
  return addDays(dayKeyOf(lastAnsweredAt), reviewInterval(word));
}

export function isDue(word: Word, today: DayKey = dayKey()): boolean {
  const next = nextReviewDay(word);
  return next === undefined || daysBetween(today, next) <= 0;
}

/**
 * Which words come first:
 * 1. those already started and due, the most fragile first: a day late weighs a lot on a word
 *    seen yesterday, little on one that comes back every 16 days;
 * 2. the new ones, so they only take the places left: a few words seen often, rather than many
 *    seen rarely;
 * 3. those not due yet (only multiple choice may ask them).
 */
export function compareByUrgency(today: DayKey) {
  const urgency = (word: Word) => {
    const next = nextReviewDay(word);
    if (next === undefined) return { group: 1, late: 0 };
    const days = daysBetween(next, today);
    return days < 0 ? { group: 2, late: days } : { group: 0, late: (days + 1) / reviewInterval(word) };
  };
  return (a: Word, b: Word) => {
    const first = urgency(a);
    const second = urgency(b);
    return first.group - second.group || second.late - first.late;
  };
}

/** What a training did: words that moved up (even by half a step) and those just learned. */
export function trainingGains(before: Word[], now: Word[]): { advanced: number; learned: number } {
  const current = new Map(now.map((word) => [word.id, word]));
  let advanced = 0;
  let learned = 0;
  for (const word of before) {
    const after = current.get(word.id);
    if (!after) continue;
    const steps = (item: Word) => item.stats.streak + (item.stats.halfStep ? 0.5 : 0);
    if (steps(after) > steps(word)) advanced += 1;
    if (isMastered(after) && !isMastered(word)) learned += 1;
  }
  return { advanced, learned };
}

/** Words to review in a day, as offered to the user; 0 = all of them. */
export const DAILY_GOALS = [5, 10, 15, 20, 30, 0] as const;
export const DAILY_GOAL_DEFAULT = 10;

export type DailyReview = {
  /** Words answered today (in any training that moves them). */
  done: number;
  /** Words of today: the goal, or fewer when there aren't enough. */
  target: number;
  /** Still to do to reach the target. */
  left: number;
  /** Words due that today's goal leaves for the next days. */
  waiting: number;
};

/** Today's review with this goal (see DAILY_GOALS). */
export function dailyReview(words: Word[], goal: number, today: DayKey = dayKey()): DailyReview {
  const done = words.filter((word) => word.stats.lastAnsweredAt && dayKeyOf(word.stats.lastAnsweredAt) === today).length;
  const due = words.filter((word) => isDue(word, today)).length;
  const target = goal > 0 ? Math.min(goal, done + due) : done + due;
  const left = Math.max(0, target - done);
  return { done, target, left, waiting: due - left };
}
