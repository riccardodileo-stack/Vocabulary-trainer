// What the app remembers of the challenges between launches: wins and losses (for the
// Challenger medal, also offline), the counter towards the next won save, the tokens and how many
// challenges wait for the user (the badge on the Challenges tab). Refreshed from the server by
// hooks/useChallengeSync.ts.

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { MAX_TOKENS, type ChallengeRewards } from '@/domain/challenge';

import { persistStorage } from './persistStorage';

type ChallengeState = ChallengeRewards & {
  /** Challenges where it's the user's turn. */
  myTurn: number;
  setRewards: (rewards: ChallengeRewards) => void;
  setMyTurn: (count: number) => void;
  /** DEBUG: shown at once in Settings, before the server answers. */
  setUnlimited: (on: boolean) => void;
  reset: () => void;
};

const EMPTY: ChallengeRewards & { myTurn: number } = {
  wins: 0,
  losses: 0,
  saveCounter: 0,
  nextSaveAt: null,
  tokens: MAX_TOKENS,
  nextTokenAt: null,
  unlimited: false,
  myTurn: 0,
};

export const useChallengeStore = create<ChallengeState>()(
  persist(
    (set) => ({
      ...EMPTY,
      setRewards: (rewards) => set(rewards),
      setMyTurn: (myTurn) => set({ myTurn }),
      setUnlimited: (unlimited) => set({ unlimited }),
      reset: () => set(EMPTY),
    }),
    { name: 'challenges', version: 1, storage: persistStorage }
  )
);
