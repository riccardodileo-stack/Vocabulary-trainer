// The user's progress on the server (table user_progress, function save_progress, migration
// 20261222190000_user_progress.sql on the `server` branch). What it holds and how two copies are
// put together: domain/progressSync.ts.

import type { Progress } from '@/domain/progressSync';

import { supabase } from './supabase';

/** `data` = the server's copy when nothing was saved (null: there is none yet, rev 0). */
export type ProgressReply = { saved: boolean; rev: number; data?: unknown };

/**
 * Saves the progress if the server's copy is still number `rev`; otherwise returns the server's
 * one, to be merged. With null it only reads. `saveId` recognises this copy later.
 */
export async function saveProgress(progress: (Progress & { saveId: string }) | null, rev: number): Promise<ProgressReply> {
  const { data, error } = await supabase.rpc('save_progress', { p_data: progress, p_rev: rev });
  if (error) throw error;
  return data as ProgressReply;
}
