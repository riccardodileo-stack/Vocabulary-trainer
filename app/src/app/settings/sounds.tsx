// Sounds and vibration settings: two separate switches (services/sounds.ts, services/haptics.ts).

import { Platform } from 'react-native';

import { ListGroup, ListRow } from '@/components/ListGroup';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { useT } from '@/i18n';
import { haptic } from '@/services/haptics';
import { playSound } from '@/services/sounds';
import { useSettingsStore } from '@/store/settingsStore';

export default function SoundsSettingsScreen() {
  const t = useT();
  const soundsEnabled = useSettingsStore((state) => state.soundsEnabled);
  const setSoundsEnabled = useSettingsStore((state) => state.setSoundsEnabled);
  const hapticsEnabled = useSettingsStore((state) => state.hapticsEnabled);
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

  return (
    <Screen>
      <Section title={t.settings.sounds} hint={Platform.OS === 'android' ? t.settings.soundsHintAndroid : t.settings.soundsHint}>
        <ListGroup>
          <ListRow label={t.settings.soundsLabel} toggle={{ value: soundsEnabled, onChange: toggleSounds }} />
          <ListRow label={t.settings.hapticsLabel} toggle={{ value: hapticsEnabled, onChange: toggleHaptics }} />
        </ListGroup>
      </Section>
    </Screen>
  );
}
