// Sheet opened from the friends in Profile. At the top: add a friend by nickname (search as
// you type) or with their friend code (they get a request to accept), and the user's own code,
// ready to share. Below: requests received, friends (tap one to open their profile, where they
// can also be removed: app/friend/[id].tsx), requests sent.
// Everything comes from the server (services/account.ts); the counters in Profile follow.

import { router, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, View, ActivityIndicator } from 'react-native';

import { AppText } from '@/components/AppText';
import { Appear } from '@/components/Appear';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Section } from '@/components/Section';
import { TextField } from '@/components/TextField';
import { AVATAR_PRESETS, isAvatarId } from '@/content/avatars';
import {
  accountProblem,
  groupFriends,
  nicknameQuery,
  type FriendEntry,
  type FriendLists,
  type FriendRequestResult,
  type ProfileSearchResult,
} from '@/domain/account';
import { isValidFriendCode, normalizeFriendCode } from '@/domain/profile';
import { refreshFriendCounts } from '@/hooks/useAccountSession';
import { useBlockUser } from '@/hooks/useBlockUser';
import { useT } from '@/i18n';
import {
  fetchFriends,
  photoUrl,
  removeFriend,
  respondFriendRequest,
  searchProfiles,
  sendFriendRequest,
  sendFriendRequestByNick,
} from '@/services/account';
import { useProfileStore } from '@/store/profileStore';
import { useSettingsStore } from '@/store/settingsStore';
import { fontSize, fontWeight, iconSize, radius, spacing, touchTarget, useTheme } from '@/theme';
import { ProfileSheetHero } from '@/components/ProfileVisuals';


const NO_LISTS: FriendLists = { friends: [], incoming: [], outgoing: [] };

/** Wait after the last key before searching nicknames. */
const SEARCH_DELAY_MS = 400;

/** The last answer of the nickname search: results, or what went wrong. */
type Found = { query: string; round: number } & ({ results: ProfileSearchResult[] } | { message: string });

type Person = Pick<FriendEntry, 'nickname' | 'avatar' | 'photo_path'>;

function FriendRow({ entry, children, onPress }: { entry: Person; children?: ReactNode; onPress?: () => void }) {
  const { colors } = useTheme();
  const t = useT();
  const avatarId = entry.avatar && isAvatarId(entry.avatar) ? entry.avatar : AVATAR_PRESETS[0].id;
  const content = (
    <>
      <Avatar
        avatar={entry.photo_path ? { kind: 'photo', uri: photoUrl(entry.photo_path) } : { kind: 'preset', id: avatarId }}
        size={44}
      />
      <AppText variant="bodyBold" style={styles.flex} numberOfLines={1}>
        @{entry.nickname}
      </AppText>
      {children ? <View style={styles.rowActions}>{children}</View> : null}
      {onPress ? (
        <AppText variant="bodyBold" color="textMuted" accessible={false}>
          ›
        </AppText>
      ) : null}
    </>
  );
  return onPress ? (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`@${entry.nickname}`}
      accessibilityHint={t.friendProfile.openHint}
      style={({ pressed }) => [styles.row, { borderTopColor: colors.border }, pressed && styles.pressed]}>
      {content}
    </Pressable>
  ) : (
    <View style={[styles.row, { borderTopColor: colors.border }]}>{content}</View>
  );
}

