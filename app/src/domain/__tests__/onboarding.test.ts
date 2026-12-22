import { describe, expect, it } from '@jest/globals';

import { WORD_BANK } from '../../content/wordBank';
import { DAILY_LEVELS } from '../dailyWords';
import { canSkipSection, nextSectionStep, onboardingWords, ONBOARDING_WORDS_COUNT, SECTION_TOURS, sectionTourAt, TOUR_STEPS, tourSteps } from '../onboarding';

const pair = { source: 'en' as const, target: 'it' as const };
const none = new Set<string>();

describe('first words', () => {
  it('ten words of the chosen level and topics', () => {
    const words = onboardingWords(WORD_BANK, { pair, level: 'beginner', topics: ['food'], knownIds: none, vocabularyTerms: none });
    expect(words).toHaveLength(ONBOARDING_WORDS_COUNT);
    const byId = new Map(WORD_BANK.map((entry) => [entry.id, entry]));
    for (const word of words) {
      expect(DAILY_LEVELS.beginner).toContain(byId.get(word.id)!.level);
    }
    expect(words.filter((word) => word.topics?.includes('food')).length).toBeGreaterThanOrEqual(5);
  });

  it('the same choices give the same words, without the ones already in the vocabulary', () => {
    const options = { pair, level: 'all' as const, topics: [], knownIds: none, vocabularyTerms: none };
    const first = onboardingWords(WORD_BANK, options);
    expect(onboardingWords(WORD_BANK, options).map((word) => word.id)).toEqual(first.map((word) => word.id));
    const again = onboardingWords(WORD_BANK, { ...options, vocabularyTerms: new Set([first[0].term.toLowerCase()]) });
    expect(again.map((word) => word.id)).not.toContain(first[0].id);
  });

  it('fills with other topics when the chosen ones are not enough', () => {
    const words = onboardingWords(WORD_BANK, { pair, level: 'advanced', topics: ['sport'], knownIds: none, vocabularyTerms: none, count: 30 });
    expect(words).toHaveLength(30);
    expect(new Set(words.map((word) => word.id)).size).toBe(30);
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
