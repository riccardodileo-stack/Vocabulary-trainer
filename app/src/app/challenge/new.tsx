// New challenge: the friend, the words (built-in list or the two vocabularies in turn), written
// or multiple choice, words per round and, for the list, language, level, topics ("All", or
// "Filter" to open the topics and choose) and a random topic each round. "Challenge!" makes round 1 here on the phone (domain/challenge.ts), sends it
// to the server and opens it to be played: the friend plays it after.
// Params: friendId (optional, from a friend's profile).

import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Appear } from '@/components/Appear';
import { ChallengeSymbol, PlayerAvatar } from '@/components/ChallengeParts';
import { ChoiceChips } from '@/components/ChoiceChips';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { NumberStepper } from '@/components/NumberStepper';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { SegmentedControl } from '@/components/SegmentedControl';
import { DAILY_LEVEL_LABELS } from '@/components/StudySettings';
import { TopicIcon } from '@/components/TopicBadge';
import { CHALLENGE_BANK, WORD_BANK } from '@/content/wordBank';
import { accountProblem, groupFriends, type FriendEntry } from '@/domain/account';
import {
  answerLanguageFor,
  buildBankRound,
  buildDictionaryRound,
  CHALLENGE_ROUND_CHOICES,
  roundsToWin,
  type ChallengeRounds,
  type StoredQuestion,
  CHALLENGE_COUNT_MAX,
  CHALLENGE_COUNT_MIN,
  canStartChallenge,
  clampChallengeCount,
  defaultChallengeSettings,
  roundTopic,
  type ChallengeQuiz,
  type ChallengeSettings,
  type ChallengeWords,
} from '@/domain/challenge';
import type { DailyLevel } from '@/domain/dailyWords';
import { LANGUAGE_CODES, LANGUAGES, type LanguageCode } from '@/domain/languages';
import { TOPIC_IDS } from '@/domain/topics';
import { refreshChallenges } from '@/hooks/useChallengeSync';
import { useT } from '@/i18n';
import { fetchFriends } from '@/services/account';
import { createChallenge } from '@/services/challenges';
import { fetchFriendProfile } from '@/services/profileStats';
import { withExamples } from '@/services/challengeExamples';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { useChallengeStore } from '@/store/challengeStore';
import { useActivePair } from '@/store/settingsStore';
import { useWordsOfPair } from '@/store/wordStore';
import { radius, spacing, useTheme } from '@/theme';

/** What we know of the friend's languages (from their profile, when they share it). */
type FriendLanguages = { native: LanguageCode | null; studied: LanguageCode[] } | null;

