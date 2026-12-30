// Service worker for the installable app (assets/js/install.js registers it).
// Network first, always: every visit gets the live site, so the installed app never shows an old version.
// The cache is only a fallback for pages and files already seen, when the phone is offline.
// Only same-origin GET requests are handled; analytics, partner links, videos and forms go straight to the network.
const CACHE = 'gdm-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || req.headers.has('range')) return;
  const page = req.mode === 'navigate';
  if (!page && !['style', 'script', 'font', 'manifest'].includes(req.destination)) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(req, { cache: 'no-cache' });
      if (res.ok && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    } catch (err) {
      const hit = await caches.match(req, { ignoreSearch: page });
      if (hit) return hit;
      if (page) {
        const home = await caches.match(url.pathname.startsWith('/fr/') ? '/fr/' : url.pathname.startsWith('/es/') ? '/es/' : '/', { ignoreSearch: true });
        if (home) return home;
      }
      throw err;
    }
  })());
});
