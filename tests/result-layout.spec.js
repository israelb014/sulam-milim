// Win screen: both ladders are fully visible – the start word (bottom rung) is never cut off. Up to 10 rungs the whole
// ladder shows without any inner scrolling; a longer ladder scrolls inside its column and keeps a gap under the start.
import { readFileSync } from 'node:fs';
import { test, expect, seeded } from './fixtures.js';
import { BASE, typeWord, currentPath } from './helpers.js';
import { parseDict, neighbors } from '../src/lib/ladder.js';

test.use({ seed: seeded() });

async function startRungInside(page, scroller) {
  const c = await scroller.boundingBox();
  const tiles = await scroller.locator('.rung.start .tile').first().boundingBox();
  const start = await scroller.locator('.rung.start').boundingBox();
  return { top: start.y - c.y, gap: c.y + c.height - (tiles.y + tiles.height) };
}

for (const [len, id] of [[3, 1], [5, 36]]) {
  test(`result: ladders shown whole, start rung fully visible (${len} letters, level ${id})`, async ({ page }, info) => {
    await page.goto(`${BASE}#/play?mode=level&len=${len}&id=${id}`);
    const path = await currentPath(page);
    for (const w of path.slice(1)) await typeWord(page, w);
    await expect(page.locator('.res-title')).toBeVisible();
    await page.waitForTimeout(700);
    await page.screenshot({ path: info.outputPath(`result-${len}.png`), fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), 'no sideways overflow').toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
    for (const col of await page.locator('.res-col').all()) {
      const c = await col.boundingBox();
      for (const rail of await col.locator('.rail').all()) { const r = await rail.boundingBox(); expect(r.x).toBeGreaterThanOrEqual(c.x); expect(r.x + r.width).toBeLessThanOrEqual(c.x + c.width + 0.5); }
    }
    for (const sc of await page.locator('.res-scroll').all()) {
      const { sh, ch } = await sc.evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight }));
      expect(sh, 'no inner scrolling for a ladder of up to 10 rungs').toBeLessThanOrEqual(ch + 1);
      const r = await startRungInside(page, sc);
      expect(r.top).toBeGreaterThanOrEqual(0);
      expect(r.gap, 'start word not cut off').toBeGreaterThanOrEqual(0);
    }
  });
}

test('result: a long ladder scrolls inside its column with room under the start word', async ({ page }, info) => {
  await page.goto(`${BASE}#/play?mode=level&len=4&id=20`);
  const path = await currentPath(page);
  // a real detour: wander 7 words away, then walk to the target without repeating (BFS that avoids used words)
  const d = parseDict(readFileSync(new URL('../public/dict/he-4.txt', import.meta.url), 'utf8'));
  const target = path.at(-1);
  let walk = null;
  for (let tries = 0; !walk && tries < 50; tries++) {
    const w = [path[0]];
    for (let k = 0; k < 7; k++) {
      const opts = neighbors(d, w.at(-1)).filter((x) => d.familiarSet.has(x) && !w.includes(x) && x !== target);
      if (!opts.length) break;
      w.push(opts[(tries * 7 + k * 3) % opts.length]);
    }
    const prev = new Map([[w.at(-1), null]]); const q = [w.at(-1)];
    while (q.length && !prev.has(target)) { const v = q.shift(); for (const u of neighbors(d, v)) if (!prev.has(u) && !w.includes(u)) { prev.set(u, v); q.push(u); } }
    if (!prev.has(target)) continue;
    const tail = []; for (let v = target; v !== w.at(-1); v = prev.get(v)) tail.unshift(v);
    if (w.length + tail.length > 12) walk = [...w, ...tail];
  }
  expect(walk, 'found a long ladder').toBeTruthy();
  for (const x of walk.slice(1)) await typeWord(page, x);
  await expect(page.locator('.res-title')).toBeVisible();
  await page.waitForTimeout(700);
  const mine = page.locator('.res-scroll').first();
  await expect(mine).toHaveClass(/long/);
  const { sh, ch } = await mine.evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight }));
  expect(sh).toBeGreaterThan(ch);
  expect(ch).toBeLessThan(500); // the stars and buttons stay on screen
  await page.screenshot({ path: info.outputPath('result-long-top.png') });
  await mine.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await page.waitForTimeout(150);
  await page.screenshot({ path: info.outputPath('result-long-bottom.png') });
  const r = await startRungInside(page, mine);
  expect(r.gap, 'gap under the start word when scrolled down').toBeGreaterThanOrEqual(14);
});
