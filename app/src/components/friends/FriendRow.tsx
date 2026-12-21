// A person in the friends sheet (app/friends.tsx): avatar, @nickname, actions on the right;
// with onPress the whole row opens their profile.

import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { AVATAR_PRESETS, isAvatarId } from '@/content/avatars';
import type { FriendEntry } from '@/domain/account';
import { useT } from '@/i18n';
import { photoUrl } from '@/services/account';
import { spacing, useTheme } from '@/theme';

export type Person = Pick<FriendEntry, 'nickname' | 'avatar' | 'photo_path'>;

export function FriendRow({ entry, children, onPress }: { entry: Person; children?: ReactNode; onPress?: () => void }) {
  const { colors } = useTheme();
  const t = useT();
  const avatarId = entry.avatar && isAvatarId(entry.avatar) ? entry.avatar : AVATAR_PRESETS[0].id;
  const content = (
    <>
      <Avatar avatar={entry.photo_path ? { kind: 'photo', uri: photoUrl(entry.photo_path) } : { kind: 'preset', id: avatarId }} size={44} />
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

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  pressed: { opacity: 0.6 },
  rowActions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
});
