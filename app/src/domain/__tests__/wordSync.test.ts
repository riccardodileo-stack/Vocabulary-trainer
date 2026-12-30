import { describe, expect, it } from '@jest/globals';

import { changesToSend, mainPair, mergeServerWords, parseSyncedWord, type ServerWordRow } from '../wordSync';
import type { Word } from '../word';
import { makeWord } from './helpers';

function at(word: Word, updatedAt: string): Word {
  return { ...word, updatedAt };
}

function row(word: Word, updatedAt: string, deleted = false): ServerWordRow {
  return { id: word.id, data: { ...word, updatedAt }, updated_at: updatedAt, deleted };
}

const T1 = '2026-12-14T10:00:00.000Z';
const T2 = '2026-12-14T11:00:00.000Z';
const T3 = '2026-12-14T12:00:00.000Z';

describe('changesToSend', () => {
  it('sends everything the first time, then only changed words and deletions', () => {
    const apple = at(makeWord('apple', ['mela']), T1);
    const bread = at(makeWord('bread', ['pane']), T1);
    const tomb = { id: 'gone', source: 'en' as const, target: 'it' as const, at: T2 };
    expect(changesToSend([apple, bread], [], [], true)).toHaveLength(2);
    const some = changesToSend([apple, bread], [tomb], [bread.id], false);
    expect(some.map((change) => [change.id, change.deleted])).toEqual([
      [bread.id, false],
      ['gone', true],
    ]);
    expect(some[0]).toMatchObject({ source: 'en', target: 'it', updated_at: T1 });
  });
});

describe('mergeServerWords', () => {
  it('adds new words and keeps the most recent change', () => {
    const apple = at(makeWord('apple', ['mela']), T2);
    const remoteApple = { ...apple, meanings: [{ text: 'melo', examples: [] }] };
    const bread = makeWord('bread', ['pane']);

    const older = mergeServerWords([apple], [], [row(remoteApple, T1)]);
    expect(older.words[0].meanings[0].text).toBe('mela');
    expect(older.changed).toBe(false);

    const newer = mergeServerWords([apple], [], [row(remoteApple, T3), row(bread, T1)]);
    expect(newer.words.map((word) => word.term)).toEqual(['apple', 'bread']);
    expect(newer.words[0].meanings[0].text).toBe('melo');
    expect(newer.words[0].updatedAt).toBe(T3);
  });

  it('applies deletions newer than the local change and drops sent tombstones', () => {
    const apple = at(makeWord('apple', ['mela']), T1);
    const deleted = mergeServerWords([apple], [], [row(apple, T2, true)]);
    expect(deleted.words).toEqual([]);

    const keptEdit = mergeServerWords([at(apple, T3)], [], [row(apple, T2, true)]);
    expect(keptEdit.words).toHaveLength(1);

    const tomb = { id: apple.id, source: 'en' as const, target: 'it' as const, at: T2 };
    const known = mergeServerWords([], [tomb], [row(apple, T2, true)]);
    expect(known.tombstones).toEqual([]);
    // Deleted here after the server's change: it doesn't come back
    const stale = mergeServerWords([], [tomb], [row(apple, T1)]);
    expect(stale.words).toEqual([]);
    expect(stale.tombstones).toEqual([tomb]);
  });

  it('keeps one copy of the same word made on two phones: the most recent', () => {
    const here = at(makeWord('Apple', ['mela']), T1);
    const there = at(makeWord('apple ', ['mela', 'melo']), T2);
    const result = mergeServerWords([here], [], [row(there, T2)], new Date(T3));
    expect(result.words.map((word) => word.id)).toEqual([there.id]);
    expect(result.removedCopies).toEqual([{ id: here.id, source: 'en', target: 'it', at: T3 }]);
    expect(result.tombstones).toEqual(result.removedCopies);
  });
});

describe('parseSyncedWord', () => {
  it('refuses broken words and fills the defaults', () => {
    expect(parseSyncedWord({ id: 'x', term: 'a', sourceLang: 'en', targetLang: 'it', meanings: [] }, T1)).toBeNull();
    expect(parseSyncedWord({ id: 'x', term: 'a', sourceLang: 'zz', targetLang: 'it', meanings: [{ text: 'b' }] }, T1)).toBeNull();
    const word = parseSyncedWord({ id: 'x', term: 'dog', sourceLang: 'en', targetLang: 'it', meanings: [{ text: 'cane' }] }, T1);
    expect(word).toMatchObject({ id: 'x', term: 'dog', updatedAt: T1, createdAt: T1, tags: [], stats: { correct: 0, wrong: 0, streak: 0 } });
    expect(word?.meanings[0].examples).toEqual([]);
  });
});

describe('mainPair', () => {
  it('the pair with most words, ignoring what is not a pair', () => {
    const word = (sourceLang: string, targetLang: string) => ({ ...makeWord('a', ['b']), sourceLang, targetLang }) as Word;
    expect(mainPair([])).toBeNull();
    expect(mainPair([word('en', 'it'), word('es', 'it'), word('es', 'it')])).toEqual({ source: 'es', target: 'it' });
    expect(mainPair([word('xx', 'it'), word('it', 'it')])).toBeNull();
  });
});
