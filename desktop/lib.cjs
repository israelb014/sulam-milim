// Pure helpers of the Electron shell (no Electron imports) – unit tested in tests/unit/desktop.test.mjs.
// The game is bundled inside the app (works offline) and served from the privileged scheme app://sulam/.
const path = require('node:path');

const SCHEME = 'app';
const HOST = 'sulam';
const APP_ORIGIN = `${SCHEME}://${HOST}`;
const START_URL = `${APP_ORIGIN}/index.html`;
const SITE = 'https://israelb014.github.io/sulam-milim/';

/** URLs that stay inside the app window (the bundled game). Everything else opens in the system browser. */
function isAppUrl(url) {
  try { const u = new URL(url); return u.protocol === `${SCHEME}:` && u.host === HOST; } catch { return false; }
}
const isExternalHttp = (url) => /^https?:\/\//i.test(String(url || ''));
/** Links the shell hands to the OS: web pages and mail (share sheet "אימייל"). Nothing else (file:, javascript:, custom schemes). */
const isExternalLink = (url) => isExternalHttp(url) || /^mailto:[^\s]*$/i.test(String(url || ''));

/** Map app://sulam/<path> to a file inside the bundled web root; null for anything outside it (path traversal). */
function resolveAppFile(url, root) {
  let u;
  try { u = new URL(url); } catch { return null; }
  if (u.protocol !== `${SCHEME}:` || u.host !== HOST) return null;
  let p = decodeURIComponent(u.pathname || '/');
  if (p === '/' || p === '') p = '/index.html';
  const full = path.normalize(path.join(root, p));
  const rootN = path.normalize(root + path.sep);
  if (!full.startsWith(rootN)) return null;
  return full;
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' };
const mimeOf = (file) => MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';

/** Which updater a build uses: electron-updater for exe/AppImage, an in-app banner for .deb, none in dev. */
function updateMode({ isPackaged, platform, appImage }) {
  if (!isPackaged) return 'none';
  if (platform === 'linux' && !appImage) return 'deb-banner';
  return 'auto';
}

/**
 * Permission policy for the app window: the game may use the microphone (walkie-talkie, audio only)
 * and write to the clipboard; everything else – and anything requested by another origin – is denied.
 */
const SITE_PERMISSIONS = new Set(['clipboard-sanitized-write', 'fullscreen']);
function allowPermission(permission, url, details = {}) {
  if (!isAppUrl(url)) return false;
  if (permission === 'media') {
    const types = details.mediaTypes || [];
    return types.every((t) => t === 'audio') && (details.mediaType === undefined || details.mediaType === 'audio' || details.mediaType === '');
  }
  return SITE_PERMISSIONS.has(permission);
}

module.exports = { SCHEME, HOST, APP_ORIGIN, START_URL, SITE, isAppUrl, isExternalHttp, isExternalLink, resolveAppFile, mimeOf, updateMode, allowPermission };
