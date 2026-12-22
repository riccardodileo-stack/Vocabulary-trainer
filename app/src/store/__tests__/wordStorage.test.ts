import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import type { PersistStorage, StorageValue } from 'zustand/middleware';

import { createWord, type Word } from '@/domain/word';

import { createWordStorage, type SavedWords, type WordDatabase } from '../wordStorage';

// The types of Node are not among those of the app
type NodeSqlite = {
  DatabaseSync: new (path: string) => {
    exec: (sql: string) => void;
    prepare: (sql: string) => { all: () => unknown[]; run: (...params: string[]) => unknown };
  };
};
const { DatabaseSync } = require('node:sqlite') as NodeSqlite;

const mockEntries = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: async (key: string) => mockEntries.get(key) ?? null,
    setItem: async (key: string, value: string) => void mockEntries.set(key, value),
    removeItem: async (key: string) => void mockEntries.delete(key),
  },
}));
jest.mock('@/services/errorReports', () => ({ captureError: jest.fn() }));
let mockDatabase: WordDatabase;
jest.mock('../wordDatabase', () => ({ openWordDatabase: async () => mockDatabase }));

/** The SQLite of Node with the shape of expo-sqlite; `statements` counts the writes. */
function fakeDatabase() {
  const sqlite = new DatabaseSync(':memory:');
  const control = { broken: 0, statements: [] as { sql: string; params: string[] }[] };
  const database: WordDatabase = {
    execAsync: async (sql) => sqlite.exec(sql),
    getAllAsync: async <T>(sql: string) => sqlite.prepare(sql).all() as T[],
    runAsync: async (sql, params) => {
      await new Promise((resolve) => setTimeout(resolve, 0));
      if (control.broken > 0 && sql.includes('INTO state')) {
        control.broken -= 1;
        throw new Error('disk full');
      }
      control.statements.push({ sql, params });
      return sqlite.prepare(sql).run(...params);
    },
    withTransactionAsync: async (task) => {
      sqlite.exec('BEGIN');
      try {
        await task();
        sqlite.exec('COMMIT');
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return { database, control };
}

function word(term: string): Word {
  return createWord({ source: 'en', target: 'it' }, { term, meanings: [{ text: `it-${term}`, examples: ['"Ciao" \\ l’età 🐸\n'] }] } as Parameters<typeof createWord>[1]);
}

function value(words: Word[], more: Partial<SavedWords> = {}): StorageValue<SavedWords> {
  return { state: { words, tombstones: [], dirty: [], syncedAs: null, ...more }, version: 7 };
}

function oldStorage(entry: StorageValue<SavedWords> | null) {
  const old = { entry, reads: 0 };
  const storage: PersistStorage<SavedWords> = {
    getItem: async () => {
      old.reads += 1;
      return old.entry;
    },
    setItem: async (_name, next) => void (old.entry = next),
    removeItem: async () => void (old.entry = null),
  };
  return { old, storage };
}

const fail = (error: unknown) => {
  throw error;
};

describe('the words in the database', () => {
  test('the first time they are copied from the old entry, which stays as it was', async () => {
    const { database } = fakeDatabase();
    const entry = value([word('frog'), word('étude'), word('apple')], { dirty: ['x'], syncedAs: { userId: 'u', cursor: 'c' } });
    const { old, storage } = oldStorage(entry);
    expect(await createWordStorage(async () => database, storage, fail).getItem('words')).toEqual(entry);
    expect(old.entry).toBe(entry);
    old.reads = 0;
    expect(await createWordStorage(async () => database, storage, fail).getItem('words')).toEqual(entry);
    expect(old.reads).toBe(0);
  });

  test('a new phone has nothing', async () => {
    const { database } = fakeDatabase();
    expect(await createWordStorage(async () => database, oldStorage(null).storage, fail).getItem('words')).toBeNull();
  });

  test('a changed word writes one row and the order stays', async () => {
    const { database, control } = fakeDatabase();
    const words = Array.from({ length: 1200 }, (_, index) => word(`w${index}`));
    const { storage } = oldStorage(value(words));
    const saved = createWordStorage(async () => database, storage, fail);
    await saved.getItem('words');
    control.statements.length = 0;
    const next = words.map((item, index) => (index === 3 ? { ...item, term: 'changed' } : item));
    await saved.setItem('words', value(next));
    expect(control.statements).toHaveLength(1);
    expect(JSON.parse(control.statements[0].params[0])).toEqual([next[3]]);
    // Nothing changed: nothing written
    await saved.setItem('words', value(next));
    expect(control.statements).toHaveLength(1);
    expect(await createWordStorage(async () => database, storage, fail).getItem('words')).toEqual(value(next));
  });

  test('deleted and new words, changes made while writing', async () => {
    const { database } = fakeDatabase();
    const words = [word('a'), word('b'), word('c')];
    const { storage } = oldStorage(value(words));
    const saved = createWordStorage(async () => database, storage, fail);
    await saved.getItem('words');
    let current = words;
    const writes = [];
    for (let index = 0; index < 30; index += 1) {
      current = [...current.filter((_, position) => position !== 1), word(`n${index}`)];
      writes.push(saved.setItem('words', value(current, { dirty: [String(index)] })));
    }
    await Promise.all(writes);
    expect(await createWordStorage(async () => database, storage, fail).getItem('words')).toEqual(value(current, { dirty: ['29'] }));
  });

  test('a failed write leaves the database whole and goes with the next change', async () => {
    const { database, control } = fakeDatabase();
    const words = [word('a'), word('b')];
    const { storage } = oldStorage(value(words));
    const errors: unknown[] = [];
    const saved = createWordStorage(async () => database, storage, (error) => errors.push(error));
    await saved.getItem('words');
    const first = [{ ...words[0], term: 'A' }, words[1]];
    control.broken = 3;
    await saved.setItem('words', value(first, { dirty: ['a'] }));
    expect(errors).toHaveLength(1);
    expect(await createWordStorage(async () => database, storage, fail).getItem('words')).toEqual(value(words));
    const second = [first[0], { ...words[1], term: 'B' }];
    await saved.setItem('words', value(second, { dirty: ['a', 'b'] }));
    expect(await createWordStorage(async () => database, storage, fail).getItem('words')).toEqual(value(second, { dirty: ['a', 'b'] }));
  });

  test('without the database the old entry works as before', async () => {
    const words = [word('a')];
    const { old, storage } = oldStorage(value(words));
    const errors: unknown[] = [];
    const saved = createWordStorage(async () => fail(new Error('no module')), storage, (error) => errors.push(error));
    expect(await saved.getItem('words')).toEqual(value(words));
    await saved.setItem('words', value([]));
    expect(old.entry).toEqual(value([]));
    expect(errors).toHaveLength(1);
  });

  test('an old entry that can’t be read doesn’t stop the app', async () => {
    const { database } = fakeDatabase();
    const { storage } = oldStorage(null);
    storage.getItem = async () => fail(new Error('Row too big to fit into CursorWindow'));
    const errors: unknown[] = [];
    const saved = createWordStorage(async () => database, storage, (error) => errors.push(error));
    expect(await saved.getItem('words')).toBeNull();
    expect(errors).toHaveLength(1);
    const words = [word('a')];
    await saved.setItem('words', value(words));
    expect(await createWordStorage(async () => database, storage, fail).getItem('words')).toEqual(value(words));
  });
});

describe('the store', () => {
  beforeEach(() => {
    jest.resetModules();
    mockEntries.clear();
  });

  async function openApp() {
    jest.resetModules();
    const { useWordStore } = require('../wordStore') as typeof import('../wordStore');
    while (!useWordStore.persist.hasHydrated()) await new Promise((resolve) => setTimeout(resolve, 5));
    return useWordStore;
  }
  const settled = () => new Promise((resolve) => setTimeout(resolve, 60));

  test('words of an older version are upgraded, then changes last from one opening to the next', async () => {
    mockDatabase = fakeDatabase().database;
    const words = [word('frog'), word('apple')];
    const entry = JSON.stringify({ state: { words: words.map((item) => ({ ...item, updatedAt: undefined })) }, version: 6 });
    mockEntries.set('words', entry);

    let store = await openApp();
    expect(store.getState().words.map((item) => item.term)).toEqual(['frog', 'apple']);
    expect(store.getState().words[0].updatedAt).toBe(words[0].createdAt);
    store.getState().recordAnswer(words[0].id, true);
    store.getState().removeWord(words[1].id);
    const added = store.getState().addWord({ source: 'en', target: 'it' }, { term: 'pear', meanings: [{ text: 'pera', examples: [] }] } as never);
    const { words: before, dirty, tombstones } = store.getState();
    await settled();

    store = await openApp();
    expect(store.getState().words).toEqual(JSON.parse(JSON.stringify(before)));
    expect(store.getState().words[0].stats.correct).toBe(1);
    expect(store.getState().words[1].id).toBe(added.id);
    expect(store.getState().dirty).toEqual(dirty);
    expect(store.getState().tombstones).toEqual(tombstones);
    expect(mockEntries.get('words')).toBe(entry);
  });
});
