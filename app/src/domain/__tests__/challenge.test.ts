import { describe, expect, it } from '@jest/globals';

import { WORD_BANK } from '../../content/wordBank';
import { MAX_SAVES, streakStatus } from '../activity';
import { isSameInBothLanguages } from '../dailyWords';
import {
  answerLanguageFor,
  buildBankRound,
  buildDictionaryRound,
  canClaimSave,
  canStartChallenge,
  MAX_TOKENS,
  parseChallengeRewards,
  timeUntil,
  defaultChallengeSettings,
  exampleOfWord,
  questionTerm,
  roundsToWin,
  findOwnWord,
  formatRoundTime,
  parseChallengeDetail,
  parseChallengeList,
  parseChallengeSettings,
  parseStoredQuestions,
  playQuestions,
  roundTopic,
  roundWinner,
  settingsForServer,
  wheelTopics,
  type BankQuestion,
  type WordQuestion,
} from '../challenge';
import { evaluateAnswer } from '../text';
import { makeWord } from './helpers';

const settings = defaultChallengeSettings('en', 'it');

describe('rounds from the built-in list', () => {
  it('never asks words written the same in both languages', () => {
    for (let i = 0; i < 20; i++) {
      const round = buildBankRound(WORD_BANK, { ...settings, level: 'all', quiz: 'written', count: 10 }, 'tech', 'it');
      const words = round.map((question) => WORD_BANK.find((entry) => entry.id === question.bank)!);
      expect(words.some((entry) => isSameInBothLanguages(entry, { source: 'en', target: 'it' }))).toBe(false);
    }
  });

  it('asks the chosen number of words, written: ids only', () => {
    const round = buildBankRound(WORD_BANK, { ...settings, quiz: 'written', count: 8 }, null, 'it');
    expect(round).toHaveLength(8);
    expect(round.every((question) => !question.options)).toBe(true);
    expect(new Set(round.map((question) => question.bank)).size).toBe(8);
  });

  it('multiple choice: four ids, the right one among them', () => {
    const round = buildBankRound(WORD_BANK, { ...settings, count: 5 }, null, 'it');
    for (const question of round) {
      expect(question.options).toHaveLength(4);
      expect(question.options).toContain(question.bank);
    }
  });

  it('keeps to the level and the topic of the round', () => {
    const round = buildBankRound(WORD_BANK, { ...settings, level: 'beginner', count: 5 }, 'food', 'it');
    const byId = new Map(WORD_BANK.map((entry) => [entry.id, entry]));
    for (const question of round) {
      const entry = byId.get(question.bank)!;
      expect(['A1', 'A2']).toContain(entry.level);
      expect(entry.topics).toContain('food');
    }
  });

  it('each player sees the translations in their own native language', () => {
    const round: BankQuestion[] = buildBankRound(WORD_BANK, { ...settings, count: 3 }, null, 'it');
    const italian = playQuestions(round, settings, 'it', WORD_BANK);
    const spanish = playQuestions(round, settings, 'es', WORD_BANK);
    expect(italian.map((q) => q.prompt)).toEqual(spanish.map((q) => q.prompt));
    const entry = WORD_BANK.find((candidate) => candidate.id === round[0].bank)!;
    expect(spanish[0].answerLanguage).toBe('es');
    expect(evaluateAnswer(entry.text.es.split(' / ')[0], spanish[0].accepted, 'es')).toBe('correct');
    expect(spanish[0].options?.[spanish[0].correctIndex!]).toBe(spanish[0].correctText);
  });
});

