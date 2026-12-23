// Multiple-choice exercises: a word and four answers (domain/choiceQuiz.ts).
// - kind=choice: "Multiple choice", the word is shown. Only words with fewer than
//   CHOICE_MAX_BOX boxes: a right answer is worth half a box, a wrong one costs a box.
// - kind=listen: "Listen and choose", the word is only heard, always studied word ->
//   translation. Practice: the boxes don't change (it counts as a training day).
// Same params as the written quiz (direction, mode, count, topics, kinds, ids) plus `kind`;
// multiple choice ignores the mode (it has its own words).
// Like the quiz it lives in the root stack, above the tabs, so closing it goes back to Train.

import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AnswerCard } from '@/components/AnswerCard';
import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { Appear } from '@/components/Appear';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ContentReportSheet } from '@/components/ContentReportSheet';
import { HeaderButton } from '@/components/HeaderButton';
import type { Mastery } from '@/components/MasteryChange';
import { ProgressBar } from '@/components/ProgressBar';
import { ReviewBanner } from '@/components/ReviewBanner';
import { Screen } from '@/components/Screen';
import { SpeakButton } from '@/components/SpeakButton';
import { WORD_BANK } from '@/content/wordBank';
import { buildChoiceQuiz, type ChoiceOptions, type ChoiceQuestion } from '@/domain/choiceQuiz';
import { quizOptionsFromParams, type QuizParams } from '@/domain/quiz';
import { reviewBox } from '@/domain/review';
import { TopicBadge } from '@/components/TopicBadge';
import { ExampleHint } from '@/components/ExampleHint';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { bankKind } from '@/domain/bankKind';
import { addAcceptedTranslation, useTrainingRound } from '@/hooks/useTrainingRound';
import { CHOICE_MAX_BOX, meaningsToText, type Word } from '@/domain/word';
import { contentItemOfWord } from '@/domain/contentReport';
import { closeTraining, TrainingResults } from '@/components/TrainingResults';
import { useContentReport } from '@/hooks/useContentReport';
import { useT } from '@/i18n';
import { titleOptions } from '@/navigation/titleOptions';
import { haptic } from '@/services/haptics';
import { playSound } from '@/services/sounds';
import { speak } from '@/services/speech';
import { loadExample } from '@/services/exampleHint';
import { useActivityStore } from '@/store/activityStore';
import { useActivePair } from '@/store/settingsStore';
import { useWordStore, useWordsOfPair } from '@/store/wordStore';
import { iconSize, radius, spacing, touchTarget, useTheme } from '@/theme';
import { useDisplayCase } from '@/hooks/useDisplayCase';

type ChoiceParams = QuizParams & { kind?: string };

/** The boxes of a word, for the meter that moves after an answer. */
const masteryOf = (word: Word): Mastery => ({ box: reviewBox(word), half: word.stats.halfStep === true });

/** After a right answer the next question comes by itself; a wrong one waits for "Next". */
const AUTO_NEXT_MS = 1100;

