import { describe, expect, it } from '@jest/globals';

import { MIN_TICK_GAP_MS, wheelTickTimes } from '../wheelTicks';

describe('wheelTickTimes', () => {
  it('ticks once per line passed, spaced enough to be felt', () => {
    // 1980 degrees with 6 topics: 33 lines; the close ones at the start are left out
    const times = wheelTickTimes(6, 3200, 1980);
    expect(times.length).toBeGreaterThan(10);
    expect(times.length).toBeLessThanOrEqual(33);
    for (let i = 1; i < times.length; i++) {
      expect(times[i] - times[i - 1]).toBeGreaterThanOrEqual(MIN_TICK_GAP_MS);
    }
    expect(times[times.length - 1]).toBeLessThan(3200);
  });

  it('slows down: the gaps grow towards the end', () => {
    const times = wheelTickTimes(4, 3200, 1980);
    const gaps = times.slice(1).map((t, i) => t - times[i]);
    expect(gaps[gaps.length - 1]).toBeGreaterThan(gaps[0]);
  });

  it('a single topic has no lines', () => {
    expect(wheelTickTimes(1, 3200, 1980)).toEqual([]);
  });
});
