/* HesabTick Lightweight Fast-Boot Service Worker — v44.0 */
const CACHE_NAME = 'hesabtick-static-v44';
const SHELL_ASSETS = [
  '/',
  '/favicon.svg',
  '/favicon.ico',
  '/site.webmanifest',
  '/assets/hesabtick-tw.css?v=33',
  '/assets/hesabtick-core.css?v=33',
  '/assets/hesabtick-core.js?v=33',
  '/assets/hesabtick-law-config.js?v=33',
  '/assets/hesabtick-card-studio.js?v=33',
  '/assets/fonts/Vazirmatn-Variable.woff2'
];

const OFFLINE_HTML = `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>اتصال اینترنت برقرار نیست | حسابتیک</title>
  <style>
    :root { color-scheme: dark light; }
    * { box-sizing: border-box; font-family: 'Vazirmatn', system-ui, Tahoma, sans-serif; }
    body { margin: 0; min-height: 100dvh; display: flex; align-items: center; justify-content: center; padding: 20px; background: #0B1324; color: #F8FAFC; text-align: center; }
    @media (prefers-color-scheme: light) {
      body { background: #F4F7FC; color: #0F172A; }
      .card { background: #FFFFFF !important; border-color: rgba(15,23,42,0.12) !important; }
      .sub { color: #475569 !important; }
      .btn-sec { background: #EEF2F8 !important; color: #0F172A !important; }
    }
    .card { width: 100%; max-width: 420px; padding: 32px 24px; border-radius: 28px; background: rgba(16, 28, 52, 0.94); border: 1px solid rgba(255,255,255,0.14); }
    .ico { font-size: 44px; margin-bottom: 10px; }
    h1 { margin: 0 0 10px; font-size: 20px; font-weight: 900; }
    .sub { margin: 0 0 22px; font-size: 13px; line-height: 1.8; color: #BAC8DF; }
    .actions { display: flex; flex-direction: column; gap: 10px; }
    button, a { display: inline-flex; align-items: center; justify-content: center; width: 100%; padding: 13px 16px; border-radius: 14px; font-size: 13px; font-weight: 800; text-decoration: none; cursor: pointer; border: none; }
    .btn-pri { background: linear-gradient(135deg, #10B981, #38BDF8); color: #050811; }
    .btn-sec { background: rgba(255,255,255,0.08); color: #E2E8F0; border: 1px solid rgba(255,255,255,0.16); }
  </style>
</head>
<body>
  <div class="card">
    <div class="ico">📡</div>
    <h1>اتصال اینترنت برقرار نیست</h1>
    <p class="sub">به نظر می‌رسد اینترنت دستگاه شما قطع است. صفحاتی که قبلاً باز کرده‌اید به‌صورت آفلاین در دسترس‌اند.</p>
    <div class="actions">
      <button type="button" class="btn-pri" onclick="location.reload()">🔄 تلاش مجدد</button>
      <a href="/" class="btn-sec">🏠 صفحه اصلی حسابتیک</a>
    </div>
  </div>
</body>
</html>`;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => Promise.allSettled(SHELL_ASSETS.map(u => cache.add(u)))).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('hesabtick-static-') && k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function fetchWithTimeout(req, timeoutMs) {
  return new Promise((resolve, reject) => {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => { if (ctrl) ctrl.abort(); reject(new Error('timeout')); }, timeoutMs);
    fetch(req, { signal: ctrl ? ctrl.signal : undefined })
      .then(res => { clearTimeout(timer); resolve(res); })
      .catch(err => { clearTimeout(timer); reject(err); });
  });
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js') { event.respondWith(fetch(req, { cache: 'no-store' })); return; }

  const cleanPath = url.pathname.replace(/\/index(?:\.html)?$/i, '/');
  const htmlKey = url.origin + cleanPath;
  const assetKey = url.origin + url.pathname + url.search;
  const isImmutable = /\.(woff2|woff|ttf|svg|png|jpg|jpeg|webp|ico)$/i.test(url.pathname) || url.pathname === '/assets/hafez-495.json';
  if (isImmutable) {
    event.respondWith(
      caches.match(assetKey).then(cached => {
        if (cached) return cached;
        return fetch(req).then(res => {
          if (res && res.status === 200 && res.type === 'basic') caches.open(CACHE_NAME).then(c => c.put(assetKey, res.clone()));
          return res;
        });
      })
    );
    return;
  }

  const isHtmlNav = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  if (isHtmlNav) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async cache => {
        try {
          const netRes = await fetchWithTimeout(req, 3500);
          if (netRes) {
            if (netRes.status === 200 && netRes.type === 'basic') cache.put(htmlKey, netRes.clone());
            if (netRes.status < 500) return netRes;
          }
        } catch (e) {}
        const cached = await cache.match(htmlKey);
        if (cached) return cached;
        try {
          const slowRes = await fetch(req);
          if (slowRes && slowRes.status === 200 && slowRes.type === 'basic') cache.put(htmlKey, slowRes.clone());
          if (slowRes) return slowRes;
        } catch (e2) {}
        return new Response(OFFLINE_HTML, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      })
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async cache => {
      const cached = await cache.match(assetKey);
      const netPromise = fetchWithTimeout(req, 3500).then(res => {
        if (res && res.status === 200 && res.type === 'basic') cache.put(assetKey, res.clone());
        return res;
      }).catch(() => null);
      if (cached) {
        event.waitUntil(netPromise);
        return cached;
      }
      const netRes = await netPromise;
      return netRes || new Response('', { status: 504 });
    })
  );
});
