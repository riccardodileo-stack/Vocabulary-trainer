// The user's friend code in the friends sheet (app/friends.tsx): folded under "YOUR CODE", opens
// to show it big (selectable) with "Share".

import { SymbolView } from '@/components/SymbolView';
import { useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Appear } from '@/components/Appear';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { useT } from '@/i18n';
import { fontSize, fontWeight, iconSize, radius, spacing, touchTarget, useTheme } from '@/theme';

export function FriendCodeCard({ friendCode, nickname }: { friendCode: string; nickname: string | null }) {
  const t = useT();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);

  const shareCode = () => {
    Share.share({ message: t.friends.shareMessage(friendCode) }).catch((error) => console.warn('Share error:', error));
  };

  return (
    <View style={styles.section}>
      <Pressable
        onPress={() => setOpen((current) => !current)}
        accessibilityRole="button"
        accessibilityLabel={t.friends.yourCode}
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}>
        <AppText variant="caption" color="textMuted" style={styles.flex}>
          {t.friends.yourCode.toUpperCase()}
        </AppText>
        <SymbolView
          name={{ ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }}
          size={iconSize.sm}
          tintColor={colors.textMuted}
          accessible={false}
          pointerEvents="none"
          style={open ? styles.arrowOpen : undefined}
        />
      </Pressable>

      {open ? (
        <Appear from="down" exit={false} style={styles.section}>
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
            <Button icon="share" label={t.friends.shareShort} size="sm" onPress={shareCode} />
          </Card>
          <AppText variant="small" color="textMuted" style={styles.hint}>
            {t.friends.yourCodeHint}
          </AppText>
        </Appear>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.6 },
  section: { gap: spacing.sm },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: touchTarget,
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  arrowOpen: { transform: [{ rotate: '180deg' }] },
  hint: { marginLeft: spacing.xs },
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
