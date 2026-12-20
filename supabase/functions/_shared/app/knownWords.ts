// The "is it a real word?" check of the app (app/src/domain/topicClassifier.ts isKnownWord), so a
// typo that spells another word ("nano" for "mano") is wrong here too. Same code, same data.

import { TOPIC_MODEL } from './topicModel.ts';
import type { LanguageCode } from './types.ts';

function foldForModel(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/’/g, "'")
    .trim()
    .split(/\s+/)
    .join(' ');
}

function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

let lexicon: Set<string> | null = null;
let known: Set<number> | null = null;

function load() {
  if (lexicon && known) return { lexicon, known };
  lexicon = new Set();
  for (const [language, groups] of Object.entries(TOPIC_MODEL.lexicon as Record<string, string>)) {
    for (const group of groups.split(';').filter(Boolean)) {
      const words = group.slice(group.indexOf(':') + 1);
      for (const word of words.split(',')) lexicon.add(`${language}:${word}`);
    }
  }
  const binary = atob(TOPIC_MODEL.known);
  known = new Set();
  for (let i = 0; i + 2 < binary.length; i += 3) {
    known.add((binary.charCodeAt(i) << 16) | (binary.charCodeAt(i + 1) << 8) | binary.charCodeAt(i + 2));
  }
  return { lexicon, known };
}

export function isKnownWord(text: string, language: LanguageCode): boolean {
  const folded = foldForModel(text);
  if (folded.length < 2) return false;
  const model = load();
  return model.lexicon.has(`${language}:${folded}`) || model.known.has(fnv1a(`K:${language}:${folded}`) & 0xffffff);
}
