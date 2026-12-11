// The game screen: solo level, daily puzzle, random puzzle or a room round (mp=1).
import { icon, stars } from '../lib/icons.js';
import { ring, setRing, fmtTime, esc } from '../lib/dom.js';
import { go, back, setLeaveGuard } from '../lib/router.js';
import { toast, confirmDialog } from '../lib/ui.js';
import { state, save, lang } from '../lib/store.js';
import { loadDict, loadJSON } from '../lib/dict.js';
import { generatePuzzle, display, DIFFICULTY } from '../lib/ladder.js';
import { Game } from '../lib/game.js';
import { tiles, ladderHtml, keyboardHtml, keyFromEvent } from '../lib/board.js';
import { play as sfx } from '../lib/sound.js';
import { vibrate } from '../lib/haptics.js';
import { dailyPuzzle, recordDaily, dailyInfo } from '../lib/daily.js';
import { dateKey } from '../lib/daily-core.js';
import { shareResult, resultText } from '../lib/share.js';
import { reportCaught } from '../lib/crash.js';
import { ctx } from '../app.js';
import { LEVEL_COUNT } from './levels.js';
import { avatar } from '../lib/avatars.js';
import { t } from '../lib/i18n.js';

export const playApi = { onBack: null };
const SAVE_KEY = 'sm-solo-game';
export const timeLimitFor = (par) => (30 + 15 * par) * 1000;

/** Work out what to play from the route query. */
async function resolve(q) {
  const L = q.lang || lang();
  if (q.mp === '1') {
    const room = ctx.room;
    const r = room?.round;
    if (!room || !r) return null;
    return { kind: 'mp', lang: r.lang, len: r.start.length, start: r.start, target: r.target, par: r.par, path: r.path, limitMs: r.limit || 0, roundId: r.id, title: t('pl.round', { no: room.state.roundNo, of: room.settings.rounds }) };
  }
  if (q.mode === 'daily') {
    const p = await dailyPuzzle(L);
    return { kind: 'daily', lang: L, ...p, limitMs: 0, title: t('pl.daily'), key: `daily-${L}-${p.date}` };
  }
  if (q.mode === 'level') {
    const len = Number(q.len), id = Number(q.id);
    const lv = (await loadJSON('levels'))[`${L}-${len}`]?.find((l) => l.id === id);
    if (!lv) return null;
    return { kind: 'level', lang: L, len, id, ...lv, limitMs: state.settings.timer ? timeLimitFor(lv.par) : 0, title: t('pl.level', { n: id }), key: `level-${L}-${len}-${id}-${state.settings.timer ? 't' : 'n'}` };
  }
  if (q.mode === 'random') {
    const len = Number(q.len) || 4;
    const d = DIFFICULTY[q.diff] || DIFFICULTY.medium;
    const dict = await loadDict(L, len);
    const saved = loadSaved();
    if (saved && saved.kind === 'random' && q.resume === '1') return { ...saved.spec };
    const p = generatePuzzle(dict, { minSteps: d.min, maxSteps: len === 3 ? Math.min(d.max, 6) : d.max, tries: 300 }) || generatePuzzle(dict, { minSteps: 3, maxSteps: 6 });
    return { kind: 'random', lang: L, len, ...p, diff: q.diff, limitMs: state.settings.timer ? timeLimitFor(p.par) : 0, title: t('pl.random', { d: t(`diff.${DIFFICULTY[q.diff] ? q.diff : 'medium'}`) }), key: `random-${Date.now()}` };
  }
  return null;
}

function loadSaved() { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch { return null; } }
function storeSaved(spec, game) { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ kind: spec.kind, key: spec.key, spec, snap: game.snapshot(), ts: Date.now() })); } catch {} }
function clearSaved() { try { localStorage.removeItem(SAVE_KEY); } catch {} }

