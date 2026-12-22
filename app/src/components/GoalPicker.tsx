// How many words to review in a day (settingsStore.dailyGoal): used by the sheet opened from the
// review card in Home and by the settings.

import { SegmentedControl } from '@/components/SegmentedControl';
import { Section } from '@/components/Section';
import { DAILY_GOALS } from '@/domain/review';
import { useT } from '@/i18n';
import { useSettingsStore } from '@/store/settingsStore';

export function GoalPicker() {
  const t = useT();
  const goal = useSettingsStore((state) => state.dailyGoal);
  const setGoal = useSettingsStore((state) => state.setDailyGoal);
  const options = DAILY_GOALS.map((value) => ({ value: String(value), label: value === 0 ? t.goal.all : String(value) }));

  return (
    <Section title={t.goal.words} hint={goal === 0 ? t.goal.hintAll : t.goal.hint}>
      <SegmentedControl options={options} value={String(goal)} onChange={(value) => setGoal(Number(value))} />
    </Section>
  );
}
