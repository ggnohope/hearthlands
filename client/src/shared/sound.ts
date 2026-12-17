/**
 * Sound effects and background music, synthesised with the Web Audio API: no audio files to load or
 * license. Browsers only allow sound inside a user activation, so the audio graph is created (and
 * resumed) on the player's taps, clicks and key presses; see unlock().
 */
import { useSyncExternalStore } from 'react';

export type Sfx = 'dice' | 'place' | 'road' | 'city' | 'upgrade' | 'collect' | 'trade' | 'robber' | 'steal' | 'card'
  | 'barbarian' | 'turn' | 'victory' | 'error' | 'tick';
export type Mood = 'off' | 'setup' | 'calm' | 'tension' | 'finale';

// ---------------------------------------------------------------- preferences

const KEY = 'hl.sound';
/** sfx and music switch each part on or off; sfxVol and musicVol (0 to 1) are their volume sliders. */
type Prefs = { sfx: boolean; music: boolean; sfxVol: number; musicVol: number };
const DEFAULT_PREFS: Prefs = { sfx: true, music: true, sfxVol: 1, musicVol: 1 };
const clamp01 = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d);
let prefs: Prefs = (() => {
  try {
    const p = { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } as Prefs;
    return { ...p, sfxVol: clamp01(p.sfxVol, 1), musicVol: clamp01(p.musicVol, 1) };
  } catch {
    return DEFAULT_PREFS;
  }
})();
/** Slider to gain: squared, so the low end of the slider is not all loud (closer to how loudness is heard). */
const taper = (v: number) => v * v;
const sfxGain = () => (prefs.sfx ? taper(prefs.sfxVol) : 0);
const musicGain = () => (prefs.music ? MUSIC_LEVEL * taper(prefs.musicVol) : 0);
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
};

export function useSoundPrefs(): Prefs {
  return useSyncExternalStore(subscribe, () => prefs);
}

export function setSoundPrefs(patch: Partial<Prefs>) {
  const before = prefs;
  prefs = { ...prefs, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* private mode */
  }
  listeners.forEach((f) => f());
  if (bus) {
    bus.music.gain.setTargetAtTime(musicGain(), bus.ctx.currentTime, 0.3);
    bus.sfx.gain.setTargetAtTime(sfxGain(), bus.ctx.currentTime, 0.05);
  }
  if (prefs.music && wanted !== 'off') startMusic();
  // Turning effects on answers with a chime, so the player knows sound works (also on the home page).
  if (patch.sfx && !before.sfx) whenRunning(() => play('collect'));
}

/** A sample of the effects at the current volume, for the slider. */
export function previewSfx() {
  whenRunning(() => play('collect'));
}

// ---------------------------------------------------------------- audio graph

/*
 * Levels. Measured at the output, the mix used to sit about 20 dB under ordinary web audio (dice around
 * -32 dBFS RMS, the music around -35), so at a normal volume setting it was not heard at all. The master
 * now lifts everything into the usual range (effects around -18 dBFS RMS, music a few dB under them) and
 * the compressor works as a limiter that keeps peaks below full scale.
 */
const MASTER = 3.2;
const MUSIC_LEVEL = 0.5;
interface Bus { ctx: AudioContext; sfx: GainNode; music: GainNode; wet: GainNode; noise: AudioBuffer }
let bus: Bus | null = null;

function makeBus(): Bus | null {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  const ctx = new Ctx();
  // iOS treats Web Audio as ambient sound, silenced by the ring/silent switch; "playback" lets the game
  // be heard the way a video is (Safari 17+; older versions ignore it).
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) session.type = 'playback';
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.knee.value = 6;
  comp.ratio.value = 12;
  comp.attack.value = 0.002;
  comp.release.value = 0.2;
  const master = ctx.createGain();
  master.gain.value = MASTER;
  master.connect(comp).connect(ctx.destination);
  // A short, warm room: noise with an exponential tail.
  const ir = ctx.createBuffer(2, ctx.sampleRate * 2, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2);
  }
  const verb = ctx.createConvolver();
  verb.buffer = ir;
  const wet = ctx.createGain();
  wet.gain.value = 0.28;
  wet.connect(verb).connect(master);
  const sfx = ctx.createGain();
  sfx.gain.value = sfxGain();
  sfx.connect(master);
  sfx.connect(wet);
  const music = ctx.createGain();
  music.gain.value = musicGain();
  music.connect(master);
  music.connect(wet);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  return { ctx, sfx, music, wet, noise };
}

/**
 * Creates or wakes the audio graph. Must run inside a user activation, and on touch screens that is the
 * end of a tap (pointerup, touchend, click), not pointerdown: the HTML spec only counts pointerdown from
 * a mouse, and iOS Safari only unlocks audio on touchend. Listening to pointerdown alone meant iPhones
 * and iPads never got sound. The context is resumed whenever it is not running: besides "suspended",
 * iOS reports "interrupted" after a call, the lock screen or another app took the audio.
 */
