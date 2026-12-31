/** All sound is synthesised; there are no audio files. */
let ctx: AudioContext | null = null;
let sfx: GainNode;
let music: GainNode;
let noise: AudioBuffer;
const volume = { sound: 0.7, music: 0.4 };

/** Browsers allow sound only after a click or key press. */
export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return; }
  try {
    ctx = new AudioContext();
  } catch {
    return;
  }
  sfx = ctx.createGain();
  music = ctx.createGain();
  const limiter = ctx.createDynamicsCompressor();
  sfx.connect(limiter);
  music.connect(limiter);
  limiter.connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  setVolume(volume.sound, volume.music);
  schedule();
}

export function setVolume(sound: number, musicLevel: number) {
  volume.sound = sound;
  volume.music = musicLevel;
  if (!ctx) return;
  sfx.gain.value = sound * 0.5;
  music.gain.value = musicLevel * 0.22;
}

function tone(freq: number, dur: number, o: { type?: OscillatorType; to?: number; vol?: number; at?: number; out?: GainNode } = {}) {
  if (!ctx) return;
  const t = o.at ?? ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = o.type ?? 'square';
  osc.frequency.setValueAtTime(freq, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  gain.gain.setValueAtTime(o.vol ?? 0.25, t);
  gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  osc.connect(gain).connect(o.out ?? sfx);
  osc.start(t);
  osc.stop(t + dur);
}

function hiss(dur: number, o: { vol?: number; freq?: number; to?: number; type?: BiquadFilterType; at?: number; out?: GainNode } = {}) {
  if (!ctx) return;
  const t = o.at ?? ctx.currentTime;
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  src.buffer = noise;
  src.loop = true;
  filter.type = o.type ?? 'lowpass';
  filter.frequency.setValueAtTime(o.freq ?? 2000, t);
  if (o.to) filter.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  gain.gain.setValueAtTime(o.vol ?? 0.4, t);
  gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  src.connect(filter).connect(gain).connect(o.out ?? sfx);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur);
}

const later = (s: number) => (ctx ? ctx.currentTime + s : 0);
const arp = (notes: number[], step: number, type: OscillatorType = 'square', vol = 0.2) =>
  notes.forEach((n, i) => tone(n, step * 2.2, { at: later(i * step), type, vol }));

export const play = {
  click: () => tone(420, 0.05, { to: 620, vol: 0.15 }),
  spin: () => { hiss(0.35, { freq: 500, to: 2500, vol: 0.2 }); tone(120, 0.3, { to: 320, type: 'sawtooth', vol: 0.1 }); },
  stop: (col: number) => { tone(150 + col * 18, 0.09, { to: 70, vol: 0.3 }); hiss(0.05, { freq: 900, vol: 0.25 }); },
  /** Pitch climbs with the size of the payout. */
  coin: (amount: number) => {
    const f = 620 * 2 ** Math.min(1.6, Math.log2(1 + amount) / 5);
    tone(f, 0.06, { vol: 0.14 });
    tone(f * 1.5, 0.16, { vol: 0.14, at: later(0.05) });
  },
  jackpot: () => arp([523, 659, 784, 1047, 1319, 1568], 0.07),
  aim: () => { for (let i = 0; i < 5; i++) tone(700 + i * 60, 0.03, { at: later(i * 0.05), vol: 0.1 }); },
  turn: () => { tone(300, 0.18, { to: 900, type: 'triangle', vol: 0.3 }); },
  shot: () => { hiss(0.3, { freq: 5000, to: 200, vol: 0.9 }); tone(160, 0.2, { to: 40, vol: 0.4 }); },
  saw: () => { tone(75, 0.3, { to: 130, type: 'sawtooth', vol: 0.4 }); hiss(0.28, { freq: 2600, type: 'bandpass', vol: 0.5 }); },
  blade: () => hiss(0.14, { freq: 6000, to: 1500, type: 'highpass', vol: 0.4 }),
  altar: () => { tone(98, 0.6, { type: 'sawtooth', to: 65, vol: 0.25 }); tone(147, 0.6, { type: 'triangle', to: 98, vol: 0.3 }); },
  eat: () => { for (let i = 0; i < 3; i++) hiss(0.05, { freq: 1100, vol: 0.5, at: later(i * 0.07) }); },
  grab: () => tone(260, 0.12, { to: 520, type: 'triangle', vol: 0.3 }),
  blast: () => { hiss(0.6, { freq: 1500, to: 60, vol: 1 }); tone(90, 0.5, { to: 28, type: 'triangle', vol: 0.7 }); },
  curse: () => { tone(420, 0.35, { to: 90, type: 'sawtooth', vol: 0.2 }); tone(433, 0.35, { to: 86, type: 'sawtooth', vol: 0.2 }); },
  clean: () => hiss(0.2, { freq: 3500, to: 7000, type: 'bandpass', vol: 0.3 }),
  self: () => tone(330, 0.12, { to: 110, vol: 0.2 }),
  holy: () => arp([784, 988, 1175], 0.06, 'triangle', 0.3),
  blocked: () => { tone(900, 0.07, { vol: 0.15 }); tone(1350, 0.12, { vol: 0.1, at: later(0.03) }); },
  mult: () => arp([440, 660, 880], 0.045, 'square', 0.13),
  add: () => arp([500, 750], 0.06, 'triangle', 0.3),
  roll: () => { for (let i = 0; i < 4; i++) tone(200 + Math.random() * 400, 0.03, { at: later(i * 0.035), vol: 0.12 }); },
  pick: () => arp([523, 784], 0.07),
  skip: () => tone(300, 0.1, { to: 200, vol: 0.15 }),
  paid: () => arp([392, 523, 659, 784], 0.09),
  message: () => arp([880, 1109], 0.09, 'triangle', 0.3),
  lose: () => arp([392, 370, 349, 262, 131], 0.2, 'sawtooth', 0.16),
  win: () => arp([523, 659, 784, 1047, 784, 1047, 1319, 1568], 0.12),
};

