import { describe, expect, it } from '@jest/globals';

import type { BankEntry } from '../../content/wordBank';
import { WORD_BANK } from '../../content/wordBank';
import { buildDictionaryRound, defaultChallengeSettings, playQuestions } from '../challenge';
import { buildChoiceQuiz } from '../choiceQuiz';
import { isSameInBothLanguages } from '../dailyWords';
import { cutBytes, cutText, fitWord, MAX_TERM } from '../limits';
import { createWord } from '../word';
import { wordChange } from '../wordSync';

const pair = { source: 'en', target: 'it' } as const;
const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length;

describe('a word the server can save', () => {
  it('stays as it is when it is a normal one', () => {
    const word = createWord(pair, { term: 'run', meanings: [{ text: 'correre', note: 'verbo', examples: ['I run. — Corro.'] }] });
    expect(fitWord(word)).toEqual(word);
  });
  it('loses examples, not translations, when it is too big', () => {
    const page = 'è una pagina incollata qui 😀 '.repeat(200);
    const word = createWord(pair, {
      term: 'run',
      meanings: ['correre', 'gestire'].map((text) => ({ text, examples: Array.from({ length: 40 }, () => page) })),
    });
    const { data } = wordChange(word);
    expect(bytes(data)).toBeLessThan(14000);
    expect((data as typeof word).meanings.map((meaning) => meaning.text)).toEqual(['correre', 'gestire']);
    // On the phone nothing is lost
    expect(word.meanings[0].examples).toHaveLength(40);
  });
  it('has no character the database refuses, nor half an emoji', () => {
    expect(cutText('ab\u0000c', 10)).toBe('abc');
    expect(cutText('ciao 😀', 6)).toBe('ciao ');
    expect(cutBytes('èèè', 5)).toBe('èè');
    expect(cutBytes('😀😀', 7)).toBe('😀');
    expect(createWord(pair, { term: 'x'.repeat(500), meanings: [] }).term).toHaveLength(MAX_TERM);
  });
});

describe('questions that would be unfair', () => {
  const settings = { ...defaultChallengeSettings('en', 'it'), words: 'dictionaries', target: 'it', count: 20, quiz: 'written' } as const;
  it('a round of the dictionaries is not filled with words written the same in the two languages', () => {
    const same = new Set(WORD_BANK.filter((entry) => isSameInBothLanguages(entry, pair)).map((entry) => entry.text.en));
    expect(same.size).toBeGreaterThan(0);
    for (let i = 0; i < 30; i++) {
      for (const question of buildDictionaryRound([], WORD_BANK, settings, pair)) expect(same.has(question.term)).toBe(false);
    }
  });
  it('two options that become the same word in the language of the other player are shown once, the right one', () => {
    const entry = (id: string, de: string) => ({ id, text: { en: id, it: id, de }, topics: [], level: 'A1', list: 1 }) as unknown as BankEntry;
    const bank = [entry('learn', 'lernen'), entry('study', 'lernen'), entry('go', 'gehen'), entry('see', 'sehen')];
    const [question] = playQuestions(
      [{ bank: 'study', options: ['learn', 'go', 'study', 'see'] }],
      { ...settings, words: 'bank', target: undefined, quiz: 'choice' },
      'de',
      bank
    );
    expect(question.options).toEqual(['gehen', 'lernen', 'sehen']);
    expect(question.optionKeys?.[question.correctIndex ?? -1]).toBe('study');
  });
  it('a word that is also right is never among the wrong answers', () => {
    const word = (term: string, text: string) => createWord(pair, { term, meanings: [{ text, examples: [] }] });
    const words = [word('blow', 'colpo / ictus'), word('hit', 'colpo'), word('sea', 'mare'), word('sun', 'sole'), word('tree', 'albero')];
    for (let i = 0; i < 40; i++) {
      const quiz = buildChoiceQuiz(words, { direction: 'backward', mode: 'all', count: 0, allowRepeatedPrompts: true });
      for (const question of quiz) {
        if (question.prompt === 'colpo') expect(question.options.filter((option) => ['blow', 'hit'].includes(option))).toHaveLength(1);
      }
    }
  });
});
