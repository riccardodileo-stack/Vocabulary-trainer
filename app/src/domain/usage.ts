// Anonymous usage statistics: how a session is measured. A session is the time with the app in the
// foreground; coming back within QUICK_RETURN_MS continues the same one. Only counts of a few
// actions are kept, never words or texts. Pure: times are passed in.

export const QUICK_RETURN_MS = 30 * 1000;
/** A longer stretch in the foreground is a phone left on, not use. */
const MAX_STRETCH_S = 4 * 60 * 60;
/** Sessions kept while offline; the oldest are dropped. */
const MAX_PENDING = 50;

export type UsageAction =
  | 'quiz'
  | 'choice'
  | 'quiz_done'
  | 'challenge_play'
  | 'add_word'
  | 'words'
  | 'friends'
  | 'streak'
  | 'medals';

export type UsageSession = {
  id: string;
  startedAt: number;
  seconds: number;
  actions: Partial<Record<UsageAction, number>>;
};

export type UsageState = {
  current: UsageSession | null;
  activeSince: number | null;
  leftAt: number | null;
  /** Closed sessions not sent yet. */
  pending: UsageSession[];
};

export const EMPTY_USAGE: UsageState = { current: null, activeSince: null, leftAt: null, pending: [] };

export function activate(state: UsageState, now: number, newId: string): UsageState {
  if (state.current && state.activeSince !== null && state.leftAt === null) return state;
  if (state.current && state.leftAt !== null && now - state.leftAt < QUICK_RETURN_MS) {
    return { ...state, activeSince: now, leftAt: null };
  }
  const pending = state.current ? [...state.pending, state.current].slice(-MAX_PENDING) : state.pending;
  return { current: { id: newId, startedAt: now, seconds: 0, actions: {} }, activeSince: now, leftAt: null, pending };
}

export function deactivate(state: UsageState, now: number): UsageState {
  if (!state.current || state.activeSince === null) return state;
  const stretch = Math.min(MAX_STRETCH_S, Math.max(0, Math.round((now - state.activeSince) / 1000)));
  return { ...state, current: { ...state.current, seconds: state.current.seconds + stretch }, activeSince: null, leftAt: now };
}

/** The app was closed while active: that session is over, the next opening starts a new one. */
export function restart(state: UsageState): UsageState {
  return { ...state, activeSince: null, leftAt: null };
}

export function count(state: UsageState, action: UsageAction): UsageState {
  if (!state.current) return state;
  const actions = { ...state.current.actions, [action]: (state.current.actions[action] ?? 0) + 1 };
  return { ...state, current: { ...state.current, actions } };
}

/** The action counted when a screen opens (path = the router segments joined by "/"). */
export function actionOfRoute(path: string): UsageAction | null {
  if (path === 'quiz') return 'quiz';
  if (path === 'choice') return 'choice';
  if (path === 'challenge/play') return 'challenge_play';
  if (path === 'add-word' || path === '(tabs)/words/new') return 'add_word';
  if (path === '(tabs)/words') return 'words';
  if (path === 'friends') return 'friends';
  if (path === 'streak') return 'streak';
  if (path === 'medals') return 'medals';
  return null;
}
