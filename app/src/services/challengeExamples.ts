// The example sentences of a round: chosen by the phone that creates it and saved with the
// questions, so both players see the same one. A word with an example of its own uses that; a
// built-in word uses ours (services/bankExamples.ts, from the server); only the other words ask
// Tatoeba (services/tatoeba.ts), for a sentence with the word's meaning. Everything is asked at once and waited for 3 seconds at most:
// then the round starts anyway and the questions still without a sentence have no "Example".

import type { BankEntry } from '@/content/wordBank';
import { bankEntryOfWord } from '@/domain/contentReport';
import { EXAMPLE_MAX, questionTerm, type StoredQuestion } from '@/domain/challenge';
import type { LanguagePair } from '@/domain/languages';

import { BANK_EXAMPLES_TIMEOUT_MS, bankExample, prefetchBankExamples } from './bankExamples';
import { fetchExampleForMeanings } from './tatoeba';

/** The built-in word of a question: its id, or the entry with the same term and translation. */
function bankIdOf(question: StoredQuestion, bank: BankEntry[], pair: LanguagePair): string | undefined {
  if ('bank' in question) return question.bank;
  const entry = bankEntryOfWord(
    { sourceLang: pair.source, targetLang: pair.target, term: question.term, meanings: question.meanings.map((text) => ({ text })) },
    bank
  );
  return entry?.id;
}

const fits = (text: string | undefined): text is string => !!text && text.length <= EXAMPLE_MAX;

export async function withExamples<Q extends StoredQuestion>(
  questions: Q[],
  bank: BankEntry[],
  pair: LanguagePair,
  timeoutMs = BANK_EXAMPLES_TIMEOUT_MS
): Promise<Q[]> {
  const bankIds = questions.map((question) => (question.example ? undefined : bankIdOf(question, bank, pair)));
  const found = new Map<number, string>();

  const ours = prefetchBankExamples(bankIds.filter((id): id is string => !!id), [pair.source], timeoutMs);
  const others = questions.map(async (question, i) => {
    if (question.example || bankIds[i]) return;
    const term = questionTerm(question, bank, pair.source);
    if (!term || 'bank' in question) return;
    try {
      const sentence = await fetchExampleForMeanings(pair, term, question.meanings);
      const text = sentence?.text.trim();
      if (fits(text)) found.set(i, text);
    } catch {
      // No sentence for this one
    }
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, timeoutMs);
  });
  try {
    await Promise.race([Promise.all([ours, ...others]), deadline]);
  } finally {
    clearTimeout(timer);
  }

  return questions.map((question, i) => {
    if (question.example) return question;
    const id = bankIds[i];
    const text = id ? bankExample(id, pair.source) : found.get(i);
    return fits(text) ? { ...question, example: text } : question;
  });
}
