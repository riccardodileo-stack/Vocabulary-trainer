// Sheet opened by tapping a friend in the friends sheet: their picture, nickname, last training
// day and, if both share theirs (Settings > Privacy: who hides them doesn't see the others'), streak, languages, medals, favourite topics
// and last learned words. Everything comes from friend_profile() (services/profileStats.ts);
// what the friend sends is a summary worked out on their phone (hooks/useProfileStatsSync.ts).
// Then the challenges between the two (played, won, lost and the last 5 matches, always shown:
// they are the user's too), "Browse the dictionary" (app/friend-words/[id].tsx, only if they share),
// "Challenge" and "Remove".

import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { Appear } from '@/components/Appear';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ChallengeSymbol } from '@/components/ChallengeParts';
import { FriendMatches } from '@/components/friends/FriendMatches';
import { FriendStats } from '@/components/friends/FriendStats';
import { FriendStreakTiles } from '@/components/ProfileVisuals';
import { AVATAR_PRESETS, isAvatarId } from '@/content/avatars';
import { accountProblem } from '@/domain/account';
import { dayKey } from '@/domain/dates';
import { daysSinceTraining, friendStreakToday, type FriendProfile } from '@/domain/friendProfile';
import { refreshFriendCounts } from '@/hooks/useAccountSession';
import { useBlockUser } from '@/hooks/useBlockUser';
import { syncProfileStats } from '@/hooks/useProfileStatsSync';
import { useT } from '@/i18n';
import { sheetPage, useSheetScroll } from '@/navigation/sheetScroll';
import { photoUrl, removeFriend } from '@/services/account';
import { showDialog } from '@/services/dialog';
import { fetchFriendProfile } from '@/services/profileStats';
import { useSettingsStore } from '@/store/settingsStore';
import { iconSize, spacing, useTheme } from '@/theme';

type Params = { id: string; nickname?: string; avatar?: string; photo?: string };

type Loaded = { profile: FriendProfile } | { error: string } | null;

export default function FriendProfileSheet() {
  const sheetScroll = useSheetScroll();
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

  /** Turns the user's own stats on (for every friend), then asks for this profile again. */
  const showMine = async () => {
    const settings = useSettingsStore.getState();
    settings.setShareStats(true);
    settings.setPrivacyNoteSeen();
    setLoaded(null);
    await syncProfileStats();
    setRound((current) => current + 1);
  };

  const confirmRemove = useCallback(() => {
    showDialog(t.friends.removeConfirm(nickname), undefined, [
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
            showDialog(t.account.problems[accountProblem(error)]);
          }
        },
      },
    ]);
  }, [nickname, params.id, t]);

  return (
    <ScrollView
      {...sheetScroll}
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.container, sheetPage]}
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

      {profile && !profile.friendShares ? (
        <Card style={styles.message}>
          <Icon name="lock" size={iconSize.md} color="textMuted" />
          <AppText color="textMuted">{t.friendProfile.private(profile.nickname)}</AppText>
        </Card>
      ) : null}

      {profile && profile.friendShares && !profile.viewerShares ? (
        <Card style={styles.message}>
          <Icon name="lock" size={iconSize.md} color="textMuted" />
          <AppText>{t.friendProfile.showYours(profile.nickname)}</AppText>
          <AppText variant="small" color="textMuted">
            {t.friendProfile.showYoursNote}
          </AppText>
          <Button label={t.friendProfile.showYoursYes} size="sm" onPress={showMine} />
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
          <FriendStats stats={profile.stats} />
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
      <Button label={t.medalSheet.close} tone="secondary" onPress={() => router.back()} />
      {profile ? <Button label={t.friendProfile.remove} tone="danger" onPress={confirmRemove} /> : null}
      {profile ? (
        <View style={styles.safetyRow}>
          <View style={styles.safetyButton}>
            <Button
              label={t.safety.report}
              tone="danger"
              onPress={() => router.push({ pathname: '/report/[id]', params: { id: profile.id, nickname } })}
            />
          </View>
          <View style={styles.safetyButton}>
            <Button
              label={t.safety.block}
              tone="danger"
              onPress={() => block(profile.id, nickname, () => router.back())}
            />
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  safetyRow: { flexDirection: 'row', gap: spacing.sm },
  safetyButton: { flex: 1 },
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
});
