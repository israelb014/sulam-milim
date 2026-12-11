import { icon } from '../lib/icons.js';
import { openOverlay, toast, confirmDialog } from '../lib/ui.js';
import { go } from '../lib/router.js';
import { esc } from '../lib/dom.js';
import { ensureProfile, state, save } from '../lib/store.js';
import { Room, leaveWithin } from '../lib/room.js';
import { attachRoom } from '../room-nav.js';
import { ctx } from '../app.js';
import { avatar } from '../lib/avatars.js';
import { shareRoom, copyText } from '../lib/share.js';
import { mountWalkie, voiceToggleHtml } from './walkie-ui.js';
import { walkieFor } from '../lib/walkie.js';
import { settingsHtml, bindSettings } from './create.js';
import { CODE_RE, cleanCode } from '../lib/links.js';
import { MAX_PLAYERS } from '../config.js';
import { play } from '../lib/sound.js';
import { reportCaught } from '../lib/crash.js';
import { t, uiLang, applyLang } from '../lib/i18n.js';

export const settingsLine = (s) => t('lb.line', { len: s.len, rounds: s.rounds, timer: s.timer ? (s.seconds / 60 === 1 ? t('lb.minute') : t('lb.minutes', { n: s.seconds / 60 })) : t('lb.noTimer'), diff: t(`diff.${s.diff}`) });
/** The room's language, shown in the lobby header for everyone. */
export const roomLangBadge = (room) => `<span class="room-lang" lang="${room.settings.lang === 'en' ? 'en' : 'he'}">${icon('globe', { size: 16 })}<span>${t(`lang.roomName.${room.settings.lang === 'en' ? 'en' : 'he'}`)}</span></span>`;

