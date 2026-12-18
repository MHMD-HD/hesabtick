/* HesabTick Instant-Update Service Worker — v20.0
 * Features:
 * 1) Preserves genuine HTTP 404/410 responses (never hides real 404s behind cache or 503 offline!)
 * 2) Precaches homepage, ALL 12 tool routes, shared core assets & self-hosted fonts reliably
 *    (fails install cleanly if precaching fails so prior caches are never deleted prematurely)
 * 3) Preserves query strings on immutable assets (?v=2 cache-busting works!) and keeps
 *    site.webmanifest revalidatable (Network-First, not immutable)
 * 4) Network-First (2.5s timeout -> cache fallback -> Persian Offline Screen only on network/5xx error)
 */
const CACHE_NAME = 'hesabtick-static-v20';
const OFFLINE_ASSETS = [
  '/',
  '/gold/',
  '/rahn/',
  '/ghesti/',
  '/bank/',
  '/time/',
  '/date/',
  '/dong/',
  '/factor/',
  '/kar/',
  '/health/',
  '/qr/',
  '/media/',
  '/about/',
  '/terms/',
  '/privacy/',
  '/disclaimer/',
  '/copyright/',
  '/date/fal-hafez/',
  '/media/photo-3x4/',
  '/bank/number-to-words/',
  '/favicon.svg',
  '/favicon.ico',
  '/apple-touch-icon.png',
  '/favicon-192.png',
  '/favicon-512.png',
  '/site.webmanifest',
  '/assets/hesabtick-tw.css',
  '/assets/hesabtick-core.css',
  '/assets/hesabtick-core.js',
  '/assets/fonts/Vazirmatn-Variable.woff2',
  '/assets/fonts/IranNastaliq.woff2'
];

const OFFLINE_HTML = `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>اتصال اینترنت برقرار نیست | حساب‌تیک</title>
  <style>
    :root { color-scheme: dark light; }
    * { box-sizing: border-box; font-family: 'Vazirmatn', system-ui, Tahoma, sans-serif; }
    body {
      margin: 0; min-height: 100dvh; display: flex; align-items: center; justify-content: center; padding: 20px;
      background: radial-gradient(circle at 20% 15%, rgba(16,185,129,0.16), transparent 45%), #050811;
      color: #F8FAFC; text-align: center;
    }
    @media (prefers-color-scheme: light) {
      body { background: #F4F7FC; color: #0F172A; }
      .card { background: #FFFFFF !important; border-color: rgba(15,23,42,0.12) !important; box-shadow: 0 20px 50px -15px rgba(15,23,42,0.16) !important; }
      .sub { color: #475569 !important; }
      .btn-sec { background: #EEF2F8 !important; color: #0F172A !important; border-color: rgba(15,23,42,0.14) !important; }
    }
    .card {
      width: 100%; max-width: 420px; padding: 32px 24px; border-radius: 28px;
      background: rgba(12, 19, 36, 0.92); border: 1px solid rgba(255,255,255,0.12);
      box-shadow: 0 28px 60px -16px rgba(0,0,0,0.7);
    }
    .ico { font-size: 46px; margin-bottom: 10px; }
    h1 { margin: 0 0 10px; font-size: 20px; font-weight: 900; }
    .sub { margin: 0 0 24px; font-size: 13px; line-height: 1.8; color: #94A3B8; }
    .actions { display: flex; flex-direction: column; gap: 10px; }
    button, a {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      width: 100%; padding: 13px 16px; border-radius: 16px; font-size: 13px; font-weight: 800;
      text-decoration: none; cursor: pointer; border: none; transition: transform 0.15s ease;
    }
    button:active, a:active { transform: scale(0.97); }
    .btn-pri { background: linear-gradient(135deg, #10B981, #38BDF8); color: #050811; }
    .btn-sec { background: rgba(255,255,255,0.07); color: #E2E8F0; border: 1px solid rgba(255,255,255,0.14); }
  </style>
</head>
<body>
  <div class="card">
    <div class="ico">📡</div>
    <h1>اتصال اینترنت برقرار نیست</h1>
    <p class="sub">به نظر می‌رسد اینترنت دستگاه شما قطع شده است. پس از وصل شدن اینترنت، دکمه زیر را بزنید تا صفحه فوراً بارگذاری شود.</p>
    <div class="actions">
      <button type="button" class="btn-pri" onclick="location.reload()">🔄 تلاش مجدد و رفرش صفحه</button>
      <a href="/" class="btn-sec">🏠 بازگشت به صفحه اصلی حساب‌تیک</a>
    </div>
  </div>
</body>
</html>`;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(OFFLINE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(k => k.startsWith('hesabtick-static-') && k !== CACHE_NAME)
          .map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

function fetchWithTimeout(req, timeoutMs) {
  return new Promise((resolve, reject) => {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => {
      if (ctrl) ctrl.abort();
      reject(new Error('timeout'));
    }, timeoutMs);
    fetch(req, { cache: 'no-cache', signal: ctrl ? ctrl.signal : undefined })
      .then(res => { clearTimeout(timer); resolve(res); })
      .catch(err => { clearTimeout(timer); reject(err); });
  });
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname === '/sw.js') {
    event.respondWith(fetch(req, { cache: 'no-store' }));
    return;
  }

  // Immutable media (fonts & icons — EXCLUDING .webmanifest): Cache-First WITH query-string support!
  const isImmutable = /\.(woff2|woff|ttf|svg|png|jpg|jpeg|webp|ico)$/i.test(url.pathname) || url.pathname === '/assets/hafez-495.json';
  if (isImmutable) {
    event.respondWith(
      caches.match(req).then(cached => {
        if (cached) return cached;
        return fetch(req).then(res => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  const cleanKey = url.origin + url.pathname;

  // HTML Navigation: Network-First — ALWAYS preserve real HTTP 404/410 client responses!
  const isHtmlNav = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  if (isHtmlNav) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async cache => {
        try {
          const netRes = await fetchWithTimeout(req, 2500);
          if (netRes) {
            if (netRes.status === 200 && netRes.type === 'basic') {
              cache.put(cleanKey, netRes.clone());
            }
            // Return genuine HTTP responses (including 200, 3xx, 404, 410); fallback ONLY on 5xx/network error!
            if (netRes.status < 500) return netRes;
          }
        } catch (e) {}
        const cached = await cache.match(cleanKey, { ignoreSearch: true });
        if (cached) return cached;
        return new Response(OFFLINE_HTML, {
          status: 503,
          headers: { 'Content-Type': 'text/html; charset=utf-8' }
        });
      })
    );
    return;
  }

  // Core CSS, JS & site.webmanifest: Network-First (2.5s timeout -> cache fallback)
  event.respondWith(
    caches.open(CACHE_NAME).then(async cache => {
      try {
        const netRes = await fetchWithTimeout(req, 2500);
        if (netRes) {
          if (netRes.status === 200 && netRes.type === 'basic') {
            cache.put(req, netRes.clone());
          }
          if (netRes.status < 500) return netRes;
        }
      } catch (e) {}
      const cached = await cache.match(req);
      return cached || new Response('', { status: 504 });
    })
  );
});
