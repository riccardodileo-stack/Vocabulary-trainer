// Challenges between friends: settings, the questions of a round and how each player sees
// them, and the server's answers read safely. Pure functions only (tested); the calls are in
// services/challenges.ts and the rules of turns and winners on the server
// (supabase/migrations/*_challenges.sql on the `server` branch).
//
// A round's questions are made by the phone of whoever creates the round and saved on the
// server as they are, so both players get the same ones:
// - built-in list ("bank"): only the ids of the entries (and of the wrong answers). Each phone
//   shows the translations in its own native language, so players with different native
//   languages can play together;
// - vocabularies in turn ("dictionaries"): the words of the creator's vocabulary for that round
//   only (word, translations, answers to choose from). Both players need the same language pair.

import type { BankEntry } from '../content/wordBank';

import { bankKind } from './bankKind';
import { pickDistractors, type AnswerCandidate } from './choiceQuiz';
import { DAILY_LEVELS, inTopics, isSameInBothLanguages, suggestionFromEntry, suggestionToWordInput, type DailyLevel } from './dailyWords';
import { isLanguageCode, type LanguageCode } from './languages';
import type { PartOfSpeech } from './partOfSpeech';
import { shuffle } from './quiz';
import { splitExample } from './highlight';
import { normalizeText, splitSlashOptions } from './text';
import { isTopicId, TOPIC_IDS, type TopicId } from './topics';
import type { NewWordInput, Word } from './word';

export type ChallengeWords = 'bank' | 'dictionaries';
export type ChallengeQuiz = 'written' | 'choice';

export type ChallengeSettings = {
  words: ChallengeWords;
  quiz: ChallengeQuiz;
  /** Words per round. */
  count: number;
  /** The studied language. */
  source: LanguageCode;
  /** Language of the translations: only with "dictionaries" (the pair both players study). */
  target?: LanguageCode;
  /** Built-in list only: difficulty and topics (empty = all). */
  level: DailyLevel;
  topics: TopicId[];
  /** Built-in list only: each round gets one random topic (among `topics`, or among all). */
  randomTopic: boolean;
  /** Best of 1, 3, 5 or 7 rounds (older challenges: 5). */
  rounds: ChallengeRounds;
};

export const CHALLENGE_ROUND_CHOICES = [1, 3, 5, 7] as const;
export type ChallengeRounds = (typeof CHALLENGE_ROUND_CHOICES)[number];

function isChallengeRounds(value: unknown): value is ChallengeRounds {
  return CHALLENGE_ROUND_CHOICES.includes(value as ChallengeRounds);
}

/** Rounds needed to win the match: more than half (best of 5 -> 3). */
export function roundsToWin(rounds: ChallengeRounds): number {
  return Math.floor(rounds / 2) + 1;
}

export const CHALLENGE_COUNT_DEFAULT = 8;
export const CHALLENGE_COUNT_MIN = 3;
export const CHALLENGE_COUNT_MAX = 20;
/** Rounds of a match when not chosen (and of the challenges made before the choice). */
export const CHALLENGE_ROUNDS: ChallengeRounds = 5;
/** Seconds added to the round's time for each "Show an example" used (as on the server). */
export const EXAMPLE_PENALTY_SECONDS = 3;
/** Wins that earn a streak save, and the days between two of them (same rules as the server). */
export const WINS_PER_SAVE = 5;
export const DAYS_BETWEEN_WON_SAVES = 4;
/** Tokens: a new challenge costs one (answering is free). At most 5, one back every 4 hours. */
export const MAX_TOKENS = 5;
export const TOKEN_HOURS = 4;
/** A win brings the next token this much closer. */
export const WIN_TOKEN_HOURS = 2;
/** Answers shown in a multiple-choice question. */
const OPTIONS = 4;

export function defaultChallengeSettings(source: LanguageCode, target: LanguageCode): ChallengeSettings {
  return {
    words: 'bank',
    quiz: 'choice',
    count: CHALLENGE_COUNT_DEFAULT,
    source,
    target,
    level: 'all',
    topics: [],
    randomTopic: false,
    rounds: CHALLENGE_ROUNDS,
  };
}

