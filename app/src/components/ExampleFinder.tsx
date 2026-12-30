// Looks up example sentences for a word (ours, then Tatoeba) and lets the user keep some.
// The word is in bold in the sentence, its translations in bold in the translation.

import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import type { LanguagePair } from '@/domain/languages';
import { useT } from '@/i18n';
import { findExamples, type FoundExample } from '@/services/examples';
import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';
import { ExampleCredits, ExampleSentence } from './ExampleSentence';

type ExampleFinderProps = {
  pair: LanguagePair;
  term: string;
  /** Translations typed so far: shown in bold in the translated sentence. */
  meanings: string[];
  onAdd: (sentence: FoundExample) => void;
};

type Status = 'idle' | 'loading' | 'done' | 'error';

export function ExampleFinder({ pair, term, meanings, onAdd }: ExampleFinderProps) {
  const t = useT();
  const { colors } = useTheme();
  const [status, setStatus] = useState<Status>('idle');
  const [sentences, setSentences] = useState<FoundExample[]>([]);
  const [added, setAdded] = useState<string[]>([]);

  const search = async () => {
    setStatus('loading');
    try {
      setSentences(await findExamples(pair, term, meanings));
      setStatus('done');
    } catch (error) {
      console.error('Examples error:', error);
      setStatus('error');
    }
  };

  const add = (sentence: FoundExample) => {
    onAdd(sentence);
    setAdded([...added, sentence.text]);
  };

  return (
    <>
      <Button label={t.examples.find} tone="secondary" onPress={search} disabled={!term.trim() || status === 'loading'} />

      {status === 'loading' ? <ActivityIndicator color={colors.primary} /> : null}
      {status === 'error' ? <AppText color="danger">{t.examples.error}</AppText> : null}
      {status === 'done' && sentences.length === 0 ? <AppText color="textMuted">{t.examples.none}</AppText> : null}

      {sentences.map((sentence) => {
        const isAdded = added.includes(sentence.text);

        return (
          <Card key={sentence.text}>
            <ExampleSentence credit={false} text={sentence.text} terms={[term]} language={pair.source} />
            <ExampleSentence credit={false} text={sentence.translation} terms={meanings} language={pair.target} color="textMuted" />
            <ExampleCredits texts={[sentence.text, sentence.translation]} link />
            <View style={styles.add}>
              <Button
                label={isAdded ? t.examples.added : t.examples.add}
                tone="secondary"
                size="sm"
                disabled={isAdded}
                onPress={() => add(sentence)}
              />
            </View>
          </Card>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  add: {
    alignSelf: 'flex-end',
  },
});
