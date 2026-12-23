import { Platform, Pressable, StyleSheet } from 'react-native';

import { iconSize, radius, spacing, touchTarget, useTheme } from '@/theme';

import { AppText } from './AppText';

type HeaderButtonProps = {
  /** A word ("Done") or a single symbol ("+"), shown bigger. */
  label: string;
  onPress: () => void;
  /** Required for symbols: it is what screen readers say. */
  accessibilityLabel?: string;
};

/** Text button for the sides of a navigation header ("+", "Done", "End", ...). */
export function HeaderButton({ label, onPress, accessibilityLabel }: HeaderButtonProps) {
  const isSymbol = label.length === 1;
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.button,
        // iOS puts it in a glass capsule by itself
        Platform.OS === 'android' && [styles.capsule, isSymbol && styles.round, { backgroundColor: colors.card, borderColor: colors.border }],
        pressed && styles.pressed,
      ]}>
      <AppText fixed variant="bodyBold" color="primary" style={isSymbol && styles.symbol}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: touchTarget,
    minHeight: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  capsule: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  round: {
    width: 40,
    minWidth: 40,
    paddingHorizontal: 0,
  },
  symbol: {
    fontSize: iconSize.lg + 2,
    lineHeight: iconSize.lg + 6,
  },
  pressed: {
    opacity: 0.6,
  },
});
