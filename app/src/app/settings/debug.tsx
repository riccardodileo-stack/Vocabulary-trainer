// DEBUG (only with the app started from the computer, see _layout.tsx): everything that happens "by itself" in the app, on request.
// Windows (streak, medals, notices), end screens, sounds, vibrations, voices, reminders and tours:
// to check them on a phone without waiting for the right day or the right score.

import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ChoiceChips } from '@/components/ChoiceChips';
import { Confetti } from '@/components/Confetti';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { OutcomeCard } from '@/components/OutcomeCard';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { ACHIEVEMENT_RULES, MEDAL_TIERS, type AchievementId, type MedalTier } from '@/domain/achievements';
import { LANGUAGE_CODES, LANGUAGES, type LanguageCode } from '@/domain/languages';
import { SECTION_TOURS, type TourKind } from '@/domain/onboarding';
import { celebrates, outcomeHaptic, outcomeSound, type Outcome } from '@/domain/outcome';
import { STREAK_PARTIES, type StreakParty } from '@/domain/streakParty';
import { useT } from '@/i18n';
import { haptic, type HapticName } from '@/services/haptics';
import { ensureNotificationPermission, sendTestReminder } from '@/services/reminders';
import { playSound, soundsForScreen, type SoundName } from '@/services/sounds';
import { speak } from '@/services/speech';
import { useAccountStore } from '@/store/accountStore';
import { useCelebrationStore } from '@/store/celebrationStore';
import { useOnboardingStore } from '@/store/onboardingStore';
import { useSettingsStore } from '@/store/settingsStore';
import { spacing } from '@/theme';

const SOUNDS: SoundName[] = ['correct', 'wrong', 'finish', 'win', 'perfect', 'lose', 'fire'];
const HAPTICS: HapticName[] = ['tick', 'landed', 'refresh', 'right', 'wrong', 'added', 'neutral', 'down', 'success', 'perfect', 'medal', 'fire', ...STREAK_PARTIES];
const OUTCOMES: Outcome[] = ['perfect', 'great', 'ok', 'review', 'won', 'lost', 'tie', 'waiting'];
const TOURS: TourKind[] = ['start', ...SECTION_TOURS, 'all'];
const SAMPLES: Record<LanguageCode, string> = { en: 'weather', it: 'bicicletta', es: 'mañana', fr: 'fenêtre', de: 'Frühstück' };

/** The windows open over the tabs: the settings go away first. */
function overTheTabs(run: () => void) {
  router.dismissAll();
  if (router.canGoBack()) router.back();
  setTimeout(run, 500);
}

const PARTY_DAYS: Record<StreakParty, number> = { week: 7, fortnight: 14, month: 30, hundred: 100, year: 365 };

export default function DebugScreen() {
  const t = useT();
  const [medal, setMedal] = useState<AchievementId>(ACHIEVEMENT_RULES[0].id);
  /** `shown` changes at every press, so the same ending can be seen again. */
  const [ending, setEnding] = useState<{ outcome: Outcome; shown: number } | null>(null);
  useEffect(soundsForScreen, []);

  const showEnding = (outcome: Outcome) => {
    setEnding((current) => ({ outcome, shown: (current?.shown ?? 0) + 1 }));
    playSound(outcomeSound(outcome));
    haptic(outcomeHaptic(outcome));
  };

  const endingTitle = (outcome: Outcome) => ({ ...t.outcome, ...t.debug.challengeEndings })[outcome];

  const showMedal = (tier: MedalTier) => overTheTabs(() => useCelebrationStore.getState().addMedals([{ id: medal, tier }]));

  return (
    <>
      <Stack.Screen options={{ title: t.settings.debug }} />
      <Screen trackViewport>
        <Section title={t.debug.windows}>
          <ListGroup>
            <ListRow label={t.debug.streak} onPress={() => overTheTabs(() => useCelebrationStore.getState().celebrateStreak())} />
            <ListRow
              label={t.debug.streakAndMedal}
              hint={t.debug.streakAndMedalHint}
              onPress={() =>
                overTheTabs(() => {
                  useCelebrationStore.getState().celebrateStreak();
                  useCelebrationStore.getState().addMedals([{ id: medal, tier: 'gold' }]);
                })
              }
            />
            <ListRow label={t.debug.photoRemoved} onPress={() => useAccountStore.getState().setNotice('photo_removed')} />
            <ListRow
              label={t.debug.reminderOffer}
              hint={t.debug.reminderOfferHint}
              onPress={() => useSettingsStore.setState({ reminderOffered: false, reminderEnabled: false })}
            />
            <ListRow
              label={t.debug.notification}
              hint={t.debug.notificationHint}
              onPress={async () => {
                if (await ensureNotificationPermission(t.reminder.channel).catch(() => false)) await sendTestReminder(t.settings.debug, t.debug.notification);
              }}
            />
          </ListGroup>
        </Section>

        <Section title={t.debug.streakParties}>
          <Buttons
            names={STREAK_PARTIES}
            label={(party) => t.debug.streakParty[party]}
            onPress={(party) => overTheTabs(() => useCelebrationStore.getState().celebrateStreak(PARTY_DAYS[party]))}
          />
        </Section>

        <Section title={t.debug.medals}>
          <ChoiceChips
            options={ACHIEVEMENT_RULES.map(({ id }) => ({ value: id, label: t.achievements[id].title }))}
            value={[medal]}
            select="one"
            onChange={([id]) => id && setMedal(id)}
          />
          <Buttons names={MEDAL_TIERS} label={(tier) => t.medalTiers[tier]} onPress={showMedal} />
        </Section>

        <Section title={t.debug.endings}>
          <Buttons names={OUTCOMES} label={(outcome) => endingTitle(outcome)} onPress={showEnding} />
          {ending ? (
            <View key={ending.shown}>
              <OutcomeCard outcome={ending.outcome} title={endingTitle(ending.outcome)}>
                <AppText variant="display">8 / 10</AppText>
              </OutcomeCard>
            </View>
          ) : null}
        </Section>

        <Section title={t.debug.sounds} hint={t.debug.soundsHint}>
          <Buttons names={SOUNDS} label={(name) => name} onPress={playSound} />
        </Section>

        <Section title={t.debug.haptics}>
          <Buttons names={HAPTICS} label={(name) => name} onPress={haptic} />
        </Section>

        <Section title={t.debug.voices} hint={t.debug.voicesHint}>
          <Buttons
            names={LANGUAGE_CODES}
            label={(code) => `${LANGUAGES[code].flag} ${SAMPLES[code]}`}
            onPress={(code) => speak(SAMPLES[code], code)}
          />
        </Section>

        <Section title={t.debug.tours}>
          <Buttons
            names={TOURS}
            label={(kind) => t.debug.tour[kind]}
            onPress={(kind) =>
              overTheTabs(() => {
                router.navigate(kind === 'start' || kind === 'all' ? '/' : `/${kind}`);
                setTimeout(() => useOnboardingStore.getState().startTour(kind), 600);
              })
            }
          />
        </Section>
      </Screen>
      {ending && celebrates(ending.outcome) ? <Confetti key={ending.shown} /> : null}
    </>
  );
}

function Buttons<T extends string>({ names, label, onPress }: { names: readonly T[]; label: (name: T) => string; onPress: (name: T) => void }) {
  return (
    <View style={styles.buttons}>
      {names.map((name) => (
        <Button key={name} label={label(name)} size="sm" tone="secondary" onPress={() => onPress(name)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm } });
