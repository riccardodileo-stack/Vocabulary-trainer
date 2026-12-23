// Home card with today's words of the day: add them, or mark them as known.

import { router } from 'expo-router';
import { Image } from 'expo-image';
import { GorichecoPose } from '@/components/goricheco/GorichecoPose';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { TopicBadges } from './TopicBadge';
import { useDailyWords, type DailyWordItem, type DailyWords } from '@/hooks/useDailyWords';
import { useT } from '@/i18n';
import { useActivePair, useSettingsStore } from '@/store/settingsStore';
import { fontSize, radius, spacing, useTheme } from '@/theme';
import { useDisplayCase } from '@/hooks/useDisplayCase';

import { AppText } from './AppText';
import { Appear } from './Appear';
import { Button } from './Button';
import { Card } from './Card';
import { FilterButton } from './FilterButton';
import { Pill } from './Pill';

function DailyWordRow({ item, actions }: { item: DailyWordItem; actions: DailyWords }) {
  const t = useT();
  const { colors } = useTheme();
  const { suggestion, state } = item;
  const show = useDisplayCase();
  const pair = useActivePair();

  return (
    <View style={[styles.row, { borderTopColor: colors.border }]}>
      <View style={styles.rowHeader}>
        <AppText variant="bodyBold" color={state === 'known' ? 'textMuted' : 'text'} style={styles.term}>
          {show(suggestion.term, pair.source)}
        </AppText>
        <Pill label={suggestion.level} />
      </View>

      <AppText color="textMuted">{show(suggestion.meanings.join(' / '), pair.target)}</AppText>

      {/* Keyed by the state: after Add / I know it the new buttons fade in */}
      <Appear key={state} exit={false} style={styles.actions}>
        {state === 'new' ? (
          <>
            <Button
              label={t.daily.add}
              size="sm"
              onPress={() => actions.add(suggestion)}
              accessibilityLabel={t.daily.addAccessibility(suggestion.term)}
            />
            <Button
              label={t.daily.know}
              tone="secondary"
              size="sm"
              onPress={() => actions.setKnown(suggestion, true)}
              accessibilityLabel={t.daily.knowAccessibility(suggestion.term)}
            />
          </>
        ) : null}

        {state === 'added' ? <Pill label={t.daily.added} tone="primary" /> : null}

        {state === 'known' ? (
          <>
            <Pill label={t.daily.known} />
            <Button label={t.daily.undo} tone="secondary" size="sm" onPress={() => actions.setKnown(suggestion, false)} />
          </>
        ) : null}
      </Appear>
    </View>
  );
}

export function DailyWordsCard() {
  const t = useT();
  const { colors } = useTheme();
  const daily = useDailyWords();
  const topics = useSettingsStore((state) => state.dailyTopics);
  const openTopics = () => router.push('/daily-topics');

  const addedIds = daily.items.flatMap((item) => (item.state === 'added' && item.wordId ? [item.wordId] : []));
  const allHandled = daily.items.length > 0 && daily.items.every((item) => item.state !== 'new');

  const trainOnNewWords = () =>
    router.push({
      pathname: '/quiz',
      params: { direction: 'forward', mode: 'all', count: '0', ids: addedIds.join(',') },
    });

  return (
    <Card>
      <View style={styles.header}>
        <AppText variant="title" accessibilityRole="header" style={styles.title}>
          {t.daily.title}
        </AppText>
        <FilterButton
          label={t.daily.categories}
          active={topics.length}
          onPress={openTopics}
          accessibilityLabel={t.daily.categoriesAccessibility(topics.length)}
        />
      </View>
      {topics.length > 0 ? (
        <Appear key={topics.join(',')}>
          <AppText variant="small" color="textMuted">
            <TopicBadges topics={topics} />
          </AppText>
        </Appear>
      ) : null}

      {daily.status === 'loading' ? (
        <View style={styles.status}>
          <ActivityIndicator color={colors.primary} />
          <AppText color="textMuted">{t.daily.loading}</AppText>
        </View>
      ) : null}

      {daily.status === 'error' ? (
        <>
          <AppText color="danger">{t.daily.error}</AppText>
          <Button label={t.common.retry} tone="secondary" size="sm" onPress={daily.retry} />
        </>
      ) : null}

      {daily.status === 'ready' && daily.items.length === 0 ? (
        topics.length > 0 ? (
          <>
            <AppText color="textMuted">{t.daily.exhaustedTopics}</AppText>
            <Button label={t.daily.changeTopics} tone="secondary" size="sm" onPress={openTopics} />
          </>
        ) : (
          <AppText color="textMuted">{t.daily.exhausted}</AppText>
        )
      ) : null}

      {daily.status === 'ready' && daily.items.length > 0 ? (
        <>
          <View style={styles.studyIntro}>
            <View style={[styles.studyBubble, { backgroundColor: colors.cardMuted }]}>
              <View
                pointerEvents="none"
                style={[styles.studyTail, { backgroundColor: colors.cardMuted }]}
              />
              <AppText>{allHandled ? t.daily.allHandled : t.daily.subtitle}</AppText>
              {daily.fromTomorrow ? (
                <AppText variant="small" color="textMuted">
                  {t.daily.fromTomorrow}
                </AppText>
              ) : null}
            </View>
            <GorichecoPose scene="studio" style={styles.studyMascot} />
          </View>
          <View>
            {daily.items.map((item) => (
              <DailyWordRow key={item.suggestion.id} item={item} actions={daily} />
            ))}
          </View>
          {daily.items.some((item) => item.state === 'new') ? (
            <AppText variant="small" color="textMuted">
              {daily.replacementsLeft > 0 ? t.daily.replaceHint(daily.replacementsLeft) : t.daily.noReplacements}
            </AppText>
          ) : null}
        </>
      ) : null}

      {addedIds.length > 0 ? (
        <Appear from="down">
          <Button label={t.daily.train(addedIds.length)} tone="secondary" onPress={trainOnNewWords} />
        </Appear>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    flex: 1,
  },
  studyIntro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  studyBubble: {
    flex: 1,
    minWidth: 0,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  studyTail: {
    position: 'absolute',
    top: '50%',
    right: -spacing.xs,
    marginTop: -spacing.sm,
    width: spacing.lg,
    height: spacing.lg,
    transform: [{ rotate: '45deg' }],
  },
  studyMascot: {
    width: '40%',
    maxWidth: spacing.xxl * 4.5,
    aspectRatio: 3 / 2,
    flexShrink: 0,
    marginLeft: -spacing.xl,
    marginRight: -spacing.lg,
  },

  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  row: {
    gap: spacing.xs,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  term: {
    flex: 1,
    fontSize: fontSize.large,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
