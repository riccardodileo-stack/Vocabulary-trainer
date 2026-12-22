// What a training was worth, on its end screen: the words that moved up, those just learned and
// where today's goal is. Only what there is to say: no zeros.

import { StyleSheet, View } from 'react-native';

import { dailyReview, trainingGains } from '@/domain/review';
import type { Word } from '@/domain/word';
import { useT } from '@/i18n';
import { useActivePair, useSettingsStore } from '@/store/settingsStore';
import { useWordsOfPair } from '@/store/wordStore';
import { radius, spacing, useTheme, type ThemeColors } from '@/theme';

import { AppText } from './AppText';

export function TrainingGains({ before }: { before: Word[] }) {
  const t = useT();
  const { colors } = useTheme();
  const words = useWordsOfPair(useActivePair());
  const goal = useSettingsStore((state) => state.dailyGoal);
  const { advanced, learned } = trainingGains(before, words);
  const review = dailyReview(words, goal);

  const gains: { value: string; label: string; color: keyof ThemeColors }[] = [];
  if (advanced > 0) gains.push({ value: String(advanced), label: t.quiz.advanced(advanced), color: 'primaryStrong' });
  if (learned > 0) gains.push({ value: String(learned), label: t.quiz.learned(learned), color: 'homeLearned' });
  if (review.target > 0) {
    gains.push({ value: `${Math.min(review.done, review.target)}/${review.target}`, label: t.quiz.goalToday, color: 'text' });
  }
  if (gains.length === 0) return null;

  return (
    <View style={styles.row}>
      {gains.map((gain) => (
        <View
          key={gain.label}
          accessible
          accessibilityLabel={`${gain.value} ${gain.label}`}
          style={[styles.tile, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <AppText variant="title" color={gain.color}>
            {gain.value}
          </AppText>
          <AppText variant="small" color="textMuted" style={styles.label}>
            {gain.label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  tile: {
    flex: 1,
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
  },
  label: { textAlign: 'center' },
});
