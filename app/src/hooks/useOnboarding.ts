// First launch: decides whether it is needed and starts the guided tour.

import { usePathname } from 'expo-router';
import { useEffect } from 'react';

import { sectionTourAt } from '@/domain/onboarding';
import { useCelebrationStore } from '@/store/celebrationStore';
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
    const timer = setTimeout(() => useOnboardingStore.getState().startTour('start'), TOUR_DELAY_MS);
    return () => clearTimeout(timer);
  }, [enabled, tourDone, active]);
}

/** Delay before the tour of a section: the page has to be there first. */
const SECTION_TOUR_DELAY_MS = 700;

/** The first time a section is opened, its short tour (after the one of the first launch). */
export function useSectionTours(enabled: boolean) {
  const pathname = usePathname();
  const ready = useOnboardingStore((state) => state.tourDone === true && !state.tourActive);
  const seen = useOnboardingStore((state) => state.toursSeen);
  // Not together with the window of a medal or of the streak
  const celebrating = useCelebrationStore((state) => state.streakDay || state.medals.length > 0);
  const section = enabled && ready && !celebrating ? sectionTourAt(pathname, seen) : null;

  useEffect(() => {
    if (!section) return;
    const timer = setTimeout(() => useOnboardingStore.getState().startTour(section), SECTION_TOUR_DELAY_MS);
    return () => clearTimeout(timer);
  }, [section]);
}
