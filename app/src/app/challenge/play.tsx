// One round of a challenge. The server hands out the questions and starts the clock
// (start_challenge_round); the words appear one after the other, written or multiple choice,
// each right or wrong shown for a moment. At the end the answers go to the server, which stops
// the clock (finish_challenge_round). Then the result, with the other player's if they have
// already played the round, and "add to my vocabulary" for the words missed.
// Words that are also in the user's vocabulary move their bars like in the normal exercises.
// A challenge counts as a training day. With a random topic each round, a wheel "draws" the
// topic first (components/TopicWheel.tsx) and the clock starts only when the user taps Start.
// Params: id (challenge), n (round).

import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, View } from 'react-native';
import { GorichecoPose } from '@/components/goricheco/GorichecoPose';
import { AppText } from '@/components/AppText';
import { Appear } from '@/components/Appear';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { challengeOutcome, outcomeHaptic, outcomeSound } from '@/domain/outcome';
import { ChallengeSymbol } from '@/components/ChallengeParts';
import { RoundOptions } from '@/components/challenge/RoundOptions';
import { RoundResult } from '@/components/challenge/RoundResult';
import { RoundWheel } from '@/components/challenge/RoundWheel';
import { ContentReportSheet } from '@/components/ContentReportSheet';
import { ExampleHint } from '@/components/ExampleHint';
import { ProgressBar } from '@/components/ProgressBar';
import { Screen } from '@/components/Screen';
import { SpeakButton } from '@/components/SpeakButton';
import { TextField, type TextFieldRef } from '@/components/TextField';
import { TopicIcon } from '@/components/TopicBadge';
import { WORD_BANK } from '@/content/wordBank';
import { bankEntryOfWord, type ContentItem } from '@/domain/contentReport';
import {
  answerLanguageFor,
  EXAMPLE_PENALTY_SECONDS,
  findOwnWord,
  formatRoundTime,
  playQuestions,
  roundWinner,
  wheelTopics,
  type ChallengeSettings,
  type PlayQuestion,
} from '@/domain/challenge';
import { evaluateAnswer } from '@/domain/text';
import { isKnownWord } from '@/domain/topicClassifier';
import type { TopicId } from '@/domain/topics';
import { useChallengeChanges } from '@/hooks/useChallengeRealtime';
import { refreshChallenges } from '@/hooks/useChallengeSync';
import { useWritingRoom } from '@/hooks/useKeyboardSpace';
import { useT } from '@/i18n';
import { challengeProblem, isOutOfDate } from '@/services/challengeProblem';
import { fetchChallenge, finishChallengeRound, startChallengeRound } from '@/services/challenges';
import { haptic } from '@/services/haptics';
import { LIGHT_GRAPHICS } from '@/services/lightGraphics';
import { playSound, soundsForScreen } from '@/services/sounds';
import { useActivityStore } from '@/store/activityStore';
import { useActivePair } from '@/store/settingsStore';
import { useWordStore } from '@/store/wordStore';
import { spacing, useTheme } from '@/theme';
import { useDisplayCase } from '@/hooks/useDisplayCase';

/** How long right / wrong stays on screen before the next word. */
const FEEDBACK_MS = 700;

/** pick: the option chosen (multiple choice), checked again by the server. */
type Answer = { correct: boolean; given: string; pick?: string; example?: true };
type Loaded = { questions: PlayQuestion[]; settings: ChallengeSettings; topic: TopicId | null };
type Result = { correct: number; timeMs: number; theirs: { correct: number; timeMs: number } | null };

