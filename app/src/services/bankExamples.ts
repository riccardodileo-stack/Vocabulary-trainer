// The example sentences of the built-in words (content/wordBank.ts): written by us, one per word
// and language, kept on the server (table bank_examples, branch `server`) so the dictionary can
// grow without a new version of the app. They are asked for once, when a training or a challenge
// round starts, and waited for at most BANK_EXAMPLES_TIMEOUT_MS: without an answer the round
// starts anyway (those words simply use the other sources, or have no example).
// What arrives is saved on the phone: the next rounds start at once, also offline.

import AsyncStorage from '@react-native-async-storage/async-storage';

import type { LanguageCode } from '@/domain/languages';

import { supabase } from './supabase';

/** The longest wait at the start of a round. */
export const BANK_EXAMPLES_TIMEOUT_MS = 3000;
const STORAGE_KEY = 'bank-examples';
/** A saved sentence is asked again after a month (so fixes on the server arrive). */
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
/** Ids per request (the server accepts 300 at most). */
const CHUNK = 300;

/** id|lang -> [saved at, sentence]; null = the server has none. */
type Saved = Record<string, [number, string | null]>;

let saved: Saved | null = null;
let reading: Promise<Saved> | null = null;

const keyOf = (id: string, lang: LanguageCode) => `${id}|${lang}`;

function readSaved(): Promise<Saved> {
  if (saved) return Promise.resolve(saved);
  reading ??= AsyncStorage.getItem(STORAGE_KEY)
    .then((text) => (text ? (JSON.parse(text) as Saved) : {}))
    .catch((): Saved => ({}))
    .then((value) => {
      saved = { ...value, ...saved };
      return saved;
    });
  return reading;
}

function isFresh(store: Saved, key: string, now: number): boolean {
  const entry = store[key];
  return !!entry && now - entry[0] < MAX_AGE_MS;
}

/** The sentence of a built-in word in `lang`, if it has already arrived (an old one is fine). */
export function bankExample(id: string, lang: LanguageCode): string | undefined {
  return saved?.[keyOf(id, lang)]?.[1] ?? undefined;
}

/** True when every sentence asked is already on the phone and fresh: nothing to wait for. */
export function hasBankExamples(ids: string[], langs: LanguageCode[]): boolean {
  if (!saved) return ids.length === 0;
  const store = saved;
  const now = Date.now();
  return ids.every((id) => langs.every((lang) => isFresh(store, keyOf(id, lang), now)));
}

async function download(ids: string[], langs: LanguageCode[]): Promise<void> {
  const store = await readSaved();
  const now = Date.now();
  const missing = [...new Set(ids)].filter((id) => langs.some((lang) => !isFresh(store, keyOf(id, lang), now)));
  if (missing.length === 0) return;
  for (let start = 0; start < missing.length; start += CHUNK) {
    const chunk = missing.slice(start, start + CHUNK);
    const { data, error } = await supabase.rpc('bank_examples', { p_ids: chunk, p_langs: langs });
    if (error) throw error;
    // Asked and not there: remembered as "none", so it isn't asked at every round
    for (const id of chunk) for (const lang of langs) store[keyOf(id, lang)] = [now, null];
    for (const row of (data ?? []) as { bank_id: string; lang: LanguageCode; sentence: string }[]) {
      const text = row.sentence?.trim();
      if (text) store[keyOf(row.bank_id, row.lang)] = [now, text];
    }
  }
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Storage full: the sentences still work for this session
  }
}

/**
 * Gets the sentences of these built-in words in these languages, waiting at most `timeoutMs`.
 * Never throws: offline or slow, it just returns (a late answer is still saved for later).
 */
export async function prefetchBankExamples(
  ids: string[],
  langs: LanguageCode[],
  timeoutMs = BANK_EXAMPLES_TIMEOUT_MS
): Promise<void> {
  if (ids.length === 0 || langs.length === 0) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, timeoutMs);
  });
  try {
    await Promise.race([download(ids, langs).catch(() => undefined), deadline]);
  } finally {
    clearTimeout(timer);
  }
}

/** Only for the tests: forget what was read. */
export function resetBankExamplesForTests() {
  saved = null;
  reading = null;
}
