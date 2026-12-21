import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { AppState, type AppStateStatus } from 'react-native';

import { onForeground, QUICK_RETURN_MS } from '../foreground';

let handler: ((state: AppStateStatus) => void) | null = null;
jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
  handler = listener as (state: AppStateStatus) => void;
  return { remove: () => (handler = null) } as ReturnType<typeof AppState.addEventListener>;
});

afterEach(() => {
  jest.useRealTimers();
});

describe('coming back to the app', () => {
  it('refreshes after a real absence, not after a glance away', () => {
    jest.useFakeTimers();
    const first = jest.fn();
    const second = jest.fn();
    const stopFirst = onForeground(first);
    const stopSecond = onForeground(second);

    handler!('background');
    jest.advanceTimersByTime(5000);
    handler!('active');
    expect(first).not.toHaveBeenCalled();

    handler!('inactive');
    handler!('background');
    jest.advanceTimersByTime(QUICK_RETURN_MS + 1000);
    handler!('active');
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);

    stopFirst();
    handler!('background');
    jest.advanceTimersByTime(QUICK_RETURN_MS + 1000);
    handler!('active');
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(2);

    stopSecond();
    expect(handler).toBeNull();
  });
});
