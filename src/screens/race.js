// "מרוץ חי": everyone's ladder (rungs climbed, no words) while the round runs. Players who finished – and
// spectators who joined mid-round – watch here until the round ends.
import { icon } from '../lib/icons.js';
import { ring, setRing, esc } from '../lib/dom.js';
import { go } from '../lib/router.js';
import { confirmDialog } from '../lib/ui.js';
import { ctx } from '../app.js';
import { avatar, avatarColor } from '../lib/avatars.js';
import { mountWalkie } from './walkie-ui.js';
import { leaveWithin } from '../lib/room.js';
import { play } from '../lib/sound.js';
import { vibrate } from '../lib/haptics.js';
import { t } from '../lib/i18n.js';

export default function race(app) {
  const room = ctx.room;
  if (!room || !room.round) { go(room ? '/room' : '/', { replace: true, query: room ? { code: room.code } : undefined }); return; }
  if (room.phase === 'results') { go('/round', { replace: true }); return; }
  app.innerHTML = `
  <main class="screen race">
    <header class="appbar"><button class="icon-btn" data-act="leave" aria-label="${t('lb.leaveAria')}">${icon('logout', { size: 22 })}</button><h1>${t('rc.title')}</h1><span class="spacer"></span></header>
    <p class="race-sub muted center"></p>
    <div class="race-lanes"></div>
    <div class="race-foot">
      <div class="race-prog"><div class="rp-bar"><span></span></div><span class="rp-txt"></span></div>
      ${ring({ size: 84, stroke: 7, pct: 1, cls: 'race-ring', inner: '<span class="rr-t ltr">0:00</span>' })}
    </div>
  </main>`;
  const $ = (s) => app.querySelector(s);
  const main = $('.race');
  const wk = mountWalkie(main, room, { where: 'race' });

  let finishedIds = null;
  let lastTickSec = null;
  function render() {
    const r = room.round;
    if (!r) return;
    const players = r.players;
    const prog = players.map((p) => room.progressOf(p.id));
    const finNow = new Set(players.filter((p, i) => prog[i]?.status === 'finished').map((p) => p.id));
    if (finishedIds && [...finNow].some((id) => !finishedIds.has(id) && id !== room.me.id)) { play('finish'); vibrate('finish'); }
    finishedIds = finNow;
    const maxSteps = Math.max(r.par + 2, ...prog.map((x) => (x?.steps || 0) + 1));
    const fin = prog.filter((x) => x?.status === 'finished').length;
    const mine = room.progressOf(room.me.id);
    $('.race-sub').textContent = room.inRound ? (mine?.status === 'finished' ? t('rc.finishedWait', { n: mine.steps }) : t('rc.running')) : t('rc.spectator');
    $('.race-lanes').innerHTML = players.map((p, i) => {
      const x = prog[i];
      const steps = x?.steps || 0;
      const done = x?.status === 'finished';
      const absent = !room.present.some((q) => q.id === p.id);
      const h = Math.min(1, done ? 1 : steps / maxSteps);
      return `<div class="lane ${done ? 'done' : ''} ${absent ? 'absent' : ''} ${p.id === room.me.id ? 'me' : ''}" data-pid="${esc(p.id)}" style="--c:${avatarColor(p.avatar)}">
        <div class="lane-ladder" style="--rungs:${maxSteps}"><span class="rail r1"></span><span class="rail r2"></span>
          <span class="lane-fill" style="height:${h * 100}%"></span>
          <span class="lane-av" style="bottom:calc(${h * 100}% - 18px)">${avatar(p.avatar, { size: 36 })}${done ? `<i class="lane-ok">${icon('check', { size: 14, stroke: 3 })}</i>` : ''}</span>
        </div>
        <b class="lane-name">${esc(room.label(p))}</b>
        <span class="lane-steps">${done ? t('rc.done') : absent ? t('rc.absent') : t('c.steps', { n: steps })}</span>
      </div>`;
    }).join('');
    $('.rp-bar span').style.width = `${(fin / players.length) * 100}%`;
    $('.rp-txt').textContent = t('rc.finishedCount', { n: fin, of: players.length });
    wk.decorate();
  }
  function tick() {
    const r = room.round; if (!r) return;
    const t = $('.rr-t');
    if (r.limit) {
      const rem = Math.max(0, room.hostToLocal(r.startAt) + r.limit - Date.now());
      const s = Math.ceil(rem / 1000);
      t.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      setRing($('.race-ring'), rem / r.limit);
      $('.race-ring').classList.toggle('warn', rem < 10000);
      if (rem > 0 && s <= 10 && s !== lastTickSec) { lastTickSec = s; play('tick', { urgent: s <= 3 }); }
    } else {
      const el = Math.max(0, Date.now() - room.hostToLocal(r.startAt));
      const s = Math.floor(el / 1000);
      t.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      setRing($('.race-ring'), (el % 60000) / 60000);
    }
  }
  render(); tick();
  const timer = setInterval(tick, 500);
  const off = room.on((type) => {
    if (['progress', 'presence', 'change'].includes(type)) render();
    if (type === 'phase' && room.phase === 'results') go('/round', { replace: true });
  });
  app.addEventListener('click', async (e) => {
    if (e.target.closest('[data-act="leave"]') && await confirmDialog({ title: t('main.leaveTitle'), ok: t('c.leave'), danger: true })) { ctx.room = null; await leaveWithin(room); go('/', { replace: true }); }
  });
  return () => { clearInterval(timer); off(); wk.destroy(); };
}
