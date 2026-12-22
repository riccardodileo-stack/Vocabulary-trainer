// The first launch: the first words proposed after the questions, and the steps of the guided
// tour (which screen, which element it highlights). The texts are in `tour` of en.ts / it.ts.

import type { BankEntry } from '../content/wordBank';
import { pickDailySuggestions, type DailyLevel, type DailySuggestion } from './dailyWords';
import type { DayKey } from './dates';
import type { LanguagePair } from './languages';
import type { TopicId } from './topics';

/** Words proposed at the end of the questions. */
export const ONBOARDING_WORDS_COUNT = 10;

/**
 * The first words: of the chosen level and topics, not known, not already in the vocabulary.
 * When the topics don't have enough of them, the others of the same level fill the list.
 * Always the same for the same choices (no surprise when going back and forth).
 */
export function onboardingWords(
  entries: BankEntry[],
  options: {
    pair: LanguagePair;
    level: DailyLevel;
    topics: readonly TopicId[];
    knownIds: ReadonlySet<string>;
    vocabularyTerms: ReadonlySet<string>;
    count?: number;
  }
): DailySuggestion[] {
  const count = options.count ?? ONBOARDING_WORDS_COUNT;
  const base = { ...options, day: 'first-run' as DayKey, count };
  const chosen = pickDailySuggestions(entries, base);
  if (chosen.length >= count || options.topics.length === 0) {
    return chosen;
  }
  const taken = new Set(chosen.map((word) => word.id));
  const others = pickDailySuggestions(entries, { ...base, topics: [], knownIds: new Set([...options.knownIds, ...taken]) });
  return [...chosen, ...others].slice(0, count);
}

// ---------------------------------------------------------------------------------------------
// The guided tour

export type TourSection = 'home' | 'words' | 'train' | 'challenges' | 'profile' | 'settings' | 'end';

export type TourStep = {
  id: string;
  section: TourSection;
  /** The tab it shows. */
  route: '/' | '/words' | '/train' | '/challenges' | '/profile';
  /** The element highlighted (a <TourTarget id>): none = the bubble alone, in the middle. */
  target?: string;
};

export const TOUR_STEPS: TourStep[] = [
  { id: 'hello', section: 'home', route: '/' },
  { id: 'stats', section: 'home', route: '/', target: 'home.stats' },
  { id: 'add', section: 'home', route: '/', target: 'home.add' },
  { id: 'review', section: 'home', route: '/', target: 'home.review' },
  { id: 'daily', section: 'home', route: '/', target: 'home.daily' },
  { id: 'languages', section: 'home', route: '/', target: 'home.languages' },
  { id: 'wordsTools', section: 'words', route: '/words', target: 'words.tools' },
  { id: 'wordsRow', section: 'words', route: '/words', target: 'words.first' },
  { id: 'trainSetup', section: 'train', route: '/train', target: 'train.setup' },
  { id: 'trainStart', section: 'train', route: '/train', target: 'train.start' },
  { id: 'trainOther', section: 'train', route: '/train', target: 'train.other' },
  { id: 'challengesRewards', section: 'challenges', route: '/challenges', target: 'challenges.rewards' },
  { id: 'challengesNew', section: 'challenges', route: '/challenges', target: 'challenges.new' },
  { id: 'profileHero', section: 'profile', route: '/profile', target: 'profile.hero' },
  { id: 'profileMedals', section: 'profile', route: '/profile', target: 'profile.medals' },
  { id: 'profileFriends', section: 'profile', route: '/profile', target: 'profile.friends' },
  { id: 'settings', section: 'settings', route: '/profile', target: 'profile.settings' },
  { id: 'feedback', section: 'settings', route: '/profile', target: 'profile.settings' },
  { id: 'done', section: 'end', route: '/' },
];

/**
 * Which tour is on: 'start' is the short one of the first launch (the Home); each other section
 * explains itself the first time it is opened; 'all' is the whole of it (Settings).
 */
export type TourKind = 'start' | 'words' | 'train' | 'challenges' | 'profile' | 'all';

export type SectionTour = Exclude<TourKind, 'start' | 'all'>;
export const SECTION_TOURS: SectionTour[] = ['words', 'train', 'challenges', 'profile'];

const START_STEPS = ['hello', 'stats', 'add', 'review', 'daily'];

export function tourSteps(kind: TourKind): TourStep[] {
  switch (kind) {
    case 'all':
      return TOUR_STEPS;
    case 'start':
      return TOUR_STEPS.filter((step) => START_STEPS.includes(step.id));
    case 'profile':
      // The settings open from the profile: explained together
      return TOUR_STEPS.filter((step) => step.section === 'profile' || step.section === 'settings');
    default:
      return TOUR_STEPS.filter((step) => step.section === kind);
  }
}

/** The tour of the section on screen, if it is one that has not been seen yet. */
export function sectionTourAt(pathname: string, seen: readonly SectionTour[]): SectionTour | null {
  return SECTION_TOURS.find((section) => pathname === `/${section}` && !seen.includes(section)) ?? null;
}

export type TourStepId = (typeof TOUR_STEPS)[number]['id'];

/** The first step of the next section ("skip this part"); the last step from the last section. */
export function nextSectionStep(steps: readonly TourStep[], index: number): number {
  const section = steps[index]?.section;
  const next = steps.findIndex((step, i) => i > index && step.section !== section);
  return next === -1 ? steps.length - 1 : next;
}

/** Sections that have a "skip" (all but the last one). */
export function canSkipSection(steps: readonly TourStep[], index: number): boolean {
  const section = steps[index]?.section;
  return section !== undefined && section !== 'end' && steps.some((step, i) => i > index && step.section !== section);
}
