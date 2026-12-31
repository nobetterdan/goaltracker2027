// Keeps a copy of the app on the device so it opens offline.
const CACHE = 'goal-tracker-v1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('goal-tracker-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Try the network first so updates arrive; use the saved copy when offline or slow.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const font = /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (e.request.method !== 'GET' || (url.origin !== location.origin && !font)) return;
  const fresh = (async () => {
    const res = await (font ? fetch(e.request) : fetch(e.request.url, { cache: 'no-cache' }));
    if (res.ok || res.type === 'opaque') await (await caches.open(CACHE)).put(e.request, res.clone());
    return res;
  })();
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith((async () => {
    const saved = await caches.match(e.request, { ignoreSearch: !font });
    if (!saved) return fresh;
    if (font) return saved;
    const slow = new Promise(ok => setTimeout(() => ok(saved), 3000));
    return Promise.race([fresh.catch(() => saved), slow]);
  })());
});
