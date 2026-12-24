// "Synonyms" in the page of a word: at once the words of the vocabulary with the same translation,
// then, with "Look for synonyms", the words with the same meaning (Wiktionary) and the other right
// translations (services/synonyms.ts). A tap adds: a new word through the form, a translation to this word.

import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { normalizeText } from '@/domain/text';
import { findSameWord, type Word } from '@/domain/word';
import { useDisplayCase } from '@/hooks/useDisplayCase';
import { addAcceptedTranslation } from '@/hooks/useTrainingRound';
import { useT } from '@/i18n';
import { haptic } from '@/services/haptics';
import { lookUpSynonyms, wordsWithSameTranslation, type SynonymsFound } from '@/services/synonyms';
import { useActivePair } from '@/store/settingsStore';
import { useWordsOfPair } from '@/store/wordStore';
import { spacing, useTheme } from '@/theme';

import { AddChip } from './AddChip';
import { Appear } from './Appear';
import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';

export function WordSynonyms({ word }: { word: Word }) {
  const t = useT();
  const { colors } = useTheme();
  const show = useDisplayCase();
  const active = useActivePair();
  const pair = { source: word.sourceLang, target: word.targetLang };
  const words = useWordsOfPair(pair);
  const [state, setState] = useState<'idle' | 'loading' | 'error' | SynonymsFound>('idle');

  const related = useMemo(() => wordsWithSameTranslation(words, word), [words, word]);
  const found = typeof state === 'object' ? state : null;
  // New words go to the pair studied now
  const canAdd = active.source === pair.source && active.target === pair.target;
  const saved = new Set(word.meanings.map((meaning) => normalizeText(meaning.text)));

  const look = async () => {
    setState('loading');
    setState(await lookUpSynonyms(word).catch(() => 'error' as const));
  };
  const open = (id: string) => router.push({ pathname: '/words/[id]', params: { id } });

  return (
    <Card style={styles.card}>
      {related.length > 0 ? (
        <View style={styles.group}>
          <AppText variant="small" color="textMuted">
            {t.wordForm.sameTranslation}
          </AppText>
          <View style={styles.chips}>
            {related.map((other) => (
              <AddChip key={other.id} label={show(other.term, pair.source)} added onPress={() => open(other.id)} accessibilityLabel={other.term} />
            ))}
          </View>
        </View>
      ) : null}

      {found ? (
        <Appear from="down" style={styles.card}>
          {found.words.length > 0 ? (
            <View style={styles.group}>
              <AppText variant="small" color="textMuted">
                {t.wordForm.synonymsIn(t.languages[pair.source])}
              </AppText>
              <View style={styles.chips}>
                {found.words.map((term) => {
                  const mine = findSameWord(words, pair, term);
                  const add = canAdd ? () => router.push({ pathname: '/add-word', params: { term } }) : undefined;
                  return (
                    <AddChip
                      key={term}
                      label={show(term, pair.source)}
                      added={mine !== null}
                      onPress={mine ? () => open(mine.word.id) : add}
                      accessibilityLabel={mine ? term : t.wordForm.addSynonym(term)}
                    />
                  );
                })}
              </View>
            </View>
          ) : null}
          {found.translations.length > 0 ? (
            <View style={styles.group}>
              <AppText variant="small" color="textMuted">
                {t.wordForm.otherTranslations}
              </AppText>
              <View style={styles.chips}>
                {found.translations.map((text) => {
                  const added = saved.has(normalizeText(text));
                  const add = () => {
                    addAcceptedTranslation(word.id, text, pair.target);
                    haptic('added');
                  };
                  return (
                    <AddChip
                      key={text}
                      label={show(text, pair.target)}
                      added={added}
                      onPress={added ? undefined : add}
                      accessibilityLabel={t.wordForm.addTranslation(text)}
                    />
                  );
                })}
              </View>
            </View>
          ) : null}
          <AppText variant="small" color="textMuted">
            {found.words.length + found.translations.length > 0 ? t.wordForm.synonymsCredit : t.wordForm.noSynonyms}
          </AppText>
        </Appear>
      ) : (
        <>
          {related.length === 0 && state === 'idle' ? <AppText color="textMuted">{t.wordForm.synonymsHint}</AppText> : null}
          {state === 'error' ? <AppText color="danger">{t.wordForm.synonymsError}</AppText> : null}
          {state === 'loading' ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <Button label={t.wordForm.lookForSynonyms} size="sm" tone="secondary" onPress={look} />
          )}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
