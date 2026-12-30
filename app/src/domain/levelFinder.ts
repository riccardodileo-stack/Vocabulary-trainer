// Finds the user's level from the first words (app/onboarding/words.tsx): "I know it" on a B1
// word says the level is higher, "Add" that it isn't. After every answer the next word comes from
// the level the user is most likely starting not to know: neither obvious nor too hard.
//
// The level is a number: how many CEFR levels the user has behind (0 = starting A1, 3 = B1 is
// known, B2 is to learn, 6 = everything). What the user said about themselves is the starting
// point, and the answers can overturn it.

import type { DailyLevel } from './dailyWords';
import { CEFR_LEVELS, type CefrLevel } from './word';

/** An answer to a word: known, or added to the vocabulary to learn it. */
export type LevelAnswer = { level: CefrLevel; known: boolean };

/** Fewer answers than this say too little to correct what the user chose. */
export const MIN_LEVEL_ANSWERS = 5;

const STEP = 0.25;
const ABILITIES = Array.from({ length: CEFR_LEVELS.length / STEP + 1 }, (_, index) => index * STEP);

/** Where to start for each choice; "I don't know" can be anywhere. */
const START: Record<DailyLevel, { center: number; spread: number }> = {
  beginner: { center: 0.5, spread: 1.3 },
  intermediate: { center: 1.9, spread: 1.4 },
  advanced: { center: 4, spread: 1.8 },
  all: { center: 1.5, spread: 1.6 },
};

/** The next word is one the user has about this chance of knowing. */
const TARGET_KNOWN = 0.35;

/** Chance of knowing a word of a level: never sure, everybody has gaps and lucky words. */
function chanceKnown(ability: number, levelIndex: number): number {
  return 0.05 + 0.9 / (1 + Math.exp(-2.6 * (ability - levelIndex - 0.5)));
}

/** How likely each ability is, after the answers (they add up to 1). */
function beliefs(start: DailyLevel, answers: readonly LevelAnswer[]): number[] {
  const { center, spread } = START[start];
  const weights = ABILITIES.map((ability) =>
    answers.reduce(
      (weight, { level, known }) => {
        const chance = chanceKnown(ability, CEFR_LEVELS.indexOf(level));
        return weight * (known ? chance : 1 - chance);
      },
      Math.exp(-((ability - center) ** 2) / (2 * spread ** 2))
    )
  );
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return weights.map((weight) => weight / total);
}

/** The levels, from the best one for the next word to the worst. */
export function levelsForNextWord(start: DailyLevel, answers: readonly LevelAnswer[]): CefrLevel[] {
  const belief = beliefs(start, answers);
  const distance = CEFR_LEVELS.map((_, index) =>
    Math.abs(belief.reduce((sum, weight, i) => sum + weight * chanceKnown(ABILITIES[i], index), 0) - TARGET_KNOWN)
  );
  return [...CEFR_LEVELS].sort((a, b) => distance[CEFR_LEVELS.indexOf(a)] - distance[CEFR_LEVELS.indexOf(b)]);
}

/** The level of the words to learn, or null when the answers are too few to say it. */
export function foundLevel(start: DailyLevel, answers: readonly LevelAnswer[]): Exclude<DailyLevel, 'all'> | null {
  if (answers.length < MIN_LEVEL_ANSWERS) return null;
  const ability = beliefs(start, answers).reduce((sum, weight, index) => sum + weight * ABILITIES[index], 0);
  // Two levels behind = A1 and A2 are known: the words to learn are the B ones
  return ability < 1.5 ? 'beginner' : ability < 3.5 ? 'intermediate' : 'advanced';
}
