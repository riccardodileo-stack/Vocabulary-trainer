// The sentence of "Show an example" in the exercises (components/ExampleHint.tsx): an example
// saved with the word, otherwise ours for a built-in word (services/bankExamples.ts, asked for
// when the round starts), otherwise one from Tatoeba, only if its translation contains one of the
// word's translations (so it shows the meaning studied). In the language of the question (see
// exampleForQuestion): the studied one when the studied word is asked, the translation otherwise.

import { WORD_BANK } from '@/content/wordBank';
import { bankEntryOfWord } from '@/domain/contentReport';
import { exampleForQuestion } from '@/domain/highlight';
import type { LanguagePair } from '@/domain/languages';
import { splitSlashOptions } from '@/domain/text';
import type { Word } from '@/domain/word';

import { bankExample } from './bankExamples';
import { fetchExampleForMeanings } from './tatoeba';

export async function loadExample(word: Word, askStudiedWord: boolean, pair: LanguagePair): Promise<string | null> {
  const saved = exampleForQuestion(word.meanings.flatMap((meaning) => meaning.examples), askStudiedWord);
  if (saved) return saved;
  const entry = bankEntryOfWord(word, WORD_BANK);
  const ours = entry ? bankExample(entry.id, askStudiedWord ? pair.source : pair.target) : undefined;
  if (ours) return ours;
  const term = splitSlashOptions(word.term)[0] ?? word.term;
  const found = await fetchExampleForMeanings(pair, term, word.meanings.map((meaning) => meaning.text));
  return (askStudiedWord ? found?.text : found?.translation)?.trim() || null;
}
