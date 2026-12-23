// "Show an example" during a question (written quiz, multiple choice, challenges): a sentence
// with the word, asked for on purpose. Using it has a price shown next to the button (the word
// doesn't move forward on a right answer; in challenges also 3 seconds). The parent decides
// what happens and resets it for each question (key = the question).

import { useState } from 'react';
import { ActivityIndicator, StyleSheet, useWindowDimensions, View } from 'react-native';

import type { LanguageCode } from '@/domain/languages';
import { useT } from '@/i18n';
import { MAX_TEXT_GROWTH, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Appear } from './Appear';
import { Button } from './Button';
import { Card } from './Card';
import { HighlightedText } from './HighlightedText';

type ExampleHintProps = {
  /** The sentence (saved, of the round, or from the internet); null = none found. */
  load: () => string | null | Promise<string | null>;
  /** Highlighted in the sentence (the asked word), in `language`. */
  highlight: string;
  language: LanguageCode;
  /** Called once the sentence is shown: from now on the price applies. */
  onUse: () => void;
  disabled?: boolean;
  /** Small text next to the button: what using it costs. */
  hint: string;
  /** Small text under the sentence once used. */
  usedNote: string;
  /** Little room (keyboard open): the button alone. */
  compact?: boolean;
};

export function ExampleHint({ load, highlight, language, onUse, disabled, hint, usedNote, compact = false }: ExampleHintProps) {
  const t = useT();
  const { colors } = useTheme();
  // Narrow screen or large text: next to the button there would be room for two words a line
  const { width, fontScale } = useWindowDimensions();
  const beside = width / Math.min(Math.max(fontScale, 1), MAX_TEXT_GROWTH) >= 330;
  const [sentence, setSentence] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'none'>('idle');

  const open = async () => {
    setState('loading');
    let text: string | null = null;
    try {
      text = await load();
    } catch {
      text = null;
    }
    if (text) {
      setSentence(text);
      onUse();
    } else {
      // Nothing found: no price to pay
      setState('none');
    }
  };

  if (sentence) {
    return (
      <Appear from="down" exit={false}>
        <Card style={styles.card}>
          <HighlightedText text={sentence} terms={[highlight]} language={language} />
          {compact ? null : (
            <AppText variant="small" color="textMuted">
              {usedNote}
            </AppText>
          )}
        </Card>
      </Appear>
    );
  }

  if (state === 'none') {
    return (
      <AppText variant="small" color="textMuted">
        {t.exampleHint.none}
      </AppText>
    );
  }

  return (
    <View style={beside ? styles.row : styles.stacked}>
      {state === 'loading' ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <Button label={t.exampleHint.show} size="sm" tone="secondary" disabled={disabled} onPress={open} />
      )}
      {compact ? null : (
        <AppText variant="small" color="textMuted" style={beside && styles.flex}>
          {hint}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, minWidth: 0 },
  stacked: { gap: spacing.xs, alignItems: 'flex-start' },
});
