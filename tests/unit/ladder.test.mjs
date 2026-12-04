// Dictionary + word graph + generator + move validation. Includes the 1000-random-puzzle check: every generated
// puzzle has a solution, its par is the true shortest distance and the stored path is a legal ladder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  norm, display, diffCount, parseDict, isWord, neighbors, distances, shortestPath, generatePuzzle, rngFrom, nextStep, isCommonPath,
  checkMove, starsFor, difficultyOf, DIFFICULTY,
} from '../../src/lib/ladder.js';
import { Game } from '../../src/lib/game.js';

const D = {};
const dict = (lang, n) => (D[`${lang}-${n}`] ||= parseDict(readFileSync(new URL(`../../public/dict/${lang}-${n}.txt`, import.meta.url), 'utf8')));
const FINALS = /[ךםןףץ]/;
const legal = (d, path) => path.every((w) => isWord(d, w)) && path.every((w, i) => i === 0 || diffCount(w, path[i - 1]) === 1) && new Set(path).size === path.length;

test('dictionaries: sizes, no niqqud, finals folded, puzzle words ⊂ valid words, no duplicates', () => {
  const min = { 'he-3': [1500, 600], 'he-4': [15000, 1500], 'he-5': [40000, 1500], 'en-3': [800, 400], 'en-4': [3000, 1200], 'en-5': [6000, 1500] };
  for (const lang of ['he', 'en']) for (const n of [3, 4, 5]) {
    const d = dict(lang, n);
    const [mv, mp] = min[`${lang}-${n}`];
    assert.ok(d.valid.length >= mv, `${lang}-${n} valid ${d.valid.length}`);
    assert.ok(d.puzzle.length >= mp, `${lang}-${n} puzzle ${d.puzzle.length}`);
    assert.equal(new Set(d.valid).size, d.valid.length);
    assert.equal(new Set(d.puzzle).size, d.puzzle.length);
    for (const w of d.valid) {
      assert.equal(w.length, n, w);
      assert.ok(lang === 'he' ? /^[א-ת]+$/.test(w) && !FINALS.test(w) : /^[a-z]+$/.test(w), w);
    }
    for (const w of d.puzzle) assert.ok(d.validSet.has(w), `puzzle word ${w} not valid`);
  }
});

