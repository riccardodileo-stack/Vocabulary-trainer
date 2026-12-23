import { describe, expect, it } from '@jest/globals';

import { isNameClean } from '../nameFilter';

describe('isNameClean', () => {
  it('refuses offensive words, also hidden with numbers, accents, dots or in a longer word', () => {
    for (const name of ['Cazzo', 'c4zz0', 'càzzo', 'c.a.z.z.o', 'xStronzox', 'Mr Shit', 'coño', 'Mario Merda']) {
      expect([name, isNameClean(name)]).toEqual([name, false]);
    }
  });

  it('accepts names, surnames and words that only look like them', () => {
    for (const name of ['', 'Stefano', 'Riccardo Di Leo', 'Giovanni Verga', 'Ada Negri', 'Dick', 'Luca Cazzola', 'Peacock', 'Analisa', 'Müller', 'Zoë', '李雷', 'Anna 97']) {
      expect([name, isNameClean(name)]).toEqual([name, true]);
    }
  });
});
