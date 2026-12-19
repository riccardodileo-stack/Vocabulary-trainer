// The example sentences of a round: chosen by the phone that creates it and saved with the
// questions, so both players see the same one. A word with an example of its own uses that;
// the others ask Tatoeba (services/tatoeba.ts) for one short sentence. Without network or after
// a few seconds the round starts anyway: those questions simply have no "Example" button.

import type { BankEntry } from '@/content/wordBank';
import { EXAMPLE_MAX, questionTerm, type StoredQuestion } from '@/domain/challenge';
import type { LanguagePair } from '@/domain/languages';

import { fetchExampleSentences } from './tatoeba';

/** The longest wait for the sentences: the round must not keep the player waiting. */
const EXAMPLES_TIMEOUT_MS = 4000;

export async function withExamples<Q extends StoredQuestion>(questions: Q[], bank: BankEntry[], pair: LanguagePair): Promise<Q[]> {
  const lookups = questions.map(async (question): Promise<Q> => {
    if (question.example) return question;
    const term = questionTerm(question, bank, pair.source);
    if (!term) return question;
    try {
      const [sentence] = await fetchExampleSentences(pair, term, 1);
      const text = sentence?.text.trim();
      return text && text.length <= EXAMPLE_MAX ? { ...question, example: text } : question;
    } catch {
      return question;
    }
  });
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), EXAMPLES_TIMEOUT_MS));
  const result = await Promise.race([Promise.all(lookups), timeout]);
  return result ?? questions;
}