/** A number of words per round, made whole and kept within the limits. */
export function clampChallengeCount(count: number): number {
  if (!Number.isFinite(count)) {
    return CHALLENGE_COUNT_DEFAULT;
  }
  return Math.min(Math.max(Math.round(count), CHALLENGE_COUNT_MIN), CHALLENGE_COUNT_MAX);
}

/** What is saved on the server: the target only for "dictionaries", topics only for the list. */
export function settingsForServer(settings: ChallengeSettings): ChallengeSettings {
  const bank = settings.words === 'bank';
  return {
    ...settings,
    count: clampChallengeCount(settings.count),
    target: bank ? undefined : settings.target,
    level: bank ? settings.level : 'all',
    topics: bank ? settings.topics : [],
    randomTopic: bank && settings.randomTopic,
  };
}

const LEVELS: DailyLevel[] = ['all', 'beginner', 'intermediate', 'advanced'];

/** Settings read back from the server (written by another phone): null when unusable. */
export function parseChallengeSettings(value: unknown): ChallengeSettings | null {
  if (!isRecord(value)) {
    return null;
  }
  const words = value.words === 'dictionaries' ? 'dictionaries' : value.words === 'bank' ? 'bank' : null;
  const quiz = value.quiz === 'written' ? 'written' : value.quiz === 'choice' ? 'choice' : null;
  if (!words || !quiz || !isLanguageCode(value.source)) {
    return null;
  }
  return {
    words,
    quiz,
    count: clampChallengeCount(Number(value.count)),
    source: value.source,
    target: isLanguageCode(value.target) ? value.target : undefined,
    level: LEVELS.includes(value.level as DailyLevel) ? (value.level as DailyLevel) : 'all',
    topics: Array.isArray(value.topics) ? value.topics.filter(isTopicId) : [],
    randomTopic: value.randomTopic === true,
    rounds: isChallengeRounds(value.rounds) ? value.rounds : CHALLENGE_ROUNDS,
  };
}

// ---------------------------------------------------------------------------------------------
// Questions saved on the server

/** A question of the built-in list: entry ids only (each phone shows its own language). */
export type BankQuestion = { bank: string; options?: string[]; example?: string };
/** A question from the creator's vocabulary: the word and its translations. */
export type WordQuestion = { term: string; meanings: string[]; options?: string[]; example?: string };
export type StoredQuestion = BankQuestion | WordQuestion;

function isBankQuestion(question: StoredQuestion): question is BankQuestion {
  return 'bank' in question;
}

/** "colour / color" -> "colour". */
function first(text: string): string {
  return splitSlashOptions(text)[0] ?? text;
}

/** The topic of a new round: a random one when asked (among the chosen, or among all). */
export function roundTopic(settings: ChallengeSettings, random: () => number = Math.random): TopicId | null {
  if (settings.words !== 'bank' || !settings.randomTopic) {
    return null;
  }
  const among = settings.topics.length > 0 ? settings.topics : [...TOPIC_IDS];
  return among[Math.floor(random() * among.length)];
}

/** Entries of the built-in list a round can use (level and topics of the settings). */
export function bankPool(bank: BankEntry[], settings: ChallengeSettings, topic: TopicId | null): BankEntry[] {
  const levels = DAILY_LEVELS[settings.level];
  const topics = topic ? [topic] : settings.topics;
  return bank.filter((entry) => levels.includes(entry.level) && inTopics(entry, topics) && entry.text[settings.source]);
}

/** The words already asked in the earlier rounds of a challenge (none is asked twice). */
export type UsedWords = { bank: Set<string>; terms: Set<string> };

export const NO_USED_WORDS: UsedWords = { bank: new Set(), terms: new Set() };

/**
 * The words of the rounds already created (their questions are known to whoever creates the
 * next one, who has played them all): the ids of the built-in list and the asked terms.
 */
