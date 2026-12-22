// The goal of the day, from the settings (the same choice as in Home).

import { GoalPicker } from '@/components/GoalPicker';
import { Screen } from '@/components/Screen';

export default function GoalSettingsScreen() {
  return (
    <Screen>
      <GoalPicker />
    </Screen>
  );
}
