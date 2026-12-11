import { icon } from '../lib/icons.js';
import { appBar, toast } from '../lib/ui.js';
import { go, back } from '../lib/router.js';
import { ensureProfile } from '../lib/store.js';
import { cleanCode, CODE_RE } from '../lib/links.js';
import { editProfile } from './settings.js';
import { avatar } from '../lib/avatars.js';
import { esc } from '../lib/dom.js';
import { t } from '../lib/i18n.js';

export default function join(app, q) {
  const p = ensureProfile();
  const pre = cleanCode(q.code || '');
  const err = ['full', 'notfound', 'net'].includes(q.err) ? t(`jn.${q.err}`) : '';
  app.innerHTML = `
  <main class="screen join">
    ${appBar({ title: t('jn.title') })}
    <p class="muted center">${t('jn.prompt')}</p>
    <div class="code-input" dir="ltr">
      <input class="input code-field" id="code" inputmode="text" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="4" aria-label="${t('jn.codeLabel')}" placeholder="ABCD" value="${pre}">
    </div>
    ${err ? `<div class="err-banner static" role="alert"><b>${err}</b></div>` : ''}
    <button class="card profile-card" data-act="profile">${avatar(p.avatar, { size: 52 })}<span class="grow"><small class="muted">${t('jn.as')}</small><b>${p.name ? esc(p.name) : t('jn.pickName')}</b></span>${icon('edit', { size: 20 })}</button>
    <button class="btn" data-act="join">${icon('door', { size: 24 })} ${t('jn.join')}</button>
  </main>`;
  const input = app.querySelector('#code');
  app.querySelector('[data-back]').onclick = () => back();
  input.addEventListener('input', () => { const c = cleanCode(input.value); if (c !== input.value) input.value = c; if (CODE_RE.test(c)) input.blur(); });
  if (!pre) setTimeout(() => input.focus(), 250);
  const doJoin = async () => {
    const code = cleanCode(input.value);
    if (!CODE_RE.test(code)) { toast(t('jn.codeLen')); input.focus(); return; }
    if (!p.name && !(await editProfile({ title: t('jn.nameTitle'), cta: t('jn.join') }))) return;
    go('/room', { query: { code } });
  };
  app.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'join') doJoin();
    if (a === 'profile') { if (await editProfile()) go('/join', { replace: true, query: { code: cleanCode(input.value) } }); }
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doJoin(); });
}
