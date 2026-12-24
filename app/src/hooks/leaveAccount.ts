// Leaving the account on this phone. Signing out empties the phone of words and progress, or they would
// join the next account that enters here; before, everything must be on the server. Who deletes the
// account has no copy there, so chooses whether to keep the words (settings/account.tsx).

import { progressNotSent, syncProgressNow } from '@/hooks/useProgressSync';
import { wordUpdatedAt } from '@/domain/wordSync';
import { syncWordsNow } from '@/hooks/useWordSync';
import { deleteAccount, signOut } from '@/services/account';
import { syncWords } from '@/services/words';
import { useAchievementStore } from '@/store/achievementStore';
import { useActivityStore } from '@/store/activityStore';
import { useDailyStore } from '@/store/dailyStore';
import { useProfileStore } from '@/store/profileStore';
import { useProgressSyncStore } from '@/store/progressSyncStore';
import { useWordStore } from '@/store/wordStore';

/** Thrown before signing out: something would be lost by removing the words now. */
export const NOT_SAVED = 'not_saved_on_server';

function wordsNotSent(userId: string | null): boolean {
  const { dirty, tombstones, syncedAs } = useWordStore.getState();
  return !userId || syncedAs?.userId !== userId || dirty.length > 0 || tombstones.length > 0;
}

/** Reads the whole vocabulary back from the server and looks for every word of the phone, in its last version. */
async function wordsAreOnServer(): Promise<boolean> {
  const onServer = new Map<string, number>();
  let since: string | null = null;
  let more = true;
  while (more) {
    const page: Awaited<ReturnType<typeof syncWords>> = await syncWords([], since);
    for (const row of page.words) {
      if (row.deleted) onServer.delete(row.id);
      else onServer.set(row.id, Date.parse(row.updated_at));
    }
    // A page that does not go on would never end
    more = page.more && page.cursor !== since;
    since = page.cursor;
  }
  const now = Date.now();
  // The server does not keep times in the future (a phone with the clock ahead)
  return useWordStore.getState().words.every((word) => (onServer.get(word.id) ?? -1) >= Math.min(Date.parse(wordUpdatedAt(word)), now));
}

/** Sends what is missing; true when words and progress are all on the server. */
async function everythingSaved(): Promise<boolean> {
  const { userId } = useProfileStore.getState();
  // More than once: the first may join a sync started before the last changes, and a word can still
  // change in the meantime (its kind is checked in the background)
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await syncWordsNow();
    await syncProgressNow();
    if (!wordsNotSent(userId) && !progressNotSent(userId) && (await wordsAreOnServer().catch(() => false))) return true;
  }
  return false;
}

/**
 * Empties the phone of words, streak, medals, name and picture. Written straight in the stores, not
 * with `removeWord`: these are not deletions to send to the server. Languages and settings stay.
 */
function clearPhone() {
  useWordStore.setState({ words: [], tombstones: [], dirty: [], syncedAs: null });
  useProgressSyncStore.setState({ synced: null, sending: null });
  useAchievementStore.setState({ reachedAt: {} });
  useActivityStore.setState({ days: [], bonusSaveDays: [], bestStreak: 0, perfectQuizzes: 0, blockCompletions: {} });
  useDailyStore.setState({ batches: {}, knownIds: {} });
  useProfileStore.getState().forgetPerson();
}

async function clearAfterLeaving() {
  // A sync still on its way must not bring the words back; without a session these do nothing else
  await syncWordsNow();
  await syncProgressNow();
  clearPhone();
}

/** Signs out and empties the phone, only once everything is on the server (otherwise throws NOT_SAVED). */
export async function leaveAccount(): Promise<void> {
  // A guest can't enter again, so a copy on the server would be of no use: the page says so before
  if (!useProfileStore.getState().isGuest && !(await everythingSaved())) {
    throw new Error(NOT_SAVED);
  }
  await signOut();
  await clearAfterLeaving();
}

export async function deleteAccountHere({ removeWords }: { removeWords: boolean }): Promise<void> {
  await deleteAccount();
  if (removeWords) await clearAfterLeaving();
}
