import { describe, expect, it } from '@jest/globals';

import { dictionaryKey, groupsOf, kindsOf, type DictionaryRow } from '../dictionary';
import { mentionsExactly, mentionsTerm, orderByMeaning, searchRoots, sentenceForMeanings } from '../exampleMatch';

const row = (pos: string, popularity: number, translations: string[] | null, gloss = '', topics: string[] = []): DictionaryRow => ({
  pos, popularity, translations, gloss, topics, words: ['x'],
});

describe('dictionaryKey', () => {
  it('is the same for the spellings of a word', () => {
    expect(dictionaryKey(' To  Run ')).toBe('run');
    expect(dictionaryKey('Città')).toBe('citta');
    expect(dictionaryKey('l’eau')).toBe("l'eau");
    expect(dictionaryKey('tomato')).toBe('tomato');
  });
});

describe('groupsOf', () => {
  it('puts the common senses first and drops those that add nothing', () => {
    const groups = groupsOf([
      row('noun', 20, ['house'], 'chalet'),
      row('noun', 400, ['house'], 'human abode', ['home', 'nonsense']),
      row('noun', 150, ['home', 'house']),
      row('verb', 10, ['house']),
      row('noun', 90, null),
    ]);
    expect(groups.map((group) => [group.partOfSpeech, group.translations])).toEqual([
      ['noun', ['house']],
      ['noun', ['home', 'house']],
      ['verb', ['house']],
    ]);
    expect(groups[0].topics).toEqual(['home']);
  });

  it('shows four translations of a sense at most', () => {
    expect(groupsOf([row('noun', 1, ['a', 'b', 'c', 'd', 'e'])])[0].translations).toHaveLength(4);
  });
});

describe('kindsOf', () => {
  it('counts also the senses without a translation', () => {
    expect(kindsOf([row('verb', 5, ['x']), row('noun', 9, null), row('odd', 1, null)])).toEqual(['noun', 'verb', 'other']);
    expect(kindsOf([])).toEqual([]);
  });
});

describe('looking for sentences', () => {
  it('asks for how the forms of a word begin', () => {
    expect(searchRoots('to carry on', 'en')).toEqual(['carr', 'on']);
    expect(searchRoots('correre', 'it')).toEqual(['corr']);
    expect(searchRoots('la città', 'it')).toEqual(['citt']);
    expect(searchRoots('dog', 'en')).toEqual(['dog']);
    expect(searchRoots('42 !', 'en')).toEqual([]);
  });

  it('keeps only the sentences with the word itself', () => {
    expect(mentionsTerm('The dogs are asleep.', 'dog', 'en')).toBe(true);
    expect(mentionsTerm('This dogma is old.', 'dog', 'en')).toBe(false);
    for (const [text, term, language] of [
      ['He was making a cake.', 'to make', 'en'],
      ['She stopped running.', 'to stop', 'en'],
      ['Ladies first.', 'lady', 'en'],
      ['Corrono nel parco.', 'correre', 'it'],
      ['Le case sono rosse.', 'rosso', 'it'],
      ["Bevo l'acqua.", 'acqua', 'it'],
      ['Las niñas cantan.', 'niño', 'es'],
      ['Die Häuser sind alt.', 'Haus', 'de'],
      ['I gave up smoking.', 'smoking', 'en'],
    ] as const) {
      expect([text, mentionsTerm(text, term, language)]).toEqual([text, true]);
    }
    for (const [text, term, language] of [
      ['I care about you.', 'car', 'en'],
      ['Metto la panna sul dolce.', 'pane', 'it'],
      ['He gave it to her up there.', 'to give up', 'en'],
    ] as const) {
      expect([text, mentionsTerm(text, term, language)]).toEqual([text, false]);
    }
    expect(mentionsExactly('The dogs are asleep.', 'dog', 'en')).toBe(false);
    expect(mentionsExactly('Bevo la birra.', 'la birra', 'it')).toBe(true);
    // The author's name is not part of the sentence
    expect(mentionsTerm('Hello there. [Tatoeba #5 dog]', 'dog', 'en')).toBe(false);
  });

  it('does not take the author for a translation', () => {
    const found = [{ text: 'Take it.', translations: ['Prendilo. [Tatoeba #5 ombrello]'] }];
    expect(sentenceForMeanings(found, ['ombrello'], 'it')).toBeNull();
  });

  it('offers first the sentences with the meanings written so far', () => {
    const found = [
      { text: 'The scissors are blunt.', translations: ['Le forbici sono spuntate.'] },
      { text: "He's very blunt.", translations: ['È molto diretto.'] },
    ];
    expect(orderByMeaning(found, ['diretto'], 'it').map((item) => item.text)).toEqual(["He's very blunt.", 'The scissors are blunt.']);
    expect(orderByMeaning(found, [], 'it')).toHaveLength(2);
  });
});
