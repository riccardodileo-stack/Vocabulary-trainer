// The page of a word, to read: how it sounds, what it means, its examples, its synonyms and how
// well it is known. "Edit" opens the form in a sheet over it (app/edit-word/[id].tsx).

import { Stack, router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from '@/components/SymbolView';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { HeaderButton } from '@/components/HeaderButton';
import { ExampleCredits, ExampleSentence } from '@/components/ExampleSentence';
import { Pill } from '@/components/Pill';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { SpeakButton } from '@/components/SpeakButton';
import { TopicBadges } from '@/components/TopicBadge';
import { WordStatsCard } from '@/components/WordStatsCard';
import { WordSynonyms } from '@/components/WordSynonyms';
import { splitExample } from '@/domain/highlight';
import { isMastered } from '@/domain/review';
import type { Word } from '@/domain/word';
import { useDisplayCase } from '@/hooks/useDisplayCase';
import { useT } from '@/i18n';
import { showDialog } from '@/services/dialog';
import { loadExample } from '@/services/exampleHint';
import { useWord, useWordStore } from '@/store/wordStore';
import { iconSize, spacing, useTheme } from '@/theme';

export default function WordScreen() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const word = useWord(id);

  return (
    <>
      <Stack.Screen
        options={{
          title: t.wordForm.viewTitle,
          headerLargeTitle: false,
          headerRight: word
            ? () => <HeaderButton label={t.wordForm.edit} onPress={() => router.push({ pathname: '/edit-word/[id]', params: { id } })} />
            : undefined,
        }}
      />
      <Screen>
        {word ? (
          <WordPage word={word} />
        ) : (
          <Card>
            <AppText color="textMuted">{t.wordForm.notFound}</AppText>
          </Card>
        )}
      </Screen>
    </>
  );
}

function WordPage({ word }: { word: Word }) {
  const t = useT();
  const { colors } = useTheme();
  const show = useDisplayCase();
  const mastered = isMastered(word);

  const confirmDelete = () =>
    showDialog(t.wordForm.deleteConfirmTitle, t.wordForm.deleteConfirmMessage, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.common.delete,
        style: 'destructive',
        onPress: () => {
          router.back();
          useWordStore.getState().removeWord(word.id);
        },
      },
    ]);

  return (
    <>
      <Card style={mastered ? { borderWidth: 1.5, borderColor: colors.gold } : undefined}>
        <View style={styles.term}>
          <AppText variant="hero" style={styles.flex} accessibilityRole="header">
            {show(word.term, word.sourceLang)}
          </AppText>
          {mastered ? (
            <SymbolView name={{ ios: 'star.fill', android: 'star', web: 'star' }} size={iconSize.lg} tintColor={colors.gold} accessible={false} />
          ) : null}
          <SpeakButton text={word.term} language={word.sourceLang} />
        </View>
        <View style={styles.pills}>
          <Pill label={t.partsOfSpeech[word.partOfSpeech]} />
          {word.level ? <Pill label={word.level} /> : null}
        </View>
      </Card>

      <Section title={t.wordForm.meanings}>
        {word.meanings.map((meaning, index) => (
          <Card key={`${index}-${meaning.text}`}>
            <AppText variant="large">{show(meaning.text, word.targetLang)}</AppText>
            {meaning.note ? <AppText color="textMuted">{meaning.note}</AppText> : null}
            {meaning.topics && meaning.topics.length > 0 ? <TopicBadges topics={meaning.topics} /> : null}
          </Card>
        ))}
      </Section>

      <Section title={t.wordForm.examplesTitle}>
        <Examples key={word.id} word={word} />
      </Section>

      <Section title={t.wordForm.synonymsTitle}>
        <WordSynonyms key={word.id} word={word} />
      </Section>

      <WordStatsCard word={word} />

      <Button label={t.wordForm.deleteWord} size="sm" tone="danger" onPress={confirmDelete} />
    </>
  );
}

/** The saved examples; without any, one can be looked for (ours, or from Tatoeba). */
function Examples({ word }: { word: Word }) {
  const t = useT();
  const [found, setFound] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'none'>('idle');
  const saved = word.meanings.flatMap((meaning) => meaning.examples);
  const examples = saved.length > 0 ? saved : found ? [found] : [];

  const look = async () => {
    setState('loading');
    const sentence = await loadExample(word, true, { source: word.sourceLang, target: word.targetLang }).catch(() => null);
    setFound(sentence);
    setState(sentence ? 'idle' : 'none');
  };

  return (
    <Card style={styles.examples}>
      {examples.map((example) => {
        const { sentence, translation } = splitExample(example);
        return (
          <View key={example}>
            <ExampleSentence text={sentence} terms={[word.term]} language={word.sourceLang} credit={false} />
            {translation ? (
              <ExampleSentence credit={false} text={translation} terms={word.meanings.map((meaning) => meaning.text)} language={word.targetLang} color="textMuted" />
            ) : null}
            <ExampleCredits texts={[sentence, translation]} link />
          </View>
        );
      })}
      {examples.length === 0 ? (
        <>
          <AppText color="textMuted">{state === 'none' ? t.exampleHint.none : t.wordForm.noExamples}</AppText>
          {state !== 'none' ? (
            <Button label={t.exampleHint.show} size="sm" tone="secondary" onPress={look} disabled={state === 'loading'} />
          ) : null}
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  term: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  examples: { gap: spacing.md },
});
