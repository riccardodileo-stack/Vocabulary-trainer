// Short sounds of the quiz. The files are in assets/sounds (synthesized tones,
// no licence needed): replace them there to change the sounds.
//
// On iOS sounds follow the phone's silent switch. On Android they follow the media volume, as in
// any other app there (with vibration on, nothing was heard). They mix with music already playing,
// and they are skipped when the user turns them off in the settings.
//
// Why it is built like this (sounds used to be late or missing now and then):
// - the audio session stays active while a quiz is open (keepAudioSessionActive). Before, iOS
//   switched it off after every sound and on again at the next one: the start of the next
//   sound was late or cut;
// - every sound is rewound as soon as it ends, so play() always starts from the beginning
//   at once. Before, the rewind was asked right before play() without waiting for it, and
//   on iOS a player still at its end plays nothing;
// - two players for the sounds of the answers: a sound asked again while the first is still playing (two
//   quick answers) uses the second one instead of being lost.

import {
  createAudioPlayer,
  setAudioModeAsync,
  setIsAudioActiveAsync,
  type AudioPlayer,
  type AudioStatus,
} from 'expo-audio';
import { Platform } from 'react-native';

import type { StreakParty } from '@/domain/streakParty';
import { useSettingsStore } from '@/store/settingsStore';

const SOURCES = {
  correct: require('../../assets/sounds/correct.wav'),
  wrong: require('../../assets/sounds/wrong.wav'),
  finish: require('../../assets/sounds/finish.wav'),
  // End of a challenge round or match, and of a training (domain/outcome.ts)
  win: require('../../assets/sounds/win.wav'),
  perfect: require('../../assets/sounds/perfect.wav'),
  lose: require('../../assets/sounds/lose.wav'),
  // The flame of the streak (design/sounds/fire.py)
  fire: require('../../assets/sounds/fire.wav'),
};

const IOS = Platform.OS === 'ios';

export type SoundName = keyof typeof SOURCES;

/** The sounds of the answers come one after the other: a second player for the ones that overlap. */
// Not on Android, where each player is expensive and starts again at once
const PLAYERS: Partial<Record<SoundName, number>> = Platform.OS === 'android' ? {} : { correct: 2, wrong: 2 };

type Voice = {
  player: AudioPlayer;
  /** At the beginning and ready to play right away. */
  ready: boolean;
  /** When it was last started: if every player is busy, the oldest one is restarted. */
  startedAt: number;
};

const voices: Partial<Record<SoundName, Voice[]>> = {};
let audioModeSet = false;

/** Back to the beginning, exactly (no tolerance), then ready. */
function rewind(voice: Voice): Promise<void> {
  voice.ready = false;
  // First of all stopped: on Android a finished player still "wants to play", and going back to
  // the beginning starts it again, over and over
  voice.player.pause();
  return voice.player
    .seekTo(0, 0, 0)
    .then(() => {
      voice.ready = true;
    })
    .catch(() => {});
}

function createVoice(name: SoundName): Voice {
  const player = createAudioPlayer(SOURCES[name], { keepAudioSessionActive: true });
  const voice: Voice = { player, ready: true, startedAt: 0 };
  // Rewound as soon as it ends, so the next play() doesn't have to wait for it
  player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
    if (status.didJustFinish) {
      rewind(voice);
    }
  });
  return voice;
}

function voicesFor(name: SoundName): Voice[] {
  let list = voices[name];
  if (!list) {
    list = Array.from({ length: PLAYERS[name] ?? 1 }, () => createVoice(name));
    voices[name] = list;
  }
  return list;
}

/** Android: pause before the first player and between one and the next. */
const LOAD_PAUSE_MS = 350;
let loading = false;

/**
 * iOS makes all the players at once. On Android making one takes a while, and all of them together
 * stopped an old phone just as the quiz opened: one at a time, the sounds of the answers first (the
 * order of SOURCES). One that is needed before its turn is made on the spot.
 */
function loadPlayers() {
  const names = Object.keys(SOURCES) as SoundName[];
  if (Platform.OS !== 'android') {
    names.forEach(voicesFor);
    return;
  }
  if (loading) return;
  loading = true;
  const next = () => {
    const name = names.find((candidate) => !voices[candidate]);
    if (!name) return;
    try {
      voicesFor(name);
      setTimeout(next, LOAD_PAUSE_MS);
    } catch (error) {
      loading = false;
      console.warn('Sound preload error:', error);
    }
  };
  setTimeout(next, LOAD_PAUSE_MS);
}

/**
 * Loads the sounds and switches the audio session on, so the first sound isn't late.
 * Call it when a screen that plays sounds opens, and releaseSounds() when it closes.
 */
export function preloadSounds() {
  try {
    if (!audioModeSet) {
      audioModeSet = true;
      setAudioModeAsync({ playsInSilentMode: Platform.OS === 'android', interruptionMode: 'mixWithOthers' }).catch((error) =>
        console.warn('Audio mode error:', error)
      );
    }
    if (IOS) setIsAudioActiveAsync(true).catch(() => {});
    loadPlayers();
  } catch (error) {
    console.warn('Sound preload error:', error);
  }
}

