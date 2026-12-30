// The sentences of Tatoeba are CC BY: whoever shows one has to say where it comes from and who
// wrote it. So the credit travels INSIDE the sentence, at its end: "Take the umbrella. [Tatoeba
// #13362854 glossboss]" (with CC0 at the end when the author gave it away). Saved with a word it goes wherever the word goes (other phones, backup,
// challenges), without new fields; the app shows it in small letters (components/ExampleSentence.tsx).
// Pure functions.

/** `cc0`: given to everybody by its author, otherwise CC BY 2.0 FR. */
export type SentenceCredit = { id: number; author: string; cc0?: true };

/** At the very end, so a sentence with brackets of its own is safe. */
const CREDIT = /\s*\[Tatoeba #(\d{1,12})(?: ([^\]\s]{1,40}))??( CC0)?\]\s*$/;

/** The sentence with its credit written in. */
export function withCredit(text: string, credit: SentenceCredit | undefined): string {
  if (!credit) return text;
  const author = credit.author.replace(/[\]\s]/g, '');
  return `${text} [Tatoeba #${credit.id}${author ? ` ${author}` : ''}${credit.cc0 ? ' CC0' : ''}]`;
}

/** The sentence alone, and its credit if it has one. */
export function splitCredit(text: string): { text: string; credit?: SentenceCredit } {
  const found = CREDIT.exec(text);
  if (!found) return { text };
  return { text: text.slice(0, found.index), credit: { id: Number(found[1]), author: found[2] ?? '', ...(found[3] ? { cc0: true as const } : {}) } };
}

/** The page of the sentence, with its author and licence. */
export const creditUrl = (credit: SentenceCredit) => `https://tatoeba.org/sentences/show/${credit.id}`;