export default function ChallengeRoundScreen() {
  const t = useT();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ id: string; n: string; created?: string }>();
  // Just created (challenge/new.tsx): under this page there are the challenges, not this one's page
  const backToChallenge = () => {
    if (params.created) router.replace({ pathname: '/challenge/[id]', params: { id: params.id } });
    else router.back();
  };
  const n = Number(params.n) || 1;
  const pair = useActivePair();
  const words = useWordStore((state) => state.words);
  const inputRef = useRef<TextFieldRef>(null);
  /** The word asked: never pushed out of the page by the keyboard. */
  const promptRef = useRef<ComponentRef<typeof View>>(null);
  const compact = useWritingRoom();

  // Before the round: 'check' (is there a topic to draw?), 'draw' (the wheel), 'go' (start)
  const [phase, setPhase] = useState<'check' | 'draw' | 'go'>('check');
  const [wheel, setWheel] = useState<{ topics: TopicId[]; topic: TopicId } | null>(null);
  const [drawn, setDrawn] = useState(false);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<number | null>(null);
  const [flash, setFlash] = useState<boolean | null>(null);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [result, setResult] = useState<Result | null>(null);
  const [added, setAdded] = useState<string[]>([]);
  const [reportItems, setReportItems] = useState<ContentItem[] | null>(null);
  // The "Example" help of the current question: once used, a right answer doesn't move the word's bars
  const [exampleShown, setExampleShown] = useState(false);
  const show = useDisplayCase();
  const sent = useRef(false);
  // The answers couldn't be sent (no connection): they are still here, to send again
  const [canSendAgain, setCanSendAgain] = useState(false);
  const [sending, setSending] = useState(0);
  /** One answer for each question, even with two fingers on two options. */
  const locked = useRef(false);

  useEffect(soundsForScreen, []);

  // The clock runs on the server: as on iOS (no back arrow, no swipe) a round is not left by mistake,
  // here with the back button of Android. Back works again on the end screen
  const playing = phase === 'go' && loaded !== null && result === null && problem === null;
  useEffect(() => {
    if (!playing) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, [playing]);

  // A random topic each round: the wheel comes first (only the first time the round is opened)
  useEffect(() => {
    let cancelled = false;
    fetchChallenge(params.id)
      .then((detail) => {
        if (cancelled) return;
        const round = detail.rounds.find((item) => item.n === n);
        const topics = wheelTopics(detail.settings, round);
        if (topics && round?.topic) {
          setWheel({ topics, topic: round.topic });
          setPhase('draw');
        } else {
          setPhase('go');
        }
      })
      .catch(() => !cancelled && setPhase('go'));
    return () => {
      cancelled = true;
    };
  }, [params.id, n]);

  // The questions: the server starts the clock now (the first time the round is opened)
  useEffect(() => {
    if (phase !== 'go') return;
    let cancelled = false;
    (async () => {
      try {
        const round = await startChallengeRound(params.id, n);
        const questions = playQuestions(round.questions, round.settings, pair.target, WORD_BANK);
        // Words this app doesn't have yet: with some missing the server would refuse the answers
        if (!cancelled && questions.length !== round.total) {
          setProblem(t.challenges.errors.oldApp);
        } else if (!cancelled) {
          setStartedAt(Date.now());
          setLoaded({ questions, settings: round.settings, topic: round.topic });
        }
      } catch (error) {
        if (!cancelled) {
          const message = String((error as { message?: unknown })?.message ?? '');
          if (message.includes('no_tokens')) refreshChallenges();
          setProblem(message.includes('no_tokens') ? t.challenges.acceptNoTokens : challengeProblem(t, error));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [phase, params.id, n, pair.target, t]);

  const questions = loaded?.questions ?? [];
  const question = questions[index];
  const done = loaded !== null && index >= questions.length;
  const ownPair = loaded ? { source: loaded.settings.source, target: answerLanguageFor(loaded.settings, pair.target) } : pair;

  // All answered: send them (once)
  useEffect(() => {
    if (!done || sent.current || !loaded) return;
    sent.current = true;
    (async () => {
      try {
        const { verdicts, ...mine } = await finishChallengeRound(params.id, n, answers, pair.target);
        // The server's verdicts are the ones that count (it checks the written answers itself)
        if (verdicts) {
          setAnswers((current) => current.map((answer, i) => ({ ...answer, correct: verdicts[i] ?? answer.correct })));
        }
        useActivityStore.getState().markToday();
        let theirs: Result['theirs'] = null;
        try {
          const detail = await fetchChallenge(params.id);
          const round = detail.rounds.find((r) => r.n === n);
          if (round?.theirs?.finished && round.theirs.correct !== null && round.theirs.timeMs !== null) {
            theirs = { correct: round.theirs.correct, timeMs: round.theirs.timeMs };
          }
        } catch {
          // Offline after sending: the result shows without the other's
        }
        // The sound says how the round went: won, lost, or just finished (tie, other's turn)
        const outcome = challengeOutcome(theirs ? roundWinner(mine, theirs) : undefined);
        playSound(outcomeSound(outcome));
        haptic(outcomeHaptic(outcome));
        setResult({ ...mine, theirs });
        refreshChallenges();
      } catch (error) {
        // The answers may have arrived even if the reply was lost: then the round is there, finished
        const saved = await fetchChallenge(params.id).then((detail) => detail.rounds.find((r) => r.n === n), () => undefined);
        if (saved?.mine?.finished && saved.mine.correct !== null && saved.mine.timeMs !== null) {
          const { theirs } = saved;
          setResult({
            correct: saved.mine.correct,
            timeMs: saved.mine.timeMs,
            theirs: theirs?.finished && theirs.correct !== null && theirs.timeMs !== null ? { correct: theirs.correct, timeMs: theirs.timeMs } : null,
          });
          refreshChallenges();
          return;
        }
        sent.current = false;
        setProblem(challengeProblem(t, error));
        setCanSendAgain(!isOutOfDate(error));
      }
    })();
    // `sending` changes to try again
  }, [done, loaded, answers, params.id, n, t, pair.target, sending]);

  // Waiting for the other: when he finishes this round (message from the server, see
  // hooks/useChallengeRealtime.ts) his result appears here, with the sound of how it went
  const changes = useChallengeChanges((state) => state.version);
  const changedIds = useChallengeChanges((state) => state.ids);
  const waitingTheirs = result !== null && result.theirs === null;
  const resultRef = useRef(result);
  useEffect(() => {
    resultRef.current = result;
  }, [result]);
  useEffect(() => {
    if (changes === 0 || !waitingTheirs || !changedIds.includes(params.id)) return;
    let cancelled = false;
    fetchChallenge(params.id)
      .then((detail) => {
        const round = detail.rounds.find((r) => r.n === n);
        const theirs = round?.theirs;
        if (cancelled || !theirs?.finished || theirs.correct === null || theirs.timeMs === null) return;
        const their = { correct: theirs.correct, timeMs: theirs.timeMs };
        const current = resultRef.current;
        if (!current || current.theirs) return;
        const outcome = challengeOutcome(roundWinner(current, their));
        playSound(outcomeSound(outcome));
        haptic(outcomeHaptic(outcome));
        setResult({ ...current, theirs: their });
      })
      .catch(() => {
        // Offline: it shows next time
      });
    return () => {
      cancelled = true;
    };
  }, [changes, changedIds, waitingTheirs, params.id, n]);

  const answer = (given: string, correct: boolean, pick?: string) => {
    if (!question || flash !== null || locked.current) return;
    locked.current = true;
    setFlash(correct);
    playSound(correct ? 'correct' : 'wrong');
    haptic(correct ? 'right' : 'wrong');
    // The same word in the user's vocabulary moves its bars, like in the normal exercises
    const own = findOwnWord(words, question, ownPair);
    if (own && !(correct && exampleShown)) {
      const store = useWordStore.getState();
      if (loaded?.settings.quiz === 'choice') store.recordChoiceAnswer(own.id, correct);
      else store.recordAnswer(own.id, correct);
    }
    setTimeout(() => {
      locked.current = false;
      const used = exampleShown ? { example: true as const } : {};
      setAnswers((current) => [...current, pick === undefined ? { correct, given, ...used } : { correct, given, pick, ...used }]);
      setIndex((current) => current + 1);
      setText('');
      setPicked(null);
      setFlash(null);
      setExampleShown(false);
      inputRef.current?.focus();
    }, FEEDBACK_MS);
  };

  const submitText = () => {
    if (!question || !text.trim()) return;
    const language = question.answerLanguage;
    const isRealWord = language ? (word: string) => isKnownWord(word, language) : undefined;
    answer(text.trim(), evaluateAnswer(text, question.accepted, language, isRealWord) !== 'wrong');
  };

  const pick = (choice: number) => {
    if (!question?.options || picked !== null) return;
    setPicked(choice);
    answer(question.options[choice], choice === question.correctIndex, question.optionKeys?.[choice]);
  };

  /** "Report a problem" at the end of the round: any word of it, the wrong ones first (to the team). */
  const openRoundReport = () => {
    if (!loaded) return;
    const source = loaded.settings.source;
    setReportItems(
      questions.map((item, i): ContentItem => {
        const entry =
          loaded.settings.words === 'dictionaries'
            ? undefined
            : bankEntryOfWord({ sourceLang: source, targetLang: item.answerLanguage, term: item.word.term, meanings: item.word.meanings }, WORD_BANK);
        return {
          sourceLang: source,
          targetLang: item.answerLanguage,
          term: item.prompt,
          translation: item.correctText,
          given: answers[i]?.correct ? undefined : answers[i]?.given?.trim() || undefined,
          example: item.example,
          origin: 'challenge',
          bankId: entry?.id,
        };
      })
    );
  };

  const addToVocabulary = (item: PlayQuestion) => {
    useWordStore.getState().addWord(ownPair, item.word);
    haptic('added');
    setAdded((current) => [...current, item.prompt]);
  };

  const title = t.challenges.roundTitle(n);

  if (problem && !result) {
    return (
      <>
        <Stack.Screen options={{ title, headerLargeTitle: false }} />
        <Screen trackViewport>
          <GorichecoPose scene="sconfitta-assoluta" />
          <AppText color="danger">{problem}</AppText>
          {canSendAgain ? (
            <Button
              label={t.challenges.sendAgain}
              onPress={() => {
                setProblem(null);
                setCanSendAgain(false);
                setSending((times) => times + 1);
              }}
            />
          ) : null}
          <Button label={t.challenges.backToChallenge} tone="secondary" onPress={backToChallenge} />
        </Screen>
      </>
    );
  }

  if (phase === 'draw' && wheel) {
    return (
      <>
        <Stack.Screen options={{ title, headerLargeTitle: false }} />
        <RoundWheel topics={wheel.topics} topic={wheel.topic} drawn={drawn} onLanded={() => setDrawn(true)} onStart={() => setPhase('go')} />
      </>
    );
  }

  if (!loaded || (done && !result)) {
    return (
      <>
        <Stack.Screen options={{ title, headerLargeTitle: false }} />
        <Screen trackViewport>
          <GorichecoPose scene="aspetta" />
          <ActivityIndicator color={colors.primary} />
          <AppText color="textMuted" style={styles.centered}>
            {done ? t.challenges.sending : t.challenges.loadingRound}
          </AppText>
        </Screen>
      </>
    );
  }

  if (result) {
    return (
      <>
        <Stack.Screen options={{ title, headerLargeTitle: false, headerBackVisible: false }} />
        <RoundResult
          result={result}
          questions={questions}
          answers={answers}
          source={loaded.settings.source}
          canAdd={(item) => !findOwnWord(words, item, ownPair) && !added.includes(item.prompt)}
          isAdded={(item) => added.includes(item.prompt)}
          onAdd={addToVocabulary}
          onBack={backToChallenge}
          onReport={openRoundReport}>
          <ContentReportSheet items={reportItems} onClose={() => setReportItems(null)} />
        </RoundResult>
      </>
    );
  }

  // Each example used adds its seconds, as the server does
  const examplesUsed = answers.filter((item) => item.example).length + (exampleShown ? 1 : 0);
  const choice = loaded.settings.quiz === 'choice' && question?.options;

  return (
    <>
      <Stack.Screen options={{ title, headerLargeTitle: false, headerBackVisible: false }} />
      <Screen keyboardReveal={72} keepVisible={promptRef} contentContainerStyle={compact && styles.compact}>
        <View style={styles.top}>
          <AppText variant="bodyBold">
            {index + 1} / {questions.length}
          </AppText>
          {loaded.topic ? (
            <View style={styles.topic}>
              <TopicIcon topic={loaded.topic} compact />
              <AppText variant="small" color="textMuted">
                {t.topicsShort[loaded.topic]}
              </AppText>
            </View>
          ) : null}
          <View style={[styles.time, styles.clock]}>
            <ChallengeSymbol name="timer" color="textMuted" />
            <Clock startedAt={startedAt} extraMs={examplesUsed * EXAMPLE_PENALTY_SECONDS * 1000} />
          </View>
        </View>
        <ProgressBar progress={index / questions.length} />

        <View ref={promptRef} collapsable={false}>
        <Appear key={index} from="right" exit={false}>
          <Card style={[styles.promptCard, compact && styles.compactCard, flash !== null && { borderColor: flash ? colors.primary : colors.danger, borderWidth: 2 }]}>
            <AppText variant="hero" style={styles.centered} accessibilityRole="header">
              {show(question.prompt, loaded.settings.source)}
            </AppText>
            {flash === false ? (
              <AppText color="danger" style={styles.centered}>
                {show(question.correctText, question.answerLanguage)}
              </AppText>
            ) : null}
            <View style={styles.speak}>
              <SpeakButton text={question.prompt} language={loaded.settings.source} />
            </View>
          </Card>
        </Appear>
        </View>

        {question.example ? (
          <ExampleHint
            key={`example-${index}`}
            load={() => question.example ?? null}
            highlight={question.prompt}
            language={loaded.settings.source}
            onUse={() => setExampleShown(true)}
            disabled={flash !== null}
            hint={t.challenges.exampleHint}
            usedNote={t.challenges.exampleUsed}
            compact={compact}
          />
        ) : null}

        {choice ? (
          <RoundOptions
            questionKey={index}
            options={question.options!}
            correctIndex={question.correctIndex}
            picked={picked}
            language={question.answerLanguage}
            onPick={pick}
          />
        ) : (
          <>
            <TextField
              ref={inputRef}
              value={text}
              maxLength={100}
              onChangeText={setText}
              placeholder={t.quiz.answerPlaceholder}
              accessibilityLabel={t.quiz.answerPlaceholder}
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              returnKeyType="done"
              submitBehavior="submit"
              onSubmitEditing={submitText}
            />
            <Button label={t.quiz.check} onPress={submitText} disabled={!text.trim() || flash !== null} />
          </>
        )}
        <AppText variant="small" color="textMuted" style={styles.centered}>
          {t.challenges.clockHint}
        </AppText>
      </Screen>
    </>
  );
}

/** How often the time changes: every tenth of a second, half as often on an old phone. */
const TICK_MS = LIGHT_GRAPHICS ? 200 : 100;

/**
 * The time on screen (the one that counts is the server's). On its own: when it was in the page, the
 * whole page was drawn again ten times a second, and writing the answer became slow.
 */
function Clock({ startedAt, extraMs }: { startedAt: number; extraMs: number }) {
  const t = useT();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  return (
    <AppText variant="bodyBold" color="textMuted" style={styles.tabular}>
      {formatRoundTime(Math.max(0, now - startedAt) + extraMs, t.common.decimal)}
    </AppText>
  );
}

const styles = StyleSheet.create({
  centered: { textAlign: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  clock: { marginLeft: 'auto' },
  tabular: { fontVariant: ['tabular-nums'] },
  time: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  topic: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  // With the keyboard open on Android
  compact: { paddingTop: spacing.sm, gap: spacing.sm },
  compactCard: { paddingVertical: spacing.sm },
  promptCard: { paddingVertical: spacing.xl, gap: spacing.xs },
  speak: { position: 'absolute', right: spacing.xs, bottom: spacing.xs },
});
