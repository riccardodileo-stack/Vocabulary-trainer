import { useEffect } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { motion, radius } from '@/theme';

/** The filled part of the bar of today's goal (Home): it grows when coming back from a quiz. */
export function GoalBar({ progress, color }: { progress: number; color: string }) {
  const value = useSharedValue(progress);
  useEffect(() => {
    value.set(withTiming(progress, { duration: motion.normal * 2 }));
  }, [value, progress]);
  const style = useAnimatedStyle(() => ({ width: `${value.value * 100}%` }));
  return <Animated.View style={[{ height: '100%', borderRadius: radius.pill, backgroundColor: color }, style]} />;
}
