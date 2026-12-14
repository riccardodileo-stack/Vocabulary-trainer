// First screen of the app: Goricheco says hello and explains what comes next.

import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { GorichecoPose } from '@/components/goricheco/GorichecoPose';
import { Screen } from '@/components/Screen';
import { useT } from '@/i18n';
import { useOnboardingStore } from '@/store/onboardingStore';
import { spacing } from '@/theme';

export default function OnboardingHello() {
  const t = useT();

  return (
    <Screen trackViewport contentContainerStyle={styles.container}>
      <View style={styles.hero}>
        <GorichecoPose scene="welcome" style={styles.mascot} />
        <AppText variant="hero" accessibilityRole="header" style={styles.centered}>
          {t.onboarding.heroTitle}
        </AppText>
        <AppText color="textMuted" style={styles.centered}>
          {t.onboarding.heroBody}
        </AppText>
      </View>
      <Button label={t.onboarding.start} onPress={() => router.push('/onboarding/learn')} />
      {/* Already has an account: straight to signing in (the questions can be changed later) */}
      <Button label={t.onboarding.haveAccount} tone="secondary" onPress={() => useOnboardingStore.getState().finishSetup()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
    paddingTop: spacing.xxl * 2,
  },
  hero: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  mascot: {
    width: 220,
    aspectRatio: 3 / 2,
  },
  centered: {
    textAlign: 'center',
  },
});
