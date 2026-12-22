import { GorichecoHome } from '@/components/goricheco/GorichecoHome';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StreakTile } from '@/components/ProfileVisuals';
import { AppText } from '@/components/AppText';
import { DailyWordsCard } from '@/components/DailyWordsCard';
import { GoalBar } from '@/components/GoalBar';
import { HomeAddWordCard } from '@/components/HomeAddWordCard';
import { LanguagePairChip } from '@/components/LanguagePairChip';
import { Screen } from '@/components/Screen';
import { TourTarget } from '@/components/tour/TourTarget';
import { dayKey } from '@/domain/dates';
import { dailyReview, isMastered } from '@/domain/review';
import { useT, useUiLanguage } from '@/i18n';
import { useProfileStore } from '@/store/profileStore';
import { useActivePair, useSettingsStore } from '@/store/settingsStore';
import { useWordsOfPair } from '@/store/wordStore';
import { useOnboardingStore } from '@/store/onboardingStore';
import { barHeight, fontSize, iconSize, radius, spacing, touchTarget, useTheme } from '@/theme';

const SYMBOLS = {
  words: { ios: 'book.fill', android: 'menu_book', web: 'menu_book' },
  learned: { ios: 'checkmark.seal.fill', android: 'verified', web: 'verified' },
  goal: { ios: 'scope', android: 'track_changes', web: 'track_changes' },
  next: { ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' },
} as const;


export default function HomeScreen() {
  const t = useT();
  const language = useUiLanguage();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const largeText = fontScale >= 1.4;
  const pair = useActivePair();
  const words = useWordsOfPair(pair);
  const name = useProfileStore((state) => state.name)?.trim();
  const greeting = name ? t.home.greetingName(name) : t.home.greeting;

  const today = dayKey();
  // During the guided tour the 3D mascot stands still: the tour stays smooth
  const tourActive = useOnboardingStore((state) => state.tourActive);
  const numberFormat = new Intl.NumberFormat(language);

  const goal = useSettingsStore((state) => state.dailyGoal);
  const review = dailyReview(words, goal, today);
  const masteredCount = words.filter(isMastered).length;
  const reviewMessage = words.length === 0
    ? t.home.reviewNoWords
    : review.left > 0
      ? review.done > 0
        ? t.home.reviewLeft(review.left)
        : t.home.reviewDue(review.left)
      : review.waiting > 0
        ? t.home.reviewGoalReached
        : t.home.reviewDone;
  const startReview = () =>
    router.push({
      pathname: '/quiz',
      // What is left of today's goal; once reached, "Train again" asks as many again
      params: { direction: 'forward', mode: 'due', count: String(goal === 0 ? 0 : review.left || goal) },
    });

  const stats = [
    {
      id: 'words',
      value: words.length,
      label: t.home.wordsStat(words.length),
      symbol: SYMBOLS.words,
      tint: colors.primaryStrong,
      chip: colors.primarySoft,
      backdropOpacity: 0.14,
      hint: t.home.wordsOpen,
      onPress: () => router.navigate('/words'),
    },
    {
      id: 'learned',
      value: masteredCount,
      label: t.home.masteredStat,
      symbol: SYMBOLS.learned,
      tint: colors.homeLearned,
      chip: colors.homeLearnedSoft,
      backdropOpacity: 0.17,
      hint: t.home.learnedOpen,
      onPress: () => router.navigate('/learned-words'),
    },
  ];

  return (
    <Screen
      tab="/"
      trackViewport
      contentContainerStyle={Platform.OS === 'android' && { paddingTop: insets.top + spacing.lg }}
    >
      <GorichecoHome
        greeting={greeting}
        bubbleColor={colors.card}
        compact={largeText}
        visible={!tourActive}
        languageSelector={
          <TourTarget id="home.languages">
            <LanguagePairChip pair={pair} compact onPress={() => router.push('/languages')} />
          </TourTarget>
        }
      />

      <TourTarget id="home.stats">
      <View style={[styles.stats, largeText && styles.statsStacked]}>
        <StreakTile stacked={largeText} />
        {stats.map((stat) => {
          const value = numberFormat.format(stat.value);

          return (
              <Pressable
              key={stat.id}
              accessible
              accessibilityRole="button"
              accessibilityHint={stat.hint}
              onPress={stat.onPress}
              accessibilityLabel={`${value} ${stat.label}`}
              style={({ pressed }) => [
                styles.stat,
                !largeText && styles.statInRow,
                { backgroundColor: colors.card, borderColor: colors.border },
                pressed && styles.pressed,
              ]}>
              <SymbolView
                name={stat.symbol}
                size={spacing.xxl * 3}
                tintColor={stat.tint}
                accessible={false}
                pointerEvents="none"
                style={[styles.statBackdrop, { opacity: stat.backdropOpacity }]}
              />
              <View style={styles.statTop}>
                <View style={[styles.statIcon, { backgroundColor: stat.chip }]}>
                  <SymbolView name={stat.symbol} size={iconSize.sm} tintColor={stat.tint} accessible={false} />
                </View>
              </View>
              <AppText variant="display" style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>
                {value}
              </AppText>
              <AppText variant="small" color="textMuted">
                {stat.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      </TourTarget>

      <TourTarget id="home.add">
        <HomeAddWordCard key={`${pair.source}-${pair.target}`} pair={pair} />
      </TourTarget>
      <TourTarget id="home.review">
      <View style={[styles.review, { backgroundColor: colors.homeReviewSurface }]}>
        <View pointerEvents="none" style={[styles.reviewHalo, { borderColor: colors.homeReviewStroke }]} />
        <View style={styles.reviewHeader}>
          <View style={styles.reviewCopy}>
            <AppText variant="title" color="homeReviewText" accessibilityRole="header">
              {t.home.reviewTitle}
            </AppText>
            <AppText color="homeReviewMuted">{reviewMessage}</AppText>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.goal.open(goal)}
            onPress={() => router.push('/daily-goal')}
            hitSlop={spacing.sm}
            style={({ pressed }) => [
              styles.goalChip,
              { backgroundColor: colors.homeReviewFill, borderColor: colors.homeReviewStroke },
              pressed && styles.pressed,
            ]}>
            <SymbolView name={SYMBOLS.goal} size={iconSize.sm} tintColor={colors.homeReviewTint} accessible={false} />
            <AppText variant="bodyBold" color="homeReviewText">
              {goal === 0 ? t.goal.all : goal}
            </AppText>
          </Pressable>
        </View>

        {review.target > 0 ? (
          <View style={styles.goal}>
            <View style={[styles.goalTrack, { backgroundColor: colors.homeReviewFill }]}>
              <GoalBar progress={Math.min(1, review.done / review.target)} color={colors.homeReviewTint} />
            </View>
            <View style={styles.goalRow}>
              <AppText variant="bodyBold" color="homeReviewText" style={styles.reviewButtonLabel}>
                {t.home.reviewProgress(Math.min(review.done, review.target), review.target)}
              </AppText>
              {review.waiting > 0 ? (
                <AppText variant="small" color="homeReviewMuted">
                  {t.home.reviewWaiting(review.waiting)}
                </AppText>
              ) : null}
            </View>
          </View>
        ) : null}

        {review.left > 0 || review.waiting > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={startReview}
            style={({ pressed }) => [
              styles.reviewButton,
              // Once the goal is reached going on is a choice, not the thing to do
              { backgroundColor: review.left > 0 ? colors.homeReviewAction : colors.homeReviewFill },
              pressed && styles.pressed,
            ]}>
            <AppText variant="bodyBold" color={review.left > 0 ? 'homeReviewOnAction' : 'homeReviewText'} style={styles.reviewButtonLabel}>
              {review.left === 0 ? t.quiz.again : review.done > 0 ? t.home.reviewContinue : t.home.reviewStart}
            </AppText>
            <SymbolView
              name={SYMBOLS.next}
              size={iconSize.md}
              tintColor={review.left > 0 ? colors.homeReviewOnAction : colors.homeReviewText}
              accessible={false}
            />
          </Pressable>
        ) : null}
      </View>

      </TourTarget>

      <TourTarget id="home.daily">
        <DailyWordsCard />
      </TourTarget>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: spacing.sm },
  statsStacked: { flexDirection: 'column' },
  stat: {
    padding: spacing.md,
    gap: spacing.xs,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  statInRow: { flex: 1, minWidth: 0 },
  statBackdrop: { position: 'absolute', top: -spacing.xl, right: -spacing.xl },
  statTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statIcon: {
    width: spacing.xxl,
    height: spacing.xxl,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: { fontSize: fontSize.hero },
  review: {
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.lg,
    overflow: 'hidden',
  },
  reviewHalo: {
    position: 'absolute',
    width: spacing.xxl * 6,
    height: spacing.xxl * 6,
    top: -spacing.xxl * 2,
    right: -spacing.xxl,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  reviewCopy: { flex: 1, gap: spacing.xs },
  goalChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: touchTarget - spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  goal: { gap: spacing.sm },
  goalTrack: { height: barHeight, borderRadius: radius.pill, overflow: 'hidden' },
  goalRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  reviewButton: {
    minHeight: touchTarget + spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  reviewButtonLabel: { flex: 1 },
  pressed: { opacity: 0.78 },
});