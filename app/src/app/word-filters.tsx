// Sheet opened by "Filter" in the dictionary: topics, kinds of word and how well they are known, for
// the section it comes from (param `section`). As in Train (quiz-filters.tsx): several of each,
// applied at once, and the counters say how many words each choice gives with the others as they are.

import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ChoiceChips } from '@/components/ChoiceChips';
import { Section } from '@/components/Section';
import { TopicIcon } from '@/components/TopicBadge';
import { PARTS_OF_SPEECH } from '@/domain/partOfSpeech';
import { TOPIC_IDS } from '@/domain/topics';
import { activeFilters, inSection, KNOWLEDGE, matchesWordFilters, type BrowseSection, type WordFilters } from '@/domain/wordBrowse';
import { useT } from '@/i18n';
import { sheetPage, useSheetScroll } from '@/navigation/sheetScroll';
import { useBrowseStore } from '@/store/browseStore';
import { useActivePair } from '@/store/settingsStore';
import { useWordsOfPair } from '@/store/wordStore';
import { spacing, useTheme } from '@/theme';

export default function WordFiltersSheet() {
  const sheetScroll = useSheetScroll();
  const t = useT();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ section?: string }>();
  const section: BrowseSection = params.section === 'mistakes' ? 'mistakes' : 'all';
  const allWords = useWordsOfPair(useActivePair());
  const words = useMemo(() => allWords.filter((word) => inSection(word, section)), [allWords, section]);
  const filters = useBrowseStore((state) => state.filters[section]);

  const change = (changes: Partial<WordFilters>) => useBrowseStore.getState().setFilters(section, changes);
  const count = (changes: Partial<WordFilters> = {}) =>
    words.filter((word) => matchesWordFilters(word, { ...filters, ...changes })).length;

  return (
    <ScrollView
      {...sheetScroll}
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.container, sheetPage]}
      contentInsetAdjustmentBehavior="automatic">
      <View style={styles.heading}>
        <AppText variant="title" accessibilityRole="header">
          {t.filters.title}
        </AppText>
        <AppText color="textMuted">{t.words.shown(count(), words.length)}</AppText>
      </View>

      {/* A mistake is always a word asked and not learned yet: nothing to choose */}
      {section === 'all' ? (
        <Section title={t.words.knowledgeTitle}>
          <ChoiceChips
            options={KNOWLEDGE.map((value) => ({ value, label: t.words.knowledge[value], count: count({ knowledge: [value] }) }))}
            value={filters.knowledge}
            onChange={(knowledge) => change({ knowledge })}
            allLabel={t.words.sectionAll}
            accessibilityLabelFor={(option) => t.train.filterAccessibility(option.label, option.count ?? 0)}
          />
        </Section>
      ) : null}

      <Section title={t.filters.topics} hint={t.filters.topicsHint}>
        <ChoiceChips
          options={TOPIC_IDS.map((topic) => ({
            value: topic,
            label: t.topicsShort[topic],
            icon: <TopicIcon topic={topic} />,
            count: count({ topics: [topic] }),
          }))}
          value={filters.topics}
          onChange={(topics) => change({ topics })}
          allLabel={t.train.allTopics}
          accessibilityLabelFor={(option) => t.train.filterAccessibility(t.topics[option.value], option.count ?? 0)}
        />
      </Section>

      <Section title={t.filters.kinds}>
        <ChoiceChips
          options={PARTS_OF_SPEECH.map((kind) => ({ value: kind, label: t.partsOfSpeechPlural[kind], count: count({ kinds: [kind] }) }))}
          value={filters.kinds}
          onChange={(kinds) => change({ kinds })}
          allLabel={t.train.allKinds}
          accessibilityLabelFor={(option) => t.train.filterAccessibility(option.label, option.count ?? 0)}
        />
      </Section>

      <View style={styles.actions}>
        <Button label={t.filters.done} onPress={() => router.back()} />
        {activeFilters(filters) > 0 ? (
          <Button label={t.filters.reset} tone="secondary" onPress={() => useBrowseStore.getState().clearFilters(section)} />
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingTop: spacing.xl, gap: spacing.xl },
  heading: { alignItems: 'center', gap: spacing.xs },
  actions: { gap: spacing.md },
});
