// Room scoring, share links, daily calendar + streak, and the shipped level / daily data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { scoreRound, rankRows, standings } from '../../src/lib/scoring.js';
import { cleanCode, CODE_RE, roomLink, gameLink, roomFromUrl, shareTargets, roomMessage, gameMessage, shortLinksOn, SHORT_BASE } from '../../src/lib/links.js';
import { dateKey, addDays, dayIndex, dailyParams, nextStreak, currentStreak, msToMidnight, DAILY_FROM, DAILY_DAYS } from '../../src/lib/daily-core.js';
import { parseDict, shortestPath, diffCount, isWord, generatePuzzle, rngFrom, isCommonPath } from '../../src/lib/ladder.js';

const SITE = 'https://israelb014.github.io/sulam-milim/';
const json = (p) => JSON.parse(readFileSync(new URL(`../../public/${p}`, import.meta.url), 'utf8'));
const D = {};
const dict = (lang, n) => (D[`${lang}-${n}`] ||= parseDict(readFileSync(new URL(`../../public/dict/${lang}-${n}.txt`, import.meta.url), 'utf8')));

test('scoring: base + steps bonus + speed bonus (timer) − hints; unfinished = 0; minimum 10', () => {
  const rows = [
    { id: 'a', status: 'finished', steps: 4, elapsed: 30000, hints: 0 },
    { id: 'b', status: 'finished', steps: 6, elapsed: 60000, hints: 1 },
    { id: 'c', status: 'playing', steps: 2, elapsed: 0, hints: 0 },
    { id: 'd', status: 'finished', steps: 12, elapsed: 119000, hints: 8 },
  ];
  const s = Object.fromEntries(scoreRound({ rows, par: 4, limitMs: 120000 }).map((r) => [r.id, r]));
  assert.equal(s.a.points, 100 + 60 + 30);
  assert.equal(s.b.points, 100 + 20 + 20 - 15);
  assert.equal(s.c.points, 0);
  assert.equal(s.d.points, 10);
});

test('scoring without a timer: speed bonus by finishing order 40/30/20/10/5', () => {
  const rows = ['a', 'b', 'c', 'd', 'e'].map((id, i) => ({ id, status: 'finished', steps: 5, elapsed: 1000 * (5 - i), hints: 0 }));
  const s = Object.fromEntries(scoreRound({ rows, par: 5 }).map((r) => [r.id, r.bonus.speed]));
  assert.deepEqual(s, { e: 40, d: 30, c: 20, b: 10, a: 5 });
});

test('ranking + cumulative table: ties share a rank; totals sorted', () => {
  const r = rankRows([
    { id: 'a', points: 150, status: 'finished', steps: 5, elapsed: 10 },
    { id: 'b', points: 190, status: 'finished', steps: 4, elapsed: 20 },
    { id: 'c', points: 150, status: 'finished', steps: 5, elapsed: 10 },
    { id: 'd', points: 0, status: 'playing', steps: 1, elapsed: 0 },
  ]);
  assert.deepEqual(r.map((x) => [x.id, x.rank]), [['b', 1], ['a', 2], ['c', 2], ['d', 4]]);
  const t = standings({ a: 300, b: 120 }, [{ id: 'a', name: 'א' }, { id: 'b', name: 'ב' }, { id: 'c', name: 'ג' }]);
  assert.deepEqual(t.map((x) => [x.id, x.total]), [['a', 300], ['b', 120], ['c', 0]]);
});

test('room codes: 4 letters, no I/O; cleaning user input', () => {
  assert.ok(CODE_RE.test('ABCD'));
  for (const bad of ['ABC', 'ABCDE', 'AB1D', 'ABIO', 'abcd']) assert.ok(!CODE_RE.test(bad), bad);
  assert.equal(cleanCode(' ab-cd '), 'ABCD');
  assert.equal(cleanCode('kmzt9'), 'KMZT');
  assert.equal(cleanCode('אבגד'), '');
});

test('links: Pages addresses by default, ib-fix.com/sulam when short links are on', () => {
  assert.equal(gameLink(false), SITE);
  assert.equal(roomLink('ABCD', false), `${SITE}?room=ABCD`);
  assert.equal(gameLink(true), SHORT_BASE);
  assert.equal(roomLink('ABCD', true), 'https://ib-fix.com/sulam/ABCD');
  assert.ok(shortLinksOn('1') && shortLinksOn('true') && !shortLinksOn('0') && !shortLinksOn(undefined));
  assert.match(roomMessage('דנה', 'ABCD', false), /דנה.*ABCD.*\?room=ABCD/);
  assert.match(gameMessage(true), /https:\/\/ib-fix\.com\/sulam$/);
});