export default async function playScreen(app, q) {
  app.innerHTML = `<main class="screen play loading"><div class="loader">${icon('ladder', { size: 42 })}<span>${t('pl.loading')}</span></div></main>`;
  let spec;
  try { spec = await resolve(q); } catch (e) { reportCaught(e); }
  if (!spec) { go(q.mp === '1' && ctx.room ? '/room' : '/', { replace: true, query: q.mp === '1' && ctx.room ? { code: ctx.room.code } : undefined }); return; }
  const dict = await loadDict(spec.lang, spec.start.length);

  // daily already played today → straight to the result
  if (spec.kind === 'daily' && dailyInfo(spec.lang).result && q.again !== '1') {
    return showResult(app, spec, null, dailyInfo(spec.lang).result);
  }

  // resume a saved solo game (same puzzle) – e.g. after the app was closed
  let game = null;
  const saved = loadSaved();
  if (spec.kind !== 'mp' && saved && saved.key === spec.key && saved.snap?.status === 'playing') {
    try { game = Game.restore(dict, saved.snap); } catch { game = null; }
  }
  if (spec.kind === 'mp') {
    const snap = ctx.room.loadGame?.(spec.roundId);
    if (snap) { try { game = Game.restore(dict, snap); } catch { game = null; } }
    if (!game) game = new Game({ dict, ...spec, now: ctx.room.hostToLocal(ctx.room.round.startAt) });
  }
  game ||= new Game({ dict, ...spec });
  ctx.game = game;
  if (navigator.webdriver) window.__sm = { game, spec }; // end-to-end tests read the solution from here

  const n = spec.start.length;
  const L = spec.lang;
  let typed = '';
  let busy = false;
  let alive = true;

  app.innerHTML = `
  <main class="screen play ${spec.kind === 'mp' ? 'is-mp' : ''}" data-len="${n}">
    <header class="play-head">
      <button class="icon-btn" data-act="exit" aria-label="${t('pl.exit')}">${icon('arrowRight', { size: 24, cls: 'flip-x' })}</button>
      <div class="goal"><span class="goal-l">${t('pl.goal')}</span> <b class="goal-w">${esc(display(spec.target))}</b></div>
      <span class="play-tag">${esc(spec.title || '')}</span>
    </header>
    <div class="lock-row">
      ${ring({ size: 74, stroke: 6, pct: game.matches() / n, cls: 'lock-ring', inner: `<span class="lock-ic">${icon('lock', { size: 30 })}</span>` })}
    </div>
    ${spec.kind === 'mp' ? `<div class="race-strip" aria-label="${t('pl.players')}"></div>${Date.now() < ctx.room.hostToLocal(ctx.room.round.startAt) ? '<div class="countdown" aria-live="assertive"></div>' : ''}` : ''}
    <div class="ladder-area"><div class="err-banner" role="alert" hidden></div><div class="ladder-host"></div></div>
    <div class="play-status">
      <span class="ps-start">${t('pl.start')} <b>${esc(display(spec.start))}</b></span>
      <span class="ps-steps">${t('pl.steps')} <b class="steps-n">${game.steps}</b> <span class="dim">${t('pl.min', { n: spec.par })}</span></span>
      ${ring({ size: 58, stroke: 5, pct: 0, cls: `timer-ring ${spec.limitMs ? '' : 'up'}`, inner: '<span class="t-val ltr">0:00</span>' })}
    </div>
    ${keyboardHtml(L)}
    <div class="play-actions">
      <button class="btn act-hint" data-act="hint">${icon('bulb', { size: 22 })} ${t('pl.hint')}</button>
      <button class="btn ghost act-undo" data-act="undo">${icon('close', { size: 22 })} ${t('pl.undo')}</button>
    </div>
  </main>`;

  const $ = (s) => app.querySelector(s);
  const host = $('.ladder-host');
  const errEl = $('.err-banner');

  function inputRow() {
    const slots = [];
    for (let i = 0; i < n; i++) {
      const ch = typed[i];
      const ghost = game.current[i];
      slots.push(ch ? `<span class="tile typed">${esc(i === n - 1 ? display(typed).slice(-1) : ch.toUpperCase())}</span>` : `<span class="tile slot ${i === typed.length ? 'cursor' : ''}"><i>${esc(i === n - 1 ? display(game.current).slice(-1) : ghost.toUpperCase())}</i></span>`);
    }
    return `<div class="rung typing ${game.done ? 'hidden' : ''}"><span class="rung-n">${game.steps + 1}</span><span class="tiles">${slots.join('')}</span><span class="rung-hint"></span></div>`;
  }
  function renderLadder() {
    host.innerHTML = ladderHtml(game.words, { hinted: game.hinted, top: inputRow(), mark: (i) => (i === game.words.length - 1 && game.status === 'won' ? 'won' : '') });
    $('.steps-n').textContent = game.steps;
    setRing($('.lock-ring'), game.matches() / n);
    $('.lock-ring').classList.toggle('open', game.status === 'won');
    $('.lock-ic').innerHTML = icon(game.status === 'won' ? 'unlock' : 'lock', { size: 30 });
    $('[data-act="undo"]').classList.toggle('disabled', game.words.length <= 1 || game.done);
    $('[data-act="hint"]').classList.toggle('disabled', game.done);
  }
  function renderInput() {
    const row = host.querySelector('.rung.typing');
    if (row) row.outerHTML = inputRow();
  }

  let errTimer;
  function showError(msg, sub) {
    clearTimeout(errTimer);
    errEl.innerHTML = `<b>${esc(msg)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`;
    errEl.hidden = false;
    errEl.classList.remove('pop'); void errEl.offsetWidth; errEl.classList.add('pop');
    const row = host.querySelector('.rung.typing');
    row?.classList.add('bad', 'shake');
    sfx('error'); vibrate('error');
    errTimer = setTimeout(() => { errEl.hidden = true; }, 2200);
  }

  const SUB = (reason) => (['notword', 'multi', 'repeat'].includes(reason) ? t(`sub.${reason}`) : '');
  function submit() {
    if (busy || game.done) return;
    if (typed.length < n) { showError(t('pl.needLetters', { n })); return; }
    const r = game.submit(typed);
    if (!r.ok) {
      if (r.reason === 'timeout') { onEnd(); return; }
      showError(t(`err.${r.reason}`, { n }), SUB(r.reason));
      busy = true;
      setTimeout(() => { typed = ''; busy = false; renderInput(); }, 650);
      return;
    }
    typed = '';
    errEl.hidden = true;
    if (r.won) {
      const perfect = spec.kind !== 'mp' && game.stars() === 3;
      sfx(perfect ? 'perfect' : 'win'); vibrate(perfect ? 'perfect' : 'success');
    } else { sfx('step', { step: game.steps }); vibrate('medium'); }
    renderLadder();
    host.querySelector('.rung[data-i]')?.classList.add('just');
    afterMove();
    if (r.won) onEnd();
  }
  function afterMove() {
    if (spec.kind === 'mp') ctx.room?.sendProgress({ steps: game.steps, status: game.status === 'won' ? 'finished' : 'playing', elapsed: game.elapsed(), hints: game.hints }, spec.roundId, game.snapshot());
    else if (!game.done) storeSaved(spec, game);
  }
  const startLocal = spec.kind === 'mp' ? ctx.room.hostToLocal(ctx.room.round.startAt) : 0;
  function press(k) {
    if (busy || game.done) return;
    if (startLocal && Date.now() < startLocal) return; // countdown
    if (k === 'del') { if (typed) { typed = typed.slice(0, -1); sfx('del'); renderInput(); } return; }
    if (k === 'ok') { submit(); return; }
    if (typed.length >= n) return;
    typed += k; sfx('key'); vibrate('light');
    renderInput();
    if (typed.length === n) setTimeout(submit, 120);
  }

  // keyboard (on screen + physical)
  const kbd = $('.kbd');
  kbd.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-k]');
    if (!b) return;
    e.preventDefault();
    b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 120);
    press(b.dataset.k);
  });
  kbd.addEventListener('click', (e) => { if (e.detail === 0) { const b = e.target.closest('[data-k]'); if (b) press(b.dataset.k); } }); // keyboard activation (a11y)
  const onKey = (e) => {
    if (document.querySelector('#overlay-root .modal, #overlay-root .sheet')) return;
    const k = keyFromEvent(e, L);
    if (!k) return;
    e.preventDefault();
    press(k);
  };
  window.addEventListener('keydown', onKey);

  app.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'undo') {
      if (game.undo()) { typed = ''; sfx('undo'); vibrate('light'); renderLadder(); afterMove(); }
    } else if (a === 'hint') {
      if (game.done || busy) return;
      const ok = spec.kind === 'mp' ? true : await confirmHint();
      if (!ok || game.done) return;
      typed = '';
      const h = game.hint();
      if (!h) { toast(t('pl.noHint')); return; }
      sfx('hint'); vibrate('medium');
      renderLadder();
      host.querySelector('.rung[data-i]')?.classList.add('just');
      afterMove();
      if (h.won) onEnd();
    } else if (a === 'exit') {
      exit();
    }
  });
  async function confirmHint() {
    if (state.seenHintWarn) return true;
    const ok = await confirmDialog({ title: t('pl.hintTitle'), text: t('pl.hintText'), ok: t('pl.hintOk'), cancel: t('c.notNow') });
    if (ok) { state.seenHintWarn = true; save(); }
    return ok;
  }

  async function exit() {
    if (spec.kind === 'mp') {
      if (await confirmDialog({ title: t('pl.leaveTitle'), text: t('pl.leaveText'), ok: t('c.leave'), danger: true })) { const r = ctx.room; ctx.room = null; await r?.leave(); go('/', { replace: true }); }
      return;
    }
    if (!game.done) storeSaved(spec, game);
    if (spec.kind === 'level') go('/levels', { replace: true, query: { len: spec.len } });
    else go('/', { replace: true });
  }

  // timer
  const tVal = $('.t-val');
  const tRing = $('.timer-ring');
  let lastTickSec = null;
  function tick() {
    if (!alive) return;
    const now = Date.now();
    const cd = $('.countdown');
    if (startLocal && now < startLocal) {
      tVal.textContent = fmtShort(spec.limitMs || 0);
      const sec = Math.ceil((startLocal - now) / 1000);
      if (cd && cd.dataset.s !== String(sec)) { cd.dataset.s = String(sec); cd.innerHTML = `<b>${sec}</b><span>${esc(display(spec.start))} ${t('c.arrow')} ${esc(display(spec.target))}</span>`; sfx('count'); vibrate('tick'); }
      return;
    }
    if (cd) { cd.remove(); sfx('go'); vibrate('heavy'); }
    if (game.limitMs) {
      const rem = game.remaining(now);
      tVal.textContent = fmtShort(rem);
      setRing(tRing, rem / game.limitMs);
      tRing.classList.toggle('warn', rem < 10_000);
      // ticks in the last ten seconds (the last three higher + a light buzz)
      const secLeft = Math.ceil(rem / 1000);
      if (!game.done && rem > 0 && secLeft <= 10 && secLeft !== lastTickSec) { lastTickSec = secLeft; sfx('tick', { urgent: secLeft <= 3 }); if (secLeft <= 3) vibrate('tick'); }
      if (!game.done && game.checkTime(now)) { renderLadder(); onEnd(); }
    } else {
      const el = game.elapsed(now);
      tVal.textContent = fmtShort(el);
      setRing(tRing, (el % 60000) / 60000);
    }
  }
  const timer = setInterval(tick, 250);
  tick();

  // multiplayer: live strip + round end
  let offRoom = null;
  if (spec.kind === 'mp') {
    const strip = $('.race-strip');
    let finished = null; // ids already finished (a sound plays when someone else finishes)
    const renderStrip = () => {
      const room = ctx.room; if (!room?.round) return;
      const now = new Set(room.round.players.filter((p) => room.progressOf(p.id)?.status === 'finished').map((p) => p.id));
      if (finished && [...now].some((id) => !finished.has(id) && id !== room.me.id)) { sfx('finish'); vibrate('finish'); }
      finished = now;
      strip.innerHTML = room.round.players.map((p) => {
        const pr = room.progressOf(p.id);
        const fin = pr?.status === 'finished';
        return `<div class="rs-p ${fin ? 'fin' : ''} ${p.id === room.me.id ? 'me' : ''}" data-pid="${esc(p.id)}">${avatar(p.avatar, { size: 30 })}<span class="rs-s">${fin ? icon('check', { size: 14 }) : ''}${pr?.steps ?? 0}</span></div>`;
      }).join('');
    };
    renderStrip();
    offRoom = ctx.room.on((type) => {
      if (type === 'progress' || type === 'presence' || type === 'change') renderStrip();
      if (type === 'phase' && ctx.room.phase !== 'playing') {
        if (!game.done) { game.giveUp(); afterMove(); }
        go('/round', { replace: true });
      }
    });
    if (game.done) go('/race', { replace: true });
  }

  playApi.onBack = () => { exit(); return true; };
  const offLeave = setLeaveGuard(() => { exit(); return true; });

  async function onEnd() {
    renderLadder();
    if (game.status === 'timeout') { sfx('fail'); vibrate('error'); }
    if (spec.kind === 'mp') {
      afterMove();
      ctx.room?.sendRoute(game.words, spec.roundId, game.hints);
      setTimeout(() => { if (alive) go('/race', { replace: true }); }, 900);
      return;
    }
    clearSaved();
    const res = persist(spec, game);
    $('.play').classList.add(game.status === 'won' ? 'is-won' : 'is-lost');
    setTimeout(() => { if (alive) showResult(app, spec, game, res); }, game.status === 'won' ? 1100 : 600);
  }

  renderLadder();
  if (game.done && spec.kind !== 'mp') onEnd();

  return () => {
    alive = false;
    clearInterval(timer);
    clearTimeout(errTimer);
    window.removeEventListener('keydown', onKey);
    offRoom?.();
    offLeave();
    playApi.onBack = null;
    if (spec.kind !== 'mp' && !game.done) storeSaved(spec, game);
  };
}

