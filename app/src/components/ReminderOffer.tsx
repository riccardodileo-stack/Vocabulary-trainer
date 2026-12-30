// "Shall I remind you tomorrow?", at the end of a training: the moment the user has just seen
// what the reminder is for. A window of ours over the end screen, last of all: after the streak
// and the medals. Once only, and never when it is already on: later it can be turned on in Settings.
// The permission of the phone is asked only after "Yes"; how it went is said in the same window.

import { useEffect, useState } from 'react';
import { Modal, Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useCelebrationTurn } from '@/hooks/useCelebrationTurn';
import { useT } from '@/i18n';
import { haptic } from '@/services/haptics';
import { ensureNotificationPermission, formatTime } from '@/services/reminders';
import { useCelebrationStore } from '@/store/celebrationStore';
import { useSettingsStore } from '@/store/settingsStore';
import { radius, spacing, useTheme } from '@/theme';
import { GorichecoPose } from '@/components/goricheco/GorichecoPose';
import { AppText } from './AppText';
import { Button } from './Button';
import { SymbolView } from './SymbolView';
import { windowEntrance } from './windowEntrance';

const BELL = { ios: 'bell.fill', android: 'notifications', web: 'notifications' } as const;
const CHECK = { ios: 'checkmark', android: 'check', web: 'check' } as const;
const EMBLEM_SIZE = 96;

type Step = 'ask' | 'done' | 'denied';

export function ReminderOffer() {
  const [wanted, setWanted] = useState(() => {
    const { reminderEnabled, reminderOffered } = useSettingsStore.getState();
    return Platform.OS !== 'web' && !reminderEnabled && !reminderOffered;
  });
  const celebrating = useCelebrationStore((state) => state.streakDay || state.medals.length > 0);
  const open = useCelebrationTurn(wanted && !celebrating);

  const close = () => {
    useSettingsStore.getState().setReminderOffered();
    setWanted(false);
  };

  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      {open ? <OfferWindow onClose={close} /> : null}
    </Modal>
  );
}

function OfferWindow({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { colors } = useTheme();
  const time = formatTime(useSettingsStore((state) => state.reminderTime));
  const [step, setStep] = useState<Step>('ask');
  const [asking, setAsking] = useState(false);

  const accept = async () => {
    setAsking(true);
    const granted = await ensureNotificationPermission(t.reminder.channel).catch(() => false);
    const settings = useSettingsStore.getState();
    settings.setReminderOffered();
    if (granted) {
      settings.setReminderEnabled(true);
      haptic('success');
    }
    setStep(granted ? 'done' : 'denied');
  };

  const title = { ask: t.reminderOffer.title, done: t.reminderOffer.doneTitle, denied: t.reminderOffer.deniedTitle }[step];
  const body = { ask: t.reminderOffer.body(time), done: t.reminderOffer.done(time), denied: t.settings.notificationsDenied }[step];

  return (
    <View style={styles.backdrop} accessibilityViewIsModal>
      <Animated.View entering={windowEntrance} style={[styles.window, { backgroundColor: colors.card, borderColor: `${colors.primary}88` }]}>
        {step === 'ask' ? (
          <GorichecoPose scene="serie-a-rischio" />
        ) : (
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Bell key={step === 'done' ? 'done' : 'ask'} done={step === 'done'} />
          </View>
        )}
        <Animated.View key={step} entering={FadeIn.duration(220)} style={styles.texts}>
          <AppText variant="title" accessibilityRole="header" style={styles.centered}>
            {title}
          </AppText>
          <AppText color="textMuted" style={styles.centered}>
            {body}
          </AppText>
        </Animated.View>
        <View style={styles.actions}>
          {step === 'ask' ? (
            <>
              <Button label={t.reminderOffer.yes} onPress={accept} disabled={asking} />
              <Button label={t.reminderOffer.no} tone="secondary" onPress={onClose} disabled={asking} />
            </>
          ) : (
            <Button label={t.reminderOffer.close} onPress={onClose} />
          )}
        </View>
      </Animated.View>
    </View>
  );
}

/** The bell rings twice; once the reminder is on, a tick takes its place. */
function Bell({ done }: { done: boolean }) {
  const { colors } = useTheme();
  const pop = useSharedValue(0.5);
  const swing = useSharedValue(0);
  useEffect(() => {
    pop.set(withSpring(1, { damping: 10, stiffness: 180 }));
    if (done) return;
    const ring = [16, -14, 11, -8, 4, 0].map((angle) => withTiming(angle, { duration: 95, easing: Easing.inOut(Easing.sin) }));
    swing.set(withDelay(450, withRepeat(withSequence(...ring, withDelay(700, withTiming(0, { duration: 1 }))), 2)));
  }, [pop, swing, done]);
  const disc = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));
  const bell = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.get()}deg` }] }));
  return (
    <Animated.View style={[styles.emblem, { backgroundColor: colors.primarySoft }, disc]}>
      <Animated.View style={[{ transformOrigin: 'top' }, bell]}>
        <SymbolView name={done ? CHECK : BELL} size={EMBLEM_SIZE * 0.52} tintColor={colors.primaryStrong} accessible={false} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, backgroundColor: 'rgba(0, 0, 0, 0.6)' },
  window: {
    alignSelf: 'stretch',
    maxWidth: 420,
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.lg,
    paddingTop: spacing.xl,
    borderRadius: radius.lg + spacing.xs,
    borderWidth: 2,
  },
  emblem: { width: EMBLEM_SIZE, height: EMBLEM_SIZE, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  texts: { alignSelf: 'stretch', gap: spacing.sm },
  centered: { textAlign: 'center' },
  actions: { alignSelf: 'stretch', gap: spacing.sm },
});
