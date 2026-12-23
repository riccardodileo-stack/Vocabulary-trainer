// Sheet with the dictionary of a friend, opened from their profile ("Browse the dictionary").
// The words come from friend_words() (services/words.ts): only if both share their studies
// (Settings > Privacy). A word whose translations are in the user's native language can be added
// to their own vocabulary with one tap; the words already there are marked.

import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { TextField } from '@/components/TextField';
import { accountProblem } from '@/domain/account';
import { LANGUAGES } from '@/domain/languages';
import { normalizeText } from '@/domain/text';
import { isCefrLevel } from '@/domain/word';
import { useT } from '@/i18n';
import { haptic } from '@/services/haptics';
import { fetchFriendWords, type FriendWord } from '@/services/words';
import { useSettingsStore } from '@/store/settingsStore';
import { useWordStore } from '@/store/wordStore';
import { spacing, useTheme } from '@/theme';
import { useDisplayCase } from '@/hooks/useDisplayCase';
import { sheetPage, useSheetScroll } from '@/navigation/sheetScroll';

type Params = { id: string; nickname?: string };

type Loaded = { words: FriendWord[] } | { error: string } | null;

function keyOf(source: string, target: string, term: string): string {
  return `${source}>${target}:${normalizeText(term)}`;
}

export default function FriendWordsSheet() {
  const sheetScroll = useSheetScroll();
  const t = useT();
  const { colors } = useTheme();
  const params = useLocalSearchParams<Params>();
  const [loaded, setLoaded] = useState<Loaded>(null);
  const [round, setRound] = useState(0);
  const [query, setQuery] = useState('');
  const native = useSettingsStore((state) => state.nativeLanguage);
  const myWords = useWordStore((state) => state.words);
  const addWord = useWordStore((state) => state.addWord);
  const show = useDisplayCase();

  useEffect(() => {
    let cancelled = false;
    fetchFriendWords(params.id)
      .then((words) => !cancelled && setLoaded({ words }))
      .catch((error) => {
        if (cancelled) return;
        const text = String((error as { message?: unknown })?.message ?? '');
        const problem = accountProblem(error);
        setLoaded({
          error: text.includes('not_friends')
            ? t.friendProfile.notFriends
            : text.includes('viewer_hidden')
              ? t.friendProfile.showYours(params.nickname ?? '')
            : text.includes('hidden')
              ? t.friendWords.hidden(params.nickname ?? '')
              : problem === 'unknown'
                ? t.friendWords.error
                : t.account.problems[problem],
        });
      });
    return () => {
      cancelled = true;
    };
  }, [params.id, params.nickname, round, t]);

  const mine = useMemo(() => new Set(myWords.map((word) => keyOf(word.sourceLang, word.targetLang, word.term))), [myWords]);

  const words = loaded && 'words' in loaded ? loaded.words : null;
  const shown = useMemo(() => {
    const search = normalizeText(query);
    if (!words || !search) return words ?? [];
    return words.filter(
      (word) =>
        normalizeText(word.term).includes(search) ||
        word.meanings.some((meaning) => normalizeText(meaning.text).includes(search))
    );
  }, [words, query]);

  const add = (word: FriendWord) => {
    addWord(
      { source: word.source, target: word.target },
      {
        term: word.term,
        meanings: word.meanings.map((meaning) => ({ text: meaning.text, note: meaning.note, examples: [] })),
        level: isCefrLevel(word.level) ? word.level : undefined,
      }
    );
    haptic('added');
  };

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <AppText variant="title" accessibilityRole="header" numberOfLines={1} style={styles.title}>
          {t.friendWords.title(params.nickname ?? '')}
        </AppText>
        <Button
          label={t.safety.report}
          tone="secondary"
          size="sm"
          onPress={() =>
            router.push({ pathname: '/report/[id]', params: { id: params.id, nickname: params.nickname ?? '', reason: 'dictionary' } })
          }
        />
      </View>
      {words ? (
        <>
          <AppText color="textMuted">{t.friendWords.count(words.length)}</AppText>
          <TextField
            value={query}
            onChangeText={setQuery}
            placeholder={t.friendWords.search}
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
        </>
      ) : null}
      {loaded === null ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
          <AppText color="textMuted">{t.friendWords.loading}</AppText>
        </View>
      ) : null}
      {loaded && 'error' in loaded ? (
        <Card style={styles.message}>
          <AppText color="danger">{loaded.error}</AppText>
          <Button label={t.friendProfile.retry} size="sm" tone="secondary" onPress={() => setRound((r) => r + 1)} />
        </Card>
      ) : null}
      {words && words.length === 0 ? <AppText color="textMuted">{t.friendWords.empty}</AppText> : null}
      {words && words.length > 0 && shown.length === 0 ? <AppText color="textMuted">{t.friendWords.noResults}</AppText> : null}
    </View>
  );

  return (
    <FlatList
      {...sheetScroll}
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.container, sheetPage]}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      data={shown}
      keyExtractor={(word) => word.id}
      ListHeaderComponent={header}
      ListFooterComponent={<Button label={t.medalSheet.close} tone="secondary" onPress={() => router.back()} />}
      renderItem={({ item }) => {
        const owned = mine.has(keyOf(item.source, item.target, item.term));
        // The translations must be in the user's language to be useful in their vocabulary
        const addable = item.target === native;
        return (
          <Card style={styles.row}>
            <View style={styles.texts}>
              <AppText variant="bodyBold">
                {LANGUAGES[item.source].flag} {show(item.term, item.source)}
              </AppText>
              <AppText color="textMuted" numberOfLines={2}>
                {item.meanings.map((meaning) => show(meaning.text, item.target)).join(', ')}
              </AppText>
            </View>
            {owned ? (
              <AppText color="textMuted" variant="small">
                {t.friendWords.added}
              </AppText>
            ) : addable ? (
              <Button
                label={t.friendWords.add}
                size="sm"
                accessibilityLabel={t.friendWords.addLabel(item.term)}
                onPress={() => add(item)}
              />
            ) : null}
          </Card>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxl },
  header: { gap: spacing.md, marginBottom: spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1 },
  loading: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl },
  message: { gap: spacing.md, alignItems: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  texts: { flex: 1, gap: spacing.xs },
});
