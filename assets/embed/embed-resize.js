/* HesabTick Secure Auto-Height Embed Script v1.0 (hesabtick.ir/embed) */
(function () {
  'use strict';
  window.addEventListener('message', function (ev) {
    var d = ev.data;
    if (!d || d.channel !== 'HT_EMBED' || d.type !== 'resize') return;
    var h = Number(d.height);
    if (!Number.isFinite(h) || h < 150 || h > 1800) return;
    var frames = document.querySelectorAll('iframe[src*="hesabtick.ir/embed/"], iframe[data-ht-embed]');
    for (var i = 0; i < frames.length; i++) {
      if (frames[i].contentWindow === ev.source) {
        frames[i].style.height = Math.ceil(h) + 'px';
        return;
      }
    }
  });
})();