export default function ChoiceScreen() {
  const t = useT();
  const { colors } = useTheme();
  const params = useLocalSearchParams<ChoiceParams>();
  const listening = params.kind === 'listen';
  // Listening is always "hear the studied word, choose its translation"; multiple choice asks
  // the words below CHOICE_MAX_BOX, whatever the mode
  const options: ChoiceOptions = listening
    ? { ...quizOptionsFromParams(params), direction: 'forward' }
    : { ...quizOptionsFromParams(params), mode: 'all', belowChoiceBox: true };
  const pair = useActivePair();
  const show = useDisplayCase();
  const words = useWordsOfPair(pair);
  const recordChoiceAnswer = useWordStore((state) => state.recordChoiceAnswer);

  // With few words the wrong answers come from the built-in word list
  const answerLanguage = options.direction === 'forward' ? pair.target : pair.source;
  const optionLanguage = answerLanguage;
  const promptLanguage = options.direction === 'forward' ? pair.source : pair.target;
  const build = (roundOptions: ChoiceOptions) =>
    buildChoiceQuiz(
      words,
      roundOptions,
      WORD_BANK.map((entry) => ({ text: entry.text[answerLanguage], topics: entry.topics, kind: bankKind(entry) }))
    );

  const round = useTrainingRound<ChoiceQuestion, ChoiceOptions>(build, options, listening ? null : promptLanguage);
  const { questions, index, count, question, finished, isLast, mistakes, reviewing, exampleUsed, examplesReady } = round;
  /** Index of the answer tapped, or null while the question is open. */
  const [picked, setPicked] = useState<number | null>(null);
  // What the answer did to the word (null when it doesn't count)
  const [mastery, setMastery] = useState<{ from: Mastery; to: Mastery } | null>(null);
  // The word's stats before the answer ("my answer was right" undoes a wrong one)
  const statsBefore = useRef<Word['stats'] | null>(null);
  const report = useContentReport();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const answeredCount = index + (picked !== null ? 1 : 0);
  /** Changes with every question, also when the mistakes are asked again. */
  const step = `${round.phase}-${index}`;

  // Listening: the word is read as soon as the question appears
  const promptToRead = listening && question ? question.prompt : null;
  useEffect(() => {
    if (promptToRead) {
      const wait = setTimeout(() => speak(promptToRead, pair.source), 350);
      return () => clearTimeout(wait);
    }
  }, [promptToRead, step, pair.source]);

  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    },
    []
  );

  const next = () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (!round.advance()) return;
    setPicked(null);
  };

  const pick = (choice: number) => {
    if (!question || picked !== null) {
      return;
    }
    const correct = choice === question.correctIndex;
    setPicked(choice);
    setMastery(null);
    if (reviewing) {
      // A mistake asked once more: only to remember it, nothing changes
    } else if (listening || (exampleUsed && correct)) {
      // Practice (or helped by the example): a training day, the word's box doesn't change
      useActivityStore.getState().markToday();
    } else {
      const current = words.find((word) => word.id === question.word.id) ?? question.word;
      statsBefore.current = current.stats;
      recordChoiceAnswer(question.word.id, correct);
      const after = useWordStore.getState().words.find((word) => word.id === current.id);
      if (after) setMastery({ from: masteryOf(current), to: masteryOf(after) });
    }
    playSound(correct ? 'correct' : 'wrong');
    haptic(correct ? 'right' : 'wrong');
    if (correct) {
      timer.current = setTimeout(next, AUTO_NEXT_MS);
    } else if (!reviewing) {
      round.addMistake(question, question.options[choice]);
    }
  };

  /** Right after an answer: about this word only. */
  const openReport = () => {
    if (!question) return;
    // A right answer moves on by itself: not while the sheet is open
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    const wrong = !reviewing && picked !== null && picked !== question.correctIndex;
    report.open([contentItemOfWord(question.word, WORD_BANK, wrong && picked !== null ? question.options[picked] : undefined)]);
  };

  /** End of the round: any word of the round, the wrong ones first. */
  const roundItems = () =>
    questions.map((asked) => contentItemOfWord(asked.word, WORD_BANK, mistakes.find((mistake) => mistake.question === asked)?.given));

  /** "My answer was right": counts as right and, when it's a translation, joins the word's ones. */
  const acceptAnswer = () => {
    if (!question || reviewing || picked === null || picked === question.correctIndex) return;
    const word = useWordStore.getState().words.find((current) => current.id === question.word.id);
    if (!word) return;
    if (statsBefore.current && !listening) {
      useWordStore.getState().updateWord(word.id, { stats: statsBefore.current });
      recordChoiceAnswer(word.id, true);
      statsBefore.current = null;
      const after = useWordStore.getState().words.find((current) => current.id === word.id);
      setMastery((current) => (current && after ? { from: current.from, to: masteryOf(after) } : null));
    }
    addAcceptedTranslation(word.id, question.options[picked], answerLanguage);
    setPicked(question.correctIndex);
    round.forgive(question);
  };

  const startRound = (roundOptions: ChoiceOptions) => {
    round.restart(roundOptions);
    setPicked(null);
  };

  /** To the end screen without the mistakes asked once more. */
  const skipReview = () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    round.skipReview();
    setPicked(null);
  };

  /** Ends now: the results count only the questions already answered. */
  const endEarly = () => {
    if (reviewing) {
      skipReview();
      return;
    }
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (answeredCount === 0) {
      closeTraining();
      return;
    }
    round.endAfter(answeredCount);
    setPicked(null);
  };

  const title = listening ? t.exercises.listenTitle : t.exercises.choiceTitle;

  if (questions.length === 0) {
    return (
      <>
        <Stack.Screen options={{ title }} />
        <Screen>
          <Card>
            <AppText color="textMuted">
              {words.length === 0
                ? t.train.noWords
                : !listening && words.every((word) => reviewBox(word) >= CHOICE_MAX_BOX)
                  ? t.exercises.allAboveChoice
                  : t.exercises.tooFew}
            </AppText>
          </Card>
          <Button label={t.quiz.done} tone="secondary" onPress={closeTraining} />
        </Screen>
      </>
    );
  }

  if (finished || !question) {
    return (
      <>
        <Stack.Screen options={{ ...titleOptions(t.quiz.resultTitle), headerRight: () => null }} />
        <TrainingResults
          total={questions.length}
          mistakes={mistakes.map(({ question: wrong, given }) => ({
            key: wrong.word.id,
            text: `${show(wrong.word.term, pair.source)} → ${show(meaningsToText(wrong.word), pair.target)}`,
            given: show(given, optionLanguage),
          }))}
          onReviewMistakes={
            round.reviewDone
              ? undefined
              : () => {
                  round.startReview();
                  setPicked(null);
                }
          }
          wordsBefore={listening ? undefined : questions.map((asked) => asked.word)}
          onAgain={() => startRound(options)}
          report={report}
          roundItems={roundItems}
        />
      </>
    );
  }

  const answered = picked !== null;
  const wasRight = picked === question.correctIndex;
  return (
    <>
      <Stack.Screen
        options={{
          ...titleOptions(t.quiz.progress(index + 1, count)),
          headerRight: () => <HeaderButton label={t.quiz.end} onPress={endEarly} />,
        }}
      />
      <LoadingOverlay visible={!examplesReady} label={t.exampleHint.preparing} />

      <Screen>
        <ProgressBar
          progress={answeredCount / count}
          accessibilityLabel={t.quiz.progressAccessibility(index + 1, count)}
        />

        {reviewing ? <ReviewBanner onSkip={skipReview} /> : null}

        {question.topicHint ? (
          <Appear key={`hint-${step}`} style={styles.hintRow}>
            <TopicBadge
              topic={question.topicHint}
              label={t.topics[question.topicHint]}
              centered
            />
          </Appear>
        ) : null}

        <Appear key={step} from="right" exit={false} style={styles.question}>
          {listening ? (
            <Card style={styles.listenCard}>
              <SpeakButton text={question.prompt} language={pair.source} size="lg" />
              {/* The written word appears only after answering: before, it would give the answer away to the eye */}
              {answered ? (
                <Appear>
                  <AppText variant="title" style={styles.centered}>
                    {show(question.prompt, promptLanguage)}
                  </AppText>
                </Appear>
              ) : (
                <AppText color="textMuted" style={styles.centered}>
                  {t.exercises.listenHint}
                </AppText>
              )}
            </Card>
          ) : (
            <Card style={styles.promptCard}>
              <AppText variant="hero" style={styles.centered} accessibilityRole="header">
                {show(question.prompt, promptLanguage)}
              </AppText>
              {/* Bottom right of the word's card, like in the written quiz */}
              {options.direction === 'forward' ? (
                <View style={styles.speak}>
                  <SpeakButton text={question.prompt} language={pair.source} />
                </View>
              ) : null}
            </Card>
          )}

          {!listening && !reviewing && (!answered || exampleUsed) ? (
            <ExampleHint
              key={`example-${step}`}
              load={() => loadExample(question.word, options.direction === 'forward', pair)}
              highlight={question.prompt}
              language={promptLanguage}
              onUse={round.markExampleUsed}
              disabled={answered}
              hint={t.exampleHint.training}
              usedNote={t.exampleHint.trainingUsed}
            />
          ) : null}

          <View style={styles.options}>
            {question.options.map((option, choice) => {
              const isCorrect = choice === question.correctIndex;
              const isPicked = choice === picked;
              // After the answer: the right one turns green, a wrong pick red, the rest fade
              const state = !answered ? 'open' : isCorrect ? 'right' : isPicked ? 'wrong' : 'other';
              const look = {
                open: { backgroundColor: colors.card, borderColor: colors.border, text: 'text' as const },
                right: { backgroundColor: colors.primarySoft, borderColor: colors.primary, text: 'primaryStrong' as const },
                wrong: { backgroundColor: colors.dangerSoft, borderColor: colors.danger, text: 'danger' as const },
                other: { backgroundColor: colors.card, borderColor: colors.border, text: 'textMuted' as const },
              }[state];

              return (
                <Pressable
                  key={`${step}-${option}`}
                  onPress={() => pick(choice)}
                  disabled={answered}
                  accessibilityRole="button"
                  accessibilityLabel={option}
                  accessibilityState={{ selected: isPicked, disabled: answered }}
                  style={({ pressed }) => [
                    styles.option,
                    { backgroundColor: look.backgroundColor, borderColor: look.borderColor },
                    state === 'other' && styles.faded,
                    pressed && styles.pressed,
                  ]}>
                  <AppText variant="bodyBold" color={look.text} style={styles.optionText}>
                    {show(option, optionLanguage)}
                  </AppText>
                  {state === 'right' ? (
                    <Icon name="check" size={iconSize.sm} color="primaryStrong" />
                  ) : null}
                  {state === 'wrong' ? (
                    <Icon name="close" size={iconSize.sm} color="danger" />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </Appear>

        {answered ? (
          <Appear from="down" exit={false} style={styles.after}>
            <AnswerCard
              verdict={wasRight ? 'correct' : 'wrong'}
              detail={`${show(question.word.term, pair.source)} → ${show(meaningsToText(question.word), pair.target)}`}
              speak={options.direction === 'forward' ? undefined : { text: question.word.term, language: pair.source }}
              mastery={mastery}
            />
            {/* A right answer moves on by itself; the button is for those who want to go faster or stop and read */}
            <Button label={isLast && (reviewing || mistakes.length === 0) ? t.quiz.finish : t.quiz.next} onPress={next} tone={wasRight ? 'secondary' : 'primary'} />
            <Button label={t.contentReport.button} size="sm" tone="secondary" onPress={openReport} />
          </Appear>
        ) : null}

        <ContentReportSheet items={report.items} onClose={report.close} onAcceptAnswer={acceptAnswer} onEdit={report.edit} />
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  centered: {
    textAlign: 'center',
  },
  flex: {
    flex: 1,
  },
  hintRow: {
    alignItems: 'center',
  },
  question: {
    gap: spacing.lg,
  },
  promptCard: {
    paddingVertical: spacing.xxl,
  },
  listenCard: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xl,
  },
  speak: {
    position: 'absolute',
    right: spacing.xs,
    bottom: spacing.xs,
  },
  options: {
    gap: spacing.md,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: touchTarget + spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
  },
  optionText: {
    flex: 1,
  },
  faded: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.7,
  },
  after: {
    gap: spacing.md,
  },
});
