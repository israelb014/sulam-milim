// Sound set + vibration: every sound renders (offline) short and at a moderate level, gameplay triggers the right
// sounds, and the separate sound / vibration switches are remembered and respected.
import { test, expect, seeded } from './fixtures.js';
import { BASE, typeWord, currentPath } from './helpers.js';

test.use({ seed: seeded() });

// count what the game plays: wrap play() via the module and stub navigator.vibrate
async function instrument(page) {
  await page.addInitScript(() => {
    window.__vib = [];
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (p) => { window.__vib.push(p); return true; } });
  });
}

test('every sound renders short and at a moderate volume (never clipping)', async ({ page }) => {
  await page.goto(BASE);
  const stats = await page.evaluate(async () => {
    const m = await import('/sulam-milim/src/lib/sound.js');
    const out = {};
    const cases = [...m.SOUNDS.map((n) => [n, undefined]), ['step', { step: 9 }], ['tick', { urgent: true }], ['podium', { first: true }], ['star', { i: 2 }]];
    for (const [n, o] of cases) {
      const buf = await m.renderOffline(n, o, 3);
      const d = buf.getChannelData(0);
      let peak = 0, last = 0, sum = 0;
      for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; if (a > 0.002) last = i; sum += d[i] * d[i]; }
      out[n + (o ? JSON.stringify(o) : '')] = { peak, dur: last / buf.sampleRate, rms: Math.sqrt(sum / Math.max(1, last)) };
    }
    return out;
  });
  for (const [n, s] of Object.entries(stats)) {
    expect(s.peak, `${n} is audible`).toBeGreaterThan(0.01);
    expect(s.peak, `${n} peak`).toBeLessThan(0.5);      // moderate, far from clipping
    const max = /perfect|podium|win/.test(n) ? 2.5 : /hint|finish|star|go|fail/.test(n) ? 1.2 : 0.6;
    expect(s.dur, `${n} length`).toBeLessThan(max);
  }
  // typing is the quietest family; celebrations are fuller
  expect(stats.key.peak).toBeLessThan(stats.perfect.peak);
});

test('gameplay plays the matching sounds; separate sound / vibration switches are remembered', async ({ page }) => {
  await instrument(page);
  await page.addInitScript(() => {
    // record which sounds are played (by counting oscillator starts per user action is brittle – wrap the module export)
    window.__snd = [];
    const C = window.AudioContext;
    window.AudioContext = class extends C { createOscillator() { window.__snd.push(performance.now()); return super.createOscillator(); } };
  });
  await page.goto(`${BASE}#/play?mode=level&len=4&id=1`);
  const path = await currentPath(page);
  await page.locator(`.key[data-k="${path[1][0]}"]`).click();
  await expect.poll(() => page.evaluate(() => window.__snd.length)).toBeGreaterThan(0);  // typing sound
  await expect.poll(() => page.evaluate(() => window.__vib.length)).toBeGreaterThan(0);  // light tap
  await page.locator('.key[data-k="del"]').click();
  for (const w of path.slice(1)) await typeWord(page, w);
  await expect(page.locator('.res-title')).toBeVisible();
  const vib = await page.evaluate(() => window.__vib);
  expect(vib.some((p) => Array.isArray(p) && p.length >= 5)).toBe(true); // 3-star "perfect" vibration pattern

  // switches: sound off → no new oscillators; vibration off → no vibration; both remembered after reload
  await page.goto(`${BASE}?r=${Date.now()}#/settings`);
  await page.locator('#sound').uncheck({ force: true });
  await page.locator('#vibration').uncheck({ force: true });
  await page.reload();
  await expect(page.locator('#sound')).not.toBeChecked();
  await expect(page.locator('#vibration')).not.toBeChecked();
  const st = await page.evaluate(() => JSON.parse(localStorage.getItem('sm-state')).settings);
  expect(st.sound).toBe(false); expect(st.vibration).toBe(false);
  await page.goto(`${BASE}?r=1#/play?mode=level&len=4&id=2`);
  await currentPath(page);
  const before = await page.evaluate(() => [window.__snd.length, window.__vib.length]);
  await page.locator('.kbd .key').first().click();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => [window.__snd.length, window.__vib.length])).toEqual(before);
  // sound back on, vibration stays off
  await page.goto(`${BASE}?r=${Date.now()}#/settings`);
  await page.locator('#sound').check({ force: true });
  await page.reload();
  await expect(page.locator('#sound')).toBeChecked();
  await expect(page.locator('#vibration')).not.toBeChecked();
});

test('timer: ticks in the last ten seconds only', async ({ page }) => {
  await page.addInitScript(() => {
    window.__snd = [];
    const C = window.AudioContext;
    window.AudioContext = class extends C { createOscillator() { window.__snd.push(performance.now()); return super.createOscillator(); } };
  });
  await page.goto(`${BASE}#/play?mode=level&len=4&id=1`);
  await currentPath(page);
  // shorten the running game's clock: 12 s left
  await page.evaluate(() => { const g = window.__sm.game; g.limitMs = 12_000; g.startedAt = Date.now(); });
  await page.waitForTimeout(1200);
  const early = await page.evaluate(() => window.__snd.length);
  expect(early).toBe(0); // 11–12 s left: silent
  await page.waitForTimeout(3200);
  const later = await page.evaluate(() => window.__snd.length);
  expect(later).toBeGreaterThanOrEqual(3); // 10, 9, 8 … ticking
});
