// English mode: word graph, one-letter moves, BFS shortest paths, generated puzzles by difficulty, the shipped levels and
// daily puzzles, and the profanity blocklist. Runs on the committed dictionaries (public/dict/en-*.txt).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  norm, display, diffCount, parseDict, makeDict, isWord, neighbors, distances, shortestPath, generatePuzzle, rngFrom,
  checkMove, isCommonPath, DIFFICULTY,
} from '../../src/lib/ladder.js';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const D = {};
const dict = (n) => (D[n] ||= parseDict(read(`../../public/dict/en-${n}.txt`)));
const words = (file) => read(`../../scripts/dict/${file}`).split('\n').map((l) => l.trim().toLowerCase()).filter((l) => l && !l.startsWith('#'));
const legal = (d, path) => path.every((w) => isWord(d, w)) && path.every((w, i) => i === 0 || diffCount(w, path[i - 1]) === 1) && new Set(path).size === path.length;
const LEVELS = JSON.parse(read('../../public/data/levels.json'));
const DAILY = JSON.parse(read('../../public/data/daily.json'));

test('English dictionaries: lowercase a–z, 3/4/5 letters, puzzle ⊂ common ⊂ valid', () => {
  for (const n of [3, 4, 5]) {
    const d = dict(n);
    assert.ok(d.valid.length > 900 && d.puzzle.length > 250, `en-${n}: ${d.valid.length} valid, ${d.puzzle.length} puzzle`);
    for (const w of d.valid) assert.match(w, new RegExp(`^[a-z]{${n}}$`));
    for (const w of d.puzzle) { assert.ok(d.validSet.has(w), w); assert.ok(d.familiarSet.has(w), w); }
    for (const w of d.familiarSet) assert.ok(d.validSet.has(w), w);
  }
});

test('no blocklisted (profanity / offensive) word in any English list, level or daily puzzle', () => {
  const block = new Set([...words('profanity-en.txt'), ...words('blocklist-en.txt')].filter((w) => /^[a-z]+$/.test(w)));
  assert.ok(block.size > 250, 'the committed profanity list is loaded');
  for (const n of [3, 4, 5]) {
    const d = dict(n);
    for (const w of d.valid) assert.ok(!block.has(w), `valid en-${n}: ${w}`);
    for (const w of d.familiarSet) assert.ok(!block.has(w), `common en-${n}: ${w}`);
    for (const l of LEVELS[`en-${n}`]) for (const w of l.path) assert.ok(!block.has(w), `level ${l.id}: ${w}`);
  }
  for (const [s, t, , p] of DAILY.days.en) for (const w of [s, t, ...String(p).split(' ')]) assert.ok(!block.has(w), `daily: ${w}`);
});

test('graph: neighbours differ by exactly one letter, are words, and the relation is symmetric', () => {
  const d = dict(4);
  const nb = neighbors(d, 'cold');
  for (const w of ['cord', 'bold', 'colt', 'cola']) if (d.validSet.has(w)) assert.ok(nb.includes(w), w);
  assert.ok(!nb.includes('cold') && !nb.includes('warm'));
  for (const w of d.puzzle.slice(0, 150)) {
    for (const x of neighbors(d, w)) {
      assert.equal(diffCount(w, x), 1, `${w}-${x}`);
      assert.ok(d.validSet.has(x));
      assert.ok(neighbors(d, x).includes(w), `symmetric ${w}-${x}`);
    }
  }
});

test('one-letter-change validation: case-insensitive, with the reason for every rejected move', () => {
  const d = dict(4);
  assert.deepEqual(checkMove(d, 'cold', 'CORD', ['cold']), { ok: true });
  assert.deepEqual(checkMove(d, 'COLD', 'cord', ['cold']), { ok: true });
  assert.equal(checkMove(d, 'cold', 'warm', ['cold']).reason, 'multi');
  assert.equal(checkMove(d, 'cold', 'colq', ['cold']).reason, 'notword');
  assert.equal(checkMove(d, 'cold', 'cold', ['cold']).reason, 'same');
  assert.equal(checkMove(d, 'cold', 'cor', ['cold']).reason, 'length');
  assert.equal(checkMove(d, 'cord', 'cold', ['cold', 'cord']).reason, 'repeat');
  assert.equal(checkMove(d, 'cold', '', ['cold']).reason, 'empty');
  assert.equal(norm('  WaRm '), 'warm');
  assert.equal(display('warm'), 'WARM'); // shown in capitals
});

