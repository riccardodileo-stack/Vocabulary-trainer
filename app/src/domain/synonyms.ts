// Other right translations of a word, from the dictionaries (services/synonyms.ts): when a
// written answer isn't among the word's translations but is among these, the quiz offers to add it.
// The page of a word also looks for synonyms: the words of the same language with the same meaning.
// Pure functions.

import type { LanguageCode } from './languages';
import { evaluateAnswer, normalizeText, removeAccents, splitSlashOptions, stripLeadingWord } from './text';
import { plainText } from './wiktionarySenses';
import { termKey } from './word';

/** Without accents, for an answer that only misses them. */
const plain = (text: string) => removeAccents(normalizeText(text));

/**
 * The dictionary's spelling of the answer, if it is one of the `synonyms` and not yet one of the
 * word's own translations; null otherwise. Articles, case and accents don't matter, but typos do:
 * a wrong spelling must not end up in the vocabulary.
 */
export function matchingSynonym(
  given: string,
  synonyms: readonly string[],
  own: readonly string[],
  language?: LanguageCode
): string | null {
  const answer = given.trim();
  if (!answer || splitSlashOptions(answer).length !== 1) return null;
  const same = (text: string) =>
    evaluateAnswer(answer, [text], language) === 'correct' || evaluateAnswer(plain(answer), [plain(text)], language) === 'correct';
  if (own.flatMap(splitSlashOptions).some(same)) return null;
  return synonyms.flatMap(splitSlashOptions).find(same) ?? null;
}

/** Uses nobody should learn as "the same as": marked so on Wiktionary, next to the word. */
const UNFIT = /vulgar|offensive|slur|derogatory|pejorative|obsolete|archaic|dated|rare|nonstandard|misspelling/i;
const LINK = /\{\{(?:l|link|m|mention|ll|ws)\|([a-z-]+)\|([^{}|]+)((?:\|[^{}]*)?)\}\}|\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g;

/** Words written in the lines of a list: links and {{l|en|…}} (only of `language`). */
function wordsInList(lines: string[], language: LanguageCode): string[] {
  return lines.flatMap((line) =>
    [...line.matchAll(LINK)]
      .filter((match) => (match[1] === undefined || match[1] === language) && !UNFIT.test(match[3] ?? ''))
      .map((match) => plainText(match[2] ?? match[4]))
  );
}

/** The lines under every "Synonyms" heading, to the next heading. */
function linesUnderSynonyms(section: string): string[] {
  let inside = false;
  return section.split('\n').filter((line) => {
    if (/^=+[^=].*=+\s*$/.test(line)) {
      inside = /^=+\s*Synonyms\s*=+\s*$/i.test(line);
      return false;
    }
    return inside;
  });
}

/** No other page ("Thesaurus:…", "w:…"), no empty ones, no sentence. */
function usable(words: string[]): string[] {
  return words.map((word) => word.trim()).filter((word) => word && !word.includes(':') && word.split(' ').length <= 4);
}

/**
 * Synonyms in a word's section of a Wiktionary page: {{syn|en|glad|content<q:informal>|Thesaurus:happy}}
 * under a sense, or the list of a "Synonyms" heading. `thesaurus` = the pages with more of them.
 */
export function synonymsInSection(section: string, language: LanguageCode): { words: string[]; thesaurus: string[] } {
  const words: string[] = [];
  for (const match of section.matchAll(/\{\{(?:syn|synonyms)\|([a-z-]+)\|([^{}]*)\}\}/g)) {
    if (match[1] !== language) continue;
    const cells = match[2].replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').split('|');
    for (const cell of cells) {
      // Named parameters ("q1=informal") and separators (";") are not words
      if (/^[a-z]+\d*=/.test(cell) || UNFIT.test(cell)) continue;
      words.push(cell.replace(/<[^>]*>/g, '').replace(/^;+|;+$/g, ''));
    }
  }
  words.push(...wordsInList(linesUnderSynonyms(section), language));
  const thesaurus = [...section.matchAll(/Thesaurus:([^\]|}<;\n]+)/g)].map((match) => match[1].trim());
  return { words: usable(words), thesaurus: [...new Set(thesaurus)] };
}

/** Synonyms in a page of Wiktionary's thesaurus (its antonyms, examples… are left out). */
export function synonymsInThesaurus(section: string, language: LanguageCode): string[] {
  return usable(wordsInList(linesUnderSynonyms(section), language));
}

/** Each word once, without those already known (`except`), `max` at most. */
export function distinctWords(words: readonly string[], except: readonly string[], language: LanguageCode, max: number): string[] {
  const form = (text: string) => plain(termKey(stripLeadingWord(normalizeText(text), language)));
  const seen = new Set(except.flatMap(splitSlashOptions).map(form));
  const result: string[] = [];
  for (const word of words.flatMap(splitSlashOptions)) {
    const key = form(word);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(word);
    if (result.length === max) break;
  }
  return result;
}
