"""The sound of the flame that catches fire (components/StreakCelebration.tsx): a breath of air that
grows while the flame fills, the whoosh when it is lit, then a few crackles that die away.
LIT_S is FIRE_LIT_MS in src/domain/streakParty.ts: sound and picture start together.
The milestones of the streak (streak.py) start from this same fire.

    python3 design/sounds/fire.py      # writes assets/sounds/fire.wav
"""

import math
import random
import struct
import wave
from pathlib import Path

RATE = 22050
LIT_S = 0.95
TOTAL_S = 2.9
OUT = Path(__file__).resolve().parents[2] / 'assets' / 'sounds' / 'fire.wav'


def flame(total_s):
    """The samples of the fire, `total_s` long, before the fade and the volume."""
    rng = random.Random(7)
    count = int(total_s * RATE)
    samples = [0.0] * count

    # Air: noise through a low-pass filter that opens until the flame is lit, then closes
    low = mid = 0.0
    for i in range(count):
        s = i / RATE
        if s < LIT_S:
            rise = (s / LIT_S) ** 2.2
            level, cut = 0.05 + 0.5 * rise, 0.02 + 0.16 * rise
        else:
            fall = math.exp(-(s - LIT_S) * 3.4)
            level, cut = 0.1 * math.exp(-(s - LIT_S) * 0.9) + 0.9 * fall, 0.035 + 0.2 * fall
        flutter = 1 + 0.18 * math.sin(2 * math.pi * 9 * s) * math.sin(2 * math.pi * 2.3 * s)
        low += cut * (rng.uniform(-1, 1) - low)
        mid += cut * (low - mid)
        samples[i] += (low * 0.6 + mid * 1.4) * level * flutter

    # The puff when it is lit: a soft low thump
    for i in range(int(0.45 * RATE)):
        s = i / RATE
        j = int(LIT_S * RATE) + i
        samples[j] += 0.34 * math.exp(-s * 11) * math.sin(2 * math.pi * (95 * s - 60 * s * s)) * min(1, s * 120)

    # Crackles: tiny dry clicks, thinner and thinner
    t = LIT_S + 0.12
    while t < total_s - 0.15:
        strength = rng.uniform(0.3, 0.8) * math.exp(-(t - LIT_S) * 0.75)
        tone = rng.uniform(1400, 3800)
        start = int(t * RATE)
        for i in range(int(0.018 * RATE)):
            s = i / RATE
            samples[start + i] += strength * math.exp(-s * 420) * (0.6 * rng.uniform(-1, 1) + 0.5 * math.sin(2 * math.pi * tone * s))
        t += rng.expovariate(1 / (0.075 + (t - LIT_S) * 0.05))

    return samples


def save(samples, out):
    """Out to silence, and the same loudness as the other sounds."""
    count = len(samples)
    fade = int(0.35 * RATE)
    for i in range(fade):
        samples[count - fade + i] *= 1 - i / fade
    peak = max(abs(v) for v in samples)
    with wave.open(str(out), 'wb') as file:
        file.setnchannels(1)
        file.setsampwidth(2)
        file.setframerate(RATE)
        file.writeframes(b''.join(struct.pack('<h', int(v / peak * 0.72 * 32767)) for v in samples))


if __name__ == '__main__':
    save(flame(TOTAL_S), OUT)
