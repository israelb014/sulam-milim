import { icon } from '../lib/icons.js';
import { go, back } from '../lib/router.js';
import { state, save, lang } from '../lib/store.js';
import { tiles } from '../lib/board.js';
import { play } from '../lib/sound.js';

// "איך משחקים" – 4 short cards with a live example ladder. Shown once on first launch, then from the ? button.
const EX = { he: ['טוב', 'רוב', 'רוח', 'כוח'], en: ['cold', 'cord', 'card', 'ward', 'warm'] };

export default function howto(app, q) {
  const ex = lang() === 'en' ? EX.en : EX.he;
  const first = q.first === '1';
  const pages = [
    { title: 'משנים אות אחת', body: 'מתחילים ממילה אחת ומטפסים במעלה הסולם עד מילת המטרה. בכל שלב בסולם מחליפים <b>אות אחת בדיוק</b> – והתוצאה חייבת להיות מילה אמיתית.', art: ladderArt(ex) },
    { title: 'מקלידים את המילה הבאה', body: 'מקלידים במקלדת שבמסך את המילה החדשה. אם זו לא מילה, אם שיניתם יותר מאות אחת או אם המילה כבר הופיעה – הסולם ירעד ויגיד לכם מה לא בסדר.', art: errArt(ex) },
    { title: 'ביטול ורמז', body: `<b>${icon('close', { size: 16 })} ביטול</b> מחזיר צעד אחורה. <b>${icon('bulb', { size: 16 })} רמז</b> מטפס בשבילכם צעד אחד בדרך הקצרה ביותר – אבל מוריד כוכב.`, art: toolsArt() },
    { title: 'כוכבים, חידה יומית וחברים', body: 'פתרתם במספר הצעדים המינימלי? שלושה כוכבים! כל יום מחכה חידה יומית חדשה – זהה לכולם – ואפשר לפתוח חדר ולהתחרות עם עד 4 חברים.', art: starsArt() },
  ];
  let i = 0;
  app.innerHTML = `
  <main class="screen howto">
    <header class="appbar">
      ${first ? '<span class="spacer"></span>' : `<button class="icon-btn" data-back aria-label="חזרה">${icon('arrowRight', { size: 26 })}</button>`}
      <h1>איך משחקים</h1>
      <button class="icon-btn skip" data-act="done" aria-label="דילוג">${icon('close', { size: 22 })}</button>
    </header>
    <div class="ht-card card"></div>
    <div class="ht-dots" role="tablist">${pages.map((_, k) => `<button class="dot" data-k="${k}" aria-label="עמוד ${k + 1}"></button>`).join('')}</div>
    <div class="ht-nav">
      <button class="btn ghost ht-prev">${icon('arrowRight', { size: 22 })} הקודם</button>
      <button class="btn ht-next">הבא ${icon('arrowLeft', { size: 22 })}</button>
    </div>
  </main>`;
  const card = app.querySelector('.ht-card');
  function show(k, dir = 0) {
    i = Math.max(0, Math.min(pages.length - 1, k));
    const p = pages[i];
    card.innerHTML = `<div class="ht-art">${p.art}</div><h2 class="h-lg">${p.title}</h2><p class="muted">${p.body}</p>`;
    card.classList.remove('in-l', 'in-r'); void card.offsetWidth; card.classList.add(dir < 0 ? 'in-r' : 'in-l');
    app.querySelectorAll('.dot').forEach((d, k) => d.classList.toggle('on', k === i));
    app.querySelector('.ht-prev').classList.toggle('disabled', i === 0);
    app.querySelector('.ht-next').innerHTML = i === pages.length - 1 ? `${icon('play', { size: 20 })} יאללה, לשחק!` : `הבא ${icon('arrowLeft', { size: 22 })}`;
  }
  const done = () => { state.seenHowto = true; save(); play('go'); if (first) go('/', { replace: true }); else back(); };
  app.querySelector('.ht-prev').onclick = () => { play('click'); show(i - 1, -1); };
  app.querySelector('.ht-next').onclick = () => { play('click'); if (i === pages.length - 1) done(); else show(i + 1, 1); };
  app.querySelector('[data-act="done"]').onclick = done;
  app.querySelector('[data-back]')?.addEventListener('click', () => back());
  app.querySelector('.ht-dots').onclick = (e) => { const d = e.target.closest('[data-k]'); if (d) show(Number(d.dataset.k), Number(d.dataset.k) - i); };
  // swipe (RTL: swipe left = next)
  let x0 = null;
  card.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
  card.addEventListener('pointerup', (e) => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 50) show(i + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); });
  show(0);
}

function ladderArt(words) {
  const rows = words.slice().reverse().map((w, k) => `<div class="ha-row" style="--d:${(words.length - 1 - k) * 0.35}s">${tiles(w, { changed: k === words.length - 1 ? -1 : diffAt(words[words.length - 2 - k], w) })}<span class="ha-lbl">${k === 0 ? 'מטרה' : k === words.length - 1 ? 'התחלה' : ''}</span></div>`).join('');
  return `<div class="ha-ladder"><span class="rail r1"></span><span class="rail r2"></span>${rows}</div>`;
}
function diffAt(a, b) { if (!a) return -1; for (let k = 0; k < b.length; k++) if (a[k] !== b[k]) return k; return -1; }
function errArt(ex) {
  return `<div class="ha-err"><div class="err-banner static"><b>זו לא מילה!</b><span>שיניתם יותר מאות אחת</span></div>${tiles(ex[0], { cls: 'bad shake-loop' })}</div>`;
}
function toolsArt() {
  return `<div class="ha-tools"><span class="btn sm">${icon('close', { size: 18 })} ביטול</span><span class="btn sm">${icon('bulb', { size: 18 })} רמז</span></div>`;
}
function starsArt() {
  return `<div class="ha-stars">${[0, 1, 2].map((k) => `<span class="big-star" style="--d:${k * 0.2}s">${icon('star', { size: 54 })}</span>`).join('')}</div>`;
}
