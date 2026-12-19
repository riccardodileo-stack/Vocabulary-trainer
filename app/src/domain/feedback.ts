// Feedback sent from the app (Settings > Feedback): what can be sent and how it is checked
// before leaving the phone. The server checks the same things (submit_feedback).

/** Longest text of each field (the server refuses more). */
export const FEEDBACK_MAX = 2000;

export type FeedbackDraft = {
  liked: string;
  disliked: string;
  problems: string;
  /** 1-5, or null if not given. */
  rating: number | null;
};

export const EMPTY_FEEDBACK: FeedbackDraft = { liked: '', disliked: '', problems: '', rating: null };

/** Something to send: at least one text or the rating. */
export function canSendFeedback(draft: FeedbackDraft, hasScreenshot = false): boolean {
  return (
    draft.rating !== null ||
    hasScreenshot ||
    [draft.liked, draft.disliked, draft.problems].some((text) => text.trim().length > 0)
  );
}

/** The texts as sent: trimmed, cut at the limit, empty = null. */
export function cleanFeedbackText(text: string): string | null {
  const clean = text.trim().slice(0, FEEDBACK_MAX);
  return clean.length > 0 ? clean : null;
}
