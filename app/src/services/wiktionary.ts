// Kind of word (noun, verb…) and meanings grouped by sense from Wiktionary (en.wiktionary.org):
// free, no account needed. Asked only for the words our own dictionary doesn't have
// (services/dictionary.ts, the one to use).
// The English Wiktionary describes words of every language, grouped by language code.
// Docs: https://en.wiktionary.org/api/rest_v1/#/Page%20content/get_page_definition__term_

import type { LanguageCode, LanguagePair } from '@/domain/languages';
import { pickPartOfSpeech, type PartOfSpeech } from '@/domain/partOfSpeech';
import { synonymsInSection, synonymsInThesaurus } from '@/domain/synonyms';
import { splitSlashOptions, stripLeadingWord } from '@/domain/text';
import {
  byPopularity,
  hasTranslationSubpage,
  languageSection,
  lemmaOf,
  sensesAvailable,
  sensesFromDefinitions,
  sensesFromTranslationTables,
  type SenseGroup,
} from '@/domain/wiktionarySenses';

import { cached } from './netCache';

const API_URL = 'https://en.wiktionary.org/api/rest_v1/page/definition/';

/**
 * Wikimedia asks apps to say who they are and how to reach them (browsers can't set User-Agent, this
 * header works): https://www.mediawiki.org/wiki/Wikimedia_APIs/Access_policy
 */
const HEADERS = { 'Api-User-Agent': 'EchoWordKeeper/1.0 (echowordkeeper@gmail.com)' };

const KINDS: Record<string, PartOfSpeech> = {
  Noun: 'noun',
  'Proper noun': 'noun',
  Verb: 'verb',
  Adjective: 'adjective',
};

/** Kinds Wiktionary lists for a word in one language, in its order (empty if the word isn't there). */
async function kindsOf(text: string, language: LanguageCode): Promise<PartOfSpeech[]> {
  const title = stripLeadingWord(text.trim(), language).replace(/ /g, '_');
  return cached(`wk-kinds:${language}:${title}`, () => loadKinds(title, language));
}

async function loadKinds(title: string, language: LanguageCode): Promise<PartOfSpeech[]> {
  const response = await fetch(API_URL + encodeURIComponent(title), { headers: HEADERS });
  if (response.status === 404) {
    const lower = withoutCapital(title);
    return lower ? loadKinds(lower, language) : [];
  }
  if (!response.ok) {
    throw new Error(`Wiktionary error ${response.status}`);
  }
  const data = (await response.json()) as Record<string, { partOfSpeech: string }[] | undefined>;
  const kinds = (data[language] ?? []).map((entry) => KINDS[entry.partOfSpeech] ?? 'other');
  return [...new Set(kinds)];
}

/**
 * The kind of `term`, also looking at its first translation to choose when the word
 * has several ("boring" + "noioso" -> adjective). null when Wiktionary doesn't know it.
 * Throws on network errors (the caller retries later).
 */
export async function fetchPartOfSpeech(
  { source, target }: LanguagePair,
  term: string,
  meanings: string[]
): Promise<PartOfSpeech | null> {
  const firstTerm = splitSlashOptions(term)[0] ?? term;
  const firstMeaning = meanings.flatMap(splitSlashOptions)[0];
  const [termKinds, meaningKinds] = await Promise.all([
    kindsOf(firstTerm, source),
    firstMeaning ? kindsOf(firstMeaning, target) : Promise.resolve([]),
  ]);
  return pickPartOfSpeech(termKinds, meaningKinds, firstTerm);
}

const RAW_URL = 'https://en.wiktionary.org/w/index.php?action=raw&title=';

/** Raw text of a page, or '' when the page doesn't exist. */
async function rawPage(title: string): Promise<string> {
  const response = await fetch(RAW_URL + encodeURIComponent(title.replace(/ /g, '_')), { headers: HEADERS });
  if (response.status === 404) {
    return '';
  }
  if (!response.ok) {
    throw new Error(`Wiktionary error ${response.status}`);
  }
  return response.text();
}

/** "Network" -> "network": pages have the capital only for names (and German nouns). null = no capital. */
function withoutCapital(word: string): string | null {
  const lower = word.charAt(0).toLowerCase() + word.slice(1);
  return lower === word ? null : lower;
}

/** The part of a word's page about its language; tried again without the capital the user may have written. */
async function sectionOf(word: string, language: LanguageCode): Promise<string> {
  const section = languageSection(await rawPage(word), language);
  const lower = section ? null : withoutCapital(word);
  return lower ? languageSection(await rawPage(lower), language) : section;
}

/**
 * Synonyms of a word in its own language ("happy": glad, cheerful…), from its page and, when the
 * page points to it, from Wiktionary's thesaurus. Empty when there are none; throws on network errors.
 */
export async function fetchSynonyms(language: LanguageCode, term: string): Promise<string[]> {
  const word = stripLeadingWord(splitSlashOptions(term)[0] ?? term, language).trim();
  return cached(`wk-syn:${language}:${word}`, async () => {
    const found = synonymsInSection(await sectionOf(word, language), language);
    const [thesaurus] = found.thesaurus;
    const more = thesaurus ? synonymsInThesaurus(languageSection(await rawPage(`Thesaurus:${thesaurus}`), language), language) : [];
    return [...found.words, ...more];
  });
}

/**
 * The meanings of `term` grouped by sense ("stroke": colpo · bracciata · ictus…).
 * Empty when Wiktionary has nothing for this pair or word (the caller falls back to our own list).
 * Throws on network errors.
 */
export async function fetchSenses(pair: LanguagePair, term: string): Promise<SenseGroup[]> {
  if (!sensesAvailable(pair.source, pair.target)) {
    return [];
  }
  const word = stripLeadingWord(splitSlashOptions(term)[0] ?? term, pair.source).trim();
  return cached(`wk-senses:${pair.source}:${pair.target}:${word}`, () => loadSenses(pair, word));
}

async function loadSenses({ source, target }: LanguagePair, word: string): Promise<SenseGroup[]> {
  if (source !== 'en') {
    // Italian "casa" -> English: its definitions are the translations
    return sensesFromDefinitions(await sectionOf(word, source));
  }

  let section = await sectionOf(word, 'en');
  let groups = sensesFromTranslationTables(section, target);
  // "barracks" is only "plural of barrack": the translations are on the base word
  const lemma = groups.length === 0 ? lemmaOf(section) : null;
  if (lemma) {
    section = languageSection(await rawPage(lemma), 'en');
    groups = sensesFromTranslationTables(section, target);
  }
  // Long pages ("run") keep their translations on a subpage
  if (hasTranslationSubpage(section)) {
    const subpage = languageSection(await rawPage(`${lemma ?? word}/translations`), 'en');
    groups = byPopularity([...groups, ...sensesFromTranslationTables(subpage, target)]);
  }
  return groups;
}
