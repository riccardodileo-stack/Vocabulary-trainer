"""Sounds of the topic wheel (components/TopicWheel.tsx): one file per number of topics on it.

A tick every time a line between two topics passes the pointer, at the exact moment the
animation makes it pass, and a soft chime when the wheel stops. The wheel turns SPIN_DEGREES in
SPIN_MS with the curve easeOutCubic (Easing.out(Easing.cubic) in Reanimated): with the same
numbers here and in TopicWheel.tsx, sound and wheel start and stop together.

    python3 design/sounds/wheel.py      # writes assets/sounds/wheel-2.wav … wheel-12.wav
"""

import math
import random
import struct
import wave
from pathlib import Path

SPIN_MS = 3200  # = WHEEL_SPIN_MS in TopicWheel.tsx
SPIN_DEGREES = 1980  # = SPIN_DEGREES in TopicWheel.tsx (5 turns and a half)
RATE = 22050
TAIL_S = 0.6  # the chime rings on after the stop

OUT = Path(__file__).resolve().parents[2] / 'assets' / 'sounds'


def tick_times(count: int) -> list[float]:
    """Seconds at which a line between two topics passes the pointer."""
    step = 360 / count
    # The wheel starts with the lines at half a step from the pointer, shifted by SPIN_DEGREES
    first = (SPIN_DEGREES - step / 2) % step
    times = []
    x = first
    while x < SPIN_DEGREES:
        progress = x / SPIN_DEGREES
        # easeOutCubic: progress = 1 - (1 - t)^3  →  t = 1 - (1 - progress)^(1/3)
        times.append(SPIN_MS / 1000 * (1 - (1 - progress) ** (1 / 3)))
        x += step
    return times


def render(count: int) -> list[float]:
    total = SPIN_MS / 1000 + TAIL_S
    samples = [0.0] * int(total * RATE)
    rng = random.Random(count)

    def add(start: float, length: float, voice):
        i0 = int(start * RATE)
        for i in range(int(length * RATE)):
            if i0 + i < len(samples):
                samples[i0 + i] += voice(i / RATE)

    # Ticks: a short wooden click (a high tone and a little noise, dying in a few ms)
    for t in tick_times(count):
        pitch = 2300 + rng.uniform(-60, 60)
        add(t, 0.012, lambda s, p=pitch: 0.32 * math.exp(-s * 520) * (math.sin(2 * math.pi * p * s) + 0.35 * rng.uniform(-1, 1)))

    # Chime at the stop: two soft tones (C6 and G6)
    stop = SPIN_MS / 1000
    add(stop, TAIL_S, lambda s: 0.22 * math.exp(-s * 6) * (math.sin(2 * math.pi * 1046.5 * s) + 0.6 * math.sin(2 * math.pi * 1568 * s)) * min(1, s * 400))

    peak = max(abs(v) for v in samples) or 1
    return [v / peak * 0.8 for v in samples]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for count in range(2, 13):
        with wave.open(str(OUT / f'wheel-{count}.wav'), 'wb') as file:
            file.setnchannels(1)
            file.setsampwidth(2)
            file.setframerate(RATE)
            file.writeframes(b''.join(struct.pack('<h', int(v * 32767)) for v in render(count)))
    print('written', OUT)


if __name__ == '__main__':
    main()
