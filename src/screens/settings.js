import { icon } from '../lib/icons.js';
import { appBar, openOverlay, toast, confirmDialog } from '../lib/ui.js';
import { back, go } from '../lib/router.js';
import { state, save, ensureProfile, resetAll } from '../lib/store.js';
import { avatar, AVATAR_COUNT } from '../lib/avatars.js';
import { esc } from '../lib/dom.js';
import { play } from '../lib/sound.js';
import { vibrate } from '../lib/haptics.js';
import { shareGame } from '../lib/share.js';
import { openExternal, isApp } from '../lib/platform.js';
import { SITE_URL, ASSET } from '../config.js';

export function editProfile({ title = 'הפרופיל שלי', cta = 'שמירה' } = {}) {
  const p = ensureProfile();
  let sel = p.avatar;
  const o = openOverlay(`
    <h2 class="h-md center">${title}</h2>
    <div class="field" style="margin-top:12px"><label for="pname">כינוי</label>
      <input class="input" id="pname" maxlength="14" autocomplete="nickname" placeholder="איך יקראו לך בחדר?" value="${esc(p.name)}"></div>
    <div class="av-grid" role="radiogroup" aria-label="בחירת דמות">
      ${Array.from({ length: AVATAR_COUNT }, (_, i) => `<button class="av-opt ${i === sel ? 'on' : ''}" role="radio" aria-checked="${i === sel}" data-av="${i}" aria-label="דמות ${i + 1}">${avatar(i, { size: 52 })}</button>`).join('')}
    </div>
    <button class="btn" data-save>${cta}</button>`);
  const input = o.node.querySelector('#pname');
  setTimeout(() => { if (!p.name) input.focus(); }, 300);
  o.node.querySelector('.av-grid').onclick = (e) => {
    const b = e.target.closest('[data-av]'); if (!b) return;
    sel = Number(b.dataset.av);
    o.node.querySelectorAll('.av-opt').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); });
    play('click');
  };
  return new Promise((resolve) => {
    const done = () => {
      const name = input.value.trim().replace(/\s+/g, ' ').slice(0, 14);
      if (!name) { input.focus(); input.classList.add('shake'); setTimeout(() => input.classList.remove('shake'), 500); toast('צריך כינוי'); return; }
      p.name = name; p.avatar = sel; save(); o.close('ok');
    };
    o.node.querySelector('[data-save]').onclick = done;
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(); });
    o.done.then((v) => resolve(v === 'ok'));
  });
}

