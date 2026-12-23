// Sheet opened from the friends in Profile. At the top: add a friend by nickname (search as
// you type) or with their friend code (they get a request to accept), and the user's own code,
// ready to share. Below: requests received, friends (tap one to open their profile, where they
// can also be removed: app/friend/[id].tsx), requests sent.
// Everything comes from the server (services/account.ts); the counters in Profile follow.

import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { GorichecoPose } from '@/components/goricheco/GorichecoPose';
import { AppText } from '@/components/AppText';
import { Appear } from '@/components/Appear';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { AddFriendCard } from '@/components/friends/AddFriendCard';
import { FriendCodeCard } from '@/components/friends/FriendCodeCard';
import { FriendRow } from '@/components/friends/FriendRow';
import { ProfileSheetHero } from '@/components/ProfileVisuals';
import { Section } from '@/components/Section';
import { accountProblem, groupFriends, type FriendEntry, type FriendLists } from '@/domain/account';
import { refreshFriendCounts } from '@/hooks/useAccountSession';
import { useBlockUser } from '@/hooks/useBlockUser';
import { useT } from '@/i18n';
import { sheetPage, useSheetScroll } from '@/navigation/sheetScroll';
import { fetchFriends, removeFriend, respondFriendRequest } from '@/services/account';
import { showDialog } from '@/services/dialog';
import { useProfileStore } from '@/store/profileStore';
import { useSettingsStore } from '@/store/settingsStore';
import { radius, spacing, useTheme } from '@/theme';

const NO_LISTS: FriendLists = { friends: [], incoming: [], outgoing: [] };

