// First launch: decides whether it is needed and starts the guided tour.

import { useEffect } from 'react';

import { useOnboardingStore } from '@/store/onboardingStore';
import { useWordStore } from '@/store/wordStore';

/**
 * An install made before the onboarding existed has no saved answer (null): whoever already
 * has an account or words has used the app, so the questions and the tour are not shown.
 * `ready`: the stores are loaded and the account is known.
 */
export function useOnboardingCheck(ready: boolean, signedIn: boolean) {
  const setupDone = useOnboardingStore((state) => state.setupDone);

  useEffect(() => {
    if (ready && setupDone === null) {
      useOnboardingStore.getState().resolve(signedIn || useWordStore.getState().words.length > 0);
    }
  }, [ready, setupDone, signedIn]);
}

/** Delay before the tour starts, so the Home is on screen (and Goricheco has said hello). */
const TOUR_DELAY_MS = 1200;

/** Starts the tour once, the first time the app is open with an account and the setup done. */
export function useTourAutoStart(enabled: boolean) {
  const tourDone = useOnboardingStore((state) => state.tourDone);
  const active = useOnboardingStore((state) => state.tourActive);

  useEffect(() => {
    if (!enabled || tourDone !== false || active) return;
    const timer = setTimeout(() => useOnboardingStore.getState().startTour(), TOUR_DELAY_MS);
    return () => clearTimeout(timer);
  }, [enabled, tourDone, active]);
}
