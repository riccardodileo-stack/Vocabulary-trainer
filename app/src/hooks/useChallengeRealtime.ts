// Challenges in real time: while the app is in the foreground it listens to the private
// Realtime channel of the user ("user:<id>", Supabase). The server sends a message there,
// with only the id of the challenge, whenever a challenge of his changes (trigger
// challenges_notify, migration 20261221100000_challenge_realtime.sql in the `server` branch):
// the friend played or created a round, accepted, declined, left, the time ran out…
// The app then reads it again with the usual functions: the badge (refreshChallenges) and
// the screens that are open (they watch useChallengeChanges). In the background the channel
// is closed; coming back, useChallengeSync reads everything again anyway.

import type { RealtimeChannel } from '@supabase/supabase-js';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { supabase } from '@/services/supabase';

import { refreshChallenges } from './useChallengeSync';

/** Grows at every group of changes received; `ids` = the challenges that changed. Not saved. */
export const useChallengeChanges = create<{ version: number; ids: string[] }>(() => ({ version: 0, ids: [] }));

/** Several messages close together (both players' rows, quick moves) make one reading. */
const GROUP_MS = 400;

export function useChallengeRealtime(userId: string | null) {
  useEffect(() => {
    if (!userId) return;
    let channel: RealtimeChannel | null = null;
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

    const connect = async () => {
      wanted = true;
      if (channel) return;
      try {
        // The channel is private: Realtime must know who is asking
        await supabase.realtime.setAuth();
      } catch {
        // Not signed in any more: nothing to listen to
        return;
      }
      if (!wanted || channel) return;
      channel = supabase
        .channel(`user:${userId}`, { config: { private: true } })
        .on('broadcast', { event: 'challenge' }, ({ payload }) => onMessage(payload?.id))
        .subscribe();
    };

    const disconnect = () => {
      wanted = false;
      if (channel) {
        supabase.removeChannel(channel);
        channel = null;
      }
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
