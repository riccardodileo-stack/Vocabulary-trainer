import { describe, expect, it } from '@jest/globals';

import { actionOfRoute, activate, count, deactivate, EMPTY_USAGE, restart } from '../usage';

const T = 1_000_000;

describe('usage sessions', () => {
  it('adds only the time in the foreground and joins a quick return', () => {
    let state = activate(EMPTY_USAGE, T, 'a');
    state = deactivate(state, T + 60_000);
    state = activate(state, T + 70_000, 'b');
    state = deactivate(state, T + 100_000);
    expect(state.current).toMatchObject({ id: 'a', seconds: 90 });
    expect(state.pending).toHaveLength(0);
  });

  it('starts a new session after a longer absence or a restart', () => {
    let state = deactivate(activate(EMPTY_USAGE, T, 'a'), T + 10_000);
    state = activate(state, T + 100_000, 'b');
    expect(state.current?.id).toBe('b');
    expect(state.pending.map((session) => session.id)).toEqual(['a']);
    expect(activate(restart(state), T + 101_000, 'c').current?.id).toBe('c');
  });

  it('counts actions of the open session only', () => {
    expect(count(EMPTY_USAGE, 'quiz')).toBe(EMPTY_USAGE);
    const state = count(count(activate(EMPTY_USAGE, T, 'a'), 'quiz'), 'quiz');
    expect(state.current?.actions).toEqual({ quiz: 2 });
    expect(actionOfRoute('challenge/play')).toBe('challenge_play');
    expect(actionOfRoute('settings')).toBeNull();
  });
});