export default async function lobby(app, q) {
  const code = cleanCode(q.code);
  if (!CODE_RE.test(code)) { go('/join', { replace: true }); return; }
  let room = ctx.room;
  if (!room || room.code !== code) {
    if (room) { ctx.room = null; leaveWithin(room); }
    app.innerHTML = `<main class="screen lobby loading"><div class="loader">${icon('users', { size: 42 })}<span>${t('lb.connecting', { code })}</span></div></main>`;
    room = new Room({ code, profile: ensureProfile() });
    ctx.room = room;
    attachRoom(room);
    try { await room.connect(); } catch (e) {
      if (ctx.room === room) ctx.room = null;
      const err = e?.message === 'full' ? 'full' : e?.message === 'notfound' ? 'notfound' : 'net';
      if (err === 'net') reportCaught(e, 'room-connect');
      go('/join', { replace: true, query: { code, err } });
      return;
    }
    if (ctx.room !== room) return;
    // reconnected in the middle of a round / results → straight back there
    if (room.phase === 'playing') { go(room.inRound ? '/play' : '/race', { replace: true, query: room.inRound ? { mp: '1', r: room.round.id } : undefined }); return; }
    if (room.phase === 'results') { go('/round', { replace: true }); return; }
  }

  const shownLang = applyLang();
  app.innerHTML = `<main class="screen lobby"><header class="appbar">
      <button class="icon-btn" data-act="leave" aria-label="${t('lb.leaveAria')}">${icon('logout', { size: 22 })}</button>
      <h1 class="lobby-title"></h1>
      <button class="icon-btn" data-act="share" aria-label="${t('lb.shareAria')}">${icon('share', { size: 22 })}</button>
    </header>
    <div class="lobby-lang"></div>
    <button class="room-code" data-act="copy" aria-label="${t('lb.copyAria')}"><span>${t('lb.code')}</span><b class="ltr">${code}</b>${icon('copy', { size: 18 })}</button>
    <div class="lobby-players"></div>
    <button class="settings-chip" data-act="settings"></button>
    <div class="lobby-actions"></div>
    <div class="voice-host"></div>
  </main>`;
  const $ = (s) => app.querySelector(s);
  const main = $('.lobby');
  let wk = null;

  function render() {
    if (ctx.room !== room) return;
    // the host switched the room language → redraw everything in it
    if (uiLang() !== shownLang) { go('/room', { replace: true, query: { code } }); return; }
    const players = room.players;
    $('.lobby-title').textContent = t('lb.title', { n: players.length, max: MAX_PLAYERS });
    $('.lobby-lang').innerHTML = roomLangBadge(room);
    const slots = [];
    for (const p of players) {
      const ready = room.isReady(p.id);
      const host = p.id === room.hostId;
      slots.push(`<div class="lp ${ready ? 'ready' : ''} ${p.id === room.me.id ? 'me' : ''}" data-pid="${esc(p.id)}">
        <span class="lp-av">${avatar(p.avatar, { size: 64 })}${host ? `<span class="lp-crown" title="${t('lb.host')}">${icon('crown', { size: 16 })}</span>` : ''}</span>
        <b class="lp-name">${esc(room.label(p))}</b>
        <span class="lp-ready" aria-label="${ready ? t('lb.ready') : t('lb.notReady')}">${ready ? icon('check', { size: 22, stroke: 3 }) : '<i></i>'}</span>
      </div>`);
    }
    for (let i = players.length; i < MAX_PLAYERS; i++) slots.push(`<div class="lp empty"><span class="lp-av"><span class="lp-ph">${icon('user', { size: 26 })}</span></span><b class="lp-name dim">${t('lb.waiting')}</b><span class="lp-ready"></span></div>`);
    $('.lobby-players').innerHTML = slots.join('');
    $('.settings-chip').innerHTML = `${icon('gear', { size: 18 })}<span>${settingsLine(room.settings)}</span>${room.isHost ? `<span class="chip-edit">${t('lb.change')}</span>` : ''}`;
    $('.settings-chip').classList.toggle('readonly', !room.isHost);
    const meReady = room.isReady(room.me.id);
    const others = players.filter((p) => p.id !== room.hostId);
    const allReady = others.every((p) => room.isReady(p.id));
    $('.lobby-actions').innerHTML = `
      <button class="btn ${meReady ? 'teal' : 'ghost'} ready-btn" data-act="ready">${meReady ? icon('check', { size: 22, stroke: 3 }) + ` ${t('lb.readyBang')}` : t('lb.ready')}</button>
      ${room.isHost ? `<button class="btn start-btn ${allReady ? '' : 'wait'}" data-act="start">${icon('play', { size: 20 })} ${t('lb.start')}${allReady ? '' : `<small>${t('lb.readyCount', { n: others.filter((p) => room.isReady(p.id)).length, of: others.length })}</small>`}</button>`
        : `<p class="muted center wait-host">${icon('crown', { size: 16 })} ${t('lb.waitHost', { name: esc(room.label(players.find((p) => p.id === room.hostId)) || t('lb.theHost')) })}</p>`}
      ${room.status !== 'online' ? `<p class="net-warn">${icon('wifiOff', { size: 18 })} ${t('lb.reconnecting')}</p>` : ''}`;
    $('.voice-host').innerHTML = voiceToggleHtml(walkieFor(room).playEnabled);
    $('#voice-play').onchange = (e) => { walkieFor(room).playEnabled = e.target.checked; state.settings.voice = e.target.checked; save(); };
    wk?.decorate();
  }

  wk = mountWalkie(main, room, { where: 'lobby' });
  render();
  const off = room.on((type) => { if (['change', 'presence', 'status', 'phase'].includes(type)) render(); });

  app.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'ready') { play('click'); room.setReady(!room.isReady(room.me.id)); }
    else if (a === 'start') {
      const others = room.players.filter((p) => p.id !== room.hostId);
      if (others.some((p) => !room.isReady(p.id)) && !(await confirmDialog({ title: t('lb.startTitle'), text: t('lb.startText'), ok: t('lb.startOk'), cancel: t('lb.startWait') }))) return;
      try { play('go'); await room.startRound(); } catch (err) { reportCaught(err); toast(t('lb.genFail')); }
    }
    else if (a === 'share') shareRoom(room.me.name, code);
    else if (a === 'copy') { await copyText(code); toast(t('cr.copied')); }
    else if (a === 'settings') {
      if (!room.isHost) { toast(t('lb.hostOnly')); return; }
      const s = { ...room.settings };
      const o = openOverlay(`<h2 class="h-md center">${t('lb.settings')}</h2><div class="cr-settings">${settingsHtml(s)}</div><button class="btn" data-close>${t('lb.done')}</button>`);
      bindSettings(o.node.querySelector('.cr-settings'), s, (patch) => { const { lang: _l, ...keep } = s; room.updateSettings(patch); state.roomSettings = { ...keep }; save(); if (patch.lang) o.close(); });
    }
    else if (a === 'leave') {
      if (await confirmDialog({ title: t('main.leaveTitle'), text: t('main.leaveText'), ok: t('c.leave'), danger: true })) { ctx.room = null; await leaveWithin(room); go('/', { replace: true }); }
    }
  });

  return () => { off(); wk?.destroy(); };
}
