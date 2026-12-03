import { icon } from '../lib/icons.js';
import { ring } from '../lib/dom.js';
import { go } from '../lib/router.js';
import { state, lang } from '../lib/store.js';
import { dailyInfo } from '../lib/daily.js';
import { msToMidnight } from '../lib/daily-core.js';
import { play } from '../lib/sound.js';
import { shareGame } from '../lib/share.js';
import { avatar } from '../lib/avatars.js';

const hhmm = (ms) => { const m = Math.floor(ms / 60000); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

export default function home(app) {
  const L = lang();
  const info = dailyInfo(L);
  const solved = !!info.result;
  const left = msToMidnight();
  const p = state.profile;
  app.innerHTML = `
  <main class="screen home">
    <div class="home-deco" aria-hidden="true"><span class="deco-ladder d1"></span><span class="deco-ladder d2"></span></div>
    <header class="appbar home-bar">
      <button class="icon-btn" data-go="/settings" aria-label="הגדרות">${icon('gear', { size: 24 })}</button>
      <span class="grow"></span>
      <button class="icon-btn" data-act="share" aria-label="שיתוף המשחק">${icon('share', { size: 22 })}</button>
      <button class="icon-btn" data-go="/howto" aria-label="איך משחקים">${icon('help', { size: 24 })}</button>
      <button class="icon-btn avatar-btn" data-go="/settings" aria-label="פרופיל">${p ? avatar(p.avatar, { size: 34 }) : icon('user', { size: 24 })}</button>
    </header>

    <button class="daily-card ${solved ? 'solved' : ''}" data-go="/play?mode=daily" aria-label="החידה היומית">
      <h2 class="daily-title">החידה היומית</h2>
      <div class="daily-body">
        ${ring({ size: 112, stroke: 9, pct: left / 86400000, cls: 'gold daily-ring', inner: `<span class="daily-time ltr">${hhmm(left)}</span><small>${solved ? 'לחידה הבאה' : 'נותרו היום'}</small>` })}
        <div class="daily-side">
          <div class="streak ${info.streak ? 'on' : ''}" aria-label="רצף ${info.streak} ימים"><b>${info.streak}</b>${icon('flame', { size: 30 })}</div>
          <span class="daily-sub">${solved ? (info.result.won ? `נפתרה ב-${info.result.steps} צעדים` : 'נסו שוב מחר') : 'לחצו כדי לשחק'}</span>
        </div>
      </div>
    </button>

    <nav class="home-menu">
      <button class="btn" data-go="/levels">${icon('ladder', { size: 26 })} משחק לבד</button>
      <button class="btn" data-go="/create">${icon('users', { size: 26 })} שחק עם חברים</button>
      <button class="btn" data-go="/join">${icon('door', { size: 26 })} הצטרף לחדר</button>
    </nav>
    <p class="home-foot dim small">${L === 'en' ? 'שפת המילים: אנגלית · ' : ''}גרסה ${__APP_VERSION__}</p>
  </main>`;
  app.addEventListener('click', (e) => {
    const t = e.target.closest('[data-go]');
    if (t) { play('click'); go(t.dataset.go.split('?')[0], { query: Object.fromEntries(new URLSearchParams(t.dataset.go.split('?')[1] || '')) }); return; }
    if (e.target.closest('[data-act="share"]')) shareGame();
  });
  const timer = setInterval(() => {
    const ms = msToMidnight();
    const el = app.querySelector('.daily-time');
    if (el) el.textContent = hhmm(ms);
    if (ms < 1500) setTimeout(() => go('/', { replace: true }), 1600); // new day → new puzzle
  }, 15000);
  return () => clearInterval(timer);
}
