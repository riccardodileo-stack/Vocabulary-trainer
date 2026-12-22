// The end of a training round, the same for the written quiz (app/quiz.tsx) and the multiple
// choice (app/choice.tsx): how it went (OutcomeCard, confetti for the good ones), the mistakes,
// "Retry the mistakes", "Again", "Done" and "Report a problem" about any word of the round.

import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Confetti } from '@/components/Confetti';
import { ContentReportSheet } from '@/components/ContentReportSheet';
import { OutcomeCard } from '@/components/OutcomeCard';
import { ProgressBar } from '@/components/ProgressBar';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import type { ContentItem } from '@/domain/contentReport';
import { celebrates, trainingOutcome } from '@/domain/outcome';
import type { ContentReport } from '@/hooks/useContentReport';
import { useT } from '@/i18n';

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
  mistakes: TrainingMistake[];
  onRetryMistakes: () => void;
  onAgain: () => void;
  report: ContentReport;
  /** Every word of the round, for "Report a problem" (the wrong ones are listed first). */
  roundItems: () => ContentItem[];
};

export function TrainingResults({ total, mistakes, onRetryMistakes, onAgain, report, roundItems }: Props) {
  const t = useT();
  const correct = total - mistakes.length;
  const outcome = trainingOutcome(correct, total);

  return (
    <>
      <Screen>
        <OutcomeCard outcome={outcome} title={t.outcome[outcome as 'perfect' | 'great' | 'ok' | 'review']}>
          <AppText variant="display">
            {correct} / {total}
          </AppText>
          <AppText color="textMuted">{t.quiz.score(correct, total)}</AppText>
          <View style={styles.fullWidth}>
            <ProgressBar progress={correct / total} />
          </View>
        </OutcomeCard>

        <Section title={t.quiz.mistakes}>
          {mistakes.length === 0 ? (
            <Card>
              <AppText>{t.quiz.perfect}</AppText>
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

        {mistakes.length > 0 ? <Button label={t.quiz.retryMistakes} onPress={onRetryMistakes} /> : null}
        <Button label={t.quiz.again} tone={mistakes.length > 0 ? 'secondary' : 'primary'} onPress={onAgain} />
        <Button label={t.quiz.done} tone="secondary" onPress={closeTraining} />
        <Button label={t.contentReport.button} tone="warning" onPress={() => report.open(roundItems())} />
        <ContentReportSheet items={report.items} onClose={report.close} onEdit={report.edit} />
      </Screen>
      {celebrates(outcome) ? <Confetti /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  fullWidth: {
    alignSelf: 'stretch',
  },
});
