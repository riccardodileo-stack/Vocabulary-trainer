// Where the words of the day come from: the server (Supabase, `daily_words` and `daily_replace`,
// migration 20261220230000_daily_words.sql in the `server` branch). It decides the day (Italian
// time, for everybody: changing the phone's date gives nothing new), keeps each user's batch of
// the day (5 words, other settings count from tomorrow) and counts the replacements of
// "I already know it" (3 a day). Everybody with the same pair, level and categories gets the
// same words on the same day, except those he already knows (`exclude`, computed on the phone
// with dailyExcludedIds: the vocabulary never leaves the phone, only ids of the built-in list).
// The server sends ids of the built-in list (content/wordBank.ts); the words come from there.
// `p_list` says which lists this version knows, so newer words don't reach an older app.

import { BANK_LIST, WORD_BANK } from '@/content/wordBank';
import { suggestionFromEntry, type DailyLevel, type DailySuggestion } from '@/domain/dailyWords';
import type { LanguagePair } from '@/domain/languages';
import type { TopicId } from '@/domain/topics';

import { supabase } from './supabase';

export type ServerDailyBatch = {
  /** The day on the server (Italian time), YYYY-MM-DD. */
  day: string;
  level: DailyLevel;
  topics: TopicId[];
  suggestions: DailySuggestion[];
  replaced: number;
};

type RawBatch = { day: string; level: DailyLevel; topics: TopicId[] | null; ids: string[] | null; replaced: number | null };

/** The server refuses longer lists (and the words of the day with them): now the built-in list is shorter. */
const MAX_EXCLUDED = 2000;

const byId = new Map(WORD_BANK.map((entry) => [entry.id, entry]));

function toBatch(raw: RawBatch, pair: LanguagePair): ServerDailyBatch {
  // Ids this version doesn't know are skipped (a batch made today on another, newer phone)
  const suggestions = (raw.ids ?? []).flatMap((id) => {
    const entry = byId.get(id);
    return entry ? [suggestionFromEntry(entry, pair)] : [];
  });
  return { day: raw.day, level: raw.level, topics: raw.topics ?? [], suggestions, replaced: raw.replaced ?? 0 };
}

/** Today's words for this pair: the saved ones, or new ones with these settings. */
export async function fetchDailyBatch(pair: LanguagePair, level: DailyLevel, topics: TopicId[], exclude: string[]): Promise<ServerDailyBatch> {
  const { data, error } = await supabase.rpc('daily_words', {
    p_source: pair.source,
    p_target: pair.target,
    p_level: level,
    p_topics: topics,
    p_exclude: exclude.slice(0, MAX_EXCLUDED),
    p_list: BANK_LIST,
  });
  if (error) throw error;
  return toBatch(data as RawBatch, pair);
}

/** "I already know it": the batch with `id` replaced (unchanged when no replacement is left). */
export async function replaceDailyWord(pair: LanguagePair, id: string, exclude: string[]): Promise<ServerDailyBatch> {
  const { data, error } = await supabase.rpc('daily_replace', {
    p_source: pair.source,
    p_target: pair.target,
    p_id: id,
    p_exclude: exclude.slice(0, MAX_EXCLUDED),
    p_list: BANK_LIST,
  });
  if (error) throw error;
  return toBatch(data as RawBatch, pair);
}
