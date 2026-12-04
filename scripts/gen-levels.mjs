// Generates the solo level maps (40 levels per language × word length) and the daily puzzles (deterministic by date).
// Output: public/data/levels.json, public/data/daily.json. Run: npm run levels  (npm run levels -- --fresh: from scratch)
// By default existing puzzles are KEPT (players' stars and today's daily stay attached to the same start/target):
// only their minimum and shown solution are recomputed over common words. A puzzle is replaced only when its start or
// target is no longer a puzzle word or no common-word route joins them.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseDict, generatePuzzle, rngFrom, shortestPath, isCommonPath } from '../src/lib/ladder.js';
import { dailyParams, DAILY_FROM, DAILY_DAYS, dateKey, addDays } from '../src/lib/daily-core.js';

const root = join(import.meta.dirname, '..');
const dicts = {};
const dict = (lang, n) => (dicts[`${lang}-${n}`] ||= parseDict(readFileSync(join(root, `public/dict/${lang}-${n}.txt`), 'utf8')));

export const LEVELS = 40;
const FRESH = process.argv.includes('--fresh');
const old = (f) => { const p = join(root, `public/data/${f}.json`); return !FRESH && existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null; };
const oldLevels = old('levels'), oldDaily = old('daily');
let kept = 0, replaced = 0;
const TODAY = process.env.SM_TODAY || dateKey(new Date());
/** An existing puzzle, re-solved over common words; null when it can't be kept. */
// …and only while it stays about as hard as it was (at most one move more, never past `max`)
function keep(d, start, target, oldPar, max, slack = 1, played = false) {
  const ok = (w) => (played ? d.validSet.has(w) : d.puzzleSet.has(w));
  if (!start || !ok(start) || !ok(target)) return null;
  const path = shortestPath(d, start, target);
  if (!path || path.length < 2) return null;
  const par = path.length - 1;
  return par <= oldPar + slack && par <= max ? { start, target, par, path } : null;
}
/** Target minimum moves of level i (0-based) for a word length: a slow climb from 3 moves to the hardest. */
export function levelSteps(n, i) {
  const max = n === 3 ? 6 : 9;
  const span = max - 3;
  return 3 + Math.floor((i / LEVELS) * (span + 1));
}

const levels = {};
for (const lang of ['he', 'en']) {
  for (const n of [3, 4, 5]) {
    const d = dict(lang, n);
    const rng = rngFrom(`levels-${lang}-${n}`);
    const used = new Set();
    const list = [];
    const prev = oldLevels?.[`${lang}-${n}`] || [];
    const taken = new Set(prev.flatMap((l) => [l.start, l.target]));
    for (let i = 0; i < LEVELS; i++) {
      const steps = levelSteps(n, i);
      let p = keep(d, prev[i]?.start, prev[i]?.target, prev[i]?.par, n === 3 ? 6 : 9, i < 5 ? 0 : 1); // the first levels stay 3 moves
      if (p) { kept++; used.add(p.start); used.add(p.target); list.push({ id: i + 1, ...p }); continue; }
      if (prev[i]) replaced++;
      for (const w of taken) used.add(w); // a replacement never reuses another level's words
      const top = 120 + i * 60; // the first levels use only the most common words
      for (let s = steps; !p && s >= 3; s--) p = generatePuzzle(d, { rng, minSteps: s, maxSteps: s, exclude: used, tries: 400, top });
      for (let s = steps; !p && s >= 3; s--) p = generatePuzzle(d, { rng, minSteps: s, maxSteps: s, exclude: used, tries: 400 });
      if (!p) throw new Error(`no level ${lang}-${n} #${i + 1}`);
      used.add(p.start); used.add(p.target);
      list.push({ id: i + 1, start: p.start, target: p.target, par: p.par, path: p.path });
    }
    levels[`${lang}-${n}`] = list;
    console.log(lang, n, list.map((l) => l.par).join(''));
  }
}

const daily = { from: DAILY_FROM, days: {} };
for (const lang of ['he', 'en']) {
  const recent = [];
  daily.days[lang] = [];
  for (let k = 0; k < DAILY_DAYS; k++) {
    const date = dateKey(addDays(DAILY_FROM, k));
    const { len, min, max } = dailyParams(date);
    const d = dict(lang, len);
    const rng = rngFrom(`daily-${lang}-${date}`);
    const row = oldDaily?.days?.[lang]?.[k];
    // days already played (up to the day of this run) keep their words whatever their new minimum, so nobody's puzzle
    // changes under them; later days follow the usual "about as hard" rule
    const kp = row && keep(d, row[0], row[1], row[2], date <= TODAY ? 99 : max, date <= TODAY ? 99 : 1, date <= TODAY);
    if (kp) { kept++; recent.push(kp.start, kp.target); if (recent.length > 120) recent.splice(0, 2); daily.days[lang].push([kp.start, kp.target, kp.par, kp.path.join(' ')]); continue; }
    if (row) replaced++;
    const p = generatePuzzle(d, { rng, minSteps: min, maxSteps: max, exclude: new Set(recent), tries: 400 })
      || generatePuzzle(d, { rng, minSteps: min, maxSteps: max, tries: 400 });
    if (!p) throw new Error(`no daily ${lang} ${date}`);
    recent.push(p.start, p.target); if (recent.length > 120) recent.splice(0, 2);
    daily.days[lang].push([p.start, p.target, p.par, p.path.join(' ')]);
  }
}

// sanity: every stored solution is a shortest route over common words only
for (const [k, list] of Object.entries(levels)) {
  const [lang, n] = k.split('-');
  for (const l of list) {
    if (shortestPath(dict(lang, +n), l.start, l.target).length - 1 !== l.par) throw new Error(`par mismatch ${k} ${l.id}`);
    if (!isCommonPath(dict(lang, +n), l.path)) throw new Error(`rare word in ${k} ${l.id}: ${l.path.join(' ')}`);
  }
}
for (const lang of Object.keys(daily.days)) daily.days[lang].forEach((r, k) => {
  const d = dict(lang, r[0].length);
  if (!isCommonPath(d, r[3].split(' '), { ends: false })) throw new Error(`rare word in daily ${lang} #${k}: ${r[3]}`);
});
console.log(`kept ${kept} puzzles (re-solved over common words), replaced ${replaced}`);

writeFileSync(join(root, 'public/data/levels.json'), JSON.stringify(levels));
writeFileSync(join(root, 'public/data/daily.json'), JSON.stringify(daily));
console.log('levels + daily written');