export default function FriendsSheet() {
  const t = useT();
  const { colors } = useTheme();
  const friendCode = useProfileStore((state) => state.friendCode);
  const nickname = useProfileStore((state) => state.nickname);
  const friendsCount = useProfileStore((state) => state.friendsCount);
  const [friendCodeOpen, setFriendCodeOpen] = useState(false);
  const [lists, setLists] = useState<FriendLists>(NO_LISTS);
  const shareStats = useSettingsStore((state) => state.shareStats);
  const setShareStats = useSettingsStore((state) => state.setShareStats);
  const privacyNoteSeen = useSettingsStore((state) => state.privacyNoteSeen);
  const setPrivacyNoteSeen = useSettingsStore((state) => state.setPrivacyNoteSeen);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  // What's typed in the add field: a nickname (or its beginning) or a friend code
  const [text, setText] = useState('');
  const [found, setFound] = useState<Found | null>(null);
  const [searchRound, setSearchRound] = useState(0);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ text: string; good: boolean } | null>(null);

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

  const code = normalizeFriendCode(text);
  const isCode = isValidFriendCode(code);
  const query = nicknameQuery(text);

  // Nickname search, a moment after the last key (and again after a request: relations change)
  useEffect(() => {
    if (!query) {
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      searchProfiles(query)
        .then((results) => !cancelled && setFound({ query, round: searchRound, results }))
        .catch((error) => {
          if (!cancelled) {
            setFound({ query, round: searchRound, message: t.account.problems[accountProblem(error)] });
          }
        });
    }, SEARCH_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, searchRound, t]);
  // The answer shown is the one for what's typed now; until it arrives, "searching".
  // After a request the old results stay on screen while they are refreshed.
  const current = query && found?.query === query ? found : null;
  const searching = Boolean(query) && (!current || current.round !== searchRound);
  const results = current && 'results' in current ? current.results : null;

  // Sends a request (by code or by nickname) and tells how it went
  const send = async (request: () => Promise<FriendRequestResult>, clearField: boolean) => {
    setSending(true);
    setResult(null);
    try {
      const answer = await request();
      const good = answer === 'sent' || answer === 'accepted';
      setResult({ text: t.friends.results[answer], good });
      if (good && clearField) {
        setText('');
      }
      load();
      refreshFriendCounts();
      setSearchRound((round) => round + 1);
    } catch (error) {
      setResult({ text: t.account.problems[accountProblem(error)], good: false });
    } finally {
      setSending(false);
    }
  };

  const sendCode = () => send(() => sendFriendRequest(code), true);

  // What each search result offers, by how the person is related to the user
  const searchAction = (person: ProfileSearchResult) => {
    switch (person.relation) {
      case 'none':
        return (
          <Button
            label={t.friends.add}
            size="sm"
            disabled={sending}
            onPress={() => send(() => sendFriendRequestByNick(person.nickname), false)}
          />
        );
      case 'incoming':
        return (
          <Button
            label={t.friends.accept}
            size="sm"
            disabled={sending}
            onPress={() => send(() => sendFriendRequestByNick(person.nickname), false)}
          />
        );
      case 'outgoing':
        return <AppText variant="small" color="textMuted">{t.friends.relation.outgoing}</AppText>;
      case 'friend':
        return <AppText variant="small" color="primary">{t.friends.relation.friend}</AppText>;
    }
  };

  // Runs an action on a friend or request, then reloads the lists
  const act = (action: () => Promise<void>) => async () => {
    try {
      await action();
    } catch (error) {
      Alert.alert(t.account.problems[accountProblem(error)]);
    }
    load();
    refreshFriendCounts();
  };

  const openProfile = (entry: FriendEntry) =>
    router.push({
      pathname: '/friend/[id]',
      params: { id: entry.id, nickname: entry.nickname, avatar: entry.avatar ?? '', photo: entry.photo_path ?? '' },
    });

  const shareCode = () => {
    Share.share({ message: t.friends.shareMessage(friendCode) }).catch((error) => console.warn('Share error:', error));
  };

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled">
      <ProfileSheetHero kind="friends" title={t.friends.title}>
        <AppText variant="small" color="primaryStrong" style={[styles.heroCount, { backgroundColor: colors.primarySoft }]}>
          {t.profile.friendsSome(friendsCount)}
        </AppText>
      </ProfileSheetHero>

      <Card>
      <Section title={t.friends.addTitle}>
        <TextField
          value={text}
          onChangeText={(next) => {
            setText(next);
            setResult(null);
          }}
          placeholder={t.friends.searchPlaceholder}
          accessibilityLabel={t.friends.searchPlaceholder}
          style={{ backgroundColor: colors.cardMuted }}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={21}
          returnKeyType={isCode ? 'send' : 'search'}
          onSubmitEditing={() => isCode && sendCode()}
        />
        {!text.trim() ? (
          <AppText variant="small" color="textMuted">
            {t.friends.addHint}
          </AppText>
        ) : null}
        {isCode ? <Button label={t.friends.sendToCode(code)} onPress={sendCode} disabled={sending} /> : null}
        {text.trim() && !isCode && !query ? (
          <AppText variant="small" color="textMuted">
            {t.friends.searchHint}
          </AppText>
        ) : null}
        {searching && !results ? (
          <AppText variant="small" color="textMuted">
            {t.friends.searching}
          </AppText>
        ) : null}
        {current && 'message' in current && !searching ? <AppText color="danger">{current.message}</AppText> : null}
        {results && results.length === 0 && !searching && !isCode ? (
          <AppText variant="small" color="textMuted">
            {t.friends.noResults(query ?? '')}
          </AppText>
        ) : null}
        {results && results.length > 0 ? (
          <Appear>
            <Card style={styles.list}>
              {results.map((person) => (
                <FriendRow key={person.nickname} entry={person}>
                  {searchAction(person)}
                </FriendRow>
              ))}
            </Card>
          </Appear>
        ) : null}
        {result ? (
          <Appear>
            <AppText color={result.good ? 'primary' : 'danger'} accessibilityLiveRegion="polite">
              {result.text}
            </AppText>
          </Appear>
        ) : null}
      </Section>
      </Card>

      <View style={styles.friendCodeSection}>
        <Pressable
          onPress={() => setFriendCodeOpen((open) => !open)}
          accessibilityRole="button"
          accessibilityLabel={t.friends.yourCode}
          accessibilityState={{ expanded: friendCodeOpen }}
          style={({ pressed }) => [styles.friendCodeToggle, pressed && styles.pressed]}>
          <AppText variant="caption" color="textMuted" style={styles.flex}>
            {t.friends.yourCode.toUpperCase()}
          </AppText>
          <SymbolView
            name={{ ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }}
            size={iconSize.sm}
            tintColor={colors.textMuted}
            accessible={false}
            pointerEvents="none"
            style={friendCodeOpen ? styles.friendCodeArrowOpen : undefined}
          />
        </Pressable>

        {friendCodeOpen ? (
          <Appear from="down" exit={false} style={styles.friendCodeSection}>
            <Card style={styles.codeCard}>
              <View
                style={[styles.codeBox, { backgroundColor: colors.primarySoft, borderColor: colors.accent }]}
                accessible
                accessibilityLabel={t.friends.codeAccessibility(friendCode)}>
                <AppText style={styles.code} color="primaryStrong" selectable numberOfLines={1} adjustsFontSizeToFit>
                  {friendCode}
                </AppText>
                {nickname ? (
                  <AppText variant="small" color="textMuted" numberOfLines={1}>
                    @{nickname}
                  </AppText>
                ) : null}
              </View>
              <Button label={`📤 ${t.friends.shareShort}`} size="sm" onPress={shareCode} />
            </Card>
            <AppText variant="small" color="textMuted" style={styles.friendCodeHint}>
              {t.friends.yourCodeHint}
            </AppText>
          </Appear>
        ) : null}
      </View>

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
                      Alert.alert(t.safety.requestOptions(entry.nickname), undefined, [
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
            <AppText color="textMuted" style={styles.empty}>
              {t.friends.none}
            </AppText>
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
  flex: {
    flex: 1,
  },
  list: {
    paddingVertical: 0,
  },
  empty: {
    paddingVertical: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  pressed: {
    opacity: 0.6,
  },
  rowActions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },

  friendCodeSection: {
    gap: spacing.sm,
  },
  friendCodeToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: touchTarget,
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  friendCodeArrowOpen: {
    transform: [{ rotate: '180deg' }],
  },
  friendCodeHint: {
    marginLeft: spacing.xs,
  },

  codeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  codeBox: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 2,
    borderStyle: 'dashed',
  },
  code: {
    fontSize: fontSize.title,
    lineHeight: fontSize.title + 6,
    fontWeight: fontWeight.heavy,
    letterSpacing: 3,
    fontVariant: ['tabular-nums'],
  },
});
