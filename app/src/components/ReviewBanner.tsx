// Above the question while the mistakes are asked once more (hooks/useTrainingRound.ts): says
// what is happening, that it doesn't count, and lets the user skip it.

import { StyleSheet, View } from 'react-native';

import { useT } from '@/i18n';
import { radius, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';

export function ReviewBanner({ onSkip }: { onSkip: () => void }) {
  const t = useT();
  const { colors } = useTheme();
  return (
    <View style={[styles.banner, { backgroundColor: colors.warningSoft }]}>
      <View style={styles.text}>
        <AppText variant="bodyBold">{t.quiz.reviewTitle}</AppText>
        <AppText variant="small" color="textMuted">
          {t.quiz.reviewHint}
        </AppText>
      </View>
      <Button label={t.quiz.reviewSkip} size="sm" tone="secondary" onPress={onSkip} />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  text: { flex: 1 },
});
