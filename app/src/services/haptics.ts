// Vibrations (haptic feedback), with the switch and the strength in Settings → Sounds and vibration.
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
import { Platform, Vibration } from 'react-native';

import { FIRE_LIT_MS, flareMs, partyLevel, type StreakParty } from '@/domain/streakParty';
import { useSettingsStore, type HapticStrength } from '@/store/settingsStore';

export type HapticName = 'tick' | 'landed' | 'refresh' | 'right' | 'wrong' | 'added' | 'neutral' | 'down' | 'success' | 'perfect' | 'medal' | 'fire' | StreakParty;

/**
 * The taps the patterns are made of. How each one feels depends on the strength chosen in Settings
 * and on the phone:
 * - iOS: the system has its own set of taps and no volume: a stronger one takes the place of a lighter;
 * - Android: expo-haptics asks the motor for a fifth of its power or less, and many phones (older or
 *   cheaper) can't be asked for a power at all: there only the length counts. So "normal" and
 *   "strong" use the plain vibration, at full power, for the time below; "light" stays expo-haptics.
 */
type Tap = 'select' | 'soft' | 'light' | 'rigid' | 'medium' | 'heavy' | 'success';

type Step = { at: number; tap: Tap };

const { Light, Medium, Heavy, Soft, Rigid } = Haptics.ImpactFeedbackStyle;
const STYLES = { soft: Soft, light: Light, rigid: Rigid, medium: Medium, heavy: Heavy };

const IOS_LIGHTER: Partial<Record<Tap, Tap>> = { heavy: 'medium', medium: 'light', rigid: 'light', light: 'soft' };
const IOS_STRONGER: Partial<Record<Tap, Tap>> = { select: 'light', soft: 'medium', light: 'medium', rigid: 'heavy', medium: 'heavy' };

/** Android, in ms. "success" is two taps, the second longer. */
const LENGTHS: Record<'normal' | 'strong', Record<Exclude<Tap, 'success'>, number> & { success: [number, number] }> = {
  normal: { select: 20, soft: 40, light: 45, rigid: 50, medium: 60, heavy: 90, success: [50, 80] },
  strong: { select: 30, soft: 65, light: 75, rigid: 85, medium: 100, heavy: 140, success: [80, 130] },
};
const SUCCESS_PAUSE_MS = 70;
/** Between a tap and the next of the same pattern, or they become one long buzz. */
const TAP_PAUSE_MS = 35;

function playTap(tap: Tap): Promise<void> {
  if (tap === 'select') return Haptics.selectionAsync();
  if (tap === 'success') return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  return Haptics.impactAsync(STYLES[tap]);
}

/** `room`: ms until the next tap of the pattern. */
function vibrate(tap: Tap, strength: HapticStrength, room: number) {
  if (Platform.OS === 'android' && strength !== 'light') {
    const lengths = LENGTHS[strength];
    if (tap === 'success') Vibration.vibrate([0, lengths.success[0], SUCCESS_PAUSE_MS, lengths.success[1]]);
    else Vibration.vibrate(Math.min(lengths[tap], room - TAP_PAUSE_MS));
    return;
  }
  const other = Platform.OS === 'ios' ? { light: IOS_LIGHTER, normal: {}, strong: IOS_STRONGER }[strength][tap as 'light'] : undefined;
  playTap(other ?? tap).catch(() => {
    // No vibration motor, or an app built without expo-haptics: nothing to do
  });
}

/** The flame that fills: closer and stronger until it is lit (components/StreakFlame.tsx). */
const FLAME: Step[] = [
  { at: 0, tap: 'soft' },
  { at: 260, tap: 'light' },
  { at: 480, tap: 'light' },
  { at: 660, tap: 'medium' },
  { at: 800, tap: 'medium' },
  { at: FIRE_LIT_MS, tap: 'heavy' },
];

/** A milestone of the streak: the flame, then its flares. */
function partyPattern(party: StreakParty): { steps: Step[]; length: number } {
  const level = partyLevel(party);
  const steps = [...FLAME];
  for (let flare = 1; flare <= level; flare += 1) {
    const at = flareMs(flare);
    steps.push({ at, tap: 'heavy' }, { at: at + 90, tap: flare === level ? 'success' : 'medium' });
  }
  return { steps, length: flareMs(level) + 400 };
}

/** The steps of each pattern (ms from its start) and how long it lasts. */
const PATTERNS: Record<HapticName, { steps: Step[]; length: number }> = {
  tick: { steps: [{ at: 0, tap: 'select' }], length: 0 },
  landed: { steps: [{ at: 0, tap: 'heavy' }], length: 80 },
  refresh: { steps: [{ at: 0, tap: 'light' }], length: 60 },
  right: { steps: [{ at: 0, tap: 'medium' }], length: 80 },
  wrong: { steps: [{ at: 0, tap: 'soft' }, { at: 110, tap: 'soft' }], length: 190 },
  added: { steps: [{ at: 0, tap: 'rigid' }], length: 70 },
  neutral: { steps: [{ at: 0, tap: 'light' }], length: 80 },
  down: { steps: [{ at: 0, tap: 'soft' }], length: 120 },
  success: { steps: [{ at: 0, tap: 'success' }], length: 250 },
  perfect: { steps: [{ at: 0, tap: 'success' }, { at: 320, tap: 'heavy' }], length: 400 },
  fire: { steps: [...FLAME, { at: 1180, tap: 'soft' }, { at: 1420, tap: 'soft' }], length: 1500 },
  week: partyPattern('week'),
  fortnight: partyPattern('fortnight'),
  month: partyPattern('month'),
  hundred: partyPattern('hundred'),
  year: partyPattern('year'),
  medal: { steps: [{ at: 0, tap: 'heavy' }, { at: 180, tap: 'success' }], length: 430 },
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
  const strength = useSettingsStore.getState().hapticsStrength;
  steps.forEach((step, index) => {
    const room = index + 1 < steps.length ? steps[index + 1].at - step.at : Infinity;
    const run = () => vibrate(step.tap, strength, room);
    const wait = delay + step.at;
    if (wait <= 0) run();
    else setTimeout(run, wait);
  });
}

/** Only for the tests. */
export function resetHapticsForTests() {
  freeAt = 0;
}
