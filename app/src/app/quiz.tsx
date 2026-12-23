// A quiz session. Options arrive as route params, so Home can open the review,
// the mistakes or the new words directly. Every answer updates the word stats.
//
// The route is in the root stack, above the tabs (not inside the Train tab): "End" and
// "Done" go back to where the quiz was opened (Home or Train) and the quiz is really closed.
// Inside the Train tab, a quiz opened from Home stayed on top of Train after going back.
//
// Params: direction=forward|backward, mode=due|all|mistakes, count=number (0 = all),
//         ids=comma separated word ids (optional, limits the quiz to those words),
//         blockId=the first word ID of the block (optional, tracks full rounds),
//         topics=tech,food… and kinds=noun,verb… (optional filters, empty = all),
//         exercise=dictation (optional): "Listen and write", the studied word is only heard
//         and has to be written; it is practice, so the words' boxes don't change.

import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AnswerCard } from '@/components/AnswerCard';
import { AppText } from '@/components/AppText';
import { Appear } from '@/components/Appear';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ContentReportSheet } from '@/components/ContentReportSheet';
import { HeaderButton } from '@/components/HeaderButton';
import { HighlightedText } from '@/components/HighlightedText';
import { ProgressBar } from '@/components/ProgressBar';
import type { Mastery } from '@/components/MasteryChange';
import { ReviewBanner } from '@/components/ReviewBanner';
import { Screen } from '@/components/Screen';
import { SpeakButton } from '@/components/SpeakButton';
import { Section } from '@/components/Section';
import { TextField, type TextFieldRef } from '@/components/TextField';
import { splitExample } from '@/domain/highlight';
import { ExampleHint } from '@/components/ExampleHint';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { SynonymOffer } from '@/components/SynonymOffer';
import { useSynonymsReady } from '@/hooks/useSynonyms';
import { addAcceptedTranslation, useTrainingRound, type RoundMistake } from '@/hooks/useTrainingRound';
import { loadExample } from '@/services/exampleHint';
import { findSynonym } from '@/services/synonyms';
import { TopicBadge } from '@/components/TopicBadge';
import { closeTraining, TrainingResults } from '@/components/TrainingResults';
import { useContentReport } from '@/hooks/useContentReport';
import {
  buildDictation,
  buildQuiz,
  quizOptionsFromParams,
  quizPool,
  type QuizOptions,
  type QuizParams,
  type QuizQuestion,
} from '@/domain/quiz';
import { answerMarks } from '@/domain/answerMarks';
import { reviewBox } from '@/domain/review';
import { evaluateAnswer, type AnswerVerdict } from '@/domain/text';
import { isKnownWord } from '@/domain/topicClassifier';
import { meaningsToText, type Word } from '@/domain/word';
import { contentItemOfWord } from '@/domain/contentReport';
import { WORD_BANK } from '@/content/wordBank';
import { useFocusAfterTransition } from '@/hooks/useFocusAfterTransition';
import { useWritingRoom } from '@/hooks/useKeyboardSpace';
import { useT } from '@/i18n';
import { titleOptions } from '@/navigation/titleOptions';
import { haptic } from '@/services/haptics';
import { playSound } from '@/services/sounds';
import { speak } from '@/services/speech';
import { useActivityStore } from '@/store/activityStore';
import { useActivePair } from '@/store/settingsStore';
import { useWordStore, useWordsOfPair } from '@/store/wordStore';
import { spacing } from '@/theme';
import { useDisplayCase } from '@/hooks/useDisplayCase';

/** The boxes of a word now, for the meter that moves after an answer. */
function masteryOf(wordId: string): Mastery | null {
  const word = useWordStore.getState().words.find((current) => current.id === wordId);
  return word ? { box: reviewBox(word), half: word.stats.halfStep === true } : null;
}

