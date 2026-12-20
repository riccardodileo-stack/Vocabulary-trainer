// Sheet opened by tapping a friend in the friends sheet: their picture, nickname, last training
// day and, if they share them (Settings > Privacy), streak, languages, medals, favourite topics
// and last learned words. Everything comes from friend_profile() (services/profileStats.ts);
// what the friend sends is a summary worked out on their phone (hooks/useProfileStatsSync.ts).
// Then the challenges between the two (played, won, lost and the last 5 matches, always shown:
// they are the user's too), "Browse the dictionary" (app/friend-words/[id].tsx, only if they share),
// "Challenge" and "Remove".

import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Appear } from '@/components/Appear';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { ChallengeSymbol } from '@/components/ChallengeParts';
import { Card } from '@/components/Card';
import { MedalBadge } from '@/components/MedalBadge';
import { FriendStreakTiles } from '@/components/ProfileVisuals';
import { Section } from '@/components/Section';
import { AVATAR_PRESETS, isAvatarId } from '@/content/avatars';
import { accountProblem } from '@/domain/account';
import type { Achievement } from '@/domain/achievements';
import { dayKey } from '@/domain/dates';
import {
  daysSinceTraining,
  friendAchievements,
  friendStreakToday,
  type FriendProfile,
} from '@/domain/friendProfile';
import { LANGUAGES } from '@/domain/languages';
import { TopicBadge } from '@/components/TopicBadge';
import { refreshFriendCounts } from '@/hooks/useAccountSession';
import { useBlockUser } from '@/hooks/useBlockUser';
import { useT, useUiLanguage } from '@/i18n';
import { photoUrl, removeFriend } from '@/services/account';
import { fetchFriendProfile } from '@/services/profileStats';
import { spacing, useTheme } from '@/theme';

type Params = { id: string; nickname?: string; avatar?: string; photo?: string };

type Loaded = { profile: FriendProfile } | { error: string } | null;

