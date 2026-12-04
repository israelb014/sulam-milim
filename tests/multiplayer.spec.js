// Multiplayer with simulated clients (separate browser contexts on the fake Supabase Realtime hub):
// create / join (code + invite link), lobby + ready, the same puzzle for everyone, live progress without words,
// scoring + podium + cumulative table, reload / reconnect, host leaving → host moves on, full room (5 max).
import { test, expect, seeded } from './fixtures.js';
import { BASE, typeWord, solve, currentPath } from './helpers.js';
import { display } from '../src/lib/ladder.js';

async function createRoom(page, { len = '3', rounds = '3', timer = 'false', diff = 'easy' } = {}) {
  await page.goto(`${BASE}#/create`);
  await page.locator(`.seg[data-key="len"] button[data-v="${len}"]`).click();
  await page.locator(`.seg[data-key="rounds"] button[data-v="${rounds}"]`).click();
  await page.locator(`.seg[data-key="timer"] button[data-v="${timer}"]`).click();
  await page.locator(`.seg[data-key="diff"] button[data-v="${diff}"]`).click();
  const code = (await page.locator('.code-v').textContent()).trim();
  await page.locator('[data-act="open"]').click();
  await expect(page.locator('.lobby-title')).toContainText('1/5');
  return code;
}
async function joinByCode(page, code) {
  await page.goto(`${BASE}#/join`);
  await page.locator('#code').fill(code.toLowerCase());
  await page.locator('[data-act="join"]').click();
  await expect(page.locator('.lobby-title')).toBeVisible();
}

