// All words of every language pair. Components read them with the hooks
// at the bottom and change them only through the actions defined here.

import { useMemo } from 'react';
import { create } from 'zustand';
import { persist, type PersistStorage } from 'zustand/middleware';

import { mergeWords, type MergeResult } from '@/domain/backup';
import { wordUpdatedAt, type Tombstone } from '@/domain/wordSync';
import type { LanguagePair } from '@/domain/languages';
import {
  belongsToPair,
  classifyMeanings,
  createWord,
  hasSameTerm,
  statsAfterAnswer,
  statsAfterChoice,
  topicsOfMeanings,
  withClassification,
  type NewWordInput,
  type Word,
} from '@/domain/word';

import { captureError } from '@/services/errorReports';

import { persistStorage } from './persistStorage';
import { openWordDatabase } from './wordDatabase';
import { createWordStorage, type SavedWords } from './wordStorage';

type WordState = {
  words: Word[];
  /** Words deleted here that the server doesn't know about yet (hooks/useWordSync.ts). */
  tombstones: Tombstone[];
  /** Ids of the words changed since the last sync. */
  dirty: string[];
  /** Account of the last sync and position in the server's changes (null = never synced). */
  syncedAs: { userId: string; cursor: string } | null;

  addWord: (pair: LanguagePair, input: NewWordInput) => Word;
  updateWord: (id: string, changes: Partial<Omit<Word, 'id'>>) => void;
  removeWord: (id: string) => void;
  /** Adds the words of a backup without creating duplicates. */
  importWords: (imported: Word[]) => Omit<MergeResult, 'words'>;
  /** Updates the stats of a word after a quiz answer and marks today as a training day. */
  recordAnswer: (id: string, correct: boolean) => void;
  /** A multiple-choice answer: half a box up, or one box down (statsAfterChoice). */
  recordChoiceAnswer: (id: string, correct: boolean) => void;
};

/**
 * Saved data of older versions -> current shape. `version` is the number saved
 * with the data; every step upgrades by one version.
 */
function migrate(persisted: unknown, version: number): SavedWords {
  const state = persisted as SavedWords;
  // Words saved by older versions miss some of today's fields: they are filled below

  if (version < 2) {
    // v2 adds stats.lastAnsweredAt (spaced repetition). The best guess for
    // old words is the last mistake; words never wrong become "new" (due at once).
    state.words = state.words.map((word) => ({
      ...word,
      stats: { ...word.stats, lastAnsweredAt: word.stats.lastAnsweredAt ?? word.stats.lastWrongAt },
    }));
  }

  if (version < 3) {
    // v3 adds topics and kind of word: suggested by the topic network and the offline
    // rules; the kind is then checked on Wiktionary in the background (useWordKindCheck).
    state.words = state.words.map(withClassification);
  }

  if (version < 5) {
    // v4 recomputed the topics of the whole word with a new model; v5 moves the topics onto
    // each meaning ("stroke" = "ictus" -> health, = "colpo" -> none). Topics chosen by hand
    // for the word go to all its meanings; the automatic ones are suggested again per meaning.
    state.words = state.words.map((word) => {
      const byUser = word.topicsByUser === true;
      const meanings = classifyMeanings(
        { source: word.sourceLang, target: word.targetLang },
        word.term,
        word.meanings.map((meaning) =>
          byUser ? { ...meaning, topics: word.topics, topicsByUser: true } : { ...meaning, topics: undefined }
        )
      );
      const { topicsByUser: _old, ...rest } = word;
      return { ...rest, meanings, topics: topicsOfMeanings(meanings) };
    });
  }

  if (version < 6) {
    // v6: the topics also come from Wiktionary senses (content/senseTopics.ts): the automatic
    // topics of every meaning are suggested again; those chosen by hand stay as they are.
    state.words = state.words.map((word) => {
      const meanings = classifyMeanings(
        { source: word.sourceLang, target: word.targetLang },
        word.term,
        word.meanings.map((meaning) => (meaning.topicsByUser ? meaning : { ...meaning, topics: undefined }))
      );
      return { ...word, meanings, topics: topicsOfMeanings(meanings) };
    });
  }

  if (version < 7) {
    // v7: the vocabulary is also on the server. The time of the last change of older words
    // is the latest between creation and last answer; everything is sent at the first sync.
    state.words = state.words.map((word) => {
      const answered = word.stats.lastAnsweredAt;
      return { ...word, updatedAt: answered && answered > word.createdAt ? answered : word.createdAt };
    });
    state.tombstones = [];
    state.dirty = [];
    state.syncedAs = null;
  }

  return state;
}

