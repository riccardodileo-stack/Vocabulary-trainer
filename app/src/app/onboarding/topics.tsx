// Question 4 (optional): favourite topics (the categories of the words of the day).

import { router } from 'expo-router';

import { ChoiceChips } from '@/components/ChoiceChips';
import { OnboardingFrame } from '@/components/OnboardingFrame';
import { TopicIcon } from '@/components/TopicBadge';
import { TOPIC_IDS } from '@/domain/topics';
import { useT } from '@/i18n';
import { useSettingsStore } from '@/store/settingsStore';

export default function OnboardingTopics() {
  const t = useT();
  const topics = useSettingsStore((state) => state.dailyTopics);
  const setDailyTopics = useSettingsStore((state) => state.setDailyTopics);

  return (
    <OnboardingFrame step={4} title={t.onboarding.topicsTitle} hint={t.onboarding.topicsHint} onContinue={() => router.push('/onboarding/words')}>
      <ChoiceChips
        options={TOPIC_IDS.map((topic) => ({ value: topic, label: t.topicsShort[topic], icon: <TopicIcon topic={topic} /> }))}
        value={topics}
        onChange={setDailyTopics}
        allLabel={t.daily.topicsAll}
      />
    </OnboardingFrame>
  );
}
