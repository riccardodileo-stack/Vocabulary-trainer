// Question 3: the level (the one of the words of the day, changed later in Languages).

import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { OnboardingFrame } from '@/components/OnboardingFrame';
import type { DailyLevel } from '@/domain/dailyWords';
import { useT } from '@/i18n';
import { useSettingsStore } from '@/store/settingsStore';
import { radius, spacing, useTheme } from '@/theme';

const LEVELS: DailyLevel[] = ['beginner', 'intermediate', 'advanced', 'all'];

export default function OnboardingLevel() {
  const t = useT();
  const { colors } = useTheme();
  const level = useSettingsStore((state) => state.dailyLevel);
  const setDailyLevel = useSettingsStore((state) => state.setDailyLevel);

  return (
    <OnboardingFrame step={3} title={t.onboarding.levelTitle} hint={t.onboarding.levelHint} onContinue={() => router.push('/onboarding/topics')}>
      <View style={styles.list}>
        {LEVELS.map((option) => {
          const selected = option === level;
          return (
            <Pressable
              key={option}
              onPress={() => setDailyLevel(option)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={({ pressed }) => [
                styles.card,
                {
                  backgroundColor: selected ? colors.primarySoft : colors.card,
                  borderColor: selected ? colors.primary : colors.border,
                },
                pressed && styles.pressed,
              ]}>
              <AppText variant="bodyBold" color={selected ? 'primaryStrong' : 'text'}>
                {t.onboarding.levels[option].title}
              </AppText>
              <AppText variant="small" color="textMuted">
                {t.onboarding.levels[option].body}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  card: {
    gap: 2,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1.5,
  },
  pressed: { opacity: 0.7 },
});
