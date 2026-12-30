// "Find meanings": the translations of the word grouped by sense, from our dictionary
// (made from Wiktionary, services/dictionary.ts: "stroke": (act of hitting) colpo · (swimming) bracciata · (medicine) ictus…), so the less
// common meanings aren't lost. When it has nothing our own list may still know the word. Tapping a translation adds it to the meanings; a sense with a field label ("(medicine)") brings its category along.

import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import type { LanguagePair } from '@/domain/languages';
import { normalizeText } from '@/domain/text';
import type { TopicId } from '@/domain/topics';
import { TopicIcon } from './TopicBadge';
import type { DictionaryGroup } from '@/domain/dictionary';
import { useT } from '@/i18n';
import { fetchSenses } from '@/services/dictionary';
import { ownTranslations } from '@/services/synonyms';

import { spacing, useTheme } from '@/theme';

import { AddChip } from './AddChip';
import { AppText } from './AppText';
import { Appear } from './Appear';
import { Button } from './Button';

type MeaningFinderProps = {
  pair: LanguagePair;
  term: string;
  /** Meanings already in the form: their chips show ✓ and can't be added twice. */
  meanings: string[];
  onAdd: (meaning: string, topics?: TopicId[]) => void;
};

/** Senses shown before "Show more". */
const FIRST_GROUPS = 5;

type Result =
  | { status: 'idle' | 'loading' | 'error' }
  | { status: 'done'; term: string; source: 'dictionary'; groups: DictionaryGroup[] }
  | { status: 'done'; term: string; source: 'own'; meanings: string[] };

export function MeaningFinder({ pair, term, meanings, onAdd }: MeaningFinderProps) {
  const t = useT();
  const { colors } = useTheme();
  const [result, setResult] = useState<Result>({ status: 'idle' });
  const [showAll, setShowAll] = useState(false);

  const search = async () => {
    setResult({ status: 'loading' });
    setShowAll(false);
    try {
      const own = [...new Set(ownTranslations(pair, term.trim()))];
      // Offline a word of our list still has its translations
      const senses = await fetchSenses(pair, term).catch((error) => {
        if (own.length > 0) return [];
        throw error;
      });
      if (senses.length > 0) {
        setResult({ status: 'done', term, source: 'dictionary', groups: senses });
      } else {
        setResult({ status: 'done', term, source: 'own', meanings: own });
      }
    } catch (error) {
      console.error('Meanings error:', error);
      setResult({ status: 'error' });
    }
  };

  const present = new Set(meanings.map(normalizeText));
  // Results of a word that has since been changed are hidden
  const shown = result.status === 'done' && normalizeText(result.term) === normalizeText(term) ? result : null;

  const chip = (meaning: string, topics?: TopicId[]) => {
    const added = present.has(normalizeText(meaning));
    return (
      <AddChip
        key={meaning}
        label={meaning}
        added={added}
        onPress={added ? undefined : () => onAdd(meaning, topics)}
        accessibilityLabel={t.meanings.addAccessibility(meaning)}
      />
    );
  };

  const groups = shown?.source === 'dictionary' ? shown.groups : [];
  const visibleGroups = showAll ? groups : groups.slice(0, FIRST_GROUPS);

  return (
    <>
      <Button
        label={t.meanings.find}
        tone="secondary"
        onPress={search}
        disabled={!term.trim() || result.status === 'loading'}
      />

      {result.status === 'loading' ? <ActivityIndicator color={colors.primary} /> : null}
      {result.status === 'error' ? <AppText color="danger">{t.meanings.error}</AppText> : null}

      {shown?.source === 'dictionary' ? (
        <Appear key={shown.term} from="down" style={styles.results}>
          {visibleGroups.map((group, index) => (
            <View
              key={`${group.gloss}-${index}`}
              style={[styles.group, index > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
              <View
                style={styles.groupHeading}
                accessible
                accessibilityLabel={[
                  ...group.topics.map((topic) => t.topics[topic]),
                  t.partsOfSpeech[group.partOfSpeech],
                  group.gloss,
                ].filter(Boolean).join(', ')}>
                {group.topics.map((topic) => (
                  <TopicIcon key={topic} topic={topic} compact />
                ))}
                <AppText variant="small" color="textMuted" numberOfLines={2} style={styles.groupTitle}>
                  <AppText variant="small" color="text">
                    {t.partsOfSpeech[group.partOfSpeech]}
                  </AppText>
                  {group.gloss ? ` · ${group.gloss}` : ''}
                </AppText>
              </View>
              <View style={styles.chips}>{group.translations.map((meaning) => chip(meaning, group.topics))}</View>
            </View>
          ))}
          {groups.length > FIRST_GROUPS && !showAll ? (
            <Button
              label={t.meanings.showMore(groups.length - FIRST_GROUPS)}
              tone="secondary"
              size="sm"
              onPress={() => setShowAll(true)}
            />
          ) : null}
          <AppText variant="small" color="textMuted">
            {t.meanings.creditWiktionary}
          </AppText>
        </Appear>
      ) : null}

      {shown?.source === 'own' ? (
        <Appear key={shown.term} from="down" style={styles.results}>
          {shown.meanings.length === 0 ? <AppText color="textMuted">{t.meanings.none}</AppText> : null}
          <View style={styles.chips}>{shown.meanings.map((meaning) => chip(meaning))}</View>
        </Appear>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  results: {
    gap: spacing.sm,
  },
  group: {
    gap: spacing.xs + 2,
    paddingTop: spacing.sm,
  },
  groupHeading: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs + 2,
  },
  groupTitle: {
    flex: 1,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
