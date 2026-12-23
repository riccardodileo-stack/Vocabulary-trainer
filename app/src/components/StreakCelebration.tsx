// The window of the streak, the first training of every day: the flame catches fire, the
// days go from yesterday's number to today's and today lights up in the week. Rendered once by the
// root layout, like the medals' one; it waits for the end of the quiz (hooks/useCelebrationTurn.ts)
// and the medals wait for it. With "reduce motion" on everything is simply there.

import { useEffect, useState } from 'react';
import { Modal, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { streakStatus } from '@/domain/activity';
import { addDays, dayKey } from '@/domain/dates';
import { useCelebrationTurn } from '@/hooks/useCelebrationTurn';
import { useT, useUiLanguage } from '@/i18n';
import { haptic } from '@/services/haptics';
import { playSound } from '@/services/sounds';
import { useActivityStore, useStreakStatus } from '@/store/activityStore';
import { useCelebrationStore } from '@/store/celebrationStore';
import { iconSize, radius, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { Confetti } from './Confetti';
import { streakAppearance } from './ProfileVisuals';
import { FLAME_LIT_MS, FLAME_START_MS, StreakFlame } from './StreakFlame';
import { SymbolView } from './SymbolView';

const WEEK = 7;
const FLAME_SIZE = 140;
const NUMBER_HEIGHT = 64;
/** The number rolls just after the flame is lit, then today lights up in the week. */
const ROLL_MS = FLAME_LIT_MS + 150;
const TODAY_MS = ROLL_MS + 650;

const CHECK = { ios: 'checkmark', android: 'check', web: 'check' } as const;
const SHIELD = { ios: 'checkmark.shield.fill', android: 'verified_user', web: 'verified_user' } as const;

export function StreakCelebration() {
  const waiting = useCelebrationStore((state) => state.streakDay);
  const open = useCelebrationTurn(waiting);
  const close = () => useCelebrationStore.getState().streakSeen();

  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      {open ? <StreakWindow onClose={close} /> : null}
    </Modal>
  );
}

function StreakWindow({ onClose }: { onClose: () => void }) {
  const t = useT();
  const language = useUiLanguage();
  const format = new Intl.NumberFormat(language);
  const { colors, scheme } = useTheme();
  const { height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const { streak, saves, savedDays } = useStreakStatus();
  const days = useActivityStore((state) => state.days);
  const bonusDays = useActivityStore((state) => state.bonusSaveDays);
  const today = dayKey();
  const before = streakStatus(days.filter((day) => day !== today), today, bonusDays);
  const { tint } = streakAppearance(streak, colors);
  // A full week more: confetti too
  const special = streak > 0 && streak % WEEK === 0;
  const text = streak <= 1 ? t.streakCelebration.first : saves > before.saves ? t.streakCelebration.save : t.streakCelebration.goOn;

  const [lit, setLit] = useState(reducedMotion);
  const roll = useSharedValue(0);
  const bump = useSharedValue(1);

  useEffect(() => {
    // Sound and vibration grow with the flame (they are made to its times)
    const start = setTimeout(() => {
      playSound('fire');
      haptic('fire');
    }, reducedMotion ? 0 : FLAME_START_MS);
    const done = setTimeout(() => setLit(true), FLAME_LIT_MS);
    roll.set(withDelay(ROLL_MS, withSpring(1, { damping: 18, stiffness: 170 })));
    bump.set(withDelay(ROLL_MS + 120, withSequence(withTiming(1.16, { duration: 140 }), withSpring(1, { damping: 9, stiffness: 200 }))));
    return () => {
      clearTimeout(start);
      clearTimeout(done);
    };
  }, [roll, bump, reducedMotion]);

  const oldNumber = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - roll.get() * 1.6), transform: [{ translateY: -roll.get() * NUMBER_HEIGHT * 0.7 }] }));
  const newNumber = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, roll.get())),
    transform: [{ translateY: (1 - roll.get()) * NUMBER_HEIGHT * 0.7 }, { scale: bump.get() }],
  }));

  const weekday = new Intl.DateTimeFormat(language, { weekday: 'narrow' });
  const week = Array.from({ length: WEEK }, (_, index) => {
    const day = addDays(today, index - (WEEK - 1));
    const state = day === today ? 'today' : days.includes(day) ? 'trained' : savedDays.includes(day) ? 'saved' : 'missed';
    return { day, state, letter: weekday.format(new Date(`${day}T12:00:00`)) } as const;
  });
  const ink = scheme === 'dark' ? colors.background : colors.card;
  // On a short screen the flame gives up some room
  const flameSize = height < 700 ? FLAME_SIZE * 0.78 : FLAME_SIZE;

  return (
    <View style={styles.backdrop} accessibilityViewIsModal>
      <Animated.View entering={FadeInDown.springify().damping(16)} style={[styles.window, { backgroundColor: colors.card, borderColor: `${tint}88` }]}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <StreakFlame size={flameSize} tint={tint} />
        </View>

        <View accessible accessibilityRole="header" accessibilityLabel={`${format.format(streak)} ${t.home.streak(streak)}`} style={styles.count}>
          <View style={styles.number}>
            {/* Takes the room of the number; the two that roll are over it */}
            <AppText variant="display" style={[styles.digits, styles.hidden]}>
              {format.format(streak)}
            </AppText>
            <Animated.View style={[styles.rolling, oldNumber]}>
              <AppText variant="display" color="textMuted" style={styles.digits}>
                {format.format(before.streak)}
              </AppText>
            </Animated.View>
            <Animated.View style={[styles.rolling, newNumber]}>
              <AppText variant="display" style={[styles.digits, { color: tint }]}>
                {format.format(streak)}
              </AppText>
            </Animated.View>
          </View>
          <AppText variant="title">{t.home.streak(streak)}</AppText>
        </View>

        <View style={styles.week} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {week.map(({ day, state, letter }) => (
            <View key={day} style={styles.day}>
              <AppText fixed variant="caption" color={state === 'today' ? 'text' : 'textMuted'}>
                {letter.toUpperCase()}
              </AppText>
              <View
                style={[
                  styles.dot,
                  { backgroundColor: colors.cardMuted, borderColor: colors.border },
                  state === 'trained' && { backgroundColor: tint, borderColor: tint },
                  state === 'saved' && { backgroundColor: colors.primarySoft, borderColor: colors.primary },
                  state === 'today' && { borderColor: tint },
                ]}>
                {state === 'trained' ? <SymbolView name={CHECK} size={iconSize.sm - 2} tintColor={ink} accessible={false} /> : null}
                {state === 'saved' ? <SymbolView name={SHIELD} size={iconSize.sm - 2} tintColor={colors.primaryStrong} accessible={false} /> : null}
                {state === 'today' ? <TodayDot tint={tint} ink={ink} /> : null}
              </View>
            </View>
          ))}
        </View>

        <AppText color="textMuted" style={styles.centered}>
          {text}
        </AppText>
        <View style={styles.action}>
          <Button label={t.streakCelebration.close} onPress={onClose} />
        </View>
      </Animated.View>
      {special && lit ? <Confetti /> : null}
    </View>
  );
}

