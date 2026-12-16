/* HesabTick Turbo Service Worker — v5.0
 * Features:
 * 1) ZERO-FLASH Theme Injection: Injects the active session theme directly into <html>
 *    before the browser paints frame 1 — zero black/white flicker between pages!
 * 2) Stale-While-Revalidate (SWR): Instant ~5ms repeat page & asset loads while
 *    silently refreshing the newest version from GitHub/Arvan in the background!
 */
const CACHE_NAME = 'hesabtick-static-v5';
const OFFLINE_ASSETS = [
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

let activeSessionTheme = null;

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'HT_SET_THEME') {
    const t = event.data.theme;
    if (t === 'dark' || t === 'light' || t === 'glass') {
      activeSessionTheme = t;
    }
  }
});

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

async function applyThemeToHtmlResponse(res) {
  if (!activeSessionTheme || !res || res.status !== 200) return res;
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('text/html')) return res;
  try {
    let html = await res.clone().text();
    if (activeSessionTheme === 'light') {
      html = html.replace(/<html([^>]*)class="dark"([^>]*)>/i, '<html$1data-theme="light"$2>');
    } else {
      html = html.replace(/<html([^>]*)>/i, (m, attrs) =>
        attrs.includes('data-theme=') ? m : `<html${attrs} data-theme="${activeSessionTheme}">`
      );
    }
    const headers = new Headers(res.headers);
    headers.delete('content-length');
    return new Response(html, { status: res.status, statusText: res.statusText, headers });
  } catch (e) {
    return res;
  }
}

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

  // Immutable media (icons, images, fonts): Cache-First for instant 0ms speed
  const isImmutable = /\.(woff2|woff|ttf|svg|png|jpg|jpeg|webp|ico|webmanifest)$/i.test(url.pathname);
  if (isImmutable) {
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

  // HTML Navigation: Stale-While-Revalidate + Zero-Flash Theme Injection!
  const isHtmlNav = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  if (isHtmlNav) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async cache => {
        const cached = await cache.match(req);
        const networkPromise = fetch(req, { cache: 'no-cache' })
          .then(res => {
            if (res && res.status === 200 && res.type === 'basic') {
              cache.put(req, res.clone());
            }
            return res;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(networkPromise);
          return applyThemeToHtmlResponse(cached);
        }
        const netRes = await networkPromise;
        if (netRes) return applyThemeToHtmlResponse(netRes);
        const fallback = await cache.match('/404.html');
        return fallback || new Response('Offline', { status: 503 });
      })
    );
    return;
  }

  // CSS & JS (hesabtick-core.css / .js): Stale-While-Revalidate (instant load + silent background update!)
  event.respondWith(
    caches.open(CACHE_NAME).then(async cache => {
      const cached = await cache.match(req);
      const networkPromise = fetch(req, { cache: 'no-cache' })
        .then(res => {
          if (res && res.status === 200 && res.type === 'basic') {
            cache.put(req, res.clone());
          }
          return res;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(networkPromise);
        return cached;
      }
      return (await networkPromise) || new Response('', { status: 504 });
    })
  );
});
