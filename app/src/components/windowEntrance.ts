// How the windows of ours come in (streak, reminder): up from below with a bounce. Only the position
// bounces: FadeInDown.springify() puts the opacity on the same spring, and at every swing the window
// turned see-through for a moment.

import { withSpring, withTiming } from 'react-native-reanimated';

export function windowEntrance() {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: 25 }] },
    animations: {
      opacity: withTiming(1, { duration: 160 }),
      transform: [{ translateY: withSpring(0, { damping: 16 }) }],
    },
  };
}