const fmtShort = (ms) => { const s = Math.max(0, Math.ceil((ms ?? 0) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** Save the outcome (stars / daily / stats). Returns the result record. */
function persist(spec, game) {
  const won = game.status === 'won';
  const res = { won, status: game.status, steps: game.steps, par: spec.par, time: game.elapsed(), stars: game.stars(), hints: game.hints, words: game.words, path: game.path };
  state.stats.played++;
  if (won) state.stats.won++;
  state.stats.hints += game.hints;
  if (spec.kind === 'level' && won) {
    const key = `${spec.lang}-${spec.len}`;
    const p = (state.progress[key] ||= {});
    p[spec.id] = Math.max(p[spec.id] || 0, res.stars);
  }
  if (spec.kind === 'daily') recordDaily(spec.lang, spec.date, res);
  save();
  return res;
}

// up to this many rungs a result ladder is shown whole; a longer one scrolls inside its column
const RES_ROWS = 10;
/** The result screen – your ladder next to the shortest one, stars, time, share, next. */
function showResult(app, spec, game, res) {
  const won = res.won;
  const words = res.words || [];
  const best = res.path || spec.path || [];
  const title = won ? (res.stars === 3 ? t('res.perfect') : t('res.wellDone')) : res.status === 'timeout' ? t('res.timeout') : t('res.notThisTime');
  const nextLevel = spec.kind === 'level' && spec.id < LEVEL_COUNT ? spec.id + 1 : null;
  const shareTitle = spec.kind === 'daily' ? t('res.shareDaily', { d: spec.date.split('-').reverse().join('.') }) : spec.kind === 'level' ? t('res.shareLevel', { n: spec.id, len: spec.len }) : t('app.name');
  app.innerHTML = `
  <main class="screen result ${won ? 'won' : 'lost'}">
    <h1 class="res-title">${title}</h1>
    ${won ? `<p class="res-sub muted">${res.steps === res.par ? t('res.atMin', { n: res.par }) : res.steps < res.par ? t('res.shortcut', { n: res.steps }) : t('res.solvedIn', { n: res.steps, par: res.par })}${res.hints ? ` · ${t('res.hints', { n: res.hints })}` : ''}</p>`
    : `<p class="res-sub muted">${res.status === 'timeout' ? t('res.timeoutSub') : ''} ${t('res.howSolve')}</p>`}
    <div class="res-ladders">
      ${words.length ? `<section class="res-col"><h3>${t('res.yours')}</h3><div class="res-scroll ${words.length > RES_ROWS ? 'long' : ''}" style="--n:${spec.len || words[0].length}">${ladderHtml(words, { compact: true, hinted: game?.hinted || [] })}</div></section>` : ''}
      <section class="res-col best"><h3>${t('res.shortest', { n: best.length - 1 })}</h3><div class="res-scroll ${best.length > RES_ROWS ? 'long' : ''}" style="--n:${spec.len || best[0]?.length || 4}">${ladderHtml(best, { compact: true })}</div></section>
    </div>
    <div class="res-stats card flat">
      <div class="rs"><span class="rs-ic">${icon('star', { size: 22 })}</span><b class="ltr">${res.stars || 0}/3</b><small>${t('res.stars')}</small></div>
      <div class="rs"><span class="rs-ic">${icon('timer', { size: 22 })}</span><b class="ltr">${fmtShort(res.time)}</b><small>${t('res.time')}</small></div>
      <button class="rs" data-act="share"><span class="rs-ic teal">${icon('share', { size: 22 })}</span><b>${t('res.share')}</b><small>${t('res.noSpoiler')}</small></button>
    </div>
    ${won ? `<div class="res-stars">${stars(res.stars, { size: 40 })}</div>` : ''}
    <div class="res-actions">
      <button class="btn ghost" data-act="share2">${icon('share', { size: 22 })} ${t('res.share')}</button>
      ${spec.kind === 'level' ? (nextLevel && won ? `<button class="btn" data-act="next">${t('res.next')} ${icon('arrowLeft', { size: 22, cls: 'flip-x' })}</button>` : `<button class="btn" data-act="retry">${icon('refresh', { size: 22 })} ${t('res.retry')}</button>`)
      : spec.kind === 'random' ? `<button class="btn" data-act="another">${icon('sparkle', { size: 22 })} ${t('res.another')}</button>`
      : `<button class="btn" data-act="home">${t('res.menu')}</button>`}
    </div>
    ${spec.kind === 'level' && won && res.stars < 3 ? `<button class="btn ghost sm center-btn" data-act="retry">${icon('refresh', { size: 18 })} ${t('res.for3')}</button>` : ''}
    ${spec.kind === 'daily' ? `<button class="btn ghost sm center-btn" data-act="again">${icon('refresh', { size: 18 })} ${t('res.again')}</button>` : ''}
    <button class="link-btn" data-act="home2">${t('res.backMenu')}</button>
  </main>`;
  if (won && res.stars) res.stars && [0, 1, 2].slice(0, res.stars).forEach((i) => setTimeout(() => sfx('star', { i }), (res.stars === 3 ? 900 : 300) + i * 200));
  app.querySelectorAll('.res-stars .st').forEach((el, i) => { el.style.animationDelay = `${0.25 + i * 0.18}s`; });
  const text = () => resultText({ title: shareTitle, steps: res.steps, par: res.par, time: won ? fmtShort(res.time) : '', stars: won ? res.stars : 0, hints: res.hints });
  app.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'share' || a === 'share2') shareResult(text());
    else if (a === 'next') go('/play', { replace: true, query: { mode: 'level', len: spec.len, id: nextLevel } });
    else if (a === 'retry') go('/play', { replace: true, query: { mode: 'level', len: spec.len, id: spec.id, r: Date.now() } });
    else if (a === 'another') go('/play', { replace: true, query: { mode: 'random', len: spec.len, diff: spec.diff || 'medium', r: Date.now() } });
    else if (a === 'again') go('/play', { replace: true, query: { mode: 'daily', again: '1', r: Date.now() } });
    else if (a === 'home' || a === 'home2') go(spec.kind === 'level' && a === 'home2' ? '/levels' : '/', { replace: true, query: spec.kind === 'level' && a === 'home2' ? { len: spec.len } : undefined });
  });
}
export { dateKey };