/** Switches the audio session off (the players stay loaded for the next quiz). */
export function releaseSounds() {
  // Android has no session to give back: switching the audio off would silence the windows that open
  // right after (streak, medals)
  if (!IOS) return;
  setIsAudioActiveAsync(false).catch(() => {});
}

/** For a screen's useEffect: loads the sounds when it opens, releases the session when it closes. */
export function soundsForScreen() {
  preloadSounds();
  return releaseSounds;
}

function start(voice: Voice) {
  voice.ready = false;
  voice.startedAt = Date.now();
  voice.player.play();
}

export function playSound(name: SoundName) {
  if (!useSettingsStore.getState().soundsEnabled) {
    return;
  }

  try {
    preloadSounds();
    const list = voicesFor(name);
    // 1. a player at the beginning: starts at once
    const ready = list.find((voice) => voice.ready && !voice.player.playing);
    if (ready) {
      start(ready);
      return;
    }
    // 2. otherwise a free one (or the one started longest ago): rewound first, then played.
    //    Waiting for the rewind takes a few milliseconds; not waiting could play nothing.
    const voice =
      list.find((candidate) => !candidate.player.playing) ?? [...list].sort((a, b) => a.startedAt - b.startedAt)[0];
    voice.startedAt = Date.now();
    rewind(voice).then(() => start(voice));
  } catch (error) {
    // A missing sound must never break the quiz
    console.warn('Sound error:', error);
  }
}

// ---------------------------------------------------------------------------------------------
// The topic wheel of the challenges (components/TopicWheel.tsx): one file per number of topics,
// with a tick each time a line passes the pointer and a chime at the stop, made to match the
// animation exactly (design/sounds/wheel.py). Loaded before the wheel starts, so the two begin
// together.

const WHEEL_SOURCES: Record<number, number> = {
  2: require('../../assets/sounds/wheel-2.wav'),
  3: require('../../assets/sounds/wheel-3.wav'),
  4: require('../../assets/sounds/wheel-4.wav'),
  5: require('../../assets/sounds/wheel-5.wav'),
  6: require('../../assets/sounds/wheel-6.wav'),
  7: require('../../assets/sounds/wheel-7.wav'),
  8: require('../../assets/sounds/wheel-8.wav'),
  9: require('../../assets/sounds/wheel-9.wav'),
  10: require('../../assets/sounds/wheel-10.wav'),
  11: require('../../assets/sounds/wheel-11.wav'),
  12: require('../../assets/sounds/wheel-12.wav'),
};

/** Longest wait for the sound to load: after that the wheel starts anyway (without it). */
const WHEEL_LOAD_TIMEOUT_MS = 800;

/** A long sound made to the times of an animation, loaded before it starts. */
export type PreparedSound = {
  /** Resolves when the sound is ready to start at once (or never will be). */
  ready: Promise<void>;
  /** False when it can't play (not loaded in time): nothing is heard. */
  play: () => boolean;
  release: () => void;
};

/** Prepares the sound of a wheel with `count` topics (a silent one with the sounds off). */
export function prepareWheelSound(count: number): PreparedSound {
  return prepareSound(WHEEL_SOURCES[count]);
}

// The milestones of the streak (components/StreakCelebration.tsx): the fire with its flares, one file
// each (design/sounds/streak.py). Not among SOURCES: they are heard a few times a year.
const PARTY_SOURCES: Record<StreakParty, number> = {
  week: require('../../assets/sounds/streak-week.wav'),
  fortnight: require('../../assets/sounds/streak-fortnight.wav'),
  month: require('../../assets/sounds/streak-month.wav'),
  hundred: require('../../assets/sounds/streak-hundred.wav'),
  year: require('../../assets/sounds/streak-year.wav'),
};

export function preparePartySound(party: StreakParty): PreparedSound {
  return prepareSound(PARTY_SOURCES[party]);
}

function prepareSound(source: number | undefined): PreparedSound {
  if (!source || !useSettingsStore.getState().soundsEnabled) {
    return { ready: Promise.resolve(), play: () => false, release: () => {} };
  }
  try {
    preloadSounds();
    const player = createAudioPlayer(source, { keepAudioSessionActive: true });
    let usable = false;
    const ready = new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, WHEEL_LOAD_TIMEOUT_MS);
      const done = () => {
        usable = true;
        clearTimeout(timer);
        resolve();
      };
      if (player.isLoaded) {
        done();
        return;
      }
      const subscription = player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
        if (status.isLoaded) {
          subscription.remove();
          done();
        }
      });
    });
    return {
      ready,
      // Not loaded in time: silence, rather than a sound out of step with the wheel
      play: () => {
        if (usable) player.play();
        return usable;
      },
      release: () => player.remove(),
    };
  } catch (error) {
    console.warn('Sound error:', error);
    return { ready: Promise.resolve(), play: () => false, release: () => {} };
  }
}
