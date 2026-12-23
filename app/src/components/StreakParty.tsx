// What a milestone of the streak adds to the usual flame, one thing more at every step up
// (domain/streakParty.ts). Around the flame, drawn by StreakFlame: a flare with its wave and
// sparks for each level (Flare), smaller flames at the sides (SideFlames), from two weeks turning
// rays (Rays). Over the whole screen, drawn by StreakCelebration: from a month a fire at the bottom
// (FireFloor), from a hundred days fireworks (Fireworks), for a year a golden flash (Flash).
// Modest phones (services/lightGraphics.ts) get the same things with fewer pieces.

import { useEffect, useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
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

import { LIGHT_GRAPHICS } from '@/services/lightGraphics';
import { radius, useTheme } from '@/theme';

import { SymbolView } from './SymbolView';

const FLAME = { ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' } as const;

export type SparkShape = { angle: number; reach: number; size: number };

function ringOfSparks(count: number): SparkShape[] {
  return Array.from({ length: count }, (_, index) => ({
    angle: (index * 360) / count + [0, 9, -7, 5][index % 4],
    reach: [0.72, 0.58, 0.78, 0.64][index % 4],
    size: [7, 5, 6, 8][index % 4],
  }));
}

/** Thrown out all around while `burst` goes from 0 to 1. */
export function Spark({ burst, spark, reach, color }: { burst: SharedValue<number>; spark: SparkShape; reach: number; color: string }) {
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

/** The sparks of the flame being lit, every day. */
export const FIRST_SPARKS = ringOfSparks(12);
const FLARE_SPARKS = ringOfSparks(LIGHT_GRAPHICS ? 8 : 14);

/** The flame with its heart burning in another colour (alone, the symbol is hollow on Android). */
function TwoToneFlame({ size, color, heart }: { size: number; color: string; heart: string }) {
  return (
    <View style={{ width: size, height: size }}>
      <Heart size={size} color={heart} />
      <SymbolView name={FLAME} size={size} tintColor={color} accessible={false} />
    </View>
  );
}

/**
 * [left, top, width, height, corner] in parts of the flame: together they fill the whole hollow of the
 * symbol and stay under its outline. On iOS the flame is already full, but for the small one inside.
 */
const HEART = [[0.25, 0.36, 0.5, 0.52, 0.2], ...(Platform.OS === 'ios' ? [] : [[0.29, 0.31, 0.2, 0.2, 0.08], [0.375, 0.25, 0.08, 0.2, 0.02]])];

function Heart({ size, color }: { size: number; color: string }) {
  return (
    <>
      {HEART.map(([left, top, width, height, corner], index) => (
        <View
          key={index}
          style={[styles.heart, { left: left * size, top: top * size, width: width * size, height: height * size, borderRadius: corner * size, backgroundColor: color }]}
        />
      ))}
    </>
  );
}

/** The heart of the main flame, that lights up at the first flare. */
export function BurningHeart({ at, size, color }: { at: number; size: number; color: string }) {
  const lit = useSharedValue(0);
  useEffect(() => {
    lit.set(withDelay(at, withTiming(1, { duration: 260 })));
  }, [lit, at]);
  const style = useAnimatedStyle(() => ({ opacity: lit.get() }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Heart size={size} color={color} />
    </Animated.View>
  );
}

/** One flare: a wave of light and a ring of sparks, wider at every step. */
export function Flare({ at, flare, size, tint, second }: { at: number; flare: number; size: number; tint: string; second: string }) {
  const burst = useSharedValue(0);
  useEffect(() => {
    burst.set(withDelay(at, withTiming(1, { duration: 850, easing: Easing.out(Easing.cubic) })));
  }, [burst, at]);
  const wide = 1.15 + flare * 0.16;
  const wave = useAnimatedStyle(() => {
    const t = burst.get();
    return { opacity: t <= 0 ? 0 : (1 - t) * 0.9, transform: [{ scale: 0.35 + t * (wide - 0.35) }] };
  });
  return (
    <>
      <Animated.View style={[styles.wave, { width: size * 1.35, height: size * 1.35, borderColor: flare % 2 ? second : tint }, wave]} />
      {FLARE_SPARKS.map((spark, index) => (
        <Spark key={index} burst={burst} spark={{ ...spark, angle: spark.angle + flare * 13 }} reach={size * (1.05 + flare * 0.13)} color={index % 2 ? tint : second} />
      ))}
    </>
  );
}

/** x and size in parts of the main flame; the pair `at` flare number, both sides. */
const SIDES = [
  { flare: 1, x: 0.47, size: 0.5, tilt: 9 },
  { flare: 2, x: 0.8, size: 0.34, tilt: 15 },
  { flare: 3, x: 0.27, size: 0.72, tilt: 13 },
];

/** Smaller flames that catch fire beside the main one, a pair for each of the first three flares. */
export function SideFlames({ level, at, flicker, size, tint, second }: { level: number; at: (flare: number) => number; flicker: SharedValue<number>; size: number; tint: string; second: string }) {
  // The pair of the third flare is the one at the back
  return SIDES.filter((side) => side.flare <= level).sort((a, b) => b.size - a.size).flatMap((side) =>
    [-1, 1].map((sign) => (
      <SideFlame
        key={`${side.flare}${sign}`}
        delay={at(side.flare)}
        flicker={flicker}
        size={size * side.size}
        x={sign * side.x * size}
        bottom={size * 0.2}
        tilt={sign * side.tilt}
        color={side.flare === 3 ? second : tint}
        heart={side.flare === 3 ? tint : second}
      />
    ))
  );
}

type SideFlameProps = { delay: number; flicker: SharedValue<number>; size: number; x: number; bottom: number; tilt: number; color: string; heart: string };

function SideFlame({ delay, flicker, size, x, bottom, tilt, color, heart }: SideFlameProps) {
  const lit = useSharedValue(0);
  useEffect(() => {
    lit.set(withDelay(delay, withSpring(1, { damping: 9, stiffness: 190 })));
  }, [lit, delay]);
  const style = useAnimatedStyle(() => ({
    // Solid from the start: the spring swings below 1, and the flame would turn see-through
    opacity: Math.min(1, Math.max(0, lit.get() * 4)),
    transform: [
      { translateX: x },
      { rotate: `${tilt + interpolate(flicker.get(), [0, 1], [tilt > 0 ? 2.5 : -2.5, tilt > 0 ? -2 : 2])}deg` },
      { scale: Math.max(0.01, lit.get()) },
      { scaleY: interpolate(flicker.get(), [0, 1], [1.07, 0.97]) },
    ],
  }));
  return (
    <Animated.View style={[styles.side, { bottom, transformOrigin: 'bottom' }, style]}>
      <TwoToneFlame size={size} color={color} heart={heart} />
    </Animated.View>
  );
}

const RAYS = 12;

/** Rays of light that turn slowly behind the flame. */
export function Rays({ at, size, tint, strong }: { at: number; size: number; tint: string; strong: boolean }) {
  const show = useSharedValue(0);
  const turn = useSharedValue(0);
  useEffect(() => {
    show.set(withDelay(at, withTiming(1, { duration: 500, easing: Easing.out(Easing.cubic) })));
    turn.set(withRepeat(withTiming(1, { duration: 16000, easing: Easing.linear }), -1));
  }, [show, turn, at]);
  const style = useAnimatedStyle(() => ({
    opacity: show.get() * (strong ? 0.22 : 0.15),
    transform: [{ rotate: `${turn.get() * 360}deg` }, { scale: 0.5 + show.get() * 0.5 }],
  }));
  const length = size * 0.92;
  return (
    <Animated.View style={[styles.rays, { width: length * 2, height: length * 2 }, style]}>
      {Array.from({ length: RAYS }, (_, index) => (
        <View key={index} style={[styles.ray, { height: length * 2, transform: [{ rotate: `${(index * 360) / RAYS}deg` }] }]}>
          {/* A triangle: narrow at the flame, wide at the end */}
          <View style={[styles.beam, { borderLeftWidth: size * 0.1, borderRightWidth: size * 0.1, borderTopWidth: length, borderTopColor: tint }]} />
        </View>
      ))}
    </Animated.View>
  );
}

/** A row of flames at the bottom of the screen, behind the window. */
export function FireFloor({ at, tint, second }: { at: number; tint: string; second: string }) {
  const { width } = useWindowDimensions();
  const rise = useSharedValue(0);
  const flicker = useSharedValue(0);
  useEffect(() => {
    rise.set(withDelay(at, withTiming(1, { duration: 620, easing: Easing.out(Easing.back(1.4)) })));
    flicker.set(withRepeat(withTiming(1, { duration: 520, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [rise, flicker, at]);
  const count = LIGHT_GRAPHICS ? 6 : 9;
  const step = width / (count - 1);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* The tall ones behind, the low ones in front */}
      {[...Array(count).keys()].sort((a, b) => (b % 2) - (a % 2)).map((index) => (
        <FloorFlame
          key={index}
          index={index}
          rise={rise}
          flicker={flicker}
          x={index * step}
          size={step * [2, 2.7, 2.2, 3][index % 4]}
          color={index % 2 ? tint : second}
          heart={index % 2 ? second : tint}
        />
      ))}
    </View>
  );
}

function FloorFlame({ index, rise, flicker, x, size, color, heart }: { index: number; rise: SharedValue<number>; flicker: SharedValue<number>; x: number; size: number; color: string; heart: string }) {
  const style = useAnimatedStyle(() => {
    const wind = index % 2 ? flicker.get() : 1 - flicker.get();
    return {
      transform: [{ translateY: (1 - rise.get()) * size * 1.2 }, { rotate: `${(wind - 0.5) * 7}deg` }, { scaleY: 0.92 + wind * 0.18 }],
    };
  });
  return (
    <Animated.View style={[styles.floor, { left: x - size / 2, bottom: -size * 0.3, transformOrigin: 'bottom' }, style]}>
      <TwoToneFlame size={size} color={color} heart={heart} />
    </Animated.View>
  );
}

/** Where they burst, in parts of the screen: over and beside the window, never on the button. */
const SHOTS = [
  { x: 0.2, y: 0.12, wait: 0 },
  { x: 0.82, y: 0.1, wait: 330 },
  { x: 0.5, y: 0.06, wait: 640 },
  { x: 0.1, y: 0.42, wait: 900 },
  { x: 0.92, y: 0.36, wait: 1180 },
  { x: 0.34, y: 0.09, wait: 1500 },
  { x: 0.7, y: 0.16, wait: 1800 },
  { x: 0.08, y: 0.24, wait: 2080 },
  { x: 0.93, y: 0.2, wait: 2300 },
];
const SHOT_SPARKS = ringOfSparks(LIGHT_GRAPHICS ? 9 : 16).map((spark) => ({ ...spark, size: spark.size * 1.5 }));

/** Fireworks over the window: once each, one after the other. */
export function Fireworks({ at, many }: { at: number; many: boolean }) {
  const { colors } = useTheme();
  const palette = [colors.gold, colors.accent, colors.outcomePerfect, colors.danger, colors.diamond];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {SHOTS.slice(0, many ? SHOTS.length : 5).map((shot, index) => (
        <Shot key={index} x={shot.x} y={shot.y} delay={at + shot.wait} color={palette[index % palette.length]} second={colors.gold} />
      ))}
    </View>
  );
}

function Shot({ x, y, delay, color, second }: { x: number; y: number; delay: number; color: string; second: string }) {
  const { width, height } = useWindowDimensions();
  const burst = useSharedValue(0);
  useEffect(() => {
    burst.set(withDelay(delay, withTiming(1, { duration: 1500, easing: Easing.out(Easing.cubic) })));
  }, [burst, delay]);
  return (
    <View style={[styles.shot, { left: x * width, top: y * height }]}>
      {SHOT_SPARKS.map((spark, index) => (
        <Spark key={index} burst={burst} spark={spark} reach={width * 0.34} color={index % 3 ? color : second} />
      ))}
    </View>
  );
}

/** The screen lights up in gold for a moment, gently (no strobe). */
export function Flash({ at }: { at: number }) {
  const { colors } = useTheme();
  const light = useSharedValue(0);
  useEffect(() => {
    light.set(withDelay(at, withSequence(withTiming(0.5, { duration: 220 }), withTiming(0, { duration: 900, easing: Easing.out(Easing.quad) }))));
  }, [light, at]);
  const style = useAnimatedStyle(() => ({ opacity: light.get() }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.gold }, style]} />;
}

/** Mounts `children` after `at` ms: for what starts by itself when it appears (confetti). */
export function After({ at, children }: { at: number; children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), at);
    return () => clearTimeout(timer);
  }, [at]);
  return ready ? children : null;
}

const styles = StyleSheet.create({
  heart: { position: 'absolute' },
  spark: { position: 'absolute', borderRadius: radius.pill },
  wave: { position: 'absolute', borderRadius: radius.pill, borderWidth: 3 },
  side: { position: 'absolute' },
  rays: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  ray: { position: 'absolute', width: 0, alignItems: 'center' },
  beam: { width: 0, height: 0, borderStyle: 'solid', borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  floor: { position: 'absolute' },
  shot: { position: 'absolute', width: 0, height: 0, alignItems: 'center', justifyContent: 'center' },
});
