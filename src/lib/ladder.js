// Word-ladder core: dictionary, word graph (edge = exactly one letter differs), BFS, puzzle generator.
// Pure module (no DOM) – used by the app, by the build scripts (levels / daily) and by the unit tests.

const FOLD = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
const FINAL = { 'כ': 'ך', 'מ': 'ם', 'נ': 'ן', 'פ': 'ף', 'צ': 'ץ' };

/** Comparison form: final letters folded to regular ones, lower case, trimmed. */
export function norm(w) {
  return String(w ?? '').trim().toLowerCase().replace(/[ךםןףץ]/g, (c) => FOLD[c]);
}
/** Display form: regular letter → final letter at the end of a Hebrew word; English in capitals. */
export function display(w) {
  const s = norm(w);
  if (!s) return s;
  const last = s[s.length - 1];
  return (FINAL[last] ? s.slice(0, -1) + FINAL[last] : s).toUpperCase();
}
/** Display form of a single letter at position i of a word of length n. */
export function displayLetter(ch, i, n) {
  return i === n - 1 && FINAL[ch] ? FINAL[ch] : ch.toUpperCase();
}

/** Number of positions where a and b differ (Infinity if lengths differ). */
export function diffCount(a, b) {
  a = norm(a); b = norm(b);
  if (a.length !== b.length) return Infinity;
  let d = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++;
  return d;
}

/** Parse a bundled dictionary file: line 1 puzzle words, line 2 valid words, line 3 familiar words. */
export function parseDict(text) {
  const [p = '', v = '', f = ''] = String(text).split('\n');
  const split = (s) => s.split(' ').map((x) => x.trim()).filter(Boolean);
  return makeDict({ puzzle: split(p), valid: split(v), familiar: split(f) });
}

export function makeDict({ puzzle, valid, familiar = [] }) {
  const validSet = new Set(valid.map(norm));
  const puzzleList = [...new Set(puzzle.map(norm))].filter((w) => validSet.has(w));
  const familiarSet = new Set([...familiar.map(norm), ...puzzleList].filter((w) => validSet.has(w)));
  return { puzzle: puzzleList, puzzleSet: new Set(puzzleList), valid: [...validSet], validSet, familiarSet, graph: null };
}

export const isWord = (dict, w) => dict.validSet.has(norm(w));

/**
 * Word graph as compressed adjacency (CSR) over word indices. Built once per dictionary (lazy).
 * Words sharing a wildcard bucket ("ח_ר" → חדר, חור…) are neighbours.
 */
export function graphOf(dict) {
  if (dict.graph) return dict.graph;
  const words = dict.valid;
  const n = words.length;
  const index = new Map(words.map((w, i) => [w, i]));
  const buckets = new Map();
  for (let i = 0; i < n; i++) {
    const w = words[i];
    for (let p = 0; p < w.length; p++) {
      const k = w.slice(0, p) + '_' + w.slice(p + 1);
      let b = buckets.get(k);
      if (!b) buckets.set(k, (b = []));
      b.push(i);
    }
  }
  const deg = new Int32Array(n);
  for (const b of buckets.values()) if (b.length > 1) for (const i of b) deg[i] += b.length - 1;
  const off = new Int32Array(n + 1);
  for (let i = 0; i < n; i++) off[i + 1] = off[i] + deg[i];
  const adj = new Int32Array(off[n]);
  const fill = off.slice(0, n);
  for (const b of buckets.values()) {
    if (b.length < 2) continue;
    for (const i of b) for (const j of b) if (i !== j) adj[fill[i]++] = j;
  }
  const fam = new Uint8Array(n);
  const puz = new Uint8Array(n);
  for (let i = 0; i < n; i++) { fam[i] = dict.familiarSet.has(words[i]) ? 1 : 0; puz[i] = dict.puzzleSet.has(words[i]) ? 1 : 0; }
  dict.graph = { index, off, adj, fam, puz, n };
  return dict.graph;
}

export function neighbors(dict, w) {
  const g = graphOf(dict);
  const i = g.index.get(norm(w));
  if (i === undefined) return [];
  const out = [];
  for (let k = g.off[i]; k < g.off[i + 1]; k++) out.push(dict.valid[g.adj[k]]);
  return out;
}

/** BFS over indices. Returns Int16Array of distances (-1 = unreached). */
function bfsIdx(g, src, maxDepth = 1e9, famOnly = false) {
  const dist = new Int16Array(g.n).fill(-1);
  const queue = new Int32Array(g.n);
  let head = 0, tail = 0;
  dist[src] = 0; queue[tail++] = src;
  while (head < tail) {
    const v = queue[head++];
    const dv = dist[v];
    if (dv >= maxDepth) continue;
    for (let k = g.off[v]; k < g.off[v + 1]; k++) {
      const u = g.adj[k];
      if (dist[u] !== -1 || (famOnly && !g.fam[u])) continue;
      dist[u] = dv + 1; queue[tail++] = u;
    }
  }
  return dist;
}

