// A short shower of confetti over the whole screen, for the good endings (domain/outcome.ts
// `celebrates`). Plays once (2.6 s), never blocks touches, nothing with "reduce motion" on.

import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { LIGHT_GRAPHICS } from '@/services/lightGraphics';
import { useTheme } from '@/theme';

/** A usual shower; bigger occasions ask for more (modest phones keep these). */
const PIECES = 42;
const DURATION_MS = 2600;

type Piece = { x: number; delay: number; speed: number; sway: number; phase: number; spin: number; color: number; width: number; height: number };

function makePieces(width: number, count: number): Piece[] {
  return Array.from({ length: count }, () => ({
    x: Math.random() * width,
    delay: Math.random() * 0.25,
    speed: 0.75 + Math.random() * 0.5,
    sway: 10 + Math.random() * 24,
    phase: Math.random() * Math.PI * 2,
    spin: (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 540),
    color: Math.floor(Math.random() * 5),
    width: 6 + Math.random() * 5,
    height: 9 + Math.random() * 7,
  }));
}

function ConfettiPiece({ piece, progress, height, color }: { piece: Piece; progress: SharedValue<number>; height: number; color: string }) {
  const style = useAnimatedStyle(() => {
    const t = Math.max(0, Math.min(1, (progress.value - piece.delay) / (1 - piece.delay)));
    return {
      opacity: t <= 0 ? 0 : t > 0.85 ? (1 - t) / 0.15 : 1,
      transform: [
        { translateX: piece.x + Math.sin(t * 9 + piece.phase) * piece.sway },
        { translateY: -30 + t * (height + 60) * piece.speed },
        { rotate: `${t * piece.spin}deg` },
      ],
    };
  });
  return <Animated.View style={[styles.piece, { width: piece.width, height: piece.height, backgroundColor: color }, style]} />;
}

export function Confetti({ pieces: wanted = PIECES }: { pieces?: number }) {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const [pieces] = useState(() => makePieces(width, LIGHT_GRAPHICS ? Math.min(wanted, PIECES) : wanted));
  const progress = useSharedValue(0);
  const palette = [colors.gold, colors.accent, colors.outcomePerfect, colors.danger, colors.diamond];

  useEffect(() => {
    progress.value = withDelay(120, withTiming(1, { duration: DURATION_MS, easing: Easing.linear }));
  }, [progress]);

  if (reducedMotion) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((piece, i) => (
        <ConfettiPiece key={i} piece={piece} progress={progress} height={height} color={palette[piece.color]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute', top: 0, left: 0, borderRadius: 2 },
});
