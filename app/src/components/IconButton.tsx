import { Platform, Pressable, StyleSheet } from 'react-native';

import { iconSize, radius, touchTarget, useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';

type IconButtonProps = {
  icon: IconName;
  onPress: () => void;
  /** What screen readers say, e.g. "Settings". Required: the icon alone says nothing. */
  accessibilityLabel: string;
  /** 'plain' has no background, 'soft' sits on a tinted circle, 'header' looks like the other buttons of the header. */
  tone?: 'plain' | 'soft' | 'header';
};

/** Round, icon-only button with a full 44pt touch area. */
export function IconButton({ icon, onPress, accessibilityLabel, tone = 'plain' }: IconButtonProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={4}
      style={({ pressed }) => [
        styles.button,
        tone === 'soft' && { backgroundColor: colors.primarySoft },
        tone === 'header' && Platform.OS === 'android' && [styles.header, { backgroundColor: colors.card, borderColor: colors.border }],
        pressed && styles.pressed,
      ]}>
      <Icon name={icon} size={iconSize.lg - 2} color="primary" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    width: 40,
    height: 40,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pressed: {
    opacity: 0.6,
  },
});
