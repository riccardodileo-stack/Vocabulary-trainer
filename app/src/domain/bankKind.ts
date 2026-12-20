// Kind of word (noun, verb, adjective, other) of the entries of the built-in list
// (content/wordBank.ts), which don't store it. Used to choose wrong answers of the same kind in
// multiple choice (pickDistractors in choiceQuiz.ts). From the English and German text:
// "to …" -> verb; a German word with a capital letter -> noun; otherwise an adjective, except
// the few adverbs and connectives of the list (OTHER).

import type { BankEntry } from '../content/wordBank';

import type { PartOfSpeech } from './partOfSpeech';

const OTHER = new Set([
  'however',
  'already',
  'nevertheless',
  'meanwhile',
  'despite',
  'whereas',
  'thereby',
  'notwithstanding',
  'suddenly',
  'arguably',
  'ostensibly',
]);

const known = new WeakMap<BankEntry, PartOfSpeech>();

function firstOption(text: string | undefined): string {
  return (text ?? '').split('/')[0].trim();
}

export function bankKind(entry: BankEntry): PartOfSpeech {
  const cached = known.get(entry);
  if (cached) return cached;
  const en = firstOption(entry.text.en).toLowerCase();
  const de = firstOption(entry.text.de);
  const kind: PartOfSpeech = /^to /.test(en)
    ? 'verb'
    : /(^|\s)[A-ZÄÖÜ]/.test(de)
      ? 'noun'
      : OTHER.has(entry.id)
        ? 'other'
        : 'adjective';
  known.set(entry, kind);
  return kind;
}
