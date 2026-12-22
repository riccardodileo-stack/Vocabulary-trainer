// Today's words of the day for the active pair, with their state and actions.
// The server chooses them (services/dailyWords.ts): 5 a day per language pair, the day being
// the Italian one; level and categories changed during the day count from tomorrow
// (`fromTomorrow`); "I already know it" replaces the word, at most DAILY_REPLACEMENTS times a
// day. The last batch received is kept on the phone: offline it is shown if it is today's,
// otherwise the card asks to connect.

import { useEffect, useMemo, useState } from 'react';

import { WORD_BANK } from '@/content/wordBank';
import { dayKey } from '@/domain/dates';
import {
  DAILY_REPLACEMENTS,
  dailyExcludedIds,
  settingsFromTomorrow,
  suggestionToWordInput,
  type DailyLevel,
  type DailySuggestion,
} from '@/domain/dailyWords';
import type { LanguagePair } from '@/domain/languages';
import { normalizeText } from '@/domain/text';
import type { TopicId } from '@/domain/topics';
import { fetchDailyBatch, replaceDailyWord, type ServerDailyBatch } from '@/services/dailyWords';
import { haptic } from '@/services/haptics';
import { pairKey, useDailyStore, useKnownIds } from '@/store/dailyStore';
import { useActivePair, useSettingsStore } from '@/store/settingsStore';
import { useWordStore, useWordsOfPair } from '@/store/wordStore';

/** 'new' = still to decide, 'added' = in the vocabulary, 'known' = "I already know it". */
export type DailyWordState = 'new' | 'added' | 'known';

export type DailyWordItem = {
  suggestion: DailySuggestion;
  state: DailyWordState;
  /** Id of the vocabulary word, once added. */
  wordId?: string;
};

export type DailyWords = {
  /** error = the server can't be reached and there are no words of today on the phone. */
  status: 'loading' | 'ready' | 'error';
  items: DailyWordItem[];
  add: (suggestion: DailySuggestion) => void;
  setKnown: (suggestion: DailySuggestion, known: boolean) => void;
  retry: () => void;
  /** Replacements still possible today with "I already know it". */
  replacementsLeft: number;
  /** Level or categories changed after today's words came out: they apply tomorrow. */
  fromTomorrow: boolean;
};

/** Same categories in any order -> same key. */
function sameTopicsKey(topics: readonly TopicId[]): string {
  return [...topics].sort().join(',');
}

/** What the server must leave out for this user: ids only (the vocabulary stays here). */
function excludedFor(pair: LanguagePair, level: DailyLevel, topics: readonly TopicId[]): string[] {
  const words = useWordStore.getState().words.filter((word) => word.sourceLang === pair.source && word.targetLang === pair.target);
  const known = useDailyStore.getState().knownIds[pair.source] ?? [];
  return dailyExcludedIds(WORD_BANK, {
    pair,
    level,
    topics,
    knownIds: new Set(known),
    vocabularyTerms: new Set(words.map((word) => normalizeText(word.term))),
  });
}

function save(pair: LanguagePair, batch: ServerDailyBatch) {
  useDailyStore.getState().setBatch(pair, batch);
}

/** Level or categories of the words of the day changed today: they apply tomorrow. */
export function useDailySettingsFromTomorrow(): boolean {
  const pair = useActivePair();
  const level = useSettingsStore((state) => state.dailyLevel);
  const topics = useSettingsStore((state) => state.dailyTopics);
  const batch = useDailyStore((state) => state.batches[pairKey(pair)]);
  return settingsFromTomorrow(batch, level, topics);
}

/** "I already know it": the server puts another word in its place, while replacements last. */
function replaceKnown(pair: LanguagePair, suggestion: DailySuggestion) {
  const batch = useDailyStore.getState().batches[pairKey(pair)];
  if (!batch || (batch.replaced ?? 0) >= DAILY_REPLACEMENTS) return;
  if (!batch.suggestions.some((item) => item.id === suggestion.id)) return;
  replaceDailyWord(pair, suggestion.id, excludedFor(pair, batch.level, batch.topics ?? []))
    .then((next) => {
      // Marked again as unknown in the meantime (Undo): keep the word
      const stillKnown = (useDailyStore.getState().knownIds[pair.source] ?? []).includes(suggestion.id);
      if (stillKnown) save(pair, next);
    })
    .catch(() => {
      // Offline: it stays marked
    });
}

export function useDailyWords(): DailyWords {
  const pair = useActivePair();
  const level = useSettingsStore((state) => state.dailyLevel);
  const topics = useSettingsStore((state) => state.dailyTopics);
  const topicKey = sameTopicsKey(topics);
  const words = useWordsOfPair(pair);
  const knownIds = useKnownIds(pair.source);
  const batch = useDailyStore((state) => state.batches[pairKey(pair)]);
  const setKnownId = useDailyStore((state) => state.setKnown);
  const addWord = useWordStore((state) => state.addWord);

  const today = dayKey();
  const request = `${pair.source}-${pair.target}|${level}|${topicKey}|${today}`;
  /** The request the server has answered (this session); a failure leaves it unanswered. */
  const [answered, setAnswered] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const [pairPart, levelPart, topicPart] = request.split('|');
    const [source, target] = pairPart.split('-') as [LanguagePair['source'], LanguagePair['target']];
    const current = { source, target };
    const chosenTopics = (topicPart ? topicPart.split(',') : []) as TopicId[];
    // Asked every time (the server decides the day): adding a word doesn't ask again
    fetchDailyBatch(current, levelPart as DailyLevel, chosenTopics, excludedFor(current, levelPart as DailyLevel, chosenTopics))
      .then((next) => {
        if (cancelled) return;
        save(current, next);
        setAnswered(request);
        setFailed(null);
      })
      .catch((error) => {
        console.warn('Daily words error:', error);
        if (!cancelled) setFailed(request);
      });
    return () => {
      cancelled = true;
    };
  }, [request, attempt]);

  // Usable: confirmed by the server now, or saved today (offline, or while asking)
  const usable = batch !== undefined && (answered === request || batch.day === today);

  const items = useMemo<DailyWordItem[]>(() => {
    if (!usable) {
      return [];
    }
    const idByTerm = new Map(words.map((word) => [normalizeText(word.term), word.id]));

    return batch.suggestions.map((suggestion) => {
      const wordId = idByTerm.get(normalizeText(suggestion.term));
      const state: DailyWordState = wordId ? 'added' : knownIds.includes(suggestion.id) ? 'known' : 'new';
      return { suggestion, state, wordId };
    });
  }, [usable, batch, words, knownIds]);

  return {
    status: usable ? 'ready' : failed === request ? 'error' : 'loading',
    items,
    add: (suggestion) => {
      const exists = useWordStore
        .getState()
        .words.some(
          (word) =>
            word.sourceLang === pair.source &&
            word.targetLang === pair.target &&
            normalizeText(word.term) === normalizeText(suggestion.term)
        );
      if (!exists) {
        addWord(pair, suggestionToWordInput(suggestion));
        haptic('added');
      }
    },
    setKnown: (suggestion, known) => {
      setKnownId(pair.source, suggestion.id, known);
      if (known) {
        haptic('added');
        replaceKnown(pair, suggestion);
      }
    },
    retry: () => setAttempt((value) => value + 1),
    replacementsLeft: usable ? Math.max(0, DAILY_REPLACEMENTS - (batch.replaced ?? 0)) : 0,
    fromTomorrow: usable && settingsFromTomorrow(batch, level, topics),
  };
}
