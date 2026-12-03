// סולם מילים – sound set. Every sound is synthesized here with Web Audio (no audio files, nothing copyrighted).
// Character: warm wood + marimba + small bells, to match the wooden ladder look. Short, soft, moderate volume.
// All sounds go through one master bus (gain + gentle compressor), so nothing clips or jumps out.
// Off when the "צלילים" setting is off (the setting is remembered in localStorage by the store).
import { state } from './store.js';

const MASTER = 0.55;          // overall level (moderate)
let ctx = null, bus = null;
const noiseBufs = new WeakMap();

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C({ latencyHint: 'interactive' });
    bus = makeBus(ctx);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
// unlock audio on the first touch / key (mobile browsers start suspended)
if (typeof window !== 'undefined') {
  const unlock = () => { if (state.settings?.sound) ac(); window.removeEventListener('pointerdown', unlock, true); window.removeEventListener('keydown', unlock, true); };
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);
}

function makeBus(c) {
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.003; comp.release.value = 0.15;
  const g = c.createGain(); g.gain.value = MASTER;
  g.connect(comp).connect(c.destination);
  return g;
}
const now = () => ctx.currentTime;
function env(g, s, { a = 0.004, peak = 0.2, d = 0.15 }) {
  g.gain.setValueAtTime(0.0001, s);
  g.gain.exponentialRampToValueAtTime(peak, s + a);
  g.gain.exponentialRampToValueAtTime(0.0001, s + a + d);
}
/** Oscillator voice with an envelope; optional pitch slide and low-pass. */
function osc(freq, { t = 0, type = 'sine', peak = 0.15, a = 0.004, d = 0.18, slide = 0, lp = 0, detune = 0 } = {}) {
  const s = now() + t;
  const o = ctx.createOscillator(); const g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, s); o.detune.value = detune;
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, s + a + d);
  env(g, s, { a, peak, d });
  let out = o;
  if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f); out = f; }
  out.connect(g).connect(bus);
  o.start(s); o.stop(s + a + d + 0.05);
}
/** Short filtered noise burst (the "wood" in a tile knock). */
function noise({ t = 0, freq = 2000, q = 1.2, peak = 0.12, d = 0.03, type = 'bandpass' } = {}) {
  let noiseBuf = noiseBufs.get(ctx);
  if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.25, ctx.sampleRate); const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; noiseBufs.set(ctx, noiseBuf); }
  const s = now() + t;
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); env(g, s, { a: 0.001, peak, d });
  src.connect(f).connect(g).connect(bus);
  src.start(s); src.stop(s + d + 0.05);
}
/** Marimba-like note: sine fundamental + quickly decaying 4th harmonic + a tiny mallet click. */
function marimba(freq, { t = 0, peak = 0.16, d = 0.32 } = {}) {
  osc(freq, { t, peak, d });
  osc(freq * 4, { t, peak: peak * 0.18, d: d * 0.25 });
  osc(freq * 10, { t, peak: peak * 0.05, d: 0.02 });
}
/** Small bell: inharmonic partials, longer ring. */
function bell(freq, { t = 0, peak = 0.09, d = 0.6 } = {}) {
  osc(freq, { t, peak, d });
  osc(freq * 2.76, { t, peak: peak * 0.35, d: d * 0.5 });
  osc(freq * 5.4, { t, peak: peak * 0.15, d: d * 0.3 });
}
/** Wooden tile knock. */
function knock({ t = 0, pitch = 1, peak = 1 } = {}) {
  noise({ t, freq: 2400 * pitch, q: 2.2, peak: 0.09 * peak, d: 0.025 });
  osc(780 * pitch, { t, peak: 0.11 * peak, d: 0.05, slide: 0.7 });
}

// a pentatonic ladder: every accepted word climbs one rung higher
const LADDER = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98];
const rung = (i) => LADDER[Math.max(0, Math.min(LADDER.length - 1, i))];
const C_MAJOR = [523.25, 659.25, 783.99, 1046.5];

