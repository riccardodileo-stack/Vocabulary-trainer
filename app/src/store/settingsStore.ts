// User preferences: theme, app language, native and studied language, daily words level,
// sounds, the daily reminder and the last number of quiz questions.

import { getLocales } from 'expo-localization';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { DailyLevel } from '@/domain/dailyWords';
import type { PartOfSpeech } from '@/domain/partOfSpeech';
import { clampQuizCount, QUIZ_CUSTOM_DEFAULT } from '@/domain/quiz';
import { DAILY_GOAL_DEFAULT } from '@/domain/review';
import type { LetterCase } from '@/domain/text';
import type { TopicId } from '@/domain/topics';
import { isLanguageCode, studyLanguagesFor, type LanguageCode, type LanguagePair } from '@/domain/languages';
import type { UiLanguage } from '@/i18n';

import { persistStorage } from './persistStorage';

export type ThemePreference = 'system' | 'light' | 'dark';

export type QuizCountChoice = '10' | '20' | '0' | 'custom';

export const HAPTIC_STRENGTHS = ['light', 'normal', 'strong'] as const;
export type HapticStrength = (typeof HAPTIC_STRENGTHS)[number];

type SettingsState = {
  themePreference: ThemePreference;
  /** 'system' follows the phone language. */
  uiLanguage: UiLanguage | 'system';
  nativeLanguage: LanguageCode;
  studyLanguage: LanguageCode;
  /** Difficulty of the words of the day. */
  dailyLevel: DailyLevel;
  /** Words to review in a day (domain/review.ts DAILY_GOALS); 0 = all. */
  dailyGoal: number;
  /** Categories of the words of the day; empty = all words. */
  dailyTopics: TopicId[];
  /** Short sounds for right / wrong answers in the quiz. */
  soundsEnabled: boolean;
  /** Vibrations (services/haptics.ts): answers, ends of quizzes and challenges, wheel, refresh, medals. */
  hapticsEnabled: boolean;
  hapticsStrength: HapticStrength;
  /** Daily local notification reminding to review. */
  reminderEnabled: boolean;
  /** Time of the reminder, minutes after midnight (e.g. 1080 = 18:00). */
  reminderTime: number;
  /** The reminder was offered after a training (once: components/ReminderOffer.tsx). */
  reminderOffered: boolean;
  /** Last choice of the number of questions: '10', '20', '0' (all) or 'custom'. */
  quizCountChoice: QuizCountChoice;
  /** The number used when quizCountChoice is 'custom'. */
  quizCustomCount: number;
  /** Topics chosen for the quiz; empty = every topic. */
  quizTopics: TopicId[];
  /** Kinds of word chosen for the quiz; empty = every kind. */
  quizPartsOfSpeech: PartOfSpeech[];
  /** Friends see languages, streak, medals and last learned words (off = only nick and photo). */
  shareStats: boolean;
  /** Anonymous usage statistics for the team (services/usage.ts). */
  usageStats: boolean;
  /** Words and translations shown with initial uppercase or lowercase (saved words don't change). */
  letterCase: LetterCase;
  /** The note "your friends now see…" was read (shown once, with the first friend: app/friends.tsx). */
  privacyNoteSeen: boolean;

  setPrivacyNoteSeen: () => void;
  setLetterCase: (letterCase: LetterCase) => void;
  setShareStats: (share: boolean) => void;
  setUsageStats: (on: boolean) => void;
  setQuizTopics: (topics: TopicId[]) => void;
  setQuizPartsOfSpeech: (kinds: PartOfSpeech[]) => void;

  setQuizCountChoice: (choice: QuizCountChoice) => void;
  setQuizCustomCount: (count: number) => void;
  setSoundsEnabled: (enabled: boolean) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setHapticsStrength: (strength: HapticStrength) => void;
  setReminderEnabled: (enabled: boolean) => void;
  setReminderTime: (minutes: number) => void;
  setReminderOffered: () => void;
  setDailyGoal: (goal: number) => void;
  setDailyLevel: (level: DailyLevel) => void;
  setDailyTopics: (topics: TopicId[]) => void;
  setThemePreference: (preference: ThemePreference) => void;
  setUiLanguage: (language: UiLanguage | 'system') => void;
  setNativeLanguage: (language: LanguageCode) => void;
  setStudyLanguage: (language: LanguageCode) => void;
};

