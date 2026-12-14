// Question 2: the user's own language (the translations are written in it).

import { router } from 'expo-router';

import { OnboardingFrame } from '@/components/OnboardingFrame';
import { OptionList } from '@/components/OptionList';
import { LANGUAGES, studyLanguagesFor } from '@/domain/languages';
import { useT } from '@/i18n';
import { useSettingsStore } from '@/store/settingsStore';

export default function OnboardingNative() {
  const t = useT();
  const studyLanguage = useSettingsStore((state) => state.studyLanguage);
  const nativeLanguage = useSettingsStore((state) => state.nativeLanguage);
  const setNativeLanguage = useSettingsStore((state) => state.setNativeLanguage);

  return (
    <OnboardingFrame step={2} title={t.onboarding.nativeTitle} hint={t.onboarding.nativeHint} onContinue={() => router.push('/onboarding/level')}>
      <OptionList
        options={studyLanguagesFor(studyLanguage).map((code) => ({ value: code, label: t.languages[code], icon: LANGUAGES[code].flag }))}
        value={nativeLanguage}
        onChange={setNativeLanguage}
      />
    </OnboardingFrame>
  );
}
