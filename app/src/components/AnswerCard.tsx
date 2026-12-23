// What appears after an answer, the same in the written quiz and in multiple choice: green when
// right, orange when almost, red when wrong; the right answer big and once, with the letters
// missed marked (domain/answerMarks.ts), and the word's meter that moves.

import { SymbolView } from '@/components/SymbolView';
import { StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import type { AnswerPart } from '@/domain/answerMarks';
import type { LanguageCode } from '@/domain/languages';
import { MASTERED_BOX } from '@/domain/review';
import type { AnswerVerdict } from '@/domain/text';
import { useT } from '@/i18n';
import { iconSize, motion, radius, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';
import { MasteryChange, type Mastery } from './MasteryChange';
import { SpeakButton } from './SpeakButton';

type AnswerCardProps = {
  verdict: AnswerVerdict;
  /** The right answer, as shown; missing when it is already on the screen (multiple choice). */
  answer?: string;
  /** The same answer in parts, when some letters were missed. */
  parts?: AnswerPart[] | null;
  /** Smaller, under the answer: the word and all its translations. */
  detail?: string;
  /** The studied word can be heard from here (when it isn't already on the question's card). */
  speak?: { text: string; language: LanguageCode };
  /** What the answer did to the word; missing when it doesn't count (practice). */
  mastery?: { from: Mastery; to: Mastery } | null;
};

const LOOKS = {
  correct: { color: 'primaryStrong', soft: 'primarySoft', symbol: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' } },
  almost: { color: 'warning', soft: 'warningSoft', symbol: { ios: 'exclamationmark.circle.fill', android: 'error', web: 'error' } },
  wrong: { color: 'danger', soft: 'dangerSoft', symbol: { ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' } },
} as const;

export function AnswerCard({ verdict, answer, parts, detail, speak, mastery }: AnswerCardProps) {
  const t = useT();
  const { colors } = useTheme();
  const look = LOOKS[verdict];
  const tint = colors[look.color];
  const showsAnswer = verdict !== 'correct' && answer !== undefined;

  return (
    <View accessibilityLiveRegion="polite" style={[styles.card, { backgroundColor: colors[look.soft], borderColor: tint }]}>
      <View style={styles.header}>
        {/* Keyed by the verdict: "my answer was right" turns the card green with the same pop */}
        <Animated.View key={verdict} entering={ZoomIn.duration(motion.normal)}>
          <SymbolView name={look.symbol} size={iconSize.lg} tintColor={tint} accessible={false} />
        </Animated.View>
        <AppText variant="bodyBold" color={look.color} style={styles.flex}>
          {{ correct: t.quiz.correct, almost: t.quiz.almost, wrong: t.quiz.wrong }[verdict]}
        </AppText>
        {mastery ? (
          <MasteryChange from={mastery.from} to={mastery.to} accessibilityLabel={t.words.mastery(mastery.to.box, MASTERED_BOX)} />
        ) : null}
      </View>

      {verdict === 'almost' ? <AppText variant="small">{t.quiz.almostHint}</AppText> : null}

      {showsAnswer || detail || speak ? (
        <View style={styles.answer}>
          <View style={styles.flex}>
            {showsAnswer ? (
              <AppText variant="title" accessibilityLabel={`${t.quiz.correctAnswer} ${answer}`}>
                {parts
                  ? parts.map((part, index) =>
                      part.missed ? (
                        <AppText key={index} variant="title" color={look.color} style={styles.missed}>
                          {part.text}
                        </AppText>
                      ) : (
                        part.text
                      )
                    )
                  : answer}
              </AppText>
            ) : null}
            {detail ? (
              <AppText variant={showsAnswer ? 'small' : 'body'} color="textMuted">
                {detail}
              </AppText>
            ) : null}
          </View>
          {speak ? <SpeakButton text={speak.text} language={speak.language} /> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 1.5,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  answer: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  missed: { textDecorationLine: 'underline' },
});
