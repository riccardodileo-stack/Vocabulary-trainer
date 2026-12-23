// Challenges tab: your wins and the way to the next won streak save, "New challenge" (against
// a friend; a random opponent is coming later), then the matches: your turn, waiting for the
// other, finished. Refreshed every time the tab is shown (hooks/useChallengeSync.ts).

import { Stack, router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GorichecoPose } from '@/components/goricheco/GorichecoPose';
import { AppText } from '@/components/AppText';
import { Appear } from '@/components/Appear';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ChallengeSymbol, PlayerAvatar, settingsSummary, statusLine, TokenRow } from '@/components/ChallengeParts';
import { Pill } from '@/components/Pill';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { TourTarget } from '@/components/tour/TourTarget';
import { canStartChallenge, MAX_TOKENS, timeUntil, WINS_PER_SAVE, type ChallengeSummary } from '@/domain/challenge';
import { refreshChallenges } from '@/hooks/useChallengeSync';
import { useChallengeChanges } from '@/hooks/useChallengeRealtime';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { useT, useUiLanguage } from '@/i18n';
import { useChallengeStore } from '@/store/challengeStore';
import { radius, spacing, useTheme } from '@/theme';

function ChallengeRow({ challenge }: { challenge: ChallengeSummary }) {
  const t = useT();
  const mine = challenge.next === 'play' || challenge.next === 'create';
  return (
    <Card
      onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: challenge.id } })}
      tone={mine ? 'primary' : 'default'}
      accessibilityRole="button"
      style={styles.row}>
      <PlayerAvatar player={challenge.opponent} size={44} />
      <View style={styles.flex}>
        <AppText variant="bodyBold" numberOfLines={1}>
          @{challenge.opponent.nickname}
        </AppText>
        <AppText variant="small" color={mine ? 'primaryStrong' : 'textMuted'} numberOfLines={1}>
          {statusLine(t, challenge)}
        </AppText>
        <AppText variant="caption" color="textMuted" numberOfLines={1}>
          {settingsSummary(t, challenge.settings)}
        </AppText>
      </View>
      <AppText variant="title" accessibilityLabel={t.challenges.scoreAccessibility(challenge.myRounds, challenge.theirRounds)}>
        {challenge.myRounds}–{challenge.theirRounds}
      </AppText>
    </Card>
  );
}

/** Finished challenges shown in History. */
const HISTORY_LIMIT = 10;

