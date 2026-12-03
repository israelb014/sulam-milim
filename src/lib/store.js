// Persistent state (localStorage, one JSON document). Corrupt data never breaks the app: defaults are merged in.
const KEY = 'sm-state';
const DEFAULTS = () => ({
  profile: null, // {id, name, avatar}
  settings: { sound: true, vibration: true, notifications: false, timer: false, voice: true, lang: 'he' },
  progress: {},  // "he-4" → {levelId: stars}
  best: {},      // "he-4-12" → {steps, time}
  daily: {},     // lang → {last, streak, best, results: {date: {steps, par, time, stars, hints}}}
  stats: { played: 0, won: 0, hints: 0 },
  seenHowto: false,
  lastLen: 4,
  seenHintWarn: false,
  roomSettings: null,
  seenVersion: null,
});
export const state = DEFAULTS();

function merge(base, extra) {
  if (!extra || typeof extra !== 'object' || Array.isArray(extra)) return base;
  for (const k of Object.keys(base)) {
    const v = extra[k];
    if (v === undefined || v === null) { if (k === 'profile' && v === null) base[k] = null; continue; }
    if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) base[k] = merge(base[k], v);
    else if (typeof v === typeof base[k] || base[k] === null) base[k] = v;
  }
  for (const k of ['progress', 'best', 'daily']) if (extra[k] && typeof extra[k] === 'object') base[k] = { ...extra[k] };
  return base;
}

export function load() {
  try { merge(state, JSON.parse(localStorage.getItem(KEY) || 'null')); } catch {}
  if (state.profile && (typeof state.profile.name !== 'string' || !state.profile.id)) state.profile = null;
  return state;
}
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}
export function resetAll() { Object.assign(state, DEFAULTS()); save(); }

export function ensureProfile() {
  if (!state.profile) {
    const id = (crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, '').slice(0, 12);
    state.profile = { id, name: '', avatar: Math.floor(Math.random() * 12) };
    save();
  }
  return state.profile;
}
export const lang = () => (state.settings.lang === 'en' ? 'en' : 'he');
