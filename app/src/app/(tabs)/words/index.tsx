// Word list of the active language pair: search, two sections (all the words, or the mistakes: got wrong
// and not learned yet, each with how many times) and, for each, its order and filters, chosen in a
// sheet (word-order.tsx, word-filters.tsx). What is shown is decided in domain/wordBrowse.ts.

import { Stack, router } from 'expo-router';
import { SymbolView } from '@/components/SymbolView';
import { memo, useDeferredValue, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GorichecoPose } from '@/components/goricheco/GorichecoPose';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { FilterButton } from '@/components/FilterButton';
import { HeaderButton } from '@/components/HeaderButton';
import { LanguagePairChip } from '@/components/LanguagePairChip';
import { CountPill } from '@/components/CountPill';
import { MasteryMeter } from '@/components/MasteryMeter';
import { ListScreen } from '@/components/Screen';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SortButton } from '@/components/SortButton';
import { SpeakButton } from '@/components/SpeakButton';
import { TextField } from '@/components/TextField';
import { TourTarget } from '@/components/tour/TourTarget';
import { QUIZ_BLOCK_SIZE } from '@/domain/quiz';
import { MASTERED_BOX, reviewBox } from '@/domain/review';
import type { Word } from '@/domain/word';
import { activeFilters, browseWords, isGrouped, isMistake, knowledgeGroup, type BrowseSection } from '@/domain/wordBrowse';
import { useT } from '@/i18n';
import { useBrowseStore } from '@/store/browseStore';
import { useActivePair } from '@/store/settingsStore';
import { useWordsOfPair } from '@/store/wordStore';
import { iconSize, radius, spacing, useTheme } from '@/theme';
import { useDisplayCase } from '@/hooks/useDisplayCase';
import { useSectionSwap } from '@/hooks/useSectionSwap';

const SECTIONS: readonly BrowseSection[] = ['all', 'mistakes'];

const CLEAR = { ios: 'xmark', android: 'close', web: 'close' } as const;

/** Words asked by "Practise these": the first of the list, as it is sorted. */
const PRACTICE_COUNT = 20;

function openNewWord() {
  router.push('/words/new');
}

function openWord(id: string) {
  router.push({ pathname: '/words/[id]', params: { id } });
}

type WordRowProps = {
  word: Word;
  /** Ends of the list: rounded corners. */
  first: boolean;
  last: boolean;
  errorsLabel?: string;
  masteryLabel: string;
};

const MASTERY_SPARKLE = { ios: 'sparkle', android: 'auto_awesome', web: 'auto_awesome' } as const;

/**
 * A row of the one long card: the word and its translation have all the room on the left; the
 * meter (or the star of a learned word), the counters and the voice are always in the same place.
 * Memoized: it is drawn again only when its word changes.
 */
const WordRow = memo(function WordRow({ word, first, last, errorsLabel, masteryLabel }: WordRowProps) {
  const { colors } = useTheme();
  const show = useDisplayCase();
  const box = reviewBox(word);
  const mastered = box === MASTERED_BOX;

  return (
    <View
      style={[
        styles.slice,
        { backgroundColor: colors.card, borderColor: colors.border },
        first && styles.first,
        last && styles.last,
      ]}>
      <Pressable
        onPress={() => openWord(word.id)}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.row,
          // A learned word keeps its gold frame, inside the list
          mastered
            ? [styles.masteredRow, { borderColor: colors.gold }]
            : !last && { borderBottomColor: colors.border, borderBottomWidth: StyleSheet.hairlineWidth },
          pressed && { backgroundColor: colors.cardMuted },
        ]}>
        <View style={styles.texts}>
          <AppText variant="bodyBold">{show(word.term, word.sourceLang)}</AppText>
          <AppText variant="small" color="textMuted" numberOfLines={2}>
            {word.meanings.map((meaning) => show(meaning.text, word.targetLang)).join(' / ')}
          </AppText>
        </View>
        <View style={styles.side}>
          {mastered ? (
            <View accessible accessibilityLabel={masteryLabel} style={[styles.masteryBadge, { backgroundColor: colors.goldSoft }]}>
              <SymbolView name={MASTERY_SPARKLE} size={spacing.sm} tintColor={colors.gold} />
              <SymbolView
                name={{ ios: 'star.fill', android: 'star_rate', web: 'star_rate' }}
                size={iconSize.sm}
                tintColor={colors.gold}
              />
              <SymbolView name={MASTERY_SPARKLE} size={iconSize.sm / 2} tintColor={colors.gold} />
            </View>
          ) : (
            <MasteryMeter box={box} half={word.stats.halfStep} accessibilityLabel={masteryLabel} />
          )}
          {errorsLabel ? (
            <AppText variant="caption" color="warning">
              {errorsLabel}
            </AppText>
          ) : null}
        </View>
        <SpeakButton text={word.term} language={word.sourceLang} size="sm" />
      </Pressable>
    </View>
  );
});

