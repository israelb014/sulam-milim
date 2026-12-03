// Unit tests for the Electron shell's own code (no Electron needed). Run: node --test tests/unit
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const lib = require('../../desktop/lib.cjs');
const { createReporter, scrub, loadConfig } = require('../../desktop/crash-reporter.cjs');
const CFG = JSON.parse(readFileSync(new URL('../../config/crash-reporting.json', import.meta.url)));


// Desktop shell (desktop/lib.cjs): the game is bundled and served from app://sulam/ – works offline.
test('isAppUrl: only the bundled game (app://sulam/) stays in the window', () => {
  assert.equal(lib.isAppUrl('app://sulam/index.html'), true);
  assert.equal(lib.isAppUrl('app://sulam/#/play'), true);
  assert.equal(lib.isAppUrl('app://evil/index.html'), false);
  assert.equal(lib.isAppUrl('https://israelb014.github.io/sulam-milim/'), false);
  assert.equal(lib.isAppUrl('file:///etc/passwd'), false);
  assert.equal(lib.isAppUrl('not a url'), false);
});

test('resolveAppFile: maps into the web root, refuses path traversal', () => {
  const root = '/opt/sulam/web';
  assert.equal(lib.resolveAppFile('app://sulam/', root), '/opt/sulam/web/index.html');
  assert.equal(lib.resolveAppFile('app://sulam/dict/he-4.txt', root), '/opt/sulam/web/dict/he-4.txt');
  assert.equal(lib.resolveAppFile('app://sulam/assets/x.js?v=1', root), '/opt/sulam/web/assets/x.js');
  // dot segments (plain or %2e-encoded) can never leave the root
  for (const u of ['app://sulam/../../etc/passwd', 'app://sulam/%2e%2e/%2e%2e/etc/passwd', 'app://sulam/a/..%2f..%2f..%2fetc/passwd']) {
    const f = lib.resolveAppFile(u, root);
    assert.ok(f === null || f.startsWith(root + '/'), `${u} → ${f}`);
  }
  assert.equal(lib.resolveAppFile('app://other/index.html', root), null);
  assert.equal(lib.resolveAppFile('https://x/index.html', root), null);
});

test('mimeOf: correct types for the bundled files (dictionaries are UTF-8 text)', () => {
  assert.equal(lib.mimeOf('a/index.html'), 'text/html; charset=utf-8');
  assert.equal(lib.mimeOf('dict/he-3.txt'), 'text/plain; charset=utf-8');
  assert.equal(lib.mimeOf('x.woff2'), 'font/woff2');
  assert.equal(lib.mimeOf('x.unknown'), 'application/octet-stream');
});

test('isExternalLink: web pages and mailto (share by email) – nothing else', () => {
  assert.equal(lib.isExternalLink('https://wa.me/?text=x'), true);
  assert.equal(lib.isExternalLink('mailto:?subject=a&body=b'), true);
  assert.equal(lib.isExternalLink('javascript:alert(1)'), false);
  assert.equal(lib.isExternalLink('file:///etc/passwd'), false);
  assert.equal(lib.isExternalLink('app://sulam/'), false);
});

test('updateMode: auto update for exe/AppImage, banner for deb, none in dev', () => {
  assert.equal(lib.updateMode({ isPackaged: false, platform: 'win32' }), 'none');
  assert.equal(lib.updateMode({ isPackaged: true, platform: 'win32' }), 'auto');
  assert.equal(lib.updateMode({ isPackaged: true, platform: 'linux', appImage: '/x.AppImage' }), 'auto');
  assert.equal(lib.updateMode({ isPackaged: true, platform: 'linux' }), 'deb-banner');
});

