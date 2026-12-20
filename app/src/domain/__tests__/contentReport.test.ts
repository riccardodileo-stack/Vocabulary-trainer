import { describe, expect, it } from '@jest/globals';

import { WORD_BANK } from '../../content/wordBank';
import { bankEntryOfWord, reasonsFor, type ContentItem } from '../contentReport';

describe('bankEntryOfWord', () => {
  it('finds the built-in entry of a word added from the daily words', () => {
    const house = WORD_BANK.find((entry) => entry.id === 'house')!;
    expect(bankEntryOfWord({ sourceLang: 'en', targetLang: 'it', term: 'House', meanings: [{ text: 'casa' }] }, WORD_BANK)).toBe(house);
  });

  it('does not take a word written by the user with other translations', () => {
    expect(bankEntryOfWord({ sourceLang: 'en', targetLang: 'it', term: 'house', meanings: [{ text: 'dimora' }] }, WORD_BANK)).toBeUndefined();
    expect(bankEntryOfWord({ sourceLang: 'en', targetLang: 'it', term: 'qwertyzz', meanings: [{ text: 'casa' }] }, WORD_BANK)).toBeUndefined();
  });
});

describe('reasonsFor', () => {
  const item: ContentItem = { sourceLang: 'en', targetLang: 'it', term: 'house', translation: 'casa', origin: 'bank' };

  it('offers "my answer was right" only with an answer and "example" only with an example', () => {
    expect(reasonsFor(item)).toEqual(['translation', 'spelling']);
    expect(reasonsFor({ ...item, given: 'abitazione', example: 'A big house.' })).toEqual(['translation', 'my_answer', 'example', 'spelling']);
    expect(reasonsFor({ ...item, given: '  ' })).toEqual(['translation', 'spelling']);
  });
});
