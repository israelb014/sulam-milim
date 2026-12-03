import { icon } from '../lib/icons.js';
import { appBar, toast } from '../lib/ui.js';
import { go, back } from '../lib/router.js';
import { state, save, ensureProfile, lang } from '../lib/store.js';
import { esc } from '../lib/dom.js';
import { Room, randomCode, DEFAULT_SETTINGS } from '../lib/room.js';
import { attachRoom } from '../room-nav.js';
import { ctx } from '../app.js';
import { editProfile } from './settings.js';
import { shareRoom, copyText } from '../lib/share.js';
import { shareTargets, roomLink, roomMessage } from '../lib/links.js';
import { openExternal } from '../lib/platform.js';
import { play } from '../lib/sound.js';

/** The room settings controls (create screen + lobby sheet). */
export function settingsHtml(s) {
  const seg = (key, opts) => `<div class="seg" role="radiogroup" data-key="${key}">${opts.map(([v, l, cls = '']) => `<button class="${cls} ${String(s[key]) === String(v) ? 'on' : ''}" role="radio" aria-checked="${String(s[key]) === String(v)}" data-v="${v}">${l}</button>`).join('')}</div>`;
  return `
    <section class="cr-sec"><h3>אורך מילה</h3>${seg('len', [[3, 3], [4, 4], [5, 5]])}</section>
    <section class="cr-sec"><h3>סבבים</h3>${seg('rounds', [[3, 3], [5, 5], [10, 10]])}</section>
    <section class="cr-sec"><h3>טיימר</h3>${seg('timer', [['true', 'עם טיימר', 'txt'], ['false', 'בלי', 'txt']])}
      <div class="seg secs ${s.timer ? '' : 'hidden'}" role="radiogroup" data-key="seconds">${[[60, 'דקה'], [120, '2 דק׳'], [180, '3 דק׳']].map(([v, l]) => `<button class="txt ${s.seconds === v ? 'on' : ''}" data-v="${v}" role="radio" aria-checked="${s.seconds === v}">${l}</button>`).join('')}</div></section>
    <section class="cr-sec"><h3>קושי</h3>${seg('diff', [['easy', 'קל', 'txt'], ['medium', 'בינוני', 'txt'], ['hard', 'קשה', 'txt']])}</section>`;
}
/** Wire the controls; onChange(patch). */
export function bindSettings(root, s, onChange) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('.seg[data-key] button');
    if (!b) return;
    const key = b.closest('.seg').dataset.key;
    let v = b.dataset.v;
    v = key === 'timer' ? v === 'true' : key === 'diff' ? v : Number(v);
    if (key === 'diff' && v === 'hard' && s.len === 3) { toast('ב-3 אותיות אין חידות קשות'); return; }
    if (key === 'len' && v === 3 && s.diff === 'hard') { s.diff = 'medium'; onChange({ diff: 'medium' }); }
    s[key] = v;
    b.closest('.seg').querySelectorAll('button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); });
    if (key === 'timer') root.querySelector('.secs')?.classList.toggle('hidden', !v);
    if (key === 'len' && v === 3) root.querySelectorAll('[data-key="diff"] button').forEach((x) => { x.classList.toggle('on', x.dataset.v === s.diff); });
    play('click');
    onChange({ [key]: v });
  });
}

export default async function create(app) {
  const p = ensureProfile();
  if (!p.name && !(await editProfile({ title: 'איך יקראו לך בחדר?', cta: 'המשך' }))) { back(); return; }
  if (ctx.room && ctx.room.isHost && ctx.room.phase === 'lobby') { go('/room', { replace: true, query: { code: ctx.room.code } }); return; }
  if (ctx.room) { const r = ctx.room; ctx.room = null; r.leave().catch(() => {}); }
  const s = { ...DEFAULT_SETTINGS, ...(state.roomSettings || {}), lang: lang() };
  const code = randomCode();
  app.innerHTML = `
  <main class="screen create">
    ${appBar({ title: 'צור חדר' })}
    <div class="cr-settings">${settingsHtml(s)}</div>
    <section class="code-card">
      <span class="code-l">קוד חדר:</span>
      <b class="code-v ltr" aria-label="קוד החדר ${code.split('').join(' ')}">${code}</b>
      <div class="code-share">
        <button class="cs wa" data-sh="whatsapp" aria-label="שליחה בוואטסאפ">${icon('whatsapp', { size: 26 })}</button>
        <button class="cs tg" data-sh="telegram" aria-label="שליחה בטלגרם">${icon('telegram', { size: 24 })}</button>
        <button class="cs more" data-sh="more" aria-label="שיתוף">${icon('share', { size: 22 })}</button>
      </div>
    </section>
    <button class="btn" data-act="open">${icon('door', { size: 24 })} פתח את החדר</button>
    <p class="dim small center">החדר נפתח כשלוחצים על הכפתור או משתפים. עד 5 שחקנים.</p>
  </main>`;
  app.querySelector('[data-back]').onclick = () => back();
  bindSettings(app.querySelector('.cr-settings'), s, () => { state.roomSettings = { ...s }; save(); ctx.room?.updateSettings({ ...s }); });

  let opening = null;
  const open = () => (opening ||= (async () => {
    const room = new Room({ code, profile: p, create: true, settings: s });
    ctx.room = room;
    attachRoom(room);
    await room.connect();
    return room;
  })().catch((e) => { opening = null; ctx.room = null; toast('לא הצלחנו לפתוח חדר – בדקו את החיבור'); throw e; }));

  app.addEventListener('click', async (e) => {
    const sh = e.target.closest('[data-sh]')?.dataset.sh;
    if (sh) {
      try { await open(); } catch { return; }
      if (sh === 'more') shareRoom(p.name, code);
      else {
        const text = roomMessage(p.name, code);
        openExternal(shareTargets({ text, link: roomLink(code) })[sh]);
      }
      return;
    }
    if (e.target.closest('[data-act="open"]')) {
      const b = e.target.closest('[data-act="open"]');
      b.classList.add('disabled'); b.innerHTML = 'פותחים חדר…';
      try { await open(); go('/room', { replace: true, query: { code } }); } catch { b.classList.remove('disabled'); b.innerHTML = `${icon('door', { size: 24 })} פתח את החדר`; }
    }
  });
  app.querySelector('.code-v').onclick = async () => { await copyText(code); toast('הקוד הועתק'); };
  // left the screen without entering the lobby (back) → close the room that was opened for sharing
  return () => { if (opening && ctx.room?.code === code && !location.hash.startsWith('#/room')) { const r = ctx.room; ctx.room = null; r.leave().catch(() => {}); } };
}