function unlock() {
  if (!bus) bus = makeBus();
  if (!bus) return;
  const { ctx } = bus;
  if (ctx.state !== 'running' && ctx.state !== 'closed') {
    ctx.resume().catch(() => { /* not an activation yet: the next tap tries again */ });
    // Older iOS also wants a sound started inside the gesture before it opens the output.
    const blip = ctx.createBufferSource();
    blip.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    blip.connect(ctx.destination);
    blip.start(0);
  }
  if (wanted !== 'off') startMusic();
}

/** Runs f once the audio is running (straight away, or when a pending resume completes). */
function whenRunning(f: () => void) {
  if (!bus) return;
  if (bus.ctx.state === 'running') f();
  else bus.ctx.resume().then(f, () => {});
}

if (typeof document !== 'undefined') {
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
    document.addEventListener(type, unlock, { capture: true, passive: true });
  }
  // Back from another tab or app: wake up if the browser allows it now; otherwise the next tap will.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && bus && bus.ctx.state !== 'running') bus.ctx.resume().catch(() => {});
  });
}

// ---------------------------------------------------------------- instruments

interface ToneOpts { type?: OscillatorType; gain?: number; attack?: number; to?: number; dest?: AudioNode; lowpass?: number; vibrato?: number }

function tone(b: Bus, freq: number, at: number, dur: number, o: ToneOpts = {}) {
  const { ctx } = b;
  const osc = ctx.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, at);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, at + dur);
  const g = ctx.createGain();
  const peak = o.gain ?? 0.3, attack = o.attack ?? 0.005;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  let out: AudioNode = g;
  if (o.lowpass) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.lowpass;
    g.connect(f);
    out = f;
  }
  if (o.vibrato) {
    const lfo = ctx.createOscillator(), depth = ctx.createGain();
    lfo.frequency.value = o.vibrato;
    depth.gain.value = freq * 0.012;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(at);
    lfo.stop(at + dur + 0.05);
  }
  osc.connect(g);
  out.connect(o.dest ?? b.sfx);
  osc.start(at);
  osc.stop(at + dur + 0.05);
}

interface NoiseOpts { filter?: BiquadFilterType; freq?: number; to?: number; q?: number; gain?: number; dest?: AudioNode }

function noise(b: Bus, at: number, dur: number, o: NoiseOpts = {}) {
  const { ctx } = b;
  const src = ctx.createBufferSource();
  src.buffer = b.noise;
  const f = ctx.createBiquadFilter();
  f.type = o.filter ?? 'bandpass';
  f.frequency.setValueAtTime(o.freq ?? 2000, at);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, at + dur);
  f.Q.value = o.q ?? 1;
  const g = ctx.createGain();
  g.gain.setValueAtTime(o.gain ?? 0.3, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(o.dest ?? b.sfx);
  src.start(at, Math.random() * 0.5);
  src.stop(at + dur + 0.02);
}

/** A soft bell: a sine carrier with an inharmonic modulator that fades out. */
function bell(b: Bus, freq: number, at: number, dur: number, gain: number, dest?: AudioNode) {
  const { ctx } = b;
  const car = ctx.createOscillator(), mod = ctx.createOscillator(), idx = ctx.createGain(), g = ctx.createGain();
  car.frequency.value = freq;
  mod.frequency.value = freq * 3.5;
  idx.gain.setValueAtTime(freq * 1.6, at);
  idx.gain.exponentialRampToValueAtTime(1, at + dur * 0.6);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  mod.connect(idx).connect(car.frequency);
  car.connect(g).connect(dest ?? b.sfx);
  car.start(at);
  mod.start(at);
  car.stop(at + dur + 0.05);
  mod.stop(at + dur + 0.05);
}

/** A plucked note, like a kalimba or a lute string. */
function pluck(b: Bus, freq: number, at: number, dur: number, gain: number, dest: AudioNode) {
  tone(b, freq, at, dur, { type: 'triangle', gain, attack: 0.004, dest, lowpass: 2600 });
  tone(b, freq * 2, at, dur * 0.4, { type: 'sine', gain: gain * 0.35, attack: 0.002, dest });
}

// ---------------------------------------------------------------- effects

const R = Math.random;

