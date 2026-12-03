// Daily puzzle calendar (pure): identical for everyone on the same (local) date.
export const DAILY_FROM = '2026-12-01';
export const DAILY_DAYS = 800; // precomputed in public/data/daily.json; later dates are generated on the device (same seed)

const pad = (n) => String(n).padStart(2, '0');
/** YYYY-MM-DD of a Date in local time. */
export const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function parseKey(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); }
export function addDays(k, n) { const d = parseKey(typeof k === 'string' ? k : dateKey(k)); d.setDate(d.getDate() + n); return d; }
export const dayIndex = (k) => Math.round((parseKey(k) - parseKey(DAILY_FROM)) / 86400000);

/** Word length and move range of a date: the week mixes 3, 4 and 5 letters. */
export function dailyParams(k) {
  const wd = parseKey(k).getDay(); // 0 = Sunday
  const len = [4, 3, 4, 5, 4, 3, 5][wd];
  return len === 3 ? { len, min: 4, max: 5 } : { len, min: 4, max: 6 };
}

/** Streak after finishing `today`, given the last finished date and the previous streak. */
export function nextStreak(lastDate, streak, today) {
  if (lastDate === today) return streak;
  if (lastDate && dateKey(addDays(lastDate, 1)) === today) return (streak || 0) + 1;
  return 1;
}
/** Streak to show today (0 when a day was missed). */
export function currentStreak(lastDate, streak, today) {
  if (!lastDate) return 0;
  if (lastDate === today || dateKey(addDays(lastDate, 1)) === today) return streak || 0;
  return 0;
}
/** ms until local midnight. */
export function msToMidnight(now = new Date()) {
  const m = new Date(now); m.setHours(24, 0, 0, 0);
  return m - now;
}
