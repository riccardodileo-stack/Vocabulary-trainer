// What the training exercises share (written quiz app/quiz.tsx, multiple choice app/choice.tsx):
// the questions of the round (chosen once, so stats updates don't reshuffle them), where we are,
// the mistakes, "Show an example" used, the example sentences of the built-in words asked for
// at the start (3 s at most), the mistakes asked once more at the end, the end of the round
// (counted once, with its sound), "Again" and "End" before the last question. Each screen keeps
// how a question is answered.

import { useEffect, useMemo, useRef, useState } from 'react';

import type { LanguageCode } from '@/domain/languages';
import { outcomeHaptic, outcomeSound, trainingOutcome } from '@/domain/outcome';
import type { Word } from '@/domain/word';
import { bankIdsOfWords, useBankExamplesReady } from '@/hooks/useBankExamples';
import { useBusy } from '@/store/celebrationStore';
import { haptic } from '@/services/haptics';
import { playSound, soundsForScreen } from '@/services/sounds';
import { countUsage } from '@/services/usage';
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
 * main:    the questions of the round
 * review:  the wrong ones once more, right after the last question. Only to fix them in the
 *          mind: the score and the stats of the words don't change. It can be skipped
 * results: the end screen
 */
export type RoundPhase = 'main' | 'review' | 'results';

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
  const [phase, setPhase] = useState<RoundPhase>('main');
  const [mistakes, setMistakes] = useState<RoundMistake<Q>[]>([]);
  /** The mistakes asked once more, where we are among them, and whether they were all seen. */
  const [reviewed, setReviewed] = useState<Q[]>([]);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [reviewDone, setReviewDone] = useState(false);
  // "Show an example" used on this question: a right answer then doesn't move the word forward
  const [exampleUsed, setExampleUsed] = useState(false);
  /** "End" with questions still to answer: the round doesn't count for the streak. */
  const [incomplete, setIncomplete] = useState(false);
  const recorded = useRef(false);

  // Our example sentences of the built-in words of the round: asked for once at the start and
  // waited for 3 s at most (services/bankExamples.ts), then the round starts anyway
  const bankIds = useMemo(() => (exampleLanguage ? bankIdsOfWords(questions.map((item) => item.word)) : []), [questions, exampleLanguage]);
  const examplesReady = useBankExamplesReady(bankIds, exampleLanguage ? [exampleLanguage] : []);

  const reviewing = phase === 'review';
  const finished = phase === 'results' || (phase === 'main' && index >= questions.length);
  const question = (finished ? undefined : reviewing ? reviewed[reviewIndex] : questions[index]) as Q | undefined;
  const isLast = reviewing ? reviewIndex === reviewed.length - 1 : index === questions.length - 1;

  // The streak of the day and the medals won meanwhile wait for the end screen (store/celebrationStore.ts)
  useBusy(!finished && questions.length > 0);

  /** Every question was answered: the round counts, once. */
  const complete = (blockId?: string) => {
    if (recorded.current) return false;
    recorded.current = true;
    recordQuizFinished(questions.length, mistakes.length, blockId);
    countUsage('quiz_done');
    return true;
  };

  const showResults = () => {
    const outcome = trainingOutcome(questions.length - mistakes.length, questions.length);
    playSound(outcomeSound(outcome));
    haptic(outcomeHaptic(outcome));
    setPhase('results');
  };

  const startReview = () => {
    setReviewed(mistakes.map((mistake) => mistake.question));
    setReviewIndex(0);
    setExampleUsed(false);
    setPhase('review');
  };

  return {
    questions,
    question,
    phase,
    reviewing,
    finished,
    isLast,
    mistakes,
    exampleUsed,
    examplesReady,
    /** Where we are, in the round or among the mistakes asked again. */
    index: reviewing ? reviewIndex : index,
    count: reviewing ? reviewed.length : questions.length,
    /** Every mistake was already asked again: the end screen doesn't offer it. */
    reviewDone,
    incomplete,
    markExampleUsed: () => setExampleUsed(true),
    /**
     * The current question has its answer. With the last one the quiz is done and today counts for
     * the streak, however the user leaves from there; leaving before doesn't.
     */
    markAnswered: () => {
      if (!reviewing && isLast) useActivityStore.getState().markToday();
    },
    addMistake: (asked: Q, given: string) => setMistakes((current) => [...current, { question: asked, given, helped: exampleUsed }]),
    /** A dictionary knows the wrong answer as another translation (services/synonyms.ts). */
    suggestSynonym: (asked: Q, synonym: string) =>
      setMistakes((current) => current.map((mistake) => (mistake.question === asked ? { ...mistake, synonym } : mistake))),
    /** "My answer was right": the question leaves the mistakes. */
    forgive: (asked: Q) => setMistakes((current) => current.filter((mistake) => mistake.question !== asked)),
    /**
     * The next question. After the last one the round is complete (not ended early): it counts,
     * once (also for the "perfect quiz" medal), then the mistakes are asked once more; at the
     * end its sound plays. False if already counted.
     */
    advance: (blockId?: string): boolean => {
      if (reviewing) {
        if (isLast) {
          setReviewDone(true);
          showResults();
        } else {
          setReviewIndex((current) => current + 1);
        }
        setExampleUsed(false);
        return true;
      }
      if (isLast) {
        if (!complete(blockId)) return false;
        if (mistakes.length > 0) startReview();
        else showResults();
      } else {
        setIndex((current) => current + 1);
      }
      setExampleUsed(false);
      return true;
    },
    /** The mistakes once more, from the end screen (they were skipped, or the round ended early). */
    startReview,
    /** To the end screen without the mistakes. */
    skipReview: showResults,
    /** A new round with these options ("Again"). */
    restart: (next: O) => {
      recorded.current = false;
      setQuestions(build(next));
      setIndex(0);
      setPhase('main');
      setReviewDone(false);
      setExampleUsed(false);
      setMistakes([]);
      setIncomplete(false);
    },
    /** "End" now: the results count only the questions already answered (all of them: it is complete). */
    endAfter: (answered: number, blockId?: string) => {
      if (answered >= questions.length) {
        complete(blockId);
        showResults();
        return;
      }
      setIncomplete(true);
      setQuestions((current) => current.slice(0, answered));
      setPhase('results');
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