describe('rounds from a vocabulary', () => {
  const words = [makeWord('apple', ['mela']), makeWord('pear', ['pera']), makeWord('bread', ['pane', 'pagnotta'])];
  const dictionaries = { ...settings, words: 'dictionaries' as const, count: 5 };

  it('uses the words and completes them with the built-in list', () => {
    const round = buildDictionaryRound(words, WORD_BANK, { ...dictionaries, quiz: 'written' }, { source: 'en', target: 'it' });
    expect(round).toHaveLength(5);
    expect(round.map((q) => q.term)).toEqual(expect.arrayContaining(['apple', 'pear', 'bread']));
  });

  it('multiple choice: the right translation is among the answers', () => {
    const round = buildDictionaryRound(words, WORD_BANK, dictionaries, { source: 'en', target: 'it' });
    const played = playQuestions(round, dictionaries, 'it', WORD_BANK);
    expect(played).toHaveLength(5);
    for (const question of played) {
      expect(question.options).toHaveLength(4);
      expect(question.correctIndex).toBeGreaterThanOrEqual(0);
    }
    const bread = played.find((q) => q.prompt === 'bread')!;
    expect(['pane', 'pagnotta']).toContain(bread.options![bread.correctIndex!]);
    expect(bread.answerLanguage).toBe('it');
  });

  it('finds the same word in the player vocabulary', () => {
    const [apple] = playQuestions([{ term: 'apple', meanings: ['mela'] } as WordQuestion], dictionaries, 'it', WORD_BANK);
    expect(findOwnWord(words, apple, { source: 'en', target: 'it' })?.term).toBe('apple');
    expect(findOwnWord(words, apple, { source: 'en', target: 'es' })).toBeUndefined();
  });
});

describe('settings and server answers', () => {
  it('keeps only what each kind of challenge uses', () => {
    expect(settingsForServer({ ...settings, count: 99, topics: ['food'] })).toMatchObject({ count: 20, target: undefined, topics: ['food'] });
    expect(settingsForServer({ ...settings, words: 'dictionaries', topics: ['food'], randomTopic: true })).toMatchObject({
      target: 'it',
      topics: [],
      randomTopic: false,
    });
  });

  it('reads settings safely', () => {
    expect(parseChallengeSettings({ words: 'bank', quiz: 'choice', source: 'en', count: 8, topics: ['food', 'x'] })).toMatchObject({
      topics: ['food'],
      level: 'all',
    });
    expect(parseChallengeSettings({ words: 'x', quiz: 'choice', source: 'en' })).toBeNull();
  });

  it('a random topic only when asked', () => {
    expect(roundTopic(settings)).toBeNull();
    expect(roundTopic({ ...settings, randomTopic: true, topics: ['food', 'sport'] }, () => 0.9)).toBe('sport');
  });

  it('answers in the native language, or another one when it is the studied language', () => {
    expect(answerLanguageFor(settings, 'es')).toBe('es');
    expect(answerLanguageFor(settings, 'en')).toBe('it');
    expect(answerLanguageFor({ ...settings, words: 'dictionaries' }, 'es')).toBe('it');
  });

  it('makes a full round also for who has the language of the words as their own', () => {
    for (const quiz of ['written', 'choice'] as const) {
      const own = { ...settings, level: 'all', quiz, source: 'en', count: 8 } as const;
      const round = buildBankRound(WORD_BANK, own, null, 'en');
      expect(round).toHaveLength(8);
      // Played by both: different options, never the word itself as the answer
      for (const native of ['en', 'it'] as const) {
        const questions = playQuestions(round, own, native, WORD_BANK);
        expect(questions).toHaveLength(8);
        expect(questions.every((question) => question.answerLanguage === 'it' && question.prompt !== question.correctText)).toBe(true);
      }
    }
  });

  it('reads the list and a match, dropping invalid values', () => {
    const list = parseChallengeList([
      {
        id: 'c1',
        status: 'active',
        settings: { words: 'bank', quiz: 'written', source: 'en', count: 8 },
        challenger: true,
        opponent: { id: 'u2', nickname: 'bruno', avatar: null, photo_path: null },
        my_rounds: 1,
        their_rounds: 0,
        round: 2,
        next: 'play',
        winner: null,
      },
      { id: 'bad' },
    ]);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ next: 'play', myRounds: 1, round: 2 });

    const detail = parseChallengeDetail({
      ...{ id: 'c1', status: 'finished', settings: { words: 'bank', quiz: 'choice', source: 'en', count: 3 } },
      opponent: { id: 'u2', nickname: 'bruno' },
      winner: 'me',
      rounds: [
        {
          n: 1,
          created_by_me: true,
          topic: 'food',
          questions: [{ bank: 'house' }, { nope: 1 }],
          mine: { finished: true, correct: 2, time_ms: 9000, answers: [{ correct: true }, { correct: false, given: 'x' }] },
          theirs: { finished: true, correct: null, time_ms: null },
        },
      ],
    });
    expect(detail.winner).toBe('me');
    expect(detail.rounds[0].questions).toEqual([{ bank: 'house' }]);
    expect(detail.rounds[0].mine?.answers[1]).toEqual({ correct: false, given: 'x' });
    expect(() => parseChallengeDetail({ id: 'x' })).toThrow();
    expect(parseStoredQuestions([{ term: 'a', meanings: [] }])).toEqual([]);
  });
});

