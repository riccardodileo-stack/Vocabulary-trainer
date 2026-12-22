// Last question: the first words, one card at a time. "Add" puts it in the vocabulary,
// "I know it" marks it as known (the words of the day won't suggest it). "Skip" ends here.
// Then a summary and on to the account (or, already signed in, straight to the app and its tour).

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Appear } from '@/components/Appear';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { OnboardingFrame } from '@/components/OnboardingFrame';
import { Pill } from '@/components/Pill';
import { SpeakButton } from '@/components/SpeakButton';
import { TopicBadges } from '@/components/TopicBadge';
import { WORD_BANK } from '@/content/wordBank';
import { suggestionToWordInput } from '@/domain/dailyWords';
import { onboardingWords } from '@/domain/onboarding';
import { normalizeText } from '@/domain/text';
import { useT } from '@/i18n';
import { haptic } from '@/services/haptics';
import { useAccountStore } from '@/store/accountStore';
import { useDailyStore } from '@/store/dailyStore';
import { useOnboardingStore } from '@/store/onboardingStore';
import { useActivePair, useSettingsStore } from '@/store/settingsStore';
import { useWordStore } from '@/store/wordStore';
import { spacing } from '@/theme';
import { useDisplayCase } from '@/hooks/useDisplayCase';

export default function OnboardingWords() {
  const t = useT();
  const pair = useActivePair();
  const show = useDisplayCase();
  const signedIn = useAccountStore((state) => state.status === 'ready');
  // Chosen once, when the screen opens (adding words must not change the list)
  const [words] = useState(() => {
    const { dailyLevel, dailyTopics } = useSettingsStore.getState();
    const vocabulary = useWordStore
      .getState()
      .words.filter((word) => word.sourceLang === pair.source && word.targetLang === pair.target)
      .map((word) => normalizeText(word.term));
    return onboardingWords(WORD_BANK, {
      pair,
      level: dailyLevel,
      topics: dailyTopics,
      knownIds: new Set(useDailyStore.getState().knownIds[pair.source] ?? []),
      vocabularyTerms: new Set(vocabulary),
    });
  });
  const [index, setIndex] = useState(0);
  const [added, setAdded] = useState(0);
  const done = index >= words.length;
  const word = words[index];

  const finish = () => useOnboardingStore.getState().finishSetup();

  if (done) {
    return (
      <OnboardingFrame
        step={5}
        title={t.onboarding.doneTitle(added)}
        hint={signedIn ? t.onboarding.doneBodySignedIn : t.onboarding.doneBody}
        onContinue={finish}>
        {words.length === 0 ? <AppText color="textMuted">{t.onboarding.noWords}</AppText> : null}
      </OnboardingFrame>
    );
  }

  // Defined here, after the summary: only with a word on screen
  const add = () => {
    useWordStore.getState().addWord(pair, suggestionToWordInput(word));
    haptic('added');
    setAdded((count) => count + 1);
    setIndex((current) => current + 1);
  };
  const know = () => {
    useDailyStore.getState().setKnown(pair.source, word.id, true);
    haptic('added');
    setIndex((current) => current + 1);
  };

  return (
    <OnboardingFrame
      step={5}
      title={t.onboarding.wordsTitle}
      hint={t.onboarding.wordsHint}
      footer={
        <View style={styles.footer}>
          <View style={styles.buttons}>
            <View style={styles.flex}>
              <Button label={t.onboarding.know} tone="secondary" onPress={know} />
            </View>
            <View style={styles.flex}>
              <Button label={t.onboarding.add} onPress={add} />
            </View>
          </View>
          <Button label={t.onboarding.skipWords} tone="secondary" size="sm" onPress={() => setIndex(words.length)} />
        </View>
      }>
      <AppText variant="small" color="textMuted" style={styles.centered}>
        {t.onboarding.wordCounter(index + 1, words.length)}
      </AppText>
      <Appear key={word.id} from="right" exit={false}>
        <Card style={styles.card}>
          <View style={styles.level}>
            <Pill label={word.level} />
          </View>
          <AppText variant="hero" style={styles.centered} accessibilityRole="header">
            {show(word.term, pair.source)}
          </AppText>
          <AppText color="textMuted" style={styles.centered}>
            {show(word.meanings.join(' / '), pair.target)}
          </AppText>
          {word.topics && word.topics.length > 0 ? (
            <View style={styles.topics}>
              <TopicBadges topics={word.topics} />
            </View>
          ) : null}
          <View style={styles.speak}>
            <SpeakButton text={word.term} language={pair.source} />
          </View>
        </Card>
      </Appear>
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centered: { textAlign: 'center' },
  card: {
    gap: spacing.sm,
    paddingVertical: spacing.xl,
    minHeight: 220,
    justifyContent: 'center',
  },
  level: { position: 'absolute', top: spacing.md, left: spacing.md },
  topics: { alignItems: 'center' },
  speak: { position: 'absolute', right: spacing.sm, bottom: spacing.sm },
  footer: { gap: spacing.md, alignItems: 'center' },
  buttons: { flexDirection: 'row', gap: spacing.sm, alignSelf: 'stretch' },
});
