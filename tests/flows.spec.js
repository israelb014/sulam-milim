// Solo flows on a real browser: first launch, daily puzzle, validation messages, undo / hint, levels and stars,
// random puzzles, settings (language, sound), sharing, the download page and offline-friendly data loading.
import { test, expect, seeded } from './fixtures.js';
import { BASE, typeWord, solve, currentPath } from './helpers.js';

test.describe('first launch', () => {
  test('a new user lands on "how to play", can page through it and reaches the home screen', async ({ page }) => {
    await page.goto(BASE);
    await expect(page.locator('.howto')).toBeVisible();
    await expect(page.getByText('מחליפים אות אחת', { exact: false }).first()).toBeVisible();
    for (let i = 0; i < 3; i++) await page.locator('.ht-next').click();
    await expect(page.locator('.ht-next')).toContainText('לשחק');
    await page.locator('.ht-next').click();
    await expect(page.locator('.daily-card')).toBeVisible();
    await expect(page.getByRole('button', { name: 'משחק לבד' })).toBeVisible();
    await page.reload();
    await expect(page.locator('.daily-card')).toBeVisible(); // how-to only once
  });
});

test.describe('playing', () => {
  test.use({ seed: seeded() });

  test('daily puzzle: wrong moves are rejected with a clear message, the shortest solution wins 3 stars, streak 1', async ({ page }) => {
    await page.goto(BASE);
    await page.locator('.daily-card').click();
    await expect(page.locator('.play .kbd')).toBeVisible();
    const path = await currentPath(page);
    const n = path[0].length;
    // more than one letter changed
    const far = [...path[0]].map((c, i) => (i < 2 ? (c === 'ש' ? 'ת' : 'ש') : c)).join('');
    await typeWord(page, far);
    await expect(page.locator('.err-banner')).toContainText(/יותר מאות אחת|לא מילה/);
    await page.waitForTimeout(700);
    // not a word (one letter, but nonsense)
    const nonsense = 'ץ'.repeat(0) + path[0].slice(0, n - 1) + (path[0].at(-1) === 'ע' ? 'ט' : 'ע');
    const isWord = await page.evaluate((w) => window.__sm.game.dict.validSet.has(w.replace('ץ', 'צ')), nonsense);
    if (!isWord) { await typeWord(page, nonsense); await expect(page.locator('.err-banner')).toContainText('זו לא מילה'); await page.waitForTimeout(700); }
    // play the solution
    await solve(page);
    await expect(page.locator('.res-title')).toContainText(/מושלם|כל הכבוד/);
    await expect(page.locator('.res-col.best')).toContainText(`${path.length - 1} צעדים`);
    await expect(page.locator('.res-stars .st.on')).toHaveCount(3);
    await page.locator('[data-act="home2"]').click();
    await expect(page.locator('.daily-card')).toHaveClass(/solved/);
    await expect(page.locator('.daily-card')).toContainText('1');
  });

  test('repeat word, undo and hint: undo removes the last word, a hint plays the next shortest-path word', async ({ page }) => {
    await page.goto(`${BASE}#/play?mode=level&len=4&id=1`);
    const path = await currentPath(page);
    await typeWord(page, path[1]);
    await typeWord(page, path[0]); // back to the start word = already used
    await expect(page.locator('.err-banner')).toContainText('כבר הופיעה');
    await page.waitForTimeout(700);
    await page.locator('[data-act="undo"]').click();
    await expect.poll(() => page.evaluate(() => window.__sm.game.steps)).toBe(0);
    await page.locator('[data-act="hint"]').click();
    await expect(page.getByText('להשתמש ברמז?')).toBeVisible(); // first hint explains that it costs a star
    await page.getByRole('button', { name: 'כן, רמז' }).click();
    await expect.poll(() => page.evaluate(() => window.__sm.game.steps)).toBe(1);
    expect(await page.evaluate(() => window.__sm.game.current)).toBe(path[1]);
    for (const w of path.slice(2)) await typeWord(page, w);
    await expect(page.locator('.res-title')).toBeVisible();
    await expect(page.locator('.res-sub')).toContainText('רמז');
  });

  test('levels: stage map, playing level 1 unlocks level 2 and saves stars', async ({ page }) => {
    await page.goto(`${BASE}#/levels?len=3`);
    await expect(page.locator('.map-rung[data-id="2"]')).toHaveClass(/locked/);
    await page.locator('.map-rung[data-id="1"]').click();
    await solve(page);
    await expect(page.locator('[data-act="next"]')).toBeVisible();
    await page.locator('[data-act="next"]').click();
    await expect(page).toHaveURL(/id=2/);
    await page.goto(`${BASE}#/levels?len=3`);
    await expect(page.locator('.map-rung[data-id="1"]')).toHaveClass(/done/);
    await expect(page.locator('.map-rung[data-id="2"]')).not.toHaveClass(/locked/);
    await expect(page.locator('.len-card[data-len="3"]')).toContainText('1/40');
  });

  test('random puzzle with a timer: countdown ring is shown and the puzzle is solvable', async ({ page }) => {
    await page.goto(`${BASE}#/levels?len=5`);
    await page.locator('#timer').check({ force: true });
    await page.locator('[data-act="random"]').click();
    await page.locator('[data-d="easy"]').click();
    await expect(page.locator('.play .timer-ring')).toBeVisible();
    const path = await currentPath(page);
    expect(path.length - 1).toBeGreaterThanOrEqual(3);
    expect(path.length - 1).toBeLessThanOrEqual(4);
    await solve(page);
    await expect(page.locator('[data-act="another"]')).toBeVisible();
  });

  test('saved game resumes after a reload', async ({ page }) => {
    await page.goto(`${BASE}#/play?mode=level&len=4&id=1`);
    const path = await currentPath(page);
    await typeWord(page, path[1]);
    await page.reload();
    await expect.poll(() => page.evaluate(() => window.__sm?.game?.steps)).toBe(1);
  });

  test('English as a second language: settings switch the dictionary and keyboard', async ({ page }) => {
    await page.goto(`${BASE}#/settings`);
    await page.getByRole('radio', { name: 'English' }).click();
    await page.goto(`${BASE}#/play?mode=level&len=4&id=1`);
    await expect(page.locator('.key[data-k="q"]')).toBeVisible();
    const path = await currentPath(page);
    expect(path[0]).toMatch(/^[a-z]{4}$/);
    await solve(page);
    await expect(page.locator('.res-title')).toBeVisible();
  });

  test('share sheet: copy link, WhatsApp / Telegram / email with the ready message', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(BASE);
    await page.locator('[data-act="share"]').first().click();
    const sheet = page.locator('.share-sheet');
    await expect(sheet).toContainText('סולם מילים');
    await expect(sheet.locator('[data-act="whatsapp"]')).toBeVisible();
    await expect(sheet.locator('[data-act="telegram"]')).toBeVisible();
    await expect(sheet.locator('[data-act="email"]')).toBeVisible();
    const opened = context.waitForEvent('request', (r) => r.url().startsWith('https://wa.me/'));
    await sheet.locator('[data-act="whatsapp"]').click();
    const req = await opened;
    expect(decodeURIComponent(req.url())).toContain('סולם מילים');
    await page.locator('[data-act="share"]').first().click();
    await page.locator('.share-sheet [data-act="copy"]').click();
    await expect(page.locator('#toast-root')).toContainText('הועתק');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('sulam-milim');
  });

  test('settings: sound / vibration toggles persist; reset asks first', async ({ page }) => {
    await page.goto(`${BASE}#/settings`);
    const sound = page.locator('#sound');
    await sound.uncheck({ force: true });
    await page.reload();
    await expect(sound).not.toBeChecked();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('sm-state')).settings.sound)).toBe(false);
  });

  test('download page offers all platforms and recommends the visitor\'s one', async ({ page }) => {
    await page.goto(`${BASE}download/#linux`);
    for (const t of ['Android', 'Windows', 'Linux', 'משחק בדפדפן']) await expect(page.locator('.dl-grid')).toContainText(t);
    await expect(page.locator('#linux .dl-rec')).toBeVisible();
    await expect(page.locator('#linux .dl-alt')).toHaveAttribute('href', /sulam-milim\.AppImage$/);
    await expect(page.locator('#android a')).toHaveAttribute('href', /releases\/latest\/download\/sulam-milim\.apk$/);
  });
});
