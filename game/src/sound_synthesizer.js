// Sound, synthesised: no audio file ships with the game, so every noise here is an oscillator or a
// filtered noise burst made when it is needed. The context is only opened by the first key or click,
// which is what a browser asks for and what keeps a photographed frame silent.

import { POLARITY } from './config.js';

let audio = null;
let muted = false;

/** Opens the audio device on the player's first input; a no-op where there is none. */
export function openAudio() {
  if (audio || muted) return;
  const Engine = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
  if (!Engine) {
    muted = true;
    return;
  }
  try {
    audio = { engine: new Engine(), master: null };
    audio.master = audio.engine.createGain();
    audio.master.gain.value = 0.32;
    audio.master.connect(audio.engine.destination);
  } catch {
    muted = true;
  }
}

/** Drops the master gain to nothing, for a mute toggle. */
export function setMuted(value) {
  muted = value;
  if (audio && audio.master) audio.master.gain.value = value ? 0 : 0.32;
}

export function isMuted() {
  return muted;
}

/** A single decaying tone. */
function tone({ frequency, to, seconds = 0.14, type = 'triangle', gain = 0.5, delay = 0, sweep = 'exp' }) {
  if (!audio || muted) return;
  const now = audio.engine.currentTime + delay;
  const osc = audio.engine.createOscillator();
  const level = audio.engine.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);
  if (to) {
    if (sweep === 'exp') osc.frequency.exponentialRampToValueAtTime(Math.max(24, to), now + seconds);
    else osc.frequency.linearRampToValueAtTime(to, now + seconds);
  }
  level.gain.setValueAtTime(0.0001, now);
  level.gain.exponentialRampToValueAtTime(gain, now + 0.008);
  level.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  osc.connect(level).connect(audio.master);
  osc.start(now);
  osc.stop(now + seconds + 0.02);
}

/** A band of white noise, shaped: the whoosh of a flip, the crunch of a shatter. */
function noise({ seconds = 0.2, gain = 0.3, frequency = 900, q = 1.2, delay = 0, sweep = 0 }) {
  if (!audio || muted) return;
  const now = audio.engine.currentTime + delay;
  const length = Math.ceil(audio.engine.sampleRate * seconds);
  const buffer = audio.engine.createBuffer(1, length, audio.engine.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
  const source = audio.engine.createBufferSource();
  source.buffer = buffer;
  const filter = audio.engine.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(frequency, now);
  if (sweep) filter.frequency.exponentialRampToValueAtTime(Math.max(60, frequency * sweep), now + seconds);
  filter.Q.value = q;
  const level = audio.engine.createGain();
  level.gain.setValueAtTime(gain, now);
  level.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  source.connect(filter).connect(level).connect(audio.master);
  source.start(now);
  source.stop(now + seconds + 0.02);
}

/** One short note of a chord, for the wave banner. */
function chord({ root, seconds = 0.5, gain = 0.22 }) {
  tone({ frequency: root, seconds, type: 'sine', gain });
  tone({ frequency: root * 1.5, seconds: seconds * 0.8, type: 'triangle', gain: gain * 0.7, delay: 0.05 });
  tone({ frequency: root * 2, seconds: seconds * 0.6, type: 'sine', gain: gain * 0.5, delay: 0.1 });
}

/** Every sound the game makes, named for the rule that caused it. */
export const sound = {
  flip(pole) {
    const base = pole === POLARITY.plus.key ? 300 : 210;
    noise({ seconds: 0.22, gain: 0.22, frequency: base * 4, q: 0.9, sweep: 0.4 });
    tone({ frequency: base, to: base * (pole === POLARITY.plus.key ? 1.9 : 0.55), seconds: 0.16, type: 'sawtooth', gain: 0.16 });
  },
  grab(step) {
    const pitch = 420 * Math.pow(1.06, Math.min(24, step));
    tone({ frequency: pitch, to: pitch * 1.35, seconds: 0.11, type: 'square', gain: 0.18 });
    noise({ seconds: 0.07, gain: 0.1, frequency: pitch * 3, q: 2 });
  },
  nerve() {
    tone({ frequency: 660, to: 1180, seconds: 0.2, type: 'triangle', gain: 0.3 });
    tone({ frequency: 990, to: 1760, seconds: 0.16, type: 'sine', gain: 0.2, delay: 0.06 });
  },
  chainBreak() {
    tone({ frequency: 380, to: 150, seconds: 0.22, type: 'sine', gain: 0.18 });
  },
  shatter() {
    noise({ seconds: 0.26, gain: 0.3, frequency: 1400, q: 0.7, sweep: 0.25 });
    tone({ frequency: 160, to: 60, seconds: 0.2, type: 'square', gain: 0.14 });
  },
  pulse() {
    tone({ frequency: 90, to: 700, seconds: 0.34, type: 'sawtooth', gain: 0.24 });
    noise({ seconds: 0.4, gain: 0.26, frequency: 500, q: 0.6, sweep: 3.5 });
  },
  wound() {
    tone({ frequency: 220, to: 70, seconds: 0.4, type: 'square', gain: 0.34 });
    noise({ seconds: 0.35, gain: 0.34, frequency: 320, q: 0.8, sweep: 0.3 });
  },
  waveClear() {
    chord({ root: 330, seconds: 0.7, gain: 0.26 });
    tone({ frequency: 660, to: 880, seconds: 0.24, type: 'triangle', gain: 0.2, delay: 0.12 });
  },
  gameOver() {
    tone({ frequency: 300, to: 60, seconds: 1.5, type: 'sawtooth', gain: 0.3 });
    tone({ frequency: 150, to: 40, seconds: 1.8, type: 'square', gain: 0.2, delay: 0.1 });
    noise({ seconds: 1.2, gain: 0.18, frequency: 700, q: 0.5, sweep: 0.12 });
  },
  start() {
    chord({ root: 220, seconds: 0.5, gain: 0.24 });
    tone({ frequency: 880, to: 1320, seconds: 0.2, type: 'triangle', gain: 0.2, delay: 0.16 });
  },
  tick() {
    tone({ frequency: 1200, seconds: 0.04, type: 'square', gain: 0.08 });
  },
};

/** A two-note heartbeat under the field, driven from the game clock so it never drifts. */
export function ambientPulse(strength) {
  if (!audio || muted) return;
  tone({ frequency: 55 + strength * 8, seconds: 0.2, type: 'sine', gain: 0.1 + strength * 0.08 });
}
