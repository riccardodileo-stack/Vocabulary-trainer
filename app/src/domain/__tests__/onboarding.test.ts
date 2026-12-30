import { describe, expect, it } from '@jest/globals';

import { WORD_BANK } from '../../content/wordBank';
import type { DailyLevel } from '../dailyWords';
import { foundLevel } from '../levelFinder';
import {
  canSkipSection,
  FIRST_WORDS_GOAL,
  FIRST_WORDS_MAX_CARDS,
  firstWordQueues,
  firstWordsAdded,
  nextFirstWord,
  nextSectionStep,
  SECTION_TOURS,
  sectionTourAt,
  TOUR_STEPS,
  tourSteps,
  type FirstWordAnswer,
} from '../onboarding';
import { CEFR_LEVELS, type CefrLevel } from '../word';

const pair = { source: 'en' as const, target: 'it' as const };
const none = new Set<string>();

describe('first words', () => {
  const options = { pair, topics: [], knownIds: none, vocabularyTerms: none };

  /** Someone who knows every word up to a level (null = none) goes through the cards. */
  function play(knows: CefrLevel | null, chosen: DailyLevel, queues = firstWordQueues(WORD_BANK, options)) {
    const answers: FirstWordAnswer[] = [];
    for (let word = nextFirstWord(queues, chosen, answers); word; word = nextFirstWord(queues, chosen, answers)) {
      const known = knows !== null && CEFR_LEVELS.indexOf(word.level) <= CEFR_LEVELS.indexOf(knows);
      answers.push({ id: word.id, term: word.term, level: word.level, known });
    }
    return { answers, added: answers.filter((answer) => !answer.known).map((answer) => answer.level), level: foundLevel(chosen, answers) };
  }

  it('goes on until ten words are added, never the same twice', () => {
    for (const knows of [null, 'A1', 'A2', 'B1', 'B2', 'C1'] as const) {
      const { answers } = play(knows, 'all');
      expect(firstWordsAdded(answers)).toBe(FIRST_WORDS_GOAL);
      expect(new Set(answers.map((answer) => answer.id)).size).toBe(answers.length);
      expect(new Set(answers.map((answer) => answer.term.toLowerCase())).size).toBe(answers.length);
      expect(answers.length).toBeLessThanOrEqual(25);
    }
  });

  it('stops anyway for who knows everything', () => {
    const { answers, level } = play('C2', 'all');
    expect(answers).toHaveLength(FIRST_WORDS_MAX_CARDS);
    expect(level).toBe('advanced');
  });

  it('"I know it" on a B1 word brings harder ones, "Add" does not', () => {
    const queues = firstWordQueues(WORD_BANK, options);
    const first = nextFirstWord(queues, 'intermediate', [])!;
    expect(first.level).toBe('B1');
    const after = (known: boolean) => nextFirstWord(queues, 'intermediate', [{ id: first.id, term: first.term, level: first.level, known }])!.level;
    expect(CEFR_LEVELS.indexOf(after(true))).toBeGreaterThan(CEFR_LEVELS.indexOf('B1'));
    expect(CEFR_LEVELS.indexOf(after(false))).toBeLessThanOrEqual(CEFR_LEVELS.indexOf('B1'));
  });

  it('finds the level whatever was chosen, and most of the words added are of that level', () => {
    const expected = [
      [null, 'beginner'],
      ['A1', 'beginner'],
      ['A2', 'intermediate'],
      ['B1', 'intermediate'],
      ['B2', 'advanced'],
      ['C1', 'advanced'],
    ] as const;
    for (const chosen of ['all', 'beginner', 'intermediate', 'advanced'] as const) {
      for (const [knows, level] of expected) {
        const result = play(knows, chosen);
        expect([chosen, knows, result.level]).toEqual([chosen, knows, level]);
        if (chosen !== 'advanced') {
          const next = CEFR_LEVELS[(knows ? CEFR_LEVELS.indexOf(knows) : -1) + 1];
          const near = result.added.filter((added) => Math.abs(CEFR_LEVELS.indexOf(added) - CEFR_LEVELS.indexOf(next)) <= 1);
          expect(near.length).toBeGreaterThanOrEqual(7);
        }
      }
    }
  });

  it('says nothing about the level after a few answers', () => {
    expect(foundLevel('all', [{ level: 'B1', known: true }])).toBeNull();
  });

  it('starts from the chosen topics, without the words already in the vocabulary', () => {
    const queues = firstWordQueues(WORD_BANK, { ...options, topics: ['food'] });
    expect(queues.A2[0].topics).toContain('food');
    // The others come after, so a small topic never ends the cards
    expect(queues.C2.length).toBeGreaterThan(FIRST_WORDS_GOAL);
    expect(new Set(queues.C2.map((word) => word.id)).size).toBe(queues.C2.length);
    const first = queues.B1[0];
    const again = firstWordQueues(WORD_BANK, { ...options, topics: ['food'], vocabularyTerms: new Set([first.term.toLowerCase()]) });
    expect(again.B1.map((word) => word.id)).not.toContain(first.id);
  });

  it('works for every pair of languages', () => {
    for (const source of ['en', 'it', 'de', 'fr', 'es'] as const) {
      for (const target of ['en', 'it', 'de', 'fr', 'es'] as const) {
        if (source === target) continue;
        const { added } = play('A2', 'all', firstWordQueues(WORD_BANK, { ...options, pair: { source, target } }));
        expect(added).toHaveLength(FIRST_WORDS_GOAL);
      }
    }
  });
});

describe('guided tour', () => {
  it('skipping a part goes to the next one, and from the last to the end', () => {
    expect(TOUR_STEPS[nextSectionStep(TOUR_STEPS, 0)].section).toBe('words');
    const lastProfile = TOUR_STEPS.findIndex((step) => step.section === 'profile');
    expect(TOUR_STEPS[nextSectionStep(TOUR_STEPS, lastProfile)].id).toBe('settings');
    const settings = TOUR_STEPS.findIndex((step) => step.section === 'settings');
    expect(TOUR_STEPS[nextSectionStep(TOUR_STEPS, settings)].id).toBe('done');
    expect(canSkipSection(TOUR_STEPS, 0)).toBe(true);
    expect(canSkipSection(TOUR_STEPS, TOUR_STEPS.length - 1)).toBe(false);
  });

  it('is short at the first launch, and every section has its own', () => {
    expect(tourSteps('start').map((step) => step.id)).toEqual(['hello', 'stats', 'add', 'review', 'daily']);
    expect(tourSteps('words').map((step) => step.route)).toEqual(['/words', '/words']);
    expect(tourSteps('profile').at(-1)?.id).toBe('feedback');
    for (const section of SECTION_TOURS) expect(tourSteps(section).length).toBeGreaterThan(0);
    expect(tourSteps('all')).toHaveLength(TOUR_STEPS.length);
  });

  it('starts the tour of a section only on its page and only once', () => {
    expect(sectionTourAt('/words', [])).toBe('words');
    expect(sectionTourAt('/words', ['words'])).toBeNull();
    expect(sectionTourAt('/words/abc', [])).toBeNull();
    expect(sectionTourAt('/', [])).toBeNull();
  });

  it('every step has a unique id', () => {
    expect(new Set(TOUR_STEPS.map((step) => step.id)).size).toBe(TOUR_STEPS.length);
  });
});
