// What the daily reminder says in the next days, and on which it stays silent.
// The notifications are made on the phone, so they are prepared in advance and prepared again
// after every training (hooks/useReminderSync.ts): the plan supposes that nothing more is done.

import { streakStatus } from './activity';
import { addDays, dayKey, type DayKey } from './dates';
import { nextReviewDay } from './review';
import type { Word } from './word';

export type ReminderMessage =
  /** The streak ends if today is skipped too (no save left to cover it). */
  | { kind: 'streak'; days: number }
  /** Words to review that day (at most the goal). */
  | { kind: 'words'; count: number }
  /** Nothing to review: the words of the day. */
  | { kind: 'daily' };

export type PlannedReminder = { day: DayKey; at: Date; message: ReminderMessage };

/** Days prepared. Who doesn't open the app for two weeks isn't called back any more. */
export const REMINDER_DAYS = 14;
/** Below this there is no streak worth a warning. */
const MIN_STREAK = 2;

type PlanInput = {
  now: Date;
  /** Time of the reminder, minutes after midnight. */
  minutes: number;
  /** Training days, and the days a save was won with challenges. */
  days: DayKey[];
  bonusDays: DayKey[];
  words: Word[];
  /** Words a day (0 = all). */
  goal: number;
};

export function planReminders({ now, minutes, days, bonusDays, words, goal }: PlanInput): PlannedReminder[] {
  const today = dayKey(now);
  const plan: PlannedReminder[] = [];
  // The day of each word is found once, not again for each of the 14 days ('' = never asked, always due)
  const dueDays = words.map((word) => nextReviewDay(word) ?? '');
  for (let offset = 0; offset < REMINDER_DAYS; offset += 1) {
    const day = addDays(today, offset);
    const [year, month, date] = day.split('-').map(Number);
    const at = new Date(year, month - 1, date, Math.floor(minutes / 60), minutes % 60);
    // Already trained today, or too late for today
    if (days.includes(day) || at.getTime() <= now.getTime()) continue;
    const { streak, saves } = streakStatus(days, day, bonusDays);
    const due = dueDays.filter((next) => next <= day).length;
    const count = goal > 0 ? Math.min(goal, due) : due;
    const message: ReminderMessage =
      streak >= MIN_STREAK && saves === 0 ? { kind: 'streak', days: streak } : count > 0 ? { kind: 'words', count } : { kind: 'daily' };
    plan.push({ day, at, message });
  }
  return plan;
}
