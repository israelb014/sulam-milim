// Test helpers: type words on the in-app keyboard (Hebrew is typed by tapping keys, like a real player).
export const BASE = '/sulam-milim/';
const FIN = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
/** Tap a word on the keyboard (a full word submits itself) and wait until the move is judged. */
export async function typeWord(page, word) {
  const before = await page.evaluate(() => window.__sm?.game?.words.length);
  for (const ch of word) await page.locator(`.key[data-k="${FIN[ch] || ch}"]`).click();
  await page.waitForFunction(([b]) => (window.__sm?.game?.words.length ?? 0) !== b || !!document.querySelector('.err-banner:not([hidden])'), [before]);
  await page.waitForTimeout(150);
}
/** Play the stored shortest solution of the current puzzle. */
export async function solve(page) {
  const path = await currentPath(page);
  for (const w of path.slice(1)) await typeWord(page, w);
  return path;
}
/** Today's puzzle / a level from the shipped data (to know a solution). */
export async function levelData(page, key, id) {
  return page.evaluate(([k, i]) => fetch(`${location.pathname}data/levels.json`).then((r) => r.json()).then((j) => j[k][i - 1]), [key, id]);
}
/** The solution path the play screen holds (exposed for tests on window.__sm). */
export async function currentPath(page) {
  await page.waitForFunction(() => window.__sm?.game?.path && document.querySelector('.play .kbd'));
  return page.evaluate(() => window.__sm.game.path);
}
