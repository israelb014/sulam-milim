// UI language: Hebrew (RTL, default) or English (LTR). One setting (state.settings.lang) drives both the words and
// the interface; inside a room the room's language wins for everyone in it until they leave.
import he from '../i18n/he.js';
import en from '../i18n/en.js';
import { state } from './store.js';
import { ctx } from '../app.js';

const DICTS = { he, en };
const ok = (l) => (l === 'en' || l === 'he' ? l : null);

/** The language the interface shows right now. */
export function uiLang() {
  return ok(ctx.room?.state?.settings?.lang) || (state.settings.lang === 'en' ? 'en' : 'he');
}
export const isRtl = () => uiLang() === 'he';

/** Translate `key`; `vars` fill {placeholders} or are passed to function values. */
export function t(key, vars = {}) {
  const v = DICTS[uiLang()][key] ?? he[key];
  if (v === undefined) return key;
  if (typeof v === 'function') return v(vars);
  return v.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}

/** Put <html lang/dir> and the page title in step with the interface language. */
export function applyLang() {
  const l = uiLang();
  const h = document.documentElement;
  if (h.lang !== l) h.lang = l;
  const dir = l === 'he' ? 'rtl' : 'ltr';
  if (h.dir !== dir) h.dir = dir;
  const title = t('app.title');
  if (document.title !== title) document.title = title;
  return l;
}
