// Multiplayer room. Host-authoritative (adapted from מרוץ ויקי): the host keeps the state and broadcasts it over the
// room's Realtime channel; when the host leaves, the first remaining player (join order) takes over.
// Players only send their progress (number of steps, finished, time) during a round – the words are sent at the end.
import { reportCaught } from './crash.js';
import { createTransport } from './transport.js';
import { MAX_PLAYERS } from '../config.js';
import { CODE_CHARS } from './links.js';
import { loadDict } from './dict.js';
import { generatePuzzle, DIFFICULTY } from './ladder.js';
import { scoreRound, rankRows } from './scoring.js';
import { registerRoom } from './registry.js';
import { t } from './i18n.js';

const SESSION_KEY = 'sm-room-session';
const GAME_KEY = 'sm-room-game';
export const RECONNECT_MS = 60_000;
export const COUNTDOWN_MS = 4000;
export const DEFAULT_SETTINGS = { len: 4, timer: true, seconds: 120, rounds: 5, diff: 'medium', lang: 'he' };

export function randomCode(rnd = Math.random) { let c = ''; for (let i = 0; i < 4; i++) c += CODE_CHARS[Math.floor(rnd() * CODE_CHARS.length)]; return c; }

// Resume the same player within 60s (reload / app restart), but never let two tabs of one browser share an id.
const tabs = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('sm-tabs') : null;
let activeRoomId = null;
tabs?.addEventListener('message', (e) => { if (e.data?.q && e.data.q === activeRoomId) tabs.postMessage({ a: activeRoomId }); });
async function idInUseByOtherTab(id) {
  if (!tabs) return false;
  return new Promise((resolve) => {
    const h = (e) => { if (e.data?.a === id) { tabs.removeEventListener('message', h); resolve(true); } };
    tabs.addEventListener('message', h);
    tabs.postMessage({ q: id });
    setTimeout(() => { tabs.removeEventListener('message', h); resolve(false); }, 200);
  });
}
async function loadSession(code) {
  try {
    const own = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
    if (own && own.code === code) return own;
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    if (s && s.code === code && Date.now() - s.ts < RECONNECT_MS && !(await idInUseByOtherTab(s.id))) return s;
  } catch {}
  return null;
}
/** Code of a room this device was in during the last 60s (reload / app restart mid-round), or null. */
export function recentRoomCode() {
  try {
    const s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null') || JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    if (s && /^[A-Z]{4}$/.test(s.code) && Date.now() - s.ts < RECONNECT_MS) return s.code;
  } catch {}
  return null;
}

export class Room {
  constructor({ code, profile, create = false, settings = null }) {
    this.code = code;
    this.create = create;
    this.profile = profile;
    this.defaultSettings = settings;
    this.state = null;
    this.present = [];
    this.progress = {};   // pid -> {roundId, steps, status, elapsed, hints}
    this.routes = {};     // pid -> {words, hints}
    this.absentSince = {};
    this.leftIds = new Set();
    this.clockOffset = 0; // hostNow - localNow
    this.listeners = new Set();
    this.status = 'connecting';
    this.connected = false;
    this.busy = false;
  }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(type, data) { for (const fn of [...this.listeners]) try { fn(type, data); } catch (e) { reportCaught(e); } }

  get isHost() { return !!this.me && this.state?.hostId === this.me.id; }
  get hostId() { return this.state?.hostId; }
  get phase() { return this.state?.phase || 'connecting'; }
  get settings() { return this.state?.settings || DEFAULT_SETTINGS; }
  get round() { return this.state?.round || null; }
  get inRound() { return !!this.me && !!this.round?.players?.some((p) => p.id === this.me.id); }
  hostToLocal(t) { return t - this.clockOffset; }
  progressOf(pid) { const p = this.progress[pid]; return p && p.roundId === this.round?.id ? p : null; }
  isReady(pid) { return !!this.state?.ready?.[pid]; }

