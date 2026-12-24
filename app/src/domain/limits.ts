// How long the texts of a word can be, and how big a word can be for the server: a row of its table
// `words` holds 16,000 bytes, and one word too big (a page pasted among the examples) would be refused
// together with all the others, so nothing would be saved any more.

import type { Word } from './word';

export const MAX_TERM = 120;
export const MAX_MEANING = 200;
export const MAX_NOTE = 200;
export const MAX_EXAMPLE = 500;
export const MAX_EXAMPLES = 20;
export const MAX_MEANINGS = 30;

/** Bytes of a word sent to the server; the database counts a little more than JSON.stringify. */
const MAX_WORD_BYTES = 13_000;

/** Characters the database refuses: the null one and halves of an emoji (left by a cut in the middle). */
const UNSAVABLE = /\u0000|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

/** At most `max` characters, and only what the database can save. */
export function cutText(text: string, max: number): string {
  return text.slice(0, max).replace(UNSAVABLE, '');
}

/** At most `max` bytes in UTF-8 ("è" takes 2, an emoji 4). */
export function cutBytes(text: string, max: number): string {
  let used = 0;
  let result = '';
  for (const letter of cutText(text, max)) {
    used += utf8Bytes(letter);
    if (used > max) break;
    result += letter;
  }
  return result;
}

function utf8Bytes(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code >= 0xd800 && code <= 0xdfff ? 2 : 3;
  }
  return bytes;
}

const tooBig = (word: Word) => {
  const json = JSON.stringify(word);
  // Most words are a few hundred characters: no need to count
  return json.length > MAX_WORD_BYTES / 3 && utf8Bytes(json) > MAX_WORD_BYTES;
};

/** The word with texts the server accepts: cut to the limits, and with fewer examples when it is still too big. */
export function fitWord(word: Word): Word {
  const fitted: Word = {
    ...word,
    term: cutText(word.term, MAX_TERM),
    tags: word.tags.slice(0, 20).map((tag) => cutText(tag, MAX_NOTE)),
    meanings: word.meanings.slice(0, MAX_MEANINGS).map((meaning) => ({
      ...meaning,
      text: cutText(meaning.text, MAX_MEANING),
      note: meaning.note === undefined ? undefined : cutText(meaning.note, MAX_NOTE),
      examples: meaning.examples.slice(0, MAX_EXAMPLES).map((example) => cutText(example, MAX_EXAMPLE)),
    })),
  };
  for (const examples of [3, 1, 0]) {
    if (!tooBig(fitted)) break;
    fitted.meanings = fitted.meanings.map((meaning) => ({ ...meaning, examples: meaning.examples.slice(0, examples) }));
  }
  while (tooBig(fitted) && fitted.meanings.length > 1) {
    fitted.meanings = fitted.meanings.slice(0, Math.ceil(fitted.meanings.length / 2));
  }
  return fitted;
}
