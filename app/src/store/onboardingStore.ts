// The first launch: the setup (language to learn, native language, level, topics, the first
// words) and the guided tours of the app: a short one of the Home, then one for each section the
// first time it is opened. Only whether each has been done is saved; the tour in progress
// (active, kind, step) lives in memory.
//
// null = not known yet: an install made before the onboarding existed has no saved value.
// app/_layout.tsx resolves it once the other stores are loaded (hooks/useOnboardingCheck.ts):
// someone who already has an account or words has seen the app, so neither is shown again.

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { LanguagePair } from '@/domain/languages';
import { SECTION_TOURS, type FirstWordAnswer, type SectionTour, type TourKind } from '@/domain/onboarding';

import { persistStorage } from './persistStorage';

/** The answers to the first words, for one pair of languages ("en-it"): another pair starts again. */
type FirstWords = { pair: string; answers: FirstWordAnswer[] };

const pairKey = ({ source, target }: LanguagePair) => `${source}-${target}`;
const NO_ANSWERS: FirstWordAnswer[] = [];

export const firstWordAnswers = (pair: LanguagePair) => (state: OnboardingState) =>
  state.firstWords?.pair === pairKey(pair) ? state.firstWords.answers : NO_ANSWERS;

type OnboardingState = {
  setupDone: boolean | null;
  tourDone: boolean | null;
  /** Sections whose tour has been seen (or skipped). */
  toursSeen: SectionTour[];
  /** The tour is on screen (not saved). */
  tourActive: boolean;
  /** Which one (domain/onboarding.ts tourSteps), not saved. */
  tourKind: TourKind;
  /** Index in its steps, not saved. */
  tourStep: number;
  /** Kept until the setup ends, so going back or closing the app doesn't start again from zero. */
  firstWords: FirstWords | null;
  answerFirstWord: (pair: LanguagePair, answer: FirstWordAnswer) => void;
  finishSetup: () => void;
  /** "I already have an account": no questions, the languages will be the ones of its words. */
  skipSetup: () => void;
  /** The languages are still to be taken from the words of the account (hooks/useWordSync.ts). */
  languagesFromWords: boolean;
  languagesTaken: () => void;
  /** Starts a tour from its first step ('all': "Watch the tour again" in Settings). */
  startTour: (kind: TourKind) => void;
  goToStep: (step: number) => void;
  /** Ends the tour: it doesn't start by itself again. */
  endTour: () => void;
  /** Leaves it halfway. Who skips the first one doesn't want the others either. */
  skipTour: () => void;
  /** First run already decided: setup and tour done (an existing user) or still to do. */
  resolve: (done: boolean) => void;
  /** DEBUG: the whole first launch again (setup, words, tour). */
  restart: () => void;
};

function ended({ tourKind, toursSeen }: OnboardingState): Partial<OnboardingState> {
  const seen = tourKind === 'all' ? SECTION_TOURS : tourKind === 'start' ? toursSeen : [...new Set([...toursSeen, tourKind])];
  return { tourActive: false, tourStep: 0, tourDone: true, toursSeen: seen };
}

export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set) => ({
      setupDone: null,
      tourDone: null,
      toursSeen: [],
      tourActive: false,
      tourKind: 'start',
      tourStep: 0,
      firstWords: null,
      answerFirstWord: (pair, answer) =>
        set((state) => {
          const answers = firstWordAnswers(pair)(state);
          // Two quick taps on the same card are one answer
          return answers.some((other) => other.id === answer.id) ? state : { firstWords: { pair: pairKey(pair), answers: [...answers, answer] } };
        }),
      finishSetup: () => set({ setupDone: true, firstWords: null }),
      skipSetup: () => set({ setupDone: true, firstWords: null, languagesFromWords: true }),
      languagesFromWords: false,
      languagesTaken: () => set({ languagesFromWords: false }),
      startTour: (tourKind) => set({ tourActive: true, tourKind, tourStep: 0 }),
      goToStep: (tourStep) => set({ tourStep }),
      endTour: () => set(ended),
      skipTour: () => set((state) => ({ ...ended(state), ...(state.tourKind === 'start' ? { toursSeen: SECTION_TOURS } : {}) })),
      resolve: (done) => set({ setupDone: done, tourDone: done, toursSeen: done ? SECTION_TOURS : [] }),
      restart: () => set({ setupDone: false, tourDone: false, toursSeen: [], tourActive: false, tourStep: 0, firstWords: null, languagesFromWords: false }),
    }),
    {
      name: 'onboarding',
      // v2: a tour for each section. Who had already done the long one doesn't see them again
      version: 2,
      migrate: (persisted) => {
        const state = persisted as { setupDone: boolean | null; tourDone: boolean | null };
        return { ...state, toursSeen: state.tourDone ? SECTION_TOURS : [] };
      },
      storage: persistStorage,
      partialize: (state) => ({ setupDone: state.setupDone, tourDone: state.tourDone, toursSeen: state.toursSeen, firstWords: state.firstWords, languagesFromWords: state.languagesFromWords }),
    }
  )
);
