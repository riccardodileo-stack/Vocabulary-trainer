import { describe, expect, it } from '@jest/globals';

import { mentionsMeaning, sentenceForMeanings } from '../exampleMatch';
import { highlightTerms } from '../highlight';
import { matchingSynonym } from '../synonyms';

describe('matchingSynonym', () => {
  const blunt = ['spuntato', 'ottuso', 'smussato'];
  it('recognises another right translation, in the spelling of the dictionary', () => {
    expect(matchingSynonym('Smussato ', blunt, ['diretto'], 'it')).toBe('smussato');
    expect(matchingSynonym('la citta', ['città'], ['paese'], 'it')).toBe('città');
  });
  it('not the opposite, a typo, an empty answer or a translation already there', () => {
    expect(matchingSynonym('affilato', blunt, ['diretto'], 'it')).toBeNull();
    expect(matchingSynonym('smussatto', blunt, ['diretto'], 'it')).toBeNull();
    expect(matchingSynonym('  ', blunt, ['diretto'], 'it')).toBeNull();
    expect(matchingSynonym('ottuso', blunt, ['Diretto / Ottuso'], 'it')).toBeNull();
  });
});

describe('examples with the right meaning', () => {
  // As Tatoeba really answers for "blunt"
  const sentences = [
    { text: 'The scissors are blunt.', translations: ['Le forbici sono spuntate.'] },
    { text: 'The pencil is blunt.', translations: ['La matita è smussata.'] },
    { text: "He's very blunt.", translations: ['È molto diretto.'] },
  ];
  it('chooses the sentence of the meaning studied', () => {
    expect(sentenceForMeanings(sentences, ['Diretto', 'Franco', 'Brusco'], 'it')?.text).toBe("He's very blunt.");
    expect(sentenceForMeanings(sentences, ['smussato'], 'it')?.text).toBe('The pencil is blunt.');
  });
  it('none rather than a misleading one', () => {
    expect(sentenceForMeanings(sentences, ['contundente'], 'it')).toBeNull();
  });
  it('knows conjugated verbs', () => {
    expect(mentionsMeaning('Ieri abbiamo mangiato fuori.', ['mangiare'], 'it')).toBe(true);
    expect(mentionsMeaning('Il se souvient de moi.', ['oublier'], 'fr')).toBe(false);
    expect(mentionsMeaning('Der Garten ist schön.', ['Gartenhaus'], 'de')).toBe(false);
  });
});

describe('elided articles', () => {
  it('are left out when looking for the word', () => {
    expect(highlightTerms("Il est sur l'échelle.", ['échelle'], 'fr').some((part) => part.bold)).toBe(true);
    expect(highlightTerms("Un bicchiere d'acqua.", ['acqua'], 'it').some((part) => part.bold)).toBe(true);
  });
});
