// Subtle synthesized sounds via Web Audio (no audio files). Off when the setting is off.
import { state } from './store.js';
let ctx = null;
function ac() {
  if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, { t = 0, dur = 0.12, type = 'sine', vol = 0.06, slide = 0 } = {}) {
  const a = ac(); if (!a) return;
  const o = a.createOscillator(); const g = a.createGain();
  const s = a.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(freq, s);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, s + dur);
  g.gain.setValueAtTime(0.0001, s);
  g.gain.exponentialRampToValueAtTime(vol, s + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
  o.connect(g).connect(a.destination); o.start(s); o.stop(s + dur + 0.02);
}
const S = {
  key: () => tone(1250, { dur: 0.035, type: 'triangle', vol: 0.03 }),
  del: () => tone(600, { dur: 0.05, type: 'triangle', vol: 0.03, slide: 0.8 }),
  step: () => { tone(523, { dur: 0.09, type: 'triangle', vol: 0.05 }); tone(784, { t: 0.07, dur: 0.12, type: 'triangle', vol: 0.05 }); },
  error: () => { tone(220, { dur: 0.16, type: 'square', vol: 0.035 }); tone(180, { t: 0.1, dur: 0.18, type: 'square', vol: 0.03 }); },
  undo: () => tone(520, { dur: 0.09, type: 'triangle', vol: 0.04, slide: 0.75 }),
  hint: () => [880, 1175].forEach((f, i) => tone(f, { t: i * 0.08, dur: 0.14, type: 'sine', vol: 0.045 })),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, { t: i * 0.085, dur: 0.24, type: 'triangle', vol: 0.055 })),
  fail: () => [392, 330, 262].forEach((f, i) => tone(f, { t: i * 0.12, dur: 0.22, type: 'sine', vol: 0.05 })),
  tick: () => tone(660, { dur: 0.07, type: 'sine', vol: 0.045 }),
  go: () => { tone(660, { dur: 0.1 }); tone(990, { t: 0.08, dur: 0.2, vol: 0.06 }); },
  join: () => tone(740, { dur: 0.1, vol: 0.04, slide: 1.3 }),
  star: () => tone(1175, { dur: 0.16, type: 'triangle', vol: 0.045 }),
  click: () => tone(880, { dur: 0.05, type: 'triangle', vol: 0.03 }),
};
export function play(name) { if (!state.settings?.sound) return; try { S[name]?.(); } catch {} }
