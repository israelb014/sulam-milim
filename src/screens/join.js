import { icon } from '../lib/icons.js';
import { appBar, toast } from '../lib/ui.js';
import { go, back } from '../lib/router.js';
import { ensureProfile } from '../lib/store.js';
import { cleanCode, CODE_RE } from '../lib/links.js';
import { editProfile } from './settings.js';
import { avatar } from '../lib/avatars.js';
import { esc } from '../lib/dom.js';

export default function join(app, q) {
  const p = ensureProfile();
  const pre = cleanCode(q.code || '');
  const err = q.err === 'full' ? 'החדר מלא (5 שחקנים)' : q.err === 'notfound' ? 'לא מצאנו חדר עם הקוד הזה' : q.err === 'net' ? 'אין חיבור – נסו שוב' : '';
  app.innerHTML = `
  <main class="screen join">
    ${appBar({ title: 'הצטרף לחדר' })}
    <p class="muted center">הקלידו את קוד החדר שקיבלתם (4 אותיות באנגלית)</p>
    <div class="code-input" dir="ltr">
      <input class="input code-field" id="code" inputmode="text" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="4" aria-label="קוד חדר" placeholder="ABCD" value="${pre}">
    </div>
    ${err ? `<div class="err-banner static" role="alert"><b>${err}</b></div>` : ''}
    <button class="card profile-card" data-act="profile">${avatar(p.avatar, { size: 52 })}<span class="grow"><small class="muted">תופיעו בחדר בתור</small><b>${p.name ? esc(p.name) : 'בחרו כינוי'}</b></span>${icon('edit', { size: 20 })}</button>
    <button class="btn" data-act="join">${icon('door', { size: 24 })} הצטרף</button>
  </main>`;
  const input = app.querySelector('#code');
  app.querySelector('[data-back]').onclick = () => back();
  input.addEventListener('input', () => { const c = cleanCode(input.value); if (c !== input.value) input.value = c; if (CODE_RE.test(c)) input.blur(); });
  if (!pre) setTimeout(() => input.focus(), 250);
  const doJoin = async () => {
    const code = cleanCode(input.value);
    if (!CODE_RE.test(code)) { toast('קוד חדר הוא 4 אותיות'); input.focus(); return; }
    if (!p.name && !(await editProfile({ title: 'איך יקראו לך בחדר?', cta: 'הצטרף' }))) return;
    go('/room', { query: { code } });
  };
  app.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'join') doJoin();
    if (a === 'profile') { if (await editProfile()) go('/join', { replace: true, query: { code: cleanCode(input.value) } }); }
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doJoin(); });
}
