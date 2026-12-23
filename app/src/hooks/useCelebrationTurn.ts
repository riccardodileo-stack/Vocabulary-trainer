// When a window that celebrates something (the streak of the day, a medal) may open: not while the
// user is in the middle of something (a quiz or a round, store/celebrationStore.ts `busy`), typing
// in a page of a tab, with a sheet open or during the tour.

import { useSegments } from 'expo-router';
import { useEffect, useState } from 'react';

import { useCelebrationStore } from '@/store/celebrationStore';
import { useOnboardingStore } from '@/store/onboardingStore';

/** Screens over which it may open: the tabs, and the end screens (when not busy). */
const OPEN_OVER = ['(tabs)', 'quiz', 'choice'];
/** After the end screen of a quiz: its own confetti and sound come first. */
const AFTER_QUIZ_MS = 2000;
const AFTER_MS = 700;

/** `waiting`: there is something to show. True when it is its turn, until `waiting` ends. */
export function useCelebrationTurn(waiting: boolean): boolean {
  const [open, setOpen] = useState(false);
  const busy = useCelebrationStore((state) => state.busy > 0);
  const tourActive = useOnboardingStore((state) => state.tourActive);
  const segments: string[] = useSegments();
  const place = segments[0];
  const typing = place === '(tabs)' && segments.length > 2;
  const free = !busy && !tourActive && !typing && OPEN_OVER.includes(place);

  useEffect(() => {
    if (!waiting) {
      if (!open) return;
      const timer = setTimeout(() => setOpen(false), 0);
      return () => clearTimeout(timer);
    }
    if (open || !free) return;
    const timer = setTimeout(() => setOpen(true), place === '(tabs)' ? AFTER_MS : AFTER_QUIZ_MS);
    return () => clearTimeout(timer);
  }, [waiting, open, free, place]);

  return open && waiting;
}
