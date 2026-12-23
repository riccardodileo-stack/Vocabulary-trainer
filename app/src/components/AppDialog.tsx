// The window of the messages on Android (services/dialog.ts): the same on every phone.

import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';

import { useDialogStore, type DialogButton } from '@/services/dialog';
import { motion, radius, spacing, touchTarget, useTheme } from '@/theme';

import { AppText } from './AppText';

/** Two short labels fit side by side; longer ones, or more than two, go one above the other. */
const SHORT_LABEL = 11;

export function AppDialog() {
  const { colors } = useTheme();
  const dialog = useDialogStore((state) => state.queue[0]);

  if (!dialog) return null;
  const { id, title, message, buttons } = dialog;

  const press = (button?: DialogButton) => {
    useDialogStore.getState().close(id);
    button?.onPress?.();
  };
  const cancel = buttons.find((button) => button.style === 'cancel');
  const side = buttons.length === 2 && buttons.every((button) => button.text.length <= SHORT_LABEL);
  // One above the other "Cancel" is the last, side by side the first
  const ordered = side ? buttons : [...buttons.filter((button) => button !== cancel), ...(cancel ? [cancel] : [])];

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      // The back button chooses "Cancel", or the only button there is
      onRequestClose={() => {
        if (cancel || buttons.length === 1) press(cancel ?? buttons[0]);
      }}>
      <Animated.View key={id} entering={FadeIn.duration(motion.fast)} style={styles.shade}>
        <Animated.View
          entering={ZoomIn.duration(motion.fast).withInitialValues({ transform: [{ scale: 0.92 }] })}
          accessibilityViewIsModal
          style={[styles.window, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <AppText variant="large" accessibilityRole="header" style={styles.title}>
            {title}
          </AppText>
          {message ? (
            <AppText variant="small" color="textMuted" style={styles.message}>
              {message}
            </AppText>
          ) : null}
          <View style={[styles.buttons, side && styles.side]}>
            {ordered.map((button) => {
              const danger = button.style === 'destructive';
              const quiet = button.style === 'cancel';
              return (
                <Pressable
                  key={button.text}
                  onPress={() => press(button)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.button,
                    side && styles.half,
                    { backgroundColor: quiet ? colors.cardMuted : danger ? colors.dangerSoft : colors.primarySoft },
                    pressed && styles.pressed,
                  ]}>
                  <AppText variant="bodyBold" color={quiet ? 'text' : danger ? 'danger' : 'primaryStrong'} style={styles.label}>
                    {button.text}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  shade: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, backgroundColor: 'rgba(0, 0, 0, 0.45)' },
  window: { width: '100%', maxWidth: 320, borderRadius: 28, borderWidth: StyleSheet.hairlineWidth, padding: spacing.lg, gap: spacing.sm },
  title: { textAlign: 'center', fontWeight: '700', paddingTop: spacing.xs },
  message: { textAlign: 'center' },
  buttons: { gap: spacing.sm, paddingTop: spacing.sm },
  side: { flexDirection: 'row' },
  button: { minHeight: touchTarget + 2, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  half: { flex: 1 },
  label: { textAlign: 'center' },
  pressed: { opacity: 0.6 },
});