/** Today in the week: fills with a jump, last of all. */
function TodayDot({ tint, ink }: { tint: string; ink: string }) {
  const scale = useSharedValue(0);
  useEffect(() => {
    scale.set(withDelay(TODAY_MS, withSpring(1, { damping: 8, stiffness: 210 })));
  }, [scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Animated.View style={[styles.today, { backgroundColor: tint }, style]}>
      <SymbolView name={CHECK} size={iconSize.sm - 2} tintColor={ink} accessible={false} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, backgroundColor: 'rgba(0, 0, 0, 0.6)' },
  window: {
    alignSelf: 'stretch',
    maxWidth: 420,
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg + spacing.xs,
    borderWidth: 2,
  },
  count: { alignItems: 'center' },
  number: { height: NUMBER_HEIGHT, justifyContent: 'center' },
  digits: { fontSize: 56, lineHeight: NUMBER_HEIGHT, textAlign: 'center', fontVariant: ['tabular-nums'] },
  rolling: { position: 'absolute', left: -spacing.xl, right: -spacing.xl },
  hidden: { opacity: 0 },
  week: { flexDirection: 'row', alignSelf: 'stretch', gap: spacing.xs },
  day: { flex: 1, alignItems: 'center', gap: spacing.xs },
  dot: { width: '100%', maxWidth: 32, aspectRatio: 1, borderRadius: radius.pill, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  today: { position: 'absolute', top: -1.5, left: -1.5, right: -1.5, bottom: -1.5, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  centered: { textAlign: 'center' },
  action: { alignSelf: 'stretch' },
});
