import { Pressable, StyleSheet, useWindowDimensions } from 'react-native';

import { fontWeight, iconSize, radius, spacing, touchTarget, useTheme } from '@/theme';

import { AppText } from './AppText';
import { SymbolView } from './SymbolView';

const ARROW = { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' } as const;

/** Narrower than this, only the order is written: with the title it would be cut. */
const TITLE_MIN_WIDTH = 375;

type SortButtonProps = {
  /** "Sort", before the order in use. */
  title: string;
  value: string;
  onPress: () => void;
};

/** Says which order a list has and opens the choice. Shares a row with a `wide` FilterButton. */
export function SortButton({ title, value, onPress }: SortButtonProps) {
  const { colors } = useTheme();
  const titled = useWindowDimensions().width >= TITLE_MIN_WIDTH;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${value}`}
      hitSlop={spacing.xs}
      style={({ pressed }) => [styles.button, titled && styles.titled, { backgroundColor: colors.cardMuted, borderColor: colors.border }, pressed && styles.pressed]}>
      <AppText variant="small" color="textMuted" numberOfLines={1} style={styles.text}>
        {titled ? `${title}: ` : ''}
        <AppText variant="small" style={styles.value}>
          {value}
        </AppText>
      </AppText>
      <SymbolView name={ARROW} size={iconSize.sm} tintColor={colors.textMuted} accessible={false} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flex: 1.1,
    gap: spacing.xs,
    minHeight: touchTarget - spacing.xs,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    borderRadius: radius.sm + 1,
    borderWidth: StyleSheet.hairlineWidth,
  },
  titled: { flex: 1.45 },
  text: { flexShrink: 1 },
  value: { fontWeight: fontWeight.bold },
  pressed: { opacity: 0.7 },
});