export function usedWordsOf(rounds: Pick<ChallengeRound, 'questions'>[], bank: BankEntry[], source: LanguageCode): UsedWords {
  const byId = new Map(bank.map((entry) => [entry.id, entry]));
  const used: UsedWords = { bank: new Set(), terms: new Set() };
  for (const question of rounds.flatMap((round) => round.questions ?? [])) {
    if (isBankQuestion(question)) {
      used.bank.add(question.bank);
      const text = byId.get(question.bank)?.text[source];
      if (text) used.terms.add(normalizeText(first(text)));
    } else {
      used.terms.add(normalizeText(first(question.term)));
    }
  }
  return used;
}

function isUsedEntry(entry: BankEntry, used: UsedWords, source: LanguageCode): boolean {
  return used.bank.has(entry.id) || used.terms.has(normalizeText(first(entry.text[source] ?? '')));
}

/**
 * Questions of a round from the built-in list. `answerLanguage` (the creator's native
 * language) is used only to choose wrong answers that look like the right one. The words of the
 * earlier rounds (`used`) are not asked again; only if the whole list runs out.
 */
export function buildBankRound(
  bank: BankEntry[],
  settings: ChallengeSettings,
  topic: TopicId | null,
  native: LanguageCode,
  used: UsedWords = NO_USED_WORDS
): BankQuestion[] {
  // Never the studied language itself: every word would be "the same in both", and the round empty
  const answerLanguage = answerLanguageFor(settings, native);
  // Words written the same in the two languages are never asked (nothing to learn)
  const pair = { source: settings.source, target: answerLanguage };
  const learnable = (entries: BankEntry[]) => entries.filter((entry) => !isSameInBothLanguages(entry, pair));
  const fresh = (entries: BankEntry[]) => learnable(entries).filter((entry) => !isUsedEntry(entry, used, settings.source));
  let pool = fresh(bankPool(bank, settings, topic));
  // A topic with too few new words at this level: the whole level, then the whole list
  if (pool.length < settings.count) {
    pool = fresh(bankPool(bank, { ...settings, topics: [] }, null));
  }
  if (pool.length < settings.count) {
    pool = fresh(bank.filter((entry) => entry.text[settings.source]));
  }
  if (pool.length < settings.count) {
    pool = learnable(bank.filter((entry) => entry.text[settings.source]));
  }
  const chosen = shuffle(pool).slice(0, settings.count);
  if (settings.quiz === 'written') {
    return chosen.map((entry) => ({ bank: entry.id }));
  }

  const candidatesOf = (entries: BankEntry[]) =>
    entries.map((entry) => ({ text: first(entry.text[answerLanguage]), topics: entry.topics, kind: bankKind(entry), id: entry.id }));
  const all = candidatesOf(pool.length >= OPTIONS ? pool : bank);
  return chosen.map((entry) => {
    const correct = first(entry.text[answerLanguage]);
    const wrong = pickDistractors(
      { text: correct, topics: entry.topics, kind: bankKind(entry) },
      splitSlashOptions(entry.text[answerLanguage]),
      all.filter((candidate) => candidate.id !== entry.id),
      OPTIONS - 1
    );
    const ids = wrong.map((text) => all.find((candidate) => candidate.text === text)?.id).filter((id): id is string => !!id);
    return { bank: entry.id, options: shuffle([entry.id, ...ids]) };
  });
}

/**
 * Questions of a round from the creator's vocabulary (the words of the challenge's pair), without
 * the words of the earlier rounds (`used`). With too few new words the round is completed with
 * the built-in list, in the same pair (also without words already asked, while there are any).
 */