  /** Present players in admission order: host's roster order first, then newcomers by joinedAt. */
  _ordered() {
    const byId = new Map(this.present.map((p) => [p.id, p]));
    const order = (this.state?.roster || []).map((r) => r.id).filter((id) => byId.has(id));
    const seen = new Set(order);
    const rest = this.present.filter((p) => !seen.has(p.id)).sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1));
    return [...order.map((id) => byId.get(id)), ...rest];
  }
  /** Display name: duplicates get a number by join order ("דני", "דני 2"). Same on every device. */
  label(p) {
    if (!p) return '';
    return this._labels().get(p.id) || String(p.name ?? '');
  }
  _labels() {
    const known = new Map();
    const add = (x, joinedAt) => {
      if (!x || typeof x.id !== 'string') return;
      const prev = known.get(x.id);
      const j = Number.isFinite(joinedAt) ? joinedAt : prev?.joinedAt ?? Infinity;
      known.set(x.id, { name: String(x.name ?? prev?.name ?? '').trim(), joinedAt: Math.min(j, prev?.joinedAt ?? Infinity) });
    };
    for (const r of this.state?.roster || []) add(r, Number(r.joinedAt));
    for (const r of this.present) add(r, Number(r.joinedAt));
    for (const r of this.round?.players || []) add(r);
    const sig = JSON.stringify([...known].sort());
    if (sig === this._labelSig) return this._labelMap;
    const order = [...known].sort((a, b) => a[1].joinedAt - b[1].joinedAt || (a[0] < b[0] ? -1 : 1));
    const count = new Map();
    const out = new Map();
    for (const [id, { name }] of order) {
      const k = name.toLocaleLowerCase('he');
      const n = (count.get(k) || 0) + 1;
      count.set(k, n);
      out.set(id, n === 1 ? name : `${name} ${n}`);
    }
    this._labelSig = sig; this._labelMap = out;
    return out;
  }

  /** Players in the room (max 5) */
  get players() { return this._ordered().slice(0, MAX_PLAYERS); }

  persistSession() {
    if (!this.me) return;
    const v = JSON.stringify({ code: this.code, id: this.me.id, joinedAt: this.me.joinedAt, ts: Date.now() });
    try { localStorage.setItem(SESSION_KEY, v); sessionStorage.setItem(SESSION_KEY, v); } catch {}
  }
  /** Local snapshot of my game in the current round (resume after reload / reconnect). */
  saveGame(roundId, snap) { try { localStorage.setItem(GAME_KEY, JSON.stringify({ code: this.code, roundId, snap, ts: Date.now() })); } catch {} }
  loadGame(roundId) {
    try {
      const a = JSON.parse(localStorage.getItem(GAME_KEY) || 'null');
      if (a && a.code === this.code && a.roundId === roundId && Date.now() - a.ts < 30 * 60_000) return a.snap;
    } catch {}
    return null;
  }

  async connect() {
    const prev = await loadSession(this.code);
    const profile = this.profile;
    this.me = {
      id: prev?.id || profile.id + '-' + Math.random().toString(36).slice(2, 6),
      name: String(profile.name || t('rm.player')).slice(0, 14), avatar: Number(profile.avatar) || 0,
      joinedAt: prev?.joinedAt || Date.now(),
    };
    this.resumed = !!prev;
    activeRoomId = this.me.id;
    this.t = createTransport(this.code, this.me);
    this.t.onMessage((m) => this._onMessage(m));
    this.t.onPresence((list) => this._onPresence(list));
    this.t.onStatus((s) => {
      this.status = s; this.emit('status', s);
      if (s === 'online' && this.connected) this.t.send('hello', { meta: this.me });
    });
    await this.t.connect();
    this.persistSession();
    this._persistTimer = setInterval(() => this.persistSession(), 5000);
    this._tick = setInterval(() => this._hostTick(), 1000);
    this.t.send('hello', { meta: this.me });

    const others = () => this.present.filter((p) => p.id !== this.me.id);
    if (this.create && others().length === 0) {
      this._becomeHost(true);
    } else {
      const t0 = Date.now();
      let resent = false;
      while (!this.state && Date.now() - t0 < 6000) {
        await new Promise((r) => setTimeout(r, 250));
        if (!resent && Date.now() - t0 > 2500) { resent = true; this.t.send('hello', { meta: this.me }); }
      }
      if (!this.state) {
        if (others().length === 0) {
          if (this.create) this._becomeHost(true);
          else { await this.leave(); throw new Error('notfound'); }
        } else if (this._ordered()[0]?.id === this.me.id) this._becomeHost(true);
      }
    }
    if (this._isOverflow()) { await this.leave(); throw new Error('full'); }
    this.connected = true;
    this.status = 'online';
    if (this.isHost && this.create) registerRoom(this.code, this.settings, this.players.length, 'lobby');
    this.emit('change');
  }

  _isOverflow() {
    if (!this.me) return false;
    const idx = this._ordered().findIndex((p) => p.id === this.me.id);
    return idx >= MAX_PLAYERS && !this.inRound;
  }

  _becomeHost(fresh) {
    const prev = this.state;
    const round = prev?.round ? { ...prev.round, startAt: prev.round.startAt - this.clockOffset } : null;
    this.clockOffset = 0;
    this.state = {
      v: (prev?.v || 0) + 1,
      hostId: this.me.id,
      code: this.code,
      phase: prev?.phase || 'lobby',
      settings: prev?.settings || { ...DEFAULT_SETTINGS, ...(this.defaultSettings || {}) },
      roundNo: prev?.roundNo || 0,
      round,
      results: prev?.results || null,
      totals: prev?.totals || {},
      routes: prev?.routes || {},
      ready: prev?.ready || {},
      roster: prev?.roster || [],
      msg: null,
    };
    // progress of the running round that reached the old host: keep it (we may have missed messages)
    if (!fresh) this.emit('host-changed');
    this._updateRoster();
    this._broadcastState();
  }

  _broadcastState() {
    if (!this.isHost) return;
    this.state.hostNow = Date.now();
    this.t.send('state', { state: this.state });
    this.emit('change');
  }
  _commit() {
    if (!this.isHost) return;
    this.state.v++;
    this._broadcastState();
  }

  _winsTie(otherHostId) {
    const a = this.present.find((p) => p.id === otherHostId);
    if (!a) return true;
    return this.me.joinedAt < a.joinedAt || (this.me.joinedAt === a.joinedAt && this.me.id < a.id);
  }

  _onMessage(m) {
    if (!m || typeof m !== 'object') return;
    switch (m.type) {
      case 'state': {
        const s = m.state;
        if (!s || typeof s !== 'object') return;
        if (this.state) {
          if (s.v < this.state.v) { if (this.isHost && s.hostId !== this.me.id) this._broadcastState(); return; }
          if (s.v === this.state.v && s.hostId !== this.state.hostId && this.isHost && this._winsTie(s.hostId)) { this._broadcastState(); return; }
        }
        const wasHost = this.isHost;
        const prevPhase = this.state?.phase;
        const prevRound = this.state?.round?.id;
        this.clockOffset = (s.hostNow || Date.now()) - Date.now();
        this.state = s;
        if (s.round?.id !== prevRound) {
          this.routes = {}; this.absentSince = {}; this.leftIds = new Set();
          for (const [k, v] of Object.entries(this.progress)) if (v.roundId !== s.round?.id) delete this.progress[k];
        }
        if (s.routes) for (const [pid, r] of Object.entries(s.routes)) this.routes[pid] = r;
        if (wasHost && !this.isHost) this.emit('host-changed');
        this.emit('change');
        if (prevPhase !== s.phase || prevRound !== s.round?.id) this.emit('phase', s.phase);
        if (this.connected && this._isOverflow()) this.emit('full');
        break;
      }
      case 'vtalk':
      case 'vpart':
      case 'react':
        if (typeof m.from === 'string') this.emit(m.type, m);
        break;
      case 'bye':
        this.leftIds.add(m.from);
        this.emit('progress');
        if (this.isHost) { delete this.state.ready[m.from]; this._checkRoundEnd(); }
        break;
      case 'hello':
        if (this.isHost) { this._updateRoster(); this._broadcastState(); }
        break;
      case 'ready':
        if (this.isHost && typeof m.from === 'string') { this.state.ready = { ...this.state.ready, [m.from]: !!m.on }; this._commit(); }
        break;
      case 'progress': {
        if (!m.roundId || m.roundId !== this.round?.id) return;
        const prev = this.progress[m.from];
        if (prev && prev.roundId === m.roundId && prev.status === 'finished') return; // no replays after finishing
        this.progress[m.from] = { roundId: m.roundId, steps: Number(m.steps) || 0, status: m.status === 'finished' ? 'finished' : m.status === 'gaveup' ? 'gaveup' : 'playing', elapsed: Number(m.elapsed) || 0, hints: Number(m.hints) || 0 };
        this.emit('progress');
        if (this.isHost) this._checkRoundEnd();
        break;
      }
      case 'route':
        if (m.roundId !== this.round?.id || !Array.isArray(m.words)) return;
        this.routes[m.from] = { words: m.words.slice(0, 40).map(String), hints: Number(m.hints) || 0 };
        if (this.isHost) {
          this.state.routes = { ...(this.state.routes || {}), [m.from]: this.routes[m.from] };
          if (this.state.phase === 'results' && this.state.results?.roundId === m.roundId) this._fillWords();
          this._commit();
        }
        this.emit('routes');
        break;
    }
  }

  _onPresence(list) {
    const before = new Set(this.present.map((p) => p.id));
    this.present = (Array.isArray(list) ? list : []).filter((p) => p && typeof p.id === 'string')
      .map((p) => ({ ...p, name: String(p.name ?? '').slice(0, 14) || '?', avatar: Number(p.avatar) || 0, joinedAt: Number(p.joinedAt) || 0 }));
    const now = Date.now();
    const ids = new Set(this.present.map((p) => p.id));
    for (const p of this.round?.players || []) {
      if (!ids.has(p.id)) this.absentSince[p.id] ??= now;
      else delete this.absentSince[p.id];
    }
    const joined = this.present.filter((p) => !before.has(p.id) && p.id !== this.me?.id);
    if (joined.length && before.size) this.emit('joined', joined);

    if (this.state) {
      if (!ids.has(this.state.hostId)) {
        if (this._ordered()[0]?.id === this.me.id) this._becomeHost(false);
      } else if (this.isHost) {
        this._updateRoster();
        this._commit();
      }
    }
    if (this.connected && this._isOverflow()) this.emit('full');
    this.emit('presence');
  }

  _updateRoster() {
    if (!this.isHost) return;
    const ids = new Set(this.present.map((p) => p.id));
    const inRound = new Set((this.round?.players || []).map((p) => p.id));
    const now = Date.now();
    const kept = (this.state.roster || []).filter((r) => ids.has(r.id) || (inRound.has(r.id) && this.state.phase === 'playing' && now - (this.absentSince[r.id] || now) <= RECONNECT_MS));
    const keptIds = new Set(kept.map((r) => r.id));
    const fresh = this.present.filter((p) => !keptIds.has(p.id)).sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1));
    this.state.roster = [...kept, ...fresh].map(({ id, name, avatar, joinedAt }) => ({ id, name, avatar, joinedAt }));
  }

  // ---------- host actions ----------
  updateSettings(patch) {
    if (!this.isHost || this.phase === 'playing') return;
    const langChanged = patch.lang && patch.lang !== this.state.settings.lang;
    this.state.settings = { ...this.state.settings, ...patch };
    // scores are kept per language: a new room language starts a new table
    if (langChanged) { this.state.totals = {}; this.state.roundNo = 0; this.state.results = null; }
    this._commit();
  }

  /** Start the next round (or the first one). */
  async startRound() {
    if (!this.isHost || this.busy) return;
    this.busy = true;
    try {
      const s = this.state.settings;
      if (this.state.phase === 'final' || this.state.roundNo >= s.rounds) { this.state.roundNo = 0; this.state.totals = {}; }
      const dict = await loadDict(s.lang, s.len);
      const d = DIFFICULTY[s.diff] || DIFFICULTY.medium;
      const max = s.len === 3 ? Math.min(d.max, 6) : d.max;
      const exclude = new Set(this._recent || []);
      const p = generatePuzzle(dict, { minSteps: Math.min(d.min, max), maxSteps: max, exclude, tries: 300 }) || generatePuzzle(dict, { minSteps: 3, maxSteps: 6, tries: 300 });
      if (!p) throw new Error('no puzzle');
      if (!this.isHost) return;
      this._recent = [...(this._recent || []), p.start, p.target].slice(-40);
      const players = this.players.map(({ id, name, avatar }) => ({ id, name, avatar }));
      this.progress = {}; this.routes = {}; this.absentSince = {}; this.leftIds = new Set();
      this.state.roundNo++;
      this.state.round = {
        id: Math.random().toString(36).slice(2, 10),
        no: this.state.roundNo, lang: s.lang,
        start: p.start, target: p.target, par: p.par, path: p.path,
        startAt: Date.now() + COUNTDOWN_MS,
        limit: s.timer ? s.seconds * 1000 : 0,
        players,
      };
      this.state.results = null;
      this.state.routes = {};
      this.state.ready = {};
      this.state.phase = 'playing';
      this._commit();
      this.emit('phase', 'playing');
      registerRoom(this.code, s, players.length, 'playing');
    } finally {
      this.busy = false;
    }
  }

  backToLobby() {
    if (!this.isHost) return;
    if (this.state.phase === 'final') { this.state.roundNo = 0; this.state.totals = {}; this.state.results = null; }
    this.state.phase = 'lobby';
    this.state.ready = {};
    this._commit();
    this.emit('phase', 'lobby');
  }

  _hostTick() {
    if (!this.isHost || !this.state) return;
    if (this.state.phase === 'playing') this._checkRoundEnd();
    if (!this._lastBeat || Date.now() - this._lastBeat > 4000) { this._lastBeat = Date.now(); this._broadcastState(); }
  }

  _checkRoundEnd() {
    const r = this.round;
    if (!r || this.state.phase !== 'playing') return;
    const now = Date.now();
    const allDone = r.players.every((p) => {
      const pr = this.progressOf(p.id);
      if (pr && (pr.status === 'finished' || pr.status === 'gaveup')) return true;
      if (this.leftIds.has(p.id) && !this.present.some((x) => x.id === p.id)) return true;
      const abs = this.absentSince[p.id];
      return abs && now - abs > RECONNECT_MS;
    });
    const timeUp = r.limit && now > r.startAt + r.limit + 1500;
    if (allDone || timeUp) this._finishRound();
  }

  _finishRound() {
    const r = this.round;
    const rows = r.players.map((p) => {
      const pr = this.progressOf(p.id) || { steps: 0, status: 'playing', elapsed: null, hints: 0 };
      let status = pr.status;
      if (status === 'playing') status = this.absentSince[p.id] || this.leftIds.has(p.id) ? 'left' : r.limit ? 'timeout' : 'left';
      return { id: p.id, name: p.name, avatar: p.avatar, steps: pr.steps || 0, elapsed: pr.elapsed ?? r.limit ?? 0, status, hints: pr.hints || 0 };
    });
    const scored = rankRows(scoreRound({ rows, par: r.par, limitMs: r.limit }));
    for (const x of scored) this.state.totals[x.id] = (this.state.totals[x.id] || 0) + x.points;
    this.state.results = { roundId: r.id, no: r.no, rows: scored, final: r.no >= this.state.settings.rounds };
    this._fillWords();
    this.state.phase = 'results';
    this._commit();
    this.emit('phase', 'results');
  }
  _fillWords() {
    const res = this.state.results;
    if (!res) return;
    res.rows = res.rows.map((x) => ({ ...x, words: this.state.routes?.[x.id]?.words || x.words || null }));
  }

  // ---------- player actions ----------
  setReady(on) {
    if (!this.me) return;
    if (this.isHost) { this.state.ready = { ...this.state.ready, [this.me.id]: !!on }; this._commit(); }
    else { this.t.send('ready', { on: !!on }); if (this.state) this.state.ready = { ...this.state.ready, [this.me.id]: !!on }; this.emit('change'); }
  }
  sendProgress(p, roundId = this.round?.id, snap = null) {
    if (!this.round || roundId !== this.round.id) return;
    const msg = { roundId, steps: p.steps, status: p.status, elapsed: p.elapsed, hints: p.hints || 0 };
    this.progress[this.me.id] = msg;
    if (snap) this.saveGame(roundId, snap);
    this.t.send('progress', msg);
    this.emit('progress');
    if (this.isHost) this._checkRoundEnd();
  }
  sendRoute(words, roundId = this.round?.id, hints = 0) {
    if (!this.round || roundId !== this.round.id) return;
    this.routes[this.me.id] = { words, hints };
    this.t.send('route', { roundId, words, hints });
    if (this.isHost) {
      this.state.routes = { ...(this.state.routes || {}), [this.me.id]: { words, hints } };
      if (this.state.phase === 'results') this._fillWords();
      this._commit();
    }
    this.emit('routes');
  }

  async leave() {
    clearInterval(this._tick); clearInterval(this._persistTimer);
    if (this.connected && this.me) { try { this.t?.send('bye', { roundId: this.round?.id || null }); } catch {} }
    this.connected = false;
    try { localStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(SESSION_KEY); localStorage.removeItem(GAME_KEY); } catch {}
    activeRoomId = null;
    await this.t?.close();
    this.emit('left');
    this.listeners.clear();
  }
}

export const LEAVE_WAIT_MS = 2000;
export function leaveWithin(room, ms = LEAVE_WAIT_MS) {
  const done = Promise.resolve().then(() => room.leave()).catch(() => {});
  let timer;
  const timeout = new Promise((resolve) => { timer = setTimeout(resolve, ms); });
  return Promise.race([done, timeout]).finally(() => clearTimeout(timer));
}
