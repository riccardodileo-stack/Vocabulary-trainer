// When a line between two topics passes the pointer of the challenge wheel (components/TopicWheel.tsx),
// for the vibration ticks. Same formula as the sound (design/sounds/wheel.py), so the two match:
// the wheel turns `degrees` in `ms` with easeOutCubic and starts with the lines half a step from
// the pointer.

/** Ticks closer than this to the one before are left out: on the phone they would blur into a buzz. */
export const MIN_TICK_GAP_MS = 60;

/** Milliseconds from the start of the spin at which to tick. */
export function wheelTickTimes(count: number, ms: number, degrees: number): number[] {
  if (count < 2) return [];
  const step = 360 / count;
  const times: number[] = [];
  let last = -Infinity;
  for (let x = (degrees - step / 2) % step; x < degrees; x += step) {
    // easeOutCubic: progress = 1 - (1 - t)^3  →  t = 1 - (1 - progress)^(1/3)
    const t = Math.round(ms * (1 - Math.cbrt(1 - x / degrees)));
    if (t - last >= MIN_TICK_GAP_MS) {
      times.push(t);
      last = t;
    }
  }
  return times;
}
