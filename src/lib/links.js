// Share links. Pure module (no DOM / Capacitor imports) so it is unit-testable in Node.
//
// Short links live on https://ib-fix.com/sulam (PHP folder `ibfix-sulam/` in this repo). They are switched on at build
// time with VITE_SHORT_LINKS=1 – the Pages workflow sets it only after checking that ib-fix.com/sulam/{code} really
// redirects to the game. Until then every share uses the GitHub Pages addresses, so sharing always works.
import { SITE_URL } from '../config.js';

export const SHORT_BASE = 'https://ib-fix.com/sulam';
export const DOWNLOAD_URL = `${SITE_URL}download/`;
export const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I / O (look like 1 / 0)
export const CODE_RE = /^[A-HJ-NP-Z]{4}$/;

const env = (() => { try { return import.meta.env || {}; } catch { return {}; } })();
export const shortLinksOn = (flag = env.VITE_SHORT_LINKS) => flag === '1' || flag === 'true' || flag === true;

/** Normalise user input to a room code (upper case, only allowed letters) – or '' if it cannot be one. */
export function cleanCode(s) {
  const c = String(s ?? '').toUpperCase().replace(/[^A-Z]/g, '').replace(/[IO]/g, '').slice(0, 4);
  return c;
}

/** Link for "share the game" / results. */
export const gameLink = (short = shortLinksOn()) => (short ? SHORT_BASE : SITE_URL);
/** Invite link into a room. */
export const roomLink = (code, short = shortLinksOn()) => (short ? `${SHORT_BASE}/${code}` : `${SITE_URL}?room=${code}`);

export const gameMessage = (short, lang = 'he') => (lang === 'en'
  ? `I found an addictive game: Word Ladder – change one letter at a time and climb from word to word to the target. Daily puzzle, levels and multiplayer with friends – in English or Hebrew, free 👉 ${gameLink(short)}`
  : `גיליתי משחק ממכר: סולם מילים – מחליפים אות אחת בכל צעד ומטפסים ממילה למילה עד המטרה. חידה יומית, שלבים, ומשחק עם חברים – בעברית ובחינם 👉 ${gameLink(short)}`);
export const roomMessage = (nickname, code, short, lang = 'he') => (lang === 'en'
  ? `${nickname || 'A friend'} invites you to play Word Ladder! Room code: ${code} – tap to join 👉 ${roomLink(code, short)}`
  : `${nickname || 'חבר/ה'} מזמין/ה אותך לשחק סולם מילים! קוד החדר: ${code} – לחצו להצטרפות 👉 ${roomLink(code, short)}`);

/**
 * Room code from a link that opened the app (Android App Link / deep link), or null.
 * https://ib-fix.com/sulam/ABCD · https://israelb014.github.io/sulam-milim/?room=ABCD
 */
export function roomFromUrl(url) {
  let u;
  try { u = new URL(url); } catch { return null; }
  if (u.protocol !== 'https:') return null;
  if (u.hostname === 'ib-fix.com' || u.hostname === 'www.ib-fix.com') {
    const m = /^\/sulam\/([A-Za-z]{4})\/?$/.exec(u.pathname);
    const c = m ? m[1].toUpperCase() : null;
    return c && CODE_RE.test(c) ? c : null;
  }
  const c = (u.searchParams.get('room') || '').toUpperCase();
  return CODE_RE.test(c) ? c : null;
}

/** Ready-made share targets. `text` already contains the link; `link` is passed separately where the target wants it. */
export function shareTargets({ text, link, subject = 'סולם מילים' }) {
  const withoutLink = text.replace(link, '').replace(/\s*👉\s*$/, '').trim();
  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(text)}`,
    telegram: `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(withoutLink)}`,
    email: `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`,
  };
}
