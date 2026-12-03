import { icon, stars } from '../lib/icons.js';
import { appBar } from '../lib/ui.js';
import { go, back } from '../lib/router.js';
import { state, save, lang } from '../lib/store.js';
import { loadJSON } from '../lib/dict.js';
import { play } from '../lib/sound.js';

export const LEVEL_COUNT = 40;
export const progressOf = (L, n) => state.progress[`${L}-${n}`] || {};
export const starsTotal = (L, n) => Object.values(progressOf(L, n)).reduce((a, b) => a + (Number(b) || 0), 0);
export const doneCount = (L, n) => Object.keys(progressOf(L, n)).length;
export const unlocked = (L, n, id) => id === 1 || !!progressOf(L, n)[id - 1];

export default async function levels(app, q) {
  const L = lang();
  const n = [3, 4, 5].includes(Number(q.len)) ? Number(q.len) : Number(state.lastLen) || 4;
  const all = await loadJSON('levels');
  const list = all[`${L}-${n}`] || [];
  const prog = progressOf(L, n);
  const current = list.find((l) => !prog[l.id])?.id || list.length;

  app.innerHTML = `
  <main class="screen levels">
    ${appBar({ title: 'בחר רמה' })}
    <div class="len-cards" role="tablist">
      ${[3, 4, 5].map((k) => `<button class="len-card ${k === n ? 'on' : ''}" role="tab" aria-selected="${k === n}" data-len="${k}">
        <b class="len-n">${k}</b><span class="len-t">${k} אותיות</span>
        <span class="len-stars">${icon('star', { size: 14 })} ${starsTotal(L, k)}</span>
        <span class="len-prog ltr">${doneCount(L, k)}/${LEVEL_COUNT}</span>
      </button>`).join('')}
    </div>
    <div class="level-tools">
      <label class="chip-toggle"><span class="switch"><input type="checkbox" id="timer" ${state.settings.timer ? 'checked' : ''}><span></span></span>${icon('timer', { size: 18 })} עם טיימר</label>
      <button class="chip" data-act="random">${icon('sparkle', { size: 18 })} חידה אקראית</button>
    </div>
    <div class="map-wrap">
      <div class="map">
        <span class="rail r1"></span><span class="rail r2"></span>
        ${list.slice().reverse().map((l) => {
          const s = prog[l.id] || 0;
          const open = unlocked(L, n, l.id);
          return `<button class="map-rung ${s ? 'done' : ''} ${l.id === current ? 'current' : ''} ${open ? '' : 'locked'}" data-id="${l.id}" ${open ? '' : 'aria-disabled="true"'} aria-label="שלב ${l.id}${s ? `, ${s} כוכבים` : open ? '' : ', נעול'}">
            <span class="map-n">${open ? l.id : icon('lock', { size: 18 })}</span>
            <span class="map-stars">${s ? stars(s, { size: 15 }) : l.id === current ? '<span class="map-play">שחקו</span>' : ''}</span>
          </button>`;
        }).join('')}
      </div>
    </div>
  </main>`;

  app.querySelector('[data-back]').onclick = () => back();
  app.querySelector('#timer').onchange = (e) => { state.settings.timer = e.target.checked; save(); play('click'); };
  app.addEventListener('click', (e) => {
    const c = e.target.closest('[data-len]');
    if (c) { state.lastLen = Number(c.dataset.len); save(); play('click'); go('/levels', { replace: true, query: { len: c.dataset.len } }); return; }
    const r = e.target.closest('.map-rung');
    if (r) {
      if (r.classList.contains('locked')) { play('error'); r.classList.remove('shake'); void r.offsetWidth; r.classList.add('shake'); return; }
      play('click');
      go('/play', { query: { mode: 'level', len: n, id: r.dataset.id } });
      return;
    }
    if (e.target.closest('[data-act="random"]')) openRandom(n);
  });
  // scroll the current level into view
  requestAnimationFrame(() => app.querySelector('.map-rung.current')?.scrollIntoView({ block: 'center' }));
}

async function openRandom(n) {
  const { openOverlay } = await import('../lib/ui.js');
  const o = openOverlay(`<h2 class="h-md center">חידה אקראית · ${n} אותיות</h2>
    <p class="muted center" style="margin:6px 0 16px">חידה חדשה בכל פעם. בחרו רמת קושי:</p>
    <div class="stack">
      <button class="btn" data-d="easy">קל · 3–4 צעדים</button>
      <button class="btn" data-d="medium">בינוני · 5–6 צעדים</button>
      <button class="btn" data-d="hard" ${n === 3 ? 'disabled' : ''}>קשה · 7+ צעדים${n === 3 ? ' (רק 4–5 אותיות)' : ''}</button>
    </div>`);
  o.node.addEventListener('click', (e) => {
    const b = e.target.closest('[data-d]');
    if (!b) return;
    o.close();
    go('/play', { query: { mode: 'random', len: n, diff: b.dataset.d } });
  });
}
