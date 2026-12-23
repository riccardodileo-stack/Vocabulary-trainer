// Sounds and vibration settings: two separate switches and the strength of the vibration (services/sounds.ts, services/haptics.ts).

import { Platform } from 'react-native';

import { ListGroup, ListRow } from '@/components/ListGroup';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useT } from '@/i18n';
import { haptic } from '@/services/haptics';
import { playSound } from '@/services/sounds';
import { HAPTIC_STRENGTHS, useSettingsStore, type HapticStrength } from '@/store/settingsStore';

export default function SoundsSettingsScreen() {
  const t = useT();
  const soundsEnabled = useSettingsStore((state) => state.soundsEnabled);
  const setSoundsEnabled = useSettingsStore((state) => state.setSoundsEnabled);
  const hapticsEnabled = useSettingsStore((state) => state.hapticsEnabled);
  const hapticsStrength = useSettingsStore((state) => state.hapticsStrength);
  const setHapticsStrength = useSettingsStore((state) => state.setHapticsStrength);
  const setHapticsEnabled = useSettingsStore((state) => state.setHapticsEnabled);

  const toggleSounds = (enabled: boolean) => {
    setSoundsEnabled(enabled);
    if (enabled) {
      // Let the user hear what they just turned on
      playSound('correct');
    }
  };

  const toggleHaptics = (enabled: boolean) => {
    setHapticsEnabled(enabled);
    if (enabled) {
      // Let the user feel what they just turned on
      haptic('right');
    }
  };

  const changeStrength = (strength: HapticStrength) => {
    setHapticsStrength(strength);
    // Felt at once, to compare them
    haptic('right');
  };

  return (
    <Screen>
      <Section title={t.settings.sounds} hint={Platform.OS === 'android' ? t.settings.soundsHintAndroid : t.settings.soundsHint}>
        <ListGroup>
          <ListRow label={t.settings.soundsLabel} toggle={{ value: soundsEnabled, onChange: toggleSounds }} />
          <ListRow label={t.settings.hapticsLabel} toggle={{ value: hapticsEnabled, onChange: toggleHaptics }} />
        </ListGroup>
      </Section>
      {hapticsEnabled ? (
        <Section title={t.settings.hapticsStrength} hint={t.settings.hapticsStrengthHint}>
          <SegmentedControl
            options={HAPTIC_STRENGTHS.map((value) => ({ value, label: t.settings.hapticsStrengths[value] }))}
            value={hapticsStrength}
            onChange={changeStrength}
          />
        </Section>
      ) : null}
    </Screen>
  );
}
