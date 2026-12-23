// The window that opens when a medal level is won: the medal pops in with a light behind it,
// confetti, its sound and vibration. Rendered once by the root layout, in a transparent Modal
// like the tour. It waits for its turn (hooks/useCelebrationTurn.ts): the end of the quiz, then the
// window of the streak.

import { SymbolView } from '@/components/SymbolView';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { ACHIEVEMENT_RULES, MEDAL_TIERS } from '@/domain/achievements';
import { useCelebrationTurn } from '@/hooks/useCelebrationTurn';
import { useT } from '@/i18n';
import { haptic } from '@/services/haptics';
import { playSound } from '@/services/sounds';
import { useCelebrationStore, type WonMedal } from '@/store/celebrationStore';
import { iconSize, radius, spacing, useTheme } from '@/theme';
import { GorichecoPose } from '@/components/goricheco/GorichecoPose';
import { AppText } from './AppText';
import { Button } from './Button';
import { Confetti } from './Confetti';
import { MedalEmblem, MEDAL_MARKS } from './MedalVisuals';

const EMBLEM_SIZE = 132;
/** The Modal needs a moment to go before another one can open. */
const BETWEEN_MS = 450;

export function MedalCelebration() {
  const [medal, setMedal] = useState<WonMedal | null>(null);
  const next = useCelebrationStore((state) => state.medals[0]);
  // The streak of the day comes first
  const streakDay = useCelebrationStore((state) => state.streakDay);
  const turn = useCelebrationTurn(next !== undefined && !streakDay && !medal);

  useEffect(() => {
    if (!turn || !next) return;
    const timer = setTimeout(() => setMedal(next), 0);
    return () => clearTimeout(timer);
  }, [turn, next]);

  const close = () => {
    useCelebrationStore.getState().shown();
    // The one after waits for this window to be gone
    setTimeout(() => setMedal(null), BETWEEN_MS);
  };
  // Shown from the queue: once taken out of it the window closes
  const visible = medal !== null && next?.id === medal.id && next.tier === medal.tier;

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
      {medal ? <MedalWindow key={`${medal.id}-${medal.tier}`} medal={medal} onClose={close} /> : null}
    </Modal>
  );
}

function MedalWindow({ medal, onClose }: { medal: WonMedal; onClose: () => void }) {
  const t = useT();
  const { colors } = useTheme();
  const tint = colors[medal.tier];
  const { title, goal } = t.achievements[medal.id];
  const target = ACHIEVEMENT_RULES.find((item) => item.id === medal.id)?.targets[MEDAL_TIERS.indexOf(medal.tier)] ?? 0;

  const pop = useSharedValue(0.4);
  const glow = useSharedValue(0);
  useEffect(() => {
    playSound('perfect');
    haptic('medal');
    pop.set(withDelay(120, withSpring(1, { damping: 9, stiffness: 160 })));
    // The light breathes three times, then stays
    glow.set(
      withDelay(
        250,
        withSequence(
          withRepeat(withSequence(withTiming(1, { duration: 700, easing: Easing.inOut(Easing.quad) }), withTiming(0.45, { duration: 700, easing: Easing.inOut(Easing.quad) })), 3),
          withTiming(0.8, { duration: 500 })
        )
      )
    );
  }, [pop, glow]);
  const emblem = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const light = useAnimatedStyle(() => ({ opacity: glow.value * 0.55, transform: [{ scale: 0.92 + glow.value * 0.16 }] }));

  return (
    <View style={styles.backdrop} accessibilityViewIsModal>
      <Animated.View entering={FadeInDown.duration(260)} style={[styles.window, { backgroundColor: colors.card, borderColor: tint }]}>
        <AppText variant="bodyBold" color="textMuted">
          {t.medalWon.title}
        </AppText>
        <View style={styles.heroRow}>
          <GorichecoPose scene="vittoria-assoluta" style={styles.panda} />
          <View style={styles.stage}>
            <Animated.View style={[styles.light, { backgroundColor: tint }, light]} />
            <Animated.View style={emblem}>
              <MedalEmblem id={medal.id} tier={medal.tier} size={EMBLEM_SIZE} />
            </Animated.View>
            {SPARKLES.map((sparkle, index) => (
              <Animated.View
                key={index}
                entering={FadeIn.delay(500 + index * 160).duration(300)}
                style={[styles.sparkle, sparkle]}>
                <SymbolView
                  name={MEDAL_MARKS.sparkle}
                  size={iconSize.md}
                  tintColor={tint}
                  accessible={false}
                />
              </Animated.View>
            ))}
          </View>
        </View>
        <AppText variant="hero" style={styles.center} accessibilityRole="header">
          {title}
        </AppText>
        <View style={[styles.tier, { backgroundColor: colors[`${medal.tier}Soft`] }]}>
          <AppText variant="bodyBold">{t.medalTiers[medal.tier]}</AppText>
        </View>
        <AppText color="textMuted" style={styles.center}>
          {goal(target)}
        </AppText>
        <View style={styles.actions}>
          <Button label={t.medalWon.close} onPress={onClose} />
          <Button
            label={t.medalWon.seeAll}
            tone="secondary"
            onPress={() => {
              onClose();
              setTimeout(() => router.push('/medals'), BETWEEN_MS);
            }}
          />
        </View>
      </Animated.View>
      <Confetti />
    </View>
  );
}

const SPARKLES = [
  { top: 6, right: 4 },
  { bottom: 14, left: 0 },
  { top: 40, left: 6 },
];

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  window: {
    alignSelf: 'stretch',
    maxWidth: 420,
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.lg + spacing.xs,
    borderWidth: 2,
  },
  stage: { width: EMBLEM_SIZE + 64, height: EMBLEM_SIZE + 40, alignItems: 'center', justifyContent: 'center', flexShrink: 1 },
  light: { position: 'absolute', width: EMBLEM_SIZE + 34, height: EMBLEM_SIZE + 34, borderRadius: radius.pill },
  sparkle: { position: 'absolute' },
  center: { textAlign: 'center' },
  tier: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill },
  actions: { alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.sm },
    heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'stretch',
    gap: spacing.xs,
  },
  panda: { width: 84, height: 84 },
});
