// The flame of the streak (the same symbol of the profile and of its page) that catches fire: off
// and see-through, it fills from the bottom, jumps when it is lit and keeps flickering, with sparks
// around. On the milestones (`level`) it flares up again, bigger every time, with what
// components/StreakParty.tsx puts around it. Used by the window of the streak (components/StreakCelebration.tsx).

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

import { FIRE_LIT_MS, flareMs } from '@/domain/streakParty';
import { radius, useTheme } from '@/theme';

import { BurningHeart, FIRST_SPARKS, Flare, Rays, SideFlames, Spark } from './StreakParty';
import { SymbolView } from './SymbolView';

const FLAME = { ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' } as const;

/** When it starts to fill (with its sound and vibration), and when it is lit. */
export const FLAME_START_MS = 450;
/** Picture, sound and vibration go together: the times are in domain/streakParty.ts. */
const FILL_MS = FIRE_LIT_MS;
export const FLAME_LIT_MS = FLAME_START_MS + FILL_MS;
/** When flare number `flare` goes off, from the opening of the window. */
export const flareAt = (flare: number) => FLAME_START_MS + flareMs(flare);
/** How much the flame grows at each flare. */
const GROWTH = 0.045;

/** `level`: how many flares after it is lit (0 on a usual day). */
type Props = { size: number; tint: string; level?: number; /** The other colour of the fire. */ second?: string };

export function StreakFlame({ size, tint, level = 0, second: other }: Props) {
  const { colors } = useTheme();
  const second = other ?? colors.gold;
  const fill = useSharedValue(0);
  const pop = useSharedValue(1);
  const flicker = useSharedValue(0);
  const glow = useSharedValue(0);
  const burst = useSharedValue(0);
  const rise = useSharedValue(0);
  const grow = useSharedValue(1);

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
    // At every flare it leaps up, then stays a little bigger than before
    if (level > 0) {
      const leaps = Array.from({ length: level }, (_, index) => {
        const stays = 1 + GROWTH * (index + 1);
        const wait = index === 0 ? flareAt(1) : flareAt(index + 1) - flareAt(index) - LEAP_MS;
        return [
          withDelay(wait, withTiming(stays + 0.13, { duration: LEAP_MS * 0.32, easing: Easing.out(Easing.quad) })),
          withTiming(stays, { duration: LEAP_MS * 0.68, easing: Easing.inOut(Easing.quad) }),
        ];
      }).flat();
      grow.set(withSequence(...leaps));
    }
    glow.set(
      withDelay(
        FLAME_LIT_MS - 80,
        withSequence(withTiming(1, { duration: 240 }), withRepeat(withTiming(0.55, { duration: 900, easing: Easing.inOut(Easing.sin) }), -1, true))
      )
    );
    burst.set(withDelay(FLAME_LIT_MS, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) })));
    flicker.set(withDelay(FLAME_LIT_MS + 350, withRepeat(withTiming(1, { duration: 430, easing: Easing.inOut(Easing.sin) }), -1, true)));
    rise.set(withDelay(FLAME_LIT_MS + 200, withRepeat(withTiming(1, { duration: 2600, easing: Easing.linear }), -1)));
  }, [fill, pop, glow, burst, flicker, rise, grow, level]);

  const body = useAnimatedStyle(() => ({
    transform: [
      { scale: pop.get() * grow.get() },
      { rotate: `${interpolate(flicker.get(), [0, 1], [-1.4, 1.4])}deg` },
      { scaleY: interpolate(flicker.get(), [0, 1], [1, 1.04]) },
    ],
  }));
  const fire = useAnimatedStyle(() => ({ height: fill.get() * size }));
  const halo = useAnimatedStyle(() => ({ opacity: glow.get() * (0.2 + level * 0.03), transform: [{ scale: 0.75 + glow.get() * 0.25 }] }));

  return (
    <View style={[styles.stage, { width: size * 1.6, height: size * 1.4 }]}>
      {level >= 2 ? <Rays at={flareAt(2)} size={size} tint={tint} strong={level >= 4} /> : null}
      <Animated.View style={[styles.halo, { width: size * 1.35, height: size * 1.35, backgroundColor: tint }, halo]} />
      <SideFlames level={level} at={flareAt} flicker={flicker} size={size} tint={tint} second={second} />
      <Animated.View style={[{ width: size, height: size, transformOrigin: 'bottom' }, body]}>
        {level > 0 ? <BurningHeart at={flareAt(1)} size={size} color={second} /> : null}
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
      {FIRST_SPARKS.map((spark, index) => (
        <Spark key={index} burst={burst} spark={spark} reach={size} color={index % 2 ? tint : second} />
      ))}
      {Array.from({ length: level }, (_, index) => (
        <Flare key={index} at={flareAt(index + 1)} flare={index + 1} size={size} tint={tint} second={second} />
      ))}
      {EMBERS.map((ember, index) => (
        <Ember key={index} rise={rise} ember={ember} size={size} color={index % 2 ? second : tint} />
      ))}
    </View>
  );
}

/** From the start of a leap to when it has settled: shorter than the time between two flares. */
const LEAP_MS = 420;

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