export default function FriendProfileSheet() {
  const t = useT();
  const { colors } = useTheme();
  const params = useLocalSearchParams<Params>();
  const [loaded, setLoaded] = useState<Loaded>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchFriendProfile(params.id)
      .then((profile) => !cancelled && setLoaded({ profile }))
      .catch((error) => {
        if (cancelled) return;
        const text = String((error as { message?: unknown })?.message ?? '');
        const problem = accountProblem(error);
        setLoaded({
          error: text.includes('not_friends')
            ? t.friendProfile.notFriends
            : problem === 'unknown'
              ? t.friendProfile.error
              : t.account.problems[problem],
        });
      });
    return () => {
      cancelled = true;
    };
  }, [params.id, round, t]);

  const profile = loaded && 'profile' in loaded ? loaded.profile : null;
  // Until the profile arrives, what the friends list already knew
  const nickname = profile?.nickname ?? params.nickname ?? '';
  const photoPath = profile ? profile.photoPath : (params.photo || null);
  const avatarField = profile ? profile.avatar : (params.avatar || null);
  const avatarId = avatarField && isAvatarId(avatarField) ? avatarField : AVATAR_PRESETS[0].id;

  const today = dayKey();
  const lastDays = profile ? daysSinceTraining(profile.streak, today) : undefined;

  const block = useBlockUser();

  const confirmRemove = useCallback(() => {
    Alert.alert(t.friends.removeConfirm(nickname), undefined, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.friends.remove,
        style: 'destructive',
        onPress: async () => {
          try {
            await removeFriend(params.id);
            refreshFriendCounts();
            router.back();
          } catch (error) {
            Alert.alert(t.account.problems[accountProblem(error)]);
          }
        },
      },
    ]);
  }, [nickname, params.id, t]);

  const medalLabel = (achievement: Achievement) => {
    const title = t.achievements[achievement.id].title;
    return `${title}, ${achievement.tier ? t.medalTiers[achievement.tier] : t.profile.medalLocked}`;
  };

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      contentInsetAdjustmentBehavior="automatic">
      <View style={styles.heading}>
        <Avatar
          avatar={photoPath ? { kind: 'photo', uri: photoUrl(photoPath) } : { kind: 'preset', id: avatarId }}
          size={88}
          ring
        />
        <AppText variant="title" accessibilityRole="header" numberOfLines={1}>
          @{nickname}
        </AppText>
        {profile && profile.shared && lastDays !== undefined ? (
          <AppText color="textMuted">
            {t.friendProfile.lastTraining}: {t.friendProfile.lastTrainingDays(lastDays)}
          </AppText>
        ) : null}
      </View>

      {loaded === null ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
          <AppText color="textMuted">{t.friendProfile.loading}</AppText>
        </View>
      ) : null}

      {loaded && 'error' in loaded ? (
        <Card style={styles.message}>
          <AppText color="danger">{loaded.error}</AppText>
          <Button label={t.friendProfile.retry} size="sm" tone="secondary" onPress={() => setRound((r) => r + 1)} />
        </Card>
      ) : null}

      {profile && !profile.shared ? (
        <Card style={styles.message}>
          <AppText color="textMuted">{t.friendProfile.private(profile.nickname)}</AppText>
        </Card>
      ) : null}

      {profile && profile.shared && !profile.stats ? (
        <Card style={styles.message}>
          <AppText color="textMuted">{t.friendProfile.nothingYet(profile.nickname)}</AppText>
        </Card>
      ) : null}

      {profile?.streak ? (
        <Appear>
          <FriendStreakTiles
            streak={friendStreakToday(profile.streak, today)}
            record={profile.streak.best}
          />
        </Appear>
      ) : null}

      {profile?.stats ? (
        <Appear from="down">
          <View style={styles.sections}>
            {profile.stats.languages.length > 0 || profile.stats.nativeLanguage ? (
              <Section
                title={t.friendProfile.languages}
                hint={
                  profile.stats.nativeLanguage
                    ? t.friendProfile.native(
                        `${LANGUAGES[profile.stats.nativeLanguage].flag} ${LANGUAGES[profile.stats.nativeLanguage].nativeName}`
                      )
                    : undefined
                }>
                {profile.stats.languages.length > 0 ? (
                  <Card style={styles.list}>
                    {profile.stats.languages.map((language, index) => (
                      <View
                        key={language.code}
                        style={[styles.row, index > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
                        <AppText style={styles.flag}>{LANGUAGES[language.code].flag}</AppText>
                        <AppText variant="bodyBold" style={styles.flex}>
                          {LANGUAGES[language.code].nativeName}
                        </AppText>
                        <AppText variant="small" color="textMuted">
                          {t.friendProfile.languageWords(language.words, language.learned)}
                        </AppText>
                      </View>
                    ))}
                  </Card>
                ) : null}
              </Section>
            ) : null}

            <Section title={t.friendProfile.medals}>
              <View style={styles.medals}>
                {friendAchievements(profile.stats.medals).map((achievement) => (
                  <MedalBadge
                    key={achievement.id}
                    achievement={achievement}
                    title={t.achievements[achievement.id].title}
                    tierLabel={achievement.tier ? t.medalTiers[achievement.tier] : null}
                    accessibilityLabel={medalLabel(achievement)}
                  />
                ))}
              </View>
            </Section>

            {profile.stats.topics.length > 0 ? (
              <Section title={t.friendProfile.topics}>
                <View style={styles.chips}>
                  {profile.stats.topics.map((topic) => (
                    <TopicBadge
                      key={topic.id}
                      topic={topic.id}
                      label={`${t.topicsShort[topic.id]} · ${t.friendProfile.topicWords(topic.words)}`}
                    />
                  ))}
                </View>
              </Section>
            ) : null}

          </View>
        </Appear>
      ) : null}

      {profile && profile.shared ? (
        <Button
          label={t.friendProfile.browseWords}
          tone="secondary"
          onPress={() =>
            router.push({ pathname: '/friend-words/[id]', params: { id: profile.id, nickname: profile.nickname } })
          }
        />
      ) : null}

      {profile ? <FriendMatches profile={profile} /> : null}
      {profile ? (
        <Button
          label={t.friendProfile.challenge}
          icon={<ChallengeSymbol name="duel" color="onPrimary" />}
          onPress={() => router.push({ pathname: '/challenge/new', params: { friendId: profile.id } })}
        />
      ) : null}
      {profile ? <Button label={t.friendProfile.remove} tone="danger" onPress={confirmRemove} /> : null}
      {profile ? (
        <View style={styles.safetyRow}>
          <View style={styles.safetyButton}>
            <Button
              label={t.safety.report}
              tone="secondary"
              size="sm"
              onPress={() => router.push({ pathname: '/report/[id]', params: { id: profile.id, nickname } })}
            />
          </View>
          <View style={styles.safetyButton}>
            <Button
              label={t.safety.block}
              tone="secondary"
              size="sm"
              onPress={() => block(profile.id, nickname, () => router.back())}
            />
          </View>
        </View>
      ) : null}
      <Button label={t.medalSheet.close} tone="secondary" onPress={() => router.back()} />
    </ScrollView>
  );
}

