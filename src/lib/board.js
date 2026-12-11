// Shared visual pieces: word tiles, the wooden ladder and the in-app keyboard.
import { esc } from './dom.js';
import { displayLetter, norm } from './ladder.js';
import { icon } from './icons.js';
import { t } from './i18n.js';

/** Wooden letter tiles of a word. `changed` = index of the letter that changed from the previous word. */
export function tiles(word, { changed = -1, cls = '', size = '' } = {}) {
  const w = norm(word);
  const n = w.length;
  return `<span class="tiles ${size} ${cls}" dir="${/[a-z]/.test(w) ? 'ltr' : 'rtl'}">${[...w].map((ch, i) => `<span class="tile ${i === changed ? 'chg' : ''}">${esc(displayLetter(ch, i, n))}</span>`).join('')}</span>`;
}

export function changedIndex(prev, word) {
  if (!prev || !word || prev.length !== word.length) return -1;
  for (let i = 0; i < word.length; i++) if (prev[i] !== word[i]) return i;
  return -1;
}

/**
 * A ladder of words: index 0 = bottom (start). Rendered top-down (newest on top), each rung numbered by its step.
 * opts.hinted = set of indexes that came from a hint; opts.top = extra HTML for the top rung (the typing row).
 */
export function ladderHtml(words, { hinted = [], top = '', cls = '', labelStart = t('bd.start'), compact = false, mark = null } = {}) {
  const rows = [];
  for (let i = words.length - 1; i >= 0; i--) {
    const isStart = i === 0;
    rows.push(`<div class="rung ${isStart ? 'start' : ''} ${hinted.includes(i) ? 'hinted' : ''} ${mark && mark(i) ? mark(i) : ''}" data-i="${i}">
      <span class="rung-n">${isStart ? (compact ? '' : `<small>${labelStart}</small>`) : i}</span>
      ${tiles(words[i], { changed: changedIndex(words[i - 1], words[i]) })}
      ${hinted.includes(i) ? `<span class="rung-hint" title="${t('bd.hint')}">${icon('bulb', { size: 16 })}</span>` : '<span class="rung-hint"></span>'}
    </div>`);
  }
  return `<div class="ladder ${compact ? 'compact' : ''} ${cls}"><span class="rail r1"></span><span class="rail r2"></span>${top}${rows.join('')}</div>`;
}

// Keyboards: Hebrew (standard Israeli layout without final letters – they are added automatically) and English.
export const LAYOUT = {
  he: [['ק', 'ר', 'א', 'ט', 'ו', 'פ'], ['ש', 'ד', 'ג', 'כ', 'ע', 'י', 'ח', 'ל'], ['ז', 'ס', 'ב', 'ה', 'נ', 'מ', 'צ', 'ת']],
  en: [['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'], ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'], ['z', 'x', 'c', 'v', 'b', 'n', 'm']],
};
/** Physical keyboard with an English layout while playing in Hebrew: same key positions as the Israeli layout. */
export const QWERTY_TO_HE = { e: 'ק', r: 'ר', t: 'א', y: 'ט', u: 'ו', i: 'נ', o: 'מ', p: 'פ', a: 'ש', s: 'ד', d: 'ג', f: 'כ', g: 'ע', h: 'י', j: 'ח', k: 'ל', l: 'כ', ';': 'פ', z: 'ז', x: 'ס', c: 'ב', v: 'ה', b: 'נ', n: 'מ', m: 'צ', ',': 'ת', '.': 'צ' };

export function keyboardHtml(lang) {
  const L = LAYOUT[lang] || LAYOUT.he;
  const key = (k) => `<button class="key" data-k="${k}" aria-label="${k}">${lang === 'he' ? k : k.toUpperCase()}</button>`;
  return `<div class="kbd kbd-${lang}" role="group" aria-label="${t('bd.keyboard')}">
    <div class="krow">${L[0].map(key).join('')}<button class="key wide del" data-k="del" aria-label="${t('bd.del')}">${icon('backspace', { size: 24 })}</button>${lang === 'he' ? `<button class="key wide ok" data-k="ok" aria-label="${t('bd.enter')}">${icon('enter', { size: 24 })}</button>` : ''}</div>
    <div class="krow">${L[1].map(key).join('')}</div>
    <div class="krow">${L[2].map(key).join('')}${lang === 'en' ? `<button class="key wide ok" data-k="ok" aria-label="${t('bd.enter')}">${icon('enter', { size: 24 })}</button>` : ''}</div>
  </div>`;
}

/** Map a physical key event to a letter of `lang`, 'del', 'ok' or null. */
export function keyFromEvent(e, lang) {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  if (e.key === 'Backspace') return 'del';
  if (e.key === 'Enter') return 'ok';
  const k = (e.key || '').toLowerCase();
  if (lang === 'he') {
    if (/^[א-ת]$/.test(k)) return norm(k);
    if (QWERTY_TO_HE[k]) return QWERTY_TO_HE[k];
    return null;
  }
  return /^[a-z]$/.test(k) ? k : null;
}

/** The game logo: a wooden ladder holding the tiles "סולם" / "מילים" (English: WORD / LADDER). */
export function logoHtml(lang = 'he') {
  const row = (s) => [...s].map((c, i) => `<span class="tile" style="--d:${i * 70}ms">${c}</span>`).join('');
  return `<div class="logo"><span class="rail r1"></span><span class="rail r2"></span>
    <div class="logo-row">${row(lang === 'en' ? 'WORD' : 'סולם')}</div><div class="logo-row">${row(lang === 'en' ? 'LADDER' : 'מילים')}</div></div>`;
}
