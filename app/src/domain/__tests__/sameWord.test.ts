import { describe, expect, it } from '@jest/globals';

import { mergeWords } from '../backup';
import { distinctWords, synonymsInSection, synonymsInThesaurus } from '../synonyms';
import { createWord, findSameWord, hasSameTerm } from '../word';
import { mergeServerWords } from '../wordSync';

const pair = { source: 'en', target: 'it' } as const;
const word = (term: string, meaning = 'x', of: { source: 'en' | 'it' | 'es'; target: 'it' | 'en' } = pair) =>
  createWord(of, { term, meanings: [{ text: meaning, examples: [] }] });

describe('a word already in the vocabulary', () => {
  const words = [word('Run'), word('colour / color'), word('ice cream'), word('casa', 'house', { source: 'it', target: 'en' })];

  it('finds the same word, whatever the case, the spaces or the apostrophe', () => {
    expect(findSameWord(words, pair, ' run ')).toEqual({ word: words[0], exact: true });
    expect(findSameWord(words, pair, 'Ice  Cream')?.exact).toBe(true);
    expect(hasSameTerm(word("don't"), 'don’t')).toBe(true);
    expect(hasSameTerm(word('caffe\u0300'), 'caffè')).toBe(true);
  });
  it('finds what looks like it, without saying it is the same', () => {
    expect(findSameWord(words, pair, 'to run')).toEqual({ word: words[0], exact: false });
    expect(findSameWord(words, pair, 'color')).toEqual({ word: words[1], exact: false });
  });
  it('not another word, another pair, an empty text or the word being edited', () => {
    expect(findSameWord(words, pair, 'runner')).toBeNull();
    expect(findSameWord(words, pair, 'casa')).toBeNull();
    expect(findSameWord(words, pair, '  ')).toBeNull();
    expect(findSameWord(words, pair, 'run', words[0].id)).toBeNull();
  });
  it('merges instead of making a copy', () => {
    const { words: merged } = mergeWords([word("l'ora", 'a')], [word('L’ora', 'b')]);
    expect(merged).toHaveLength(1);
    expect(merged[0].meanings.map((meaning) => meaning.text)).toEqual(['a', 'b']);
  });
  it('two phones with the same word changed at the same moment keep the same copy', () => {
    const at = '2026-12-01T10:00:00.000Z';
    const a = { ...word('run'), id: 'a', updatedAt: at };
    const b = { ...word('run'), id: 'b', updatedAt: at };
    const row = (item: typeof a) => ({ id: item.id, data: item, updated_at: at, deleted: false });
    const onA = mergeServerWords([a], [], [row(b)]);
    const onB = mergeServerWords([b], [], [row(a)]);
    expect(onA.words.map((item) => item.id)).toEqual(onB.words.map((item) => item.id));
  });
});

describe('synonyms from Wiktionary', () => {
  const section = `===Adjective===
{{en-adj}}

# Having a feeling of well-being. {{syn|en|glad|content<q:informal>|gay<q:dated>|;|[[over the moon|over the moon]]|q4=x|Thesaurus:happy}}
#: {{syn|it|felice}}

====Synonyms====
* {{sense|cheerful}} {{l|en|cheerful}}, [[merry]]
* {{l|it|allegro}}
* See also [[Thesaurus:happy]]

====Antonyms====
* {{l|en|sad}}
`;
  it('reads the senses and the list, in the language of the word only', () => {
    expect(synonymsInSection(section, 'en')).toEqual({
      words: ['glad', 'content', 'over the moon', 'cheerful', 'merry'],
      thesaurus: ['happy'],
    });
  });
  it('reads the thesaurus, not its antonyms', () => {
    const page = `===Adjective===
===={{ws sense|en|having a feeling of well-being}}====
=====Synonyms=====
{{ws beginlist}}
{{ws|en|blissful}}
{{ws|en|cock-a-hoop|q=dated}}
{{ws endlist}}
=====Antonyms=====
{{ws|en|sad}}
`;
    expect(synonymsInThesaurus(page, 'en')).toEqual(['blissful']);
  });
  it('gives each word once, without the known ones', () => {
    expect(distinctWords(['Glad', 'glad', 'to rejoice', 'rejoice', 'happy', 'merry'], ['Happy'], 'en', 3)).toEqual(['Glad', 'to rejoice', 'merry']);
  });
});
