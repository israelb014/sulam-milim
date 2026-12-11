// Offline cache for the web version (generated at build time by vite.config.js).
const VERSION = '1.4.0-1796989482747';
const FILES = ["./","./assets/heebo-hebrew-wght-normal-BPH8bhzJ.woff2","./assets/heebo-symbols-wght-normal-CDk8D5aH.woff2","./assets/heebo-math-wght-normal-9gsQVfT-.woff2","./assets/heebo-latin-ext-wght-normal-D5vEfs3i.woff2","./assets/heebo-latin-wght-normal-CXdlclQD.woff2","./assets/download-CPCwbC8v.css","./assets/share-CHhQLYdQ.css","./assets/download-BrbkLzn4.js","./assets/main-pa2x7W8d.js","./assets/share-DX0LFgCZ.js","./assets/web-BLJc_z_E.js","./assets/dist-DP1QfNIP.js","./assets/web-C8GHJIBG.js","./version.json","./dict/he-3.txt","./dict/he-4.txt","./dict/he-5.txt","./dict/en-3.txt","./dict/en-4.txt","./dict/en-5.txt","./data/levels.json","./data/daily.json","./data/changelog.json","./favicon.svg","./icon-192.png","./manifest.webmanifest"];
const CACHE = `sulam-${VERSION}`;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('sulam-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;            // Supabase, ntfy, fonts CDN: never cached here
  if (url.pathname.endsWith('/version.json')) return;     // update checks always go to the network
  // navigation: network first (fresh deploys), cache when offline
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put('./', copy)); return r; }).catch(() => caches.match('./')));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((r) => {
    if (r.ok && r.type === 'basic') { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return r;
  })));
});
