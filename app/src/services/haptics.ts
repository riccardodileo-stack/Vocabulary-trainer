// Vibrations (haptic feedback), with the switch Settings → Sounds and vibration → Vibration.
// Each kind has its own pattern, made to be told apart without looking, and goes off at the
// same moment as what happens on screen (and its sound): the call sites are next to the sound or
// the animation. Patterns never overlap: one that comes while another is still going waits for
// it to end, plus a short pause (GAP_MS), so two in a row (last answer, then a medal) feel like
// two separate things.
//
//   tick      wheel of the challenges, a line passes the pointer   selection (the lightest)
//   landed    the wheel stops on the topic                          heavy tap
//   refresh   pull down to refresh                                  light tap
//   right     right answer                                          medium tap
//   wrong     wrong answer                                          two soft taps
//   added     word added to the dictionary, "I already know it"     rigid (short, crisp) tap
//   neutral   end: ok, draw, waiting for the other                  light tap
//   down      end: lost, to review                                  one soft tap (gentle)
//   success   end: won, great                                       "success" (rising)
//   perfect   end: perfect quiz                                     "success", then a heavy tap
//   medal     a medal level reached                                 heavy tap, then "success"
//   fire      the flame of the streak                               taps closer and stronger, then two soft ones
//   week, fortnight, month, hundred, year   "fire", then a double tap at every flare; "success" at the last
//
// expo-haptics: an app built before it was added has no native part; calls then do nothing.

import * as Haptics from 'expo-haptics';

import { FIRE_LIT_MS, flareMs, partyLevel, type StreakParty } from '@/domain/streakParty';
import { useSettingsStore } from '@/store/settingsStore';

export type HapticName = 'tick' | 'landed' | 'refresh' | 'right' | 'wrong' | 'added' | 'neutral' | 'down' | 'success' | 'perfect' | 'medal' | 'fire' | StreakParty;

type Step = { at: number; play: () => Promise<void> };

const impact = (style: Haptics.ImpactFeedbackStyle) => () => Haptics.impactAsync(style);
const notify = (type: Haptics.NotificationFeedbackType) => () => Haptics.notificationAsync(type);
const { Light, Medium, Heavy, Soft, Rigid } = Haptics.ImpactFeedbackStyle;
const { Success } = Haptics.NotificationFeedbackType;

/** The flame that fills: closer and stronger until it is lit (components/StreakFlame.tsx). */
const FLAME: Step[] = [
  { at: 0, play: impact(Soft) },
  { at: 260, play: impact(Light) },
  { at: 480, play: impact(Light) },
  { at: 660, play: impact(Medium) },
  { at: 800, play: impact(Medium) },
  { at: FIRE_LIT_MS, play: impact(Heavy) },
];

/** A milestone of the streak: the flame, then its flares. */
function partyPattern(party: StreakParty): { steps: Step[]; length: number } {
  const level = partyLevel(party);
  const steps = [...FLAME];
  for (let flare = 1; flare <= level; flare += 1) {
    const at = flareMs(flare);
    steps.push({ at, play: impact(Heavy) }, { at: at + 90, play: flare === level ? notify(Success) : impact(Medium) });
  }
  return { steps, length: flareMs(level) + 400 };
}

/** The steps of each pattern (ms from its start) and how long it lasts. */
const PATTERNS: Record<HapticName, { steps: Step[]; length: number }> = {
  tick: { steps: [{ at: 0, play: () => Haptics.selectionAsync() }], length: 0 },
  landed: { steps: [{ at: 0, play: impact(Heavy) }], length: 80 },
  refresh: { steps: [{ at: 0, play: impact(Light) }], length: 60 },
  right: { steps: [{ at: 0, play: impact(Medium) }], length: 80 },
  wrong: { steps: [{ at: 0, play: impact(Soft) }, { at: 110, play: impact(Soft) }], length: 190 },
  added: { steps: [{ at: 0, play: impact(Rigid) }], length: 70 },
  neutral: { steps: [{ at: 0, play: impact(Light) }], length: 80 },
  down: { steps: [{ at: 0, play: impact(Soft) }], length: 120 },
  success: { steps: [{ at: 0, play: notify(Success) }], length: 250 },
  perfect: { steps: [{ at: 0, play: notify(Success) }, { at: 320, play: impact(Heavy) }], length: 400 },
  fire: { steps: [...FLAME, { at: 1180, play: impact(Soft) }, { at: 1420, play: impact(Soft) }], length: 1500 },
  week: partyPattern('week'),
  fortnight: partyPattern('fortnight'),
  month: partyPattern('month'),
  hundred: partyPattern('hundred'),
  year: partyPattern('year'),
  medal: { steps: [{ at: 0, play: impact(Heavy) }, { at: 180, play: notify(Success) }], length: 430 },
};

/** Pause between two patterns, so they don't blur into one. */
const GAP_MS = 120;
/** A pattern still waiting after this long is dropped: it would no longer match the screen. */
const MAX_WAIT_MS = 900;

/** When the vibration is free again. */
let freeAt = 0;

/** Plays a vibration (if switched on in Settings). */
export function haptic(name: HapticName) {
  if (!useSettingsStore.getState().hapticsEnabled) return;
  const pattern = PATTERNS[name];
  const now = Date.now();
  // The wheel ticks are many and tiny: they never wait, they are just skipped while busy
  if (name === 'tick') {
    if (now < freeAt) return;
    play(pattern.steps, 0);
    return;
  }
  const start = Math.max(now, freeAt);
  if (start - now > MAX_WAIT_MS) return;
  freeAt = start + pattern.length + GAP_MS;
  play(pattern.steps, start - now);
}

function play(steps: Step[], delay: number) {
  for (const step of steps) {
    const run = () => {
      step.play().catch(() => {
        // No vibration motor, or an app built without expo-haptics: nothing to do
      });
    };
    const wait = delay + step.at;
    if (wait <= 0) run();
    else setTimeout(run, wait);
  }
}

/** Only for the tests. */
export function resetHapticsForTests() {
  freeAt = 0;
}
