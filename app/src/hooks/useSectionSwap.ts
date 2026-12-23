import { startTransition, useEffect, useState } from 'react';
import { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { motion, spacing } from '@/theme';

/** Fade of the old list, before the new one takes its place. */
const OUT = 90;

/**
 * Changes a list with the section chosen above it: the old one fades, the new one is drawn while
 * nothing is seen and slides in from the side of its tab. `shown` is the section to draw; `style`
 * goes on everything that changes with it. If the drawing is slow the list only comes in later.
 */
export function useSectionSwap<T extends string>(sections: readonly T[], section: T) {
  const [shown, setShown] = useState(section);
  const opacity = useSharedValue(1);
  const shift = useSharedValue(0);
  const side = sections.indexOf(section) > sections.indexOf(shown) ? 1 : -1;

  useEffect(() => {
    if (section === shown) {
      opacity.set(withTiming(1, { duration: motion.normal }));
      shift.set(withTiming(0, { duration: motion.normal }));
      return;
    }
    opacity.set(withTiming(0, { duration: OUT }));
    const timer = setTimeout(() => {
      shift.set(side * spacing.xl);
      startTransition(() => setShown(section));
    }, OUT + 20);
    return () => clearTimeout(timer);
  }, [section, shown, side, opacity, shift]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ translateX: shift.get() }] }));
  return { shown, style };
}
