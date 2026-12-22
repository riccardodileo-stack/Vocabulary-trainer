import { describe, expect, it } from '@jest/globals';

import { addDays } from '../dates';
import { planReminders, REMINDER_DAYS } from '../reminderPlan';
import { makeWord } from './helpers';

const TODAY = '2026-12-22';
const at = (time: string) => new Date(`${TODAY}T${time}:00`);
const base = { now: at('10:00'), minutes: 18 * 60, days: [], bonusDays: [], words: [], goal: 10 };
const lastDays = (count: number, from = addDays(TODAY, -1)) => Array.from({ length: count }, (_, index) => addDays(from, -index)).reverse();

describe('the reminders of the next days', () => {
  it('are at the chosen time, from today or from tomorrow when it is late', () => {
    const plan = planReminders(base);
    expect(plan).toHaveLength(REMINDER_DAYS);
    expect(plan[0].day).toBe(TODAY);
    expect(plan[0].at.getHours()).toBe(18);
    expect(planReminders({ ...base, now: at('19:00') })[0].day).toBe(addDays(TODAY, 1));
  });

  it('are silent on a day already trained', () => {
    expect(planReminders({ ...base, days: [TODAY] })[0].day).toBe(addDays(TODAY, 1));
  });

  it('warn about a streak only on the day it would end', () => {
    // 4 days up to yesterday, no save: it ends tonight, then there is no streak any more
    const plan = planReminders({ ...base, days: lastDays(4) });
    expect(plan[0].message).toEqual({ kind: 'streak', days: 4 });
    expect(plan[1].message).toEqual({ kind: 'daily' });
    // 7 days earned a save: it covers today, the risk is tomorrow
    const saved = planReminders({ ...base, days: lastDays(7) });
    expect(saved[0].message.kind).toBe('daily');
    expect(saved[1].message).toEqual({ kind: 'streak', days: 7 });
  });

  it('count the words of that day, at most the goal', () => {
    const words = [makeWord('new', ['x']), makeWord('tomorrow', ['x'], { streak: 1 }, TODAY)];
    const plan = planReminders({ ...base, words });
    expect(plan[0].message).toEqual({ kind: 'words', count: 1 });
    expect(plan[1].message).toEqual({ kind: 'words', count: 2 });
    expect(planReminders({ ...base, words, goal: 1 })[1].message).toEqual({ kind: 'words', count: 1 });
    expect(planReminders({ ...base, words, goal: 0 })[1].message).toEqual({ kind: 'words', count: 2 });
  });
});
