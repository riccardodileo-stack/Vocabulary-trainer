import { describe, expect, it } from '@jest/globals';

import { WORD_BANK } from '@/content/wordBank';

import { bankKind } from '../bankKind';
import { buildBankRound, buildDictionaryRound, defaultChallengeSettings, usedWordsOf, type BankQuestion } from '../challenge';
import { pickDistractors } from '../choiceQuiz';
import { makeWord } from './helpers';

const entry = (id: string) => WORD_BANK.find((item) => item.id === id)!;

describe('kind of the built-in words', () => {
  it('reads verbs, nouns, adjectives and the few adverbs', () => {
    expect(bankKind(entry('to-eat'))).toBe('verb');
    expect(bankKind(entry('chess'))).toBe('noun');
    expect(bankKind(entry('bruise'))).toBe('noun');
    expect(bankKind(entry('sad'))).toBe('adjective');
    expect(bankKind(entry('however'))).toBe('other');
  });
});

describe('wrong answers of the same kind', () => {
  it('always keeps one of the same kind when there is one', () => {
    const wrong = pickDistractors(
      { text: 'mangiare', kind: 'verb', topics: [] },
      [],
      [
        { text: 'mancare', kind: 'verb', topics: [] },
        { text: 'mangiato', kind: 'adjective', topics: [] },
        { text: 'tavolo', kind: 'noun', topics: [] },
      ],
      1
    );
    expect(wrong).toEqual(['mancare']);
  });

  it('gives a verb at least one other verb in a challenge from the built-in list', () => {
    const settings = { ...defaultChallengeSettings('en', 'it'), quiz: 'choice' as const, count: 20 };
    for (let i = 0; i < 5; i++) {
      const round = buildBankRound(WORD_BANK, settings, null, 'it');
      for (const question of round) {
        const kind = bankKind(entry(question.bank));
        if (kind === 'other') continue;
        const others = question.options!.filter((id) => id !== question.bank).map((id) => bankKind(entry(id)));
        expect(others).toContain(kind);
      }
    }
  });
});

describe('no word twice in the same challenge', () => {
  it('skips the words of the earlier rounds (built-in list)', () => {
    const settings = { ...defaultChallengeSettings('en', 'it'), count: 10 };
    const rounds: { questions: BankQuestion[] }[] = [];
    for (let n = 0; n < 7; n++) {
      const round = buildBankRound(WORD_BANK, settings, null, 'it', usedWordsOf(rounds, WORD_BANK, 'en'));
      const before = new Set(rounds.flatMap((item) => item.questions.map((question) => question.bank)));
      expect(round.filter((question) => before.has(question.bank))).toEqual([]);
      rounds.push({ questions: round });
    }
  });

  it('skips own words already asked and fills with the built-in list', () => {
    const words = [makeWord('apple', ['mela']), makeWord('pear', ['pera']), makeWord('bread', ['pane'])];
    const settings = { ...defaultChallengeSettings('en', 'it'), words: 'dictionaries' as const, target: 'it' as const, count: 3 };
    const pair = { source: 'en' as const, target: 'it' as const };
    const first = buildDictionaryRound(words, WORD_BANK, { ...settings, count: 2 }, pair);
    const second = buildDictionaryRound(words, WORD_BANK, settings, pair, usedWordsOf([{ questions: first }], WORD_BANK, 'en'));
    const firstTerms = first.map((question) => question.term);
    expect(second.filter((question) => firstTerms.includes(question.term))).toEqual([]);
    expect(second).toHaveLength(3);
    expect(second.some((question) => ['apple', 'pear', 'bread'].includes(question.term))).toBe(true);
  });
});
