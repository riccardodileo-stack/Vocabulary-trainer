// The end of a training round, the same for the written quiz (app/quiz.tsx) and the multiple
// choice (app/choice.tsx): how it went (OutcomeCard, confetti for the good ones), what was gained
// (TrainingGains), the two main actions, the mistakes, and small at the bottom the rest.
// The offer of the reminder (once, after a complete round) is a window of its own, after the ones of the
// streak and medals.

import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SymbolView } from '@/components/SymbolView';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Confetti } from '@/components/Confetti';
import { ContentReportSheet } from '@/components/ContentReportSheet';
import { OutcomeCard } from '@/components/OutcomeCard';
import { ProgressBar } from '@/components/ProgressBar';
import { ReminderOffer } from '@/components/ReminderOffer';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { TrainingGains } from '@/components/TrainingGains';
import type { ContentItem } from '@/domain/contentReport';
import { dayKey } from '@/domain/dates';
import { celebrates, trainingOutcome, trainingPose } from '@/domain/outcome';
import type { ContentReport } from '@/hooks/useContentReport';
import type { Word } from '@/domain/word';
import { useT } from '@/i18n';
import { useActivityStore } from '@/store/activityStore';
import { radius, spacing, useTheme } from '@/theme';

/** A wrong answer as listed: what was asked → the right answer, and what was given. */
export type TrainingMistake = {
  key: string;
  text: string;
  given: string;
  /** The answer is another right translation (written quiz): offered here too, if not accepted yet. */
  synonym?: string;
  onAcceptSynonym?: () => void;
};

/** Closes an exercise: back to where it was opened (Train when there is nothing to go back to). */
export function closeTraining() {
  if (router.canGoBack()) router.back();
  else router.replace('/train');
}

type Props = {
  total: number;
  /** Ended before the last question: today doesn't count for the streak yet. */
  incomplete?: boolean;
  mistakes: TrainingMistake[];
  /** Asks the mistakes once more; missing when it was already done. */
  onReviewMistakes?: () => void;
  /** Missing when there is nothing left to ask with these options. */
  onAgain?: () => void;
  /** The words of the round as they were before it; missing for practice, which moves nothing. */
  wordsBefore?: Word[];
  report: ContentReport;
  /** Every word of the round, for "Report a problem" (the wrong ones are listed first). */
  roundItems: () => ContentItem[];
};

export function TrainingResults({ total, incomplete, mistakes, onReviewMistakes, onAgain, wordsBefore, report, roundItems }: Props) {
  const t = useT();
  const { colors } = useTheme();
  const correct = total - mistakes.length;
  const outcome = trainingOutcome(correct, total);
  const trainedToday = useActivityStore((state) => state.days.includes(dayKey()));
  const offersReview = mistakes.length > 0 && onReviewMistakes !== undefined;

  return (
    <>
      <Screen trackViewport>
        <OutcomeCard
          outcome={outcome}
          scene={trainingPose(correct, total)}
          title={t.outcome[outcome as 'perfect' | 'great' | 'ok' | 'review']}>
          <AppText variant="display">
            {correct} / {total}
          </AppText>
          <AppText color="textMuted">{t.quiz.score(correct, total)}</AppText>
          <View style={styles.fullWidth}>
            <ProgressBar progress={correct / total} />
          </View>
        </OutcomeCard>

        {wordsBefore ? <TrainingGains before={wordsBefore} /> : null}
        {incomplete && !trainedToday ? (
          <AppText variant="small" color="textMuted" style={styles.note}>
            {t.quiz.streakNeedsAll}
          </AppText>
        ) : null}

        {/* The two things to do next, before the list of the mistakes: no scrolling to leave */}
        {offersReview ? (
          <>
            <Button label={t.quiz.retryMistakes} onPress={onReviewMistakes} />
            <Button label={t.quiz.done} tone="secondary" onPress={closeTraining} />
          </>
        ) : (
          <>
            <Button label={t.quiz.done} onPress={closeTraining} />
            {onAgain ? <Button label={t.quiz.again} tone="secondary" onPress={onAgain} /> : null}
          </>
        )}

        <Section title={t.quiz.mistakes}>
          {mistakes.length === 0 ? (
            <Card style={[styles.perfectRow, { borderColor: colors.gold }]}>
              <View style={[styles.perfectBadge, { backgroundColor: colors.goldSoft }]}>
                <SymbolView
                  name={{ ios: 'star.fill', android: 'star', web: 'star' }}
                  size={22}
                  tintColor={colors.gold}
                  accessible={false}
                />
              </View>
              <View style={styles.perfectText}>
                <AppText variant="bodyBold">{t.quiz.perfect}</AppText>
                <AppText variant="small" color="textMuted">{t.quiz.perfectDetail}</AppText>
              </View>
            </Card>
          ) : (
            mistakes.map((mistake) => (
              <Card key={mistake.key}>
                <AppText variant="bodyBold">{mistake.text}</AppText>
                <AppText variant="small" color="textMuted">
                  {t.quiz.yourAnswer} {mistake.given.trim() || '–'}
                </AppText>
                {mistake.synonym && mistake.onAcceptSynonym ? (
                  <>
                    <AppText>{t.quiz.synonymOffer(mistake.synonym)}</AppText>
                    <Button label={t.quiz.synonymAccept} size="sm" tone="secondary" onPress={mistake.onAcceptSynonym} />
                  </>
                ) : null}
              </Card>
            ))
          )}
        </Section>

        <View style={styles.minor}>
          {offersReview && onAgain ? <Button label={t.quiz.again} size="sm" tone="secondary" onPress={onAgain} /> : null}
          <Button label={t.contentReport.button} size="sm" tone="warning" onPress={() => report.open(roundItems())} />
        </View>
        <ContentReportSheet items={report.items} onClose={report.close} onEdit={report.edit} />
      </Screen>
      {celebrates(outcome) ? <Confetti /> : null}
      {incomplete ? null : <ReminderOffer />}
    </>
  );
}

const styles = StyleSheet.create({
  perfectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  perfectBadge: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  perfectText: {
    flex: 1,
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  note: {
    textAlign: 'center',
  },
  minor: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.md,
  },
});
