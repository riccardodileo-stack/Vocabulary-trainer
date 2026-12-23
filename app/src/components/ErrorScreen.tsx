// Shown instead of a white page (or a closed app) when a screen breaks: app/_layout.tsx exports
// it as ErrorBoundary, so it covers every screen. The error is sent to the team
// (services/errorReports.ts). Made of few simple pieces: it must work when others don't.

import { router, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { GorichecoPicture } from '@/components/goricheco/GorichecoPicture';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { useT } from '@/i18n';
import { captureError } from '@/services/errorReports';
import { spacing, useTheme } from '@/theme';

export function ErrorScreen({ error, retry }: ErrorBoundaryProps) {
  const t = useT();
  const { colors } = useTheme();

  useEffect(() => {
    // The app may break before the first page: the logo would stay forever
    SplashScreen.hideAsync().catch(() => undefined);
    captureError(error, true);
  }, [error]);

  const goHome = () => {
    try {
      router.dismissTo('/');
    } catch {
      // The navigation itself is broken: just try again
    }
    retry();
  };

  return (
    <View style={[styles.page, { backgroundColor: colors.background }]}>
      <View style={styles.mascot}>
        <GorichecoPicture scene="sconfitta-assoluta" />
      </View>
      <AppText variant="title" style={styles.centered} accessibilityRole="header">
        {t.errorScreen.title}
      </AppText>
      <AppText color="textMuted" style={styles.centered}>
        {t.errorScreen.text}
      </AppText>
      <View style={styles.buttons}>
        <Button label={t.errorScreen.retry} onPress={() => retry()} />
        <Button label={t.errorScreen.home} tone="secondary" onPress={goHome} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
  centered: { textAlign: 'center' },
  buttons: { gap: spacing.sm, marginTop: spacing.lg },
  mascot: { width: 112, height: 96, alignSelf: 'center' },
});
