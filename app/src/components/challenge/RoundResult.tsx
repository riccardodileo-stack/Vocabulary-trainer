// The end of a challenge round (app/challenge/play.tsx): how it went against the other player
// (OutcomeCard, confetti if won), the words of the round with "Add to my words" for those missed,
// "Back to the challenge" and "Report a problem".

import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ChallengeSymbol } from '@/components/ChallengeParts';
import { Confetti } from '@/components/Confetti';
import { OutcomeCard } from '@/components/OutcomeCard';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { formatRoundTime, roundWinner, type PlayQuestion } from '@/domain/challenge';
import type { LanguageCode } from '@/domain/languages';
import { celebrates, challengeOutcome } from '@/domain/outcome';
import { useDisplayCase } from '@/hooks/useDisplayCase';
import { useT } from '@/i18n';
import { spacing, useTheme } from '@/theme';

export type RoundScore = { correct: number; timeMs: number; theirs: { correct: number; timeMs: number } | null };

type Props = {
  result: RoundScore;
  questions: PlayQuestion[];
  answers: { correct: boolean; given: string }[];
  /** The language of the asked words. */
  source: LanguageCode;
  /** "Add to my words" shown for this missed word (not already in the vocabulary, not added). */
  canAdd: (item: PlayQuestion) => boolean;
  isAdded: (item: PlayQuestion) => boolean;
  onAdd: (item: PlayQuestion) => void;
  onBack: () => void;
  onReport: () => void;
  /** The report sheet, rendered inside the page. */
  children?: React.ReactNode;
};

export function RoundResult({ result, questions, answers, source, canAdd, isAdded, onAdd, onBack, onReport, children }: Props) {
  const t = useT();
  const { colors } = useTheme();
  const show = useDisplayCase();
  const winner = result.theirs ? roundWinner(result, result.theirs) : undefined;
  const outcome = challengeOutcome(winner);
  const missed = questions.filter((item, i) => !answers[i]?.correct);

  return (
    <>
      <Screen trackViewport>
        <OutcomeCard
          outcome={outcome}
          title={winner === 'me' ? t.challenges.roundWon : winner === 'them' ? t.challenges.roundLost : winner === null ? t.challenges.roundTie : undefined}>
          <AppText variant="display">
            {result.correct} / {questions.length}
          </AppText>
          <View style={styles.time}>
            <ChallengeSymbol name="timer" color="textMuted" />
            <AppText color="textMuted">{formatRoundTime(result.timeMs, t.common.decimal)}</AppText>
          </View>
          <AppText color="textMuted" style={styles.centered}>
            {result.theirs ? t.challenges.theirResult(result.theirs.correct, formatRoundTime(result.theirs.timeMs, t.common.decimal)) : t.challenges.waitTheirTurn}
          </AppText>
        </OutcomeCard>

        <Section title={t.challenges.wordsOfRound}>
          <Card style={styles.list}>
            {questions.map((item, i) => {
              const right = answers[i]?.correct;
              return (
                <View
                  key={`${item.prompt}-${i}`}
                  style={[styles.wordRow, i > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
                  <ChallengeSymbol name={right ? 'right' : 'wrong'} size={22} color={right ? 'primary' : 'danger'} />
                  <View style={styles.flex}>
                    <AppText variant="bodyBold">{show(item.prompt, source)}</AppText>
                    <AppText variant="small" color="textMuted">
                      {show(item.correctText, item.answerLanguage)}
                      {!right && answers[i]?.given ? ` · ${t.quiz.yourAnswer} ${answers[i].given}` : ''}
                    </AppText>
                  </View>
                  {!right && canAdd(item) ? <Button label={t.challenges.addWord} size="sm" tone="secondary" onPress={() => onAdd(item)} /> : null}
                  {isAdded(item) ? (
                    <AppText variant="small" color="primary">
                      {t.challenges.added}
                    </AppText>
                  ) : null}
                </View>
              );
            })}
          </Card>
          {missed.length > 0 ? (
            <AppText variant="small" color="textMuted">
              {t.challenges.addHint}
            </AppText>
          ) : null}
        </Section>

        <Button label={t.challenges.backToChallenge} onPress={onBack} />
        <Button label={t.contentReport.button} tone="warning" onPress={onReport} />
        {children}
      </Screen>
      {celebrates(outcome) ? <Confetti /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  centered: { textAlign: 'center' },
  time: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  list: { paddingVertical: 0 },
  wordRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
});
