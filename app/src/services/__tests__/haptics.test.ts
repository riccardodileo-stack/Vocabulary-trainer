import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import * as Haptics from 'expo-haptics';

import { haptic, resetHapticsForTests } from '../haptics';

const settings = { hapticsEnabled: true };
jest.mock('@/store/settingsStore', () => ({ useSettingsStore: { getState: () => settings } }));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy', Soft: 'soft', Rigid: 'rigid' },
  NotificationFeedbackType: { Success: 'success' },
}));

const impact = Haptics.impactAsync as jest.Mock<(...args: unknown[]) => Promise<void>>;
const notify = Haptics.notificationAsync as jest.Mock<(...args: unknown[]) => Promise<void>>;
const select = Haptics.selectionAsync as jest.Mock<(...args: unknown[]) => Promise<void>>;

beforeEach(() => {
  jest.useFakeTimers({ now: 1_000_000 });
  jest.clearAllMocks();
  resetHapticsForTests();
  settings.hapticsEnabled = true;
});

afterEach(() => {
  jest.useRealTimers();
});

describe('haptic', () => {
  it('does nothing when switched off', () => {
    settings.hapticsEnabled = false;
    haptic('right');
    haptic('medal');
    jest.runAllTimers();
    expect(impact).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });

  it('a wrong answer is two soft taps', () => {
    haptic('wrong');
    expect(impact).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(110);
    expect(impact.mock.calls).toEqual([['soft'], ['soft']]);
  });

  it('two patterns in a row do not overlap', () => {
    haptic('perfect'); // success at 0, heavy at 320, lasts 400 + gap 120
    haptic('medal'); // waits until 520: heavy, then success 180 later
    expect(notify).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(320);
    expect(impact.mock.calls).toEqual([['heavy']]);
    jest.advanceTimersByTime(199); // 519
    expect(impact).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(1); // 520
    expect(impact).toHaveBeenCalledTimes(2);
    jest.advanceTimersByTime(180); // 700
    expect(notify).toHaveBeenCalledTimes(2);
  });

  it('drops a pattern that would come too late for what is on screen', () => {
    haptic('medal');
    haptic('medal');
    haptic('medal'); // would start after 1100 ms: dropped
    jest.runAllTimers();
    expect(notify).toHaveBeenCalledTimes(2);
  });

  it('wheel ticks are skipped while another pattern is going, never queued', () => {
    haptic('right');
    haptic('tick');
    expect(select).not.toHaveBeenCalled();
    jest.advanceTimersByTime(200);
    haptic('tick');
    expect(select).toHaveBeenCalledTimes(1);
  });

  it('ignores a phone without vibration', async () => {
    impact.mockImplementationOnce(() => Promise.reject(new Error('unavailable')));
    expect(() => haptic('refresh')).not.toThrow();
    await Promise.resolve();
  });
});
