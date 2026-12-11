// Shared Playwright fixtures: every context gets the Supabase Realtime mock and a network wall (no real external
// hosts). Page errors and console errors are collected and fail the test.
import { test as base, expect } from '@playwright/test';
import { RealtimeHub } from './mocks/supabase-mock.js';

const LOCAL = new Set(['localhost', '127.0.0.1']);
export const BENIGN_CONSOLE = [/Failed to load resource/, /net::ERR_/, /falling back to REST API/, /WebSocket connection to .* failed/];

/** Install mocks on a context; `state` pre-seeds localStorage (e.g. skip the how-to, set a nickname). */
export async function installMocks(context, { hub, tag = 'p1', state = null } = {}) {
  const ntfy = [], blocked = [];
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (LOCAL.has(url.hostname)) return route.fallback();
    if (url.hostname.endsWith('supabase.co') && hub) return hub.handleRest(route);
    if (url.hostname === 'ntfy.sh') { ntfy.push({ url: url.toString(), body: route.request().postData() }); return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, json: { id: 'x' } }); }
    blocked.push(url.toString());
    return route.abort('blockedbyclient');
  });
  if (hub) await hub.attach(context, tag);
  if (state) await context.addInitScript((s) => { if (!localStorage.getItem('sm-state')) localStorage.setItem('sm-state', JSON.stringify(s)); }, state);
  const setOffline = async (off) => { await context.setOffline(off); hub?.setOffline(tag, off); };
  return { ntfy, blocked, tag, setOffline };
}

export function watchErrors(page, label = '') {
  const errors = [];
  page.on('pageerror', (e) => errors.push(`${label}pageerror: ${e.message}\n${(e.stack || '').split('\n').slice(0, 4).join('\n')}`));
  page.on('console', (m) => { if (m.type() === 'error' && !BENIGN_CONSOLE.some((r) => r.test(m.text()))) errors.push(`${label}console.error: ${m.text()}`); });
  page.on('crash', () => errors.push(`${label}page crashed`));
  return errors;
}

/** A returning player: how-to seen, nickname + avatar chosen. */
export const seeded = (name = 'דנה', avatar = 2, extra = {}) => ({ seenHowto: true, profile: { id: `id${Math.random().toString(36).slice(2, 10)}`, name, avatar }, ...extra });

export const test = base.extend({
  hub: async ({}, use) => { await use(new RealtimeHub()); },
  seed: [null, { option: true }],
  mocks: [async ({ context, hub, seed }, use) => { await use(await installMocks(context, { hub, tag: 'main', state: seed })); }, { auto: true }],
  errors: [async ({ page }, use, info) => {
    const errs = watchErrors(page);
    await use(errs);
    if (!info.annotations.some((a) => a.type === 'allow-errors')) expect(errs, 'page/console errors').toEqual([]);
  }, { auto: true }],
  /** Extra device (browser context) on the same Realtime hub. */
  newPlayer: async ({ browser, hub }, use, info) => {
    const made = [];
    await use(async (name = 'שחקן', { viewport = { width: 390, height: 844 }, avatar = 3, extra = {} } = {}) => {
      const context = await browser.newContext({ viewport, locale: 'he-IL', hasTouch: true });
      const m = await installMocks(context, { hub, tag: name, state: seeded(name, avatar, extra) });
      const page = await context.newPage();
      const errors = watchErrors(page, `[${name}] `);
      const p = { context, page, name, errors, ...m };
      made.push(p);
      return p;
    });
    const errs = made.flatMap((p) => p.errors);
    for (const p of made) await p.context.close().catch(() => {});
    if (!info.annotations.some((a) => a.type === 'allow-errors')) expect(errs, 'player page/console errors').toEqual([]);
  },
});
export { expect };
