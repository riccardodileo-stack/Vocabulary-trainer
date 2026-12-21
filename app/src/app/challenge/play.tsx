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
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Appear } from '@/components/Appear';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Confetti } from '@/components/Confetti';
import { OutcomeCard } from '@/components/OutcomeCard';
import { celebrates, challengeOutcome, outcomeSound } from '@/domain/outcome';
import { ChallengeSymbol } from '@/components/ChallengeParts';
import { ContentReportSheet } from '@/components/ContentReportSheet';
import { ExampleHint } from '@/components/ExampleHint';
import { ProgressBar } from '@/components/ProgressBar';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { SpeakButton } from '@/components/SpeakButton';
import { TextField, type TextFieldRef } from '@/components/TextField';
import { TopicBadge, TopicIcon } from '@/components/TopicBadge';
import { TopicWheel } from '@/components/TopicWheel';
import { WORD_BANK } from '@/content/wordBank';
import { bankEntryOfWord, type ContentItem } from '@/domain/contentReport';
import { accountProblem } from '@/domain/account';
import {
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
import { useT } from '@/i18n';
import { fetchChallenge, finishChallengeRound, startChallengeRound } from '@/services/challenges';
import { playSound, soundsForScreen } from '@/services/sounds';
import { useActivityStore } from '@/store/activityStore';
import { useActivePair } from '@/store/settingsStore';
import { useWordStore } from '@/store/wordStore';
import { radius, spacing, touchTarget, useTheme } from '@/theme';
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
  const params = useLocalSearchParams<{ id: string; n: string }>();
  const n = Number(params.n) || 1;
  const pair = useActivePair();
  const words = useWordStore((state) => state.words);
  const inputRef = useRef<TextFieldRef>(null);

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
  const [now, setNow] = useState(() => Date.now());
  const [result, setResult] = useState<Result | null>(null);
  const [added, setAdded] = useState<string[]>([]);
  const [reportItems, setReportItems] = useState<ContentItem[] | null>(null);
  // The "Example" help of the current question: once used, a right answer doesn't move the word's bars
  const [exampleShown, setExampleShown] = useState(false);
  const show = useDisplayCase();
  const sent = useRef(false);

  useEffect(soundsForScreen, []);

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
        if (!cancelled) {
          setStartedAt(Date.now());
          setLoaded({ questions, settings: round.settings, topic: round.topic });
        }
      } catch (error) {
        if (!cancelled) {
          const message = String((error as { message?: unknown })?.message ?? '');
          if (message.includes('no_tokens')) refreshChallenges();
          setProblem(
            message.includes('no_tokens')
              ? t.challenges.acceptNoTokens
              : message.includes('not_your_turn') || message.includes('invalid_round')
                ? t.challenges.errors.notYourTurn
                : t.account.problems[accountProblem(error)]
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [phase, params.id, n, pair.target, t]);

  // The clock on screen (the one that counts is the server's)
  useEffect(() => {
    if (!loaded || result) return;
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(timer);
  }, [loaded, result]);

  const questions = loaded?.questions ?? [];
  const question = questions[index];
  const done = loaded !== null && index >= questions.length;
  const ownPair = loaded ? { source: loaded.settings.source, target: loaded.settings.words === 'dictionaries' ? loaded.settings.target ?? pair.target : pair.target } : pair;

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
        playSound(outcomeSound(challengeOutcome(theirs ? roundWinner(mine, theirs) : undefined)));
        setResult({ ...mine, theirs });
        refreshChallenges();
      } catch (error) {
        sent.current = false;
        setProblem(t.account.problems[accountProblem(error)]);
      }
    })();
  }, [done, loaded, answers, params.id, n, t, pair.target]);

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
        playSound(outcomeSound(challengeOutcome(roundWinner(current, their))));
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
    if (!question || flash !== null) return;
    setFlash(correct);
    playSound(correct ? 'correct' : 'wrong');
    // The same word in the user's vocabulary moves its bars, like in the normal exercises
    const own = findOwnWord(words, question, ownPair);
    if (own && !(correct && exampleShown)) {
      const store = useWordStore.getState();
      if (loaded?.settings.quiz === 'choice') store.recordChoiceAnswer(own.id, correct);
      else store.recordAnswer(own.id, correct);
    }
    setTimeout(() => {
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
    setAdded((current) => [...current, item.prompt]);
  };

  const title = t.challenges.roundTitle(n);

  if (problem && !result) {
    return (
      <>
        <Stack.Screen options={{ title, headerLargeTitle: false }} />
        <Screen>
          <AppText color="danger">{problem}</AppText>
          <Button label={t.challenges.backToChallenge} tone="secondary" onPress={() => router.back()} />
        </Screen>
      </>
    );
  }

  if (phase === 'draw' && wheel) {
    return (
      <>
        <Stack.Screen options={{ title, headerLargeTitle: false }} />
        {/* The wheel page doesn't scroll: everything stays still while it spins */}
        <Screen scrollEnabled={false} bounces={false}>
          <AppText variant="title" style={styles.centered} accessibilityRole="header">
            {t.challenges.drawTitle}
          </AppText>
          <TopicWheel topics={wheel.topics} topic={wheel.topic} onLanded={() => setDrawn(true)} />
          <View style={styles.drawResult} accessibilityLiveRegion="polite">
            {drawn ? (
              <Appear from="down" style={styles.drawResult}>
                <AppText color="textMuted">{t.challenges.drawResult}</AppText>
                <TopicBadge topic={wheel.topic} label={t.topicsShort[wheel.topic]} centered />
              </Appear>
            ) : (
              <AppText color="textMuted">{t.challenges.drawSpinning}</AppText>
            )}
          </View>
          {drawn ? (
            <Appear>
              <Button label={t.challenges.drawStart} onPress={() => setPhase('go')} />
            </Appear>
          ) : null}
          <AppText variant="small" color="textMuted" style={styles.centered}>
            {t.challenges.drawHint}
          </AppText>
        </Screen>
      </>
    );
  }

  if (!loaded || (done && !result)) {
    return (
      <>
        <Stack.Screen options={{ title, headerLargeTitle: false }} />
        <Screen>
          <ActivityIndicator color={colors.primary} />
          <AppText color="textMuted" style={styles.centered}>
            {done ? t.challenges.sending : t.challenges.loadingRound}
          </AppText>
        </Screen>
      </>
    );
  }

  if (result) {
    const winner = result.theirs ? roundWinner(result, result.theirs) : undefined;
    const outcome = challengeOutcome(winner);
    const missed = questions.filter((item, i) => !answers[i]?.correct);
    return (
      <>
        <Stack.Screen options={{ title, headerLargeTitle: false, headerBackVisible: false }} />
        <Screen>
          <OutcomeCard
            outcome={outcome}
            title={winner === 'me' ? t.challenges.roundWon : winner === 'them' ? t.challenges.roundLost : winner === null ? t.challenges.roundTie : undefined}>
            <AppText variant="display">
              {result.correct} / {questions.length}
            </AppText>
            <View style={styles.time}>
              <ChallengeSymbol name="timer" color="textMuted" />
              <AppText color="textMuted">{formatRoundTime(result.timeMs)}</AppText>
            </View>
            {result.theirs ? (
              <AppText color="textMuted" style={styles.centered}>
                {t.challenges.theirResult(result.theirs.correct, formatRoundTime(result.theirs.timeMs))}
              </AppText>
            ) : (
              <AppText color="textMuted" style={styles.centered}>
                {t.challenges.waitTheirTurn}
              </AppText>
            )}
          </OutcomeCard>

          <Section title={t.challenges.wordsOfRound}>
            <Card style={styles.list}>
              {questions.map((item, i) => {
                const right = answers[i]?.correct;
                const own = findOwnWord(words, item, ownPair);
                const canAdd = !right && !own && !added.includes(item.prompt);
                return (
                  <View key={`${item.prompt}-${i}`} style={[styles.wordRow, i > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
                    <ChallengeSymbol name={right ? 'right' : 'wrong'} size={22} color={right ? 'primary' : 'danger'} />
                    <View style={styles.flex}>
                      <AppText variant="bodyBold">{show(item.prompt, loaded.settings.source)}</AppText>
                      <AppText variant="small" color="textMuted">
                        {show(item.correctText, item.answerLanguage)}
                        {!right && answers[i]?.given ? ` · ${t.quiz.yourAnswer} ${answers[i].given}` : ''}
                      </AppText>
                    </View>
                    {canAdd ? <Button label={t.challenges.addWord} size="sm" tone="secondary" onPress={() => addToVocabulary(item)} /> : null}
                    {added.includes(item.prompt) ? <AppText variant="small" color="primary">{t.challenges.added}</AppText> : null}
                  </View>
                );
              })}
            </Card>
            {missed.length > 0 ? (
              <AppText variant="small" color="textMuted">
                {t.challenges.addHint}
              </AppText>
            ) : null}
          </Section>

          <Button label={t.challenges.backToChallenge} onPress={() => router.back()} />
          <Button label={t.contentReport.button} tone="warning" onPress={openRoundReport} />
          <ContentReportSheet items={reportItems} onClose={() => setReportItems(null)} />
        </Screen>
        {celebrates(outcome) ? <Confetti /> : null}
      </>
    );
  }

  // Each example used adds its seconds, as the server does
  const examplesUsed = answers.filter((item) => item.example).length + (exampleShown ? 1 : 0);
  const elapsed = Math.max(0, now - startedAt) + examplesUsed * EXAMPLE_PENALTY_SECONDS * 1000;
  const choice = loaded.settings.quiz === 'choice' && question?.options;

  return (
    <>
      <Stack.Screen options={{ title, headerLargeTitle: false, headerBackVisible: false }} />
      <Screen>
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
            <AppText variant="bodyBold" color="textMuted" style={styles.tabular}>
              {formatRoundTime(elapsed)}
            </AppText>
          </View>
        </View>
        <ProgressBar progress={index / questions.length} />

        <Appear key={index} from="right" exit={false}>
          <Card style={[styles.promptCard, flash !== null && { borderColor: flash ? colors.primary : colors.danger, borderWidth: 2 }]}>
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
          />
        ) : null}

        {choice ? (
          <View style={styles.options}>
            {question.options!.map((option, i) => {
              const state = picked === null ? 'open' : i === question.correctIndex ? 'right' : i === picked ? 'wrong' : 'other';
              const look = {
                open: { bg: colors.card, border: colors.border, text: 'text' as const },
                right: { bg: colors.primarySoft, border: colors.primary, text: 'primaryStrong' as const },
                wrong: { bg: colors.dangerSoft, border: colors.danger, text: 'danger' as const },
                other: { bg: colors.card, border: colors.border, text: 'textMuted' as const },
              }[state];
              return (
                <Pressable
                  key={`${index}-${option}`}
                  onPress={() => pick(i)}
                  disabled={picked !== null}
                  accessibilityRole="button"
                  accessibilityLabel={option}
                  style={({ pressed }) => [styles.option, { backgroundColor: look.bg, borderColor: look.border }, pressed && styles.pressed]}>
                  <AppText variant="bodyBold" color={look.text}>
                    {show(option, question.answerLanguage)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <>
            <TextField
              ref={inputRef}
              value={text}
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

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  centered: { textAlign: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  clock: { marginLeft: 'auto' },
  tabular: { fontVariant: ['tabular-nums'] },
  time: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  drawResult: { alignItems: 'center', gap: spacing.sm, minHeight: 72 },
  topic: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  promptCard: { paddingVertical: spacing.xl, gap: spacing.xs },
  speak: { position: 'absolute', right: spacing.xs, bottom: spacing.xs },
  options: { gap: spacing.md },
  option: {
    minHeight: touchTarget + spacing.md,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
  },
  pressed: { opacity: 0.7 },
  list: { paddingVertical: 0 },
  wordRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
});
