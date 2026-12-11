import '@fontsource-variable/heebo/wght.css';
import './styles/base.css';
import './styles/screens.css';

import { load, state, save } from './lib/store.js';
import { route, render, setGuard, go, currentRoute } from './lib/router.js';
import { closeTop, overlayOpen, toast, confirmDialog } from './lib/ui.js';
import { initBackButton, initDeepLinks, checkAppUpdates, desktop, showBanner, initAppBanner, platformName, isApp } from './lib/platform.js';
import { installCrashReporting } from './lib/crash.js';
import { ctx } from './app.js';
import { recentRoomCode } from './lib/room.js';
import { CODE_RE } from './lib/links.js';
import { logoHtml } from './lib/board.js';
import { t, uiLang, applyLang } from './lib/i18n.js';

import home from './screens/home.js';
import levels from './screens/levels.js';
import play, { playApi } from './screens/play.js';
import howto from './screens/howto.js';
import settings from './screens/settings.js';
import create from './screens/create.js';
import join from './screens/join.js';
import lobby from './screens/lobby.js';
import race from './screens/race.js';
import round from './screens/round.js';

installCrashReporting({ version: __APP_VERSION__, platform: platformName, screen: () => currentRoute()?.path || '', name: () => state.profile?.name });

route('/', home);
route('/levels', levels);
route('/play', play);
route('/howto', howto);
route('/settings', settings);
route('/create', create);
route('/join', join);
route('/room', lobby);
route('/race', race);
route('/round', round);

load();
applyLang();
setGuard((r) => {
  if (!state.seenHowto && r.path === '/' ) return '/howto?first=1';
  return null;
});

async function leaveRoomConfirm() {
  if (await confirmDialog({ title: t('main.leaveTitle'), text: t('main.leaveText'), ok: t('c.leave'), danger: true })) {
    const r = ctx.room; ctx.room = null; await r?.leave(); go('/', { replace: true });
  }
}

function splash() {
  const el = document.createElement('div');
  el.className = 'splash';
  el.innerHTML = `<div class="splash-logo">${logoHtml(uiLang())}</div><h1 class="splash-title">${t('app.name')}</h1>`;
  document.body.appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 500); }, 1100);
}

async function boot() {
  // invite link ?room=ABCD → join screen prefilled
  const params = new URLSearchParams(location.search);
  const roomCode = (params.get('room') || '').toUpperCase();
  if (CODE_RE.test(roomCode)) {
    params.delete('room');
    const qs = params.toString();
    history.replaceState(null, '', `${location.pathname}${qs ? '?' + qs : ''}#/join?code=${roomCode}`);
  }
  // reload / app restart during a room round: back through the room (same player resumes)
  const hashPath = location.hash.replace(/^#/, '').split('?')[0];
  const isMp = ['/race', '/round'].includes(hashPath) || (hashPath === '/play' && /[?&]mp=1/.test(location.hash));
  const rc = isMp ? recentRoomCode() : null;
  if (rc) history.replaceState(null, '', `${location.pathname}${location.search}#/room?code=${rc}`);
  else if (isMp) history.replaceState(null, '', `${location.pathname}${location.search}#/`);

  if (!location.hash || location.hash === '#/' ) splash();
  await render();

  initDeepLinks((code) => go('/join', { query: { code } }));
  initAppBanner();
  initBackButton(() => {
    if (overlayOpen()) { closeTop(); return true; }
    if (playApi.onBack?.()) return true;
    const path = currentRoute()?.path;
    if (path === '/') return false;
    if (ctx.room) {
      if (path === '/room') { leaveRoomConfirm(); return true; }
      if (path === '/round' || path === '/race') { return true; }
    }
    if (history.length > 1) { history.back(); return true; }
    go('/', { replace: true });
    return true;
  });

  window.addEventListener('offline', () => { if (ctx.room) toast(t('main.offline')); });
  window.addEventListener('online', () => { if (ctx.room) toast(t('main.online')); });

  // web: offline cache (service worker) – the whole dictionary works without a network after the first visit
  if (!isApp() && 'serviceWorker' in navigator && import.meta.env.PROD && !navigator.webdriver) {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  }
  // app updates (Android APK dialog / .deb banner); exe and AppImage update themselves
  setTimeout(checkAppUpdates, 2500);
  desktop()?.onUpdateStatus?.((s) => {
    if (s?.type === 'downloaded') showBanner(t('main.updReady', { v: s.version }), t('main.updRestart'), () => desktop().quitAndInstall?.());
  });
  if (state.seenVersion !== __APP_VERSION__) { state.seenVersion = __APP_VERSION__; save(); }
  window.addEventListener('beforeunload', () => { ctx.room?.persistSession(); });
}

boot();
