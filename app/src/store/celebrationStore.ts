// What is still to celebrate: the streak of the day (components/StreakCelebration.tsx), then the
// medals just won (components/MedalCelebration.tsx). In memory: a medal
// not shown before the app closes is in the profile anyway.
// They wait while the user is in the middle of something (a quiz, a round of a challenge):
// those screens call `useBusy(true)` until their end screen.

import { useEffect } from 'react';
import { create } from 'zustand';

import { MEDAL_TIERS, type AchievementId, type MedalTier } from '@/domain/achievements';

export type WonMedal = { id: AchievementId; tier: MedalTier };

type CelebrationState = {
  medals: WonMedal[];
  /** Today became a training day: the streak went up. Shown before the medals. */
  streakDay: boolean;
  /** Only to try the window (Settings > Debug): the number to show instead of the real one. */
  streakPreview: number | null;
  celebrateStreak: (preview?: number) => void;
  streakSeen: () => void;
  /** Screens in the middle of something. */
  busy: number;
  /** Adds the medals won; of the same medal only the highest level is shown. */
  addMedals: (won: WonMedal[]) => void;
  /** The first one has been seen. */
  shown: () => void;
};

export const useCelebrationStore = create<CelebrationState>()((set) => ({
  medals: [],
  streakDay: false,
  streakPreview: null,
  celebrateStreak: (preview) => set({ streakDay: true, streakPreview: preview ?? null }),
  // The number stays until the next one: the window is still fading out
  streakSeen: () => set({ streakDay: false }),
  busy: 0,
  addMedals: (won) =>
    set((state) => {
      const best = new Map(state.medals.map((medal) => [medal.id, medal]));
      for (const medal of won) {
        const known = best.get(medal.id);
        if (!known || MEDAL_TIERS.indexOf(medal.tier) > MEDAL_TIERS.indexOf(known.tier)) best.set(medal.id, medal);
      }
      return { medals: [...best.values()] };
    }),
  shown: () => set((state) => ({ medals: state.medals.slice(1) })),
}));

/** While `busy`, the medals won wait. */
export function useBusy(busy: boolean) {
  useEffect(() => {
    if (!busy) return;
    const change = (by: number) => useCelebrationStore.setState((state) => ({ busy: state.busy + by }));
    change(1);
    return () => change(-1);
  }, [busy]);
}
