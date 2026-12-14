// The first launch: the setup (language to learn, native language, level, topics, the first
// words) and the guided tour of the app. Only whether each has been done is saved; the tour in
// progress (active, step) lives in memory.
//
// null = not known yet: an install made before the onboarding existed has no saved value.
// app/_layout.tsx resolves it once the other stores are loaded (hooks/useOnboardingCheck.ts):
// someone who already has an account or words has seen the app, so neither is shown again.

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { persistStorage } from './persistStorage';

type OnboardingState = {
  setupDone: boolean | null;
  tourDone: boolean | null;
  /** The tour is on screen (not saved). */
  tourActive: boolean;
  /** Index in TOUR_STEPS (domain/onboarding.ts), not saved. */
  tourStep: number;
  finishSetup: () => void;
  /** Starts the tour from the first step ("Watch the tour again" in Settings too). */
  startTour: () => void;
  goToStep: (step: number) => void;
  /** Ends the tour (finished or skipped): it doesn't start by itself again. */
  endTour: () => void;
  /** First run already decided: setup and tour done (an existing user) or still to do. */
  resolve: (done: boolean) => void;
  /** DEBUG: the whole first launch again (setup, words, tour). To remove before the release. */
  restart: () => void;
};

export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set) => ({
      setupDone: null,
      tourDone: null,
      tourActive: false,
      tourStep: 0,
      finishSetup: () => set({ setupDone: true }),
      startTour: () => set({ tourActive: true, tourStep: 0 }),
      goToStep: (tourStep) => set({ tourStep }),
      endTour: () => set({ tourActive: false, tourStep: 0, tourDone: true }),
      resolve: (done) => set({ setupDone: done, tourDone: done }),
      restart: () => set({ setupDone: false, tourDone: false, tourActive: false, tourStep: 0 }),
    }),
    {
      name: 'onboarding',
      version: 1,
      storage: persistStorage,
      partialize: (state) => ({ setupDone: state.setupDone, tourDone: state.tourDone }),
    }
  )
);
