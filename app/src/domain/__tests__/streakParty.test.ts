import { describe, expect, it } from '@jest/globals';

import { flareMs, isFullWeek, partyLevel, streakParty } from '../streakParty';

describe('milestones of the streak', () => {
  it('comes after 7, 14, every 30, 100 and every 365 days', () => {
    expect([7, 14, 30, 60, 90, 100, 120, 365, 730].map(streakParty)).toEqual([
      'week', 'fortnight', 'month', 'month', 'month', 'hundred', 'month', 'year', 'year',
    ]);
  });

  it('is nothing special on the other days, full weeks included', () => {
    expect([0, 1, 6, 8, 21, 28, 35, 99, 200, 364].map(streakParty)).toEqual(Array(10).fill(null));
    expect([21, 28, 35].every(isFullWeek)).toBe(true);
    expect(isFullWeek(0)).toBe(false);
  });

  it('has one more flare at every step, each after the one before', () => {
    expect([null, 'week', 'fortnight', 'month', 'hundred', 'year'].map((party) => partyLevel(party as never))).toEqual([0, 1, 2, 3, 4, 5]);
    expect([0, 1, 2, 3, 4, 5].map(flareMs)).toEqual([950, 1450, 1970, 2490, 3010, 3530]);
  });
});
