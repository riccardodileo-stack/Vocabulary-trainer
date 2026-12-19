// The sentence of "Show an example" in the exercises (components/ExampleHint.tsx): an example
// saved with the word, otherwise one from Tatoeba. In the language of the question (see
// exampleForQuestion): the studied one when the studied word is asked, the translation otherwise.

import { exampleForQuestion } from '@/domain/highlight';
import type { LanguagePair } from '@/domain/languages';
import { splitSlashOptions } from '@/domain/text';
import type { Word } from '@/domain/word';

import { fetchExampleSentences } from './tatoeba';

export async function loadExample(word: Word, askStudiedWord: boolean, pair: LanguagePair): Promise<string | null> {
  const saved = exampleForQuestion(word.meanings.flatMap((meaning) => meaning.examples), askStudiedWord);
  if (saved) return saved;
  const term = splitSlashOptions(word.term)[0] ?? word.term;
  const [found] = await fetchExampleSentences(pair, term, 1);
  return (askStudiedWord ? found?.text : found?.translation)?.trim() || null;
}
