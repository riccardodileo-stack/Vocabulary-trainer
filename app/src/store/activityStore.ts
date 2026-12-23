// Training activity: days with a quiz answered to the end or a round of a challenge (for the streak),
// best streak ever and perfect quizzes (for the medals).

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { longestStreak, streakStatus, withDay, type StreakStatus } from '@/domain/activity';
import { dayKey, type DayKey } from '@/domain/dates';

import { useCelebrationStore } from './celebrationStore';
import { persistStorage } from './persistStorage';

/** Quizzes shorter than this don't count as "perfect" for the medals. */
export const PERFECT_QUIZ_MIN_QUESTIONS = 5;

type ActivityState = {
  /** Sorted "YYYY-MM-DD" days (the last ACTIVITY_DAYS_KEPT). */
  days: DayKey[];
  /** Longest streak ever: kept apart because old days are dropped from `days`. */
  bestStreak: number;
  /** Finished quizzes with no mistakes and at least PERFECT_QUIZ_MIN_QUESTIONS questions. */
  perfectQuizzes: number;
  /** Full rounds completed, keyed by the first word of each block. */
  blockCompletions: Partial<Record<string, number>>;
  /** Days a streak save was won with challenges (5 wins, see services/challenges.ts). */
  bonusSaveDays: DayKey[];

  markToday: () => void;
  addBonusSave: (day: DayKey) => void;
  recordQuizFinished: (questions: number, mistakes: number, blockId?: string) => void;
};

export const useActivityStore = create<ActivityState>()(
  persist(
    (set, get) => ({
      days: [],
      bestStreak: 0,
      perfectQuizzes: 0,
      blockCompletions: {},
      bonusSaveDays: [],

      markToday: () => {
        // The first quiz completed today: the streak goes up (its window waits for the end screen)
        if (!get().days.includes(dayKey())) useCelebrationStore.getState().celebrateStreak();
        set((state) => {
          const days = withDay(state.days, dayKey());
          // The best streak counts the days kept alive by a save too
          return { days, bestStreak: Math.max(state.bestStreak, streakStatus(days, dayKey(), state.bonusSaveDays).best) };
        });
      },

      addBonusSave: (day) => set((state) => ({ bonusSaveDays: [...state.bonusSaveDays, day] })),

      recordQuizFinished: (questions, mistakes, blockId) =>
        set((state) => {
          const perfect = questions >= PERFECT_QUIZ_MIN_QUESTIONS && mistakes === 0;
          return {
            perfectQuizzes: state.perfectQuizzes + (perfect ? 1 : 0),
            blockCompletions: blockId
              ? { ...state.blockCompletions, [blockId]: (state.blockCompletions[blockId] ?? 0) + 1 }
              : state.blockCompletions,
          };
        }),
    }),
    {
      name: 'activity',
      // v2 adds bestStreak and perfectQuizzes; bestStreak is rebuilt from the saved days
      version: 3,
      migrate: (persisted) => {
        const state = persisted as Pick<ActivityState, 'days'> & Partial<ActivityState>;
        return {
          ...state,
          bestStreak: state.bestStreak ?? longestStreak(state.days),
          perfectQuizzes: state.perfectQuizzes ?? 0,
          blockCompletions: state.blockCompletions ?? {},
          bonusSaveDays: state.bonusSaveDays ?? [],
        };
      },
      storage: persistStorage,
    }
  )
);

/** The streak with its saves (see domain/activity.ts). */
export function useStreakStatus(): StreakStatus {
  const days = useActivityStore((state) => state.days);
  const bonusSaveDays = useActivityStore((state) => state.bonusSaveDays);
  return streakStatus(days, dayKey(), bonusSaveDays);
}

export function useTrainedToday(): boolean {
  return useActivityStore((state) => state.days.includes(dayKey()));
}
