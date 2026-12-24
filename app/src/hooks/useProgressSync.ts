// Keeps the progress on the server (domain/progressSync.ts), so changing phone doesn't lose the
// streak, the medals' dates and the words already known. Like the words (useWordSync): at start,
// when the app comes back to the foreground and a few seconds after a change. Offline nothing
// happens: the next occasion sends everything. Mounted once in app/_layout.tsx, with an account.

import { useEffect } from 'react';

import { mergeProgress, NO_PROGRESS, parseProgress, sameProgress, type Progress } from '@/domain/progressSync';
import { createId } from '@/domain/word';
import { onForeground } from '@/hooks/foreground';
import { currentUserId } from '@/services/account';
import { saveProgress } from '@/services/progress';
import { useAchievementStore } from '@/store/achievementStore';
import { useActivityStore } from '@/store/activityStore';
import { useDailyStore } from '@/store/dailyStore';
import { useProgressSyncStore } from '@/store/progressSyncStore';

/** Wait after a change, so a quiz sends once. */
const SYNC_DELAY_MS = 5000;
/** Another phone saving at the same moment: try again, then leave it to the next occasion. */
const ATTEMPTS = 3;

function readLocal(): Progress {
  const { days, bonusSaveDays, bestStreak, perfectQuizzes, blockCompletions } = useActivityStore.getState();
  return {
    days,
    bonusSaveDays,
    bestStreak,
    perfectQuizzes,
    blockCompletions: blockCompletions as Record<string, number>,
    reachedAt: useAchievementStore.getState().reachedAt,
    knownIds: useDailyStore.getState().knownIds,
  };
}

function writeLocal(progress: Progress) {
  // The medals' dates first: a level reached on another phone must not look new here
  useAchievementStore.setState({ reachedAt: progress.reachedAt });
  useDailyStore.setState({ knownIds: progress.knownIds });
  useActivityStore.setState({
    days: progress.days,
    bonusSaveDays: progress.bonusSaveDays,
    bestStreak: progress.bestStreak,
    perfectQuizzes: progress.perfectQuizzes,
    blockCompletions: progress.blockCompletions,
  });
}

async function runSync(): Promise<void> {
  const userId = await currentUserId();
  if (!userId) return;
  const { synced, sending } = useProgressSyncStore.getState();

  let { rev, data } = await saveProgress(null, 0);
  // The last copy sent did arrive, only its answer got lost: start from there
  const arrived = sending?.userId === userId && (data as { saveId?: unknown } | null)?.saveId === sending.id;
  const base = arrived ? sending.local : synced?.userId === userId ? synced.base : NO_PROGRESS;
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const server = parseProgress(data);
    const local = readLocal();
    const merged = mergeProgress(base, local, server);
    if (rev === 0 || !sameProgress(merged, server)) {
      const saveId = createId();
      useProgressSyncStore.setState({ sending: { userId, id: saveId, local } });
      const reply = await saveProgress({ ...merged, saveId }, rev);
      if (!reply.saved) {
        ({ rev, data } = reply);
        continue;
      }
      rev = reply.rev;
    }
    // What changed here while the server was answering is kept (and sent the next time)
    const now = mergeProgress(local, readLocal(), merged);
    useProgressSyncStore.setState({ synced: { userId, rev, base: merged }, sending: null });
    if (!sameProgress(now, readLocal())) writeLocal(now);
    return;
  }
}

let running: Promise<void> | null = null;
let again = false;

/** Syncs now (or right after the sync already running). Errors: tried again next time. */
export function syncProgressNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = runSync()
    .catch(() => {
      // Offline or server not updated yet: next occasion
    })
    .finally(() => {
      running = null;
      if (again) {
        again = false;
        syncProgressNow();
      }
    });
  return running;
}

/** Something on the phone that the server doesn't have yet. */
function hasChanges(): boolean {
  const { synced } = useProgressSyncStore.getState();
  return !synced || !sameProgress(synced.base, readLocal());
}

/** For who leaves the account: false only when the server has all the progress of `userId`. */
export function progressNotSent(userId: string | null): boolean {
  return useProgressSyncStore.getState().synced?.userId !== userId || hasChanges();
}

export function useProgressSync(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    syncProgressNow();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const changed = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (hasChanges()) syncProgressNow();
      }, SYNC_DELAY_MS);
    };
    const stops = [
      useActivityStore.subscribe(changed),
      useAchievementStore.subscribe(changed),
      useDailyStore.subscribe((state, previous) => {
        if (state.knownIds !== previous.knownIds) changed();
      }),
      onForeground(syncProgressNow),
    ];
    return () => {
      clearTimeout(timer);
      stops.forEach((stop) => stop());
    };
  }, [enabled]);
}
