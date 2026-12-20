import type { ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { fontWeight, radius, spacing, touchTarget, useTheme } from '@/theme';

import { AppText } from './AppText';

type ButtonProps = {
  label: string;
  onPress: () => void;
  /**
   * primary:   the main action of the screen (one per screen if possible)
   * secondary: other actions
   * danger:    destructive actions (delete)
   * warning:   something to tell us about (Report a problem)
   */
  tone?: 'primary' | 'secondary' | 'danger' | 'warning';
  /** 'md' fills the width; 'sm' is compact, sized to its label (for actions inside rows). */
  size?: 'md' | 'sm';
  disabled?: boolean;
  accessibilityLabel?: string;
  /** Small symbol before the label (e.g. a SymbolView). */
  icon?: ReactNode;
};

/** Rounded button. */
export function Button({ label, onPress, tone = 'primary', size = 'md', disabled = false, accessibilityLabel, icon }: ButtonProps) {
  const { colors } = useTheme();

  const toneStyle = {
    primary: { backgroundColor: colors.primary, color: 'onPrimary' as const },
    secondary: { backgroundColor: colors.primarySoft, color: 'primaryStrong' as const },
    danger: { backgroundColor: colors.dangerSoft, color: 'danger' as const },
    warning: { backgroundColor: colors.warningSoft, color: 'warning' as const },
  }[tone];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      hitSlop={size === 'sm' ? spacing.xs : undefined}
      style={({ pressed }) => [
        styles.button,
        size === 'sm' && styles.small,
        icon ? styles.withIcon : null,
        { backgroundColor: toneStyle.backgroundColor },
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}>
      {icon}
      <AppText variant={size === 'sm' ? 'small' : 'bodyBold'} color={toneStyle.color} style={size === 'sm' && styles.smallLabel}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  withIcon: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: touchTarget + 4,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
  },
  small: {
    alignSelf: 'flex-start',
    minHeight: touchTarget - spacing.sm,
    paddingVertical: spacing.sm - 2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  smallLabel: {
    fontWeight: fontWeight.bold,
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.4,
  },
});
