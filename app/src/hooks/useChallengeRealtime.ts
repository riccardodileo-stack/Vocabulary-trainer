// Challenges in real time: while the app is in the foreground it listens to the private
// Realtime channel of the user ("user:<id>", Supabase; listenToChallenges in services/challenges.ts).
// The server sends a message there,
// with only the id of the challenge, whenever a challenge of his changes (trigger
// challenges_notify, migration 20261221100000_challenge_realtime.sql in the `server` branch):
// the friend played or created a round, accepted, declined, left, the time ran out…
// The app then reads it again with the usual functions: the badge (refreshChallenges) and
// the screens that are open (they watch useChallengeChanges). In the background the channel
// is closed; coming back, useChallengeSync reads everything again anyway.

import { useEffect } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { listenToChallenges } from '@/services/challenges';

import { refreshChallenges } from './useChallengeSync';

/** Grows at every group of changes received; `ids` = the challenges that changed. Not saved. */
export const useChallengeChanges = create<{ version: number; ids: string[] }>(() => ({ version: 0, ids: [] }));

/** Several messages close together (both players' rows, quick moves) make one reading. */
const GROUP_MS = 400;

export function useChallengeRealtime(userId: string | null) {
  useEffect(() => {
    if (!userId) return;
    let stop: (() => void) | null = null;
    let wanted = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const changed = new Set<string>();

    const onMessage = (id: unknown) => {
      if (typeof id === 'string') changed.add(id);
      clearTimeout(timer);
      timer = setTimeout(() => {
        refreshChallenges();
        const ids = [...changed];
        changed.clear();
        useChallengeChanges.setState((state) => ({ version: state.version + 1, ids }));
      }, GROUP_MS);
    };

    let connecting = false;
    const connect = async () => {
      wanted = true;
      if (stop || connecting) return;
      connecting = true;
      try {
        const stopListening = await listenToChallenges(userId, onMessage);
        // Gone to the background meanwhile: stop at once
        if (wanted) stop = stopListening;
        else stopListening();
      } catch {
        // Not signed in any more: nothing to listen to
      } finally {
        connecting = false;
      }
    };

    const disconnect = () => {
      wanted = false;
      stop?.();
      stop = null;
    };

    if (AppState.currentState === 'active') connect();
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') connect();
      else if (next === 'background') disconnect();
    });
    return () => {
      appState.remove();
      disconnect();
      clearTimeout(timer);
    };
  }, [userId]);
}
