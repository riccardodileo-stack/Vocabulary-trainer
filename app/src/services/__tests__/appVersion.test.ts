import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { reportAppVersion } from '../appVersion';

const mockStorage = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: async (key: string) => mockStorage.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      mockStorage.set(key, value);
    },
  },
}));
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { version: '1.0.0' }, manifest2: { id: 'update-1', createdAt: '2026-12-23T14:00:00.000Z' } },
}));
jest.mock('expo-device', () => ({ osVersion: '26.0' }));

const mockState: { userId: string | null; online: boolean; sent: { install: string }[] } = { userId: 'a', online: true, sent: [] };
jest.mock('../supabase', () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: mockState.userId ? { user: { id: mockState.userId } } : null } }) },
    rpc: async (_name: string, args: { p_version: { install: string } }) => {
      if (!mockState.online) return { error: new Error('offline') };
      mockState.sent.push(args.p_version);
      return { error: null };
    },
  },
}));

beforeEach(() => {
  mockState.sent = [];
});

describe('reportAppVersion', () => {
  it('sends nothing in development, nor without an account', async () => {
    await reportAppVersion(true);
    mockState.userId = null;
    await reportAppVersion(false);
    expect(mockState.sent).toHaveLength(0);
  });

  it('tries again after a failure, then sends once an hour, once per account', async () => {
    mockState.userId = 'a';
    mockState.online = false;
    await reportAppVersion(false);
    mockState.online = true;
    await reportAppVersion(false);
    await reportAppVersion(false);
    expect(mockState.sent).toHaveLength(1);
    expect(mockState.sent[0]).toMatchObject({ update: 'update-1', publishedAt: '2026-12-23T14:00:00.000Z', appVersion: '1.0.0', osVersion: '26.0' });
    // As the server wants it
    expect(mockState.sent[0].install).toMatch(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);

    mockState.userId = 'b';
    await reportAppVersion(false);
    expect(mockState.sent).toHaveLength(2);
    expect(mockState.sent[1].install).toBe(mockState.sent[0].install);
  });
});
