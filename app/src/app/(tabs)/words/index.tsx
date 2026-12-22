// Word list of the active language pair, with search and sorting.
// "Mistakes" is also a filter: it shows only the words answered wrong at least once,
// the most mistaken first, each with its wrong / right counters.

import { Stack, router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { memo, useDeferredValue, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { HeaderButton } from '@/components/HeaderButton';
import { LanguagePairChip } from '@/components/LanguagePairChip';
import { Pill } from '@/components/Pill';
import { MasteryMeter } from '@/components/MasteryMeter';
import { ListScreen } from '@/components/Screen';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SpeakButton } from '@/components/SpeakButton';
import { TextField } from '@/components/TextField';
import { TourTarget } from '@/components/tour/TourTarget';
import { compareWordsOldestFirst, QUIZ_BLOCK_SIZE } from '@/domain/quiz';
import { MASTERED_BOX, reviewBox } from '@/domain/review';
import { normalizeText, removeAccents } from '@/domain/text';
import type { Word } from '@/domain/word';
import { useT } from '@/i18n';
import { useActivePair } from '@/store/settingsStore';
import { useWordsOfPair } from '@/store/wordStore';
import { iconSize, radius, spacing, useTheme } from '@/theme';
import { useDisplayCase } from '@/hooks/useDisplayCase';

type SortOrder = 'alphabetical' | 'recent' | 'mistakes';

// Sorting compares plain strings prepared once per word: Intl.Collator goes through the phone's
// own functions at every comparison, and with hundreds of words the switch was late
const sortKeys = new WeakMap<Word, string>();

function sortKey(word: Word): string {
  let key = sortKeys.get(word);
  if (key === undefined) {
    key = removeAccents(normalizeText(word.term));
    sortKeys.set(word, key);
  }
  return key;
}

function compareTerms(a: Word, b: Word): number {
  const first = sortKey(a);
  const second = sortKey(b);
  return first < second ? -1 : first > second ? 1 : 0;
}

const COMPARE: Record<SortOrder, (a: Word, b: Word) => number> = {
  alphabetical: compareTerms,
  recent: compareWordsOldestFirst,
  mistakes: (a, b) => b.stats.wrong - a.stats.wrong || compareTerms(a, b),
};

/** Words answered wrong at least once (the only ones shown in "Mistakes"). */
function hasMistakes(word: Word): boolean {
  return word.stats.wrong > 0;
}

function matchesSearch(word: Word, query: string): boolean {
  return (
    normalizeText(word.term).includes(query) ||
    word.meanings.some((meaning) => normalizeText(meaning.text).includes(query)) ||
    word.tags.some((tag) => normalizeText(tag).includes(query))
  );
}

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
  correctLabel?: string;
  masteryLabel: string;
};

const MASTERY_SPARKLE = { ios: 'sparkle', android: 'auto_awesome', web: 'auto_awesome' } as const;

/**
 * A row of the one long card: the word and its translation have all the room on the left; the
 * meter (or the star of a learned word), the counters and the voice are always in the same place.
 * Memoized: it is drawn again only when its word changes.
 */
const WordRow = memo(function WordRow({ word, first, last, errorsLabel, correctLabel, masteryLabel }: WordRowProps) {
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
          {correctLabel ? (
            <AppText variant="caption" color="textMuted">
              {correctLabel}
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
  const [sortOrder, setSortOrder] = useState<SortOrder>('alphabetical');

  // Deferred: the tapped control updates at once, the list follows right after
  const deferredSearch = useDeferredValue(search);
  const deferredSortOrder = useDeferredValue(sortOrder);

  const visibleWords = useMemo(() => {
    const query = normalizeText(deferredSearch);
    const sortedWords = words
      .filter((word) => deferredSortOrder !== 'mistakes' || hasMistakes(word))
      .filter((word) => !query || matchesSearch(word, query))
      .sort(COMPARE[deferredSortOrder]);

    return deferredSortOrder === 'recent' ? sortedWords.reverse() : sortedWords;
  }, [words, deferredSearch, deferredSortOrder]);

  const showingMistakes = sortOrder === 'mistakes';
  // The rows follow the deferred order: with the other one they were all drawn twice at a switch
  const rowsWithRight = deferredSortOrder === 'mistakes';
  const showDividers = deferredSortOrder === 'recent' && !deferredSearch.trim();
  const mistakenCount = words.filter(hasMistakes).length;

  const sortOptions: { value: SortOrder; label: string }[] = [
    { value: 'alphabetical', label: t.words.sortAlphabetical },
    { value: 'recent', label: t.words.sortRecent },
    { value: 'mistakes', label: t.words.sortMistakes },
  ];

  // An element (not a component), so the search field keeps focus while typing
  const header = (
    <View style={styles.header}>
      <TourTarget id="words.tools" style={styles.tools}>
      <View style={styles.toolbar}>
        <LanguagePairChip pair={pair} onPress={() => router.push('/languages')} />
        <Pill
          label={showingMistakes ? t.words.mistakenWords(mistakenCount) : t.common.words(words.length)}
          tone={showingMistakes ? 'warning' : 'primary'}
        />
      </View>

      {words.length === 0 ? (
        <Card>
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
          <SegmentedControl options={sortOptions} value={sortOrder} onChange={setSortOrder} />
          {visibleWords.length === 0 ? (
            <AppText color="textMuted">{showingMistakes && mistakenCount === 0 ? t.words.noMistakes : t.words.noResults}</AppText>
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
              first={index === 0}
              last={index === visibleWords.length - 1}
              errorsLabel={rowsWithRight ? t.words.errorsCount(item.stats.wrong) : undefined}
              correctLabel={rowsWithRight ? t.words.correctCount(item.stats.correct) : undefined}
              masteryLabel={t.words.mastery(reviewBox(item), MASTERED_BOX)}
            />
          );
          return (
            <>
              {showDividers && index > 0 && (visibleWords.length - index) % QUIZ_BLOCK_SIZE === 0 ? (
                <View style={[styles.slice, styles.divider, { backgroundColor: colors.card, borderColor: colors.border }]} accessible={false}>
                  {[0, 1, 2, 3, 4].map((dash) => (
                    <View key={dash} style={[styles.dash, { backgroundColor: colors.textMuted }]} />
                  ))}
                </View>
              ) : null}
              {index === 0 ? <TourTarget id="words.first">{row}</TourTarget> : row}
            </>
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
    gap: spacing.lg,
  },
  header: {
    gap: spacing.lg,
    marginBottom: spacing.lg,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
