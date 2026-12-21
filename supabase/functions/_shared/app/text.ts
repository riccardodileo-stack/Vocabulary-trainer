// COPY of app/src/domain/text.ts (branch porting_app), used by the Edge Functions to check answers like the app does.
// Do not edit here: change the app file, then run `npm run server-copies` in app/ (see README).

// Pure text helpers shared by the word list, the quiz and the import.

import type { LanguageCode } from './types.ts';

export function normalizeText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function capitalizeFirstLetter(text: string): string {
  return text.replace(/\p{L}/u, (letter) => letter.toUpperCase());
}

/** How words and translations are shown (Settings): only the look changes, never what is saved. */
export type LetterCase = 'upper' | 'lower';

/** "USA", "TV", "I", "I'm": they keep their capitals even with lowercase initials. */
function keepsCapital(segment: string, language: LanguageCode | undefined): boolean {
  const first = segment.trim().split(/\s+/)[0] ?? '';
  const letters = first.replace(/[^\p{L}]/gu, '');
  if (letters.length > 1 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()) {
    return true;
  }
  return language === 'en' && /^I(?:$|['’])/.test(first);
}

/**
 * A word or translation as shown: initial uppercase or lowercase, for each option of
 * "mela / pomo". German keeps its capitals with lowercase initials (nouns are always written
 * with a capital: "Haus"); the language unknown = only the general rules.
 */
export function displayCase(text: string, letterCase: LetterCase, language?: LanguageCode): string {
  return text
    .split(' / ')
    .map((segment) => {
      if (letterCase === 'upper') {
        return capitalizeFirstLetter(segment);
      }
      if (language === 'de' || keepsCapital(segment, language)) {
        return segment;
      }
      return segment.replace(/\p{L}/u, (letter) => letter.toLowerCase());
    })
    .join(' / ');
}

/** "perché" -> "perche": used only to forgive missing accents, never to store text. */
export function removeAccents(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** "batteria / pila" -> ["batteria", "pila"] (the format used by the PWA). */
export function splitSlashOptions(text: string): string[] {
  return text
    .split('/')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

/**
 * Small words that may or may not be written before the answer:
 * "the battery" = "battery", "to run" = "run", "la casa" = "casa".
 */
const LEADING_WORDS: Record<LanguageCode, string[]> = {
  en: ['the', 'a', 'an', 'to'],
  it: ['il', 'lo', 'la', 'i', 'gli', 'le', 'un', 'uno', 'una', "l'", "un'"],
  es: ['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas'],
  fr: ['le', 'la', 'les', 'un', 'une', 'des', "l'", 'se', "s'"],
  de: ['der', 'die', 'das', 'ein', 'eine', 'einen'],
};

/** "the battery" -> "battery", "to run" -> "run" (only the first word, only for that language). */
export function stripLeadingWord(text: string, language: LanguageCode | undefined): string {
  if (!language) {
    return text;
  }

  for (const word of LEADING_WORDS[language]) {
    // "l'" and "un'" are glued to the next word, the others are followed by a space
    const prefix = word.endsWith("'") ? word : `${word} `;
    if (text.startsWith(prefix) && text.length > prefix.length) {
      return text.slice(prefix.length).trim();
    }
  }
  return text;
}

/** Form used to compare answers: lower case, single spaces, ’ written as ', no leading article. */
function comparable(text: string, language?: LanguageCode): string {
  return stripLeadingWord(normalizeText(text).replace(/[’`]/g, "'"), language);
}

/** Number of single-letter edits (insert, delete, replace) that turn `a` into `b`. */
export function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);

  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return row[b.length];
}

/** From this length any single slip is forgiven ("bateria", "batetria", "batteira"). */
export const TYPO_MIN_LENGTH = 6;
/**
 * From this length to TYPO_MIN_LENGTH only a slip of the finger is forgiven (a key next to the
 * right one, two letters swapped, a letter doubled or not): one wrong letter at random often
 * makes another word ("casa" / "cosa").
 */
export const KEY_SLIP_MIN_LENGTH = 4;
/** From this length (long words and phrases) two slips are forgiven. */
export const TWO_TYPOS_MIN_LENGTH = 12;

// Letters next to each other on the phone keyboards of the app's languages: QWERTY (it, en,
// es), QWERTZ (de) and AZERTY (fr). The keyboard follows the phone, not the answer, so all three.
const KEYBOARD_ROWS = [
  ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'],
  ['qwertzuiop', 'asdfghjkl', 'yxcvbnm'],
  ['azertyuiop', 'qsdfghjklm', 'wxcvbn'],
];

const NEIGHBOURS: Map<string, Set<string>> = (() => {
  const map = new Map<string, Set<string>>();
  const link = (a: string | undefined, b: string | undefined) => {
    if (!a || !b || a === b) return;
    if (!map.has(a)) map.set(a, new Set());
    map.get(a)!.add(b);
  };
  for (const rows of KEYBOARD_ROWS) {
    rows.forEach((row, r) => {
      for (let i = 0; i < row.length; i++) {
        link(row[i], row[i - 1]);
        link(row[i], row[i + 1]);
        // Rows are shifted by about half a key: the keys above and below touch two keys
        for (const other of [rows[r - 1], rows[r + 1]]) {
          if (!other) continue;
          const shift = other === rows[r - 1] ? 0 : -1;
          link(row[i], other[i + shift]);
          link(row[i], other[i + shift + 1]);
        }
      }
    });
  }
  return map;
})();

/** True if the two letters are next to each other on a phone keyboard. */
export function areNeighbourKeys(a: string, b: string): boolean {
  return NEIGHBOURS.get(a)?.has(b) ?? false;
}

/** Like editDistance, but two letters swapped ("batteira") also count as one edit. */
export function typoDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

/**
 * True if `typed` is `right` with one slip of the finger: a neighbouring key instead of the
 * right one ("csne" for "cane"), two letters swapped ("cnae"), a letter typed twice ("caane")
 * or one of a double letter missing ("gato"), an extra neighbouring key ("canre").
 */
export function isKeySlip(typed: string, right: string): boolean {
  if (typed.length === right.length) {
    const diff = [...typed].map((letter, i) => (letter === right[i] ? -1 : i)).filter((i) => i >= 0);
    if (diff.length === 1) {
      return areNeighbourKeys(typed[diff[0]], right[diff[0]]);
    }
    return diff.length === 2 && diff[1] === diff[0] + 1 && typed[diff[0]] === right[diff[1]] && typed[diff[1]] === right[diff[0]];
  }
  const [long, short] = typed.length > right.length ? [typed, right] : [right, typed];
  if (long.length !== short.length + 1) {
    return false;
  }
  let i = 0;
  while (i < short.length && long[i] === short[i]) i++;
  if (long.slice(i + 1) !== short.slice(i)) {
    return false;
  }
  const extra = long[i];
  const before = long[i - 1];
  const after = long[i + 1];
  // A doubled letter, or (when the user typed more) a key next to the one before or after
  if (extra === before || extra === after) {
    return true;
  }
  return typed.length > right.length && (areNeighbourKeys(extra, before ?? '') || areNeighbourKeys(extra, after ?? ''));
}

/**
 * - correct: one of the accepted answers (case, extra spaces and articles are ignored)
 * - almost:  the right word with a missing accent or a typo (see isForgivenTypo). It counts as
 *            correct, but the quiz shows the right spelling.
 * - wrong:   anything else
 */
export type AnswerVerdict = 'correct' | 'almost' | 'wrong';

/** Tells whether a spelling is a real word of the answer's language (a typo would be another word). */
export type RealWordCheck = (word: string) => boolean;

/** Forgiven typo: the length that decides is the right answer's, so a typo can't make it longer. */
function isForgivenTypo(typed: string, right: string, isRealWord?: RealWordCheck): boolean {
  const distance = typoDistance(typed, right);
  if (distance === 0) {
    return true;
  }
  if (right.length >= TWO_TYPOS_MIN_LENGTH && distance <= 2) {
    return true;
  }
  // Never when the typo spells another real word: "nano" for "mano", "tavolo" for "tavola"
  if (isRealWord?.(typed)) {
    return false;
  }
  if (right.length >= TYPO_MIN_LENGTH && distance === 1) {
    return true;
  }
  // Short words: only a slip of the finger
  return right.length >= KEY_SLIP_MIN_LENGTH && isKeySlip(typed, right);
}

function verdictForOption(option: string, accepted: string[], isRealWord?: RealWordCheck): AnswerVerdict {
  if (accepted.includes(option)) {
    return 'correct';
  }

  const plain = removeAccents(option);
  const acceptedPlain = accepted.map(removeAccents);

  if (acceptedPlain.includes(plain)) {
    return 'almost';
  }
  // A space or hyphen too many or missing ("icecream", "ice-cream" for "ice cream")
  const joined = (text: string) => text.replace(/[\s-]/g, '');
  if (acceptedPlain.some((answer) => joined(answer) === joined(plain))) {
    return 'almost';
  }
  if (acceptedPlain.some((answer) => isForgivenTypo(plain, answer, isRealWord))) {
    return 'almost';
  }
  return 'wrong';
}

/**
 * Checks every option written by the user: "pila", "batteria" and "pila / batteria"
 * are all right for ["batteria", "pila"]. The result is the worst verdict among the options.
 * `language` is the language the answer is written in, used to ignore its articles.
 */
export function evaluateAnswer(
  userAnswer: string,
  acceptedAnswers: string[],
  language?: LanguageCode,
  isRealWord?: RealWordCheck
): AnswerVerdict {
  const options = splitSlashOptions(userAnswer).map((option) => comparable(option, language));
  const accepted = acceptedAnswers.flatMap(splitSlashOptions).map((answer) => comparable(answer, language));

  if (options.length === 0 || accepted.length === 0) {
    return 'wrong';
  }

  const verdicts = options.map((option) => verdictForOption(option, accepted, isRealWord));

  if (verdicts.includes('wrong')) {
    return 'wrong';
  }
  return verdicts.includes('almost') ? 'almost' : 'correct';
}

/** True if the answer counts as right ("almost" included). */
export function isAnswerAccepted(userAnswer: string, acceptedAnswers: string[], language?: LanguageCode): boolean {
  return evaluateAnswer(userAnswer, acceptedAnswers, language) !== 'wrong';
}
