/* ==========================================================================
 * HesabTick Shared Core Runtime — hesabtick.ir/assets/hesabtick-core.js
 * One central file for PWA Service Worker, Favicon/Meta fallback, & future Analytics.
 * ========================================================================== */
(function () {
  'use strict';

  // 1. Register Lightweight Offline/Speed Service Worker
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    });
  }

  // 2. Ensure core brand icons & manifest are always present in <head>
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

  // 3. CENTRAL ANALYTICS SLOT (Later paste Microsoft Clarity / GA4 once here to cover ALL pages!)
  // window.HESABTICK_ANALYTICS_READY = true;
})();