export function buildDictionaryRound(
  words: Word[],
  bank: BankEntry[],
  settings: ChallengeSettings,
  pair: { source: LanguageCode; target: LanguageCode },
  used: UsedWords = NO_USED_WORDS
): WordQuestion[] {
  const own = shuffle(words.filter((word) => word.meanings.length > 0 && !used.terms.has(normalizeText(first(word.term)))))
    .slice(0, settings.count)
    .map((word) => {
      const example = exampleOfWord(word);
      return {
        term: word.term,
        meanings: word.meanings.map((meaning) => meaning.text),
        topics: word.topics,
        kind: word.partOfSpeech,
        ...(example ? { example } : {}),
      };
    });
  const taken = new Set(own.map((item) => normalizeText(first(item.term))));
  const usable = shuffle(bank.filter((entry) => entry.text[pair.source] && entry.text[pair.target] && !isSameInBothLanguages(entry, pair))).filter(
    (entry) => !taken.has(normalizeText(first(entry.text[pair.source])))
  );
  const notUsed = usable.filter((entry) => !isUsedEntry(entry, used, pair.source));
  const filling = [...notUsed, ...usable.filter((entry) => isUsedEntry(entry, used, pair.source))]
    .slice(0, settings.count - own.length)
    .map((entry) => ({
      term: first(entry.text[pair.source]),
      meanings: splitSlashOptions(entry.text[pair.target]),
      topics: entry.topics,
      kind: bankKind(entry),
    }));
  const items: { term: string; meanings: string[]; topics: TopicId[]; kind?: PartOfSpeech; example?: string }[] = [...own, ...filling];
  if (settings.quiz === 'written') {
    return items.map(({ term, meanings, example }) => ({ term, meanings, ...(example ? { example } : {}) }));
  }

  const candidates: AnswerCandidate[] = [
    ...words.flatMap((word) =>
      word.meanings.map((meaning) => ({ text: first(meaning.text), topics: meaning.topics ?? word.topics, kind: word.partOfSpeech, own: true }))
    ),
    ...bank
      .filter((entry) => entry.text[pair.target])
      .map((entry) => ({ text: first(entry.text[pair.target]), topics: entry.topics, kind: bankKind(entry) })),
  ];
  return items.map(({ term, meanings, topics, kind, example }) => {
    const correct = first(meanings[Math.floor(Math.random() * meanings.length)]);
    const wrong = pickDistractors({ text: correct, topics, kind }, meanings.flatMap(splitSlashOptions), candidates, OPTIONS - 1);
    return { term, meanings, options: shuffle([correct, ...wrong]), ...(example ? { example } : {}) };
  });
}

/** Longest example sentence kept in a round (the round on the server must stay small). */
export const EXAMPLE_MAX = 200;

/** The first example sentence saved with the word (without its translation: it would be the answer). */
export function exampleOfWord(word: Word): string | undefined {
  for (const meaning of word.meanings) {
    for (const example of meaning.examples) {
      const sentence = splitExample(example).sentence.trim();
      if (sentence && sentence.length <= EXAMPLE_MAX) return sentence;
    }
  }
  return undefined;
}

/** The studied word a question asks (what to look for in an example sentence). */
export function questionTerm(question: StoredQuestion, bank: BankEntry[], source: LanguageCode): string | undefined {
  if (!isBankQuestion(question)) return first(question.term);
  const entry = bank.find((item) => item.id === question.bank);
  return entry?.text[source] ? first(entry.text[source]) : undefined;
}

/** Questions read back from the server (written by another phone): invalid ones are dropped. */
export function parseStoredQuestions(value: unknown): StoredQuestion[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((item): StoredQuestion[] => {
    if (!isRecord(item)) {
      return [];
    }
    const options = Array.isArray(item.options) ? item.options.filter((option): option is string => typeof option === 'string') : undefined;
    const example = typeof item.example === 'string' && item.example.trim() ? item.example.trim().slice(0, EXAMPLE_MAX) : undefined;
    const extra = { ...(options ? { options } : {}), ...(example ? { example } : {}) };
    if (typeof item.bank === 'string') {
      return [{ bank: item.bank, ...extra }];
    }
    if (typeof item.term === 'string' && Array.isArray(item.meanings)) {
      const meanings = item.meanings.filter((meaning): meaning is string => typeof meaning === 'string' && meaning.length > 0);
      return meanings.length > 0 ? [{ term: item.term, meanings, ...extra }] : [];
    }
    return [];
  });
}

