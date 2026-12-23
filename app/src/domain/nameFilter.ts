// Is the name of the profile free of offensive words? Same rules as the nickname (nickname_is_clean on
// the server): numbers used as letters are read as letters, long words are found anywhere, short
// ones only as a whole word. Real names and surnames (Verga, Negri) are fine here.

import { BLOCKED_ANYWHERE, BLOCKED_WHOLE, REAL_NAMES } from '@/content/blockedWords';

const NUMBERS: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't' };
const NOT_LETTERS = /[^a-zñäöüß]+/;

function hasBlockedWord(text: string): boolean {
  const parts = text.split(NOT_LETTERS).filter((part) => part && !REAL_NAMES.includes(part));
  const joined = parts.join('');
  return parts.some((part) => BLOCKED_WHOLE.includes(part)) || BLOCKED_ANYWHERE.some((word) => joined.includes(word));
}

export function isNameClean(name: string): boolean {
  const plain = name.normalize('NFC').toLowerCase().replace(/[013457]/g, (digit) => NUMBERS[digit]);
  // Also without accents: "càzzo"
  const bare = plain.normalize('NFD').replace(/\p{M}/gu, '');
  return !hasBlockedWord(plain) && !hasBlockedWord(bare);
}
