import { describe, expect, it } from '@jest/globals';

import { celebrates, challengeOutcome, outcomeHaptic, outcomeSound, trainingOutcome } from '../outcome';

describe('end of a training or challenge', () => {
  it('has four levels for trainings', () => {
    expect(trainingOutcome(10, 10)).toBe('perfect');
    expect(trainingOutcome(8, 10)).toBe('great');
    expect(trainingOutcome(5, 10)).toBe('ok');
    expect(trainingOutcome(4, 10)).toBe('review');
  });

  it('reads the winner of a challenge', () => {
    expect(challengeOutcome('me')).toBe('won');
    expect(challengeOutcome('them')).toBe('lost');
    expect(challengeOutcome(null)).toBe('tie');
    expect(challengeOutcome(undefined)).toBe('waiting');
  });

  it('celebrates and sounds by outcome', () => {
    expect(celebrates('won')).toBe(true);
    expect(celebrates('ok')).toBe(false);
    expect(outcomeSound('perfect')).toBe('perfect');
    expect(outcomeSound('great')).toBe('win');
    expect(outcomeSound('lost')).toBe('lose');
    expect(outcomeSound('tie')).toBe('finish');
  });
});

describe('outcomeHaptic', () => {
  it('matches the end screen', () => {
    expect(outcomeHaptic('perfect')).toBe('perfect');
    expect(outcomeHaptic('great')).toBe('success');
    expect(outcomeHaptic('won')).toBe('success');
    expect(outcomeHaptic('ok')).toBe('neutral');
    expect(outcomeHaptic('review')).toBe('down');
    expect(outcomeHaptic('lost')).toBe('down');
  });
});
