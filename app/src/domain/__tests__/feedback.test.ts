import { describe, expect, it } from '@jest/globals';

import { canSendFeedback, cleanFeedbackText, EMPTY_FEEDBACK, FEEDBACK_MAX } from '../feedback';

describe('feedback', () => {
  it('needs a text, a rating or a screenshot', () => {
    expect(canSendFeedback(EMPTY_FEEDBACK)).toBe(false);
    expect(canSendFeedback({ ...EMPTY_FEEDBACK, liked: '   ' })).toBe(false);
    expect(canSendFeedback({ ...EMPTY_FEEDBACK, problems: 'crash' })).toBe(true);
    expect(canSendFeedback({ ...EMPTY_FEEDBACK, rating: 4 })).toBe(true);
    expect(canSendFeedback(EMPTY_FEEDBACK, true)).toBe(true);
  });

  it('cleans the texts as the server wants them', () => {
    expect(cleanFeedbackText('  ')).toBeNull();
    expect(cleanFeedbackText(' ok ')).toBe('ok');
    expect(cleanFeedbackText('x'.repeat(FEEDBACK_MAX + 10))).toHaveLength(FEEDBACK_MAX);
  });
});