// Music: two loops of 32 sixteenths, scheduled slightly ahead of time. -1 is a rest.
type Loop = { bpm: number; bass: number[]; lead: number[]; hat: number[]; kick: number[] };
const R = -1;
const LOOPS: Record<'menu' | 'game', Loop> = {
  menu: {
    bpm: 84,
    bass: [33, R, R, 33, R, R, 36, R, 33, R, R, 31, R, R, 28, R, 29, R, R, 29, R, R, 33, R, 28, R, R, 28, R, 31, 32, R],
    lead: [R, R, 69, R, 72, R, R, 71, R, R, 69, R, R, R, 64, R, R, R, 65, R, 69, R, R, 68, R, R, 64, R, R, R, R, R],
    hat: [0, 0, 1, 0, 0, 0, 1, 0], kick: [1, 0, 0, 0, 0, 0, 0, 1],
  },
  game: {
    bpm: 104,
    bass: [28, R, 28, R, R, 31, R, 28, R, R, 34, 33, R, 31, R, R, 28, R, 28, R, R, 31, R, 33, R, R, 35, R, 34, R, 33, R],
    lead: [R, R, R, R, 64, R, 67, R, R, 70, 69, R, 67, R, R, R, R, R, R, R, 64, R, 62, R, 59, R, R, R, 62, R, R, R],
    hat: [1, 0, 1, 0, 1, 0, 1, 1], kick: [1, 0, 0, 1, 0, 0, 1, 0],
  },
};
let loop: Loop = LOOPS.menu;
let step = 0;
let next = 0;

export function setMusic(which: 'menu' | 'game') {
  if (loop === LOOPS[which]) return;
  loop = LOOPS[which];
  step = 0;
}

function schedule() {
  if (!ctx) return;
  if (volume.music > 0 && ctx.state === 'running' && !document.hidden) {
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
    const len = 60 / loop.bpm / 4;
    while (next < ctx.currentTime + 0.35) {
      const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
      const swing = step % 2 ? len * 0.18 : 0;
      const at = next + swing;
      const bass = loop.bass[step % 32]!, lead = loop.lead[step % 32]!;
      if (bass !== R) tone(hz(bass + 12), len * 1.8, { type: 'triangle', vol: 0.9, at, out: music });
      // The melody rests every other round so it does not wear out.
      if (lead !== R && step % 128 < 64) tone(hz(lead), len * 2.4, { type: 'square', vol: 0.18, at, out: music });
      if (loop.hat[step % 8]) hiss(0.04, { freq: 7000, type: 'highpass', vol: 0.18, at, out: music });
      if (loop.kick[step % 8]) tone(110, 0.12, { to: 40, type: 'sine', vol: 0.9, at, out: music });
      if (step % 8 === 4) hiss(0.1, { freq: 1800, type: 'bandpass', vol: 0.4, at, out: music });
      next += len;
      step++;
    }
  }
  setTimeout(schedule, 120);
}
