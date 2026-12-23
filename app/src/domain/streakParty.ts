// The days of a streak worth more than the usual window: each step up adds one more flare to the
// same fire (components/StreakFlame.tsx, components/StreakParty.tsx), with its sound
// (design/sounds/streak.py) and vibration (services/haptics.ts) made to the times below.

import { DAYS_PER_SAVE } from './activity';

export const STREAK_PARTIES = ['week', 'fortnight', 'month', 'hundred', 'year'] as const;
export type StreakParty = (typeof STREAK_PARTIES)[number];

const MONTH = 30;
const YEAR = 365;

/** What today's number deserves: 7, 14, every 30, 100 and every 365 days. null = the usual window. */
export function streakParty(streak: number): StreakParty | null {
  if (streak <= 0) return null;
  if (streak % YEAR === 0) return 'year';
  if (streak === 100) return 'hundred';
  if (streak % MONTH === 0) return 'month';
  if (streak === 14) return 'fortnight';
  if (streak === 7) return 'week';
  return null;
}

/** Any other full week: the usual window, with confetti. */
export function isFullWeek(streak: number): boolean {
  return streak > 0 && streak % DAYS_PER_SAVE === 0;
}

/** How many flares after the flame is lit: 0 on a usual day, 5 for a year. */
export function partyLevel(party: StreakParty | null): number {
  return party ? STREAK_PARTIES.indexOf(party) + 1 : 0;
}

/** Times in ms from when the flame starts to fill: = LIT_S, FIRST_S and STEP_S in design/sounds. */
export const FIRE_LIT_MS = 950;
const FIRST_FLARE_MS = 500;
const FLARE_STEP_MS = 520;

/** When flare number `flare` (from 1) goes off; 0 is the flame being lit. */
export function flareMs(flare: number): number {
  return flare === 0 ? FIRE_LIT_MS : FIRE_LIT_MS + FIRST_FLARE_MS + (flare - 1) * FLARE_STEP_MS;
}
