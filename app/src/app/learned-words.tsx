import { router } from 'expo-router';
import { SymbolView } from '@/components/SymbolView';
import { useMemo } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { HeaderButton } from '@/components/HeaderButton';
import { isMastered } from '@/domain/review';
import { meaningsToText } from '@/domain/word';
import { useT } from '@/i18n';
import { useActivePair } from '@/store/settingsStore';
import { useWordsOfPair } from '@/store/wordStore';
import { iconSize, radius, spacing, useTheme } from '@/theme';
import { useDisplayCase } from '@/hooks/useDisplayCase';
import { sheetPage, useSheetScroll } from '@/navigation/sheetScroll';

const STAR = { ios: 'star.fill', android: 'star_rate', web: 'star_rate' } as const;

export default function LearnedWordsSheet() {
  const sheetScroll = useSheetScroll();
  const t = useT();
  const { colors } = useTheme();
  const pair = useActivePair();
  const show = useDisplayCase();
  const words = useWordsOfPair(pair);
  const learnedWords = useMemo(() => {
    const collator = new Intl.Collator(pair.source, { sensitivity: 'base' });
    return words.filter(isMastered).sort((a, b) => collator.compare(a.term, b.term));
  }, [pair.source, words]);

  return (
    <FlatList
      data={learnedWords}
      keyExtractor={(word) => word.id}
      style={[styles.list, { backgroundColor: colors.background }]}
      contentContainerStyle={[styles.content, sheetPage]}
      contentInsetAdjustmentBehavior="automatic"
      {...sheetScroll}
      stickyHeaderIndices={[0]}
      ListHeaderComponent={
        <View style={[styles.header, { backgroundColor: colors.background }]}>
          <AppText variant="title" accessibilityRole="header" style={styles.word}>
            {t.home.learnedTitle}
          </AppText>
          <HeaderButton label={t.medalSheet.close} onPress={() => router.back()} />
        </View>
      }
      ListEmptyComponent={
        <Card>
          <AppText color="textMuted">{t.home.learnedEmpty}</AppText>
        </Card>
      }
      renderItem={({ item }) => (
        <Card style={styles.row}>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[styles.badge, { backgroundColor: colors.goldSoft }]}>
            <SymbolView name={STAR} size={iconSize.sm} tintColor={colors.gold} />
          </View>
          <View style={styles.word}>
            <AppText variant="bodyBold">{show(item.term, item.sourceLang)}</AppText>
            <AppText variant="small" color="textMuted">{show(meaningsToText(item), item.targetLang)}</AppText>
          </View>
        </Card>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  badge: {
    width: spacing.xxl,
    height: spacing.xxl,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  word: { flex: 1 },
});
