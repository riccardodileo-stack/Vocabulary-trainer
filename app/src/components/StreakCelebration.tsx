// The window of the streak, the first quiz completed every day: the flame catches fire, the
// days go from yesterday's number to today's and today lights up in the week. Rendered once by the
// root layout, like the medals' one; it waits for the end of the quiz (hooks/useCelebrationTurn.ts)
// and the medals wait for it. After 7, 14, 30 (and every 30), 100 and 365 days the same fire goes on
// with more and more flares (domain/streakParty.ts, components/StreakParty.tsx). With "reduce motion" on everything is simply there.

import { useEffect, useRef } from 'react';
import { Modal, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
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
import { isFullWeek, partyLevel, streakParty } from '@/domain/streakParty';
import { useCelebrationTurn } from '@/hooks/useCelebrationTurn';
import { useT, useUiLanguage } from '@/i18n';
import { haptic } from '@/services/haptics';
import { playSound, preparePartySound, type PreparedSound } from '@/services/sounds';
import { useActivityStore, useStreakStatus } from '@/store/activityStore';
import { useCelebrationStore } from '@/store/celebrationStore';
import { iconSize, radius, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { Confetti } from './Confetti';
import { streakAppearance } from './ProfileVisuals';
import { FLAME_START_MS, flareAt, StreakFlame } from './StreakFlame';
import { After, FireFloor, Fireworks, Flash } from './StreakParty';
import { SymbolView } from './SymbolView';
import { windowEntrance } from './windowEntrance';

const WEEK = 7;
const FLAME_SIZE = 140;
const NUMBER_HEIGHT = 64;
/** The number rolls just after the last flare (the flame lit, on a usual day), then today lights up. */
const ROLL_AFTER_MS = 150;
const TODAY_AFTER_MS = 650;
const CONFETTI_WAVE_MS = 1500;

const CHECK = { ios: 'checkmark', android: 'check', web: 'check' } as const;
const SHIELD = { ios: 'checkmark.shield.fill', android: 'verified_user', web: 'verified_user' } as const;

export function StreakCelebration() {
  const waiting = useCelebrationStore((state) => state.streakDay);
  const open = useCelebrationTurn(waiting);
  const preview = useCelebrationStore((state) => state.streakPreview);
  const { streak } = useStreakStatus();
  const party = waiting ? streakParty(preview ?? streak) : null;
  // The sound of a milestone is loaded while the window waits for its turn
  const sound = useRef<PreparedSound | null>(null);
  useEffect(() => {
    if (!party) return;
    const prepared = preparePartySound(party);
    sound.current = prepared;
    return () => {
      sound.current = null;
      prepared.release();
    };
  }, [party]);
  const close = () => useCelebrationStore.getState().streakSeen();

  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      {open ? <StreakWindow preview={preview} playParty={() => sound.current?.play() ?? false} onClose={close} /> : null}
    </Modal>
  );
}

type WindowProps = {
  preview: number | null;
  /** False when the sound of the milestone isn't there: the usual fire is heard. */
  playParty: () => boolean;
  onClose: () => void;
};

function StreakWindow({ preview, playParty, onClose }: WindowProps) {
  const t = useT();
  const language = useUiLanguage();
  const format = new Intl.NumberFormat(language);
  const { colors, scheme } = useTheme();
  const { height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const status = useStreakStatus();
  const { saves, savedDays } = status;
  const streak = preview ?? status.streak;
  const days = useActivityStore((state) => state.days);
  const bonusDays = useActivityStore((state) => state.bonusSaveDays);
  const today = dayKey();
  const before = streakStatus(days.filter((day) => day !== today), today, bonusDays);
  const streakBefore = preview ? preview - 1 : before.streak;
  const party = streakParty(streak);
  const level = partyLevel(party);
  const partyText = party ? t.streakCelebration.party[party] : null;
  // A year burns in gold
  const tint = party === 'year' ? colors.gold : streakAppearance(streak, colors).tint;
  // The other colour of its fire: always one that stands out on the first
  const second = party === 'year' ? colors.homeStreak100 : party === 'week' && scheme === 'dark' ? colors.homeStreak10 : colors.gold;
  const saveText = saves > before.saves ? t.streakCelebration.save : null;
  const text = partyText
    ? [partyText.text(streak), saveText].filter(Boolean).join(' ')
    : streak <= 1
      ? t.streakCelebration.first
      : (saveText ?? t.streakCelebration.goOn);
  const lastFlare = reducedMotion ? 0 : flareAt(level);
  const rollAt = lastFlare + ROLL_AFTER_MS;

  const roll = useSharedValue(0);
  const bump = useSharedValue(1);
  const title = useSharedValue(0);
  const kick = useSharedValue(0);
  const start = useRef({ party, playParty });

  useEffect(() => {
    // Sound and vibration grow with the flame (they are made to its times)
    const { party: today, playParty: play } = start.current;
    const timer = setTimeout(() => {
      if (!today || !play()) playSound('fire');
      haptic(today ?? 'fire');
    }, reducedMotion ? 0 : FLAME_START_MS);
    roll.set(withDelay(rollAt, withSpring(1, { damping: 18, stiffness: 170 })));
    bump.set(withDelay(rollAt + 120, withSequence(withTiming(1.16, { duration: 140 }), withSpring(1, { damping: 9, stiffness: 200 }))));
    title.set(withDelay(lastFlare, withSpring(1, { damping: 9, stiffness: 190 })));
    // The window feels every flare
    if (level > 0) {
      const kicks = Array.from({ length: level }, (_, index) => {
        const wait = index === 0 ? flareAt(1) : flareAt(index + 1) - flareAt(index) - KICK_MS;
        return [withDelay(wait, withTiming(index + 1, { duration: KICK_MS * 0.25 })), withTiming(0, { duration: KICK_MS * 0.75 })];
      }).flat();
      kick.set(withSequence(...kicks));
    }
    return () => clearTimeout(timer);
  }, [roll, bump, title, kick, reducedMotion, rollAt, lastFlare, level]);
  // The springs swing below 1: the opacity gets there early and stays, or it would blink at every swing
  const titleStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, title.get() * 4), transform: [{ scale: 0.6 + title.get() * 0.4 }] }));
  const kicked = useAnimatedStyle(() => ({ transform: [{ scale: 1 + kick.get() * 0.009 }] }));

  const oldNumber = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - roll.get() * 1.6), transform: [{ translateY: -roll.get() * NUMBER_HEIGHT * 0.7 }] }));
  const newNumber = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, roll.get() * 2)),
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
  const flameSize = height < 700 ? FLAME_SIZE * (level > 0 ? 0.68 : 0.78) : FLAME_SIZE;

  return (
    <View style={styles.backdrop} accessibilityViewIsModal>
      {level >= 3 ? <FireFloor at={reducedMotion ? 0 : flareAt(3)} tint={tint} second={second} /> : null}
      <Animated.View entering={windowEntrance} style={styles.wide}>
        <Animated.View style={[styles.window, { backgroundColor: colors.card, borderColor: level > 0 ? tint : `${tint}88` }, kicked]}>
          {partyText ? (
            <Animated.View style={titleStyle}>
              <AppText variant="hero" accessibilityRole="header" style={[styles.centered, { color: tint }]}>
                {partyText.title(streak)}
              </AppText>
            </Animated.View>
          ) : null}
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <StreakFlame size={flameSize} tint={tint} second={second} level={level} />
          </View>

          <View accessible accessibilityRole="header" accessibilityLabel={`${format.format(streak)} ${t.home.streak(streak)}`} style={styles.count}>
            <View style={styles.number}>
              {/* Takes the room of the number; the two that roll are over it */}
              <AppText variant="display" style={[styles.digits, styles.hidden]}>
                {format.format(streak)}
              </AppText>
              <Animated.View style={[styles.rolling, oldNumber]}>
                <AppText variant="display" color="textMuted" style={styles.digits}>
                  {format.format(streakBefore)}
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
                  {state === 'today' ? <TodayDot tint={tint} ink={ink} delay={rollAt + TODAY_AFTER_MS} /> : null}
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
      </Animated.View>
      {level >= 5 ? <Flash at={lastFlare} /> : null}
      {level >= 4 ? <Fireworks at={lastFlare + 250} many={level >= 5} /> : null}
      {/* A full week: confetti too. More of them on the milestones, three showers for a year */}
      {isFullWeek(streak) || level > 0 ? (
        <After at={lastFlare}>
          <Confetti pieces={36 + level * 12} />
        </After>
      ) : null}
      {level >= 5
        ? [1, 2].map((wave) => (
            <After key={wave} at={lastFlare + wave * CONFETTI_WAVE_MS}>
              <Confetti />
            </After>
          ))
        : null}
    </View>
  );
}

/** From a push of the window to when it is still again. */
const KICK_MS = 420;

/** Today in the week: fills with a jump, last of all. */
function TodayDot({ tint, ink, delay }: { tint: string; ink: string; delay: number }) {
  const scale = useSharedValue(0);
  useEffect(() => {
    scale.set(withDelay(delay, withSpring(1, { damping: 8, stiffness: 210 })));
  }, [scale, delay]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Animated.View style={[styles.today, { backgroundColor: tint }, style]}>
      <SymbolView name={CHECK} size={iconSize.sm - 2} tintColor={ink} accessible={false} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, backgroundColor: 'rgba(0, 0, 0, 0.6)' },
  wide: { alignSelf: 'stretch', alignItems: 'center' },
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
