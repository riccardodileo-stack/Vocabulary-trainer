// Full-screen "please wait" over the page while something is prepared on the server (e.g. a
// new challenge or round): the page can't be touched and it's clear the app isn't stuck.

import { ActivityIndicator, Modal, StyleSheet, View } from 'react-native';

import { radius, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';

export function LoadingOverlay({ visible, label }: { visible: boolean; label: string }) {
  const { colors } = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={() => undefined}>
      <View style={styles.backdrop} accessibilityViewIsModal>
        <View style={[styles.box, { backgroundColor: colors.card }]} accessibilityLiveRegion="polite">
          <ActivityIndicator size="large" color={colors.primary} />
          <AppText style={styles.label}>{label}</AppText>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0, 0, 0, 0.4)' },
  box: { minWidth: 200, maxWidth: 280, alignItems: 'center', gap: spacing.md, padding: spacing.xl, borderRadius: radius.lg },
  label: { textAlign: 'center' },
});