test('roomFromUrl: App Links / deep links → room code (case-insensitive), anything else → null', () => {
  assert.equal(roomFromUrl('https://ib-fix.com/sulam/abcd'), 'ABCD');
  assert.equal(roomFromUrl('https://ib-fix.com/sulam/KMZT/'), 'KMZT');
  assert.equal(roomFromUrl(`${SITE}?room=qwer`), 'QWER');
  for (const bad of ['http://ib-fix.com/sulam/ABCD', 'https://ib-fix.com/sulam/AB', 'https://ib-fix.com/wiki/ABCD', `${SITE}?room=1234`, 'nonsense']) assert.equal(roomFromUrl(bad), null, bad);
});

test('share targets: WhatsApp / Telegram / email carry the ready-made message', () => {
  const text = roomMessage('דנה', 'ABCD', false), link = roomLink('ABCD', false);
  const t = shareTargets({ text, link });
  assert.ok(t.whatsapp.startsWith('https://wa.me/?text='));
  assert.equal(decodeURIComponent(t.whatsapp.split('text=')[1]), text);
  assert.ok(t.telegram.includes(`url=${encodeURIComponent(link)}`));
  assert.ok(!decodeURIComponent(t.telegram.split('&text=')[1]).includes(link));
  assert.ok(t.email.startsWith('mailto:?subject='));
});

test('daily calendar: week mixes lengths; streak continues on consecutive days only', () => {
  assert.equal(dayIndex(DAILY_FROM), 0);
  assert.equal(dayIndex(dateKey(addDays(DAILY_FROM, 10))), 10);
  const lens = new Set(Array.from({ length: 7 }, (_, i) => dailyParams(dateKey(addDays('2027-01-03', i))).len));
  assert.deepEqual([...lens].sort(), [3, 4, 5]);
  assert.equal(nextStreak(null, 0, '2027-01-05'), 1);
  assert.equal(nextStreak('2027-01-04', 3, '2027-01-05'), 4);
  assert.equal(nextStreak('2027-01-05', 4, '2027-01-05'), 4);
  assert.equal(nextStreak('2027-01-02', 9, '2027-01-05'), 1);
  assert.equal(nextStreak('2027-02-28', 2, '2027-03-01'), 3, 'month boundary');
  assert.equal(currentStreak('2027-01-04', 3, '2027-01-05'), 3);
  assert.equal(currentStreak('2027-01-03', 3, '2027-01-05'), 0);
  const ms = msToMidnight(new Date(2027, 0, 5, 23, 0, 0));
  assert.equal(ms, 3600000);
});

test('shipped daily.json: one valid puzzle per day per language, par = shortest, same seed fallback rules', () => {
  const daily = json('data/daily.json');
  assert.equal(daily.from, DAILY_FROM);
  for (const lang of ['he', 'en']) {
    assert.equal(daily.days[lang].length, DAILY_DAYS);
    daily.days[lang].forEach(([start, target, par, path], k) => {
      const { len, min, max } = dailyParams(dateKey(addDays(DAILY_FROM, k)));
      const words = path.split(' ');
      assert.equal(start.length, len);
      // days already played when the common-word list was introduced (until 2026-12-04) kept their words
      if (k > dayIndex('2026-12-04')) assert.ok(par >= min && par <= max, `${lang} day ${k} par ${par}`);
      assert.ok(isCommonPath(dict(lang, len), words, { ends: false }), `rare word in daily ${lang} ${k}: ${path}`);
      assert.equal(words.length - 1, par);
      assert.equal(words[0], start); assert.equal(words.at(-1), target);
      if (k % 25 === 0) assert.equal(shortestPath(dict(lang, len), start, target).length - 1, par);
      for (let i = 1; i < words.length; i++) assert.equal(diffCount(words[i], words[i - 1]), 1);
    });
  }
  // the runtime fallback generator is reproducible (devices past the calendar agree)
  const a = generatePuzzle(dict('he', 4), { rng: rngFrom('daily-he-2029-02-11'), minSteps: 4, maxSteps: 6, tries: 400 });
  const b = generatePuzzle(dict('he', 4), { rng: rngFrom('daily-he-2029-02-11'), minSteps: 4, maxSteps: 6, tries: 400 });
  assert.deepEqual(a, b);
});

test('shipped levels.json: 40 levels per language and length, legal paths, slowly rising difficulty, no repeats', () => {
  const levels = json('data/levels.json');
  for (const lang of ['he', 'en']) for (const n of [3, 4, 5]) {
    const list = levels[`${lang}-${n}`];
    assert.equal(list.length, 40);
    const seen = new Set();
    list.forEach((l, i) => {
      assert.equal(l.id, i + 1);
      const d = dict(lang, n);
      assert.ok(l.path.every((w) => isWord(d, w)));
      assert.ok(isCommonPath(d, l.path), `rare word in level ${lang}-${n} ${l.id}: ${l.path.join(' ')}`);
      assert.equal(l.path.length - 1, l.par);
      assert.ok(!seen.has(l.start) && !seen.has(l.target), `${lang}-${n} #${l.id} repeats a word`);
      seen.add(l.start); seen.add(l.target);
    });
    assert.ok(list[0].par <= list[39].par);
    assert.ok(list.slice(0, 5).every((l) => l.par === 3), 'first levels are short');
  }
});
