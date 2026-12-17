/* HesabTick Instant-Update Service Worker — v7.0
 * Features:
 * 1) ZERO-STALE-CACHE on refresh: HTML, CSS & JS use Network-First (with 2.5s timeout fallback
 *    to cache), so every update appears on the VERY FIRST refresh on Android, iOS & Desktop!
 * 2) ZERO-FLASH Theme Injection before browser paints frame 1
 * 3) Dedicated Persian Offline Screen with Refresh Button (replaces 404 when disconnected!)
 * 4) Instant 0ms Cache-First for immutable fonts & icons
 */
const CACHE_NAME = 'hesabtick-static-v7';
const OFFLINE_ASSETS = [
  '/',
  '/favicon.svg',
  '/favicon.ico',
  '/apple-touch-icon.png',
  '/favicon-192.png',
  '/favicon-512.png',
  '/site.webmanifest',
  '/assets/hesabtick-core.css',
  '/assets/hesabtick-core.js'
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

  // Immutable media (fonts & icons): instant 0ms Cache-First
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

  // HTML Navigation: Network-First (2.5s timeout -> instant cache fallback, offline page if uncached)
  const isHtmlNav = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  if (isHtmlNav) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async cache => {
        try {
          const netRes = await fetchWithTimeout(req, 2500);
          if (netRes && netRes.status === 200 && netRes.type === 'basic') {
            cache.put(req, netRes.clone());
          }
          if (netRes && netRes.ok) return applyThemeToHtmlResponse(netRes);
        } catch (e) {}
        const cached = await cache.match(req);
        if (cached) return applyThemeToHtmlResponse(cached);
        return new Response(OFFLINE_HTML, {
          status: 503,
          headers: { 'Content-Type': 'text/html; charset=utf-8' }
        });
      })
    );
    return;
  }

  // Core CSS & JS: Network-First (2.5s timeout -> cache fallback) so fixes show on FIRST refresh!
  event.respondWith(
    caches.open(CACHE_NAME).then(async cache => {
      try {
        const netRes = await fetchWithTimeout(req, 2500);
        if (netRes && netRes.status === 200 && netRes.type === 'basic') {
          cache.put(req, netRes.clone());
        }
        if (netRes && netRes.ok) return netRes;
      } catch (e) {}
      const cached = await cache.match(req);
      return cached || new Response('', { status: 504 });
    })
  );
});
