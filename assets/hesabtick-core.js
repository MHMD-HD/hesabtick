/* ==========================================================================
 * HesabTick Unified Core Runtime — hesabtick.ir/assets/hesabtick-core.js (v2.1)
 * Handles: PWA Service Worker, Smooth Cross-Page Transitions, Recent Tools Sync,
 * Icon/Manifest Fallbacks & Single-Place Analytics Hook. (Clarity Analytics Enabled)
 * ========================================================================== */
(function () {
  'use strict';

  var TOOL_IDS = ['gold', 'rahn', 'ghesti', 'bank', 'time', 'date', 'dong', 'factor', 'kar', 'health', 'qr', 'media'];
  var RECENT_KEY = 'hesabtick_recent_tools_v1';

  // 1. Register Lightweight Offline/Speed Service Worker (HTTPS only)
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    });
  }

  // 2. Ensure core brand icons & manifest are present in <head>
  var head = document.head;
  if (head) {
    var ensureLink = function (rel, href, extra) {
      if (head.querySelector('link[rel="' + rel + '"][href="' + href + '"]')) return;
      var el = document.createElement('link');
      el.rel = rel;
      el.href = href;
      if (extra) Object.keys(extra).forEach(function (k) { el.setAttribute(k, extra[k]); });
      head.appendChild(el);
    };
    ensureLink('icon', '/favicon.svg', { type: 'image/svg+xml' });
    ensureLink('icon', '/favicon.ico', { sizes: 'any' });
    ensureLink('apple-touch-icon', '/apple-touch-icon.png');
    ensureLink('manifest', '/site.webmanifest');
  }

  // 3. Auto-record current tool in localStorage so Home's "آخرین ابزارهای شما" stays synced!
  try {
    var seg = (location.pathname.split('/').filter(Boolean)[0] || '').toLowerCase();
    if (TOOL_IDS.indexOf(seg) !== -1) {
      var prev = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
      if (!Array.isArray(prev)) prev = [];
      var next = [seg].concat(prev.filter(function (id) { return id !== seg; })).slice(0, 4);
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    }
  } catch (e) {}

  // 4. Unified Smooth Page Transitions on all 12 tool pages (Home manages its own #pageCurtain)
  function initGlobalTransitions() {
    if (document.getElementById('pageCurtain')) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var curtain = document.createElement('div');
    curtain.id = 'htGlobalCurtain';
    curtain.setAttribute('aria-hidden', 'true');
    curtain.innerHTML =
      '<div class="ht-c-badge"><div class="ht-c-inner">' +
      '<svg width="26" height="26" viewBox="0 0 24 24" fill="none">' +
      '<path d="M5 13l4 4L19 7" stroke="#34D399" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg></div></div><div class="ht-c-text">در حال انتقال...</div>';
    document.body.appendChild(curtain);

    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      var href = a.getAttribute('href') || '';
      if (!href || href.charAt(0) === '#' || /^(mailto:|tel:|javascript:|data:|blob:)/i.test(href)) return;
      try {
        var dest = new URL(href, location.href);
        if (dest.origin !== location.origin) return;
        if (dest.pathname === location.pathname && dest.search === location.search) return;
        e.preventDefault();
        var lbl = (a.textContent || '').trim();
        var tEl = curtain.querySelector('.ht-c-text');
        if (tEl) tEl.textContent = (lbl && lbl.length < 36) ? ('ورود به ' + lbl + '...') : 'در حال انتقال...';
        curtain.classList.add('active');
        setTimeout(function () { location.href = dest.href; }, 165);
      } catch (err) {}
    });

    // Clear curtain reliably on Back/Forward navigation (bfcache)
    window.addEventListener('pageshow', function () {
      curtain.classList.remove('active');
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGlobalTransitions);
  } else {
    initGlobalTransitions();
  }

  // 5. Global keyboard shortcut: Alt + H returns to Home from any tool
  document.addEventListener('keydown', function (e) {
    if (e.altKey && (e.key === 'h' || e.key === 'H')) {
      if (location.pathname !== '/' && location.pathname !== '/index.html') {
        e.preventDefault();
        location.href = '/';
      }
    }
  });

  // 6. Microsoft Clarity Analytics (Covers ALL 13 pages centrally via hesabtick-core.js)
  if (location.protocol === 'https:') {
    (function (c, l, a, r, i, t, y) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i + '?ref=bwt';
      y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
    })(window, document, 'clarity', 'script', 'zu2pc8j9kn');
  }
})();
