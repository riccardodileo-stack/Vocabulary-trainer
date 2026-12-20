// Keeping the app safe (required by the stores for apps where users see each other's content):
// blocking a user, reporting them to the team, the list of blocked users.
// See supabase/migrations/*_safety.sql on the `server` branch.

import { supabase } from './supabase';

export type ReportReason = 'nickname' | 'photo' | 'dictionary' | 'behaviour' | 'other';

export const REPORT_REASONS: ReportReason[] = ['nickname', 'photo', 'dictionary', 'behaviour', 'other'];

/**
 * Blocks a user: you stop being friends, your challenges together are cancelled and you no
 * longer find each other nor can send each other requests. They are not told.
 */
export async function blockUser(userId: string): Promise<void> {
  const { error } = await supabase.rpc('block_user', { p_user: userId });
  if (error) throw error;
}

export async function unblockUser(userId: string): Promise<void> {
  const { error } = await supabase.rpc('unblock_user', { p_user: userId });
  if (error) throw error;
}

/** A message from the team for this user, if any (e.g. their photo was removed after a report). */
export async function fetchNotice(): Promise<'photo_removed' | null> {
  const { data, error } = await supabase.rpc('my_notice');
  if (error) throw error;
  return data === 'photo_removed' ? data : null;
}

/** The notice has been shown: it won't come back. */
export async function dismissNotice(): Promise<void> {
  const { error } = await supabase.rpc('dismiss_notice');
  if (error) throw error;
}

export type BlockedUser = { id: string; nickname: string; avatar: string | null; photo_path: string | null };

export async function fetchBlockedUsers(): Promise<BlockedUser[]> {
  const { data, error } = await supabase.rpc('my_blocked_users');
  if (error) throw error;
  return (Array.isArray(data) ? data : []) as BlockedUser[];
}

/** Sends a report to the team (saved on the server, then mailed: the mail is best effort). */
export async function reportUser(userId: string, reason: ReportReason, details: string): Promise<void> {
  const { data: id, error } = await supabase.rpc('report_user', {
    p_user: userId,
    p_reason: reason,
    p_details: details.trim().slice(0, 1000) || null,
  });
  if (error) throw error;
  supabase.functions.invoke('feedback-mail', { body: { report: id } }).catch(() => undefined);
}
