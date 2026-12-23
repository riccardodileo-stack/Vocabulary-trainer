// Settings > Blocked users: who you blocked, with "Unblock".

import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { AVATAR_PRESETS, isAvatarId } from '@/content/avatars';
import { accountProblem } from '@/domain/account';
import { useT } from '@/i18n';
import { photoUrl } from '@/services/account';
import { showDialog } from '@/services/dialog';
import { fetchBlockedUsers, unblockUser, type BlockedUser } from '@/services/safety';
import { spacing, useTheme } from '@/theme';

export default function BlockedUsersScreen() {
  const t = useT();
  const { colors } = useTheme();
  const [users, setUsers] = useState<BlockedUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetchBlockedUsers()
      .then((list) => {
        setUsers(list);
        setError(null);
      })
      .catch((loadError) => setError(t.account.problems[accountProblem(loadError)]));
  }, [t]);

  useEffect(load, [load]);

  const unblock = (user: BlockedUser) => {
    showDialog(t.safety.unblockConfirm(user.nickname), undefined, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.safety.unblock,
        onPress: async () => {
          try {
            await unblockUser(user.id);
            setUsers((list) => list?.filter((entry) => entry.id !== user.id) ?? null);
          } catch (unblockError) {
            showDialog(t.account.problems[accountProblem(unblockError)]);
          }
        },
      },
    ]);
  };

  return (
    <Screen>
      {error ? <AppText color="danger">{error}</AppText> : null}
      {users === null && !error ? <ActivityIndicator color={colors.primary} /> : null}
      {users && users.length === 0 ? <AppText color="textMuted">{t.safety.blockedEmpty}</AppText> : null}
      {users && users.length > 0 ? (
        <Card style={styles.list}>
          {users.map((user, index) => (
            <View
              key={user.id}
              style={[styles.row, index > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
              <Avatar
                avatar={
                  user.photo_path
                    ? { kind: 'photo', uri: photoUrl(user.photo_path) }
                    : { kind: 'preset', id: user.avatar && isAvatarId(user.avatar) ? user.avatar : AVATAR_PRESETS[0].id }
                }
                size={40}
              />
              <AppText style={styles.name} numberOfLines={1}>
                @{user.nickname}
              </AppText>
              <Button label={t.safety.unblock} size="sm" tone="secondary" onPress={() => unblock(user)} />
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingVertical: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  name: { flex: 1 },
});
