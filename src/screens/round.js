// "תוצאות סבב": podium, everyone's ladder revealed next to the shortest one, points and the running table.
import { icon } from '../lib/icons.js';
import { esc } from '../lib/dom.js';
import { go } from '../lib/router.js';
import { confirmDialog, toast } from '../lib/ui.js';
import { ctx } from '../app.js';
import { avatar } from '../lib/avatars.js';
import { ladderHtml } from '../lib/board.js';
import { standings } from '../lib/scoring.js';
import { leaveWithin } from '../lib/room.js';
import { mountWalkie } from './walkie-ui.js';
import { play } from '../lib/sound.js';
import { vibrate } from '../lib/haptics.js';
import { t } from '../lib/i18n.js';

const STATUS = (s) => (s === 'timeout' || s === 'left' || s === 'gaveup' ? t(`rd.${s}`) : '');

export default function round(app) {
  const room = ctx.room;
  if (!room) { go('/', { replace: true }); return; }
  if (room.phase !== 'results' || !room.state.results) { go('/room', { replace: true, query: { code: room.code } }); return; }
  app.innerHTML = `<main class="screen round"></main>`;
  const main = app.querySelector('.round');
  let wk = null;
  let celebrated = null;

  function render() {
    const res = room.state.results;
    const r = room.round;
    if (!res || !r) return;
    const rows = res.rows;
    const podium = [rows[1], rows[0], rows[2]];
    const table = standings(room.state.totals || {}, rows.map(({ id, name, avatar: av }) => ({ id, name, avatar: av })));
    const final = res.final;
    main.innerHTML = `
      <header class="appbar"><button class="icon-btn" data-act="leave" aria-label="${t('lb.leaveAria')}">${icon('logout', { size: 22 })}</button><h1>${final ? t('rd.final') : t('rd.results')}</h1><span class="round-no">${res.no}/${room.settings.rounds}</span></header>
      ${final ? `<div class="winner">${icon('trophy', { size: 30 })}<span>${t('rd.winner')} <b>${esc(room.label(table[0]))}</b> · ${t('c.points', { n: table[0]?.total || 0 })}</span></div>` : ''}
      <div class="podium">${podium.map((p, i) => p ? `<div class="pod pod-${[2, 1, 3][i]}" data-pid="${esc(p.id)}">
          <span class="pod-av">${avatar(p.avatar, { size: [2, 1, 3][i] === 1 ? 62 : 50 })}${[2, 1, 3][i] === 1 ? `<i class="pod-crown">${icon('crown', { size: 20 })}</i>` : ''}</span>
          <b class="pod-name">${esc(room.label(p))}</b>
          <div class="pod-block"><b>${p.rank}</b><small>${t('c.points', { n: p.points })}</small></div></div>` : '<div class="pod empty"></div>').join('')}</div>
      <div class="round-ladders">
        <section class="rl best"><h3>${t('rd.shortest', { n: r.par })}</h3>${ladderHtml(r.path, { compact: true })}</section>
        ${rows.map((x) => `<section class="rl ${x.id === room.me.id ? 'me' : ''}" data-pid="${esc(x.id)}">
          <h3>${avatar(x.avatar, { size: 22 })} ${esc(room.label(x))}</h3>
          ${x.words?.length ? ladderHtml(x.words, { compact: true }) : `<p class="dim small rl-none">${x.status === 'finished' ? t('rd.onTheWay') : STATUS(x.status) || t('rd.notFinished')}</p>`}
          <p class="rl-meta">${x.status === 'finished' ? `${t('rd.meta', { steps: x.steps, sec: Math.round(x.elapsed / 1000) })}${x.hints ? t('rd.hints', { n: x.hints }) : ''}` : STATUS(x.status)}<b> +${x.points}</b></p>
        </section>`).join('')}
      </div>
      <section class="card flat totals"><h3>${t('rd.totals')}</h3>
        ${table.map((p, i) => `<div class="tot ${p.id === room.me.id ? 'me' : ''}"><span class="tot-r">${i + 1}</span>${avatar(p.avatar, { size: 28 })}<span class="grow">${esc(room.label(p))}</span><b class="ltr">${p.total}</b></div>`).join('')}
      </section>
      <div class="round-actions">
        ${room.isHost ? (final ? `<button class="btn" data-act="again">${icon('refresh', { size: 22 })} ${t('rd.newGame')}</button>` : `<button class="btn" data-act="next">${t('rd.nextRound')} ${icon('arrowLeft', { size: 22, cls: 'flip-x' })}</button>`)
          : `<p class="muted center">${icon('crown', { size: 16 })} ${final ? t('rd.waitNew') : t('rd.waitNext')}</p>`}
      </div>`;
    wk?.rebind(main);
    if (celebrated !== res.roundId) {
      celebrated = res.roundId;
      const mine = rows.find((x) => x.id === room.me.id);
      const first = mine?.rank === 1 && mine.points > 0;
      play('podium', { first }); vibrate(first ? 'perfect' : 'success');
    }
  }
  render();
  wk = mountWalkie(main, room, { where: 'round' });
  const off = room.on((type) => {
    if (type === 'change' || type === 'routes') render();
    if (type === 'phase' && room.phase === 'lobby') go('/room', { replace: true, query: { code: room.code } });
  });
  main.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'next') { try { play('go'); await room.startRound(); } catch { toast(t('lb.genFail')); } }
    else if (a === 'again') room.backToLobby();
    else if (a === 'leave' && await confirmDialog({ title: t('main.leaveTitle'), ok: t('c.leave'), danger: true })) { ctx.room = null; await leaveWithin(room); go('/', { replace: true }); }
  });
  return () => { off(); wk?.destroy(); };
}
