/* HesabTick Smart Service Worker — v4.0 (Instant Updates on Android, iOS & PWA)
 * Strategy:
 * - HTML, CSS, JS: Network-First with cache:'no-cache' (instant update on refresh!)
 * - Fonts & Icons: Cache-First (0ms repeat load, offline fallback)
 */
const CACHE_NAME = 'hesabtick-static-v4';
const OFFLINE_ASSETS = [
  '/',
  '/404.html',
  '/favicon.svg',
  '/favicon.ico',
  '/apple-touch-icon.png',
  '/favicon-192.png',
  '/favicon-512.png',
  '/site.webmanifest'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(OFFLINE_ASSETS).catch(() => {}))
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

  // Never cache sw.js itself
  if (url.pathname === '/sw.js') {
    event.respondWith(fetch(req, { cache: 'no-store' }));
    return;
  }

  // Only immutable icons, images & fonts use Cache-First
  const isImmutableMedia = /\.(woff2|woff|ttf|svg|png|jpg|jpeg|webp|ico|webmanifest)$/i.test(url.pathname);
  if (isImmutableMedia) {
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

  // HTML, CSS & JS: Always revalidate with server (cache: 'no-cache') so every refresh gets the newest version!
  event.respondWith(
    fetch(req, { cache: 'no-cache' })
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
