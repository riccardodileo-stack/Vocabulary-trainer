import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { createWord } from '@/domain/word';
import { deleteAccount, signOut } from '@/services/account';
import { saveProgress } from '@/services/progress';
import { syncWords } from '@/services/words';
import { useActivityStore } from '@/store/activityStore';
import { useProfileStore } from '@/store/profileStore';
import { useProgressSyncStore } from '@/store/progressSyncStore';
import { useWordStore } from '@/store/wordStore';

import { deleteAccountHere, leaveAccount, NOT_SAVED } from '../leaveAccount';

let session: string | null = 'anna';
jest.mock('@/services/account', () => ({ currentUserId: jest.fn(), signOut: jest.fn(), deleteAccount: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
}));
jest.mock('@/store/wordDatabase', () => ({ openWordDatabase: null }));
jest.mock('@/services/words', () => ({ syncWords: jest.fn() }));
jest.mock('@/services/progress', () => ({ saveProgress: jest.fn() }));

const word = createWord({ source: 'en', target: 'it' }, { term: 'run', meanings: [{ text: 'correre', examples: [] }] });
const sent: string[] = [];
/** The server's table, in pages of one word; `ignores` = it says yes but does not save. */
let server: { id: string; updated_at: string; deleted: boolean; data: unknown }[] = [];
let ignores = false;

beforeEach(() => {
  session = 'anna';
  sent.length = 0;
  const { currentUserId } = jest.requireMock('@/services/account') as { currentUserId: jest.Mock };
  currentUserId.mockImplementation(async () => session);
  jest.mocked(signOut).mockImplementation(async () => void (session = null));
  jest.mocked(deleteAccount).mockImplementation(async () => void (session = null));
  server = [];
  ignores = false;
  jest.mocked(syncWords).mockImplementation(async (changes, since) => {
    for (const change of changes) {
      sent.push((change.deleted ? '-' : '+') + change.id);
      if (!ignores) server.push({ id: change.id, updated_at: change.updated_at, deleted: change.deleted === true, data: change.data });
    }
    const from = since === null || since.endsWith('00.000Z') === false ? 0 : Number(since.slice(0, 4)) - 2000;
    return { words: server.slice(from, from + 1), cursor: `${2000 + Math.min(from + 1, server.length)}-01-01T00:00:00.000Z`, more: server.length > from + 1 };
  });
  let rev = 0;
  jest.mocked(saveProgress).mockImplementation((async (data: unknown) => (data ? { saved: true, rev: ++rev, data } : { saved: false, rev, data: null })) as never);
  useWordStore.setState({ words: [word], dirty: [word.id], tombstones: [], syncedAs: null });
  useActivityStore.setState({ days: ['2026-12-23'], bestStreak: 1 });
  useProgressSyncStore.setState({ synced: null, sending: null });
  useProfileStore.setState({ userId: 'anna', isGuest: false, name: 'Anna' });
});

const other = createWord({ source: 'en', target: 'it' }, { term: 'walk', meanings: [{ text: 'camminare', examples: [] }] });

describe('signing out', () => {
  it('saves everything, checks it, then empties the phone without deleting anything on the server', async () => {
    useWordStore.setState({ words: [word, other], dirty: [word.id, other.id] });
    await leaveAccount();
    expect(sent.sort()).toEqual(['+' + word.id, '+' + other.id].sort());
    expect(session).toBeNull();
    expect(useWordStore.getState()).toMatchObject({ words: [], dirty: [], tombstones: [], syncedAs: null });
    expect(useActivityStore.getState()).toMatchObject({ days: [], bestStreak: 0 });
    expect(useProgressSyncStore.getState().synced).toBeNull();
    expect(useProfileStore.getState().name).toBe('');
  });
  const nothingLost = async (problem: string) => {
    await expect(leaveAccount()).rejects.toThrow(problem);
    expect(useWordStore.getState().words).toHaveLength(1);
    expect(useActivityStore.getState().days).toHaveLength(1);
  };
  it('without connection stays in, with everything', async () => {
    jest.mocked(syncWords).mockRejectedValue(new Error('offline'));
    await nothingLost(NOT_SAVED);
    expect(session).toBe('anna');
  });
  it('stays in if the progress is not saved', async () => {
    jest.mocked(saveProgress).mockRejectedValue(new Error('offline'));
    await nothingLost(NOT_SAVED);
    expect(session).toBe('anna');
  });
  it('stays in if the server said yes but a word is not there', async () => {
    ignores = true;
    await nothingLost(NOT_SAVED);
    expect(session).toBe('anna');
  });
  it('if the signing out itself fails the words stay', async () => {
    jest.mocked(signOut).mockRejectedValue(new Error('offline'));
    await nothingLost('offline');
  });
  it('a guest, already warned, goes out without waiting for the server', async () => {
    jest.mocked(syncWords).mockRejectedValue(new Error('offline'));
    useProfileStore.setState({ isGuest: true });
    await leaveAccount();
    expect(useWordStore.getState().words).toHaveLength(0);
  });
});

describe('deleting the account', () => {
  it('keeps or removes the words, as chosen', async () => {
    await deleteAccountHere({ removeWords: false });
    expect(useWordStore.getState().words).toHaveLength(1);
    await deleteAccountHere({ removeWords: true });
    expect(useWordStore.getState().words).toHaveLength(0);
  });
});
