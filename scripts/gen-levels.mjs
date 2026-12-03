// Generates the solo level maps (40 levels per language × word length) and the daily puzzles (deterministic by date).
// Output: public/data/levels.json, public/data/daily.json. Run: npm run levels
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseDict, generatePuzzle, rngFrom, shortestPath } from '../src/lib/ladder.js';
import { dailyParams, DAILY_FROM, DAILY_DAYS, dateKey, addDays } from '../src/lib/daily-core.js';

const root = join(import.meta.dirname, '..');
const dicts = {};
const dict = (lang, n) => (dicts[`${lang}-${n}`] ||= parseDict(readFileSync(join(root, `public/dict/${lang}-${n}.txt`), 'utf8')));

export const LEVELS = 40;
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
    for (let i = 0; i < LEVELS; i++) {
      const steps = levelSteps(n, i);
      let p = null;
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
    const p = generatePuzzle(d, { rng, minSteps: min, maxSteps: max, exclude: new Set(recent), tries: 400 })
      || generatePuzzle(d, { rng, minSteps: min, maxSteps: max, tries: 400 });
    if (!p) throw new Error(`no daily ${lang} ${date}`);
    recent.push(p.start, p.target); if (recent.length > 120) recent.splice(0, 2);
    daily.days[lang].push([p.start, p.target, p.par, p.path.join(' ')]);
  }
}

// sanity: every stored solution is a real shortest path
for (const [k, list] of Object.entries(levels)) {
  const [lang, n] = k.split('-');
  for (const l of list) if (shortestPath(dict(lang, +n), l.start, l.target).length - 1 !== l.par) throw new Error(`par mismatch ${k} ${l.id}`);
}

writeFileSync(join(root, 'public/data/levels.json'), JSON.stringify(levels));
writeFileSync(join(root, 'public/data/daily.json'), JSON.stringify(daily));
console.log('levels + daily written');
