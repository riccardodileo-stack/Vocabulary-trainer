// The progress kept on the server besides the words: training days (the streak), days with a
// bonus save, record, perfect quizzes, completed blocks, dates of the medals and words marked
// "I already know it". The phone stays the place where it lives (everything works offline); here
// are the rules to put together the copy of the phone and the one of the server, when the same
// account is used on two phones or after a change of phone. Pure functions: the calls are in
// services/progress.ts, the moments in hooks/useProgressSync.ts.

import { ACTIVITY_DAYS_KEPT } from './activity';
import type { DayKey } from './dates';
import { isLanguageCode, type LanguageCode } from './languages';

export type Progress = {
  days: DayKey[];
  bonusSaveDays: DayKey[];
  bestStreak: number;
  perfectQuizzes: number;
  blockCompletions: Record<string, number>;
  /** ISO date by tierKey ("words:silver"). */
  reachedAt: Record<string, string>;
  /** Ids of the built-in list, per studied language. */
  knownIds: Partial<Record<LanguageCode, string[]>>;
};

export const NO_PROGRESS: Progress = {
  days: [],
  bonusSaveDays: [],
  bestStreak: 0,
  perfectQuizzes: 0,
  blockCompletions: {},
  reachedAt: {},
  knownIds: {},
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []);
const days = (value: unknown): DayKey[] => strings(value).filter((day) => DAY.test(day)) as DayKey[];
const count = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/** The copy of the server, whatever it holds: what isn't understood is left out. */
export function parseProgress(value: unknown): Progress {
  if (!isRecord(value)) return NO_PROGRESS;
  return {
    days: days(value.days),
    bonusSaveDays: days(value.bonusSaveDays),
    bestStreak: count(value.bestStreak),
    perfectQuizzes: count(value.perfectQuizzes),
    blockCompletions: Object.fromEntries(
      Object.entries(isRecord(value.blockCompletions) ? value.blockCompletions : {}).flatMap(([id, times]) => (count(times) > 0 ? [[id, count(times)]] : []))
    ),
    reachedAt: Object.fromEntries(
      Object.entries(isRecord(value.reachedAt) ? value.reachedAt : {}).filter(
        (entry): entry is [string, string] => typeof entry[1] === 'string' && !Number.isNaN(Date.parse(entry[1]))
      )
    ),
    knownIds: Object.fromEntries(
      Object.entries(isRecord(value.knownIds) ? value.knownIds : {}).flatMap(([language, ids]) => (isLanguageCode(language) ? [[language, strings(ids)]] : []))
    ),
  };
}

const union = <T extends string>(a: readonly T[], b: readonly T[]): T[] => [...new Set([...a, ...b])].sort();
const keysOf = (...records: object[]): string[] => [...new Set(records.flatMap((record) => Object.keys(record)))].sort();

/** What the phone counted since `base` is added to the server's number. */
const addUp = (base: number, local: number, server: number): number => server + Math.max(0, local - base);

/**
 * The phone's copy and the server's one put together. `base` is the copy both had after the last
 * sync (nothing on a new phone): it tells what changed on this phone since then, so the quizzes
 * done on two phones add up and a word taken off "I already know it" doesn't come back.
 */
export function mergeProgress(base: Progress, local: Progress, server: Progress): Progress {
  const blocks: [string, number][] = keysOf(local.blockCompletions, server.blockCompletions).map((id) => [
    id,
    addUp(base.blockCompletions[id] ?? 0, local.blockCompletions[id] ?? 0, server.blockCompletions[id] ?? 0),
  ]);
  const reached: [string, string][] = keysOf(local.reachedAt, server.reachedAt).map((key) => {
    // The first time counts
    const dates = [local.reachedAt[key], server.reachedAt[key]].filter((date): date is string => !!date);
    return [key, dates.sort((a, b) => Date.parse(a) - Date.parse(b))[0]];
  });
  const known = keysOf(local.knownIds, server.knownIds).map((key) => {
    const language = key as LanguageCode;
    const mine = local.knownIds[language] ?? [];
    const removed = new Set((base.knownIds[language] ?? []).filter((id) => !mine.includes(id)));
    return [language, union(mine, (server.knownIds[language] ?? []).filter((id) => !removed.has(id)))];
  });
  return {
    days: union(local.days, server.days).slice(-ACTIVITY_DAYS_KEPT),
    bonusSaveDays: union(local.bonusSaveDays, server.bonusSaveDays),
    bestStreak: Math.max(local.bestStreak, server.bestStreak),
    perfectQuizzes: addUp(base.perfectQuizzes, local.perfectQuizzes, server.perfectQuizzes),
    blockCompletions: Object.fromEntries(blocks.filter(([, times]) => times > 0)),
    reachedAt: Object.fromEntries(reached),
    knownIds: Object.fromEntries(known.filter(([, ids]) => ids.length > 0)),
  };
}

/** Same content, whatever the order of lists and keys. */
export function sameProgress(a: Progress, b: Progress): boolean {
  const text = (progress: Progress) => JSON.stringify(mergeProgress(NO_PROGRESS, progress, NO_PROGRESS));
  return text(a) === text(b);
}
