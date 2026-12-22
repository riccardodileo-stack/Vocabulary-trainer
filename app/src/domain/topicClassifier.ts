// Suggests the topics of a word: a small neural network that runs on the phone, offline.
//
// How it works (details and training in design/topic-model/README.md):
// 1. On a computer, a language model (Qwen2.5) labelled a sample of the vocabulary and a
//    classifier on multilingual embeddings learnt from it, then labelled ~75,000 common words
//    of the five languages; the result ships as a lexicon per language (word -> topics) plus
//    a list of known words that have no topic.
// 2. Words not in the lexicon go through a small "student" network (hashed letter groups ->
//    24 neurons -> 12 topics) trained to imitate the big one; it recognises pieces like
//    "cardio", "program", "cucin" in words it has never seen.
// 3. Wiktionary (content/senseTopics.ts, made by design/topic-model/wiktionary): the topics of
//    the dictionary senses, e.g. "stroke" = "ictus" is in a "medicine" sense. It knows a pair
//    of words ("court" = "campo" -> sport) and, for many translations, their usual topics.
// Topics belong to each meaning, decided mainly by its translation (see suggestMeaningTopics).

import { SENSE_TOPICS } from '@/content/senseTopics';
import { TOPIC_MODEL } from '@/content/topicModel';

import type { LanguageCode, LanguagePair } from './languages';
import { splitSlashOptions, stripLeadingWord } from './text';
import { TOPIC_IDS, type TopicId } from './topics';

/** Minimum student-network probability to suggest a topic: high, to be right ~3 times out of 4. */
export const STUDENT_THRESHOLD = 0.8;
/** Suggestions per meaning are capped: more would be noise. */
export const MAX_SUGGESTED_TOPICS = 3;

/** Same folding as the training script: lower case, no accents, single spaces. */
export function foldForModel(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/’/g, "'")
    .trim()
    .split(/\s+/)
    .join(' ');
}

/** 32-bit FNV-1a over UTF-16 code units (the training script does the same). */
export function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/** The whole word plus its letter groups of 2–5 letters, with "<" and ">" marking start and end. */
export function featureStrings(folded: string): string[] {
  const padded = `<${folded}>`;
  const features = [`W:${folded}`];
  for (let n = 2; n <= 5; n++) {
    for (let i = 0; i + n <= padded.length; i++) {
      features.push(padded.slice(i, i + n));
    }
  }
  return features;
}

type Model = {
  lexicon: Map<string, number>;
  known: Set<number>;
  w1: Int8Array;
  w1Scale: number[];
  b1: number[];
  w2: number[];
  b2: number[];
  hidden: number;
  buckets: number;
};

let model: Model | null = null;

