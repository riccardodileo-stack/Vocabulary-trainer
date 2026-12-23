// One challenge: the two players and the score (rounds won, the first to 3 wins), what happens
// now, the settings and the rounds with both results (the other's appear once you have played
// that round too). When it's your turn: play the round, or make the next one and play it
// (domain/challenge.ts makes the questions here on the phone). Also: decline, withdraw or give up.

import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { GorichecoPose } from '@/components/goricheco/GorichecoPose';
import { AppText } from '@/components/AppText';
import { Appear } from '@/components/Appear';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Confetti } from '@/components/Confetti';
import { OutcomeCard } from '@/components/OutcomeCard';
import { celebrates, challengeOutcome, outcomeHaptic, outcomeSound } from '@/domain/outcome';
import { firstCelebration } from '@/services/celebrations';
import { showDialog } from '@/services/dialog';
import { haptic } from '@/services/haptics';
import { playSound, soundsForScreen } from '@/services/sounds';
import { ChallengeSymbol, PlayerAvatar, settingsSummary, statusLine } from '@/components/ChallengeParts';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { TopicIcon } from '@/components/TopicBadge';
import { CHALLENGE_BANK, WORD_BANK } from '@/content/wordBank';
import { accountProblem } from '@/domain/account';
import {
  buildBankRound,
  answerLanguageFor,
  buildDictionaryRound,
  usedWordsOf,
  canStartChallenge,
  timeUntil,
  type StoredQuestion,
  formatRoundTime,
  roundTopic,
  roundWinner,
  type ChallengeDetail,
  type ChallengeRound,
} from '@/domain/challenge';
import { refreshChallenges } from '@/hooks/useChallengeSync';
import { useChallengeChanges } from '@/hooks/useChallengeRealtime';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { useT } from '@/i18n';
import { createChallengeRound, fetchChallenge, leaveChallenge } from '@/services/challenges';
import { withExamples } from '@/services/challengeExamples';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { useChallengeStore } from '@/store/challengeStore';
import { useProfileStore } from '@/store/profileStore';
import { useActivePair } from '@/store/settingsStore';
import { useWordStore } from '@/store/wordStore';
import { radius, spacing, useTheme } from '@/theme';

/** The unit stays on the line of its number. */
const NBSP = '\u00a0';