test('media permission: microphone only for the bundled game, never camera / other origins', () => {
  assert.equal(lib.allowPermission('media', 'app://sulam/index.html', { mediaTypes: ['audio'] }), true);
  assert.equal(lib.allowPermission('media', 'app://sulam/index.html', { mediaTypes: ['video'] }), false);
  assert.equal(lib.allowPermission('media', 'app://sulam/index.html', { mediaTypes: ['audio', 'video'] }), false);
  assert.equal(lib.allowPermission('media', 'https://evil.example/', { mediaTypes: ['audio'] }), false);
  assert.equal(lib.allowPermission('geolocation', 'app://sulam/index.html'), false);
  assert.equal(lib.allowPermission('clipboard-sanitized-write', 'app://sulam/index.html'), true);
});

test('main process registers app:// as privileged and opens external links in the browser', () => {
  const main = readFileSync(new URL('../../desktop/main.cjs', import.meta.url), 'utf8');
  assert.match(main, /registerSchemesAsPrivileged/);
  assert.match(main, /setWindowOpenHandler/);
  assert.match(main, /will-navigate/);
  const pkg = JSON.parse(readFileSync(new URL('../../desktop/package.json', import.meta.url), 'utf8'));
  const root = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.version, root.version, 'desktop and web versions match');
});

test('desktop crash reporter reads the single config file', () => {
  assert.deepEqual(loadConfig(), CFG);
});

function fakeFetch(fail = () => false) {
  const calls = [];
  const fn = async (url, opts) => { if (fail()) throw new Error('offline'); calls.push({ url, body: JSON.parse(opts.body) }); return { ok: true, status: 200 }; };
  fn.calls = calls;
  return fn;
}
const tmpStore = () => join(mkdtempSync(join(tmpdir(), 'smcr-')), 'q.json');

test('reporter: payload has app, version, platform, message, stack, screen; scrubbed', async () => {
  const f = fakeFetch();
  const r = createReporter({ config: CFG, storeFile: tmpStore(), fetchFn: f, version: '1.0.1', platform: 'win32' });
  const e = new Error('failed at C:\\Users\\israel\\AppData room-KMZT ?room=QWER a@b.co');
  r.report(e, 'main');
  await r.flush();
  assert.equal(f.calls.length, 1);
  const b = f.calls[0].body;
  assert.equal(f.calls[0].url, 'https://ntfy.sh/');
  assert.equal(b.topic, CFG.topic);
  assert.match(b.title, /סולם מילים 1\.0\.1 · desktop-win32/);
  assert.match(b.message, /מסך: main/);
  assert.doesNotMatch(JSON.stringify(b), /israel|KMZT|QWER|a@b\.co/);
});

test('reporter: at most 5 per hour, the rest waits in the queue', async () => {
  let t = 1_000_000;
  const f = fakeFetch();
  const store = tmpStore();
  const r = createReporter({ config: CFG, storeFile: store, fetchFn: f, now: () => t });
  for (let i = 0; i < 8; i++) { r.report(new Error(`e${i}`)); await r.flush(); }
  assert.equal(f.calls.length, 5);
  assert.equal(r._load().queue.length, 3);
  t += 3_600_001;
  await r.flush();
  assert.equal(f.calls.length, 8);
  assert.equal(r._load().queue.length, 0);
});

test('reporter: offline → queued, sent when the network is back; duplicates once', async () => {
  let offline = true;
  const f = fakeFetch(() => offline);
  const r = createReporter({ config: CFG, storeFile: tmpStore(), fetchFn: f });
  r.report(new Error('x')); r.report(new Error('x'));
  await r.flush();
  assert.equal(f.calls.length, 0);
  assert.equal(r._load().queue.length, 1);
  offline = false;
  await r.flush();
  assert.equal(f.calls.length, 1);
});

test('reporter: disabled → never sends', async () => {
  const f = fakeFetch();
  const r = createReporter({ config: CFG, storeFile: tmpStore(), fetchFn: f, enabled: false });
  r.report(new Error('x')); await r.flush();
  assert.equal(f.calls.length, 0);
});

test('scrub removes home directories', () => {
  assert.equal(scrub('/home/dana/x and /Users/dan/y'), '/home/[user]/x and /Users/[user]/y');
});

