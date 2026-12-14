// Main settings page: the theme and the privacy switch right here, everything else in categories.

import { router } from 'expo-router';

import { DebugSettings } from '@/components/DebugSettings';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { SegmentedControl } from '@/components/SegmentedControl';
import { DAILY_LEVEL_LABELS } from '@/components/StudySettings';
import { LANGUAGES } from '@/domain/languages';
import { useT } from '@/i18n';
import { formatTime } from '@/services/reminders';
import { useOnboardingStore } from '@/store/onboardingStore';
import { useSettingsStore, type ThemePreference } from '@/store/settingsStore';

export default function SettingsScreen() {
  const t = useT();
  const settings = useSettingsStore();

  const themeOptions: { value: ThemePreference; label: string }[] = [
    { value: 'system', label: t.settings.themeSystem },
    { value: 'light', label: t.settings.themeLight },
    { value: 'dark', label: t.settings.themeDark },
  ];

  const level = settings.dailyLevel === 'all' ? t.settings.dailyLevelAll : DAILY_LEVEL_LABELS[settings.dailyLevel];
  const languagesSummary = `${LANGUAGES[settings.studyLanguage].flag} → ${LANGUAGES[settings.nativeLanguage].flag} · ${level}`;

  return (
    <Screen>
      <Section title={t.settings.appearance}>
        <SegmentedControl
          options={themeOptions}
          value={settings.themePreference}
          onChange={settings.setThemePreference}
        />
      </Section>

      <ListGroup>
        <ListRow
          label={t.settings.languagesCategory}
          value={languagesSummary}
          onPress={() => router.push('/settings/languages')}
        />
        <ListRow
          label={t.settings.sounds}
          value={settings.soundsEnabled ? t.settings.on : t.settings.off}
          onPress={() => router.push('/settings/sounds')}
        />
        <ListRow
          label={t.settings.notifications}
          value={settings.reminderEnabled ? formatTime(settings.reminderTime) : t.settings.off}
          onPress={() => router.push('/settings/notifications')}
        />
        <ListRow label={t.importList.title} onPress={() => router.push('/settings/import-list')} />
        <ListRow label={t.settings.backup} onPress={() => router.push('/settings/backup')} />
        <ListRow
          label={t.settings.tour}
          onPress={() => {
            // Closes the settings, then the tour starts from the Home
            router.back();
            setTimeout(() => useOnboardingStore.getState().startTour(), 400);
          }}
        />
      </ListGroup>

      <Section title={t.settings.privacy} hint={settings.shareStats ? t.settings.shareStatsOn : t.settings.shareStatsOff}>
        <ListGroup>
          <ListRow
            label={t.settings.shareStats}
            toggle={{ value: settings.shareStats, onChange: settings.setShareStats }}
          />
        </ListGroup>
      </Section>

      {/* DEBUG: to remove before the release */}
      <DebugSettings />
    </Screen>
  );
}