test.describe('rooms', () => {
  test.use({ seed: seeded('דנה', 1) });

  test('3 players: same puzzle, live progress without words, scoring, podium, totals, next round', async ({ page, newPlayer }) => {
    const code = await createRoom(page);
    expect(code).toMatch(/^[A-HJ-NP-Z]{4}$/);
    const p1 = await newPlayer('יואב', { avatar: 4 });
    const p2 = await newPlayer('מאיה', { avatar: 7 });
    await joinByCode(p1.page, code);
    await p2.page.goto(`${BASE}?room=${code}`); // invite link
    await p2.page.locator('[data-act="join"]').click();
    await expect(page.locator('.lobby-title')).toContainText('3/5');
    await expect(page.locator('.lobby-players')).toContainText('יואב');
    await expect(page.locator('.lobby-players')).toContainText('מאיה');
    await expect(p1.page.locator('.settings-chip')).toContainText('3 אותיות');
    await p1.page.locator('[data-act="ready"]').click();
    await p2.page.locator('[data-act="ready"]').click();
    await expect(page.locator('.start-btn')).not.toHaveClass(/wait/);
    await page.locator('[data-act="start"]').click();

    // everyone gets the same puzzle
    const paths = await Promise.all([page, p1.page, p2.page].map((pg) => currentPath(pg)));
    expect(paths[1]).toEqual(paths[0]);
    expect(paths[2]).toEqual(paths[0]);
    const path = paths[0];
    await page.waitForFunction(() => !document.querySelector('.countdown:not(.gone)'), null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(4200); // countdown

    // p1 plays one word: the host sees the step count but not the word
    await typeWord(p1.page, path[1]);
    await expect(page.locator(`.race-strip`)).toContainText('1');
    const hostText = await page.locator('.race-strip').innerText();
    expect(hostText.split(/[^\p{L}]+/u)).not.toContain(display(path[1]));

    // host finishes first → live race screen, still no words of others
    await solve(page);
    await expect(page.locator('.race')).toBeVisible();
    await expect(page.locator('.rp-txt')).toContainText('1/3');
    // whole words only ("שחק" is part of "השחקנים" in the screen text)
    expect((await page.locator('.race').innerText()).split(/[^\p{L}]+/u)).not.toContain(display(path[1]));

    for (const w of path.slice(2)) await typeWord(p1.page, w);
    // p2 takes a detour via hints (in rooms a hint needs no confirmation)
    while (await p2.page.evaluate(() => window.__sm.game.status === 'playing')) {
      await p2.page.locator('[data-act="hint"]').click();
      await p2.page.waitForTimeout(250);
    }

    // results: podium + revealed ladders + cumulative table
    for (const pg of [page, p1.page, p2.page]) await expect(pg.locator('.podium')).toBeVisible({ timeout: 20000 });
    await expect(page.locator('.round-ladders .rl.best')).toContainText(`${path.length - 1}`);
    await expect(page.locator('.round-ladders')).toContainText(display(path[1]));
    const totals = await page.locator('.totals .tot').allInnerTexts();
    expect(totals.length).toBe(3);
    expect(totals[0]).toContain('דנה'); // fastest + minimum steps
    expect(totals[2]).toContain('מאיה'); // hints cost points
    await expect(p1.page.locator('.round-actions')).toContainText('מחכים למארח');
    await page.locator('[data-act="next"]').click();
    const next = await currentPath(p1.page);
    expect(next).not.toEqual(path);
    await expect(p1.page.locator('.play .head, .play')).toContainText('סבב 2/3');
  });

  test('reload mid-round resumes the same round with the moves kept; host leaving hands the room over', async ({ page, newPlayer }) => {
    const code = await createRoom(page, { len: '4' });
    const p1 = await newPlayer('נועם');
    const p2 = await newPlayer('שירה');
    await joinByCode(p1.page, code);
    await joinByCode(p2.page, code);
    await expect(page.locator('.lobby-title')).toContainText('3/5');
    await page.locator('[data-act="start"]').click();
    await page.getByRole('button', { name: 'להתחיל' }).click(); // not everyone pressed "ready"
    const path = await currentPath(p1.page);
    await p1.page.waitForTimeout(4300);
    await typeWord(p1.page, path[1]);
    await p1.page.reload();
    await expect.poll(() => p1.page.evaluate(() => window.__sm?.game?.steps), { timeout: 20000 }).toBe(1);
    expect(await p1.page.evaluate(() => window.__sm.game.path)).toEqual(path);

    // host leaves the room → someone else becomes host and can run the round to its end
    await page.locator('[data-act="exit"]').click();
    await page.locator('.dialog, [role="dialog"]').last().getByRole('button', { name: 'יציאה', exact: true }).click();
    await expect(page.locator('.daily-card')).toBeVisible();
    for (const w of path.slice(2)) await typeWord(p1.page, w);
    await solve(p2.page);
    const results = [p1.page.locator('.podium'), p2.page.locator('.podium')];
    for (const r of results) await expect(r).toBeVisible({ timeout: 25000 });
    const hostNow = await Promise.all([p1.page, p2.page].map((pg) => pg.locator('[data-act="next"]').count()));
    expect(hostNow.reduce((a, b) => a + b)).toBe(1);
  });

  test('a room holds 5 players; the 6th gets a clear "room is full" message', async ({ page, newPlayer }) => {
    const code = await createRoom(page);
    const names = ['אבי', 'בתיה', 'גיל', 'דור'];
    for (const n of names) { const p = await newPlayer(n); await joinByCode(p.page, code); }
    await expect(page.locator('.lobby-title')).toContainText('5/5');
    const late = await newPlayer('הדס');
    await late.page.goto(`${BASE}#/join`);
    await late.page.locator('#code').fill(code);
    await late.page.locator('[data-act="join"]').click();
    await expect(late.page.locator('.err-banner')).toContainText('החדר מלא', { timeout: 20000 });
    await expect(page.locator('.lobby-title')).toContainText('5/5');
  });

  test('joining a code nobody opened says the room was not found', async ({ page }) => {
    await page.goto(`${BASE}#/join`);
    await page.locator('#code').fill('ZZZZ');
    await page.locator('[data-act="join"]').click();
    await expect(page.locator('.err-banner')).toContainText('לא מצאנו חדר', { timeout: 20000 });
  });

  test('quick reactions and the walkie-talkie button reach the other players in the lobby', async ({ page, newPlayer }) => {
    const code = await createRoom(page);
    const p1 = await newPlayer('עומר');
    await joinByCode(p1.page, code);
    await expect(page.locator('.wk-mic')).toBeVisible();
    await expect(page.locator('.wk-label')).toContainText('לחץ ודבר');
    await p1.page.locator('.wk-react-toggle').click();
    await p1.page.locator('.wk-react[data-e="2"]').click();
    await expect(page.locator('.reaction-float')).toHaveCount(1, { timeout: 5000 });
    await expect(page.locator('.reaction-float svg')).toBeVisible();
  });
});
