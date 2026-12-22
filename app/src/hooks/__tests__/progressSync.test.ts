import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { useAchievementStore } from '@/store/achievementStore';
import { useActivityStore } from '@/store/activityStore';
import { useDailyStore } from '@/store/dailyStore';
import { useProgressSyncStore } from '@/store/progressSyncStore';

import { syncProgressNow } from '../useProgressSync';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
}));
jest.mock('@/hooks/foreground', () => ({ onForeground: () => () => undefined }));
jest.mock('@/services/account', () => ({ currentUserId: async () => 'user' }));

// The server, like save_progress
const mockServer: { rev: number; data: unknown; loseAnswer: boolean; before: (() => void) | null } = { rev: 0, data: null, loseAnswer: false, before: null };
jest.mock('@/services/progress', () => ({
  saveProgress: async (data: unknown, rev: number) => {
    if (data === null) return { saved: false, rev: mockServer.rev, data: mockServer.data };
    mockServer.before?.();
    mockServer.before = null;
    if (rev !== mockServer.rev) return { saved: false, rev: mockServer.rev, data: mockServer.data };
    mockServer.rev += 1;
    mockServer.data = JSON.parse(JSON.stringify(data));
    if (mockServer.loseAnswer) {
      mockServer.loseAnswer = false;
      throw new Error('offline');
    }
    return { saved: true, rev: mockServer.rev };
  },
}));

function newPhone() {
  useActivityStore.setState({ days: [], bestStreak: 0, perfectQuizzes: 0, blockCompletions: {}, bonusSaveDays: [] });
  useAchievementStore.setState({ reachedAt: {} });
  useDailyStore.setState({ knownIds: {} });
  useProgressSyncStore.setState({ synced: null, sending: null });
}

beforeEach(() => {
  Object.assign(mockServer, { rev: 0, data: null, loseAnswer: false, before: null });
  newPhone();
});

describe('syncProgressNow', () => {
  it('gives the streak and the rest back on a new phone', async () => {
    useActivityStore.setState({ days: ['2026-12-20', '2026-12-21'], perfectQuizzes: 3, bestStreak: 2 });
    useDailyStore.getState().setKnown('en', 'house', true);
    await syncProgressNow();
    newPhone();
    await syncProgressNow();
    expect(useActivityStore.getState()).toMatchObject({ days: ['2026-12-20', '2026-12-21'], perfectQuizzes: 3, bestStreak: 2 });
    expect(useDailyStore.getState().knownIds).toEqual({ en: ['house'] });
    // Nothing new: nothing saved again
    expect(mockServer.rev).toBe(1);
  });

  it('does not count twice when the answer of the server gets lost', async () => {
    useActivityStore.setState({ perfectQuizzes: 3 });
    mockServer.loseAnswer = true;
    await syncProgressNow();
    useActivityStore.setState({ perfectQuizzes: 4 });
    await syncProgressNow();
    expect(useActivityStore.getState().perfectQuizzes).toBe(4);
    expect(mockServer.data).toMatchObject({ perfectQuizzes: 4 });
  });

  it('tries again when another phone saves at the same moment', async () => {
    useActivityStore.setState({ days: ['2026-12-22'] });
    mockServer.before = () => Object.assign(mockServer, { rev: 5, data: { days: ['2026-12-21'] } });
    await syncProgressNow();
    expect(mockServer).toMatchObject({ rev: 6, data: { days: ['2026-12-21', '2026-12-22'] } });
    expect(useActivityStore.getState().days).toEqual(['2026-12-21', '2026-12-22']);
  });
});
