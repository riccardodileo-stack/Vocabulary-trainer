// The vocabulary on the server (sync_words, supabase/migrations/*_words_sync.sql): what the
// phone sends and how what comes back is merged into the words on the phone.
// - every word carries the time of its last change (updatedAt): the most recent change wins;
// - a deleted word leaves a "tombstone" (id + time) until the server knows about it, so the
//   other phones remove it too;
// - two copies of the same word (same pair, same term) made on two phones become one: the most
//   recent stays, the other is deleted everywhere.

import type { LanguageCode, LanguagePair } from './languages';
import { isLanguageCode } from './languages';
import { fitWord } from './limits';
import { classifyMeanings, termKey, topicsOfMeanings, type Meaning, type Word } from './word';

/** A word deleted on this phone, until the server has it. */
export type Tombstone = { id: string; source: LanguageCode; target: LanguageCode; at: string };

/** One change sent to the server. */
export type WordChange = {
  id: string;
  source: LanguageCode;
  target: LanguageCode;
  data: Word | { id: string };
  updated_at: string;
  deleted: boolean;
};

/** One word as the server returns it. */
export type ServerWordRow = { id: string; data: unknown; updated_at: string; deleted: boolean };

/** At most this many changes per call (the server refuses more). */
export const SYNC_CHUNK = 500;

/** When the word was last changed (older words have only createdAt). */
export function wordUpdatedAt(word: Pick<Word, 'createdAt' | 'updatedAt'>): string {
  return word.updatedAt ?? word.createdAt;
}

function time(iso: string | undefined): number {
  const value = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(value) ? 0 : value;
}

export function wordChange(word: Word): WordChange {
  return {
    id: word.id,
    source: word.sourceLang,
    target: word.targetLang,
    data: fitWord(word),
    updated_at: wordUpdatedAt(word),
    deleted: false,
  };
}

export function tombstoneChange(tombstone: Tombstone): WordChange {
  return {
    id: tombstone.id,
    source: tombstone.source,
    target: tombstone.target,
    data: { id: tombstone.id },
    updated_at: tombstone.at,
    deleted: true,
  };
}

/**
 * What to send: everything (first sync of this account on this phone) or only the words
 * changed since the last sync, plus the deletions.
 */
