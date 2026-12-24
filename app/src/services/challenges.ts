// Calls to the server for challenges between friends. Every function throws the server's error
// as is (not_your_turn, already_playing, not_friends…): screens turn it into a message.
// The rules (turns, 48 hours, who wins, rewards) are in the database functions: see
// supabase/migrations/*_challenges.sql on the `server` branch.

import {
  parseChallengeDetail,
  parseChallengeList,
  parseChallengeRewards,
  parseChallengeSettings,
  parseStoredQuestions,
  settingsForServer,
  type ChallengeDetail,
  type ChallengeRewards,
  type ChallengeSettings,
  type ChallengeSummary,
  type StoredQuestion,
} from '@/domain/challenge';
import type { LanguageCode } from '@/domain/languages';
import { cutBytes } from '@/domain/limits';
import { isTopicId, type TopicId } from '@/domain/topics';

import { supabase } from './supabase';

export async function fetchChallenges(): Promise<ChallengeSummary[]> {
  const { data, error } = await supabase.rpc('my_challenges');
  if (error) throw error;
  return parseChallengeList(data);
}

export async function fetchChallenge(id: string): Promise<ChallengeDetail> {
  const { data, error } = await supabase.rpc('challenge_detail', { p_challenge: id });
  if (error) throw error;
  return parseChallengeDetail(data);
}

/** Starts a challenge with its first round; returns its id. */
export async function createChallenge(
  opponentId: string,
  settings: ChallengeSettings,
  questions: StoredQuestion[],
  topic: TopicId | null
): Promise<string> {
  const { data, error } = await supabase.rpc('create_challenge', {
    p_opponent: opponentId,
    p_settings: settingsForServer(settings),
    p_questions: questions,
    p_topic: topic,
  });
  if (error) throw error;
  return data as string;
}

export async function createChallengeRound(id: string, n: number, questions: StoredQuestion[], topic: TopicId | null): Promise<void> {
  const { error } = await supabase.rpc('create_challenge_round', {
    p_challenge: id,
    p_n: n,
    p_questions: questions,
    p_topic: topic,
  });
  if (error) throw error;
}

/** The questions of a round (`total` = how many there are, also those this app can't read); the server starts the player's clock (only the first time). */
export async function startChallengeRound(
  id: string,
  n: number
): Promise<{ questions: StoredQuestion[]; total: number; topic: TopicId | null; settings: ChallengeSettings }> {
  const { data, error } = await supabase.rpc('start_challenge_round', { p_challenge: id, p_n: n });
  if (error) throw error;
  const round = (data ?? {}) as { questions?: unknown; topic?: unknown; settings?: unknown };
  const settings = parseChallengeSettings(round.settings);
  if (!settings) throw new Error('invalid_round');
  const total = Array.isArray(round.questions) ? round.questions.length : 0;
  return { questions: parseStoredQuestions(round.questions), total, topic: isTopicId(round.topic) ? round.topic : null, settings };
}

/** Sends the answers; the server stops the clock and returns right answers and time. */
export async function finishChallengeRound(
  id: string,
  n: number,
  answers: { correct: boolean; given?: string; pick?: string; example?: boolean }[],
  native: LanguageCode
): Promise<{ correct: number; timeMs: number; verdicts: boolean[] | null }> {
  // Through the Edge Function finish-round: it checks the written answers itself (the app's
  // verdict is not sent), then saves the round. Its verdicts are the ones that count.
  const { data, error } = await supabase.functions.invoke('finish-round', {
    body: {
      challenge: id,
      n,
      native,
      // The server refuses longer ones, and the round with them
      answers: answers.map(({ given, pick, example }) => ({ given: given === undefined ? given : cutBytes(given, 200), pick, example })),
    },
  });
  if (error) {
    let code = 'unavailable';
    try {
      const body = (await (error as { context?: Response }).context?.json()) as { error?: string } | undefined;
      code = body?.error ?? code;
    } catch {
      // No answer from the server (offline)
      code = 'network request failed';
    }
    throw new Error(code);
  }
  const result = (data ?? {}) as { correct?: number; time_ms?: number; answers?: { correct?: boolean }[] };
  return {
    correct: result.correct ?? 0,
    timeMs: result.time_ms ?? 0,
    verdicts: Array.isArray(result.answers) ? result.answers.map((answer) => answer?.correct === true) : null,
  };
}

/** Withdraws (before the opponent played) or gives up a challenge. */
export async function leaveChallenge(id: string): Promise<'cancelled' | 'declined' | 'lost'> {
  const { data, error } = await supabase.rpc('leave_challenge', { p_challenge: id });
  if (error) throw error;
  return data as 'cancelled' | 'declined' | 'lost';
}

export async function fetchChallengeRewards(): Promise<ChallengeRewards> {
  const { data, error } = await supabase.rpc('my_challenge_rewards');
  if (error) throw error;
  return parseChallengeRewards(data);
}

/** Turns 5 wins into a streak save (the server checks the 4 days); true when given. */
export async function claimChallengeSave(): Promise<boolean> {
  const { data, error } = await supabase.rpc('claim_challenge_save');
  if (error) throw error;
  return data === true;
}

/** DEBUG, to remove before the release: challenges without tokens for this account. */
export async function setChallengeUnlimited(on: boolean): Promise<boolean> {
  const { data, error } = await supabase.rpc('set_challenge_unlimited', { p_on: on });
  if (error) throw error;
  return data === true;
}

/**
 * Challenges in real time (hooks/useChallengeRealtime.ts): listens to the private Realtime channel
 * of the user, where the server sends `{ id }` whenever one of their challenges changes (trigger
 * challenges_notify). Resolves with the function that stops listening.
 */
export async function listenToChallenges(userId: string, onChange: (challengeId: unknown) => void): Promise<() => void> {
  // The channel is private: Realtime must know who is asking
  await supabase.realtime.setAuth();
  const channel = supabase
    .channel(`user:${userId}`, { config: { private: true } })
    .on('broadcast', { event: 'challenge' }, ({ payload }) => onChange(payload?.id))
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}