/** The challenges between the user and this friend: totals and the last 5 matches. */
function FriendMatches({ profile }: { profile: FriendProfile }) {
  const t = useT();
  const language = useUiLanguage();
  const { colors } = useTheme();
  const { record, history } = profile;
  const date = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short' });
  const totals = [
    { label: t.friendProfile.played, value: record.played, color: 'text' as const },
    { label: t.friendProfile.won, value: record.won, color: 'primaryStrong' as const },
    { label: t.friendProfile.lost, value: record.lost, color: 'danger' as const },
  ];

  return (
    <Section title={t.friendProfile.matchesTitle}>
      <View style={styles.totals}>
        {totals.map((total) => (
          <Card key={total.label} style={styles.total} accessible accessibilityLabel={`${total.value} ${total.label}`}>
            <AppText variant="title" color={total.color}>
              {total.value}
            </AppText>
            <AppText variant="small" color="textMuted">
              {total.label}
            </AppText>
          </Card>
        ))}
      </View>
      {history.length === 0 ? (
        <AppText color="textMuted">{t.friendProfile.noMatches}</AppText>
      ) : (
        <Card style={styles.list}>
          {history.map((match, index) => {
            const result =
              match.winner === 'me' ? t.friendProfile.matchWon : match.winner === 'them' ? t.friendProfile.matchLost : t.friendProfile.matchDraw;
            return (
              <View
                key={match.id}
                accessible
                style={[styles.row, index > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
                <ChallengeSymbol
                  name={match.winner === 'me' ? 'trophy' : match.winner === 'them' ? 'wrong' : 'duel'}
                  size={20}
                  color={match.winner === 'me' ? 'primary' : match.winner === 'them' ? 'danger' : 'textMuted'}
                />
                <View style={styles.flex}>
                  <AppText variant="bodyBold">
                    {result} {match.myRounds}–{match.theirRounds}
                  </AppText>
                  {match.expired ? (
                    <AppText variant="small" color="textMuted">
                      {t.friendProfile.matchExpired}
                    </AppText>
                  ) : null}
                </View>
                {match.finishedAt ? (
                  <AppText variant="small" color="textMuted">
                    {date.format(new Date(match.finishedAt))}
                  </AppText>
                ) : null}
              </View>
            );
          })}
        </Card>
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  safetyRow: { flexDirection: 'row', gap: spacing.sm },
  safetyButton: { flex: 1 },
  totals: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  total: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: spacing.md,
  },
  centered: {
    textAlign: 'center',
  },
  container: {
    padding: spacing.lg,
    paddingTop: spacing.xl,
    gap: spacing.lg,
  },
  heading: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  loading: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  message: {
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  sections: {
    gap: spacing.lg,
  },
  list: {
    paddingVertical: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm + 2,
  },
  flag: {
    fontSize: 22,
  },
  flex: {
    flex: 1,
  },
  medals: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
});