export function changesToSend(words: Word[], tombstones: Tombstone[], dirtyIds: readonly string[], everything: boolean): WordChange[] {
  const dirty = new Set(dirtyIds);
  const changed = everything ? words : words.filter((word) => dirty.has(word.id));
  return [...changed.map(wordChange), ...tombstones.map(tombstoneChange)];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseMeaning(value: unknown): Meaning | null {
  if (!isRecord(value) || typeof value.text !== 'string' || !value.text.trim()) {
    return null;
  }
  return {
    ...(value as Meaning),
    examples: Array.isArray(value.examples) ? value.examples.filter((item): item is string => typeof item === 'string') : [],
  };
}

/**
 * A word sent by another phone of the same account, checked: the essentials must be there, the
 * rest gets its defaults. null = not usable (it is left out).
 */
export function parseSyncedWord(data: unknown, updatedAt: string): Word | null {
  if (!isRecord(data)) return null;
  const { id, sourceLang, targetLang, term } = data;
  if (typeof id !== 'string' || typeof term !== 'string' || !term.trim()) return null;
  if (!isLanguageCode(sourceLang) || !isLanguageCode(targetLang)) return null;
  const meanings = Array.isArray(data.meanings) ? data.meanings.map(parseMeaning).filter((item): item is Meaning => item !== null) : [];
  if (meanings.length === 0) return null;
  const stats = isRecord(data.stats) ? data.stats : {};
  const classified = classifyMeanings({ source: sourceLang, target: targetLang }, term, meanings);
  return {
    ...(data as Word),
    id,
    sourceLang,
    targetLang,
    term,
    meanings: classified,
    topics: topicsOfMeanings(classified),
    tags: Array.isArray(data.tags) ? data.tags.filter((tag): tag is string => typeof tag === 'string') : [],
    stats: {
      ...(stats as Word['stats']),
      correct: typeof stats.correct === 'number' ? stats.correct : 0,
      wrong: typeof stats.wrong === 'number' ? stats.wrong : 0,
      streak: typeof stats.streak === 'number' ? stats.streak : 0,
    },
    partOfSpeech: (typeof data.partOfSpeech === 'string' ? data.partOfSpeech : 'other') as Word['partOfSpeech'],
    partOfSpeechSource: (typeof data.partOfSpeechSource === 'string' ? data.partOfSpeechSource : 'guess') as Word['partOfSpeechSource'],
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : updatedAt,
    updatedAt,
  };
}

/** Same pair, same term (ignoring case, accents and spaces). */
function sameWordKey(word: Word): string {
  return `${word.sourceLang}>${word.targetLang}:${termKey(word.term)}`;
}

export type MergeResult = {
  words: Word[];
  /** Tombstones still to send (those the server now knows are gone). */
  tombstones: Tombstone[];
  /** Copies of the same word removed here: to delete on the server too. */
  removedCopies: Tombstone[];
  changed: boolean;
};

/**
 * Merges what the server sent into the phone's words: for each word the most recent change
 * wins (a deletion too); then two copies of the same word keep only the most recent.
 */
export function mergeServerWords(words: Word[], tombstones: Tombstone[], rows: ServerWordRow[], now: Date = new Date()): MergeResult {
  const byId = new Map(words.map((word) => [word.id, word]));
  const deletedHere = new Map(tombstones.map((tombstone) => [tombstone.id, tombstone]));
  let changed = false;

  for (const row of rows) {
    const local = byId.get(row.id);
    const deletion = deletedHere.get(row.id);
    if (row.deleted) {
      if (local && time(wordUpdatedAt(local)) <= time(row.updated_at)) {
        byId.delete(row.id);
        changed = true;
      }
      // The server knows: the tombstone has done its job
      if (deletion && time(deletion.at) <= time(row.updated_at)) deletedHere.delete(row.id);
      continue;
    }
    if (deletion && time(deletion.at) >= time(row.updated_at)) {
      // Deleted here after that change: the deletion is sent next
      continue;
    }
    if (local && time(wordUpdatedAt(local)) >= time(row.updated_at)) {
      continue;
    }
    const word = parseSyncedWord(row.data, row.updated_at);
    if (word) {
      byId.set(word.id, word);
      deletedHere.delete(row.id);
      changed = true;
    }
  }

  // Two copies of the same word: the most recent stays
  const kept = new Map<string, Word>();
  const removedCopies: Tombstone[] = [];
  for (const word of byId.values()) {
    const key = sameWordKey(word);
    const other = kept.get(key);
    if (!other) {
      kept.set(key, word);
      continue;
    }
    // At the same time the id decides: two phones must keep the same copy, or each deletes the other's
    const later = time(wordUpdatedAt(word)) - time(wordUpdatedAt(other)) || (word.id > other.id ? 1 : -1);
    const [winner, loser] = later > 0 ? [word, other] : [other, word];
    kept.set(key, winner);
    removedCopies.push({ id: loser.id, source: loser.sourceLang, target: loser.targetLang, at: now.toISOString() });
    changed = true;
  }

  // Same order as before, new words at the end
  const order = new Map(words.map((word, index) => [word.id, index]));
  const merged = [...kept.values()].sort((a, b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity));

  return {
    words: merged,
    tombstones: [...deletedHere.values(), ...removedCopies],
    removedCopies,
    changed: changed || deletedHere.size !== tombstones.length,
  };
}

/** The pair of languages with most words, or null without words. */
export function mainPair(words: readonly Word[]): LanguagePair | null {
  const counts = new Map<string, { pair: LanguagePair; words: number }>();
  let main: { pair: LanguagePair; words: number } | null = null;
  for (const { sourceLang, targetLang } of words) {
    if (!isLanguageCode(sourceLang) || !isLanguageCode(targetLang) || sourceLang === targetLang) continue;
    const key = `${sourceLang}-${targetLang}`;
    const entry = counts.get(key) ?? { pair: { source: sourceLang, target: targetLang }, words: 0 };
    entry.words += 1;
    counts.set(key, entry);
    if (!main || entry.words > main.words) main = entry;
  }
  return main?.pair ?? null;
}
