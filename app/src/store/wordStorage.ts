// How the words are saved on the phone: a SQLite database with one row per word, so an answer
// writes one row and not the whole vocabulary, and there is no limit of size (on Android the
// entry of AsyncStorage used before can't be read any more beyond about 2 MB).
//
// For the store nothing changes: it is a `storage` of zustand's `persist`, which hands over the
// whole state at every change. Actions make a new object only for the words they touch, so the
// words to write are the ones that are not the same object as last time.
//
// The first time, the words are copied here from the old entry of AsyncStorage, which stays as
// it was (a safety copy, never read again unless the database can't be opened).

import type { PersistStorage, StorageValue } from 'zustand/middleware';

import type { Word } from '@/domain/word';
import type { Tombstone } from '@/domain/wordSync';

export type SavedWords = {
  words: Word[];
  tombstones: Tombstone[];
  dirty: string[];
  syncedAs: { userId: string; cursor: string } | null;
};

/** The part of expo-sqlite used here (the tests use the SQLite of Node). */
export type WordDatabase = {
  execAsync: (sql: string) => Promise<void>;
  runAsync: (sql: string, params: string[]) => Promise<unknown>;
  getAllAsync: <T>(sql: string) => Promise<T[]>;
  withTransactionAsync: (task: () => Promise<void>) => Promise<void>;
};

/** Rows written by one statement. */
const CHUNK = 500;
const ATTEMPTS = 3;

const CREATE_TABLES = `
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS words (id TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS state (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
`;
// An updated row keeps its place, so the words come back in the same order
const SAVE_WORDS = `
  INSERT INTO words (id, data) SELECT json_extract(value, '$.id'), value FROM json_each(?) WHERE true
  ON CONFLICT (id) DO UPDATE SET data = excluded.data`;
const DELETE_WORDS = 'DELETE FROM words WHERE id IN (SELECT value FROM json_each(?))';
const SAVE_STATE = 'INSERT INTO state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value';

async function attempt<T>(task: () => Promise<T>): Promise<T> {
  for (let count = 1; ; count += 1) {
    try {
      return await task();
    } catch (error) {
      if (count === ATTEMPTS) throw error;
      await new Promise((resolve) => setTimeout(resolve, count * 100));
    }
  }
}

/**
 * Never throws: without an answer the app would stay on the splash screen. If the database can't
 * be opened, for this opening of the app the words are read and saved in `oldStorage`, as before;
 * the server's copy (hooks/useWordSync.ts) fills in what is missing.
 */
export function createWordStorage(
  open: () => Promise<WordDatabase>,
  oldStorage: PersistStorage<SavedWords>,
  onError: (error: unknown) => void
): PersistStorage<SavedWords> {
  let database: WordDatabase | null = null;
  // What the database holds, to write only the differences
  let savedWords = new Map<string, Word>();
  let savedState = new Map<string, string>();
  // One write at a time; the changes made meanwhile go together in the next one
  let next: StorageValue<SavedWords> | null = null;
  let writing: Promise<void> | null = null;

  async function write(db: WordDatabase, { state, version }: StorageValue<SavedWords>): Promise<void> {
    const words = new Map(state.words.map((word) => [word.id, word]));
    const changed = [...words.values()].filter((word) => savedWords.get(word.id) !== word);
    const removed = [...savedWords.keys()].filter((id) => !words.has(id));
    const values = new Map([
      ['version', JSON.stringify(version ?? 0)],
      ['tombstones', JSON.stringify(state.tombstones ?? [])],
      ['dirty', JSON.stringify(state.dirty ?? [])],
      ['syncedAs', JSON.stringify(state.syncedAs ?? null)],
    ]);
    const changedValues = [...values].filter(([key, value]) => savedState.get(key) !== value);
    if (changed.length === 0 && removed.length === 0 && changedValues.length === 0) return;

    // All or nothing: a word and its mark "to send" are never saved one without the other
    await db.withTransactionAsync(async () => {
      for (let index = 0; index < changed.length; index += CHUNK) {
        await db.runAsync(SAVE_WORDS, [JSON.stringify(changed.slice(index, index + CHUNK))]);
      }
      if (removed.length > 0) await db.runAsync(DELETE_WORDS, [JSON.stringify(removed)]);
      for (const entry of changedValues) await db.runAsync(SAVE_STATE, entry);
    });
    savedWords = words;
    savedState = values;
  }

  async function writeAll(db: WordDatabase): Promise<void> {
    while (next) {
      const value = next;
      next = null;
      try {
        await attempt(() => write(db, value));
      } catch (error) {
        // The differences stay: the next change writes these too
        onError(error);
      }
    }
    writing = null;
  }

  async function read(db: WordDatabase): Promise<StorageValue<SavedWords> | null> {
    await db.execAsync(CREATE_TABLES);
    const values = new Map((await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM state')).map((row) => [row.key, row.value]));
    const version = values.get('version');
    if (version === undefined) return null;
    const rows = await db.getAllAsync<{ data: string }>('SELECT data FROM words ORDER BY rowid');
    const words = rows.map((row) => JSON.parse(row.data) as Word);
    savedWords = new Map(words.map((word) => [word.id, word]));
    savedState = values;
    return {
      state: {
        words,
        tombstones: JSON.parse(values.get('tombstones') ?? '[]'),
        dirty: JSON.parse(values.get('dirty') ?? '[]'),
        syncedAs: JSON.parse(values.get('syncedAs') ?? 'null'),
      },
      version: JSON.parse(version),
    };
  }

  /** The entry of AsyncStorage: null when there is none or it can't be read. */
  async function readOld(name: string): Promise<StorageValue<SavedWords> | null> {
    try {
      return await attempt(async () => oldStorage.getItem(name));
    } catch (error) {
      onError(error);
      return null;
    }
  }

  return {
    getItem: async (name) => {
      try {
        const db = await attempt(open);
        const saved = await attempt(() => read(db));
        database = db;
        if (saved) return saved;
      } catch (error) {
        onError(error);
        return readOld(name);
      }
      // First time with the database: the words are still in the old entry
      const old = await readOld(name);
      if (old) {
        next = old;
        writing = writeAll(database);
        await writing;
      }
      return old;
    },

    setItem: async (name, value) => {
      if (!database) {
        try {
          await oldStorage.setItem(name, value);
        } catch (error) {
          onError(error);
        }
        return;
      }
      next = value;
      writing ??= writeAll(database);
      await writing;
    },

    removeItem: async (name) => {
      await oldStorage.removeItem(name);
      if (!database) return;
      await database.execAsync('DELETE FROM words; DELETE FROM state;');
      savedWords = new Map();
      savedState = new Map();
    },
  };
}
