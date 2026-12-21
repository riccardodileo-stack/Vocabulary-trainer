// The four answers of a multiple-choice question in a challenge round (app/challenge/play.tsx).
// After the pick the right one turns green and a wrong pick red.

import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import type { LanguageCode } from '@/domain/languages';
import { useDisplayCase } from '@/hooks/useDisplayCase';
import { radius, spacing, touchTarget, useTheme } from '@/theme';

type Props = {
  /** Changes with the question, so the answers are new views each time. */
  questionKey: number;
  options: string[];
  correctIndex: number | undefined;
  picked: number | null;
  language: LanguageCode;
  onPick: (index: number) => void;
};

export function RoundOptions({ questionKey, options, correctIndex, picked, language, onPick }: Props) {
  const { colors } = useTheme();
  const show = useDisplayCase();
  return (
    <View style={styles.options}>
      {options.map((option, i) => {
        const state = picked === null ? 'open' : i === correctIndex ? 'right' : i === picked ? 'wrong' : 'other';
        const look = {
          open: { bg: colors.card, border: colors.border, text: 'text' as const },
          right: { bg: colors.primarySoft, border: colors.primary, text: 'primaryStrong' as const },
          wrong: { bg: colors.dangerSoft, border: colors.danger, text: 'danger' as const },
          other: { bg: colors.card, border: colors.border, text: 'textMuted' as const },
        }[state];
        return (
          <Pressable
            key={`${questionKey}-${option}`}
            onPress={() => onPick(i)}
            disabled={picked !== null}
            accessibilityRole="button"
            accessibilityLabel={option}
            style={({ pressed }) => [styles.option, { backgroundColor: look.bg, borderColor: look.border }, pressed && styles.pressed]}>
            <AppText variant="bodyBold" color={look.text}>
              {show(option, language)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  options: { gap: spacing.md },
  option: {
    minHeight: touchTarget + spacing.md,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
  },
  pressed: { opacity: 0.7 },
});