const S = {
  /** typing a letter onto a tile (tiny random pitch so fast typing doesn't sound mechanical) */
  key: () => knock({ pitch: 0.95 + Math.random() * 0.1 }),
  del: () => knock({ pitch: 0.7, peak: 0.8 }),
  /** accepted word – two marimba notes, climbing with the ladder (opts.step = rung number) */
  step: ({ step = 1 } = {}) => { marimba(rung(step - 1), { peak: 0.13, d: 0.22 }); marimba(rung(step + 1), { t: 0.075, peak: 0.15, d: 0.3 }); },
  /** not a word / more than one letter / repeat – soft low "nope", never harsh */
  error: () => {
    osc(196, { type: 'triangle', peak: 0.16, d: 0.14, lp: 900, slide: 0.94 });
    osc(185, { t: 0.11, type: 'triangle', peak: 0.14, d: 0.18, lp: 800, slide: 0.9 });
    noise({ freq: 400, q: 0.8, peak: 0.05, d: 0.06, type: 'lowpass' });
  },
  /** undo – the ladder steps down */
  undo: () => { marimba(659.25, { peak: 0.11, d: 0.16 }); marimba(493.88, { t: 0.07, peak: 0.11, d: 0.22 }); },
  /** hint – a small sparkle */
  hint: () => [1046.5, 1318.5, 1567.98, 2093].forEach((f, i) => bell(f, { t: i * 0.055, peak: 0.05, d: 0.35 })),
  /** level / daily solved */
  win: () => {
    C_MAJOR.forEach((f, i) => marimba(f, { t: i * 0.09, peak: 0.14, d: 0.4 }));
    [523.25, 659.25, 783.99].forEach((f) => osc(f, { t: 0.38, type: 'triangle', peak: 0.045, a: 0.03, d: 0.7, lp: 2400 }));
  },
  /** solved in the minimum number of moves (3 stars) – longer, brighter fanfare with a bell shower */
  perfect: () => {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => marimba(f, { t: i * 0.08, peak: 0.14, d: 0.4 }));
    [1567.98, 1760, 2093, 2349.3, 2637].forEach((f, i) => bell(f, { t: 0.42 + i * 0.05, peak: 0.04, d: 0.5 }));
    [523.25, 659.25, 783.99, 1046.5].forEach((f) => osc(f, { t: 0.45, type: 'triangle', peak: 0.04, a: 0.04, d: 1.1, lp: 3000 }));
    bell(2093, { t: 0.75, peak: 0.07, d: 1.0 });
  },
  /** one result star popping in (opts.i = 0,1,2 → rising) */
  star: ({ i = 0 } = {}) => bell([1318.5, 1567.98, 2093][i] || 1318.5, { peak: 0.06, d: 0.45 }),
  /** time ran out / round lost */
  fail: () => [392, 349.23, 293.66].forEach((f, i) => marimba(f, { t: i * 0.13, peak: 0.12, d: 0.35 })),
  /** last 10 seconds of a timer (opts.urgent for the last 3) */
  tick: ({ urgent = false } = {}) => { knock({ pitch: urgent ? 1.5 : 1.15, peak: urgent ? 0.9 : 0.6 }); if (urgent) osc(1760, { peak: 0.03, d: 0.05 }); },
  /** multiplayer countdown 3-2-1 … */
  count: () => { marimba(783.99, { peak: 0.13, d: 0.2 }); knock({ pitch: 1.2, peak: 0.6 }); },
  /** … and go! */
  go: () => { marimba(1046.5, { peak: 0.15, d: 0.3 }); marimba(1567.98, { t: 0.06, peak: 0.13, d: 0.4 }); bell(2093, { t: 0.1, peak: 0.04, d: 0.4 }); },
  /** another player finished their ladder */
  finish: () => { bell(1174.66, { peak: 0.05, d: 0.4 }); bell(1567.98, { t: 0.09, peak: 0.05, d: 0.5 }); },
  /** podium at the end of a round (opts.first when I won) */
  podium: ({ first = false } = {}) => {
    [392, 523.25, 659.25].forEach((f, i) => marimba(f, { t: i * 0.14, peak: 0.13, d: 0.3 }));
    [523.25, 659.25, 783.99].forEach((f) => marimba(f, { t: 0.48, peak: 0.1, d: 0.6 }));
    if (first) { [1046.5, 1318.5, 1567.98, 2093].forEach((f, i) => bell(f, { t: 0.62 + i * 0.07, peak: 0.05, d: 0.6 })); osc(523.25, { t: 0.5, type: 'triangle', peak: 0.04, a: 0.05, d: 1.2, lp: 2500 }); }
  },
  /** someone joined the room */
  join: () => { marimba(659.25, { peak: 0.1, d: 0.18 }); marimba(987.77, { t: 0.07, peak: 0.1, d: 0.25 }); },
  /** UI buttons */
  click: () => knock({ pitch: 1.3, peak: 0.55 }),
};
export const SOUNDS = Object.keys(S);

/** Play a sound by name (no-op when sounds are off or Web Audio is missing). */
export function play(name, opts) {
  if (!state.settings?.sound) return;
  try { if (!ac()) return; S[name]?.(opts); } catch {}
}

/** Render one sound into an AudioBuffer without playing it (quality checks in the tests). */
export function renderOffline(name, opts, seconds = 3) {
  const saved = [ctx, bus];
  const off = new OfflineAudioContext(1, Math.round(44100 * seconds), 44100);
  ctx = off; bus = makeBus(off);
  try { S[name](opts); } finally { [ctx, bus] = saved; }
  return off.startRendering();
}