export default function NewChallengeScreen() {
  const t = useT();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ friendId?: string }>();
  const pair = useActivePair();
  const myWords = useWordsOfPair(pair);
  const tokens = useChallengeStore((state) => state.tokens);
  const unlimited = useChallengeStore((state) => state.unlimited);
  const canStart = canStartChallenge({ tokens, unlimited });
  const [friends, setFriends] = useState<FriendEntry[] | null>(null);
  const [friendId, setFriendId] = useState<string | null>(params.friendId ?? null);
  const [friendLanguages, setFriendLanguages] = useState<FriendLanguages>(null);
  const [settings, setSettings] = useState<ChallengeSettings>(() => defaultChallengeSettings(pair.source, pair.target));
  const [sending, setSending] = useState(false);
  // Topics: "All" or "Filter" (the topics open and some can be chosen)
  const [filtering, setFiltering] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const change = (patch: Partial<ChallengeSettings>) => setSettings((current) => ({ ...current, ...patch }));

  useEffect(() => {
    fetchFriends()
      .then((entries) => setFriends(groupFriends(entries).friends))
      .catch((error) => setProblem(t.account.problems[accountProblem(error)]));
  }, [t]);

  // The friend's languages, to warn when the vocabularies in turn can't work
  useEffect(() => {
    if (!friendId) {
      return;
    }
    let cancelled = false;
    fetchFriendProfile(friendId)
      .then((profile) => {
        if (!cancelled) {
          setFriendLanguages(
            profile.stats ? { native: profile.stats.nativeLanguage, studied: profile.stats.languages.map((l) => l.code) } : null
          );
        }
      })
      .catch(() => !cancelled && setFriendLanguages(null));
    return () => {
      cancelled = true;
    };
  }, [friendId]);

  const friend = friends?.find((entry) => entry.id === friendId) ?? null;
  const bank = settings.words === 'bank';
  // Vocabularies in turn: the pair the user studies now
  const effective: ChallengeSettings = bank ? settings : { ...settings, source: pair.source, target: pair.target };
  const sameLanguages =
    !friendLanguages || (friendLanguages.native === pair.target && friendLanguages.studied.includes(pair.source));

  const start = async () => {
    if (!friend) {
      return;
    }
    setSending(true);
    setProblem(null);
    try {
      const topic = roundTopic(effective);
      const built = bank
        ? buildBankRound(CHALLENGE_BANK, effective, topic, pair.target)
        : buildDictionaryRound(myWords, WORD_BANK, effective, pair);
      // A sentence for the "Example" help, the same for both players
      const questions = await withExamples<StoredQuestion>(built, WORD_BANK, { source: effective.source, target: answerLanguageFor(effective, pair.target) });
      const id = await createChallenge(friend.id, effective, questions, topic);
      refreshChallenges();
      router.replace({ pathname: '/challenge/play', params: { id, n: '1' } });
    } catch (error) {
      const message = String((error as { message?: unknown })?.message ?? '');
      const known = (['already_playing', 'too_many', 'not_friends', 'no_tokens'] as const).find((code) => message.includes(code));
      if (known === 'no_tokens') refreshChallenges();
      setProblem(known ? t.challenges.errors[known] : t.account.problems[accountProblem(error)]);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: t.challenges.newChallenge, headerLargeTitle: false }} />

      <Screen>
        <Section title={t.challenges.friend}>
          {friends === null ? <AppText color="textMuted">{t.friendProfile.loading}</AppText> : null}
          {friends && friends.length === 0 ? <AppText color="textMuted">{t.challenges.noFriends}</AppText> : null}
          <View style={styles.friends}>
            {(friends ?? []).map((entry) => {
              const selected = entry.id === friendId;
              return (
                <Pressable
                  key={entry.id}
                  onPress={() => setFriendId(entry.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`@${entry.nickname}`}
                  style={[
                    styles.friend,
                    { borderColor: selected ? colors.primary : colors.border, backgroundColor: selected ? colors.primarySoft : colors.card },
                  ]}>
                  <PlayerAvatar player={{ id: entry.id, nickname: entry.nickname, avatar: entry.avatar, photoPath: entry.photo_path }} size={40} />
                  <AppText variant="small" numberOfLines={1} color={selected ? 'primaryStrong' : 'text'}>
                    @{entry.nickname}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </Section>

        <Section title={t.challenges.words}>
          <SegmentedControl<ChallengeWords>
            options={[
              { value: 'bank', label: t.challenges.wordsBank },
              { value: 'dictionaries', label: t.challenges.wordsDictionaries },
            ]}
            value={settings.words}
            onChange={(words) => change({ words })}
          />
          <AppText variant="small" color="textMuted">
            {bank
              ? t.challenges.wordsBankHint
              : t.challenges.wordsDictionariesHint(`${LANGUAGES[pair.source].flag} → ${LANGUAGES[pair.target].flag}`)}
          </AppText>
          {!bank && friend && !sameLanguages ? (
            <AppText variant="small" color="warning">
              {t.challenges.differentLanguages(friend.nickname)}
            </AppText>
          ) : null}
        </Section>

        <Section title={t.challenges.quiz}>
          <SegmentedControl<ChallengeQuiz>
            options={[
              { value: 'choice', label: t.challenges.quizChoice },
              { value: 'written', label: t.challenges.quizWritten },
            ]}
            value={settings.quiz}
            onChange={(quiz) => change({ quiz })}
          />
        </Section>

        <Section title={t.challenges.roundCount} hint={t.challenges.roundCountHint(settings.rounds, roundsToWin(settings.rounds))}>
          <SegmentedControl<string>
            options={CHALLENGE_ROUND_CHOICES.map((rounds) => ({ value: String(rounds), label: String(rounds) }))}
            value={String(settings.rounds)}
            onChange={(value) => change({ rounds: Number(value) as ChallengeRounds })}
          />
        </Section>

        <Section title={t.challenges.count}>
          <NumberStepper
            value={settings.count}
            onChange={(count) => change({ count: clampChallengeCount(count) })}
            min={CHALLENGE_COUNT_MIN}
            max={CHALLENGE_COUNT_MAX}
            accessibilityLabel={t.challenges.count}
            decreaseLabel={t.train.countLess}
            increaseLabel={t.train.countMore}
          />
        </Section>

        {bank ? (
          <>
            <Section title={t.challenges.language}>
              <SegmentedControl<LanguageCode>
                options={LANGUAGE_CODES.filter((code) => code !== pair.target).map((code) => ({ value: code, label: LANGUAGES[code].flag }))}
                value={settings.source}
                onChange={(source) => change({ source })}
              />
              {friend && friendLanguages?.native === settings.source ? (
                <AppText variant="small" color="warning">
                  {t.challenges.friendOwnLanguage(friend.nickname, t.languages[answerLanguageFor(settings, friendLanguages.native)])}
                </AppText>
              ) : null}
            </Section>

            <Section title={t.challenges.level}>
              <SegmentedControl<DailyLevel>
                options={[
                  { value: 'all', label: t.settings.dailyLevelAll },
                  ...(['beginner', 'intermediate', 'advanced'] as const).map((level) => ({ value: level, label: DAILY_LEVEL_LABELS[level] })),
                ]}
                value={settings.level}
                onChange={(level) => change({ level })}
              />
            </Section>

            <Section title={t.challenges.topics}>
              <SegmentedControl<'all' | 'filter'>
                options={[
                  { value: 'all', label: t.daily.topicsAll },
                  {
                    value: 'filter',
                    label: settings.topics.length > 0 ? `${t.filters.button} (${settings.topics.length})` : t.filters.button,
                  },
                ]}
                value={filtering ? 'filter' : 'all'}
                onChange={(choice) => {
                  setFiltering(choice === 'filter');
                  if (choice === 'all') change({ topics: [] });
                }}
              />
              {filtering ? (
                <Appear from="down">
                  <View style={styles.topics}>
                    <ChoiceChips
                      options={TOPIC_IDS.map((topic) => ({ value: topic, label: t.topicsShort[topic], icon: <TopicIcon topic={topic} /> }))}
                      value={settings.topics}
                      onChange={(topics) => change({ topics })}
                    />
                    <AppText variant="small" color="textMuted">
                      {t.challenges.topicsFilterHint}
                    </AppText>
                  </View>
                </Appear>
              ) : null}
              <ListGroup>
                <ListRow
                  icon={<ChallengeSymbol name="dice" size={22} />}
                  label={t.challenges.randomTopic}
                  toggle={{ value: settings.randomTopic, onChange: (randomTopic) => change({ randomTopic }) }}
                />
              </ListGroup>
              <AppText variant="small" color="textMuted">
                {settings.randomTopic ? t.challenges.randomTopicOn : t.challenges.randomTopicOff}
              </AppText>
            </Section>
          </>
        ) : null}

        <AppText color="textMuted">{t.challenges.rules}</AppText>

        {problem ? <AppText color="danger">{problem}</AppText> : null}
        {!unlimited ? (
          <AppText variant="small" color={canStart ? 'textMuted' : 'danger'} style={styles.centered}>
            {canStart ? t.challenges.cost(tokens) : t.challenges.noTokens}
          </AppText>
        ) : null}
        <Button
          label={friend ? t.challenges.send(friend.nickname) : t.challenges.chooseFriend}
          onPress={start}
          icon={<ChallengeSymbol name="duel" color="onPrimary" />}
          disabled={!friend || sending || !canStart}
        />
      </Screen>
      <LoadingOverlay visible={sending} label={t.challenges.preparing} />
    </>
  );
}

const styles = StyleSheet.create({
  friends: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  friend: {
    alignItems: 'center',
    gap: spacing.xs,
    width: 92,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1.5,
  },
  topics: {
    gap: spacing.sm,
  },
  centered: {
    textAlign: 'center',
  },
});
