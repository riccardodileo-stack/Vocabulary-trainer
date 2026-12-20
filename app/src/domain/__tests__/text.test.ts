import { describe, expect, it } from '@jest/globals';

import { areNeighbourKeys, displayCase, editDistance, evaluateAnswer, isAnswerAccepted } from '../text';

describe('evaluateAnswer', () => {
  const accepted = ['batteria', 'pila'];

  it('accepts any accepted option, alone or combined with "/"', () => {
    expect(evaluateAnswer('pila', accepted)).toBe('correct');
    expect(evaluateAnswer('  Batteria ', accepted)).toBe('correct');
    expect(evaluateAnswer('pila / batteria', accepted)).toBe('correct');
  });

  it('rejects wrong or empty answers', () => {
    expect(evaluateAnswer('torcia', accepted)).toBe('wrong');
    expect(evaluateAnswer('', accepted)).toBe('wrong');
    expect(evaluateAnswer('pila / torcia', accepted)).toBe('wrong');
  });

  it('ignores articles of the answer language', () => {
    expect(evaluateAnswer('la batteria', accepted, 'it')).toBe('correct');
    expect(evaluateAnswer('to run', ['run'], 'en')).toBe('correct');
    expect(evaluateAnswer('run', ['to run'], 'en')).toBe('correct');
    expect(evaluateAnswer("l'acqua", ['acqua'], 'it')).toBe('correct');
    expect(evaluateAnswer('die Batterie', ['Batterie'], 'de')).toBe('correct');
  });

  it('does not strip articles without a language, nor a lone article', () => {
    expect(evaluateAnswer('la batteria', accepted)).toBe('wrong');
    expect(evaluateAnswer('la', ['la'], 'it')).toBe('correct');
  });

  it('marks a missing accent as "almost"', () => {
    expect(evaluateAnswer('citta', ['città'])).toBe('almost');
    expect(evaluateAnswer('perche', ['perché'])).toBe('almost');
  });

  it('marks one wrong letter in a long word as "almost"', () => {
    expect(evaluateAnswer('baterria', accepted)).toBe('wrong'); // two edits
    expect(evaluateAnswer('batetira', accepted)).toBe('wrong'); // two edits
    expect(evaluateAnswer('bateria', accepted)).toBe('almost'); // one missing letter
    expect(evaluateAnswer('batterai', accepted)).toBe('almost'); // two letters swapped
    expect(evaluateAnswer('environmant', ['environment'])).toBe('almost');
    expect(evaluateAnswer('enviromnent', ['environment'])).toBe('almost');
  });

  it('forgives two typos in long phrases', () => {
    expect(evaluateAnswer('frae la spsea', ['fare la spesa'])).toBe('almost');
    expect(evaluateAnswer('fare la spesa', ['fare la spesa'])).toBe('correct');
    expect(evaluateAnswer('fare le spese', ['fare la spesa'])).toBe('almost');
    expect(evaluateAnswer('dare la spina', ['fare la spesa'])).toBe('wrong');
  });

  it('forgives a missing or extra space or hyphen', () => {
    expect(evaluateAnswer('icecream', ['ice cream'])).toBe('almost');
    expect(evaluateAnswer('ice-cream', ['ice cream'])).toBe('almost');
  });

  it('forgives only slips of the finger in short words', () => {
    expect(evaluateAnswer('csne', ['cane'])).toBe('almost'); // s is next to a
    expect(evaluateAnswer('canr', ['cane'])).toBe('almost'); // r is next to e
    expect(evaluateAnswer('cnae', ['cane'])).toBe('almost'); // two letters swapped
    expect(evaluateAnswer('caane', ['cane'])).toBe('almost'); // a letter typed twice
    expect(evaluateAnswer('gato', ['gatto'])).toBe('almost'); // a double letter missed
    expect(evaluateAnswer('canre', ['cane'])).toBe('almost'); // an extra key next to the right one
    expect(evaluateAnswer('cosa', ['casa'])).toBe('wrong'); // o is far from a
    expect(evaluateAnswer('ane', ['cane'])).toBe('wrong');
    expect(evaluateAnswer('cna', ['can'])).toBe('wrong'); // three letters: no tolerance
  });

  it('is strict when the typo spells another real word', () => {
    const italian = (word: string) => ['nano', 'mano', 'tavolo', 'tavola'].includes(word);
    expect(evaluateAnswer('nano', ['mano'], 'it', italian)).toBe('wrong'); // n is next to m
    expect(evaluateAnswer('nano', ['mano'], 'it')).toBe('almost'); // without the check
    expect(evaluateAnswer('tavolo', ['tavola'], 'it', italian)).toBe('wrong');
    expect(evaluateAnswer('tavolk', ['tavola'], 'it', italian)).toBe('almost');
  });

  it('knows the neighbouring keys of QWERTY, QWERTZ and AZERTY', () => {
    expect(areNeighbourKeys('a', 's')).toBe(true);
    expect(areNeighbourKeys('a', 'q')).toBe(true);
    expect(areNeighbourKeys('g', 'b')).toBe(true);
    expect(areNeighbourKeys('t', 'z')).toBe(true); // QWERTZ
    expect(areNeighbourKeys('a', 'z')).toBe(true);
    expect(areNeighbourKeys('a', 'o')).toBe(false);
    expect(areNeighbourKeys('m', 'q')).toBe(false);
  });

  it('accepts typographic apostrophes', () => {
    expect(evaluateAnswer('essere d’accordo', ["essere d'accordo"])).toBe('correct');
  });

  it('counts "almost" as accepted', () => {
    expect(isAnswerAccepted('citta', ['città'])).toBe(true);
    expect(isAnswerAccepted('cane', ['gatto'])).toBe(false);
  });
});

describe('editDistance', () => {
  it('counts single-letter edits', () => {
    expect(editDistance('casa', 'casa')).toBe(0);
    expect(editDistance('casa', 'cosa')).toBe(1);
    expect(editDistance('casa', 'case')).toBe(1);
    expect(editDistance('', 'abc')).toBe(3);
    expect(editDistance('kitten', 'sitting')).toBe(3);
  });
});

describe('displayCase', () => {
  it('shows every option with the chosen initial', () => {
    expect(displayCase('mela / pomo', 'upper', 'it')).toBe('Mela / Pomo');
    expect(displayCase('Mela / Pomo', 'lower', 'it')).toBe('mela / pomo');
    expect(displayCase('élan', 'upper', 'fr')).toBe('Élan');
  });

  it('keeps German, acronyms and the English I', () => {
    expect(displayCase('Haus', 'lower', 'de')).toBe('Haus');
    expect(displayCase('TV / Televisore', 'lower', 'it')).toBe('TV / televisore');
    expect(displayCase("I'm in a bind", 'lower', 'en')).toBe("I'm in a bind");
    expect(displayCase('Ice', 'lower', 'en')).toBe('ice');
  });
});
