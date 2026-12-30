// Main settings page: the theme and the privacy switch right here, everything else in categories.

import { router } from 'expo-router';

import { DebugSettings } from '@/components/DebugSettings';
import { openLegalPage } from '@/components/LegalLinks';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { SegmentedControl } from '@/components/SegmentedControl';
import { DAILY_LEVEL_LABELS } from '@/components/StudySettings';
import { LEGAL_URLS } from '@/content/legal';
import { LANGUAGES } from '@/domain/languages';
import type { LetterCase } from '@/domain/text';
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

  const letterCaseOptions: { value: LetterCase; label: string; hint: string }[] = [
    { value: 'upper', label: t.settings.letterCaseUpper, hint: t.settings.letterCaseUpperExample },
    { value: 'lower', label: t.settings.letterCaseLower, hint: t.settings.letterCaseLowerExample },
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

      <Section title={t.settings.letterCase} hint={t.settings.letterCaseHint}>
        <SegmentedControl options={letterCaseOptions} value={settings.letterCase} onChange={settings.setLetterCase} />
      </Section>

      <ListGroup>
        <ListRow
          label={t.settings.languagesCategory}
          value={languagesSummary}
          onPress={() => router.push('/settings/languages')}
        />
        <ListRow
          label={t.goal.title}
          value={settings.dailyGoal === 0 ? t.goal.all : String(settings.dailyGoal)}
          onPress={() => router.push('/settings/goal')}
        />
        <ListRow
          label={t.settings.sounds}
          value={
            settings.soundsEnabled && settings.hapticsEnabled
              ? t.settings.on
              : settings.soundsEnabled
                ? t.settings.onlySounds
                : settings.hapticsEnabled
                  ? t.settings.onlyHaptics
                  : t.settings.off
          }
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
            setTimeout(() => useOnboardingStore.getState().startTour('all'), 400);
          }}
        />
      </ListGroup>

      <Section title={t.feedback.sectionTitle}>
        <ListGroup>
          <ListRow label={t.feedback.title} onPress={() => router.push('/settings/feedback')} />
        </ListGroup>
      </Section>

      <Section title={t.settings.privacy} hint={settings.shareStats ? t.settings.shareStatsOn : t.settings.shareStatsOff}>
        <ListGroup>
          <ListRow
            label={t.settings.shareStats}
            toggle={{ value: settings.shareStats, onChange: settings.setShareStats }}
          />
          <ListRow
            label={t.settings.usageStats}
            toggle={{ value: settings.usageStats, onChange: settings.setUsageStats }}
          />
          <ListRow label={t.safety.blockedUsers} onPress={() => router.push('/settings/blocked')} />
        </ListGroup>
      </Section>

      <Section title={t.profile.accountTitle}>
        <ListGroup>
          <ListRow label={t.settings.account} onPress={() => router.push('/settings/account')} />
        </ListGroup>
      </Section>

      <Section title={t.legal.sectionTitle}>
        <ListGroup>
          {/* The web pages appear once published (content/legal.ts) */}
          {LEGAL_URLS.privacy ? <ListRow label={t.legal.privacy} onPress={() => openLegalPage('privacy')} /> : null}
          {LEGAL_URLS.terms ? <ListRow label={t.legal.terms} onPress={() => openLegalPage('terms')} /> : null}
          {LEGAL_URLS.deletion ? <ListRow label={t.legal.deletion} onPress={() => openLegalPage('deletion')} /> : null}
          <ListRow label={t.legal.credits} onPress={() => router.push('/settings/credits')} />
        </ListGroup>
      </Section>

      {/* Only with the app started from the computer: not in a published version */}
      {__DEV__ ? <DebugSettings /> : null}
    </Screen>
  );
}