const EFFECTS: Record<Sfx, (b: Bus, t: number) => void> = {
  dice(b, t) {
    for (let i = 0; i < 8; i++) noise(b, t + i * 0.045 + R() * 0.02, 0.035, { freq: 1600 + R() * 2200, q: 5, gain: 0.55 * (1 - i / 11) });
    for (const [dt, f] of [[0.42, 190], [0.52, 150]] as const) {
      tone(b, f, t + dt, 0.1, { type: 'triangle', gain: 0.4, to: f / 2 });
      noise(b, t + dt, 0.04, { filter: 'lowpass', freq: 900, gain: 0.4 });
    }
  },
  place(b, t) {
    tone(b, 540, t, 0.11, { gain: 0.6, to: 160 });
    noise(b, t, 0.025, { freq: 3200, q: 3, gain: 0.25 });
    tone(b, 430, t + 0.08, 0.08, { gain: 0.25, to: 150 });
  },
  road(b, t) {
    tone(b, 720, t, 0.06, { gain: 0.35, to: 300 });
    tone(b, 640, t + 0.085, 0.06, { gain: 0.3, to: 260 });
  },
  city(b, t) {
    tone(b, 230, t, 0.22, { gain: 0.7, to: 70 });
    noise(b, t, 0.09, { filter: 'lowpass', freq: 700, gain: 0.4 });
    bell(b, 784, t + 0.07, 0.9, 0.16);
    bell(b, 1175, t + 0.14, 0.8, 0.1);
  },
  upgrade(b, t) {
    [523.3, 659.3, 784, 1046.5].forEach((f, i) => bell(b, f, t + i * 0.09, 1.3, 0.22));
    for (let i = 0; i < 6; i++) bell(b, 2000 + R() * 2200, t + 0.38 + i * 0.045, 0.35, 0.05);
  },
  collect(b, t) {
    const notes = [880, 987.8, 1174.7, 1318.5, 1568];
    bell(b, notes[Math.floor(R() * notes.length)], t, 0.4, 0.14);
  },
  trade(b, t) {
    for (const [dt, f] of [[0, 2600], [0.09, 2950]] as const) {
      tone(b, f, t + dt, 0.18, { gain: 0.14 });
      tone(b, f * 1.51, t + dt, 0.12, { gain: 0.08 });
      noise(b, t + dt, 0.03, { filter: 'highpass', freq: 6000, gain: 0.12 });
    }
  },
  robber(b, t) {
    tone(b, 196, t, 0.55, { type: 'sawtooth', gain: 0.16, to: 147, lowpass: 750, attack: 0.03 });
    tone(b, 233, t, 0.55, { type: 'sawtooth', gain: 0.1, to: 175, lowpass: 750, attack: 0.03 });
    tone(b, 85, t, 0.35, { gain: 0.6, to: 40 });
  },
  steal(b, t) {
    noise(b, t, 0.28, { freq: 500, to: 3600, q: 0.8, gain: 0.9 });
    noise(b, t + 0.05, 0.2, { filter: 'highpass', freq: 3000, gain: 0.25 });
  },
  card(b, t) {
    noise(b, t, 0.07, { filter: 'highpass', freq: 2500, gain: 0.22 });
    noise(b, t + 0.05, 0.06, { freq: 1300, q: 1.5, gain: 0.14 });
  },
  barbarian(b, t) {
    for (const dt of [0, 0.28, 0.56]) {
      tone(b, 72, t + dt, 0.38, { gain: 0.85, to: 44 });
      noise(b, t + dt, 0.1, { filter: 'lowpass', freq: 320, gain: 0.5 });
    }
    tone(b, 146.8, t + 0.62, 1.3, { type: 'sawtooth', gain: 0.14, attack: 0.25, lowpass: 900, vibrato: 5 });
    tone(b, 220, t + 0.62, 1.3, { type: 'sawtooth', gain: 0.08, attack: 0.3, lowpass: 900, vibrato: 5 });
  },
  turn(b, t) {
    bell(b, 659.3, t, 1.0, 0.2);
    bell(b, 987.8, t + 0.12, 1.2, 0.18);
  },
  victory(b, t) {
    [523.3, 659.3, 784, 1046.5].forEach((f, i) => tone(b, f, t + i * 0.14, 0.3, { type: 'triangle', gain: 0.22, lowpass: 3000 }));
    [523.3, 659.3, 784, 1046.5].forEach((f) => tone(b, f, t + 0.6, 1.8, { type: 'triangle', gain: 0.14, attack: 0.04, lowpass: 2800 }));
    noise(b, t + 0.6, 1.6, { filter: 'highpass', freq: 7000, gain: 0.08 });
  },
  error(b, t) {
    tone(b, 180, t, 0.16, { type: 'triangle', gain: 0.3, to: 120 });
  },
  // A soft clock tick for the last seconds of a trade offer.
  tick(b, t) {
    tone(b, 1900, t, 0.035, { type: 'triangle', gain: 0.1, to: 1500 });
    noise(b, t, 0.012, { filter: 'highpass', freq: 5000, gain: 0.06 });
  },
};

const lastPlayed = new Map<Sfx, number>();

