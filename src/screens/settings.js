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
import { t, applyLang } from '../lib/i18n.js';

/** Switch the app language (words + interface). Returns true if it changed. */
export function setLang(l) {
  const s = state.settings;
  const v = l === 'en' ? 'en' : 'he';
  if ((s.lang === 'en' ? 'en' : 'he') === v) return false;
  s.lang = v; save(); play('click');
  applyLang();
  toast(t('lang.toast', { l: v }));
  return true;
}
/** The Hebrew / English switch (home screen + settings). */
export const langToggleHtml = (L, cls = '') => `<div class="seg lang-seg ${cls}" role="radiogroup" aria-label="${t('lang.label')}">${['he', 'en'].map((l) => `<button class="txt ${L === l ? 'on' : ''}" data-lang="${l}" role="radio" aria-checked="${L === l}" aria-label="${t(`lang.${l}`)}" lang="${l}">${t(`lang.short.${l}`)}</button>`).join('')}</div>`;

export function editProfile({ title = t('st.myProfile'), cta = t('st.save') } = {}) {
  const p = ensureProfile();
  let sel = p.avatar;
  const o = openOverlay(`
    <h2 class="h-md center">${title}</h2>
    <div class="field" style="margin-top:12px"><label for="pname">${t('st.nick')}</label>
      <input class="input" id="pname" maxlength="14" autocomplete="nickname" placeholder="${t('st.nickPh')}" value="${esc(p.name)}"></div>
    <div class="av-grid" role="radiogroup" aria-label="${t('st.pickAvatar')}">
      ${Array.from({ length: AVATAR_COUNT }, (_, i) => `<button class="av-opt ${i === sel ? 'on' : ''}" role="radio" aria-checked="${i === sel}" data-av="${i}" aria-label="${t('st.avatar', { n: i + 1 })}">${avatar(i, { size: 52 })}</button>`).join('')}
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
      if (!name) { input.focus(); input.classList.add('shake'); setTimeout(() => input.classList.remove('shake'), 500); toast(t('st.needNick')); return; }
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
    ${appBar({ title: t('st.title') })}
    <button class="card profile-card" data-act="profile">
      ${avatar(p?.avatar ?? 0, { size: 64 })}
      <span class="grow"><small class="muted">${t('st.profile')}</small><b>${p?.name ? esc(p.name) : t('st.pickNick')}</b></span>
      <span class="edit-ic">${icon('edit', { size: 20 })}</span>
    </button>
    <section class="card set-list">
      ${row('sound', 'volume', t('st.sound'), t('st.soundSub'), s.sound)}
      ${row('vibration', 'vibrate', t('st.vib'), t('st.vibSub'), s.vibration)}
      ${row('timer', 'timer', t('st.timer'), t('st.timerSub'), s.timer)}
      ${row('voice', 'mic', t('st.voice'), t('st.voiceSub'), s.voice)}
      <div class="set-row lang-row"><span class="set-ic">${icon('globe', { size: 22 })}</span><span class="grow"><b>${t('lang.label')}</b><small class="muted">${t('lang.sub')}</small></span>
        <div class="seg small-seg" role="radiogroup" aria-label="${t('lang.label')}"><button class="txt ${s.lang !== 'en' ? 'on' : ''}" data-lang="he" role="radio" aria-checked="${s.lang !== 'en'}" lang="he">${t('lang.he')}</button><button class="txt ${s.lang === 'en' ? 'on' : ''}" data-lang="en" role="radio" aria-checked="${s.lang === 'en'}" lang="en">${t('lang.en')}</button></div></div>
    </section>
    <section class="card set-list">
      <button class="set-row" data-act="howto"><span class="set-ic">${icon('help', { size: 22 })}</span><span class="grow"><b>${t('st.howto')}</b></span>${icon('chevronLeft', { size: 20, cls: 'flip-x' })}</button>
      <button class="set-row" data-act="share"><span class="set-ic">${icon('share', { size: 22 })}</span><span class="grow"><b>${t('st.share')}</b></span>${icon('chevronLeft', { size: 20, cls: 'flip-x' })}</button>
      ${isApp() ? '' : `<button class="set-row" data-act="download"><span class="set-ic">${icon('download', { size: 22 })}</span><span class="grow"><b>${t('st.download')}</b><small class="muted">${t('st.downloadSub')}</small></span>${icon('chevronLeft', { size: 20, cls: 'flip-x' })}</button>`}
      <button class="set-row" data-act="privacy"><span class="set-ic">${icon('info', { size: 22 })}</span><span class="grow"><b>${t('st.privacy')}</b></span>${icon('chevronLeft', { size: 20, cls: 'flip-x' })}</button>
      <button class="set-row danger" data-act="reset"><span class="set-ic">${icon('refresh', { size: 22 })}</span><span class="grow"><b>${t('st.reset')}</b></span></button>
    </section>
    <section class="about center">
      <b>${t('st.about')}</b>
      <span class="muted small">${t('st.version', { v: __APP_VERSION__ })}</span>
      <span class="dim small">${t('st.credits')}</span>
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
      if (setLang(l.dataset.lang)) go('/settings', { replace: true }); // re-render in the new language / direction
      return;
    }
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'profile') { if (await editProfile()) go('/settings', { replace: true }); }
    else if (a === 'howto') go('/howto');
    else if (a === 'share') shareGame();
    else if (a === 'download') openExternal(`${SITE_URL}download/`);
    else if (a === 'privacy') openExternal(`${SITE_URL}privacy.html`);
    else if (a === 'reset') {
      if (await confirmDialog({ title: t('st.resetTitle'), text: t('st.resetText'), ok: t('st.resetOk'), danger: true })) { const keep = s.lang; resetAll(); state.settings.lang = keep; state.seenHowto = true; save(); toast(t('st.resetDone')); go('/', { replace: true }); }
    }
  });
}
export { ASSET };
