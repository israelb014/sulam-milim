// One ladder game (solo level, daily, free play or a room round). Pure logic + timing; no DOM.
import { norm, checkMove, shortestPath, starsFor } from './ladder.js';

export class Game {
  /**
   * @param {object} o
   * @param {object} o.dict        parsed dictionary of the word length
   * @param {string} o.start
   * @param {string} o.target
   * @param {number} o.par         minimum number of moves
   * @param {string[]} [o.path]    a shortest solution (shown at the end)
   * @param {number} [o.limitMs]   countdown (0 = no timer, time counts up)
   */
  constructor({ dict, start, target, par, path, limitMs = 0, kind = 'free', meta = {}, now = Date.now() }) {
    this.dict = dict;
    this.start = norm(start);
    this.target = norm(target);
    this.par = par;
    this.path = path || shortestPath(dict, start, target);
    this.limitMs = limitMs;
    this.kind = kind;
    this.meta = meta;
    this.words = [this.start];
    this.hinted = [];          // indexes of words that came from a hint
    this.hints = 0;
    this.status = 'playing';   // playing | won | timeout | gaveup
    this.startedAt = now;
    this.endedAt = null;
    this.paused = 0;
  }

  get current() { return this.words[this.words.length - 1]; }
  get steps() { return this.words.length - 1; }
  get done() { return this.status !== 'playing'; }
  elapsed(now = Date.now()) { return (this.endedAt ?? now) - this.startedAt - this.paused; }
  remaining(now = Date.now()) { return this.limitMs ? Math.max(0, this.limitMs - this.elapsed(now)) : null; }
  /** Letters of the current word already equal to the target (for the lock ring). */
  matches() { let m = 0; for (let i = 0; i < this.target.length; i++) if (this.current[i] === this.target[i]) m++; return m; }

  /** Try a word. Returns {ok, reason, message, won}. */
  submit(guess, now = Date.now()) {
    if (this.done) return { ok: false, reason: 'done', message: '' };
    if (this.checkTime(now)) return { ok: false, reason: 'timeout', message: 'נגמר הזמן' };
    const g = norm(guess);
    const r = checkMove(this.dict, this.current, g, this.words);
    if (!r.ok) return r;
    this.words.push(g);
    if (g === this.target) { this.status = 'won'; this.endedAt = now; return { ok: true, won: true }; }
    return { ok: true, won: false };
  }

  undo() {
    if (this.done || this.words.length <= 1) return false;
    this.words.pop();
    const i = this.words.length;
    this.hinted = this.hinted.filter((x) => x < i);
    return true;
  }

  /** Next word on a shortest path from the current word (familiar words preferred). Played automatically. */
  hint(now = Date.now()) {
    if (this.done) return null;
    const p = shortestPath(this.dict, this.current, this.target);
    if (!p || p.length < 2) return null;
    const next = p[1];
    if (this.words.includes(next)) return null; // never happens on a shortest path
    this.hints++;
    this.hinted.push(this.words.length);
    const r = this.submit(next, now);
    return r.ok ? { word: next, won: r.won } : null;
  }

  /** Remaining moves on the best route from here (for "עוד X צעדים לפחות"). */
  movesLeft() { const p = shortestPath(this.dict, this.current, this.target); return p ? p.length - 1 : null; }

  checkTime(now = Date.now()) {
    if (this.done || !this.limitMs) return false;
    if (this.elapsed(now) >= this.limitMs) { this.status = 'timeout'; this.endedAt = this.startedAt + this.paused + this.limitMs; return true; }
    return false;
  }
  giveUp(now = Date.now()) { if (!this.done) { this.status = 'gaveup'; this.endedAt = now; } }

  stars() { return this.status === 'won' ? starsFor(this.steps, this.par, this.hints) : 0; }

  snapshot() {
    return { start: this.start, target: this.target, par: this.par, path: this.path, limitMs: this.limitMs, kind: this.kind, meta: this.meta,
      words: this.words, hinted: this.hinted, hints: this.hints, status: this.status, startedAt: this.startedAt, endedAt: this.endedAt, paused: this.paused };
  }
  static restore(dict, s) {
    const g = new Game({ dict, ...s, now: s.startedAt });
    Object.assign(g, { words: s.words, hinted: s.hinted || [], hints: s.hints || 0, status: s.status, startedAt: s.startedAt, endedAt: s.endedAt, paused: s.paused || 0 });
    return g;
  }
}
