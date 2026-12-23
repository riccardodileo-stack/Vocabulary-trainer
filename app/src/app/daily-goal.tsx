// Sheet opened from the review card in Home: how many words to review in a day. Saved at once.

import { router } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { GoalPicker } from '@/components/GoalPicker';
import { useT } from '@/i18n';
import { spacing, useTheme } from '@/theme';

export default function DailyGoalSheet() {
  const t = useT();
  const { colors } = useTheme();
  return (
    <ScrollView
      nestedScrollEnabled
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      contentInsetAdjustmentBehavior="automatic">
      <AppText variant="title" accessibilityRole="header" style={styles.title}>
        {t.goal.title}
      </AppText>
      <GoalPicker />
      <Button label={t.settings.done} onPress={() => router.back()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.xl, gap: spacing.xl },
  title: { textAlign: 'center' },
});
