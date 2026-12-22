// After a wrong (or almost right) answer: the right one with the letters the user missed marked,
// so the eye goes straight to the mistake ("recieve" -> rec[ei]ve).

import { editDistance, normalizeText } from './text';

export type AnswerPart = { text: string; missed: boolean };

/** Beyond this share of different letters it is another word, not a misspelling: nothing to mark. */
const MAX_DIFFERENCE = 0.4;

/** The letters of `right` that `given` has too, in the same order (longest common subsequence). */
function matchedLetters(given: string[], right: string[]): boolean[] {
  const lengths = Array.from({ length: given.length + 1 }, () => new Array<number>(right.length + 1).fill(0));
  for (let i = given.length - 1; i >= 0; i -= 1) {
    for (let j = right.length - 1; j >= 0; j -= 1) {
      lengths[i][j] = given[i] === right[j] ? lengths[i + 1][j + 1] + 1 : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
    }
  }
  const matched = new Array<boolean>(right.length).fill(false);
  let i = 0;
  let j = 0;
  while (i < given.length && j < right.length) {
    if (given[i] === right[j]) {
      matched[j] = true;
      i += 1;
      j += 1;
    } else if (lengths[i + 1][j] >= lengths[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return matched;
}

/**
 * The right answer closest to what was written, in parts. null when nothing was written, when
 * no answer looks like it, or when no letter is missing (e.g. only one too many).
 */
export function answerMarks(given: string, answers: string[]): AnswerPart[] | null {
  const typed = normalizeText(given);
  if (!typed) return null;
  let closest: { answer: string; distance: number } | null = null;
  for (const answer of answers) {
    const distance = editDistance(typed, normalizeText(answer));
    if (!closest || distance < closest.distance) closest = { answer, distance };
  }
  if (!closest || closest.distance > Math.max(1, Math.floor(closest.answer.length * MAX_DIFFERENCE))) return null;

  const letters = [...closest.answer];
  const matched = matchedLetters([...typed], letters.map((letter) => letter.toLowerCase()));
  if (matched.every(Boolean)) return null;
  const parts: AnswerPart[] = [];
  letters.forEach((letter, index) => {
    const missed = !matched[index];
    const last = parts.at(-1);
    if (last && last.missed === missed) last.text += letter;
    else parts.push({ text: letter, missed });
  });
  return parts;
}