function decodeBase64(text: string): Uint8Array {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Unpacks the model the first time it's needed (a few ms), then keeps it. */
function loadModel(): Model {
  if (model) {
    return model;
  }
  // Keys are "lang:word": the same spelling can be two different words (it/es "burro")
  const lexicon = new Map<string, number>();
  for (const [language, groups] of Object.entries(TOPIC_MODEL.lexicon)) {
    for (const group of groups.split(';').filter(Boolean)) {
      const [mask, words] = group.split(':');
      const bits = Number.parseInt(mask, 16);
      for (const word of words.split(',')) {
        lexicon.set(`${language}:${word}`, bits);
      }
    }
  }

  const knownBytes = decodeBase64(TOPIC_MODEL.known);
  const known = new Set<number>();
  for (let i = 0; i < knownBytes.length; i += 3) {
    known.add((knownBytes[i] << 16) | (knownBytes[i + 1] << 8) | knownBytes[i + 2]);
  }

  const w1Bytes = decodeBase64(TOPIC_MODEL.w1);
  model = {
    lexicon,
    known,
    w1: new Int8Array(w1Bytes.buffer, w1Bytes.byteOffset, w1Bytes.length),
    w1Scale: TOPIC_MODEL.w1Scale,
    b1: TOPIC_MODEL.b1,
    w2: TOPIC_MODEL.w2,
    b2: TOPIC_MODEL.b2,
    hidden: TOPIC_MODEL.hidden,
    buckets: 1 << TOPIC_MODEL.bits,
  };
  return model;
}

/** Student network: probability of each topic (TOPIC_IDS order) for one folded word or phrase. */
export function studentProbabilities(folded: string): number[] {
  const { w1, w1Scale, b1, w2, b2, hidden, buckets } = loadModel();

  // Letter groups -> buckets with their counts, normalised to length 1
  const counts = new Map<number, number>();
  for (const feature of featureStrings(folded)) {
    const bucket = fnv1a(feature) & (buckets - 1);
    counts.set(bucket, (counts.get(bucket) ?? 0) + 1);
  }
  let norm = 0;
  counts.forEach((count) => (norm += count * count));
  norm = Math.sqrt(norm);

  const h = [...b1];
  counts.forEach((count, bucket) => {
    const value = count / norm;
    const row = bucket * hidden;
    for (let j = 0; j < hidden; j++) {
      h[j] += value * w1[row + j] * w1Scale[j];
    }
  });

  const topics = b2.length;
  const out = [...b2];
  for (let j = 0; j < hidden; j++) {
    const activation = Math.max(h[j], 0);
    if (activation > 0) {
      for (let k = 0; k < topics; k++) {
        out[k] += activation * w2[j * topics + k];
      }
    }
  }
  return out.map((logit) => 1 / (1 + Math.exp(-logit)));
}

/**
 * Wiktionary topics, unpacked one language (words) or one language pair (pairs) at a time,
 * the first time it's needed: a phone only ever needs the pair being studied.
 */
const dictionaryParts = new Map<string, Map<string, number>>();

function dictionaryPart(kind: 'words' | 'pairs', key: string): Map<string, number> {
  const id = `${kind}:${key}`;
  let part = dictionaryParts.get(id);
  if (!part) {
    part = new Map();
    const text: string = (SENSE_TOPICS[kind] as Record<string, string>)[key] ?? '';
    for (const group of text.split(';').filter(Boolean)) {
      const [mask, entries] = group.split(':');
      const bits = Number.parseInt(mask, 16);
      for (const entry of entries.split(',')) {
        part.set(entry, bits);
      }
    }
    dictionaryParts.set(id, part);
  }
  return part;
}

/** Same form as the dictionary file: no leading article, lower case, no accents. */
function dictionaryForm(text: string, language: LanguageCode): string {
  return foldForModel(stripLeadingWord(text.trim().toLowerCase(), language));
}

function topicsOfBits(bits: number): TopicId[] {
  return TOPIC_IDS.filter((_, i) => bits & (1 << i)).slice(0, MAX_SUGGESTED_TOPICS);
}

/**
 * Wiktionary topics of a word together with one of its translations ("stroke" = "ictus" ->
 * health), null when the dictionary doesn't have that pair. Alternatives ("a / b") count all.
 */
export function dictionaryPairTopics(term: string, meaning: string, { source, target }: LanguagePair): TopicId[] | null {
  // Languages in alphabetical order, as in the file
  const pairs = dictionaryPart('pairs', source < target ? `${source}-${target}` : `${target}-${source}`);
  let bits = 0;
  let found = false;
  for (const termPart of splitSlashOptions(term)) {
    for (const meaningPart of splitSlashOptions(meaning)) {
      const a = dictionaryForm(termPart, source);
      const b = dictionaryForm(meaningPart, target);
      const value = pairs.get(source < target ? `${a}=${b}` : `${b}=${a}`);
      if (value !== undefined) {
        bits |= value;
        found = true;
      }
    }
  }
  return found ? topicsOfBits(bits) : null;
}

/** Usual Wiktionary topics of a word in any of its meanings ("ictus" -> health); null if unknown. */
export function dictionaryWordTopics(text: string, language: LanguageCode): TopicId[] | null {
  const words = dictionaryPart('words', language);
  let bits = 0;
  let found = false;
  for (const part of splitSlashOptions(text)) {
    const value = words.get(dictionaryForm(part, language));
    if (value !== undefined) {
      bits |= value;
      found = true;
    }
  }
  return found ? topicsOfBits(bits) : null;
}

type PieceResult = {
  /** false when neither the lexicon nor a confident student network knows the text. */
  known: boolean;
  /** Probability of each topic (TOPIC_IDS order); lexicon answers are 0 or 1. */
  scores: number[];
};

const NO_SCORES = TOPIC_IDS.map(() => 0);

/**
 * True if the word is among the most used words of the language (the model's lexicon and its
 * list of known words). Used to tell a typo from another real word ("nano" for "mano").
 */
export function isKnownWord(text: string, language: LanguageCode): boolean {
  const folded = foldForModel(text.trim().toLowerCase());
  if (folded.length < 2) {
    return false;
  }
  const { lexicon, known } = loadModel();
  return lexicon.has(`${language}:${folded}`) || known.has(fnv1a(`K:${language}:${folded}`) & 0xffffff);
}

/** Topics of one word or phrase: lexicon first, the student network for unknown words. */
function pieceResult(text: string, language: LanguageCode): PieceResult {
  const folded = foldForModel(stripLeadingWord(text.trim().toLowerCase(), language));
  if (folded.length < 2) {
    return { known: false, scores: NO_SCORES };
  }
  const { lexicon, known } = loadModel();

  const mask = lexicon.get(`${language}:${folded}`);
  if (mask !== undefined) {
    return { known: true, scores: TOPIC_IDS.map((_, i) => (mask & (1 << i) ? 1 : 0)) };
  }
  if (known.has(fnv1a(`K:${language}:${folded}`) & 0xffffff)) {
    return { known: true, scores: NO_SCORES };
  }
  const scores = studentProbabilities(folded);
  return { known: scores.some((score) => score >= STUDENT_THRESHOLD), scores };
}

/** "grano / frumento": the alternatives together (a topic of either counts). */
function textResult(text: string, language: LanguageCode): PieceResult {
  const parts = splitSlashOptions(text).map((part) => pieceResult(part, language));
  return {
    known: parts.some((part) => part.known),
    scores: TOPIC_IDS.map((_, i) => Math.max(0, ...parts.map((part) => part.scores[i]))),
  };
}

function bestTopics(scores: number[]): TopicId[] {
  return TOPIC_IDS.map((topic, i) => ({ topic, score: scores[i] }))
    .filter(({ score }) => score >= STUDENT_THRESHOLD)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_SUGGESTED_TOPICS)
    .map(({ topic }) => topic);
}

