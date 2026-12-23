// Medals of the user, and the tracker that saves when each level is reached.

import { useEffect, useRef } from 'react';

import { computeAchievements, estimateReachedAt, reachedTiers, tierKey, type Achievement } from '@/domain/achievements';
import { useAchievementStore } from '@/store/achievementStore';
import { useActivityStore } from '@/store/activityStore';
import { useCelebrationStore, type WonMedal } from '@/store/celebrationStore';
import { useChallengeStore } from '@/store/challengeStore';
import { useProfileStore } from '@/store/profileStore';
import { useWordStore } from '@/store/wordStore';

export function useAchievements(): Achievement[] {
  const words = useWordStore((state) => state.words);
  const bestStreak = useActivityStore((state) => state.bestStreak);
  const perfectQuizzes = useActivityStore((state) => state.perfectQuizzes);
  const challengeWins = useChallengeStore((state) => state.wins);
  const friendsCount = useProfileStore((state) => state.friendsCount);
  return computeAchievements({ words, bestStreak, perfectQuizzes, challengeWins, friendsCount });
}

/**
 * What the user does moves a value by one (an answer, a word, a day). A bigger jump is data that
 * arrived from another phone or from an import: those levels get their date, without a window.
 */
const MAX_STEP = 3;

/**
 * Saves the date of every level reached and not yet dated, the moment it is
 * reached, wherever the user is. Rendered once by the root layout after the saved
 * data is loaded (before that every level would look new).
 * A component (not a hook in the layout) so word changes re-render only this.
 */
export function AchievementTracker() {
  useAchievementTracker();
  return null;
}

function useAchievementTracker() {
  const achievements = useAchievements();
  const words = useWordStore((state) => state.words);
  const days = useActivityStore((state) => state.days);
  // The first check after the app opens only catches up (levels reached elsewhere, or before
  // this feature): no window for those, only for the ones reached while the user is here
  const caughtUp = useRef(false);
  const lastValues = useRef(new Map<string, number>());

  useEffect(() => {
    const { reachedAt, recordReached } = useAchievementStore.getState();
    const now = new Date().toISOString();
    const missing: Record<string, string> = {};
    const won: WonMedal[] = [];

    for (const achievement of achievements) {
      reachedTiers(achievement).forEach((tier, index) => {
        const key = tierKey(achievement.id, tier);
        if (!reachedAt[key]) {
          // Levels reached before this feature existed get the best estimate available
          missing[key] = estimateReachedAt(achievement.id, achievement.targets[index], { words, days }) ?? now;
          const before = lastValues.current.get(achievement.id) ?? 0;
          if (achievement.value - before <= MAX_STEP) won.push({ id: achievement.id, tier });
        }
      });
    }

    if (Object.keys(missing).length > 0) {
      recordReached(missing);
      // Shown by components/MedalCelebration.tsx, when the user has finished what he is doing
      if (caughtUp.current && won.length > 0) useCelebrationStore.getState().addMedals(won);
    }
    for (const achievement of achievements) lastValues.current.set(achievement.id, achievement.value);
    caughtUp.current = true;
  }, [achievements, words, days]);
}
