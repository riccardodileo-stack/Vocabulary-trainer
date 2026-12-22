// The progress as it was after the last sync with the server (hooks/useProgressSync.ts): what the
// phone has more than this is what still has to be sent.

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { Progress } from '@/domain/progressSync';

import { persistStorage } from './persistStorage';

type ProgressSyncState = {
  /** Null until the first sync. Of another account = first sync again. */
  synced: { userId: string; rev: number; base: Progress } | null;
  /**
   * A copy on its way: if the answer gets lost, the next sync recognises it on the server by its
   * id and doesn't count the same quizzes twice. `local` = the phone's progress when it left.
   */
  sending: { userId: string; id: string; local: Progress } | null;
};

export const useProgressSyncStore = create<ProgressSyncState>()(
  persist((): ProgressSyncState => ({ synced: null, sending: null }), { name: 'progress-sync', version: 1, storage: persistStorage })
);