/** BFS distances from `from` as a Map word → moves (optionally familiar words only), up to maxDepth. */
export function distances(dict, from, { maxDepth = Infinity, familiarOnly = false } = {}) {
  const g = graphOf(dict);
  const s = g.index.get(norm(from));
  const out = new Map();
  if (s === undefined) return out;
  const d = bfsIdx(g, s, maxDepth, familiarOnly);
  for (let i = 0; i < g.n; i++) if (d[i] >= 0) out.set(dict.valid[i], d[i]);
  return out;
}

/** Path along the shortest-path DAG towards the target (distTo), fewest unfamiliar words, ties alphabetical. */
function pathFrom(dict, g, s, t, distTo) {
  const memo = new Map();
  const extra = (u) => (u !== t && !g.fam[u] ? 1 : 0);
  const cost = (v) => {
    if (v === t) return 0;
    if (memo.has(v)) return memo.get(v);
    let best = Infinity;
    for (let k = g.off[v]; k < g.off[v + 1]; k++) { const u = g.adj[k]; if (distTo[u] === distTo[v] - 1) best = Math.min(best, cost(u) + extra(u)); }
    memo.set(v, best);
    return best;
  };
  const path = [dict.valid[s]];
  let v = s;
  while (v !== t) {
    let pick = -1, pc = Infinity;
    for (let k = g.off[v]; k < g.off[v + 1]; k++) {
      const u = g.adj[k];
      if (distTo[u] !== distTo[v] - 1) continue;
      const c = cost(u) + extra(u);
      if (c < pc || (c === pc && dict.valid[u] < dict.valid[pick])) { pc = c; pick = u; }
    }
    path.push(dict.valid[pick]);
    v = pick;
  }
  return path;
}

/**
 * Shortest path from `from` to `to` that steps ONLY on common words (dict.familiarSet = line 3 of the dictionary file).
 * The broad dictionary only validates the player's own guesses: hints, the shown "shortest solution" and the minimum
 * for stars never go through a rare word. `from` itself may be rare (the player got there on their own): the path then
 * continues from it straight onto common words. Among equal paths: alphabetical. null if no common route exists.
 */
export function shortestPath(dict, from, to) {
  const g = graphOf(dict);
  const s = g.index.get(norm(from)), t = g.index.get(norm(to));
  if (s === undefined || t === undefined) return null;
  if (s === t) return [dict.valid[s]];
  const distTo = bfsIdx(g, t, 1e9, true);
  if (g.fam[s]) return distTo[s] < 0 ? null : pathFrom(dict, g, s, t, distTo);
  // a rare current word: first step onto the nearest common word, then common words only
  let best = -1;
  for (let k = g.off[s]; k < g.off[s + 1]; k++) {
    const u = g.adj[k];
    if ((!g.fam[u] && u !== t) || distTo[u] < 0) continue;
    if (best < 0 || distTo[u] < distTo[best] || (distTo[u] === distTo[best] && dict.valid[u] < dict.valid[best])) best = u;
  }
  return best < 0 ? null : [dict.valid[s], ...pathFrom(dict, g, best, t, distTo)];
}

/** Like shortestPath, and when no route over common words exists, the shortest route with the fewest rare words. */
export function bestPath(dict, from, to) {
  const p = shortestPath(dict, from, to);
  if (p) return p;
  const g = graphOf(dict);
  const s = g.index.get(norm(from)), t = g.index.get(norm(to));
  if (s === undefined || t === undefined) return null;
  const distTo = bfsIdx(g, t);
  return distTo[s] < 0 ? null : pathFrom(dict, g, s, t, distTo);
}

/**
 * The hint: the next word from `current` towards `to`, a common word that is not already in the ladder (`used`) and is
 * as close to the target as possible over common words. Works from a rare word the player reached on their own too.
 * Only when no common word leads on does it fall back to the shortest route with the fewest rare words.
 */
export function nextStep(dict, current, to, used = []) {
  const g = graphOf(dict);
  const s = g.index.get(norm(current)), t = g.index.get(norm(to));
  if (s === undefined || t === undefined || s === t) return null;
  const seen = new Set(used.map(norm));
  const distTo = bfsIdx(g, t, 1e9, true);
  let best = -1;
  for (let k = g.off[s]; k < g.off[s + 1]; k++) {
    const u = g.adj[k];
    if ((!g.fam[u] && u !== t) || distTo[u] < 0 || seen.has(dict.valid[u])) continue;
    if (best < 0 || distTo[u] < distTo[best] || (distTo[u] === distTo[best] && dict.valid[u] < dict.valid[best])) best = u;
  }
  if (best >= 0) return dict.valid[best];
  const p = bestPath(dict, current, to);
  return p && p.length > 1 && !seen.has(p[1]) ? p[1] : null;
}

