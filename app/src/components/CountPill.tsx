import { StyleSheet } from 'react-native';
import Animated, { FadeInDown, FadeOutUp, LayoutAnimationConfig, LinearTransition } from 'react-native-reanimated';

import { motion, radius, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';

type CountPillProps = {
  label: string;
  /** What is being counted: when it changes, the old count leaves upwards and the new one comes from below. */
  of: string;
  tone: 'primary' | 'warning';
};

/** A Pill whose count turns into another one (e.g. words → mistakes): text, colour and width move together. */
export function CountPill({ label, of, tone }: CountPillProps) {
  const { colors } = useTheme();
  return (
    <Animated.View
      layout={LinearTransition.duration(motion.normal)}
      style={[styles.pill, { backgroundColor: tone === 'warning' ? colors.warningSoft : colors.primarySoft }]}>
      {/* Nothing moves the first time: in a tab not open yet Android never ends the animation, and
          the count stayed invisible */}
      <LayoutAnimationConfig skipEntering>
        <Animated.View key={of} entering={FadeInDown.duration(motion.normal)} exiting={FadeOutUp.duration(motion.fast)}>
          <AppText variant="caption" color={tone === 'warning' ? 'warning' : 'primaryStrong'} numberOfLines={1}>
            {label}
          </AppText>
        </Animated.View>
      </LayoutAnimationConfig>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexShrink: 0,
    overflow: 'hidden',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    transitionProperty: 'backgroundColor',
    transitionDuration: motion.normal,
  },
});
