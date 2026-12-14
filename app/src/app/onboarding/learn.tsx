// Question 1: the language to learn.

import { router } from 'expo-router';

import { OnboardingFrame } from '@/components/OnboardingFrame';
import { OptionList } from '@/components/OptionList';
import { LANGUAGE_CODES, LANGUAGES, type LanguageCode } from '@/domain/languages';
import { useT } from '@/i18n';
import { useSettingsStore } from '@/store/settingsStore';

export default function OnboardingLearn() {
  const t = useT();
  const studyLanguage = useSettingsStore((state) => state.studyLanguage);

  const choose = (code: LanguageCode) => {
    const { nativeLanguage } = useSettingsStore.getState();
    // The two can't be the same: the own language is asked next anyway
    useSettingsStore.setState(
      code === nativeLanguage ? { studyLanguage: code, nativeLanguage: code === 'en' ? 'it' : 'en' } : { studyLanguage: code }
    );
  };

  return (
    <OnboardingFrame step={1} title={t.onboarding.learnTitle} hint={t.onboarding.learnHint} onContinue={() => router.push('/onboarding/native')}>
      <OptionList
        options={LANGUAGE_CODES.map((code) => ({ value: code, label: t.languages[code], icon: LANGUAGES[code].flag }))}
        value={studyLanguage}
        onChange={choose}
      />
    </OnboardingFrame>
  );
}
