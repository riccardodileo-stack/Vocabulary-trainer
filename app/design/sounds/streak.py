"""The sounds of the milestones of the streak (7, 14, 30, 100, 365 days): the same fire of every day
(fire.py), then one flare for each step up (1 for a week, 5 for a year). Every flare is a gust, a
low thump and a note higher than the one before; the last one opens into a chord.
FIRST_S and STEP_S are FIRST_FLARE_MS and FLARE_STEP_MS in src/domain/streakParty.ts.

    python3 design/sounds/streak.py      # writes assets/sounds/streak-*.wav
"""

import math
import random

from fire import LIT_S, OUT, RATE, flame, save

FIRST_S = 0.5
STEP_S = 0.52
TAIL_S = 2.2
PARTIES = ['week', 'fortnight', 'month', 'hundred', 'year']
# C major, one note a flare: C5 E5 G5 C6 E6
NOTES = [523.25, 659.25, 783.99, 1046.5, 1318.5]


def note(samples, at_s, freq, level, decay):
    """A warm bell: few harmonics that go away one after the other."""
    start = int(at_s * RATE)
    for i in range(min(len(samples) - start, int(RATE * 5 / decay))):
        s = i / RATE
        tone = sum(a * math.exp(-s * decay * k) * math.sin(2 * math.pi * freq * k * s) for k, a in ((1, 1), (2, 0.42), (3, 0.16), (4.02, 0.07)))
        samples[start + i] += level * tone * min(1, s * 220)


def gust(samples, at_s, level, rng):
    """A breath of fire: noise that opens at once and closes, over a low thump."""
    start = int((at_s - 0.09) * RATE)
    low = 0.0
    for i in range(min(len(samples) - start, int(0.75 * RATE))):
        s = i / RATE - 0.09
        env = (1 + s / 0.09) ** 2 if s < 0 else math.exp(-s * 6)
        low += (0.05 + 0.3 * env) * (rng.uniform(-1, 1) - low)
        thump = math.exp(-s * 10) * math.sin(2 * math.pi * (88 * s - 45 * s * s)) * min(1, s * 120) if s > 0 else 0
        samples[start + i] += level * (0.75 * env * low + 0.42 * thump)


def pops(samples, from_s, to_s, rng, each_s):
    """Far away fireworks: soft dry bursts."""
    t = from_s
    while t < to_s:
        start, power, low = int(t * RATE), rng.uniform(0.25, 0.5), 0.0
        for i in range(min(len(samples) - start, int(0.22 * RATE))):
            s = i / RATE
            low += 0.34 * (rng.uniform(-1, 1) - low)
            samples[start + i] += power * math.exp(-s * 24) * low
        t += rng.uniform(0.6, 1.4) * each_s


def main():
    for index, party in enumerate(PARTIES):
        level = index + 1
        rng = random.Random(30 + index)
        last = LIT_S + FIRST_S + index * STEP_S
        tail = TAIL_S + index * 0.25
        samples = flame(last + tail)
        for flare in range(level):
            at = LIT_S + FIRST_S + flare * STEP_S
            gust(samples, at, 0.6 + 0.09 * flare, rng)
            note(samples, at, NOTES[flare], 0.2 + 0.015 * flare, 3.2)
        # The last flare opens into a chord, wider at every step up
        for k, freq in enumerate([NOTES[0] / 2, NOTES[2] / 2, *NOTES[: level + 1]][: level + 2]):
            note(samples, last + 0.03 + 0.028 * k, freq, 0.1, 1.9 - index * 0.12)
        if level >= 4:
            pops(samples, last + 0.3, last + tail - 0.7, rng, 0.24 if level == 4 else 0.16)
        if level == 5:
            for k, freq in enumerate([1046.5, 1318.5, 1568.0, 2093.0]):
                note(samples, last + 0.34 + 0.13 * k, freq, 0.13, 2.4)
        save(samples, OUT.with_name(f'streak-{party}.wav'))


main()
