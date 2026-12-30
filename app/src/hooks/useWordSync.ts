// Keeps the vocabulary on the server (services/words.ts, domain/wordSync.ts): the phone stays the
// place where the words live (everything works offline), the server keeps a copy so the words
// follow the account on another phone and friends can browse them.
// When: at start, when the app comes back to the foreground and a few seconds after a change.
// The first time with an account everything is sent and everything is received ("merge": the
// words of both sides stay together; the same word on both sides keeps the most recent copy).
// Mounted once in app/_layout.tsx, only with an account (guests too).

import { useEffect } from 'react';

import { changesToSend, mainPair, mergeServerWords, SYNC_CHUNK, wordUpdatedAt, type WordChange } from '@/domain/wordSync';
import { onForeground } from '@/hooks/foreground';
import { currentUserId } from '@/services/account';
import { syncWords } from '@/services/words';
import { useOnboardingStore } from '@/store/onboardingStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useWordStore } from '@/store/wordStore';

/** Wait after a change, so a quiz or a list of edits sends once. */
const SYNC_DELAY_MS = 4000;
/** Changes committed on the server while another phone was reading: asked again for safety. */
const OVERLAP_MS = 2 * 60 * 1000;
/** At most this many pages per sync (1000 words each), then the next occasion goes on. */
const MAX_PAGES = 20;

let running: Promise<void> | null = null;
let again = false;

function later(a: string, b: string): string {
  return Date.parse(a) >= Date.parse(b) ? a : b;
}

async function runSync(): Promise<void> {
  const userId = await currentUserId();
  if (!userId) return;

  const start = useWordStore.getState();
  const sameAccount = start.syncedAs?.userId === userId;
  const changes = changesToSend(start.words, start.tombstones, start.dirty, !sameAccount);
  let since = sameAccount && start.syncedAs ? new Date(Date.parse(start.syncedAs.cursor) - OVERLAP_MS).toISOString() : null;
  let cursor = sameAccount && start.syncedAs ? start.syncedAs.cursor : null;

  // The changes go in groups; the first answer already carries the server's words
  const chunks: WordChange[][] = [];
  for (let index = 0; index < changes.length; index += SYNC_CHUNK) {
    chunks.push(changes.slice(index, index + SYNC_CHUNK));
  }
  if (chunks.length === 0) chunks.push([]);

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const chunk = chunks.shift() ?? [];
    const result = await syncWords(chunk, since);
    const state = useWordStore.getState();
    // What was sent and hasn't changed again in the meantime is no longer to send
    const sent = new Map(chunk.map((change) => [change.id, change.updated_at]));
    const stillDirty = state.dirty.filter((id) => {
      const word = state.words.find((item) => item.id === id);
      return !word || !sent.has(id) || wordUpdatedAt(word) !== sent.get(id);
    });
    const sentDeletions = new Set(chunk.filter((change) => change.deleted).map((change) => `${change.id}@${change.updated_at}`));
    const tombstones = state.tombstones.filter((tombstone) => !sentDeletions.has(`${tombstone.id}@${tombstone.at}`));
    const merged = mergeServerWords(state.words, tombstones, result.words);
    cursor = cursor ? later(cursor, result.cursor) : result.cursor;
    useWordStore.setState({
      words: merged.changed ? merged.words : state.words,
      tombstones: merged.tombstones,
      dirty: stillDirty,
    });
    since = result.cursor;
    if (chunks.length === 0 && !result.more) break;
  }
  // Saved only at the end: an interrupted first sync starts again from the beginning
  if (cursor) {
    useWordStore.setState({ syncedAs: { userId, cursor } });
    takeLanguages();
  }
}

/**
 * On a new phone, after "I already have an account": the languages are the ones of the phone, and who
 * studies another pair would find an empty dictionary. The pair with most words is opened.
 */
function takeLanguages() {
  if (!useOnboardingStore.getState().languagesFromWords) return;
  const pair = mainPair(useWordStore.getState().words);
  if (pair) useSettingsStore.setState({ studyLanguage: pair.source, nativeLanguage: pair.target });
  useOnboardingStore.getState().languagesTaken();
}

/** Syncs now (or right after the sync already running). Errors: tried again next time. */
export function syncWordsNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = runSync()
    .catch(() => {
      // Offline, server not updated yet or too many words: next occasion
    })
    .finally(() => {
      running = null;
      if (again) {
        again = false;
        syncWordsNow();
      }
    });
  return running;
}

export function useWordSync(enabled: boolean) {
  useEffect(() => {
    if (!enabled) {
      return;
    }
    syncWordsNow();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = useWordStore.subscribe((state, previous) => {
      if (state.dirty !== previous.dirty && state.dirty.length > 0) {
        clearTimeout(timer);
        timer = setTimeout(syncWordsNow, SYNC_DELAY_MS);
      } else if (state.tombstones !== previous.tombstones && state.tombstones.length > previous.tombstones.length) {
        clearTimeout(timer);
        timer = setTimeout(syncWordsNow, SYNC_DELAY_MS);
      }
    });
    // Back in the app (not after a few seconds away: hooks/foreground.ts)
    const stopForeground = onForeground(syncWordsNow);
    return () => {
      clearTimeout(timer);
      unsubscribe();
      stopForeground();
    };
  }, [enabled]);
}