/**
 * Topics of ONE meaning of a word. The translation decides: "stroke" = "ictus" is health,
 * "stroke" = "bracciata" is sport. In order:
 * 1. Wiktionary knows this word with this translation: its sense says the topics;
 * 2. the network knows the translation (lexicon or a confident student): its topics, also
 *    none ("caserma");
 * 3. Wiktionary knows the translation alone: its usual topics;
 * 4. the studied word helps only when the word has a single meaning ("rash" = "eruzione
 *    cutanea"): network first, then Wiktionary.
 * Empty when nothing is clear: better no topic than a wrong one.
 */
export function suggestMeaningTopics(
  term: string,
  meaning: string,
  pair: LanguagePair,
  onlyMeaning: boolean
): TopicId[] {
  const fromPair = dictionaryPairTopics(term, meaning, pair);
  if (fromPair) {
    return fromPair;
  }
  const fromMeaning = textResult(meaning, pair.target);
  if (fromMeaning.known) {
    return bestTopics(fromMeaning.scores);
  }
  const fromDictionary = dictionaryWordTopics(meaning, pair.target);
  if (fromDictionary || !onlyMeaning) {
    return fromDictionary ?? bestTopics(fromMeaning.scores);
  }
  return termTopics(term, pair.source);
}

/**
 * From this probability a topic is worth proposing (never given by itself): right ~7 times out of
 * 10 on the built-in list (all the pairs together; English-Italian a little more than 5). */
export const LIKELY_THRESHOLD = 0.7;
/** Never proposed: measured on the built-in list, when unsure these two are wrong most of the time. */
const NEVER_LIKELY: readonly TopicId[] = ['feelings', 'work'];

/**
 * For a meaning left without topics: the most likely one, only to be proposed, or null. The word
 * and its translation count together (the translation alone when the word has several meanings).
 * The threshold is high on purpose: with a lower one most proposals would be wrong.
 */
export function likelyMeaningTopic(
  term: string,
  meaning: string,
  pair: LanguagePair,
  onlyMeaning: boolean
): TopicId | null {
  const texts: [string, LanguageCode][] = [[meaning, pair.target]];
  if (onlyMeaning) texts.push([term, pair.source]);

  for (const [text, language] of texts) {
    const topic = dictionaryWordTopics(text, language)?.[0];
    if (topic) return NEVER_LIKELY.includes(topic) ? null : topic;
  }

  // Probability that at least one of the two texts has the topic
  const missing = TOPIC_IDS.map(() => 1);
  for (const [text, language] of texts) {
    const parts = splitSlashOptions(text)
      .map((part) => foldForModel(stripLeadingWord(part.toLowerCase(), language)))
      .filter((part) => part.length >= 2)
      .map(studentProbabilities);
    missing.forEach((value, i) => {
      missing[i] = value * (1 - Math.max(0, ...parts.map((scores) => scores[i])));
    });
  }
  const best = missing.indexOf(Math.min(...missing));
  const topic = TOPIC_IDS[best];
  return 1 - missing[best] >= LIKELY_THRESHOLD && !NEVER_LIKELY.includes(topic) ? topic : null;
}

/** Topics of the studied word alone: network if it knows it, then Wiktionary. */
function termTopics(term: string, language: LanguageCode): TopicId[] {
  const fromTerm = textResult(term, language);
  if (fromTerm.known) {
    return bestTopics(fromTerm.scores);
  }
  return dictionaryWordTopics(term, language) ?? bestTopics(fromTerm.scores);
}

/**
 * Topics of a whole word: those of each meaning together (the word alone when it has no
 * meaning yet).
 */
export function suggestTopics(term: string, meanings: string[], pair: LanguagePair): TopicId[] {
  const texts = meanings.filter((meaning) => meaning.trim());
  if (texts.length === 0) {
    return termTopics(term, pair.source);
  }
  const found = new Set(texts.flatMap((meaning) => suggestMeaningTopics(term, meaning, pair, texts.length === 1)));
  return TOPIC_IDS.filter((topic) => found.has(topic));
}

/**
 * Topics of a field label written in English ("medicine", "cricket", "cooking"), e.g. the
 * label of a Wiktionary sense. Empty when the label isn't a clear field.
 */
export function topicsOfLabel(label: string): TopicId[] {
  const result = textResult(label, 'en');
  return result.known ? bestTopics(result.scores) : [];
}
