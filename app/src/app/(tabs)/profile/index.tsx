// Profile tab: the name as page title; picture, nick, stats, medals, friends and account.
// The gear at the top right opens the settings (signing out and deleting the account are there).

import { Stack, router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, View} from 'react-native';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { ListGroup } from '@/components/ListGroup';
import { MedalBadge } from '@/components/MedalBadge';
import { Pill } from '@/components/Pill';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { ProfileAccountRow, ProfileCounterTile, ProfileFriendsCard, StreakTile } from '@/components/ProfileVisuals';
import { TourTarget } from '@/components/tour/TourTarget';
import { MEDAL_TIERS, tiersEarned, type Achievement } from '@/domain/achievements';
import { LANGUAGES } from '@/domain/languages';
import { refreshFriendCounts } from '@/hooks/useAccountSession';
import { useAchievements } from '@/hooks/useAchievements';
import { useT, useUiLanguage } from '@/i18n';
import { useProfileStore } from '@/store/profileStore';
import { useActivePair } from '@/store/settingsStore';
import { iconSize, radius, spacing, useTheme } from '@/theme';


function openSettings() {
  router.push('/settings');
}

function openEdit() {
  router.push('/profile/edit');
}

/** Straight to the field of the name. */
function openEditName() {
  router.push({ pathname: '/profile/edit', params: { focus: 'name' } });
}

/** Friends open as a sheet from the bottom (app/friends.tsx), like the streak and the medals. */
function openFriends() {
  router.push('/friends');
}

export default function ProfileScreen() {
  const t = useT();
  const uiLanguage = useUiLanguage();
  const { colors } = useTheme();
  const profile = useProfileStore();
  const pair = useActivePair();
  const numberFormat = new Intl.NumberFormat(uiLanguage);

  // Requests may have arrived since last time
  useFocusEffect(
    useCallback(() => {
      refreshFriendCounts();
    }, [])
  );

  // The user's name is the page title; "Profile" until a name is chosen
  const title = profile.name || t.profile.title;
  const achievements = useAchievements();
  // Every level counts one (a gold medal = bronze + silver + gold): "9/24"
  const levelsWon = tiersEarned(achievements);
  const levelsTotal = achievements.length * MEDAL_TIERS.length;

  const memberSince = new Intl.DateTimeFormat(uiLanguage, { month: 'long', year: 'numeric' }).format(
    new Date(profile.createdAt)
  );

  const medalLabel = (achievement: Achievement) => {
    const title = t.achievements[achievement.id].title;
    const reached = achievement.tier ? t.medalTiers[achievement.tier] : t.profile.medalLocked;
    const next = achievement.next
      ? t.profile.medalNext(t.medalTiers[achievement.next.tier], achievement.value, achievement.next.target)
      : t.profile.medalMax;
    return `${title}, ${reached}. ${next}`;
  };

  return (
    <>
      <Stack.Screen
        options={{
          title,
          headerRight: () => (
            <TourTarget id="profile.settings">
              <IconButton tone="header" icon="settings" onPress={openSettings} accessibilityLabel={t.settings.title} />
            </TourTarget>
          ),
        }}
      />

      <Screen tab="/profile">
        <TourTarget id="profile.hero" style={styles.tourGroup}>
        <Card style={styles.hero}>
          <Pressable onPress={openEdit} accessibilityRole="button" accessibilityLabel={t.profile.edit}>
            <Avatar avatar={profile.avatar} size={96} ring />
            <View style={[styles.editBadge, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Icon name="edit" size={iconSize.sm - 4} color="primary" />
            </View>
          </Pressable>

          <View style={styles.info}>
            {profile.name ? null : (
              <Pressable
                onPress={openEditName}
                accessibilityRole="button"
                hitSlop={spacing.sm}
                style={({ pressed }) => [styles.noName, pressed && { opacity: 0.7 }]}>
                <AppText variant="bodyBold" color="primaryStrong" style={styles.noNameText}>
                  {t.profile.noName}
                </AppText>
                <Icon name="edit" size={iconSize.sm - 2} color="primaryStrong" />
              </Pressable>
            )}
            <AppText variant="bodyBold" color={profile.nickname ? 'primary' : 'textMuted'} numberOfLines={1}>
              {profile.nickname ? `@${profile.nickname}` : t.profile.noNickname}
            </AppText>
            <View style={styles.pills}>
              <Pill label={`${LANGUAGES[pair.source].flag} ${t.languages[pair.source]}`} tone="primary" />
              <Pill label={t.profile.memberSince(memberSince)} />
            </View>
            <Button label={t.profile.edit} tone="secondary" size="sm" onPress={openEdit} />
          </View>
        </Card>

        <View style={styles.stats}>
          <ProfileCounterTile
            kind="friends"
            value={numberFormat.format(profile.friendsCount)}
            label={t.profile.friendsStat(profile.friendsCount)}
            accessibilityHint={t.profile.friendsHint}
          />
          <StreakTile />
          <ProfileCounterTile
            kind="medals"
            value={`${numberFormat.format(levelsWon)}/${numberFormat.format(levelsTotal)}`}
            label={t.profile.medalsStat}
            accessibilityHint={t.medalsSheet.hint}
          />
        </View>
        </TourTarget>

        <TourTarget id="profile.medals">
        <Section title={t.profile.medalsTitle}>
          <View style={styles.medals}>
            {achievements.map((achievement) => (
              <MedalBadge
                key={achievement.id}
                achievement={achievement}
                title={t.achievements[achievement.id].title}
                tierLabel={achievement.tier ? t.medalTiers[achievement.tier] : null}
                accessibilityLabel={medalLabel(achievement)}
                onPress={() => router.push({ pathname: '/medal/[id]', params: { id: achievement.id } })}
              />
            ))}
          </View>
        </Section>

        </TourTarget>

        <TourTarget id="profile.friends">
        <Section title={t.profile.friendsTitle}>
          <ProfileFriendsCard
            count={profile.friendsCount}
            requests={profile.incomingRequests}
            onPress={openFriends}
          />
        </Section>
        </TourTarget>

        <Section title={t.profile.accountTitle} hint={t.profile.accountHint}>
          <ListGroup>
            <ProfileAccountRow
              kind={profile.isGuest ? 'guest' : 'email'}
              label={t.profile.accountType}
              value={profile.isGuest ? t.profile.guest : profile.email}
            />
            <ProfileAccountRow
              kind="name"
              label={t.profile.name}
              value={profile.name || t.profile.notSet}
              // Only while it is missing: then it is changed from "Edit profile"
              onPress={profile.name ? undefined : openEditName}
            />
            <ProfileAccountRow
              kind="nickname"
              label={t.profile.nickname}
              value={profile.nickname ? `@${profile.nickname}` : t.profile.notSet}
              onPress={openEdit}
            />
          </ListGroup>
          {profile.isGuest ? (
            <Card style={styles.register}>
              <AppText variant="small" color="textMuted">
                {t.profile.registerHint}
              </AppText>
              <Button icon="mail" label={t.profile.register} onPress={() => router.push('/profile/register')} />
            </Card>
          ) : null}
        </Section>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  tourGroup: { gap: spacing.lg },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  editBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    gap: spacing.sm,
  },
  noName: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: spacing.xs, maxWidth: '100%' },
  noNameText: { flexShrink: 1 },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  stats: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  medals: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  register: {
    gap: spacing.sm,
  }
});
