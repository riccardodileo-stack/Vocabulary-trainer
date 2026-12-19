// Challenges tab: your wins and the way to the next won streak save, "New challenge" (against
// a friend; a random opponent is coming later), then the matches: your turn, waiting for the
// other, finished. Refreshed every time the tab is shown (hooks/useChallengeSync.ts).

import { Stack, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Appear } from '@/components/Appear';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ChallengeSymbol, PlayerAvatar, settingsSummary, statusLine, TokenRow } from '@/components/ChallengeParts';
import { Pill } from '@/components/Pill';
import { ProgressBar } from '@/components/ProgressBar';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { TourTarget } from '@/components/tour/TourTarget';
import { canStartChallenge, MAX_TOKENS, timeUntil, WINS_PER_SAVE, type ChallengeSummary } from '@/domain/challenge';
import { refreshChallenges } from '@/hooks/useChallengeSync';
import { useT, useUiLanguage } from '@/i18n';
import { useChallengeStore } from '@/store/challengeStore';
import { spacing } from '@/theme';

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
  const language = useUiLanguage();
  const { wins, losses, saveCounter, nextSaveAt, tokens, nextTokenAt, unlimited } = useChallengeStore();
  const [list, setList] = useState<ChallengeSummary[] | null>(null);
  const [offline, setOffline] = useState(false);
  // When the list was last read (for "the save comes on…")
  const [checkedAt, setCheckedAt] = useState(0);

  useFocusEffect(
    useCallback(() => {
      refreshChallenges().then((challenges) => {
        setCheckedAt(Date.now());
        setOffline(challenges === null);
        if (challenges) setList(challenges);
      });
    }, [])
  );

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

      <Screen tab="/challenges">
        <TourTarget id="challenges.rewards" style={styles.tourGroup}>
        <Card style={styles.rewards}>
          <View style={styles.rewardsRow}>
            <AppText variant="bodyBold" style={styles.flex}>
              {t.challenges.record(wins, losses)}
            </AppText>
            <View style={styles.saves}>
              <ChallengeSymbol name="save" color={saveCounter >= WINS_PER_SAVE ? 'primaryStrong' : 'textMuted'} />
              <AppText variant="small" color="textMuted">
                {saveCounter}/{WINS_PER_SAVE}
              </AppText>
            </View>
          </View>
          <ProgressBar progress={saveCounter / WINS_PER_SAVE} size="sm" accessibilityLabel={t.challenges.saveProgress(saveCounter)} />
          <AppText variant="small" color="textMuted">
            {waitSave && saveCounter >= WINS_PER_SAVE
              ? t.challenges.saveWaiting(new Intl.DateTimeFormat(language, { day: 'numeric', month: 'long' }).format(waitSave))
              : t.challenges.saveHint}
          </AppText>
        </Card>

        <Card style={styles.rewards} accessible accessibilityLabel={`${t.challenges.tokensAccessibility(tokens, MAX_TOKENS)}. ${t.challenges.tokensHint}`}>
          <View style={styles.rewardsRow}>
            <AppText variant="bodyBold" style={styles.flex}>
              {t.challenges.tokens}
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
          <AppText variant="caption" color="textMuted">
            {t.challenges.tokensHint}
          </AppText>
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
  saves: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
