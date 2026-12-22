import { describe, expect, it } from '@jest/globals';

import { answerMarks } from '../answerMarks';

const marked = (given: string, answers: string[]) =>
  answerMarks(given, answers)
    ?.map((part) => (part.missed ? `[${part.text}]` : part.text))
    .join('') ?? null;

describe('the letters missed in an answer', () => {
  it('marks them in the closest right answer', () => {
    expect(marked('bateria', ['Batteria', 'Pila'])).toBe('Bat[t]eria');
    expect(marked('pellegrinagio', ['Pellegrinaggio'])).toBe('Pellegrinag[g]io');
    expect(marked('citta', ['Città'])).toBe('Citt[à]');
  });

  it('says nothing for another word, no answer, or only a letter too many', () => {
    expect(marked('cane', ['Batteria'])).toBeNull();
    expect(marked('  ', ['Batteria'])).toBeNull();
    expect(marked('batterria', ['Batteria'])).toBeNull();
  });
});