export default function FriendsSheet() {
  const sheetScroll = useSheetScroll();
  const t = useT();
  const { colors } = useTheme();
  const friendCode = useProfileStore((state) => state.friendCode);
  const nickname = useProfileStore((state) => state.nickname);
  const friendsCount = useProfileStore((state) => state.friendsCount);
  const [lists, setLists] = useState<FriendLists>(NO_LISTS);
  const shareStats = useSettingsStore((state) => state.shareStats);
  const setShareStats = useSettingsStore((state) => state.setShareStats);
  const privacyNoteSeen = useSettingsStore((state) => state.privacyNoteSeen);
  const setPrivacyNoteSeen = useSettingsStore((state) => state.setPrivacyNoteSeen);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const block = useBlockUser();

  const load = useCallback(async () => {
    try {
      const next = groupFriends(await fetchFriends());
      setLists(next);
      setLoadError(null);
      useProfileStore.getState().setFriendCounts(next.friends.length, next.incoming.length);
    } catch (error) {
      setLoadError(t.account.problems[accountProblem(error)] ?? t.friends.error);
    } finally {
      setLoading(false);
    }
  }, [t]);

  // Every time the page is shown: requests may have arrived meanwhile
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  // Runs an action on a friend or request, then reloads the lists
  const act = (action: () => Promise<void>) => async () => {
    try {
      await action();
    } catch (error) {
      showDialog(t.account.problems[accountProblem(error)]);
    }
    load();
    refreshFriendCounts();
  };

  const openProfile = (entry: FriendEntry) =>
    router.push({
      pathname: '/friend/[id]',
      params: { id: entry.id, nickname: entry.nickname, avatar: entry.avatar ?? '', photo: entry.photo_path ?? '' },
    });

  return (
    <ScrollView
      {...sheetScroll}
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.container, sheetPage]}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled">
      <ProfileSheetHero kind="friends" title={t.friends.title}>
        <AppText variant="small" color="primaryStrong" style={[styles.heroCount, { backgroundColor: colors.primarySoft }]}>
          {t.profile.friendsSome(friendsCount)}
        </AppText>
      </ProfileSheetHero>

      <AddFriendCard
        onChanged={() => {
          load();
          refreshFriendCounts();
        }}
      />

      <FriendCodeCard friendCode={friendCode} nickname={nickname} />

      {loadError ? <AppText color="danger">{loadError}</AppText> : null}

      {lists.incoming.length > 0 ? (
        <Appear from="down">
          <Section title={t.friends.incoming}>
            <Card style={styles.list}>
              {lists.incoming.map((entry) => (
                <FriendRow key={entry.id} entry={entry}>
                  <Button label={t.friends.accept} size="sm" onPress={act(() => respondFriendRequest(entry.id, true))} />
                  <Button
                    label={t.friends.decline}
                    tone="secondary"
                    size="sm"
                    onPress={() =>
                      // Declining also offers to block or report (strangers can find you by nick)
                      showDialog(t.safety.requestOptions(entry.nickname), undefined, [
                        { text: t.safety.decline, onPress: act(() => respondFriendRequest(entry.id, false)) },
                        { text: t.safety.declineBlock, style: 'destructive', onPress: () => block(entry.id, entry.nickname, load) },
                        {
                          text: t.safety.report,
                          onPress: () => router.push({ pathname: '/report/[id]', params: { id: entry.id, nickname: entry.nickname } }),
                        },
                        { text: t.common.cancel, style: 'cancel' },
                      ])
                    }
                  />
                </FriendRow>
              ))}
            </Card>
          </Section>
        </Appear>
      ) : null}

      {/* With the first friend, once: sharing is off by default, so ask whether to turn it on
          (if it was already turned on in Settings, just say what friends see) */}
      {lists.friends.length > 0 && !privacyNoteSeen ? (
        <Appear from="down">
          <Card tone="primary" style={styles.privacyNote}>
            <AppText>
              {shareStats
                ? lists.friends.length === 1
                  ? t.friends.privacyNoteOne(lists.friends[0].nickname)
                  : t.friends.privacyNoteMany
                : t.friends.shareAsk}
            </AppText>
            <View style={styles.privacyActions}>
              {shareStats ? (
                <Button label={t.friends.privacyNoteOk} size="sm" onPress={setPrivacyNoteSeen} />
              ) : (
                <>
                  <Button
                    label={t.friends.shareYes}
                    size="sm"
                    onPress={() => {
                      setShareStats(true);
                      setPrivacyNoteSeen();
                    }}
                  />
                  <Button label={t.friends.shareNo} size="sm" tone="secondary" onPress={setPrivacyNoteSeen} />
                </>
              )}
            </View>
          </Card>
        </Appear>
      ) : null}

      <Section title={t.friends.list}>
        <Card style={styles.list}>
          {loading ? <ActivityIndicator color={colors.primary} style={styles.empty} /> : null}
          {!loading && !loadError && lists.friends.length === 0 ? (
            <>
              <GorichecoPose scene="cerca" />
              <AppText color="textMuted" style={styles.empty}>
                {t.friends.none}
              </AppText>
            </>
          ) : null}
          {lists.friends.map((entry) => (
            <FriendRow key={entry.id} entry={entry} onPress={() => openProfile(entry)} />
          ))}
        </Card>
      </Section>

      {lists.outgoing.length > 0 ? (
        <Section title={t.friends.outgoing}>
          <Card style={styles.list}>
            {lists.outgoing.map((entry) => (
              <FriendRow key={entry.id} entry={entry}>
                <Button label={t.friends.cancelRequest} tone="secondary" size="sm" onPress={act(() => removeFriend(entry.id))} />
              </FriendRow>
            ))}
          </Card>
        </Section>
      ) : null}

      <Button label={t.medalSheet.close} tone="secondary" onPress={() => router.back()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  privacyNote: { gap: spacing.md },
  privacyActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  container: {
    padding: spacing.lg,
    paddingTop: spacing.xl,
    gap: spacing.lg,
  },
  heroCount: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  list: {
    paddingVertical: 0,
  },
  empty: {
    paddingVertical: spacing.md,
  },
});