export function play(name: Sfx, delay = 0) {
  if (!prefs.sfx || !bus || bus.ctx.state !== 'running') return;
  const now = bus.ctx.currentTime;
  if (now - (lastPlayed.get(name) ?? -1) < 0.08) return; // the same sound twice in a row would just be louder
  lastPlayed.set(name, now);
  EFFECTS[name](bus, now + 0.01 + delay);
}

// ---------------------------------------------------------------- music

interface Style { bpm: number; root: number; chords: number[][]; scale: number[]; arp: number; melody: number; drums: boolean; shaker: boolean }
const STYLES: Record<Exclude<Mood, 'off'>, Style> = {
  // Semitones from the root; chords as scale-free intervals so each mood can have its own colour.
  setup: { bpm: 72, root: 62, chords: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]], scale: [0, 2, 4, 7, 9], arp: 0.5, melody: 0.15, drums: false, shaker: false },
  calm: { bpm: 84, root: 67, chords: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]], scale: [0, 2, 4, 7, 9], arp: 0.8, melody: 0.3, drums: false, shaker: false },
  tension: { bpm: 98, root: 62, chords: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -2, 2]], scale: [0, 2, 3, 7, 8], arp: 0.6, melody: 0.15, drums: true, shaker: false },
  finale: { bpm: 108, root: 69, chords: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]], scale: [0, 2, 4, 7, 9], arp: 0.95, melody: 0.45, drums: false, shaker: true },
};
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

let wanted: Mood = 'off';
let playing: Mood = 'off';
let timer = 0;
let step = 0;
let nextAt = 0;

/** Switches the background music to fit the moment of the game ('off' outside a game). */
export function setMood(m: Mood) {
  if (m === wanted) return;
  wanted = m;
  if (!bus) return;
  if (m === 'off') {
    stopMusic();
    return;
  }
  startMusic();
}

function stopMusic() {
  window.clearInterval(timer);
  timer = 0;
  playing = 'off';
}

function startMusic() {
  if (!bus || !prefs.music || wanted === 'off') return;
  if (timer) return; // already running: schedule() picks up the new mood at the next bar
  const b = bus;
  playing = wanted;
  step = 0;
  nextAt = b.ctx.currentTime + 0.2;
  window.clearInterval(timer);
  timer = window.setInterval(() => schedule(b), 100);
}

function schedule(b: Bus) {
  if (playing === 'off' || b.ctx.state !== 'running') return;
  if (!prefs.music) return;
  // A hidden tab runs this timer once a second or less; skip what was missed instead of playing it all
  // at once when the tab comes back.
  if (nextAt < b.ctx.currentTime) nextAt = b.ctx.currentTime + 0.05;
  while (nextAt < b.ctx.currentTime + 0.4) {
    if (step % 8 === 0 && wanted !== 'off') playing = wanted;
    const st = STYLES[playing];
    const eighth = 60 / st.bpm / 2;
    const inBar = step % 8;
    const chord = st.chords[Math.floor(step / 8) % st.chords.length];
    const dest = b.music;
    if (inBar === 0) {
      // Pad: the chord, low and soft, across the whole bar.
      chord.forEach((iv) => tone(b, hz(st.root - 12 + iv), nextAt, eighth * 8.4, { type: 'triangle', gain: 0.045, attack: 0.6, lowpass: 1100, dest }));
      tone(b, hz(st.root - 24 + chord[0]), nextAt, eighth * 3.5, { type: 'sine', gain: 0.12, attack: 0.02, dest });
    }
    if (inBar === 4) tone(b, hz(st.root - 24 + chord[0] + 7), nextAt, eighth * 3, { type: 'sine', gain: 0.09, attack: 0.02, dest });
    if (R() < st.arp) {
      const iv = chord[[0, 1, 2, 1, 0, 2, 1, 2][inBar]] + (inBar >= 4 ? 12 : 0);
      pluck(b, hz(st.root + iv), nextAt, eighth * 2.5, 0.06, dest);
    }
    if (inBar % 2 === 0 && R() < st.melody) {
      const note = st.scale[Math.floor(R() * st.scale.length)] + 12;
      bell(b, hz(st.root + note), nextAt, eighth * 4, 0.035, dest);
    }
    if (st.drums && inBar % 2 === 0) {
      tone(b, inBar === 0 ? 75 : 95, nextAt, 0.28, { gain: inBar === 0 ? 0.35 : 0.18, to: 45, dest });
      noise(b, nextAt, 0.06, { filter: 'lowpass', freq: 400, gain: 0.12, dest });
    }
    if (st.shaker && inBar % 2 === 1) noise(b, nextAt, 0.05, { filter: 'highpass', freq: 6500, gain: 0.05, dest });
    nextAt += eighth;
    step++;
  }
}