// ---------------------------------------------------------------------------------------------
// A round as one player sees it

export type PlayQuestion = {
  /** The studied word shown (or read aloud). */
  prompt: string;
  /** Right answers when written. */
  accepted: string[];
  answerLanguage: LanguageCode;
  /** The right answer as shown after answering. */
  correctText: string;
  /** Multiple choice only. */
  options?: string[];
  correctIndex?: number;
  /**
   * What is sent to the server for each option (the id of the built-in list, or the text): the
   * server checks multiple choice answers itself (finish_challenge_round).
   */
  optionKeys?: string[];
  /** For "add to my vocabulary": the word in the player's language pair. */
  word: NewWordInput;
  /** A sentence with the word, in the studied language (the "Example" help). */
  example?: string;
};

/**
 * The language a player answers in: their native language with the built-in list (unless it is
 * the studied language itself), the challenge's translation language with vocabularies.
 */
export function answerLanguageFor(settings: ChallengeSettings, native: LanguageCode): LanguageCode {
  if (settings.words === 'dictionaries' && settings.target) {
    return settings.target;
  }
  if (native !== settings.source) {
    return native;
  }
  return settings.source === 'en' ? 'it' : 'en';
}

/** The questions of a round for this player (questions that can't be shown are dropped). */
export function playQuestions(
  stored: StoredQuestion[],
  settings: ChallengeSettings,
  native: LanguageCode,
  bank: BankEntry[]
): PlayQuestion[] {
  const language = answerLanguageFor(settings, native);
  const byId = new Map(bank.map((entry) => [entry.id, entry]));

  return stored.flatMap((question): PlayQuestion[] => {
    if (isBankQuestion(question)) {
      const entry = byId.get(question.bank);
      if (!entry) {
        return [];
      }
      const suggestion = suggestionFromEntry(entry, { source: settings.source, target: language });
      const correctText = first(entry.text[language]);
      // The options were different in the language of who made the round; in this one two words can be
      // written the same (to learn, to study = "lernen"): only one stays, the right one if it is that
      const shown = new Set([normalizeText(correctText)]);
      const known = question.options?.filter((id) => {
        const text = id === entry.id ? '' : normalizeText(first(byId.get(id)?.text[language] ?? ''));
        if (id !== entry.id && (!text || shown.has(text))) return false;
        shown.add(text);
        return true;
      });
      const options = known?.map((id) => first(byId.get(id)!.text[language]));
      return [
        {
          prompt: suggestion.term,
          accepted: suggestion.meanings,
          answerLanguage: language,
          correctText,
          ...(options && known && options.length > 1
            ? { options, correctIndex: known.indexOf(entry.id), optionKeys: known }
            : {}),
          word: suggestionToWordInput(suggestion),
          ...(question.example ? { example: question.example } : {}),
        },
      ];
    }

    const accepted = question.meanings;
    const correctIndex = question.options?.findIndex((option) =>
      accepted.flatMap(splitSlashOptions).some((meaning) => normalizeText(meaning) === normalizeText(option))
    );
    return [
      {
        prompt: first(question.term),
        accepted,
        answerLanguage: language,
        correctText: accepted.join(' / '),
        ...(question.options && question.options.length > 1 && correctIndex !== undefined && correctIndex >= 0
          ? { options: question.options, correctIndex, optionKeys: question.options }
          : {}),
        word: { term: question.term, meanings: accepted.map((text) => ({ text, examples: [] })) },
        ...(question.example ? { example: question.example } : {}),
      },
    ];
  });
}

/** The player's own word with the same term in the same language pair, if any. */
export function findOwnWord(words: Word[], question: PlayQuestion, pair: { source: LanguageCode; target: LanguageCode }): Word | undefined {
  const term = normalizeText(first(question.word.term));
  return words.find(
    (word) =>
      word.sourceLang === pair.source &&
      word.targetLang === pair.target &&
      splitSlashOptions(word.term).some((form) => normalizeText(form) === term)
  );
}