describe('who wins, time, won saves', () => {
  it('more right answers, then less time', () => {
    expect(roundWinner({ correct: 5, timeMs: 9000 }, { correct: 4, timeMs: 1000 })).toBe('me');
    expect(roundWinner({ correct: 5, timeMs: 9000 }, { correct: 5, timeMs: 8000 })).toBe('them');
    expect(roundWinner({ correct: 5, timeMs: 9000 }, { correct: 5, timeMs: 9000 })).toBeNull();
  });

  it('shows the time of a round', () => {
    expect(formatRoundTime(42300)).toBe('42,3 s');
    expect(formatRoundTime(65000)).toBe('1:05');
  });

  it('a save can be claimed with 5 wins, after 4 days and with room for it', () => {
    const now = new Date('2026-11-27T12:00:00Z');
    const rewards = { wins: 5, losses: 0, saveCounter: 5, nextSaveAt: null, tokens: 5, nextTokenAt: null, unlimited: false };
    expect(canClaimSave(rewards, 0, MAX_SAVES, now)).toBe(true);
    expect(canClaimSave(rewards, MAX_SAVES, MAX_SAVES, now)).toBe(false);
    expect(canClaimSave({ ...rewards, saveCounter: 4 }, 0, MAX_SAVES, now)).toBe(false);
    expect(canClaimSave({ ...rewards, nextSaveAt: '2026-11-28T12:00:00Z' }, 0, MAX_SAVES, now)).toBe(false);
  });

  it('a won save covers a skipped day', () => {
    const days = ['2026-11-20', '2026-11-21', '2026-11-23'];
    expect(streakStatus(days, '2026-11-23').streak).toBe(1);
    const status = streakStatus(days, '2026-11-23', ['2026-11-21']);
    expect(status.streak).toBe(3);
    expect(status.savesUsed).toBe(1);
    expect(status.savesEarned).toBe(1);
  });
});

describe('the wheel before a round with a random topic', () => {
  const random = { ...settings, randomTopic: true, topics: ['food', 'sport'] as const };
  const round = { topic: 'sport' as const, mine: null };

  it('shows the chosen topics, only before the round starts', () => {
    expect(wheelTopics({ ...random, topics: ['food', 'sport'] }, round)).toEqual(['food', 'sport']);
    expect(wheelTopics({ ...random, topics: [] }, round)).toHaveLength(12);
    expect(wheelTopics({ ...random, topics: ['food', 'sport'] }, { ...round, mine: { finished: false, correct: null, timeMs: null, answers: [] } })).toBeNull();
  });

  it('no wheel without a random topic, with one topic or with the vocabularies', () => {
    expect(wheelTopics({ ...settings, topics: ['food', 'sport'] }, round)).toBeNull();
    expect(wheelTopics({ ...random, topics: ['sport'] }, round)).toBeNull();
    expect(wheelTopics({ ...random, topics: ['food', 'sport'], words: 'dictionaries' }, round)).toBeNull();
    expect(wheelTopics({ ...random, topics: ['food', 'sport'] }, undefined)).toBeNull();
  });
});

