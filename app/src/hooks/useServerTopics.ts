// The word form asks the server the topics of the translations the phone doesn't know, a moment
// after the user stops typing: without waiting for the word to be saved, as
// hooks/useServerTopicCheck.ts does (which stays for the words saved offline).

import { useEffect, useState } from 'react';

import type { LanguagePair } from '@/domain/languages';
import { normalizeText } from '@/domain/text';
import { isTopicId, type TopicId } from '@/domain/topics';
import type { Word } from '@/domain/word';
import { classifyOnServer } from '@/services/topicServer';

/** Wait after the last key before asking. */
const TYPING_DELAY_MS = 900;

/** Answers received, by word and translation; an empty list = the server doesn't know either. */
export type ServerTopics = Record<string, TopicId[]>;

const keyOf = (term: string, meaning: string) => `${normalizeText(term)}|${normalizeText(meaning)}`;

/** The server's answer for a translation; undefined = not asked yet (or it could not answer). */
export function serverTopicsOf(answers: ServerTopics, term: string, meaning: string): TopicId[] | undefined {
  return answers[keyOf(term, meaning)];
}

/** Translations of a saved word already asked in the past. */
function alreadyAsked(word: Word | undefined): ServerTopics {
  const asked = word?.meanings.filter((meaning) => meaning.topicsChecked) ?? [];
  return Object.fromEntries(asked.map((meaning) => [keyOf(word!.term, meaning.text), meaning.topics ?? []]));
}

/** `unknown`: the translations without topics on the phone. One at a time, each asked once. */
export function useServerTopics(pair: LanguagePair, term: string, unknown: string[], word?: Word): ServerTopics {
  const [answers, setAnswers] = useState(() => alreadyAsked(word));
  const { source, target } = pair;
  const meaning = term.trim() ? unknown.find((text) => serverTopicsOf(answers, term, text) === undefined)?.trim() : undefined;

  useEffect(() => {
    if (!meaning) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const answer = await classifyOnServer({ source, target }, term.trim(), meaning);
      // Offline or not answering: asked again after saving, in the background
      if (cancelled || !answer || (!answer.ok && answer.error === 'unavailable')) return;
      const topics = answer.ok ? answer.topics.filter(isTopicId) : [];
      setAnswers((current) => ({ ...current, [keyOf(term, meaning)]: topics }));
    }, TYPING_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [term, meaning, source, target]);

  return answers;
}
