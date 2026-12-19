/* HesabTick Secure Auto-Height Embed Script v2.0 (hesabtick.ir/embed) */
(function () {
  'use strict';
  if (window.__HT_EMBED_RESIZE_V2__) return;
  window.__HT_EMBED_RESIZE_V2__ = true;

  var TRUSTED_ORIGINS = ['https://hesabtick.ir', 'https://www.hesabtick.ir'];

  function findMatchingFrame(source) {
    var frames = document.querySelectorAll('iframe[data-ht-embed], iframe[src*="hesabtick.ir/embed/"]');
    for (var i = 0; i < frames.length; i++) {
      if (frames[i].contentWindow === source) return frames[i];
    }
    return null;
  }

  window.addEventListener('message', function (ev) {
    var d = ev.data;
    if (!d || d.channel !== 'HT_EMBED' || d.type !== 'resize') return;
    if (d.version !== 1 && d.version !== 2) return;

    var frame = findMatchingFrame(ev.source);
    if (!frame) return;

    // Validate origin: allow exact hesabtick.ir origins, same-origin preview, or opaque sandboxed 'null' ONLY when frame has sandbox attr
    var sameOrigin = ev.origin === window.location.origin;
    var trusted = TRUSTED_ORIGINS.indexOf(ev.origin) !== -1 || sameOrigin;
    var sandboxedNull = ev.origin === 'null' && frame.hasAttribute('sandbox');
    if (!trusted && !sandboxedNull) return;

    var h = Math.ceil(Number(d.height));
    if (!Number.isFinite(h) || h < 120 || h > 2400) return;

    var curH = Math.ceil(frame.getBoundingClientRect().height);
    if (Math.abs(curH - h) > 1) {
      frame.style.height = h + 'px';
      frame.setAttribute('data-ht-h', String(h));
    }
  });

  function pingFrames() {
    var frames = document.querySelectorAll('iframe[data-ht-embed], iframe[src*="hesabtick.ir/embed/"]');
    for (var i = 0; i < frames.length; i++) {
      (function (f) {
        if (f._htPingBound) return;
        f._htPingBound = true;
        f.addEventListener('load', function () {
          try { f.contentWindow.postMessage({ channel: 'HT_EMBED', version: 2, type: 'measure' }, '*'); } catch (e) {}
        });
      })(frames[i]);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pingFrames);
  else pingFrames();
})();