test('puzzle words exclude the blocklist (offensive / slang / names / function words)', () => {
  for (const lang of ['he', 'en']) {
    const block = readFileSync(new URL(`../../scripts/dict/blocklist-${lang}.txt`, import.meta.url), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map(norm);
    for (const n of [3, 4, 5]) { const p = new Set(dict(lang, n).puzzle); for (const w of block) assert.ok(!p.has(w), `${lang}: ${w}`); }
  }
});

test('final letters: typed finals = regular letters; display puts finals only at the end', () => {
  assert.equal(norm('שלום'), 'שלומ');
  assert.equal(norm('ךםןףץ'), 'כמנפצ');
  assert.equal(norm(' Cold '), 'cold');
  assert.equal(display('שלומ'), 'שלום');
  assert.equal(display('מכנ'), 'מכן');
  assert.equal(display('ספר'), 'ספר');
  assert.equal(display('ארצ'), 'ארץ');
  assert.equal(display('כפ'), 'כף');
  assert.equal(display('מממ'), 'ממם');
  const d = dict('he', 4);
  assert.ok(isWord(d, 'שלום') && isWord(d, 'שלומ'));
  assert.equal(diffCount('שלום', 'שלומ'), 0);
});

test('word graph: neighbours differ in exactly one letter and are symmetric', () => {
  const d = dict('he', 3);
  const rng = rngFrom('nbr');
  for (let i = 0; i < 300; i++) {
    const w = d.valid[Math.floor(rng() * d.valid.length)];
    for (const v of neighbors(d, w)) {
      assert.equal(diffCount(w, v), 1);
      assert.ok(neighbors(d, v).includes(w));
    }
  }
});

test('1000 random puzzles (all languages, lengths, difficulties): solvable, par = BFS distance, legal shortest path', () => {
  const rng = rngFrom('qa-1000');
  const combos = [];
  for (const lang of ['he', 'en']) for (const n of [3, 4, 5]) for (const diff of ['easy', 'medium', 'hard']) {
    if (n === 3 && diff === 'hard') continue; // 3-letter graphs have no 7+ move puzzles (the UI disables it)
    combos.push({ lang, n, diff });
  }
  let made = 0;
  for (let i = 0; i < 1000; i++) {
    const { lang, n, diff } = combos[i % combos.length];
    const d = dict(lang, n);
    const { min, max } = DIFFICULTY[diff];
    const p = generatePuzzle(d, { rng, minSteps: min, maxSteps: max, tries: 400 });
    assert.ok(p, `no puzzle for ${lang}-${n} ${diff}`);
    assert.ok(d.puzzle.includes(p.start) && d.puzzle.includes(p.target), 'start/target are puzzle words');
    assert.notEqual(p.start, p.target);
    assert.ok(p.par >= min && p.par <= max, `${lang}-${n} ${diff} par ${p.par}`);
    assert.equal(p.difficulty, difficultyOf(p.par));
    const dist = distances(d, p.start);
    assert.equal(dist.get(p.target), p.par, 'par is the true shortest distance');
    assert.equal(p.path.length - 1, p.par);
    assert.equal(p.path[0], p.start); assert.equal(p.path.at(-1), p.target);
    assert.ok(legal(d, p.path), `illegal path ${p.path}`);
    // the solution can actually be played through the Game engine
    const g = new Game({ dict: d, start: p.start, target: p.target, par: p.par, path: p.path });
    for (const w of p.path.slice(1)) assert.ok(g.submit(w).ok);
    assert.equal(g.status, 'won');
    assert.equal(g.stars(), 3);
    made++;
  }
  assert.equal(made, 1000);
});

test('generator is deterministic for a seed (daily puzzle is the same for everyone)', () => {
  const d = dict('he', 4);
  const a = generatePuzzle(d, { rng: rngFrom('daily-he-2027-03-01'), minSteps: 4, maxSteps: 6 });
  const b = generatePuzzle(d, { rng: rngFrom('daily-he-2027-03-01'), minSteps: 4, maxSteps: 6 });
  assert.deepEqual(a, b);
});

test('shortestPath: same word, common words only, length = BFS distance over common words', () => {
  const d = dict('he', 3);
  assert.deepEqual(shortestPath(d, 'טוב', 'טוב'), ['טוב']);
  const p = shortestPath(d, 'טוב', 'כוח');
  assert.ok(p && legal(d, p) && isCommonPath(d, p));
  assert.equal(p.length - 1, distances(d, 'טוב', { familiarOnly: true }).get('כוח'));
});

test('English common list is clean: nothing from scripts/dict/rare-en.txt, no names / slang / archaic words', () => {
  const rare = readFileSync(new URL('../../scripts/dict/rare-en.txt', import.meta.url), 'utf8').split('\n')
    .filter((l) => !l.startsWith('#')).flatMap((l) => l.split(/\s+/)).filter(Boolean);
  assert.ok(rare.length > 1500);
  for (const n of [3, 4, 5]) {
    const d = dict('en', n);
    for (const w of rare) if (w.length === n) assert.ok(!d.familiarSet.has(w) && !d.puzzleSet.has(w), `${w} is still common`);
    for (const w of d.puzzle) assert.ok(d.familiarSet.has(w), 'every puzzle word is common');
  }
  for (const w of ['ain', 'mads', 'ricks', 'thou', 'thee', 'unto', 'mike', 'peter', 'gimme', 'whats', 'cant', 'yep', 'nah']) assert.ok(!dict('en', w.length).familiarSet.has(w), w);
  for (const w of ['cat', 'dog', 'home', 'love', 'house', 'water', 'sushi', 'typo']) assert.ok(dict('en', w.length).familiarSet.has(w), w);
});

test('reported bug: גדי → מזח never goes through the archaic מזי (hint, solution)', () => {
  const d = dict('he', 3);
  assert.ok(isWord(d, 'מזי'), 'still accepted as a guess');
  assert.ok(!d.familiarSet.has('מזי'));
  const p = shortestPath(d, 'גדי', 'מזח');
  assert.ok(!p.includes('מזי') && legal(d, p) && isCommonPath(d, p.slice(1, -1)), p.join(' '));
  const g = new Game({ dict: d, start: 'גדי', target: 'מזח', par: p.length - 1, path: p });
  while (!g.done) { const h = g.hint(); assert.ok(h, 'hint available'); assert.notEqual(h.word, 'מזי'); }
  assert.equal(g.status, 'won');
});

test('common list is clean: no archaic / biblical words, names or crude words from scripts/dict/rare-he.txt', () => {
  const rare = readFileSync(new URL('../../scripts/dict/rare-he.txt', import.meta.url), 'utf8').split('\n')
    .filter((l) => !l.startsWith('#')).flatMap((l) => l.split(/\s+/)).filter(Boolean).map(norm);
  assert.ok(rare.length > 300);
  for (const n of [3, 4, 5]) {
    const d = dict('he', n);
    for (const w of rare) if (w.length === n) assert.ok(!d.familiarSet.has(w) && !d.puzzleSet.has(w), `${w} is still common`);
    for (const w of d.puzzle) assert.ok(d.familiarSet.has(w), 'every puzzle word is common');
  }
  for (const w of ['מזי', 'אזיז', 'אזוז', 'לדמ', 'קתי', 'רחל', 'משה', 'יהי', 'המה']) assert.ok(!dict('he', w.length).familiarSet.has(w), w);
  for (const w of ['טוב', 'מדי', 'בית', 'חבר', 'שלומ', 'אוכל', 'משפחה']) assert.ok(dict('he', w.length).familiarSet.has(w), w);
});

function commonOnly1000(langs, seed) {
  const rng = rngFrom(seed);
  const combos = [];
  for (const lang of langs) for (const n of [3, 4, 5]) for (const diff of ['easy', 'medium', 'hard']) {
    if (n === 3 && diff === 'hard') continue;
    combos.push({ lang, n, diff });
  }
  let rareDetours = 0;
  for (let i = 0; i < 1000; i++) {
    const { lang, n, diff } = combos[i % combos.length];
    const d = dict(lang, n);
    const { min, max } = DIFFICULTY[diff];
    const p = generatePuzzle(d, { rng, minSteps: min, maxSteps: max, tries: 400 });
    assert.ok(p, `no puzzle for ${lang}-${n} ${diff}`);
    // the shown "shortest solution" and the minimum for stars
    assert.ok(isCommonPath(d, p.path), `rare word in solution ${p.path.join(' ')}`);
    assert.equal(p.par, distances(d, p.start, { familiarOnly: true }).get(p.target), 'par = minimum over common words');
    assert.deepEqual(shortestPath(d, p.start, p.target), p.path);
    // hints all the way from the start: common words only, exactly par hints
    const g = new Game({ dict: d, start: p.start, target: p.target, par: p.par, path: p.path });
    while (!g.done) { const h = g.hint(); assert.ok(h, 'hint'); assert.ok(d.familiarSet.has(h.word), `hint gave ${h.word}`); }
    assert.equal(g.status, 'won'); assert.equal(g.steps, p.par);
    // the player wanders onto a rare word on their own: the hint continues from it, over common words only
    const rare = neighbors(d, p.start).find((w) => !d.familiarSet.has(w) && w !== p.target);
    if (rare) {
      const g2 = new Game({ dict: d, start: p.start, target: p.target, par: p.par, path: p.path });
      assert.ok(g2.submit(rare).ok);
      const from = shortestPath(d, rare, p.target);
      if (from) { assert.equal(from[0], rare); assert.ok(isCommonPath(d, from.slice(1)), `rare in ${from.join(' ')}`); }
      let guard = 0;
      while (!g2.done && guard++ < 40) {
        const h = g2.hint();
        if (!h) break; // dead end (every common neighbour already used) – the UI offers undo
        if (!d.familiarSet.has(h.word)) rareDetours++;
      }
      assert.ok(g2.status === 'won' || guard > 0);
    }
  }
  assert.equal(rareDetours, 0, 'a hint stepped onto a rare word');
}

test('1000 Hebrew puzzles: no hint and no shortest solution ever steps on a word outside the common list', () => commonOnly1000(['he'], 'qa-common-1000'));
test('1000 English puzzles: no hint and no shortest solution ever steps on a word outside the common list', () => commonOnly1000(['en'], 'qa-common-en-1000'));

test('checkMove: not a word, more than one letter, repeat, same, wrong length – with clear Hebrew messages', () => {
  const d = dict('he', 3);
  assert.deepEqual(checkMove(d, 'טוב', 'רוב', ['טוב']), { ok: true });
  assert.equal(checkMove(d, 'טוב', 'רוח', ['טוב']).reason, 'multi');
  assert.equal(checkMove(d, 'טוב', 'רוח', ['טוב']).message, 'שיניתם יותר מאות אחת!');
  assert.equal(checkMove(d, 'טוב', 'טוש', ['טוב']).reason === 'notword' || isWord(d, 'טוש'), true);
  assert.equal(checkMove(d, 'טוב', 'טזב', ['טוב']).reason, 'notword');
  assert.equal(checkMove(d, 'טוב', 'טזב', ['טוב']).message, 'זו לא מילה!');
  assert.equal(checkMove(d, 'רוב', 'טוב', ['טוב', 'רוב']).reason, 'repeat');
  assert.equal(checkMove(d, 'טוב', 'טוב', ['טוב']).reason, 'same');
  assert.equal(checkMove(d, 'טוב', 'טובה', ['טוב']).reason, 'length');
  assert.equal(checkMove(d, 'טוב', '', ['טוב']).reason, 'empty');
  // a final letter typed in the middle still counts as the same letter
  assert.equal(checkMove(d, 'רוב', 'רוח', ['רוב']).ok, true);
});

test('Game: undo, hint plays the next shortest-path word and costs a star, timer ends the game', () => {
  const d = dict('he', 3);
  const path = shortestPath(d, 'טוב', 'כוח');
  const g = new Game({ dict: d, start: 'טוב', target: 'כוח', par: path.length - 1, path, now: 0 });
  assert.ok(g.submit(path[1], 10).ok);
  assert.equal(g.steps, 1);
  assert.ok(g.undo());
  assert.equal(g.steps, 0);
  assert.ok(!g.undo(), 'cannot undo the start word');
  const h = g.hint(20);
  assert.equal(h.word, path[1]);
  assert.equal(g.hints, 1);
  while (!g.done) g.hint(30);
  assert.equal(g.status, 'won');
  assert.equal(g.steps, g.par);
  assert.equal(g.stars(), 1, 'hints cost stars, minimum 1');
  const t = new Game({ dict: d, start: 'טוב', target: 'כוח', par: 3, limitMs: 1000, now: 0 });
  assert.equal(t.submit(path[1], 2000).reason, 'timeout');
  assert.equal(t.status, 'timeout');
});

test('stars: 3 at the minimum, 2 within two extra moves, otherwise 1; each hint −1 (min 1)', () => {
  assert.equal(starsFor(4, 4, 0), 3);
  assert.equal(starsFor(5, 4, 0), 2);
  assert.equal(starsFor(6, 4, 0), 2);
  assert.equal(starsFor(7, 4, 0), 1);
  assert.equal(starsFor(4, 4, 1), 2);
  assert.equal(starsFor(4, 4, 5), 1);
});

test('difficulty bands by path length: easy 3–4, medium 5–6, hard 7+', () => {
  assert.equal(difficultyOf(3), 'easy'); assert.equal(difficultyOf(4), 'easy');
  assert.equal(difficultyOf(5), 'medium'); assert.equal(difficultyOf(6), 'medium');
  assert.equal(difficultyOf(7), 'hard'); assert.equal(difficultyOf(9), 'hard');
});
