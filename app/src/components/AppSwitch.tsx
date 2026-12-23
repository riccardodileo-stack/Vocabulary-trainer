// The switch of the app. iOS has its own; on Android every maker draws it differently, so there it is
// ours, with the proportions of the iOS one.

import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, Switch, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { motion, radius, useTheme } from '@/theme';

type AppSwitchProps = {
  value: boolean;
  onValueChange: (value: boolean) => void;
  accessibilityLabel: string;
};

const WIDTH = 50;
const HEIGHT = 30;
const GAP = 2;
const THUMB = HEIGHT - GAP * 2;

export function AppSwitch(props: AppSwitchProps) {
  const { colors } = useTheme();
  if (Platform.OS === 'android') return <DrawnSwitch {...props} />;
  return <Switch {...props} trackColor={{ true: colors.primary, false: colors.track }} />;
}

function DrawnSwitch({ value, onValueChange, accessibilityLabel }: AppSwitchProps) {
  const { colors } = useTheme();
  const on = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    on.set(withTiming(value ? 1 : 0, { duration: motion.fast }));
  }, [value, on]);

  const filled = useAnimatedStyle(() => ({ opacity: on.get() }));
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: on.get() * (WIDTH - HEIGHT) }] }));

  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      hitSlop={10}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={accessibilityLabel}
      style={[styles.track, { backgroundColor: colors.track }]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.fill, { backgroundColor: colors.primary }, filled]} />
      <Animated.View style={moved}>
        <View style={styles.thumb} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { width: WIDTH, height: HEIGHT, borderRadius: radius.pill, padding: GAP, justifyContent: 'center' },
  fill: { borderRadius: radius.pill },
  thumb: { width: THUMB, height: THUMB, borderRadius: radius.pill, backgroundColor: '#ffffff' },
});
