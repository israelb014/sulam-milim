// ib-fix.com/sulam short links (ibfix-sulam/): redirect rules checked with curl and real User-Agents against `php -S`
// (tests/router.php does what wiki/.htaccess does on the server). GitHub's releases API is a local fake – no network.
// Also: the assetlinks.json statement (App Links) and the merge into an existing file.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mergeAssetLinks } from '../../scripts/merge-assetlinks.mjs';

const ROOT = new URL('../../ibfix-sulam/', import.meta.url).pathname;
const SITE = 'https://israelb014.github.io/sulam-milim/';
const DL = `${SITE}download/`;
const APK = 'https://github.com/israelb014/sulam-milim/releases/download/v1.1.0/sulam-milim.apk';
const EXE = 'https://github.com/israelb014/sulam-milim/releases/download/v1.1.0/sulam-milim-setup.exe';
const UA = {
  android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  linux: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  ipad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  chromeos: 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  bot: 'curl/8.5.0',
};

let api, php, port, cacheDir, fakeDir;
const release = () => ({
  tag_name: 'v1.1.0',
  assets: [
    { name: 'latest.yml', browser_download_url: 'https://github.com/israelb014/sulam-milim/releases/download/v1.1.0/latest.yml' },
    { name: 'sulam-milim-setup.exe.blockmap', browser_download_url: `${EXE}.blockmap` },
    { name: 'sulam-milim-setup.exe', browser_download_url: EXE },
    { name: 'sulam-milim.apk', browser_download_url: APK },
    { name: 'evil.apk', browser_download_url: 'https://evil.example/x.apk' },
  ],
});
// the fake API runs in its own php -S process (curl here is synchronous and would block an in-process server)
const setApiMode = (m) => writeFileSync(join(fakeDir, 'mode'), m);
const apiHits = () => { try { return readFileSync(join(fakeDir, 'hits'), 'utf8').length; } catch { return 0; } };
const NOPROXY = { no_proxy: '127.0.0.1,localhost', NO_PROXY: '127.0.0.1,localhost' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitUp(p) { for (let i = 0; i < 80; i++) { try { execFileSync('curl', ['-s', '--noproxy', '*', '-o', '/dev/null', `http://127.0.0.1:${p}/`]); return; } catch { await sleep(100); } } throw new Error(`port ${p} did not start`); }

before(async () => {
  fakeDir = mkdtempSync(join(tmpdir(), 'sm-fakeapi-'));
  writeFileSync(join(fakeDir, 'release.json'), JSON.stringify(release()));
  setApiMode('ok');
  cacheDir = mkdtempSync(join(tmpdir(), 'sm-ibfix-'));
  port = 18000 + Math.floor(Math.random() * 1000);
  const apiPort = port + 1000;
  api = spawn('php', ['-S', `127.0.0.1:${apiPort}`, join(ROOT, 'tests/fake-github-api.php')], { env: { ...process.env, SM_FAKE_DIR: fakeDir }, stdio: 'ignore' });
  php = spawn('php', ['-S', `127.0.0.1:${port}`, '-t', ROOT, join(ROOT, 'tests/router.php')], {
    env: { ...process.env, ...NOPROXY, SM_RELEASES_API: `http://127.0.0.1:${apiPort}/releases/latest`, SM_CACHE_DIR: cacheDir },
    stdio: 'ignore',
  });
  await waitUp(apiPort); await waitUp(port);
});
after(() => { php?.kill(); api?.kill(); rmSync(cacheDir, { recursive: true, force: true }); rmSync(fakeDir, { recursive: true, force: true }); });

/** curl a path; returns {code, location, headers}. Never follows redirects. */
function curl(path, ua = UA.bot) {
  const out = execFileSync('curl', ['-s', '--noproxy', '*', '-o', '/dev/null', '-D', '-', '-A', ua, '--max-time', '10', `http://127.0.0.1:${port}${path}`], { encoding: 'utf8' });
  const lines = out.split(/\r?\n/);
  const code = Number(lines[0].split(' ')[1]);
  const headers = Object.fromEntries(lines.slice(1).filter((l) => l.includes(':')).map((l) => [l.slice(0, l.indexOf(':')).toLowerCase(), l.slice(l.indexOf(':') + 1).trim()]));
  return { code, location: headers.location, headers };
}
const resetCache = () => { rmSync(cacheDir, { recursive: true, force: true }); execFileSync('mkdir', ['-p', cacheDir]); rmSync(join(fakeDir, 'hits'), { force: true }); };

test('/sulam by device: Android → latest APK, Windows → latest .exe, Linux → download page #linux, iPhone/iPad/Mac → play in browser', () => {
  resetCache(); setApiMode('ok');
  assert.equal(curl('/sulam', UA.android).location, APK);
  assert.equal(curl('/sulam/', UA.windows).location, EXE);
  assert.equal(curl('/sulam', UA.linux).location, `${DL}#linux`);
  for (const k of ['iphone', 'ipad', 'mac', 'chromeos', 'bot']) assert.equal(curl('/sulam', UA[k]).location, SITE, k);
});

test('every redirect is a 302 with no-cache headers (and Vary: User-Agent)', () => {
  for (const [path, ua] of [['/sulam', UA.android], ['/sulam', UA.iphone], ['/sulam/ABCD', UA.windows], ['/sulam/nope', UA.linux]]) {
    const r = curl(path, ua);
    assert.equal(r.code, 302, `${path} ${ua}`);
    assert.match(r.headers['cache-control'], /no-store/);
    assert.match(r.headers['cache-control'], /no-cache/);
    assert.match(r.headers['cache-control'], /max-age=0/);
    assert.equal(r.headers.pragma, 'no-cache');
    assert.equal(r.headers.expires, '0');
    assert.match(r.headers.vary, /User-Agent/);
  }
});

test('room links: /sulam/{4-letter code, any case} → game ?room=CODE; anything else → the game home page', () => {
  assert.equal(curl('/sulam/ABCD', UA.android).location, `${SITE}?room=ABCD`);
  assert.equal(curl('/sulam/kmzt/', UA.iphone).location, `${SITE}?room=KMZT`);
  assert.equal(curl('/sulam/QwER?utm=x', UA.windows).location, `${SITE}?room=QWER`);
  for (const bad of ['/sulam/ABC', '/sulam/ABCDE', '/sulam/1234', '/sulam/AB1D', '/sulam/ABIO', '/sulam/ABCD/5', '/sulam/%3Cscript%3E', '/sulam/..%2F..%2Fetc']) {
    assert.equal(curl(bad, UA.android).location, SITE, bad);
  }
});

test('GitHub API is cached for an hour: many visits → one API call; foreign asset URLs are ignored', () => {
  resetCache(); setApiMode('ok');
  for (let i = 0; i < 5; i++) { assert.equal(curl('/sulam', UA.android).location, APK); assert.equal(curl('/sulam', UA.windows).location, EXE); }
  assert.equal(apiHits(), 1);
  const cached = JSON.parse(readFileSync(join(cacheDir, 'latest-release.json'), 'utf8'));
  assert.deepEqual(cached.assets, { apk: APK, exe: EXE });
  // an hour later the cache is refreshed
  writeFileSync(join(cacheDir, 'latest-release.json'), JSON.stringify({ ...cached, at: cached.at - 3601 }));
  curl('/sulam', UA.android);
  assert.equal(apiHits(), 2);
});

test('any API failure → download page; failures are cached briefly (no hammering)', () => {
  for (const mode of ['down', 'garbage']) {
    resetCache(); setApiMode(mode);
    assert.equal(curl('/sulam', UA.android).location, DL, mode);
    assert.equal(curl('/sulam', UA.windows).location, DL, mode);
    assert.equal(apiHits(), 1, `${mode}: second visit used the failure cache`);
  }
  // Linux / iPhone / rooms never need the API
  resetCache(); setApiMode('down');
  curl('/sulam', UA.linux); curl('/sulam', UA.iphone); curl('/sulam/1234', UA.android);
  assert.equal(apiHits(), 0);
  setApiMode('ok');
});

test('the release cache is never served', () => {
  assert.equal(curl('/sulam/cache/latest-release.json').code, 403);
  const ht = readFileSync(join(ROOT, 'sulam/.htaccess'), 'utf8');
  assert.match(ht, /RewriteRule \^cache\(\/\|\$\) - \[F,L\]/);
  assert.match(readFileSync(join(ROOT, 'sulam/cache/.htaccess'), 'utf8'), /Require all denied/);
});

test('.htaccess stays inside /sulam: no rules for other paths, no 301 for /sulam', () => {
  const ht = readFileSync(join(ROOT, 'sulam/.htaccess'), 'utf8');
  assert.match(ht, /DirectorySlash Off/);
  assert.match(ht, /RewriteOptions AllowNoSlash/); // found on Apache: without it "/sulam" (no slash) is a 403
  assert.doesNotMatch(ht, /RewriteBase\s+\/(?!sulam)/);
  assert.doesNotMatch(ht, /\.\.\//);
});

test('App Links: assetlinks.json statement matches the Android app and its release signing key', () => {
  const al = JSON.parse(readFileSync(join(ROOT, 'well-known/assetlinks.json'), 'utf8'));
  assert.equal(al.length, 1);
  assert.deepEqual(al[0].relation, ['delegate_permission/common.handle_all_urls']);
  assert.equal(al[0].target.namespace, 'android_app');
  const cap = JSON.parse(readFileSync(new URL('../../capacitor.config.json', import.meta.url), 'utf8'));
  assert.equal(al[0].target.package_name, cap.appId);
  // the release APK signature (checked against this file in the release workflow)
  assert.deepEqual(al[0].target.sha256_cert_fingerprints, ['31:E3:88:3C:81:01:7C:98:77:F2:FE:13:80:47:6A:88:A5:68:A9:39:8C:2B:27:A6:89:90:0E:B7:C7:83:6D:E4']);
  const manifest = readFileSync(new URL('../../android/app/src/main/AndroidManifest.xml', import.meta.url), 'utf8');
  assert.match(manifest, /<intent-filter android:autoVerify="true">\s*<action android:name="android\.intent\.action\.VIEW" \/>\s*<category android:name="android\.intent\.category\.DEFAULT" \/>\s*<category android:name="android\.intent\.category\.BROWSABLE" \/>\s*<data android:scheme="https" android:host="ib-fix\.com" android:pathPrefix="\/sulam" \/>/);
});

test('assetlinks merge: missing file → ours; other apps are kept; same app gets the fingerprint added once; broken file is refused', () => {
  const ours = JSON.parse(readFileSync(join(ROOT, 'well-known/assetlinks.json'), 'utf8'));
  assert.deepEqual(mergeAssetLinks(null, ours), ours);
  assert.deepEqual(mergeAssetLinks('', ours), ours);
  const other = [{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: 'com.ibfix.siddur', sha256_cert_fingerprints: ['0F:FB'] } }];
  const merged = mergeAssetLinks(JSON.stringify(other), ours);
  assert.equal(merged.length, 2);
  assert.deepEqual(merged[0], other[0]);
  assert.deepEqual(merged[1], ours[0]);
  // idempotent
  assert.deepEqual(mergeAssetLinks(JSON.stringify(merged), ours), merged);
  // same app, older key → both fingerprints
  const oldKey = [{ ...ours[0], target: { ...ours[0].target, sha256_cert_fingerprints: ['AA:BB'] } }];
  assert.deepEqual(mergeAssetLinks(JSON.stringify(oldKey), ours)[0].target.sha256_cert_fingerprints, ['AA:BB', ours[0].target.sha256_cert_fingerprints[0]]);
  assert.throws(() => mergeAssetLinks('<html>404</html>', ours));
  assert.throws(() => mergeAssetLinks('{"a":1}', ours));
});
