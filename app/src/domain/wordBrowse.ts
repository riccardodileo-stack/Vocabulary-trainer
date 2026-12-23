// The dictionary page (src/app/(tabs)/words/index.tsx): which words it shows and in which order.
// Three things that don't depend on each other: the section (all, or the ones got wrong), the order and
// the filters. Each section keeps its own order and filters (store/browseStore.ts).

import type { PartOfSpeech } from './partOfSpeech';
import { compareWordsOldestFirst, matchesFilters } from './quiz';
import { isMastered, isNew, MASTERED_BOX, reviewBox } from './review';
import { normalizeText, removeAccents } from './text';
import type { TopicId } from './topics';
import type { Word } from './word';

export const SECTIONS = ['all', 'mistakes'] as const;
export type BrowseSection = (typeof SECTIONS)[number];

export type WordOrder = 'alphabetical' | 'recent' | 'oldest' | 'leastKnown' | 'mostKnown' | 'mostMistakes';

/** The orders offered in each section, the first is where it starts. */
export const ORDERS: Record<BrowseSection, WordOrder[]> = {
  all: ['alphabetical', 'recent', 'oldest', 'leastKnown', 'mostKnown'],
  mistakes: ['mostMistakes', 'alphabetical', 'recent', 'oldest', 'leastKnown', 'mostKnown'],
};

export const KNOWLEDGE = ['new', 'learning', 'learned'] as const;
export type Knowledge = (typeof KNOWLEDGE)[number];

export type WordFilters = { topics: TopicId[]; kinds: PartOfSpeech[]; knowledge: Knowledge[] };
export const NO_FILTERS: WordFilters = { topics: [], kinds: [], knowledge: [] };

export function activeFilters(filters: WordFilters): number {
  return filters.topics.length + filters.kinds.length + filters.knowledge.length;
}

export function knowledgeOf(word: Word): Knowledge {
  return isNew(word) ? 'new' : isMastered(word) ? 'learned' : 'learning';
}

/** The words to work on: got wrong at least once and not learned yet. Learning one takes it out. */
export function isMistake(word: Word): boolean {
  return word.stats.wrong > 0 && !isMastered(word);
}

export function inSection(word: Word, section: BrowseSection): boolean {
  return section === 'all' || isMistake(word);
}

// Sorting compares plain strings prepared once per word: Intl.Collator goes through the phone's
// own functions at every comparison, and with hundreds of words the switch was late
const sortKeys = new WeakMap<Word, string>();

function sortKey(word: Word): string {
  let key = sortKeys.get(word);
  if (key === undefined) {
    key = removeAccents(normalizeText(word.term));
    sortKeys.set(word, key);
  }
  return key;
}

function compareTerms(a: Word, b: Word): number {
  const first = sortKey(a);
  const second = sortKey(b);
  return first < second ? -1 : first > second ? 1 : 0;
}

/** Group of a word in the orders by knowledge: -1 = never asked, then the segments of its meter. */
export function knowledgeGroup(word: Word): number {
  return isNew(word) ? -1 : reviewBox(word);
}

/** Half a step counts inside its group. */
function known(word: Word): number {
  const group = knowledgeGroup(word);
  return group + (group < MASTERED_BOX && word.stats.halfStep ? 0.5 : 0);
}

const COMPARE: Record<WordOrder, (a: Word, b: Word) => number> = {
  alphabetical: compareTerms,
  recent: (a, b) => compareWordsOldestFirst(b, a) || compareTerms(a, b),
  oldest: (a, b) => compareWordsOldestFirst(a, b) || compareTerms(a, b),
  leastKnown: (a, b) => known(a) - known(b) || compareTerms(a, b),
  mostKnown: (a, b) => known(b) - known(a) || compareTerms(a, b),
  mostMistakes: (a, b) => b.stats.wrong - a.stats.wrong || compareTerms(a, b),
};

export function isGrouped(order: WordOrder): boolean {
  return order === 'leastKnown' || order === 'mostKnown';
}

export function matchesWordFilters(word: Word, { topics, kinds, knowledge }: WordFilters): boolean {
  return matchesFilters(word, { topics, partsOfSpeech: kinds }) && (knowledge.length === 0 || knowledge.includes(knowledgeOf(word)));
}

function matchesSearch(word: Word, query: string): boolean {
  return (
    normalizeText(word.term).includes(query) ||
    word.meanings.some((meaning) => normalizeText(meaning.text).includes(query)) ||
    word.tags.some((tag) => normalizeText(tag).includes(query))
  );
}

export function browseWords(
  words: Word[],
  { section, order, filters, search }: { section: BrowseSection; order: WordOrder; filters: WordFilters; search: string }
): Word[] {
  const query = normalizeText(search);
  return words
    .filter((word) => inSection(word, section) && matchesWordFilters(word, filters) && (!query || matchesSearch(word, query)))
    .sort(COMPARE[order]);
}
