// The flame of the streak (the same symbol of the profile and of its page) that catches fire: off
// and see-through, it fills from the bottom, jumps when it is lit and keeps flickering, with sparks
// around. Used by the window of the streak (components/StreakCelebration.tsx).

import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { radius, useTheme } from '@/theme';

import { SymbolView } from './SymbolView';

const FLAME = { ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' } as const;

/** When it starts to fill (with its sound and vibration), and when it is lit. */
export const FLAME_START_MS = 450;
/** = LIT_S in design/sounds/fire.py: picture, sound and vibration go together. */
const FILL_MS = 950;
export const FLAME_LIT_MS = FLAME_START_MS + FILL_MS;

type Props = { size: number; tint: string };

export function StreakFlame({ size, tint }: Props) {
  const { colors } = useTheme();
  const fill = useSharedValue(0);
  const pop = useSharedValue(1);
  const flicker = useSharedValue(0);
  const glow = useSharedValue(0);
  const burst = useSharedValue(0);
  const rise = useSharedValue(0);

  useEffect(() => {
    fill.set(withDelay(FLAME_START_MS, withTiming(1, { duration: FILL_MS, easing: Easing.in(Easing.quad) })));
    // It gathers itself while it fills, then jumps
    pop.set(
      withDelay(
        FLAME_START_MS,
        withSequence(
          withTiming(0.93, { duration: FILL_MS, easing: Easing.inOut(Easing.quad) }),
          withSpring(1.16, { damping: 8, stiffness: 280 }),
          withSpring(1, { damping: 10, stiffness: 170 })
        )
      )
    );
    glow.set(
      withDelay(
        FLAME_LIT_MS - 80,
        withSequence(withTiming(1, { duration: 240 }), withRepeat(withTiming(0.55, { duration: 900, easing: Easing.inOut(Easing.sin) }), -1, true))
      )
    );
    burst.set(withDelay(FLAME_LIT_MS, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) })));
    flicker.set(withDelay(FLAME_LIT_MS + 350, withRepeat(withTiming(1, { duration: 430, easing: Easing.inOut(Easing.sin) }), -1, true)));
    rise.set(withDelay(FLAME_LIT_MS + 200, withRepeat(withTiming(1, { duration: 2600, easing: Easing.linear }), -1)));
  }, [fill, pop, glow, burst, flicker, rise]);

  const body = useAnimatedStyle(() => ({
    transform: [
      { scale: pop.get() },
      { rotate: `${interpolate(flicker.get(), [0, 1], [-1.4, 1.4])}deg` },
      { scaleY: interpolate(flicker.get(), [0, 1], [1, 1.04]) },
    ],
  }));
  const fire = useAnimatedStyle(() => ({ height: fill.get() * size }));
  const halo = useAnimatedStyle(() => ({ opacity: glow.get() * 0.2, transform: [{ scale: 0.75 + glow.get() * 0.25 }] }));

  return (
    <View style={[styles.stage, { width: size * 1.6, height: size * 1.4 }]}>
      <Animated.View style={[styles.halo, { width: size * 1.35, height: size * 1.35, backgroundColor: tint }, halo]} />
      <Animated.View style={[{ width: size, height: size, transformOrigin: 'bottom' }, body]}>
        <View style={styles.off}>
          <SymbolView name={FLAME} size={size} tintColor={colors.textMuted} accessible={false} />
        </View>
        {/* The same flame, lit, uncovered from the bottom up */}
        <Animated.View style={[styles.fire, { width: size }, fire]}>
          <View style={styles.fireShape}>
            <SymbolView name={FLAME} size={size} tintColor={tint} accessible={false} />
          </View>
        </Animated.View>
      </Animated.View>
      {SPARKS.map((spark, index) => (
        <Spark key={index} burst={burst} spark={spark} reach={size} color={index % 2 ? tint : colors.gold} />
      ))}
      {EMBERS.map((ember, index) => (
        <Ember key={index} rise={rise} ember={ember} size={size} color={index % 2 ? colors.gold : tint} />
      ))}
    </View>
  );
}

type SparkShape = { angle: number; reach: number; size: number };

const SPARKS: SparkShape[] = Array.from({ length: 12 }, (_, index) => ({
  angle: index * 30 + [0, 9, -7, 5][index % 4],
  reach: [0.72, 0.58, 0.78, 0.64][index % 4],
  size: [7, 5, 6, 8][index % 4],
}));

/** Thrown out all around when the flame is lit. */
function Spark({ burst, spark, reach, color }: { burst: SharedValue<number>; spark: SparkShape; reach: number; color: string }) {
  const x = Math.sin((spark.angle * Math.PI) / 180) * reach * spark.reach;
  const y = -Math.cos((spark.angle * Math.PI) / 180) * reach * spark.reach;
  const style = useAnimatedStyle(() => {
    const t = burst.get();
    return {
      opacity: t <= 0 ? 0 : 1 - t * t * t,
      transform: [
        { translateX: x * (0.4 + t * 0.6) },
        { translateY: y * (0.4 + t * 0.6) + t * t * 16 },
        { rotate: `${spark.angle}deg` },
        // A streak of light that shortens as it slows down
        { scaleY: 2.6 - t * 1.8 },
      ],
    };
  });
  return <Animated.View style={[styles.spark, { width: spark.size * 0.7, height: spark.size, backgroundColor: color }, style]} />;
}

type EmberShape = { x: number; delay: number; sway: number; size: number };

const EMBERS: EmberShape[] = [
  { x: -0.3, delay: 0, sway: 7, size: 5 },
  { x: 0.24, delay: 0.17, sway: -8, size: 4 },
  { x: -0.08, delay: 0.36, sway: 6, size: 6 },
  { x: 0.36, delay: 0.52, sway: 7, size: 5 },
  { x: -0.2, delay: 0.68, sway: -6, size: 4 },
  { x: 0.1, delay: 0.84, sway: 8, size: 5 },
];

/** Afterwards: small embers that go up, one after the other. */
function Ember({ rise, ember, size, color }: { rise: SharedValue<number>; ember: EmberShape; size: number; color: string }) {
  const style = useAnimatedStyle(() => {
    const t = rise.get() <= 0 ? 0 : (rise.get() + ember.delay) % 1;
    return {
      opacity: rise.get() <= 0 ? 0 : Math.sin(Math.PI * t) * 0.9,
      transform: [
        { translateX: ember.x * size + Math.sin(t * 7) * ember.sway },
        { translateY: size * (0.12 - t * 0.78) },
        { scale: 1.1 - t * 0.5 },
      ],
    };
  });
  return <Animated.View style={[styles.spark, { width: ember.size, height: ember.size, backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  stage: { alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', borderRadius: radius.pill },
  off: { opacity: 0.28 },
  fire: { position: 'absolute', left: 0, bottom: 0, overflow: 'hidden' },
  fireShape: { position: 'absolute', left: 0, bottom: 0 },
  spark: { position: 'absolute', borderRadius: radius.pill },
});