export default function settings(app) {
  const s = state.settings;
  const p = state.profile;
  const row = (id, ic, label, sub, on) => `<label class="set-row"><span class="set-ic">${icon(ic, { size: 22 })}</span><span class="grow"><b>${label}</b>${sub ? `<small class="muted">${sub}</small>` : ''}</span><span class="switch"><input type="checkbox" id="${id}" ${on ? 'checked' : ''} aria-label="${label}"><span></span></span></label>`;
  app.innerHTML = `
  <main class="screen settings">
    ${appBar({ title: 'הגדרות' })}
    <button class="card profile-card" data-act="profile">
      ${avatar(p?.avatar ?? 0, { size: 64 })}
      <span class="grow"><small class="muted">פרופיל</small><b>${p?.name ? esc(p.name) : 'בחרו כינוי ודמות'}</b></span>
      <span class="edit-ic">${icon('edit', { size: 20 })}</span>
    </button>
    <section class="card set-list">
      ${row('sound', 'volume', 'צלילים', 'הקלדה, צעדים, ניצחון, טיימר ומרוץ', s.sound)}
      ${row('vibration', 'vibrate', 'רטט', 'משוב קל במגע, בשגיאה ובניצחון', s.vibration)}
      ${row('timer', 'timer', 'טיימר במשחק לבד', 'זמן מוגבל לכל שלב וחידה אקראית', s.timer)}
      ${row('voice', 'mic', 'השמע הודעות קול', 'מכשיר הקשר בחדרים', s.voice)}
      <div class="set-row lang-row"><span class="set-ic">${icon('globe', { size: 22 })}</span><span class="grow"><b>שפת מילים</b><small class="muted">המילון לחידות ולניחושים</small></span>
        <div class="seg small-seg" role="radiogroup"><button class="txt ${s.lang !== 'en' ? 'on' : ''}" data-lang="he" role="radio" aria-checked="${s.lang !== 'en'}">עברית</button><button class="txt ${s.lang === 'en' ? 'on' : ''}" data-lang="en" role="radio" aria-checked="${s.lang === 'en'}">English</button></div></div>
    </section>
    <section class="card set-list">
      <button class="set-row" data-act="howto"><span class="set-ic">${icon('help', { size: 22 })}</span><span class="grow"><b>איך משחקים</b></span>${icon('chevronLeft', { size: 20 })}</button>
      <button class="set-row" data-act="share"><span class="set-ic">${icon('share', { size: 22 })}</span><span class="grow"><b>שתפו את המשחק</b></span>${icon('chevronLeft', { size: 20 })}</button>
      ${isApp() ? '' : `<button class="set-row" data-act="download"><span class="set-ic">${icon('download', { size: 22 })}</span><span class="grow"><b>הורדת האפליקציה</b><small class="muted">Android · Windows · Linux – עובדת גם בלי אינטרנט</small></span>${icon('chevronLeft', { size: 20 })}</button>`}
      <button class="set-row" data-act="privacy"><span class="set-ic">${icon('info', { size: 22 })}</span><span class="grow"><b>פרטיות</b></span>${icon('chevronLeft', { size: 20 })}</button>
      <button class="set-row danger" data-act="reset"><span class="set-ic">${icon('refresh', { size: 22 })}</span><span class="grow"><b>איפוס התקדמות</b></span></button>
    </section>
    <section class="about center">
      <b>אודות</b>
      <span class="muted small">סולם מילים · גרסה ${__APP_VERSION__}</span>
      <span class="dim small">מילון: Hspell (רשימת המילים העברית החופשית), שכיחות: FrequencyWords (CC-BY-SA 4.0), אנגלית: ENABLE (נחלת הכלל)</span>
    </section>
  </main>`;
  app.querySelector('[data-back]').onclick = () => back();
  for (const k of ['sound', 'vibration', 'timer', 'voice']) {
    app.querySelector(`#${k}`).onchange = (e) => {
      s[k] = e.target.checked; save();
      if (k === 'sound' && s.sound) play('step', { step: 3 });
      if (k === 'vibration' && s.vibration) vibrate('success');
      if (k === 'voice') try { localStorage.setItem('sm-voice-play', s.voice ? '1' : '0'); } catch {}
    };
  }
  app.addEventListener('click', async (e) => {
    const l = e.target.closest('[data-lang]');
    if (l) {
      s.lang = l.dataset.lang; save(); play('click');
      app.querySelectorAll('[data-lang]').forEach((b) => { b.classList.toggle('on', b === l); b.setAttribute('aria-checked', String(b === l)); });
      toast(s.lang === 'en' ? 'החידות עכשיו באנגלית' : 'החידות עכשיו בעברית');
      return;
    }
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'profile') { if (await editProfile()) go('/settings', { replace: true }); }
    else if (a === 'howto') go('/howto');
    else if (a === 'share') shareGame();
    else if (a === 'download') openExternal(`${SITE_URL}download/`);
    else if (a === 'privacy') openExternal(`${SITE_URL}privacy.html`);
    else if (a === 'reset') {
      if (await confirmDialog({ title: 'לאפס את כל ההתקדמות?', text: 'כוכבים, רצף ימים וסטטיסטיקה יימחקו מהמכשיר הזה.', ok: 'איפוס', danger: true })) { resetAll(); state.seenHowto = true; save(); toast('ההתקדמות אופסה'); go('/', { replace: true }); }
    }
  });
}
export { ASSET };
