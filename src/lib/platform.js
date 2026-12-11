// Platform integration: Android (Capacitor, game bundled in the APK) and desktop (Electron, game bundled in the app).
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { ASSET, RELEASES_URL, SITE_URL } from '../config.js';
import { roomFromUrl, gameLink } from './links.js';
import { openOverlay } from './ui.js';
import { icon } from './icons.js';
import { t } from './i18n.js';

export const isNative = () => Capacitor.isNativePlatform();
export const isAndroid = () => Capacitor.getPlatform() === 'android';
export const desktop = () => window.sulamDesktop || null;
export const platformName = () => (isAndroid() ? 'android' : desktop() ? `desktop-${desktop().platform}` : 'web');
export const isApp = () => __TARGET__ === 'app';

export function cmpVer(a, b) {
  const pa = String(a || '0').replace(/^v/, '').split('.').map(Number);
  const pb = String(b || '0').replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0); }
  return 0;
}

/** version.json of the live site (the apps compare their bundled version with it). */
export async function fetchVersion() {
  const base = isApp() ? SITE_URL : import.meta.env.BASE_URL;
  const r = await fetch(`${base}version.json?t=${Date.now()}`, { cache: 'no-store' });
  return r.json();
}

/** Hardware back button (Android). handler() returns true if handled. */
export function initBackButton(handler) {
  if (!isNative()) return;
  App.addListener('backButton', () => { if (!handler()) App.exitApp(); });
}

/** Deep links (Android App Links): https://ib-fix.com/sulam/ABCD · https://israelb014.github.io/sulam-milim/?room=ABCD */
export function initDeepLinks(onRoom) {
  const parse = (url) => { const c = roomFromUrl(url); if (c) onRoom(c); };
  if (!isNative()) return;
  App.addListener('appUrlOpen', ({ url }) => parse(url));
  App.getLaunchUrl().then((r) => r?.url && parse(r.url)).catch(() => {});
}

export function openExternal(url) {
  if (desktop()?.openExternal) return desktop().openExternal(url);
  if (isNative()) { location.href = url; return; } // Capacitor hands non-app URLs (and mailto:) to the system
  if (/^mailto:/i.test(url)) { const a = document.createElement('a'); a.href = url; a.click(); return; }
  window.open(url, '_blank', 'noopener');
}

/** App update checks: Android → download dialog for the new APK; .deb → banner; exe/AppImage update themselves. */
export async function checkAppUpdates() {
  try {
    if (!isApp()) return;
    const cur = __APP_VERSION__;
    const v = await fetchVersion();
    const latest = v.shell;
    if (!latest || cmpVer(latest, cur) <= 0) return;
    if (isAndroid()) {
      const key = `sm-skip-apk-${latest}`;
      if (sessionStorage.getItem(key)) return;
      const notes = (v.notes || []).slice(0, 4).map((n) => `<li>${String(n).replace(/[<>&]/g, '')}</li>`).join('');
      const o = openOverlay(`
        <div class="center stack">
          <div class="upd-ic">${icon('download', { size: 34 })}</div>
          <h2 class="h-lg">${t('pf.newTitle')}</h2>
          <p class="muted" style="margin:0">${t('pf.newText', { latest, cur })}</p>
          ${notes ? `<ul class="upd-notes">${notes}</ul>` : ''}
          <button class="btn primary" data-act="dl">${icon('download')} ${t('pf.install')}</button>
          <button class="btn ghost" data-close>${t('c.later')}</button>
        </div>`, { type: 'modal' });
      o.node.querySelector('[data-act="dl"]').onclick = () => { o.close(); openExternal(ASSET.apk); };
      o.done.then(() => sessionStorage.setItem(key, '1'));
    } else if (desktop()?.isDeb) {
      showBanner(t('pf.banner', { latest }), t('pf.download'), ASSET.deb);
    }
  } catch (e) { console.warn('update check failed', e); }
}

let bannerEl = null;
export function showBanner(text, cta, url) {
  if (bannerEl) return;
  bannerEl = document.createElement('div');
  bannerEl.className = 'update-banner';
  bannerEl.innerHTML = `${icon('sparkle')}<span class="grow">${text}</span><button class="btn sm primary">${cta}</button><button class="icon-btn" aria-label="${t('c.close')}">${icon('close')}</button>`;
  bannerEl.querySelector('.btn').onclick = () => (typeof url === 'function' ? url() : openExternal(url || RELEASES_URL));
  bannerEl.querySelector('.icon-btn').onclick = () => { bannerEl.remove(); bannerEl = null; };
  document.body.appendChild(bannerEl);
}

/** Mobile browser on Android (not inside the apps): slim, dismissible "get the app" banner. */
export const APP_BANNER_KEY = 'sm-app-banner-off';
export function initAppBanner() {
  if (isNative() || desktop() || isApp() || !/Android/i.test(navigator.userAgent)) return;
  try { if (localStorage.getItem(APP_BANNER_KEY)) return; } catch {}
  if (document.querySelector('.app-banner')) return;
  const b = document.createElement('div');
  b.className = 'app-banner';
  b.setAttribute('role', 'region');
  b.setAttribute('aria-label', t('pf.getApp'));
  b.innerHTML = `<a class="app-banner-link" href="${ASSET.apk}" rel="noopener"><span class="app-banner-ic">${icon('android', { size: 18 })}</span><span class="grow">${t('pf.getAppText')}</span>${icon('download', { size: 18 })}</a>
    <button class="app-banner-x" aria-label="${t('pf.closeBanner')}">${icon('close', { size: 18 })}</button>`;
  b.querySelector('.app-banner-x').onclick = () => { try { localStorage.setItem(APP_BANNER_KEY, '1'); } catch {} b.remove(); };
  document.body.prepend(b);
}
export { gameLink };