export default function ChallengesScreen() {
  const t = useT();
  const { colors } = useTheme();
  const language = useUiLanguage();
  const { wins, losses, saveCounter, nextSaveAt, tokens, nextTokenAt, unlimited } = useChallengeStore();
  const [showTokensHint, setShowTokensHint] = useState(false);
  const [list, setList] = useState<ChallengeSummary[] | null>(null);
  const [offline, setOffline] = useState(false);
  // When the list was last read (for "the save comes on…")
  const [checkedAt, setCheckedAt] = useState(0);

  const reload = useCallback(
    () =>
      refreshChallenges().then((challenges) => {
        setCheckedAt(Date.now());
        setOffline(challenges === null);
        if (challenges) setList(challenges);
      }),
    []
  );
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload])
  );
  // Pull down to see at once what the friends have played
  const refreshControl = usePullToRefresh(reload);
  // A challenge changed on the server (the friend played…): read the list again
  const changes = useChallengeChanges((state) => state.version);
  useEffect(() => {
    if (changes > 0) reload();
  }, [changes, reload]);

  const yourTurn = (list ?? []).filter((c) => c.next === 'play' || c.next === 'create');
  const waiting = (list ?? []).filter((c) => c.next === 'wait');
  // History: only the last ones (the server already sends them newest first)
  const finished = (list ?? []).filter((c) => c.status !== 'active').slice(0, HISTORY_LIMIT);
  const waitSave = nextSaveAt && Date.parse(nextSaveAt) > checkedAt ? new Date(nextSaveAt) : null;
  const nextToken = tokens < MAX_TOKENS && checkedAt > 0 ? timeUntil(nextTokenAt, new Date(checkedAt)) : null;
  const canStart = canStartChallenge({ tokens, unlimited });

  return (
    <>
      <Stack.Screen options={{ title: t.challenges.title }} />

      <Screen tab="/challenges" trackViewport refreshControl={refreshControl}>
        <TourTarget id="challenges.rewards" style={styles.tourGroup}>
        <Card style={styles.recordCard}>
          <View
            accessible
            accessibilityLabel={t.challenges.record(wins, losses)}
            style={[styles.scoreboard, { backgroundColor: colors.homeReviewSurface }]}>
            <View
              pointerEvents="none"
              style={[styles.scoreboardRing, { borderColor: colors.homeReviewStroke }]}
            />

            <View style={[styles.scoreTile, { backgroundColor: colors.homeReviewFill }]}>
              <ChallengeSymbol name="trophy" size={26} color="homeReviewTint" />
              <AppText variant="display" color="homeReviewTint">{wins}</AppText>
              <AppText variant="caption" color="homeReviewText" style={styles.scoreLabel}>
                {t.challenges.winsLabel}
              </AppText>
            </View>

            <View style={[styles.scoreTile, { borderColor: colors.homeReviewStroke }]}>
              <ChallengeSymbol name="wrong" size={26} color="homeReviewMuted" />
              <AppText variant="display" color="homeReviewText">{losses}</AppText>
              <AppText variant="caption" color="homeReviewMuted" style={styles.scoreLabel}>
                {t.challenges.lossesLabel}
              </AppText>
            </View>
          </View>

          <View style={styles.rewardDetails}>
            <View style={styles.rewardsRow}>
              <View style={[styles.saveBadge, { backgroundColor: colors.primarySoft }]}>
                <ChallengeSymbol name="save" color="primaryStrong" />
              </View>
              <AppText variant="bodyBold" style={styles.flex}>{t.challenges.nextSaveLabel}</AppText>
              <AppText variant="bodyBold" color="primaryStrong">{saveCounter}/{WINS_PER_SAVE}</AppText>
            </View>

            <View
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={t.challenges.saveProgress(saveCounter)}
              style={styles.saveSteps}>
              {Array.from({ length: WINS_PER_SAVE }, (_, index) => (
                <View
                  key={index}
                  style={[styles.saveStep, { backgroundColor: index < saveCounter ? colors.accent : colors.track }]}
                />
              ))}
            </View>

            <AppText variant="small" color="textMuted">
              {waitSave && saveCounter >= WINS_PER_SAVE
                ? t.challenges.saveWaiting(new Intl.DateTimeFormat(language, { day: 'numeric', month: 'long' }).format(waitSave))
                : t.challenges.saveHint}
            </AppText>
          </View>
        </Card>

        {/* How tokens work: one tap away, not always on the screen */}
        <Card
          style={styles.rewards}
          onPress={() => setShowTokensHint((shown) => !shown)}
          accessible
          accessibilityRole="button"
          accessibilityState={{ expanded: showTokensHint }}
          accessibilityLabel={`${t.challenges.tokensAccessibility(tokens, MAX_TOKENS)}. ${t.challenges.tokensHint}`}>
          <View style={styles.rewardsRow}>
            <AppText variant="bodyBold" style={styles.flex}>
              {t.challenges.tokens} <AppText color="textMuted">ⓘ</AppText>
            </AppText>
            <TokenRow tokens={tokens} max={MAX_TOKENS} unlimited={unlimited} />
          </View>
          <AppText variant="small" color={canStart ? 'textMuted' : 'danger'}>
            {unlimited
              ? t.challenges.tokensUnlimited
              : !canStart
                ? t.challenges.noTokens
                : nextToken
                  ? t.challenges.tokenNext(nextToken.hours, nextToken.minutes)
                  : t.challenges.tokensFull}
            {!unlimited && !canStart && nextToken ? ` ${t.challenges.tokenNext(nextToken.hours, nextToken.minutes)}.` : ''}
          </AppText>
          {showTokensHint ? (
            <Appear from="down">
              <AppText variant="small" color="textMuted">
                {t.challenges.tokensHint}
              </AppText>
            </Appear>
          ) : null}
        </Card>

        </TourTarget>

        <TourTarget id="challenges.new">
        <Button
          label={t.challenges.newChallenge}
          icon={<ChallengeSymbol name="duel" color="onPrimary" />}
          onPress={() => router.push('/challenge/new')}
          disabled={!canStart}
        />
        </TourTarget>
        {/* Random opponents: coming later (matchmaking, reports) */}
        <Card style={[styles.row, styles.disabled]} accessible accessibilityLabel={`${t.challenges.randomTitle}. ${t.common.comingSoon}`}>
          <ChallengeSymbol name="dice" size={26} color="textMuted" />
          <AppText variant="bodyBold" style={styles.flex}>
            {t.challenges.randomTitle}
          </AppText>
          <Pill label={t.common.comingSoon} />
        </Card>

        {offline && list === null ? <AppText color="danger">{t.account.problems.offline}</AppText> : null}
        {list && list.length === 0 ? (
          <Card>
            <GorichecoPose scene="cerca" />
            <AppText color="textMuted">{t.challenges.none}</AppText>
          </Card>
        ) : null}

        {yourTurn.length > 0 ? (
          <Appear>
            <Section title={t.challenges.sectionYourTurn}>
              <View style={styles.list}>
                {yourTurn.map((challenge) => (
                  <ChallengeRow key={challenge.id} challenge={challenge} />
                ))}
              </View>
            </Section>
          </Appear>
        ) : null}
        {waiting.length > 0 ? (
          <Section title={t.challenges.sectionWaiting}>
            <View style={styles.list}>
              {waiting.map((challenge) => (
                <ChallengeRow key={challenge.id} challenge={challenge} />
              ))}
            </View>
          </Section>
        ) : null}
        {finished.length > 0 ? (
          <Section title={t.challenges.sectionFinished}>
            <View style={styles.list}>
              {finished.map((challenge) => (
                <ChallengeRow key={challenge.id} challenge={challenge} />
              ))}
            </View>
          </Section>
        ) : null}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  tourGroup: { gap: spacing.lg },
  flex: { flex: 1, minWidth: 0 },
  rewards: { gap: spacing.sm },
  rewardsRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  list: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  disabled: { opacity: 0.6 },
  recordCard: { padding: 0, gap: 0, overflow: 'hidden' },
  scoreboard: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    overflow: 'hidden',
  },
  scoreboardRing: {
    position: 'absolute',
    width: 248,
    height: 248,
    borderRadius: radius.pill,
    borderWidth: 18,
    top: -144,
    right: -40,
    opacity: 0.45,
  },
  scoreTile: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
    gap: spacing.xs,
  },
  scoreLabel: { textTransform: 'uppercase', letterSpacing: 0.8, textAlign: 'center' },
  rewardDetails: { padding: spacing.lg, gap: spacing.sm },
  saveBadge: { padding: spacing.sm, borderRadius: radius.sm },
  saveSteps: { flexDirection: 'row', gap: spacing.xs },
  saveStep: { flex: 1, height: 6, borderRadius: radius.pill },
});
