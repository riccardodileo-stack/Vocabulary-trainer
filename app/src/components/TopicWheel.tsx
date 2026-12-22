// The wheel that "draws" the topic of a round with a random topic: the topics of the challenge
// sit around a disc that spins and slows down until the round's topic is under the pointer,
// then its icon pulses. The topic is already decided (by whoever made the round): the wheel
// only shows it.
//
// Sound: a tick each time a line between two topics passes the pointer and a chime at the stop
// (services/sounds.ts, files made by design/sounds/wheel.py). The wheel always turns the same
// angle (SPIN_DEGREES) in the same time with the same curve, so the sound of each number of
// topics matches it exactly; it waits for the sound to be loaded, then both start together.
// The vibration follows the same times: a tick per line (domain/wheelTicks.ts), a heavy tap at the stop.
// With "reduce motion" on, it stops at once, silent (only the tap at the stop).

import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { ChallengeSymbol } from '@/components/ChallengeParts';
import { TopicIcon } from '@/components/TopicBadge';
import type { TopicId } from '@/domain/topics';
import { wheelTickTimes } from '@/domain/wheelTicks';
import { haptic } from '@/services/haptics';
import { prepareWheelSound } from '@/services/sounds';
import { spacing, useTheme } from '@/theme';

/** How long the wheel spins (= SPIN_MS in design/sounds/wheel.py). */
export const WHEEL_SPIN_MS = 3200;
/** How far it turns: 5 turns and a half (= SPIN_DEGREES in design/sounds/wheel.py). */
const SPIN_DEGREES = 1980;
/** Its curve (easeOutCubic, the one used for the sound). */
const SPIN_EASING = Easing.out(Easing.cubic);
/** One pulse of the chosen topic (grow and back). */
const PULSE_MS = 380;
const SIZE = 264;
const ICON = 48;
/** Distance of the icons from the center. */
const RING = SIZE / 2 - ICON / 2 - spacing.md;

/** Rotation (degrees) that puts topic `index` of `count` under the pointer. */
function stopAngle(index: number, count: number): number {
  return (-index * 360) / count;
}

function WheelItem({
  topic,
  angle,
  rotation,
  pulsing,
}: {
  topic: TopicId;
  angle: number;
  rotation: SharedValue<number>;
  pulsing: boolean;
}) {
  const radians = (angle * Math.PI) / 180;
  const x = Math.sin(radians) * RING;
  const y = -Math.cos(radians) * RING;
  const scale = useSharedValue(1);

  // The chosen topic grows and shrinks on and off, always upright and in its place
  useEffect(() => {
    if (pulsing) {
      scale.set(withRepeat(withSequence(withTiming(1.22, { duration: PULSE_MS }), withTiming(1, { duration: PULSE_MS })), -1));
    }
  }, [pulsing, scale]);

  // Turns with the disc but stays upright: one transform, so nothing else turns it
  const style = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-rotation.get()}deg` }, { scale: scale.get() }],
  }));

  return (
    <View style={[styles.item, { transform: [{ translateX: x }, { translateY: y }] }]}>
      <Animated.View style={style}>
        <TopicIcon topic={topic} large />
      </Animated.View>
    </View>
  );
}

export function TopicWheel({
  topics,
  topic,
  onLanded,
}: {
  /** The topics on the wheel (those of the challenge). */
  topics: readonly TopicId[];
  /** Where it stops: the topic of the round. */
  topic: TopicId;
  onLanded: () => void;
}) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const index = Math.max(0, topics.indexOf(topic));
  const step = 360 / topics.length;
  const end = stopAngle(index, topics.length);
  // It starts SPIN_DEGREES before the end (the chosen topic half a turn from the pointer)
  const rotation = useSharedValue(reduceMotion ? end : end - SPIN_DEGREES);
  const [landed, setLanded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const land = () => {
      if (cancelled) return;
      setLanded(true);
      haptic('landed');
      onLanded();
    };
    if (reduceMotion) {
      timer = setTimeout(land, 300);
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }
    const sound = prepareWheelSound(topics.length);
    const ticks: ReturnType<typeof setTimeout>[] = [];
    sound.ready.then(() => {
      if (cancelled) return;
      sound.play();
      for (const at of wheelTickTimes(topics.length, WHEEL_SPIN_MS, SPIN_DEGREES)) {
        ticks.push(setTimeout(() => haptic('tick'), at));
      }
      rotation.set(withTiming(end, { duration: WHEEL_SPIN_MS, easing: SPIN_EASING }));
      timer = setTimeout(land, WHEEL_SPIN_MS);
    });
    return () => {
      cancelled = true;
      clearTimeout(timer);
      ticks.forEach(clearTimeout);
      sound.release();
    };
    // Spins once, when it appears
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.get()}deg` }] }));

  return (
    <View style={styles.wrap} accessible={false} importantForAccessibility="no-hide-descendants">
      <View style={styles.pointer}>
        <ChallengeSymbol name="pointer" size={34} color="primary" />
      </View>
      <Animated.View style={[styles.disc, { backgroundColor: colors.card, borderColor: colors.border }, spin]}>
        {topics.map((item, i) => (
          // A thin line between two topics, from the center to the edge
          <View
            key={`line-${item}`}
            style={[styles.spoke, { backgroundColor: colors.border, transform: [{ rotate: `${i * step + step / 2}deg` }] }]}
          />
        ))}
        {topics.map((item, i) => (
          <WheelItem key={item} topic={item} angle={i * step} rotation={rotation} pulsing={landed && item === topic} />
        ))}
        <View style={[styles.hub, { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}>
          <ChallengeSymbol name="dice" size={26} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    paddingTop: spacing.lg,
  },
  pointer: {
    position: 'absolute',
    top: -spacing.xs,
    zIndex: 1,
  },
  disc: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spoke: {
    position: 'absolute',
    width: StyleSheet.hairlineWidth * 2,
    height: SIZE / 2 - 2,
    top: 0,
    // The disc has a 2 pt border: its inside is SIZE - 4 wide
    left: SIZE / 2 - 3,
    transformOrigin: 'bottom',
  },
  item: {
    position: 'absolute',
  },
  hub: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
