// Today's puzzle: from the precomputed calendar (public/data/daily.json) or, past its end, generated on the device
// with the same seed – identical for everyone either way.
import { loadJSON, loadDict } from './dict.js';
import { generatePuzzle, rngFrom } from './ladder.js';
import { dateKey, dayIndex, dailyParams, nextStreak, currentStreak } from './daily-core.js';
import { state, save } from './store.js';
import { reportDaily } from './registry.js';

export async function dailyPuzzle(lang, date = dateKey()) {
  const { len, min, max } = dailyParams(date);
  try {
    const cal = await loadJSON('daily');
    const i = dayIndex(date) - dayIndex(cal.from);
    const row = cal.days?.[lang]?.[i];
    if (row) return { date, len, start: row[0], target: row[1], par: row[2], path: row[3].split(' ') };
  } catch {}
  const dict = await loadDict(lang, len);
  const p = generatePuzzle(dict, { rng: rngFrom(`daily-${lang}-${date}`), minSteps: min, maxSteps: max, tries: 400 });
  return { date, len, ...p };
}

export function dailyInfo(lang, today = dateKey()) {
  const d = state.daily[lang] || {};
  return { streak: currentStreak(d.last, d.streak, today), best: d.best || 0, result: d.results?.[today] || null, last: d.last };
}

export function recordDaily(lang, date, result) {
  const d = (state.daily[lang] ||= { last: null, streak: 0, best: 0, results: {} });
  d.results ||= {};
  if (d.results[date]) return d; // one result per day (first finish counts)
  d.results[date] = result;
  if (result.won) {
    d.streak = nextStreak(d.last, d.streak, date);
    d.last = date;
    d.best = Math.max(d.best || 0, d.streak);
    // anonymous aggregate (date, language, steps, minimum, seconds, hints) – fire-and-forget
    reportDaily({ date, lang, steps: result.steps, par: result.par, seconds: Math.round((result.time || 0) / 1000), hints: result.hints || 0 });
  }
  // keep the last 120 days
  const keys = Object.keys(d.results).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - 120))) delete d.results[k];
  save();
  return d;
}
