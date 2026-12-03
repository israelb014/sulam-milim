// Optional room registry in Supabase (tables sulam_*; migration in supabase/migrations). Fire-and-forget:
// the game never depends on it – rooms run on Realtime Broadcast + Presence. If the table is missing or
// unreachable, calls stop for the rest of the session.
import { SUPABASE_URL, SUPABASE_KEY } from '../config.js';
let off = false;
async function rest(path, body, prefer) {
  if (off || !SUPABASE_URL || navigator.webdriver) return null;
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json', Prefer: prefer || 'return=minimal' },
      body: JSON.stringify(body),
    });
    if (r.status === 404 || r.status === 401 || r.status === 403) off = true;
    return r.ok;
  } catch { return null; }
}
/** Room created / round played (no names, no player data – code, settings, player count, phase). */
export function registerRoom(code, settings, players, phase) {
  return rest('sulam_rooms?on_conflict=code', { code, settings, players, phase, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates,return=minimal');
}
/** Daily puzzle finished (anonymous: date, language, steps, minimum, seconds). */
export function reportDaily({ date, lang, steps, par, seconds, hints }) {
  return rest('sulam_daily_results', { day: date, lang, steps, par, seconds, hints });
}
