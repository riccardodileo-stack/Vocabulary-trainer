// Frame of the first-launch questions (app/onboarding/): which step of how many, the question,
// a hint, the choices and "Continue" at the bottom.

import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ProgressBar } from '@/components/ProgressBar';
import { Screen } from '@/components/Screen';
import { useT } from '@/i18n';
import { spacing } from '@/theme';

/** The questions: language to learn, own language, level, topics, first words. */
export const ONBOARDING_STEPS = 5;

export function OnboardingFrame({
  step,
  title,
  hint,
  children,
  onContinue,
  continueLabel,
  continueDisabled = false,
  footer,
}: {
  /** 1..ONBOARDING_STEPS */
  step: number;
  title: string;
  hint?: string;
  children: ReactNode;
  onContinue?: () => void;
  continueLabel?: string;
  continueDisabled?: boolean;
  /** Instead of "Continue" (e.g. the buttons of the word cards). */
  footer?: ReactNode;
}) {
  const t = useT();

  return (
    <Screen contentContainerStyle={styles.container}>
      <View style={styles.progress}>
        <AppText variant="caption" color="textMuted">
          {t.onboarding.step(step, ONBOARDING_STEPS)}
        </AppText>
        <ProgressBar progress={step / ONBOARDING_STEPS} size="sm" accessibilityLabel={t.onboarding.step(step, ONBOARDING_STEPS)} />
      </View>
      <View style={styles.heading}>
        <AppText variant="title" accessibilityRole="header">
          {title}
        </AppText>
        {hint ? <AppText color="textMuted">{hint}</AppText> : null}
      </View>
      {children}
      {footer ?? (onContinue ? <Button label={continueLabel ?? t.onboarding.continue} onPress={onContinue} disabled={continueDisabled} /> : null)}
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  progress: {
    gap: spacing.xs,
  },
  heading: {
    gap: spacing.xs,
  },
});
