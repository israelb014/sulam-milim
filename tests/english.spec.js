// English mode: the language switch (home + settings, remembered), LTR English interface, an English level played on
// the QWERTY keyboard, and a room in English: the host picks it, a Hebrew-speaking guest follows the room language.
import { test, expect, seeded } from './fixtures.js';
import { BASE, typeWord, solve } from './helpers.js';

test.describe('English mode', () => {
  test.use({ seed: seeded('Dana', 2) });

  test('home toggle switches words + interface to English (LTR), remembered after reload, and back to Hebrew', async ({ page }) => {
    await page.goto(`${BASE}#/`);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('.home-menu')).toContainText('משחק לבד');
    await page.locator('.home-lang [data-lang="en"]').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('.home-menu')).toContainText('Play solo');
    await expect(page.locator('.daily-title')).toHaveText('Daily Puzzle');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('.home-menu')).toContainText('Play with friends');
    // settings show the same switch, already on English
    await page.locator('[data-go="/settings"]').first().click();
    await expect(page.locator('.appbar h1')).toHaveText('Settings');
    await expect(page.locator('.lang-row [data-lang="en"]')).toHaveClass(/on/);
    await page.locator('.lang-row [data-lang="he"]').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('.appbar h1')).toHaveText('הגדרות');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('sm-state')).settings.lang)).toBe('he');
  });

  test('an English level: QWERTY keyboard, capitals, English errors, English result screen', async ({ page }) => {
    await page.goto(`${BASE}#/`);
    await page.locator('.home-lang [data-lang="en"]').click();
    await page.goto(`${BASE}?r=${Date.now()}#/play?mode=level&len=4&id=1`);
    await expect(page.locator('.kbd-en')).toBeVisible();
    const keys = await page.locator('.kbd-en .krow').first().locator('.key[data-k]:not(.wide)').allInnerTexts();
    expect(keys.join('')).toBe('QWERTYUIOP');
    await expect(page.locator('.goal-l')).toHaveText('Target:');
    const goal = await page.locator('.goal-w').innerText();
    expect(goal).toMatch(/^[A-Z]{4}$/);
    // physical keyboard, any case
    const path = await page.evaluate(() => window.__sm.game.path);
    await page.keyboard.type('zzzz'.toUpperCase());
    await expect(page.locator('.err-banner')).toContainText(/Not a word!|more than one letter/);
    await page.waitForTimeout(800);
    await typeWord(page, path[1]);
    expect(await page.evaluate(() => window.__sm.game.words.length)).toBe(2);
    for (const w of path.slice(2)) await typeWord(page, w);
    await expect(page.locator('.res-title')).toHaveText(/Perfect!|Well done!/, { timeout: 8000 });
    await expect(page.locator('.result')).toContainText('Your ladder');
    await expect(page.locator('.result')).toContainText(`Shortest: ${path.length - 1} steps`);
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  });

  test('English room: host picks English, a Hebrew guest follows the room language, plays in English, back to Hebrew after leaving', async ({ page, newPlayer }) => {
    // the host's app is in Hebrew; the room language is chosen on the create screen
    await page.goto(`${BASE}#/create`);
    await expect(page.locator('.seg[data-key="lang"] button[data-v="he"]')).toHaveClass(/on/); // default = app language
    await page.locator('.seg[data-key="lang"] button[data-v="en"]').click();
    await page.locator('.seg[data-key="len"] button[data-v="3"]').click();
    await page.locator('.seg[data-key="timer"] button[data-v="false"]').click();
    await page.locator('.seg[data-key="diff"] button[data-v="easy"]').click();
    const code = (await page.locator('.code-v').textContent()).trim();
    await page.locator('[data-act="open"]').click();
    await expect(page.locator('.lobby-title')).toContainText('Room lobby');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('.room-lang')).toContainText('English');

    const guest = await newPlayer('יואב', { avatar: 4 });
    await guest.page.goto(`${BASE}#/join`);
    await expect(guest.page.locator('html')).toHaveAttribute('dir', 'rtl');
    await guest.page.locator('#code').fill(code);
    await guest.page.locator('[data-act="join"]').click();
    await expect(guest.page.locator('.lobby-title')).toContainText('Room lobby - 2/5');
    await expect(guest.page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(guest.page.locator('.room-lang')).toContainText('English');
    await expect(guest.page.locator('.settings-chip')).toContainText('3 letters');

    await guest.page.locator('[data-act="ready"]').click();
    await page.locator('[data-act="start"]').click();
    for (const pg of [page, guest.page]) await expect(pg.locator('.kbd-en')).toBeVisible();
    const path = await guest.page.evaluate(() => window.__sm.game.path);
    expect(path.every((w) => /^[a-z]{3}$/.test(w))).toBe(true);
    await page.waitForTimeout(4200); // countdown
    await solve(guest.page);
    await solve(page);
    for (const pg of [page, guest.page]) await expect(pg.locator('.podium')).toBeVisible({ timeout: 20000 });
    await expect(guest.page.locator('.round .appbar h1')).toHaveText('Round results');

    // leaving the room: the guest's own language (Hebrew) comes back
    await guest.page.locator('[data-act="leave"]').click();
    await guest.page.locator('[data-close="ok"]').click();
    await expect(guest.page.locator('.home-menu')).toContainText('משחק לבד');
    await expect(guest.page.locator('html')).toHaveAttribute('dir', 'rtl');
  });

  test('Hebrew room stays Hebrew for an English-speaking guest', async ({ page, newPlayer }) => {
    await page.goto(`${BASE}#/create`);
    await page.locator('[data-act="open"]').click();
    await expect(page.locator('.lobby-title')).toContainText('לובי החדר');
    await expect(page.locator('.room-lang')).toContainText('עברית');
    const code = await page.evaluate(() => location.hash.match(/code=([A-Z]{4})/)[1]);
    const guest = await newPlayer('Sam', { avatar: 5, extra: { settings: { lang: 'en' } } });
    await guest.page.goto(`${BASE}#/join?code=${code}`);
    await expect(guest.page.locator('.appbar h1')).toHaveText('Join a room');
    await guest.page.locator('[data-act="join"]').click();
    await expect(guest.page.locator('.lobby-title')).toContainText('לובי החדר - 2/5');
    await expect(guest.page.locator('html')).toHaveAttribute('dir', 'rtl');
  });
});
