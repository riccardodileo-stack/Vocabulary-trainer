import { describe, expect, it } from '@jest/globals';

import { exampleOfWord } from '../challenge';
import { creditUrl, splitCredit, withCredit } from '../exampleCredit';
import { exampleForQuestion, splitExample } from '../highlight';
import type { Word } from '../word';

const credit = { id: 13362854, author: 'glossboss' };

describe('sentence credit', () => {
  it('travels inside the sentence and comes back whole', () => {
    const text = withCredit('Take the umbrella.', credit);
    expect(text).toBe('Take the umbrella. [Tatoeba #13362854 glossboss]');
    expect(splitCredit(text)).toEqual({ text: 'Take the umbrella.', credit });
    expect(creditUrl(credit)).toBe('https://tatoeba.org/sentences/show/13362854');
  });

  it('keeps the licence of the sentences given to everybody', () => {
    const text = withCredit('Bring an umbrella.', { id: 7, author: 'ddnktr', cc0: true });
    expect(splitCredit(text).credit).toEqual({ id: 7, author: 'ddnktr', cc0: true });
    expect(splitCredit(withCredit('Ciao.', { id: 7, author: '', cc0: true })).credit).toEqual({ id: 7, author: '', cc0: true });
  });

  it('leaves alone our sentences and those of the user', () => {
    expect(withCredit('Ciao.', undefined)).toBe('Ciao.');
    for (const text of ['Ciao.', 'A list [1] of things', '[Tatoeba #x y] no', 'See [Tatoeba #5 bob] here']) {
      expect(splitCredit(text)).toEqual({ text });
    }
  });

  it('survives an author with strange characters', () => {
    expect(splitCredit(withCredit('Hi.', { id: 1, author: 'a]b c' })).credit).toEqual({ id: 1, author: 'abc' });
  });

  it('stays with its half of a saved example', () => {
    const saved = `${withCredit('Take the umbrella.', credit)} — ${withCredit("Prendi l'ombrello.", { id: 2, author: 'Guybrush88' })}`;
    const { sentence, translation } = splitExample(saved);
    expect(splitCredit(sentence).credit?.author).toBe('glossboss');
    expect(splitCredit(translation ?? '').credit?.author).toBe('Guybrush88');
    expect(splitCredit(exampleForQuestion([saved], false) ?? '')).toEqual({ text: "Prendi l'ombrello.", credit: { id: 2, author: 'Guybrush88' } });
    const word = { meanings: [{ text: 'ombrello', examples: [saved] }] } as unknown as Word;
    expect(exampleOfWord(word)).toBe('Take the umbrella. [Tatoeba #13362854 glossboss]');
  });
});