/** Who takes a round: more right answers, then less time; null = exactly the same. */
export function roundWinner(
  mine: { correct: number; timeMs: number },
  theirs: { correct: number; timeMs: number }
): 'me' | 'them' | null {
  if (mine.correct !== theirs.correct) {
    return mine.correct > theirs.correct ? 'me' : 'them';
  }
  if (mine.timeMs !== theirs.timeMs) {
    return mine.timeMs < theirs.timeMs ? 'me' : 'them';
  }
  return null;
}

/** "1:05" or "42,3 s" for the time of a round. */
export function formatRoundTime(ms: number): string {
  const seconds = Math.max(0, ms) / 1000;
  if (seconds < 60) {
    return `${seconds.toFixed(1).replace('.', ',')} s`;
  }
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------------------------
// Server answers

export type ChallengePlayer = { id: string; nickname: string; avatar: string | null; photoPath: string | null };
export type ChallengeStatus = 'active' | 'finished' | 'declined' | 'cancelled' | 'expired';
/** What the user has to do: play a round, create the next one, wait for the other, or nothing. */
export type ChallengeNext = 'play' | 'create' | 'wait' | null;

export type ChallengeSummary = {
  id: string;
  status: ChallengeStatus;
  settings: ChallengeSettings;
  /** true when the user sent the challenge. */
  challenger: boolean;
  opponent: ChallengePlayer;
  myRounds: number;
  theirRounds: number;
  /** Rounds created so far. */
  round: number;
  next: ChallengeNext;
  turnDeadline: string | null;
  winner: 'me' | 'them' | null;
};

export type RoundResult = { finished: boolean; correct: number | null; timeMs: number | null; answers: { correct: boolean; given?: string }[] };

export type ChallengeRound = {
  n: number;
  createdByMe: boolean;
  topic: TopicId | null;
  /** Only once the user has played the round. */
  questions: StoredQuestion[] | null;
  mine: RoundResult | null;
  theirs: RoundResult | null;
};

export type ChallengeDetail = Omit<ChallengeSummary, 'round' | 'next'> & {
  myTurn: boolean;
  rounds: ChallengeRound[];
};

type Json = Record<string, unknown>;

function isRecord(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const STATUSES: ChallengeStatus[] = ['active', 'finished', 'declined', 'cancelled', 'expired'];
const count = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);
const text = (value: unknown) => (typeof value === 'string' && value.length > 0 ? value : null);
const side = (value: unknown) => (value === 'me' || value === 'them' ? value : null);

function parsePlayer(value: unknown): ChallengePlayer | null {
  if (!isRecord(value) || !text(value.id) || !text(value.nickname)) {
    return null;
  }
  return { id: value.id as string, nickname: value.nickname as string, avatar: text(value.avatar), photoPath: text(value.photo_path) };
}

function parseBase(value: Json): Omit<ChallengeSummary, 'round' | 'next'> | null {
  const settings = parseChallengeSettings(value.settings);
  const opponent = parsePlayer(value.opponent);
  if (!text(value.id) || !settings || !opponent) {
    return null;
  }
  return {
    id: value.id as string,
    status: STATUSES.includes(value.status as ChallengeStatus) ? (value.status as ChallengeStatus) : 'finished',
    settings,
    challenger: value.challenger === true,
    opponent,
    myRounds: count(value.my_rounds),
    theirRounds: count(value.their_rounds),
    turnDeadline: text(value.turn_deadline),
    winner: side(value.winner),
  };
}

export function parseChallengeList(value: unknown): ChallengeSummary[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((item): ChallengeSummary[] => {
    if (!isRecord(item)) {
      return [];
    }
    const base = parseBase(item);
    if (!base) {
      return [];
    }
    const next = item.next === 'play' || item.next === 'create' || item.next === 'wait' ? item.next : null;
    return [{ ...base, round: count(item.round), next: base.status === 'active' ? next : null }];
  });
}

function parseResult(value: unknown): RoundResult | null {
  if (!isRecord(value)) {
    return null;
  }
  const answers = Array.isArray(value.answers)
    ? value.answers.filter(isRecord).map((answer) => ({
        correct: answer.correct === true,
        ...(typeof answer.given === 'string' ? { given: answer.given } : {}),
      }))
    : [];
  return {
    finished: value.finished === true,
    correct: typeof value.correct === 'number' ? value.correct : null,
    timeMs: typeof value.time_ms === 'number' ? value.time_ms : null,
    answers,
  };
}

export function parseChallengeDetail(value: unknown): ChallengeDetail {
  const base = isRecord(value) ? parseBase(value) : null;
  if (!base || !isRecord(value)) {
    throw new Error('Unexpected challenge');
  }
  const rounds = Array.isArray(value.rounds)
    ? value.rounds.filter(isRecord).map((round) => ({
        n: count(round.n),
        createdByMe: round.created_by_me === true,
        topic: isTopicId(round.topic) ? round.topic : null,
        questions: Array.isArray(round.questions) ? parseStoredQuestions(round.questions) : null,
        mine: parseResult(round.mine),
        theirs: parseResult(round.theirs),
      }))
    : [];
  return { ...base, myTurn: value.my_turn === true, rounds };
}

/** Rewards of the challenges (my_challenge_rewards). */
export type ChallengeRewards = {
  wins: number;
  losses: number;
  saveCounter: number;
  nextSaveAt: string | null;
  /** Tokens to start new challenges (0..MAX_TOKENS). */
  tokens: number;
  /** When the next token comes back (null when full). */
  nextTokenAt: string | null;
  /** DEBUG: challenges without tokens (Settings → Debug). To remove before the release. */
  unlimited: boolean;
};

export function parseChallengeRewards(value: unknown): ChallengeRewards {
  const data = isRecord(value) ? value : {};
  return {
    wins: count(data.wins),
    losses: count(data.losses),
    saveCounter: Math.min(count(data.save_counter), WINS_PER_SAVE),
    nextSaveAt: text(data.next_save_at),
    // A server without tokens yet: all of them
    tokens: typeof data.tokens === 'number' ? Math.min(count(data.tokens), MAX_TOKENS) : MAX_TOKENS,
    nextTokenAt: text(data.next_token_at),
    unlimited: data.unlimited === true,
  };
}

/** Whether a new challenge can be started. */
export function canStartChallenge(rewards: Pick<ChallengeRewards, 'tokens' | 'unlimited'>): boolean {
  return rewards.unlimited || rewards.tokens > 0;
}

/** Hours and minutes until `at` (rounded up to the minute; zero when past). */
export function timeUntil(at: string | null, now: Date = new Date()): { hours: number; minutes: number } | null {
  if (!at) return null;
  const minutes = Math.max(0, Math.ceil((Date.parse(at) - now.getTime()) / 60_000));
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 };
}

/** Whether 5 wins can become a save now: the counter is full, 4 days have passed, there is room. */
export function canClaimSave(rewards: ChallengeRewards, savesNow: number, maxSaves: number, now: Date = new Date()): boolean {
  const waited = !rewards.nextSaveAt || Date.parse(rewards.nextSaveAt) <= now.getTime();
  return rewards.saveCounter >= WINS_PER_SAVE && waited && savesNow < maxSaves;
}

/**
 * The topics on the wheel shown before a round with a random topic, or null for no wheel:
 * only for the built-in list with "random topic each round", when the round has a topic, the
 * user has not opened it yet (the clock has not started) and there are at least two topics.
 */
export function wheelTopics(settings: ChallengeSettings, round: Pick<ChallengeRound, 'topic' | 'mine'> | undefined): TopicId[] | null {
  if (settings.words !== 'bank' || !settings.randomTopic || !round?.topic || round.mine) return null;
  const topics: TopicId[] = settings.topics.length > 0 ? [...settings.topics] : [...TOPIC_IDS];
  return topics.length > 1 && topics.includes(round.topic) ? topics : null;
}