function RoundRow({ round, nickname }: { round: ChallengeRound; nickname: string }) {
  const t = useT();
  const { colors } = useTheme();
  const mine = round.mine?.finished ? round.mine : null;
  const theirs = round.theirs?.finished ? round.theirs : null;
  const winner =
    mine && theirs && mine.correct !== null && theirs.correct !== null && mine.timeMs !== null && theirs.timeMs !== null
      ? roundWinner({ correct: mine.correct, timeMs: mine.timeMs }, { correct: theirs.correct, timeMs: theirs.timeMs })
      : undefined;
  const result = (played: typeof mine, hidden: boolean) =>
    played && played.correct !== null && played.timeMs !== null
      ? `${t.challenges.correctShort(played.correct)} · ${formatRoundTime(played.timeMs).replace(' ', NBSP)}`
      : hidden
        ? t.challenges.hiddenUntilYouPlay
        : t.challenges.notPlayed;

  return (
    <View style={[styles.round, round.n > 1 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
      <View style={styles.roundTitle}>
        <AppText variant="bodyBold">{t.challenges.roundShort(round.n)}</AppText>
        {round.topic ? <TopicIcon topic={round.topic} compact /> : null}
      </View>
      <View style={styles.flex}>
        <View style={styles.resultLine}>
          {winner === 'me' ? <ChallengeSymbol name="trophy" size={14} /> : null}
          <AppText variant="small" color={winner === 'me' ? 'primaryStrong' : 'text'} style={styles.flex}>
            {t.challenges.you}: {result(mine, false)}
          </AppText>
        </View>
        <View style={styles.resultLine}>
          {winner === 'them' ? <ChallengeSymbol name="trophy" size={14} /> : null}
          <AppText variant="small" color={winner === 'them' ? 'primaryStrong' : 'textMuted'} style={styles.flex}>
            @{nickname}: {result(theirs, !mine && round.theirs?.finished === true)}
          </AppText>
        </View>
      </View>
    </View>
  );
}

/** Finished with a result: played to the end, or ended by the other's time running out. */
function hasEnded(challenge: Pick<ChallengeDetail, 'status' | 'winner'>): boolean {
  return challenge.status === 'finished' || (challenge.status === 'expired' && challenge.winner !== null);
}

export default function ChallengeScreen() {
  const t = useT();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const pair = useActivePair();
  const nickname = useProfileStore((state) => state.nickname);
  const avatar = useProfileStore((state) => state.avatar);
  const photoPath = useProfileStore((state) => state.photoPath);
  const userId = useProfileStore((state) => state.userId);
  const [challenge, setChallenge] = useState<ChallengeDetail | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const tokens = useChallengeStore((state) => state.tokens);
  const unlimited = useChallengeStore((state) => state.unlimited);
  const nextTokenAt = useChallengeStore((state) => state.nextTokenAt);

  const [celebrate, setCelebrate] = useState(false);
  const reload = useCallback(
    () =>
      fetchChallenge(id)
      .then((detail) => {
        setChallenge(detail);
        setProblem(null);
        // The end of the match: sound and confetti only the first time it is seen on this phone
        if (hasEnded(detail)) {
          firstCelebration(detail.id).then((first) => {
            if (!first) return;
            const outcome = challengeOutcome(detail.winner);
            playSound(outcomeSound(outcome));
            haptic(outcomeHaptic(outcome));
            setCelebrate(true);
          });
        }
      })
      .catch((error) => setProblem(t.account.problems[accountProblem(error)])),
    [id, t]
  );
  const load = useCallback(() => {
    reload();
  }, [reload]);

  useFocusEffect(load);
  // Pull down to see at once whether the other has played
  const refreshControl = usePullToRefresh(() => Promise.all([reload(), refreshChallenges()]));
  // This challenge changed on the server (the friend played…): read it again
  const changes = useChallengeChanges((state) => state.version);
  const changedIds = useChallengeChanges((state) => state.ids);
  useEffect(() => {
    if (changes > 0 && changedIds.includes(id)) reload();
  }, [changes, changedIds, id, reload]);
  useEffect(soundsForScreen, []);

  if (!challenge) {
    return (
      <>
        <Stack.Screen options={{ title: t.challenges.title, headerLargeTitle: false }} />
        <Screen trackViewport>
          <GorichecoPose scene={problem ? 'sconfitta-assoluta' : 'aspetta'} />
          {problem ? <AppText color="danger">{problem}</AppText> : <ActivityIndicator color={colors.primary} />}
        </Screen>
      </>
    );
  }

  const lastRound = challenge.rounds[challenge.rounds.length - 1];
  const playedLast = lastRound?.mine?.finished === true;
  // My turn: play the last round, or (when I played it) make the next one
  const next = !challenge.myTurn ? null : lastRound && !playedLast ? 'play' : 'create';
  const nextN = next === 'play' ? lastRound.n : (lastRound?.n ?? 0) + 1;
  // Accepted = the opponent opened round 1 (paying a token): from then on leaving is giving up
  const answered = challenge.rounds.some((round) => (challenge.challenger ? round.theirs !== null : round.mine !== null));
  // The opponent opening round 1 for the first time accepts the challenge: it costs a token
  const accepting = !challenge.challenger && next === 'play' && nextN === 1 && lastRound?.mine === null;
  const canAccept = canStartChallenge({ tokens, unlimited });
  const tokenWait = timeUntil(nextTokenAt);
  // The words are in the user's own language: the answers are in another one, better to say it before
  const ownLanguageWords = challenge.settings.words === 'bank' && challenge.settings.source === pair.target;

  const play = async () => {
    if (next === 'play') {
      router.push({ pathname: '/challenge/play', params: { id: challenge.id, n: String(nextN) } });
      return;
    }
    setBusy(true);
    try {
      const { settings } = challenge;
      const topic = roundTopic(settings);
      // The words of the earlier rounds are not asked again
      const used = usedWordsOf(challenge.rounds, WORD_BANK, settings.source);
      const built =
        settings.words === 'bank'
          ? buildBankRound(CHALLENGE_BANK, settings, topic, pair.target, used)
          : buildDictionaryRound(
              useWordStore.getState().words.filter((word) => word.sourceLang === settings.source && word.targetLang === settings.target),
              WORD_BANK,
              settings,
              { source: settings.source, target: settings.target ?? pair.target },
              used
            );
      const questions = await withExamples<StoredQuestion>(built, WORD_BANK, { source: settings.source, target: answerLanguageFor(settings, pair.target) });
      await createChallengeRound(challenge.id, nextN, questions, topic);
      router.push({ pathname: '/challenge/play', params: { id: challenge.id, n: String(nextN) } });
    } catch (error) {
      showDialog(t.account.problems[accountProblem(error)]);
      load();
    } finally {
      setBusy(false);
    }
  };

  const leave = () => {
    const title = !answered ? (challenge.challenger ? t.challenges.cancelTitle : t.challenges.declineTitle) : t.challenges.giveUpTitle;
    showDialog(title, !answered ? undefined : t.challenges.giveUpMessage, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: !answered ? (challenge.challenger ? t.challenges.cancel : t.challenges.decline) : t.challenges.giveUp,
        style: 'destructive',
        onPress: async () => {
          try {
            await leaveChallenge(challenge.id);
            refreshChallenges();
            load();
          } catch (error) {
            showDialog(t.account.problems[accountProblem(error)]);
          }
        },
      },
    ]);
  };

  const me = { id: userId ?? 'me', nickname, avatar: avatar.kind === 'preset' ? avatar.id : null, photoPath };
  const ended = hasEnded(challenge);
  const outcome = challengeOutcome(challenge.winner);
  const summaryLine = statusLine(t, { ...challenge, next: challenge.myTurn ? 'play' : challenge.status === 'active' ? 'wait' : null, round: challenge.rounds.length });

  return (
    <>
      <Stack.Screen options={{ title: t.challenges.versus(challenge.opponent.nickname), headerLargeTitle: false }} />

      <Screen trackViewport refreshControl={refreshControl}>
        {ended ? <OutcomeCard outcome={outcome} title={summaryLine} /> : null}
        <Card style={styles.scoreCard}>
          <View style={styles.player}>
            <PlayerAvatar player={me} size={56} />
            <AppText variant="small" numberOfLines={1}>
              {t.challenges.you}
            </AppText>
          </View>
          <View style={styles.score}>
            <AppText variant="display">
              {challenge.myRounds}–{challenge.theirRounds}
            </AppText>
            <AppText variant="caption" color="textMuted">
              {t.challenges.bestOf(challenge.settings.rounds)}
            </AppText>
          </View>
          <View style={styles.player}>
            <PlayerAvatar player={challenge.opponent} size={56} />
            <AppText variant="small" numberOfLines={1}>
              @{challenge.opponent.nickname}
            </AppText>
          </View>
        </Card>

        {!ended && challenge.status === 'active' && !challenge.myTurn ? (
          <GorichecoPose scene="aspetta" />
        ) : null}
        {ended ? null : (
          <AppText variant="bodyBold" color={challenge.myTurn ? 'primaryStrong' : 'textMuted'} style={styles.centered}>
            {summaryLine}
          </AppText>
        )}

        {next ? (
          <Appear>
            <Button label={t.challenges.playRound(nextN)} onPress={play} disabled={busy || (accepting && !canAccept)} />
            {accepting ? (
              <AppText variant="small" color={canAccept ? 'textMuted' : 'danger'} style={styles.centered}>
                {canAccept
                  ? unlimited
                    ? t.challenges.acceptFree
                    : t.challenges.acceptCost(tokens)
                  : `${t.challenges.acceptNoTokens} ${tokenWait ? t.challenges.tokenNext(tokenWait.hours, tokenWait.minutes) : ''}`.trim()}
              </AppText>
            ) : null}
            {ownLanguageWords ? (
              <View style={styles.ownLanguage}>
                <AppText variant="small" color="textMuted" style={styles.centered}>
                  {t.challenges.ownLanguage(t.languages[pair.target], t.languages[answerLanguageFor(challenge.settings, pair.target)])}
                </AppText>
                <View style={styles.ownLanguageButton}>
                  <Button label={t.challenges.changeLanguage} size="sm" tone="secondary" onPress={() => router.push('/languages')} />
                </View>
              </View>
            ) : null}
          </Appear>
        ) : null}

        <Section title={t.challenges.settingsTitle}>
          <AppText color="textMuted">{settingsSummary(t, challenge.settings)}</AppText>
        </Section>

        <Section title={t.challenges.rounds}>
          <View style={[styles.rounds, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {challenge.rounds.length === 0 ? <AppText color="textMuted">{t.challenges.noRounds}</AppText> : null}
            {challenge.rounds.map((round) => (
              <RoundRow key={round.n} round={round} nickname={challenge.opponent.nickname} />
            ))}
          </View>
        </Section>

        {challenge.status === 'active' ? (
          <Button
            label={!answered ? (challenge.challenger ? t.challenges.cancel : t.challenges.decline) : t.challenges.giveUp}
            tone="danger"
            onPress={leave}
          />
        ) : (
          <Button label={t.challenges.rematch} tone="secondary" onPress={() => router.push({ pathname: '/challenge/new', params: { friendId: challenge.opponent.id } })} />
        )}
      </Screen>
      {celebrate && ended && celebrates(outcome) ? <Confetti /> : null}
      <LoadingOverlay visible={busy} label={t.challenges.preparingRound} />
    </>
  );
}

const styles = StyleSheet.create({
  ownLanguage: { gap: spacing.sm, marginTop: spacing.md },
  ownLanguageButton: { flexDirection: 'row', justifyContent: 'center' },
  flex: { flex: 1 },
  resultLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  centered: { textAlign: 'center' },
  scoreCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  player: {
    alignItems: 'center',
    gap: spacing.xs,
    // Equal sides: a long name is cut inside its half, the card never overflows
    flex: 1,
    minWidth: 0,
  },
  score: {
    alignItems: 'center',
  },
  rounds: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
  },
  round: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  roundTitle: {
    width: 96,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
});
