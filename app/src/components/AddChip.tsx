import { Pressable, StyleSheet } from 'react-native';

import { radius, spacing, touchTarget, useTheme } from '@/theme';

import { AppText } from './AppText';

type AddChipProps = {
  label: string;
  /** Already there: ✓ instead of +. */
  added: boolean;
  /** Missing: nothing to do with a tap. */
  onPress?: () => void;
  accessibilityLabel?: string;
};

/** A word found online that a tap adds: "+ colpo", then "✓ colpo". */
export function AddChip({ label, added, onPress, accessibilityLabel }: AddChipProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !onPress }}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: added ? colors.primarySoft : colors.card, borderColor: added ? colors.primary : colors.border },
        pressed && styles.pressed,
      ]}>
      <AppText variant="bodyBold" color={added ? 'primaryStrong' : 'text'}>
        {added ? `✓ ${label}` : onPress ? `+ ${label}` : label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: touchTarget - spacing.xs,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  pressed: { opacity: 0.7 },
});