export default function QuizScreen() {
  const t = useT();
  const params = useLocalSearchParams<QuizParams & { exercise?: string }>();
  const dictation = params.exercise === 'dictation';
  const baseOptions = quizOptionsFromParams(params);
  const blockId = params.blockId === baseOptions.wordIds?.[0] ? params.blockId : undefined;
  const options = { ...baseOptions, allowRepeatedPrompts: !!blockId };
  const pair = useActivePair();
  const show = useDisplayCase();
  const words = useWordsOfPair(pair);
  const recordAnswer = useWordStore((state) => state.recordAnswer);
  const inputRef = useRef<TextFieldRef>(null);
  /** The word asked: never pushed out of the page by the keyboard. */
  const promptRef = useRef<ComponentRef<typeof View>>(null);
  const compact = useWritingRoom();
  useFocusAfterTransition(inputRef);

  const { height: windowHeight } = useWindowDimensions();
  const [keyboardFrame, setKeyboardFrame] = useState(() => (
    Platform.OS === 'ios' ? Keyboard.metrics() : undefined
  ));

  useEffect(() => {
    if (Platform.OS !== 'ios') {
      return;
    }

    const frameSubscription = Keyboard.addListener('keyboardWillChangeFrame', ({ endCoordinates }) => {
      setKeyboardFrame(endCoordinates);
    });
    const hideSubscription = Keyboard.addListener('keyboardWillHide', () => {
      setKeyboardFrame(undefined);
    });

    return () => {
      frameSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  const keyboardInset = keyboardFrame
    ? Math.max(0, Math.min(keyboardFrame.height, windowHeight - keyboardFrame.screenY))
    : 0;

  const build = (roundOptions: QuizOptions) => (dictation ? buildDictation(words, roundOptions) : buildQuiz(words, roundOptions));
  const round = useTrainingRound<QuizQuestion, QuizOptions>(build, options, dictation ? null : options.direction === 'forward' ? pair.source : pair.target);
  const { questions, index, count, finished, isLast, mistakes, reviewing, exampleUsed, examplesReady } = round;
  const question = round.question as QuizQuestion;
  // Written answers in the user's language: other right translations are recognised
  const checksSynonyms = !dictation && options.direction === 'forward';
  const synonymsReady = useSynonymsReady(checksSynonyms ? questions.map((item) => item.word.term) : [], pair.source, pair.target);
  const [answer, setAnswer] = useState('');
  const [verdict, setVerdict] = useState<AnswerVerdict | null>(null);
  // The answer given to the current question and the word's stats before it ("my answer was right")
  const [given, setGiven] = useState('');
  const statsBefore = useRef<Word['stats'] | null>(null);
  // What the answer did to the word (null when it doesn't count)
  const [mastery, setMastery] = useState<{ from: Mastery; to: Mastery } | null>(null);
  const report = useContentReport();
  const [roundBlockId, setRoundBlockId] = useState(blockId);

  const answeredCount = index + (verdict ? 1 : 0);
  /** Changes with every question, also when the mistakes are asked again. */
  const step = `${round.phase}-${index}`;

  // Dictation: the word is read as soon as the question appears (and again with 🔊)
  const toRead = dictation ? question?.prompt : undefined;
  useEffect(() => {
    if (!toRead) {
      return;
    }
    const wait = setTimeout(() => speak(toRead, pair.source), 350);
    return () => clearTimeout(wait);
  }, [toRead, step, pair.source]);

  // Each of these starts with `if (!question) return`: on the end screen there is no question, and
  // without it the React Compiler would read question.word at every render (to memoize them) and crash
  const submit = (given: string) => {
    if (!question) return;
    const language = question.answerLanguage;
    setGiven(given);
    statsBefore.current = question.word.stats;
    const result = given.trim()
      ? evaluateAnswer(given, question.accepted, language, language ? (word) => isKnownWord(word, language) : undefined)
      : 'wrong';
    const before = masteryOf(question.word.id);
    setMastery(null);
    if (reviewing) {
      // A mistake asked once more: only to remember it, nothing changes
    } else if (dictation || (exampleUsed && result !== 'wrong')) {
      // Practice (or helped by the example): a training day, the word's box doesn't change
      useActivityStore.getState().markToday();
    } else {
      recordAnswer(question.word.id, result !== 'wrong');
      const after = masteryOf(question.word.id);
      if (before && after) setMastery({ from: before, to: after });
    }
    setVerdict(result);
    playSound(result === 'wrong' ? 'wrong' : 'correct');
    haptic(result === 'wrong' ? 'wrong' : 'right');
    if (result === 'wrong' && !reviewing) {
      round.addMistake(question, given);
      // With a category filter the question asks for one meaning: another one isn't right
      if (checksSynonyms && !question.topicHint) {
        findSynonym(question.word, given).then(
          (synonym) => {
            if (synonym) round.suggestSynonym(question, synonym);
          },
          () => undefined
        );
      }
    }
  };

  /** Right after an answer: about this word only. */
  const openReport = () => {
    if (!question) return;
    report.open([contentItemOfWord(question.word, WORD_BANK, verdict === 'wrong' && !reviewing ? given : undefined)]);
  };

  /** End of the round: any word of the round, the wrong ones first. */
  const roundItems = () =>
    questions.map((asked) => contentItemOfWord(asked.word, WORD_BANK, mistakes.find((mistake) => mistake.question === asked)?.given));

  /** A wrong answer that becomes right: the meter goes from where it was before to the new box. */
  const showChange = (wordId: string) => {
    const to = masteryOf(wordId);
    setMastery((current) => (current && to ? { from: current.from, to } : null));
  };

  /** "My answer was right": counts as right and, when it's a translation, joins the word's ones. */
  const acceptAnswer = () => {
    if (!question) return;
    const word = useWordStore.getState().words.find((current) => current.id === question.word.id);
    if (!word || reviewing || verdict !== 'wrong' || !given.trim()) return;
    if (!dictation && !exampleUsed && statsBefore.current) {
      // The wrong answer is undone: stats as before, then a right answer
      useWordStore.getState().updateWord(word.id, { stats: statsBefore.current });
      recordAnswer(word.id, true);
      showChange(word.id);
    }
    addAcceptedTranslation(word.id, given, question.answerLanguage);
    setVerdict('correct');
    round.forgive(question);
  };

  /** "Yes, add it" to a translation found in the dictionaries, during the quiz or at its end. */
  const acceptSynonym = (mistake: RoundMistake<QuizQuestion>) => {
    const { question: asked, helped, synonym } = mistake;
    if (!synonym || !useWordStore.getState().words.some((current) => current.id === asked.word.id)) return;
    // The wrong answer is undone; with the example a right one doesn't move the word forward
    useWordStore.getState().updateWord(asked.word.id, { stats: asked.word.stats });
    if (!helped) recordAnswer(asked.word.id, true);
    addAcceptedTranslation(asked.word.id, synonym, asked.answerLanguage);
    haptic('added');
    round.forgive(asked);
    if (question === asked) {
      setVerdict('correct');
      if (helped) setMastery(null);
      else showChange(asked.word.id);
    }
  };

  const check = () => {
    if (answer.trim()) {
      submit(answer);
    }
  };

  const next = () => {
    if (!round.advance(roundBlockId)) return;
    setAnswer('');
    setVerdict(null);
    inputRef.current?.focus();
  };

  const startRound = (roundOptions: QuizOptions, nextBlockId?: string) => {
    setRoundBlockId(nextBlockId);
    round.restart(roundOptions);
    setAnswer('');
    setVerdict(null);
    // The answer field appears again with the new round
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  /** To the end screen without the mistakes asked once more. */
  const skipReview = () => {
    round.skipReview();
    setAnswer('');
    setVerdict(null);
  };

  /** Ends now: the results count only the questions already answered. */
  const endEarly = () => {
    if (reviewing) {
      skipReview();
      return;
    }
    if (answeredCount === 0) {
      closeTraining();
      return;
    }
    if (roundBlockId && answeredCount === questions.length) {
      next();
      return;
    }
    round.endAfter(answeredCount);
    setVerdict(null);
  };

  if (questions.length === 0) {
    return (
      <>
        <Stack.Screen options={{ title: t.train.title, headerLargeTitle: false }} />

        <Screen>
          <Card>
            <AppText color="textMuted">{t.train.noWords}</AppText>
          </Card>
          <Button label={t.quiz.done} tone="secondary" onPress={closeTraining} />
        </Screen>
      </>
    );
  }

  if (finished) {
    return (
      <>
        <Stack.Screen options={{ ...titleOptions(t.quiz.resultTitle), headerLargeTitle: false, headerRight: () => null }} />
        <TrainingResults
          total={questions.length}
          mistakes={mistakes.map((mistake) => ({
            key: mistake.question.word.id,
            text: dictation
              ? show(mistake.question.correctText, pair.source)
              : `${show(mistake.question.prompt, options.direction === 'forward' ? pair.source : pair.target)} → ${show(mistake.question.correctText, mistake.question.answerLanguage)}`,
            given: mistake.given,
            synonym: mistake.synonym ? show(mistake.synonym, pair.target) : undefined,
            onAcceptSynonym: () => acceptSynonym(mistake),
          }))}
          onReviewMistakes={
            round.reviewDone
              ? undefined
              : () => {
                  round.startReview();
                  setAnswer('');
                  setVerdict(null);
                  setTimeout(() => inputRef.current?.focus(), 0);
                }
          }
          onAgain={quizPool(words, options).length > 0 ? () => startRound(options, blockId) : undefined}
          wordsBefore={dictation ? undefined : questions.map((asked) => asked.word)}
          report={report}
          roundItems={roundItems}
        />
      </>
    );
  }

  const forward = options.direction === 'forward';
  const rightAnswer = show(question.correctText, question.answerLanguage);
  const wordAndMeanings = `${show(question.word.term, pair.source)} → ${show(meaningsToText(question.word), pair.target)}`;
  const offered = verdict === 'wrong' && !reviewing ? mistakes.find((mistake) => mistake.question === question) : undefined;
  const examples = question.word.meanings.flatMap((meaning) => meaning.examples).slice(0, 3);

  return (
    <>
      <Stack.Screen
        options={{
          ...titleOptions(t.quiz.progress(index + 1, count)),
          headerLargeTitle: false,
          headerRight: () => <HeaderButton label={t.quiz.end} onPress={endEarly} />,
        }}
      />
      <LoadingOverlay visible={!examplesReady || !synonymsReady} label={t.exampleHint.preparing} />

      <Screen
        // The answer card, once answered, or the button to check: visible over the keyboard
        keyboardReveal={verdict ? 190 : 72}
        keepVisible={promptRef}
        contentContainerStyle={compact && styles.compact}
        automaticallyAdjustKeyboardInsets={false}
        contentInset={{ bottom: keyboardInset }}
        scrollIndicatorInsets={{ bottom: keyboardInset }}>
        <ProgressBar
          progress={answeredCount / count}
          accessibilityLabel={t.quiz.progressAccessibility(index + 1, count)}
        />

        {reviewing ? <ReviewBanner onSkip={skipReview} /> : null}

        {/* Keyed by the question: each new one slides in from the right */}
        <View ref={promptRef} collapsable={false}>
        <Appear key={step} from="right" exit={false}>
          {dictation ? (
            <Card style={[styles.listenCard, compact && styles.compactCard]}>
              <SpeakButton text={question.prompt} language={pair.source} size={compact ? 'md' : 'lg'} />
              {/* The written word appears only after answering: before, it would be the answer */}
              <AppText color="textMuted" style={styles.centered}>
                {verdict ? show(question.word.term, pair.source) : t.exercises.dictationHint}
              </AppText>
            </Card>
          ) : (
          <Card style={[styles.questionCard, compact && styles.compactCard]}>
            <AppText variant="hero" style={styles.centered} accessibilityRole="header">
              {show(question.prompt, options.direction === 'forward' ? pair.source : pair.target)}
            </AppText>
            {question.note ? (
              <AppText color="textMuted" style={styles.centered}>
                ({question.note})
              </AppText>
            ) : null}
            {/* With a topic filter: which meaning is asked ("stroke" in Health = "ictus") */}
            {question.topicHint ? (
              <TopicBadge
                topic={question.topicHint}
                label={t.topics[question.topicHint]}
                centered
              />
            ) : null}
            {/* The studied word can be listened to (bottom right of its card); a translation in
                one's own language needs no voice */}
            {options.direction === 'forward' ? (
              <View style={styles.speak}>
                <SpeakButton text={question.prompt} language={pair.source} />
              </View>
            ) : null}
          </Card>
          )}
        </Appear>
        </View>

        {!dictation && !reviewing && (verdict === null || exampleUsed) ? (
          <ExampleHint
            key={`example-${step}`}
            load={() => loadExample(question.word, options.direction === 'forward', pair)}
            highlight={question.prompt}
            language={options.direction === 'forward' ? pair.source : pair.target}
            onUse={round.markExampleUsed}
            disabled={verdict !== null}
            hint={t.exampleHint.training}
            usedNote={t.exampleHint.trainingUsed}
            compact={compact}
          />
        ) : null}

        <TextField
          ref={inputRef}
          value={answer}
          onChangeText={setAnswer}
          placeholder={dictation ? t.exercises.dictationPlaceholder : t.quiz.answerPlaceholder}
          accessibilityLabel={dictation ? t.exercises.dictationPlaceholder : t.quiz.answerPlaceholder}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType={verdict === null ? 'done' : 'next'}
          submitBehavior="submit"
          onSubmitEditing={verdict === null ? check : next}
        />

        {verdict ? (
          <Appear from="down" exit={false}>
            <AnswerCard
              verdict={verdict}
              answer={rightAnswer}
              parts={verdict === 'correct' ? null : answerMarks(given, question.accepted.map((text) => show(text, question.answerLanguage)))}
              // Written the studied word, or heard it: what it means is worth reading too
              detail={verdict === 'correct' || !forward || dictation ? wordAndMeanings : undefined}
              speak={forward && !dictation ? undefined : { text: question.word.term, language: pair.source }}
              mastery={mastery}
            />
          </Appear>
        ) : null}

        {offered?.synonym ? (
          <SynonymOffer text={show(offered.synonym, pair.target)} onAccept={() => acceptSynonym(offered)} />
        ) : null}

        {verdict && examples.length > 0 ? (
          <Section title={t.quiz.examples}>
            <Card>
              {examples.map((example) => {
                // The word in bold in the sentence, its translations in bold in the translation
                const { sentence, translation } = splitExample(example);
                return (
                  <View key={example}>
                    <HighlightedText text={`• ${sentence}`} terms={[question.word.term]} language={pair.source} />
                    {translation ? (
                      <HighlightedText
                        text={translation}
                        terms={question.word.meanings.map((meaning) => meaning.text)}
                        language={pair.target}
                        color="textMuted"
                        style={styles.translation}
                      />
                    ) : null}
                  </View>
                );
              })}
            </Card>
          </Section>
        ) : null}

        <View style={styles.actions}>
          {verdict === null ? (
            <>
              <Button label={t.quiz.check} onPress={check} disabled={!answer.trim()} />
              <Button label={t.quiz.skip} tone="secondary" onPress={() => submit('')} />
            </>
          ) : (
            <>
              <Button label={isLast && (reviewing || mistakes.length === 0) ? t.quiz.finish : t.quiz.next} onPress={next} />
              <Button label={t.contentReport.button} size="sm" tone="secondary" onPress={openReport} />
            </>
          )}
        </View>

        <ContentReportSheet items={report.items} onClose={report.close} onAcceptAnswer={acceptAnswer} onEdit={report.edit} />
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  centered: {
    textAlign: 'center',
  },
  // With the keyboard open on Android
  compact: { paddingTop: spacing.sm, gap: spacing.sm },
  compactCard: { paddingVertical: spacing.sm },
  questionCard: {
    paddingVertical: spacing.xl,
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
  actions: {
    gap: spacing.md,
  },
  translation: {
    marginLeft: spacing.md,
  },
});
