/* HesabTick Lightweight Service Worker — v2.0
 * Strategy:
 * - HTML pages: Network-First (updates appear immediately, falls back to cache offline)
 * - Fonts, CSS, JS, Icons, Manifest: Cache-First (instant 0ms repeat load)
 */
const CACHE_NAME = 'hesabtick-static-v2';
const CORE_ASSETS = [
  '/',
  '/404.html',
  '/favicon.svg',
  '/favicon.ico',
  '/apple-touch-icon.png',
  '/favicon-192.png',
  '/favicon-512.png',
  '/site.webmanifest',
  '/assets/hesabtick-core.css',
  '/assets/hesabtick-core.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_ASSETS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isStaticAsset =
    url.pathname.startsWith('/assets/') ||
    /\.(woff2|woff|ttf|svg|png|jpg|webp|ico|css|js|webmanifest)$/i.test(url.pathname);

  if (isStaticAsset) {
    event.respondWith(
      caches.match(req).then(cached => {
        if (cached) return cached;
        return fetch(req).then(res => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // HTML / Navigation: Network-First so new updates always show immediately
  event.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then(m => m || caches.match('/404.html')))
  );
});
