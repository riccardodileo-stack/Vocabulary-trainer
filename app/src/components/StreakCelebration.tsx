// On the end screen of the first training of the day: the flame lights up and the streak goes
// from yesterday's number to today's. With "reduce motion" on it is simply shown lit.

import { SymbolView } from 'expo-symbols';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { dayKey } from '@/domain/dates';
import { streakStatus } from '@/domain/activity';
import { useT, useUiLanguage } from '@/i18n';
import { useActivityStore, useStreakStatus } from '@/store/activityStore';
import { radius, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';
import { streakAppearance } from './ProfileVisuals';

const FLAME_SIZE = 56;
/** After the end screen has settled. */
const START_MS = 500;
const NUMBER_HEIGHT = 48;

export function StreakCelebration() {
  const t = useT();
  const format = new Intl.NumberFormat(useUiLanguage());
  const { colors } = useTheme();
  const { streak, saves } = useStreakStatus();
  const days = useActivityStore((state) => state.days);
  const bonusDays = useActivityStore((state) => state.bonusSaveDays);
  const today = dayKey();
  const before = streakStatus(days.filter((day) => day !== today), today, bonusDays);
  const flame = streakAppearance(streak, colors);

  const lit = useSharedValue(0);
  const scale = useSharedValue(0.7);
  const roll = useSharedValue(0);

  useEffect(() => {
    lit.set(withDelay(START_MS, withTiming(1, { duration: 350 })));
    scale.set(withDelay(START_MS, withSequence(withSpring(1.25, { damping: 9, stiffness: 220 }), withSpring(1, { damping: 12, stiffness: 180 }))));
    roll.set(withDelay(START_MS + 200, withTiming(1, { duration: 450, easing: Easing.out(Easing.cubic) })));
  }, [lit, scale, roll]);

  const litStyle = useAnimatedStyle(() => ({ opacity: lit.value }));
  const flameStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const oldStyle = useAnimatedStyle(() => ({ opacity: 1 - roll.value, transform: [{ translateY: -roll.value * NUMBER_HEIGHT * 0.6 }] }));
  const newStyle = useAnimatedStyle(() => ({ opacity: roll.value, transform: [{ translateY: (1 - roll.value) * NUMBER_HEIGHT * 0.6 }] }));

  const savesWon = saves > before.saves;
  const text = streak === 1 ? t.streakCelebration.first : savesWon ? t.streakCelebration.save : t.streakCelebration.goOn;

  return (
    <View
      accessible
      accessibilityLabel={`${format.format(streak)} ${t.home.streak(streak)}. ${text}`}
      style={[styles.card, { backgroundColor: colors.card, borderColor: `${flame.tint}55` }]}>
      <Animated.View style={[styles.flame, flameStyle]}>
        <SymbolView name={flame.name} size={FLAME_SIZE} tintColor={colors.track} />
        <Animated.View style={[styles.lit, litStyle]}>
          <SymbolView name={flame.name} size={FLAME_SIZE} tintColor={flame.tint} />
        </Animated.View>
      </Animated.View>
      <View style={styles.copy}>
        <View style={styles.count}>
          <View style={styles.number}>
            {/* Takes the room of the widest number; the two that roll are over it */}
            <AppText variant="display" style={styles.hidden}>
              {format.format(streak)}
            </AppText>
            <Animated.View style={[styles.rolling, oldStyle]}>
              <AppText variant="display" color="textMuted">
                {format.format(before.streak)}
              </AppText>
            </Animated.View>
            <Animated.View style={[styles.rolling, newStyle]}>
              <AppText variant="display" style={{ color: flame.tint }}>
                {format.format(streak)}
              </AppText>
            </Animated.View>
          </View>
          <AppText variant="bodyBold">{t.home.streak(streak)}</AppText>
        </View>
        <AppText variant="small" color="textMuted">
          {text}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    padding: spacing.lg,
  },
  flame: { width: FLAME_SIZE, height: FLAME_SIZE },
  lit: { ...StyleSheet.absoluteFill },
  copy: { flex: 1 },
  count: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  number: { minHeight: NUMBER_HEIGHT, justifyContent: 'center' },
  rolling: { position: 'absolute', left: 0, right: 0 },
  hidden: { opacity: 0 },
});
