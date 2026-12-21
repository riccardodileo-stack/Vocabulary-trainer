// One listener for "the app came back to the foreground", shared by the syncs mounted in
// app/_layout.tsx (challenges and friend requests, words, streak, profile summary). Each used to
// listen on its own, so every return to the app sent 6-8 requests together, even after a few
// seconds away (a glance at a message, the control center). Now a return within QUICK_RETURN_MS
// of leaving refreshes nothing: nothing can have changed much, and the syncs still run after
// every change of their own. The Realtime channel of the challenges (useChallengeRealtime) keeps
// its own listener: it must reconnect every time.

import { AppState, type AppStateStatus, type NativeEventSubscription } from 'react-native';

/** Away for less than this: no refresh when coming back. */
export const QUICK_RETURN_MS = 30 * 1000;

const listeners = new Set<() => void>();
let subscription: NativeEventSubscription | null = null;
/** When the app stopped being active (background, or inactive on iOS); null while active. */
let leftAt: number | null = null;

function onChange(next: AppStateStatus) {
  if (next !== 'active') {
    leftAt ??= Date.now();
    return;
  }
  const away = leftAt === null ? Infinity : Date.now() - leftAt;
  leftAt = null;
  if (away < QUICK_RETURN_MS) return;
  for (const listener of [...listeners]) listener();
}

/** Calls `listener` when the app comes back after at least QUICK_RETURN_MS. Returns the unsubscribe. */
export function onForeground(listener: () => void): () => void {
  listeners.add(listener);
  subscription ??= AppState.addEventListener('change', onChange);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && subscription) {
      subscription.remove();
      subscription = null;
      leftAt = null;
    }
  };
}