function deviceLanguage(): LanguageCode {
  const code = getLocales()[0]?.languageCode;
  return isLanguageCode(code) ? code : 'en';
}

function defaultStudyLanguage(nativeLanguage: LanguageCode): LanguageCode {
  return nativeLanguage === 'en' ? 'es' : 'en';
}

const initialNativeLanguage = deviceLanguage();

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      themePreference: 'system',
      uiLanguage: 'system',
      nativeLanguage: initialNativeLanguage,
      studyLanguage: defaultStudyLanguage(initialNativeLanguage),
      dailyLevel: 'all',
      dailyGoal: DAILY_GOAL_DEFAULT,
      dailyTopics: [],
      soundsEnabled: true,
      hapticsEnabled: true,
      hapticsStrength: 'normal',
      reminderEnabled: false,
      reminderTime: 18 * 60,
      reminderOffered: false,
      quizCountChoice: '10',
      quizCustomCount: QUIZ_CUSTOM_DEFAULT,
      quizTopics: [],
      quizPartsOfSpeech: [],
      // Off until the user turns it on (privacy by default, GDPR art. 25): asked with the first friend
      shareStats: false,
      usageStats: true,
      letterCase: 'upper',
      privacyNoteSeen: false,

      setPrivacyNoteSeen: () => set({ privacyNoteSeen: true }),
      setLetterCase: (letterCase) => set({ letterCase }),
      setShareStats: (shareStats) => set({ shareStats }),
      setUsageStats: (usageStats) => set({ usageStats }),
      setQuizTopics: (quizTopics) => set({ quizTopics }),
      setQuizPartsOfSpeech: (quizPartsOfSpeech) => set({ quizPartsOfSpeech }),

      setQuizCountChoice: (quizCountChoice) => set({ quizCountChoice }),
      setQuizCustomCount: (count) => set({ quizCustomCount: clampQuizCount(count) }),

      setSoundsEnabled: (soundsEnabled) => set({ soundsEnabled }),
      setHapticsEnabled: (hapticsEnabled) => set({ hapticsEnabled }),
      setHapticsStrength: (hapticsStrength) => set({ hapticsStrength }),
      setReminderEnabled: (reminderEnabled) => set({ reminderEnabled }),
      setReminderTime: (reminderTime) => set({ reminderTime }),
      setReminderOffered: () => set({ reminderOffered: true }),
      setDailyGoal: (dailyGoal) => set({ dailyGoal }),
      setDailyLevel: (dailyLevel) => set({ dailyLevel }),
      setDailyTopics: (dailyTopics) => set({ dailyTopics }),
      setThemePreference: (themePreference) => set({ themePreference }),
      setUiLanguage: (uiLanguage) => set({ uiLanguage }),

      setNativeLanguage: (nativeLanguage) => {
        // The studied language can't be the same as the native one
        const studyLanguage = studyLanguagesFor(nativeLanguage).includes(get().studyLanguage)
          ? get().studyLanguage
          : defaultStudyLanguage(nativeLanguage);

        set({ nativeLanguage, studyLanguage });
      },

      setStudyLanguage: (studyLanguage) => set({ studyLanguage }),
    }),
    {
      name: 'settings',
      // New fields with a default (like dailyLevel) need no migration:
      // persist fills them from the initial state above.
      version: 3,
      storage: persistStorage,
      // v2: sharing with friends was on by default. Now it starts off and the friends page asks
      // (again) whether to turn it on.
      // v3: the goal of the day. Who already used the app keeps the 20 words of before.
      migrate: (persisted, version) => {
        let state = (persisted ?? {}) as Record<string, unknown>;
        if (version < 2) state = { ...state, shareStats: false, privacyNoteSeen: false };
        if (version < 3) state = { ...state, dailyGoal: 20 };
        return state;
      },
    }
  )
);

/** The vocabulary currently shown: studied language -> native language. */
export function useActivePair(): LanguagePair {
  const source = useSettingsStore((state) => state.studyLanguage);
  const target = useSettingsStore((state) => state.nativeLanguage);
  return { source, target };
}
