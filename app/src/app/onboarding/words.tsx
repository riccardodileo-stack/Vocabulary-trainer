// Last question: the first words, one card at a time, until ten are in the vocabulary (or "That's
// enough"). "Add" puts the word in the vocabulary, "I know it" marks it as known (the words of the
// day won't suggest it); the answers say how hard the next one must be (domain/levelFinder.ts).
// Then a summary with the level found, to confirm or change, and on to the account (or, already
// signed in, straight to the app and its tour).

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Appear } from '@/components/Appear';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { OnboardingFrame } from '@/components/OnboardingFrame';
import { Pill } from '@/components/Pill';
import { Section } from '@/components/Section';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SpeakButton } from '@/components/SpeakButton';
import { DAILY_LEVEL_LABELS, useDailyLevelOptions } from '@/components/StudySettings';
import { TopicBadges } from '@/components/TopicBadge';
import { WORD_BANK } from '@/content/wordBank';
import { suggestionToWordInput, type DailyLevel } from '@/domain/dailyWords';
import { foundLevel } from '@/domain/levelFinder';
import { FIRST_WORDS_GOAL, firstWordQueues, firstWordsAdded, nextFirstWord } from '@/domain/onboarding';
import { normalizeText } from '@/domain/text';
import { useDisplayCase } from '@/hooks/useDisplayCase';
import { useT } from '@/i18n';
import { haptic } from '@/services/haptics';
import { useAccountStore } from '@/store/accountStore';
import { useDailyStore } from '@/store/dailyStore';
import { firstWordAnswers, useOnboardingStore } from '@/store/onboardingStore';
import { useActivePair, useSettingsStore } from '@/store/settingsStore';
import { useWordStore } from '@/store/wordStore';
import { radius, spacing, useTheme } from '@/theme';

export default function OnboardingWords() {
  const t = useT();
  const { colors } = useTheme();
  const pair = useActivePair();
  const show = useDisplayCase();
  const signedIn = useAccountStore((state) => state.status === 'ready');
  const answers = useOnboardingStore(firstWordAnswers(pair));
  // The level the user said, where the search starts: the one found is set only at the end
  const chosen = useSettingsStore((state) => state.dailyLevel);
  // Prepared once, when the screen opens (adding words must not change the lists)
  const [queues] = useState(() => {
    const vocabulary = useWordStore
      .getState()
      .words.filter((word) => word.sourceLang === pair.source && word.targetLang === pair.target)
      .map((word) => normalizeText(word.term));
    return firstWordQueues(WORD_BANK, {
      pair,
      topics: useSettingsStore.getState().dailyTopics,
      knownIds: new Set(useDailyStore.getState().knownIds[pair.source] ?? []),
      vocabularyTerms: new Set(vocabulary),
    });
  });
  const [stopped, setStopped] = useState(false);
  const added = firstWordsAdded(answers);
  const word = nextFirstWord(queues, chosen, answers);

  if (stopped || !word) {
    return <FirstWordsSummary added={added} found={foundLevel(chosen, answers)} chosen={chosen} signedIn={signedIn} onMore={word ? () => setStopped(false) : null} />;
  }

  const answer = (known: boolean) => {
    if (known) {
      useDailyStore.getState().setKnown(pair.source, word.id, true);
    } else {
      useWordStore.getState().addWord(pair, suggestionToWordInput(word));
    }
    haptic('added');
    useOnboardingStore.getState().answerFirstWord(pair, { id: word.id, term: word.term, level: word.level, known });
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
              <Button label={t.onboarding.know} tone="secondary" onPress={() => answer(true)} />
            </View>
            <View style={styles.flex}>
              <Button label={t.onboarding.add} onPress={() => answer(false)} />
            </View>
          </View>
          <View style={styles.skip}>
            <Button label={added > 0 ? t.onboarding.enoughWords : t.onboarding.skipWords} tone="secondary" size="sm" onPress={() => setStopped(true)} />
          </View>
        </View>
      }>
      <View style={styles.goal} accessible accessibilityLabel={t.onboarding.wordsGoal(added, FIRST_WORDS_GOAL)}>
        <View style={styles.dots}>
          {Array.from({ length: FIRST_WORDS_GOAL }, (_, index) => (
            <View key={index} style={[styles.dot, { backgroundColor: index < added ? colors.primary : colors.border }]} />
          ))}
        </View>
        <AppText variant="small" color="textMuted" style={styles.centered}>
          {t.onboarding.wordsGoal(added, FIRST_WORDS_GOAL)}
        </AppText>
      </View>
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

/** How many words were added and, when there were enough answers, the level they point to. */
function FirstWordsSummary({
  added,
  found,
  chosen,
  signedIn,
  onMore,
}: {
  added: number;
  found: Exclude<DailyLevel, 'all'> | null;
  chosen: DailyLevel;
  signedIn: boolean;
  /** Back to the cards; null when there are no more, or enough. */
  onMore: (() => void) | null;
}) {
  const t = useT();
  const options = useDailyLevelOptions();
  const [level, setLevel] = useState<DailyLevel>(found ?? chosen);

  const finish = () => {
    useSettingsStore.getState().setDailyLevel(level);
    useOnboardingStore.getState().finishSetup();
  };

  return (
    <OnboardingFrame
      step={5}
      title={t.onboarding.doneTitle(added)}
      hint={signedIn ? t.onboarding.doneBodySignedIn : t.onboarding.doneBody}
      footer={
        <View style={styles.summaryButtons}>
          <Button label={t.onboarding.continue} onPress={finish} />
          {onMore ? <Button label={t.onboarding.moreWords} tone="secondary" onPress={onMore} /> : null}
        </View>
      }>
      {found ? (
        <Section title={t.onboarding.levelFoundTitle(DAILY_LEVEL_LABELS[found])} hint={t.onboarding.levelFoundBody}>
          <SegmentedControl options={options} value={level} onChange={setLevel} />
        </Section>
      ) : null}
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centered: { textAlign: 'center' },
  goal: { gap: spacing.sm, alignItems: 'center' },
  dots: { flexDirection: 'row', gap: spacing.xs },
  dot: { width: 14, height: 6, borderRadius: radius.pill },
  card: {
    gap: spacing.sm,
    paddingVertical: spacing.xl,
    minHeight: 220,
    justifyContent: 'center',
  },
  level: { position: 'absolute', top: spacing.md, left: spacing.md },
  topics: { alignItems: 'center' },
  speak: { position: 'absolute', right: spacing.sm, bottom: spacing.sm },
  footer: { gap: spacing.md },
  buttons: { flexDirection: 'row', gap: spacing.sm },
  skip: { flexDirection: 'row', justifyContent: 'center' },
  summaryButtons: { gap: spacing.sm },
});
