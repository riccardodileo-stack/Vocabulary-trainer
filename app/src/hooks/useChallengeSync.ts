// Keeps the challenges up to date: how many wait for the user (badge on the Challenges tab),
// wins and losses (Challenger medal) and the save won with 5 wins, claimed as soon as there
// is room for it. Runs when the app opens, when it comes back to the foreground and when the
// server says a challenge changed (useChallengeRealtime); screens call refreshChallenges()
// after a change. It also refreshes the friend requests to answer
// (badge on the profile tab). Mounted once in app/_layout.tsx, only with an account.

import { useEffect } from 'react';
import { AppState } from 'react-native';

import { MAX_SAVES, streakStatus } from '@/domain/activity';
import { canClaimSave, type ChallengeSummary } from '@/domain/challenge';
import { dayKey } from '@/domain/dates';
import { refreshFriendCounts } from '@/hooks/useAccountSession';
import { claimChallengeSave, fetchChallengeRewards, fetchChallenges } from '@/services/challenges';
import { useActivityStore } from '@/store/activityStore';
import { useChallengeStore } from '@/store/challengeStore';
import { useProfileStore } from '@/store/profileStore';

import { useChallengeRealtime } from './useChallengeRealtime';

/** Challenges where the user has something to do. */
export function myTurnCount(challenges: ChallengeSummary[]): number {
  return challenges.filter((challenge) => challenge.next === 'play' || challenge.next === 'create').length;
}

/** Reads rewards (and claims a won save when possible). Offline: keeps the last values. */
export async function refreshChallengeRewards(): Promise<void> {
  try {
    let rewards = await fetchChallengeRewards();
    const { days, bonusSaveDays, addBonusSave } = useActivityStore.getState();
    const saves = streakStatus(days, dayKey(), bonusSaveDays).saves;
    if (canClaimSave(rewards, saves, MAX_SAVES) && (await claimChallengeSave())) {
      addBonusSave(dayKey());
      rewards = await fetchChallengeRewards();
    }
    useChallengeStore.getState().setRewards(rewards);
  } catch {
    // Offline or no profile yet: tried again next time
  }
}

/** Reads the challenges (for the badge) and the rewards; returns the list, or null offline. */
export async function refreshChallenges(): Promise<ChallengeSummary[] | null> {
  refreshChallengeRewards();
  try {
    const challenges = await fetchChallenges();
    useChallengeStore.getState().setMyTurn(myTurnCount(challenges));
    return challenges;
  } catch {
    return null;
  }
}

export function useChallengeSync(enabled: boolean) {
  // And in real time while the app is open (hooks/useChallengeRealtime.ts)
  const userId = useProfileStore((state) => state.userId);
  useChallengeRealtime(enabled ? userId : null);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    refreshChallenges();
    // Also the friend requests to answer (badge on the profile tab)
    refreshFriendCounts();
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        refreshChallenges();
        refreshFriendCounts();
      }
    });
    return () => appState.remove();
  }, [enabled]);
}
