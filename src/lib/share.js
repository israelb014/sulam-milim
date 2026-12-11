import { registerPlugin, Capacitor } from '@capacitor/core';
import { esc } from './dom.js';
import { openExternal, isNative, desktop } from './platform.js';
import { openOverlay, toast } from './ui.js';
import { icon } from './icons.js';
import { t, uiLang } from './i18n.js';
import { gameLink, gameMessage, roomLink, roomMessage, shareTargets } from './links.js';

// Native share sheet inside the Android app (navigator.share does not exist in the Android WebView).

const NativeShare = registerPlugin('Share');

/** Which native share is available here: 'capacitor' (Android app), 'web' (Web Share API) or null (Electron, most desktops). */
export function nativeShareKind() {
  if (desktop()) return null;
  if (isNative()) return Capacitor.isPluginAvailable('Share') ? 'capacitor' : null;
  return typeof navigator.share === 'function' ? 'web' : null;
}
/** Message preview: links are isolated as left-to-right so RTL text does not scramble them. */
const msgHtml = (text) => esc(text).replace(/https?:\/\/[^\s<]+/g, (u) => `<bdi dir="ltr" class="share-url">${u}</bdi>`);
const emailAvailable = () => true;

/**
 * The one share sheet. `text` is the full ready message (it already contains `link`).
 * Options, in order: native share · copy link · WhatsApp / Telegram / Email.
 */
export function openShareSheet({ title = t('sh.title'), text, link, subject = t('app.name') }) {
  const native = nativeShareKind();
  const tgt = shareTargets({ text, link, subject });
  const o = openOverlay(`
    <h2 class="h-md share-title">${esc(title)}</h2>
    <p class="share-msg">${msgHtml(text)}</p>
    <div class="share-main">
      ${native ? `<button class="share-opt primary" data-act="native"><span class="share-ic">${icon('share', { size: 24 })}</span><span>${t('sh.native')}</span></button>` : ''}
      <button class="share-opt" data-act="copy"><span class="share-ic">${icon('link', { size: 24 })}</span><span>${t('sh.copy')}</span></button>
    </div>
    <div class="share-apps" role="group" aria-label="${t('sh.direct')}">
      <button class="share-app wa" data-act="whatsapp"><span class="share-ic">${icon('whatsapp', { size: 26 })}</span><span>WhatsApp</span></button>
      <button class="share-app tg" data-act="telegram"><span class="share-ic">${icon('telegram', { size: 26 })}</span><span>Telegram</span></button>
      ${emailAvailable() ? `<button class="share-app em" data-act="email"><span class="share-ic">${icon('mail', { size: 26 })}</span><span>${t('sh.email')}</span></button>` : ''}
    </div>`, { cls: 'share-sheet' });
  const q = (a) => o.node.querySelector(`[data-act="${a}"]`);
  if (native) q('native').onclick = async () => {
    try {
      if (native === 'capacitor') await NativeShare.share({ title: subject, text, dialogTitle: title });
      else await navigator.share({ title: subject, text });
      o.close('native');
    } catch (e) {
      // the user closed the system sheet: keep ours open so another option can be picked
      if (!/abort|cancel/i.test(`${e?.name} ${e?.message}`)) toast(t('sh.failed'));
    }
  };
  q('copy').onclick = async () => { await copyText(link); toast(t('sh.copied')); o.close('copy'); };
  for (const k of ['whatsapp', 'telegram', 'email']) {
    const b = q(k);
    if (b) b.onclick = () => { openExternal(tgt[k]); o.close(k); };
  }
  return o;
}

export const shareGame = () => openShareSheet({ title: t('sh.game'), text: gameMessage(undefined, uiLang()), link: gameLink() });
export const shareRoom = (nickname, code) =>
  openShareSheet({ title: t('sh.invite', { code }), text: roomMessage(nickname, code, undefined, uiLang()), link: roomLink(code), subject: t('sh.inviteSubject', { code }) });
/** Results: the result text (its last line is the game link). */
export const shareResult = (text) => openShareSheet({ title: t('sh.result'), text, link: gameLink(), subject: t('sh.resultSubject') });

/** Spoiler-free result text: one square per rung (green = minimum reached), like the classic word-game shares. */
export function resultText({ title, steps, par, time, stars: st, hints = 0 }) {
  const rungs = Array.from({ length: steps }, (_, i) => (i < par ? '🟩' : '🟧')).join('');
  const lines = [title, `${rungs}`, `${t('sh.resultLine', { steps, par })}${time ? ` · ${time}` : ''}${st ? ` · ${'★'.repeat(st)}${'☆'.repeat(3 - st)}` : ''}${hints ? ` · ${t('sh.resultHints', { n: hints })}` : ''}`, gameLink()];
  return lines.join('\n');
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch {}
    ta.remove(); return true;
  }
}
