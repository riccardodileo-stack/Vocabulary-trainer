// The meter of a word right after an answer: it starts as it was and moves to how it is now
// (a segment fills, half a segment, or it empties), so what the answer did is seen, not read.

import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';

import { MASTERED_BOX } from '@/domain/review';
import { barHeight, radius, spacing, useTheme } from '@/theme';

export type Mastery = { box: number; half: boolean };

type MasteryChangeProps = {
  from: Mastery;
  to: Mastery;
  /** E.g. "Learned 3 of 5". */
  accessibilityLabel: string;
};

const START_DELAY_MS = 250;
const MOVE_MS = 520;

const level = ({ box, half }: Mastery) => box + (half && box < MASTERED_BOX ? 0.5 : 0);

function Segment({ index, value, color, track }: { index: number; value: SharedValue<number>; color: string; track: string }) {
  const fill = useAnimatedStyle(() => ({ width: `${Math.min(1, Math.max(0, value.value - index)) * 100}%` }));
  return (
    <View style={[styles.segment, { backgroundColor: track }]}>
      <Animated.View style={[styles.fill, { backgroundColor: color }, fill]} />
    </View>
  );
}

export function MasteryChange({ from, to, accessibilityLabel }: MasteryChangeProps) {
  const { colors } = useTheme();
  const start = level(from);
  const end = level(to);
  const value = useSharedValue(start);

  useEffect(() => {
    value.set(withDelay(START_DELAY_MS, withTiming(end, { duration: MOVE_MS, easing: Easing.out(Easing.cubic) })));
  }, [value, end]);

  return (
    <View accessible accessibilityLabel={accessibilityLabel} style={styles.row}>
      {Array.from({ length: MASTERED_BOX }, (_, index) => (
        <Segment key={index} index={index} value={value} color={end < start ? colors.danger : colors.accent} track={colors.track} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.xs / 2 },
  segment: { width: spacing.lg + 2, height: barHeight, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
});
