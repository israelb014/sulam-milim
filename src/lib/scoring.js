// Room scoring (pure, unit tested).
//   finished: 100 base
//           + steps bonus 60 at the minimum, −20 per extra step (≥ 0)
//           + speed bonus: with a timer 40 × remaining share of the time; without one by finishing order 40/30/20/10/5
//           − 15 per hint; never below 10 for a finished ladder
//   not finished: 0
export const BASE = 100, STEP_BONUS = 60, STEP_PENALTY = 20, SPEED_MAX = 40, HINT_COST = 15, ORDER_BONUS = [40, 30, 20, 10, 5];

export function scoreRound({ rows, par, limitMs = 0 }) {
  const finished = rows.filter((r) => r.status === 'finished').sort((a, b) => a.elapsed - b.elapsed);
  const order = new Map(finished.map((r, i) => [r.id, i]));
  return rows.map((r) => {
    if (r.status !== 'finished') return { ...r, points: 0, bonus: { steps: 0, speed: 0, hints: 0 } };
    const steps = Math.max(0, STEP_BONUS - STEP_PENALTY * Math.max(0, r.steps - par));
    const speed = limitMs ? Math.round(SPEED_MAX * Math.max(0, Math.min(1, (limitMs - r.elapsed) / limitMs))) : (ORDER_BONUS[order.get(r.id)] ?? 0);
    const hints = HINT_COST * (r.hints || 0);
    return { ...r, points: Math.max(10, BASE + steps + speed - hints), bonus: { steps, speed, hints } };
  });
}

/** Rank rows: points desc, then finished first, fewer steps, faster. Adds `rank` (ties share a rank). */
export function rankRows(rows) {
  const s = [...rows].sort((a, b) => b.points - a.points || (a.status === 'finished' ? 0 : 1) - (b.status === 'finished' ? 0 : 1) || a.steps - b.steps || a.elapsed - b.elapsed);
  let rank = 0, prev = null;
  return s.map((r, i) => { if (!prev || r.points !== prev.points || r.status !== prev.status || r.steps !== prev.steps || r.elapsed !== prev.elapsed) rank = i + 1; prev = r; return { ...r, rank }; });
}

/** Cumulative table: totals {pid: points} + this round's rows → sorted standings. */
export function standings(totals, players) {
  return [...players].map((p) => ({ ...p, total: totals[p.id] || 0 })).sort((a, b) => b.total - a.total || String(a.name).localeCompare(String(b.name), 'he'));
}