/** Is every word of the path a common word? (allowRareStart: the player's own rare word; ends: false = only the steps) */
export function isCommonPath(dict, path, { allowRareStart = false, ends = true } = {}) {
  return !!path && path.every((w, i) => (i === 0 && allowRareStart) || (!ends && (i === 0 || i === path.length - 1)) || dict.familiarSet.has(norm(w)));
}

/** Steps (moves) of a path = words − 1. */
export const stepsOf = (path) => (path ? path.length - 1 : Infinity);

export const DIFFICULTY = {
  easy: { min: 3, max: 4 },
  medium: { min: 5, max: 6 },
  hard: { min: 7, max: 12 },
};
export function difficultyOf(steps) {
  if (steps >= 7) return 'hard';
  if (steps >= 5) return 'medium';
  return 'easy';
}

// ---------------- deterministic RNG ----------------
export function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rngFrom = (seed) => mulberry32(typeof seed === 'number' ? seed : hashStr(String(seed)));

/**
 * Generate a puzzle: start and target are puzzle words, the minimum number of moves over common words is within
 * [minSteps, maxSteps], and no shorter route through rare words exists (so the minimum is the real minimum).
 * Returns {start, target, par, path, difficulty} or null after `tries` attempts.
 */
export function generatePuzzle(dict, { rng = Math.random, minSteps = 3, maxSteps = 6, exclude, tries = 200, top = Infinity } = {}) {
  // top: only the `top` most common puzzle words may be the start or the target (early levels use everyday words)
  const pool = top < dict.puzzle.length ? dict.puzzle.slice(0, top) : dict.puzzle;
  if (!pool.length) return null;
  const g = graphOf(dict);
  const topSet = top < dict.puzzle.length ? new Set(pool) : null;
  for (let t = 0; t < tries; t++) {
    const start = pool[Math.floor(rng() * pool.length)];
    if (exclude?.has(start)) continue;
    const s = g.index.get(start);
    const full = bfsIdx(g, s, maxSteps);
    const fam = bfsIdx(g, s, maxSteps, true);
    const cands = [];
    for (let i = 0; i < g.n; i++) {
      const d = fam[i];
      if (d < minSteps || d > maxSteps || !g.puz[i]) continue;
      if (full[i] !== d) continue; // a shorter route through rare words exists → par would differ from the shown solution
      if (exclude?.has(dict.valid[i])) continue;
      if (topSet && !topSet.has(dict.valid[i])) continue;
      cands.push(i);
    }
    if (!cands.length) continue;
    const ti = cands[Math.floor(rng() * cands.length)];
    // the shown solution, the hints and the minimum for stars: common words only
    const distTo = bfsIdx(g, ti, 1e9, true);
    if (distTo[s] !== fam[ti]) continue;
    const path = pathFrom(dict, g, s, ti, distTo);
    const par = path.length - 1;
    return { start, target: dict.valid[ti], par, path, difficulty: difficultyOf(par) };
  }
  return null;
}

// ---------------- validation of a move ----------------
/**
 * Check a guess against the current word. Returns {ok:true} or {ok:false, reason, message}.
 * reasons: empty | length | same | notword | multi | repeat
 */
export function checkMove(dict, current, guess, used = []) {
  const g = norm(guess), c = norm(current);
  if (!g) return { ok: false, reason: 'empty', message: 'הקלידו מילה' };
  if (g.length !== c.length) return { ok: false, reason: 'length', message: `צריך מילה של ${c.length} אותיות` };
  if (g === c) return { ok: false, reason: 'same', message: 'זו אותה מילה – שנו אות אחת' };
  const d = diffCount(g, c);
  if (d > 1) return { ok: false, reason: 'multi', message: 'שיניתם יותר מאות אחת!' };
  if (!dict.validSet.has(g)) return { ok: false, reason: 'notword', message: 'זו לא מילה!' };
  if (used.map(norm).includes(g)) return { ok: false, reason: 'repeat', message: 'המילה כבר הופיעה בסולם' };
  return { ok: true };
}

/** Stars for a finished ladder: 3 = minimum moves, 2 = up to 2 extra, 1 = finished; every hint costs one (min 1). */
export function starsFor(steps, par, hints = 0) {
  let s = steps <= par ? 3 : steps <= par + 2 ? 2 : 1;
  s -= hints;
  return Math.max(1, Math.min(3, s));
}