export default function WordsScreen() {
  const t = useT();
  const { colors } = useTheme();
  const pair = useActivePair();
  const words = useWordsOfPair(pair);
  const [search, setSearch] = useState('');
  const [section, setSection] = useState<BrowseSection>('all');
  const { shown, style: swapStyle } = useSectionSwap(SECTIONS, section);
  const orders = useBrowseStore((state) => state.orders);
  const filters = useBrowseStore((state) => state.filters);

  // Deferred, all together: the tapped control updates at once, the list follows right after and is
  // drawn only once
  const wanted = useMemo(
    () => ({ section: shown, order: orders[shown], filters: filters[shown], search }),
    [shown, orders, filters, search]
  );
  const view = useDeferredValue(wanted);
  const visibleWords = useMemo(() => browseWords(words, view), [words, view]);

  const mistakesCount = useMemo(() => words.filter(isMistake).length, [words]);
  const total = view.section === 'mistakes' ? mistakesCount : words.length;
  const filtersOn = activeFilters(filters[section]);
  const narrowed = activeFilters(view.filters) > 0 || Boolean(view.search.trim());

  const showErrors = view.section === 'mistakes';
  const grouped = isGrouped(view.order);
  // The blocks of 50 of Train, by date
  const showDividers = view.section === 'all' && (view.order === 'recent' || view.order === 'oldest') && !narrowed;
  const startsBlock = (index: number) => (view.order === 'recent' ? visibleWords.length - index : index) % QUIZ_BLOCK_SIZE === 0;
  const startsGroup = (index: number) =>
    index === 0 || (grouped && knowledgeGroup(visibleWords[index]) !== knowledgeGroup(visibleWords[index - 1]));

  const practise = () =>
    router.push({
      pathname: '/quiz',
      params: { mode: 'all', count: '0', ids: visibleWords.slice(0, PRACTICE_COUNT).map((word) => word.id).join(',') },
    });

  // An element (not a component), so the search field keeps focus while typing
  const header = (
    <View style={styles.header}>
      <TourTarget id="words.tools" style={styles.tools}>
      <View style={styles.toolbar}>
        <LanguagePairChip pair={pair} onPress={() => router.push('/languages')} />
        <CountPill
          of={view.section}
          label={narrowed ? t.words.shown(visibleWords.length, total) : showErrors ? t.words.errorsCount(total) : t.common.words(total)}
          tone={showErrors ? 'warning' : 'primary'}
        />
      </View>

      {words.length === 0 ? (
        <Card>
          <GorichecoPose scene="cerca" />
          <AppText color="textMuted">{t.words.empty}</AppText>
          <Button label={t.words.add} onPress={openNewWord} />
        </Card>
      ) : (
        <>
          <TextField
            value={search}
            onChangeText={setSearch}
            placeholder={t.words.searchPlaceholder}
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
          <SegmentedControl
            options={[
              { value: 'all', label: t.words.sectionAll },
              { value: 'mistakes', label: mistakesCount > 0 ? `${t.words.sectionMistakes} · ${mistakesCount}` : t.words.sectionMistakes },
            ]}
            value={section}
            onChange={setSection}
          />
          {total > 0 ? (
            <View style={styles.sorting}>
              <SortButton
                title={t.words.order}
                value={t.words.orders[orders[section]]}
                onPress={() => router.push({ pathname: '/word-order', params: { section } })}
              />
              <View style={styles.filters}>
                <FilterButton
                  wide
                  label={t.filters.button}
                  active={filtersOn}
                  onPress={() => router.push({ pathname: '/word-filters', params: { section } })}
                  accessibilityLabel={t.filters.buttonAccessibility(filtersOn)}
                />
                {filtersOn > 0 ? (
                  <Pressable
                    onPress={() => useBrowseStore.getState().clearFilters(section)}
                    accessibilityRole="button"
                    accessibilityLabel={t.words.clearFilters}
                    hitSlop={spacing.sm}
                    style={({ pressed }) => pressed && { opacity: 0.7 }}>
                    <SymbolView name={CLEAR} size={iconSize.md} tintColor={colors.primaryStrong} accessible={false} />
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : null}
          {showErrors && visibleWords.length > 0 ? (
            <Animated.View style={[styles.practise, swapStyle]}>
              <Button
                label={t.words.practise(Math.min(visibleWords.length, PRACTICE_COUNT), visibleWords.length > PRACTICE_COUNT)}
                size="sm"
                onPress={practise}
              />
            </Animated.View>
          ) : null}
          {visibleWords.length === 0 ? (
            <Animated.View style={swapStyle}>
              <AppText color="textMuted" style={styles.nothing}>
                {total === 0 ? t.words.noMistakes : t.words.noResults}
              </AppText>
            </Animated.View>
          ) : null}
        </>
      )}
      </TourTarget>
    </View>
  );

  return (
    <>
      <Stack.Screen
        options={{
          title: t.words.title,
          headerRight: () => <HeaderButton label="+" onPress={openNewWord} accessibilityLabel={t.words.add} />,
        }}
      />

      <ListScreen
        tab="/words"
        data={visibleWords}
        // By position, not by word: with another order the rows on screen stay and only their
        // words change. By word they were all thrown away and built again, and it lagged
        keyExtractor={(_, index) => String(index)}
        initialNumToRender={10}
        maxToRenderPerBatch={8}
        windowSize={5}
        ListHeaderComponent={header}
        ItemSeparatorComponent={undefined}
        renderItem={({ item, index }) => {
          const row = (
            <WordRow
              word={item}
              first={startsGroup(index)}
              last={index === visibleWords.length - 1 || startsGroup(index + 1)}
              errorsLabel={showErrors ? t.words.errorsCount(item.stats.wrong) : undefined}
              masteryLabel={t.words.mastery(reviewBox(item), MASTERED_BOX)}
            />
          );
          return (
            <Animated.View style={swapStyle}>
              {grouped && startsGroup(index) ? (
                <AppText variant="small" color="textMuted" accessibilityRole="header" style={[styles.group, index > 0 && styles.nextGroup]}>
                  {t.words.group(knowledgeGroup(item), MASTERED_BOX)}
                </AppText>
              ) : null}
              {showDividers && index > 0 && startsBlock(index) ? (
                <View style={[styles.slice, styles.divider, { backgroundColor: colors.card, borderColor: colors.border }]} accessible={false}>
                  {[0, 1, 2, 3, 4].map((dash) => (
                    <View key={dash} style={[styles.dash, { backgroundColor: colors.textMuted }]} />
                  ))}
                </View>
              ) : null}
              {index === 0 ? <TourTarget id="words.first">{row}</TourTarget> : row}
            </Animated.View>
          );
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  divider: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
  },
  dash: { width: spacing.sm, height: 2, borderRadius: radius.pill },

  // The rows together look like one card: each draws its piece of the frame
  slice: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  first: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  last: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
    paddingVertical: spacing.sm + 2,
  },
  masteredRow: {
    margin: spacing.xs,
    paddingLeft: spacing.md,
    paddingRight: 0,
    paddingVertical: spacing.sm,
    borderWidth: 1.5,
    borderRadius: radius.md + 2,
  },
  texts: { flex: 1, minWidth: 0 },
  side: { alignItems: 'center', gap: spacing.xs / 2 },
  masteryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
    borderRadius: radius.pill,
  },

  tools: {
    gap: spacing.md,
  },
  header: {
    gap: spacing.lg,
    marginBottom: spacing.lg,
  },
  sorting: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  filters: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  practise: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.xs },
  nothing: { textAlign: 'center', paddingVertical: spacing.lg },
  group: { paddingBottom: spacing.sm, paddingHorizontal: spacing.xs },
  nextGroup: { paddingTop: spacing.lg },
  toolbar: {
    gap: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
