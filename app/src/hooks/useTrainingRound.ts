// What the training exercises share (written quiz app/quiz.tsx, multiple choice app/choice.tsx):
// the questions of the round (chosen once, so stats updates don't reshuffle them), where we are,
// the mistakes, "Show an example" used, the example sentences of the built-in words asked for
// at the start (3 s at most), the end of the round (counted once, with its sound), "Again" and
// "End" before the last question. Each screen keeps how a question is answered.

import { useEffect, useMemo, useRef, useState } from 'react';

import type { LanguageCode } from '@/domain/languages';
import { outcomeHaptic, outcomeSound, trainingOutcome } from '@/domain/outcome';
import type { Word } from '@/domain/word';
import { bankIdsOfWords, useBankExamplesReady } from '@/hooks/useBankExamples';
import { haptic } from '@/services/haptics';
import { playSound, soundsForScreen } from '@/services/sounds';
import { useActivityStore } from '@/store/activityStore';
import { useWordStore } from '@/store/wordStore';

export type RoundMistake<Q> = {
  question: Q;
  given: string;
  /** "Show an example" was used on it. */
  helped: boolean;
  /** The answer is another right translation, says a dictionary: offered to the user. */
  synonym?: string;
};

/**
 * @param build the questions of a round with these options
 * @param exampleLanguage the language of the example sentences shown; null = no examples
 */
export function useTrainingRound<Q extends { word: Word }, O>(build: (options: O) => Q[], options: O, exampleLanguage: LanguageCode | null) {
  const recordQuizFinished = useActivityStore((state) => state.recordQuizFinished);
  // Sounds ready before the first answer (and the audio session on while the exercise is open)
  useEffect(soundsForScreen, []);

  const [questions, setQuestions] = useState(() => build(options));
  const [index, setIndex] = useState(0);
  const [mistakes, setMistakes] = useState<RoundMistake<Q>[]>([]);
  // "Show an example" used on this question: a right answer then doesn't move the word forward
  const [exampleUsed, setExampleUsed] = useState(false);
  const recorded = useRef(false);

  // Our example sentences of the built-in words of the round: asked for once at the start and
  // waited for 3 s at most (services/bankExamples.ts), then the round starts anyway
  const bankIds = useMemo(() => (exampleLanguage ? bankIdsOfWords(questions.map((item) => item.word)) : []), [questions, exampleLanguage]);
  const examplesReady = useBankExamplesReady(bankIds, exampleLanguage ? [exampleLanguage] : []);

  const question = questions[index] as Q | undefined;
  const finished = index >= questions.length;
  const isLast = index === questions.length - 1;

  return {
    questions,
    index,
    question,
    finished,
    isLast,
    mistakes,
    exampleUsed,
    examplesReady,
    markExampleUsed: () => setExampleUsed(true),
    addMistake: (asked: Q, given: string) => setMistakes((current) => [...current, { question: asked, given, helped: exampleUsed }]),
    /** A dictionary knows the wrong answer as another translation (services/synonyms.ts). */
    suggestSynonym: (asked: Q, synonym: string) =>
      setMistakes((current) => current.map((mistake) => (mistake.question === asked ? { ...mistake, synonym } : mistake))),
    /** "My answer was right": the question leaves the mistakes. */
    forgive: (asked: Q) => setMistakes((current) => current.filter((mistake) => mistake.question !== asked)),
    /**
     * The next question. After the last one the round is complete (not ended early): it counts
     * (also for the "perfect quiz" medal) and its sound plays, once. False if already counted.
     */
    advance: (blockId?: string): boolean => {
      if (isLast) {
        if (recorded.current) return false;
        recorded.current = true;
        recordQuizFinished(questions.length, mistakes.length, blockId);
        const outcome = trainingOutcome(questions.length - mistakes.length, questions.length);
        playSound(outcomeSound(outcome));
        haptic(outcomeHaptic(outcome));
      }
      setIndex((current) => current + 1);
      setExampleUsed(false);
      return true;
    },
    /** A new round with these options ("Again", "Retry the mistakes"). */
    restart: (next: O) => {
      recorded.current = false;
      setQuestions(build(next));
      setIndex(0);
      setExampleUsed(false);
      setMistakes([]);
    },
    /** "End" now: the results count only the questions already answered. */
    endAfter: (answered: number) => {
      setQuestions((current) => current.slice(0, answered));
      setIndex(answered);
    },
  };
}

/**
 * "My answer was right" on a translation: the answer joins the word's translations (when it
 * is in the language of the translations and not there yet).
 */
export function addAcceptedTranslation(wordId: string, given: string, answerLanguage: LanguageCode | undefined) {
  const { words, updateWord } = useWordStore.getState();
  const word = words.find((current) => current.id === wordId);
  const text = given.trim();
  if (!word || !text || answerLanguage !== word.targetLang || word.meanings.some((meaning) => meaning.text === text)) return;
  updateWord(word.id, { meanings: [...word.meanings, { text, examples: [] }] });
}
