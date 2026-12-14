// Calls to the server for the vocabulary: the user's own words kept in sync between phones
// (sync_words) and the dictionary of a friend (friend_words).
// See supabase/migrations/*_words_sync.sql on the `server` branch.

import { isLanguageCode, type LanguageCode } from '@/domain/languages';
import type { ServerWordRow, WordChange } from '@/domain/wordSync';

import { supabase } from './supabase';

export type SyncPage = { cursor: string; more: boolean; words: ServerWordRow[] };

/** Sends the changes and gets the words changed on the server after `since` (null = all). */
export async function syncWords(changes: WordChange[], since: string | null): Promise<SyncPage> {
  const { data, error } = await supabase.rpc('sync_words', { p_changes: changes, p_since: since });
  if (error) throw error;
  const page = data as Partial<SyncPage> | null;
  return {
    cursor: typeof page?.cursor === 'string' ? page.cursor : new Date().toISOString(),
    more: page?.more === true,
    words: Array.isArray(page?.words) ? page.words : [],
  };
}

/** A word of a friend's dictionary: only what is needed to look at it and copy it. */
export type FriendWord = {
  id: string;
  source: LanguageCode;
  target: LanguageCode;
  term: string;
  meanings: { text: string; note?: string }[];
  topics: string[];
  partOfSpeech?: string;
  level?: string;
};

function parseFriendWord(value: unknown): FriendWord | null {
  const item = value as Record<string, unknown> | null;
  if (!item || typeof item.term !== 'string' || !isLanguageCode(item.source) || !isLanguageCode(item.target)) {
    return null;
  }
  const meanings = (Array.isArray(item.meanings) ? item.meanings : [])
    .map((meaning) => meaning as Record<string, unknown>)
    .filter((meaning) => meaning && typeof meaning.text === 'string')
    .map((meaning) => ({
      text: meaning.text as string,
      ...(typeof meaning.note === 'string' && meaning.note ? { note: meaning.note } : {}),
    }));
  if (meanings.length === 0) return null;
  return {
    id: String(item.id),
    source: item.source,
    target: item.target,
    term: item.term,
    meanings,
    topics: Array.isArray(item.topics) ? item.topics.filter((topic): topic is string => typeof topic === 'string') : [],
    partOfSpeech: typeof item.partOfSpeech === 'string' ? item.partOfSpeech : undefined,
    level: typeof item.level === 'string' ? item.level : undefined,
  };
}

/** The words of a friend (errors not_friends, or hidden if they don't share their studies). */
export async function fetchFriendWords(friendId: string): Promise<FriendWord[]> {
  const { data, error } = await supabase.rpc('friend_words', { p_friend: friendId });
  if (error) throw error;
  return (Array.isArray(data) ? data : []).map(parseFriendWord).filter((word): word is FriendWord => word !== null);
}