test('BFS shortest path: exact on a hand-made graph, and agrees with BFS distances on the real dictionary', () => {
  const small = makeDict({ puzzle: ['cold', 'warm'], valid: ['cold', 'cord', 'card', 'ward', 'warm', 'wold', 'word', 'worm'], familiar: ['cord', 'card', 'ward', 'wold', 'word', 'worm'] });
  const p = shortestPath(small, 'cold', 'warm');
  assert.equal(p.length - 1, 4);
  assert.ok(legal(small, p) && p[0] === 'cold' && p.at(-1) === 'warm');
  assert.equal(shortestPath(makeDict({ puzzle: ['abc', 'xyz'], valid: ['abc', 'xyz'] }), 'abc', 'xyz'), null);

  const d = dict(4);
  const rng = rngFrom('en-bfs');
  for (let i = 0; i < 40; i++) {
    const a = d.puzzle[Math.floor(rng() * d.puzzle.length)], b = d.puzzle[Math.floor(rng() * d.puzzle.length)];
    const path = shortestPath(d, a, b);
    const dist = distances(d, a, { familiarOnly: true }).get(b);
    if (dist === undefined) { assert.equal(path, null); continue; }
    assert.equal(path.length - 1, dist, `${a}→${b}`);
    assert.ok(legal(d, path) && isCommonPath(d, path), `${a}→${b}: ${path}`);
  }
});

test('generated English puzzles: always solvable, minimum within the difficulty range, common-word solution', () => {
  for (const n of [3, 4, 5]) {
    const d = dict(n);
    for (const [key, { min, max }] of Object.entries(DIFFICULTY)) {
      if (n === 3 && key === 'hard') continue; // like Hebrew: no hard 3-letter puzzles
      const hi = n === 3 ? Math.min(max, 6) : max;
      const rng = rngFrom(`en-${n}-${key}`);
      for (let i = 0; i < 40; i++) {
        const p = generatePuzzle(d, { rng, minSteps: min, maxSteps: hi, tries: 300 });
        assert.ok(p, `en-${n} ${key}: no puzzle`);
        assert.ok(p.par >= min && p.par <= hi, `en-${n} ${key}: par ${p.par}`);
        assert.ok(d.puzzleSet.has(p.start) && d.puzzleSet.has(p.target));
        assert.equal(p.path.length - 1, p.par);
        assert.ok(legal(d, p.path) && isCommonPath(d, p.path), p.path.join(' '));
        assert.equal(distances(d, p.start).get(p.target), p.par, 'no shorter route through rare words');
      }
    }
  }
});

test('shipped English levels and daily puzzles: solvable, path = minimum, start / target are puzzle words', () => {
  for (const n of [3, 4, 5]) {
    const d = dict(n);
    const lv = LEVELS[`en-${n}`];
    assert.equal(lv.length, 40);
    for (const l of lv) {
      assert.ok(d.puzzleSet.has(l.start) && d.puzzleSet.has(l.target), `level ${l.id}`);
      assert.ok(legal(d, l.path) && l.path[0] === l.start && l.path.at(-1) === l.target);
      assert.equal(l.path.length - 1, l.par);
      assert.equal(shortestPath(d, l.start, l.target).length - 1, l.par, `en-${n} level ${l.id}`);
    }
  }
  const today = '2026-12-11';
  DAILY.days.en.forEach(([s, t, par, p], i) => {
    const date = new Date(Date.parse(DAILY.from) + i * 86400000).toISOString().slice(0, 10);
    const path = String(p).split(' ');
    const d = dict(s.length);
    assert.ok(legal(d, path) && path[0] === s && path.at(-1) === t, `daily ${date}`);
    assert.equal(path.length - 1, par);
    if (date > today) assert.ok(d.puzzleSet.has(s) && d.puzzleSet.has(t), `daily ${date}: ${s}→${t}`);
  });
});