/**
 * The words after a change made on this phone: the changed and new ones get the time of the
 * change and are marked to send, the missing ones leave a tombstone. Every action goes through
 * here, so nothing is forgotten by the sync.
 */
function changed(state: WordState, words: Word[]): Pick<WordState, 'words' | 'tombstones' | 'dirty'> {
  const now = new Date().toISOString();
  const before = new Map(state.words.map((word) => [word.id, word]));
  const dirty = new Set(state.dirty);
  const stamped = words.map((word) => {
    if (before.get(word.id) === word) {
      return word;
    }
    dirty.add(word.id);
    // A time not earlier than the previous one, even if the phone's clock went back
    const previous = before.get(word.id);
    const at = previous && wordUpdatedAt(previous) >= now ? new Date(Date.parse(wordUpdatedAt(previous)) + 1).toISOString() : now;
    return { ...word, updatedAt: at };
  });
  const kept = new Set(words.map((word) => word.id));
  const tombstones = [...state.tombstones];
  for (const word of state.words) {
    if (!kept.has(word.id)) {
      dirty.delete(word.id);
      tombstones.push({ id: word.id, source: word.sourceLang, target: word.targetLang, at: now });
    }
  }
  return { words: stamped, tombstones, dirty: [...dirty] };
}

/** One row per word in SQLite (wordStorage.ts); on the web AsyncStorage, like the other stores. */
const oldStorage = persistStorage as PersistStorage<SavedWords>;
const storage: PersistStorage<SavedWords> = openWordDatabase
  ? createWordStorage(openWordDatabase, oldStorage, (error) => {
      if (__DEV__) console.warn('Words on the phone', error);
      captureError(error, false);
    })
  : oldStorage;

export const useWordStore = create<WordState>()(
  persist(
    (set, get) => ({
      words: [],
      tombstones: [],
      dirty: [],
      syncedAs: null,

      addWord: (pair, input) => {
        const word = createWord(pair, input);
        // A word already there never becomes two: it only gets the translations it misses
        const { words } = mergeWords(get().words, [word]);
        set((state) => changed(state, words));
        return get().words.find((item) => belongsToPair(item, pair) && hasSameTerm(item, input.term)) ?? word;
      },

      updateWord: (id, changes) =>
        set((state) =>
          changed(state, state.words.map((word) => {
            if (word.id !== id) {
              return word;
            }
            const updated = { ...word, ...changes };
            if (!changes.meanings) {
              return updated;
            }
            // New or changed meanings get their topics; the word's topics follow its meanings
            const meanings = classifyMeanings(
              { source: updated.sourceLang, target: updated.targetLang },
              updated.term,
              changes.meanings
            );
            return { ...updated, meanings, topics: topicsOfMeanings(meanings) };
          }))
        ),

      removeWord: (id) => set((state) => changed(state, state.words.filter((word) => word.id !== id))),

      importWords: (imported) => {
        const { words, ...result } = mergeWords(get().words, imported);
        set((state) => changed(state, words));
        return result;
      },

      recordAnswer: (id, correct) => {
        set((state) =>
          changed(state, state.words.map((word) => (word.id === id ? { ...word, stats: statsAfterAnswer(word.stats, correct) } : word)))
        );
      },

      recordChoiceAnswer: (id, correct) => {
        set((state) =>
          changed(state, state.words.map((word) => (word.id === id ? { ...word, stats: statsAfterChoice(word.stats, correct) } : word)))
        );
      },
    }),
    {
      name: 'words',
      // Increase and extend `migrate` when the saved Word shape changes
      version: 7,
      migrate,
      storage,
      partialize: ({ words, tombstones, dirty, syncedAs }) => ({ words, tombstones, dirty, syncedAs }),
    }
  )
);

/** Words of one language pair (e.g. English -> Italian). */
export function useWordsOfPair({ source, target }: LanguagePair): Word[] {
  const words = useWordStore((state) => state.words);
  return useMemo(
    () => words.filter((word) => belongsToPair(word, { source, target })),
    [words, source, target]
  );
}

export function useWord(id: string): Word | undefined {
  return useWordStore((state) => state.words.find((word) => word.id === id));
}
