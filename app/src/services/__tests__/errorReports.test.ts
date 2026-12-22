import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { captureError, flushErrors, setErrorPlace } from '../errorReports';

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
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '1.0.0' }, manifest2: { id: 'update-1' } } }));
jest.mock('expo-device', () => ({ osVersion: '26.0' }));

const mockState: { session: object | null; online: boolean; sent: { message: string; place: string }[] } = { session: {}, online: true, sent: [] };
jest.mock('../supabase', () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: mockState.session } }) },
    rpc: async (_name: string, args: { p_error: { message: string; place: string } }) => {
      if (!mockState.online) return { error: new Error('offline') };
      mockState.sent.push(args.p_error);
      return { error: null };
    },
  },
}));

beforeEach(() => {
  mockStorage.clear();
  Object.assign(mockState, { session: {}, online: true, sent: [] });
});

describe('captureError', () => {
  it('sends the error with the screen and the version, once per opening', async () => {
    setErrorPlace('challenge/[id]');
    await captureError(new TypeError('x is undefined'), true, false);
    await captureError(new TypeError('x is undefined'), true, false);
    expect(mockState.sent).toHaveLength(1);
    expect(mockState.sent[0]).toMatchObject({ message: 'TypeError: x is undefined', place: 'challenge/[id]', fatal: true, appVersion: '1.0.0', update: 'update-1' });
  });

  it('keeps it for later offline or before signing in', async () => {
    mockState.online = false;
    await captureError(new Error('one'), false, false);
    mockState.online = true;
    mockState.session = null;
    await captureError(new Error('two'), false, false);
    expect(mockState.sent).toHaveLength(0);
    mockState.session = {};
    await flushErrors();
    await flushErrors();
    expect(mockState.sent.map((error) => error.message)).toEqual(['Error: one', 'Error: two']);
  });

  it('sends nothing in development', async () => {
    await captureError(new Error('dev'), true, true);
    expect(mockState.sent).toHaveLength(0);
  });
});