describe('tokens', () => {
  it('reads them, all of them from a server without tokens', () => {
    expect(parseChallengeRewards({ tokens: 2, next_token_at: '2026-12-01T14:00:00Z', unlimited: false })).toMatchObject({
      tokens: 2,
      nextTokenAt: '2026-12-01T14:00:00Z',
      unlimited: false,
    });
    expect(parseChallengeRewards({ wins: 1 }).tokens).toBe(MAX_TOKENS);
    expect(parseChallengeRewards({ tokens: 99 }).tokens).toBe(MAX_TOKENS);
  });

  it('a new challenge needs a token, unless unlimited (debug)', () => {
    expect(canStartChallenge({ tokens: 1, unlimited: false })).toBe(true);
    expect(canStartChallenge({ tokens: 0, unlimited: false })).toBe(false);
    expect(canStartChallenge({ tokens: 0, unlimited: true })).toBe(true);
  });

  it('time to the next token', () => {
    const now = new Date('2026-12-01T12:00:00Z');
    expect(timeUntil('2026-12-01T14:15:00Z', now)).toEqual({ hours: 2, minutes: 15 });
    expect(timeUntil('2026-12-01T12:00:30Z', now)).toEqual({ hours: 0, minutes: 1 });
    expect(timeUntil('2026-12-01T11:00:00Z', now)).toEqual({ hours: 0, minutes: 0 });
    expect(timeUntil(null, now)).toBeNull();
  });
});

describe('example sentences in a round', () => {
  it('takes the first saved example without its translation', () => {
    const word = makeWord('apple', ['mela']);
    expect(exampleOfWord(word)).toBeUndefined();
    const withExample = { ...word, meanings: [{ ...word.meanings[0], examples: ['I eat an apple — Mangio una mela'] }] };
    expect(exampleOfWord(withExample)).toBe('I eat an apple');
  });

  it('keeps the example through the server and into the question', () => {
    const stored = parseStoredQuestions([{ term: 'apple', meanings: ['mela'], example: ' I eat an apple ' }, { term: 'dog', meanings: ['cane'], example: 3 }]);
    expect(stored).toEqual([{ term: 'apple', meanings: ['mela'], example: 'I eat an apple' }, { term: 'dog', meanings: ['cane'] }]);
    const settings = { ...defaultChallengeSettings('en', 'it'), words: 'dictionaries' as const, source: 'en' as const, target: 'it' as const };
    const [first, second] = playQuestions(stored, settings, 'it', WORD_BANK);
    expect(first.example).toBe('I eat an apple');
    expect(second.example).toBeUndefined();
  });

  it('finds the studied word of a question', () => {
    const entry = WORD_BANK.find((item) => item.text.en && item.text.it)!;
    expect(questionTerm({ bank: entry.id }, WORD_BANK, 'en')).toBe(entry.text.en.split(' / ')[0]);
    expect(questionTerm({ term: 'colour / color', meanings: ['colore'] }, WORD_BANK, 'en')).toBe('colour');
  });
});

describe('number of rounds', () => {
  it('reads the rounds of a challenge (older ones: 5) and how many win it', () => {
    expect(parseChallengeSettings({ words: 'bank', quiz: 'choice', source: 'en', count: 8 })?.rounds).toBe(5);
    expect(parseChallengeSettings({ words: 'bank', quiz: 'choice', source: 'en', count: 8, rounds: 3 })?.rounds).toBe(3);
    expect(parseChallengeSettings({ words: 'bank', quiz: 'choice', source: 'en', count: 8, rounds: 4 })?.rounds).toBe(5);
    expect([1, 3, 5, 7].map((rounds) => roundsToWin(rounds as 1 | 3 | 5 | 7))).toEqual([1, 2, 3, 4]);
  });
});
