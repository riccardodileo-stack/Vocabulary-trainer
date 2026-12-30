// The dictionary: meanings by sense, kind of word, synonyms. From our server (the data of
// Wiktionary, copied and rearranged: design/word-data), so the words looked up stay between the
// phone and us. Only a word that isn't there is asked to Wiktionary itself (services/wiktionary.ts).

import { groupsOf, kindsOf, type DictionaryGroup, type DictionaryRow } from '@/domain/dictionary';
import type { LanguageCode, LanguagePair } from '@/domain/languages';
import { pickPartOfSpeech, type PartOfSpeech } from '@/domain/partOfSpeech';
import { splitSlashOptions, stripLeadingWord } from '@/domain/text';
import { topicsOfLabel } from '@/domain/topicClassifier';
import { glossLabel, sensesAvailable } from '@/domain/wiktionarySenses';

import { cached } from './netCache';
import { supabase } from './supabase';
import * as wiktionary from './wiktionary';

/** Longest word the server looks up. */
const MAX_LENGTH = 80;

const plain = (term: string, language: LanguageCode) => stripLeadingWord((splitSlashOptions(term)[0] ?? term).trim(), language).trim();

async function rowsOf({ source, target }: LanguagePair, term: string): Promise<DictionaryRow[]> {
  const word = plain(term, source);
  if (!word || word.length > MAX_LENGTH) return [];
  return cached(`dl:${source}:${target}:${word.toLowerCase()}`, async () => {
    const { data, error } = await supabase.rpc('dictionary_lookup', { p_source: source, p_target: target, p_term: word });
    if (error) throw error;
    return (data ?? []) as DictionaryRow[];
  });
}

/** Our answer, or none when our server can't be reached (then Wiktionary may still answer). */
const ownRows = (pair: LanguagePair, term: string) => rowsOf(pair, term).catch(() => []);

/**
 * The meanings of `term` grouped by sense ("stroke": carezza · ictus · colpo…).
 * Empty when nobody knows the word. Throws when nothing could be asked (offline).
 */
export async function fetchSenses(pair: LanguagePair, term: string): Promise<DictionaryGroup[]> {
  let problem: unknown = null;
  const rows = await rowsOf(pair, term).catch((error) => {
    problem = error;
    return [];
  });
  const groups = groupsOf(rows);
  if (groups.length > 0) return groups;
  // Wiktionary has only the pairs with English on one side: for the others it isn't an answer
  if (problem && !sensesAvailable(pair.source, pair.target)) throw problem;
  return (await wiktionary.fetchSenses(pair, term)).map((group) => {
    const label = glossLabel(group.gloss);
    return { ...group, topics: label ? topicsOfLabel(label) : [] };
  });
}

/**
 * The kind of `term`, also looking at its first translation to choose when the word has several
 * ("boring" + "noioso" -> adjective). null when nobody knows it. Throws on network errors (the
 * caller retries later).
 */
export async function fetchPartOfSpeech(pair: LanguagePair, term: string, meanings: string[]): Promise<PartOfSpeech | null> {
  const firstMeaning = meanings.flatMap(splitSlashOptions)[0];
  const [own, other] = await Promise.all([
    ownRows(pair, term),
    firstMeaning ? ownRows({ source: pair.target, target: pair.source }, firstMeaning) : Promise.resolve([]),
  ]);
  const kinds = kindsOf(own);
  if (kinds.length > 0) return pickPartOfSpeech(kinds, kindsOf(other), plain(term, pair.source));
  return wiktionary.fetchPartOfSpeech(pair, term, meanings);
}

/** Words of the same language with the same meaning ("happy": glad, cheerful…). Throws on network errors. */
export async function fetchSynonyms(language: LanguageCode, term: string): Promise<string[]> {
  const word = plain(term, language);
  if (!word || word.length > MAX_LENGTH) return [];
  const own = await cached(`ds:${language}:${word.toLowerCase()}`, async () => {
    const { data, error } = await supabase.rpc('dictionary_synonyms_of', { p_lang: language, p_term: word });
    if (error) throw error;
    return (data ?? []) as string[];
  }).catch(() => []);
  return own.length > 0 ? own : wiktionary.fetchSynonyms(language, term);
}
