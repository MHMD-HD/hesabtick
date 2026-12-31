/* ==========================================================================
 * HesabTick Unified Core Runtime — hesabtick.ir/assets/hesabtick-core.js (v22.0)
 * Features:
 *   - Session-Synced 3-Theme Engine (Dark / Light / Crystal Glass) across ALL 13 pages!
 *   - Automatically matches phone/OS theme on fresh open; stays on user's chosen theme
 *     across every page during the visit, and resets to phone's theme when site closes.
 *   - Cute Header Theme Pill + Frosted Popover (Auto-injected on ALL 13 pages)
 *   - Dynamic Android Chrome / Safari address bar color sync
 *   - PWA Service Worker, Smooth Cross-Page Transitions, Recent Tools Sync
 *   - Microsoft Clarity Analytics (zu2pc8j9kn)
 * ========================================================================== */
(function () {
  'use strict';

  // Canonical clean-URL normalization: /index.html or /index -> / (before Clarity & analytics!)
  if (/^https?:$/.test(location.protocol) && /\/index(?:\.html)?$/i.test(location.pathname)) {
    try {
      history.replaceState(null, '', location.pathname.replace(/\/index(?:\.html)?$/i, '/') + location.search + location.hash);
    } catch (e) {}
  }

  var TOOL_IDS = ['gold', 'rahn', 'ghesti', 'bank', 'time', 'date', 'dong', 'factor', 'kar', 'health', 'qr', 'media', 'pdf', 'resume'];
  var RECENT_KEY = 'hesabtick_recent_tools_v1';
  var SESSION_THEME_KEY = 'hesabtick_session_theme_v4';
  var LOCAL_THEME_KEY = 'hesabtick_theme_v5';

  // Global Persian/Arabic text normalization for search & comparisons (preserves display text!)
  window.htNormFa = function (str) {
    var fa = '۰۱۲۳۴۵۶۷۸۹', ar = '٠١٢٣٤٥٦٧٨٩';
    return String(str || '')
      .replace(/[۰-۹]/g, function (d) { return String(fa.indexOf(d)); })
      .replace(/[٠-٩]/g, function (d) { return String(ar.indexOf(d)); })
      .replace(/[يیى]/g, 'ی')
      .replace(/[كک]/g, 'ک')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/[\u200c\u200e\u200f\u00ad]/g, ' ')
      .replace(/[\u0640\u064B-\u065F\u0670]/g, '')
      .replace(/\s+/g, ' ')
      .toLowerCase()
      .trim();
  };

  // ==================== SHARED OFFICIAL 1405 IRANIAN TAX ENGINE ====================
  // 1405 Budget Law fixed bracket widths above monthly exemption E (official E = 40,000,000 Toman):
  // 0..E: 0% | +40M (40-80M): 10% | +20M (80-100M): 15% | +20M (100-120M): 20% | +20M (120-140M): 25% | >140M: 30%
  window.htCalcTax1405 = function (taxableMonthly, freeMonthly, mode) {
    var free = (typeof freeMonthly === 'number' && freeMonthly > 0) ? freeMonthly : 40000000;
    if (!taxableMonthly || taxableMonthly <= free) return { tax: 0, maxRate: 0 };
    if (mode === 'flat10') {
      return { tax: Math.round((taxableMonthly - free) * 0.10), maxRate: 10 };
    }
    var tiers = [
      { width: 40000000, rate: 0.10 },
      { width: 20000000, rate: 0.15 },
      { width: 20000000, rate: 0.20 },
      { width: 20000000, rate: 0.25 },
      { width: Infinity, rate: 0.30 }
    ];
    var rem = taxableMonthly - free, totalTax = 0, topRate = 10;
    for (var i = 0; i < tiers.length; i++) {
      if (rem <= 0) break;
      var slice = Math.min(rem, tiers[i].width);
      totalTax += slice * tiers[i].rate;
      topRate = Math.round(tiers[i].rate * 100);
      rem -= slice;
    }
    return { tax: Math.round(totalTax), maxRate: topRate };
  };

  // Marginal Eydi tax (Art. 91-10: 1/12 of annual exemption = 40M in 1405 is exempt; excess taxed on top of payment-month taxable salary)
  window.htCalcEydiTax1405 = function (grossEydi, eydiFree, otherMonthlyTaxable, mode) {
    var free = (typeof eydiFree === 'number' && eydiFree > 0) ? eydiFree : 40000000;
    var excess = Math.max(0, (grossEydi || 0) - free);
    if (excess <= 0) return { tax: 0, excess: 0, isEstimate: false };
    var isUnknown = (otherMonthlyTaxable === null || otherMonthlyTaxable === undefined || otherMonthlyTaxable === '');
    var baseSalary = isUnknown ? free : Math.max(0, Number(otherMonthlyTaxable) || 0);
    var tWith = window.htCalcTax1405(baseSalary + excess, free, mode).tax;
    var tBase = window.htCalcTax1405(baseSalary, free, mode).tax;
    return { tax: Math.max(0, tWith - tBase), excess: excess, isEstimate: isUnknown };
  };


  // ==================== 0. iOS DETECTION + GLOBAL BULLETPROOF COPY & IMAGE SAVE ====================
  var IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var IS_IOS_PWA = IS_IOS && (window.navigator.standalone === true ||
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches));
  window.HT_IS_IOS = IS_IOS;
  if (IS_IOS) {
    document.documentElement.classList.add('ht-ios');
  }
  var IS_SAMSUNG = /SamsungBrowser/i.test(navigator.userAgent);
  window.HT_IS_SAMSUNG = IS_SAMSUNG;
  if (IS_SAMSUNG) {
    document.documentElement.classList.add('ht-samsung');
  }

  // Global Bulletproof Clipboard Engine (Sync iOS user-activation safe + Manual Copy Sheet fallback!)
  function htFallbackCopy(txt) {
    var ta = null;
    try {
      ta = document.createElement('textarea');
      ta.value = String(txt || '');
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;width:2px;height:2px;opacity:0.01;font-size:16px;';
      document.body.appendChild(ta);
      ta.focus({ preventScroll: true });
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      return Boolean(document.execCommand('copy'));
    } catch (e) {
      return false;
    } finally {
      if (ta && ta.parentNode) { try { ta.parentNode.removeChild(ta); } catch (ex) {} }
    }
  }

  function showManualCopyModal(txt) {
    var modal = document.getElementById('htManualCopyModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'htManualCopyModal'; modal.setAttribute('data-clarity-mask', 'true');
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-label', 'کپی متن آماده');
      modal.innerHTML =
        '<div class="ht-mc-box" onclick="event.stopPropagation()">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
            '<span style="font-size:13px;font-weight:900;">📋 کپی متن آماده</span>' +
            '<button id="htMcCloseBtn" type="button" aria-label="بستن پنجره" style="width:32px;height:32px;border-radius:10px;border:none;background:rgba(148,163,184,0.22);color:inherit;font-weight:900;cursor:pointer;">✕</button>' +
          '</div>' +
          '<textarea id="htMcTextarea" class="ht-mc-ta" readonly></textarea>' +
          '<button id="htMcCopyBtn" type="button" class="ht-save-btn">📋 انتخاب و کپی متن</button>' +
        '</div>';
      modal.addEventListener('click', function () { window.htCloseDialog(modal); });
      document.body.appendChild(modal);
      document.getElementById('htMcCloseBtn').addEventListener('click', function () { window.htCloseDialog(modal); });
      document.getElementById('htMcCopyBtn').addEventListener('click', function () {
        var ta = document.getElementById('htMcTextarea');
        if (!ta) return;
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, ta.value.length);
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (e) {}
        if (ok) {
          window.htCloseDialog(modal);
          var t = document.getElementById('toast');
          if (t) {
            t.textContent = 'متن کپی شد 📋';
            t.classList.remove('hidden');
            clearTimeout(window._htCopyToast);
            window._htCopyToast = setTimeout(function () { t.classList.add('hidden'); }, 2200);
          }
        }
      });
    }
    var ta = document.getElementById('htMcTextarea');
    ta.value = String(txt || '');
    modal.classList.add('open'); if (window.htOpenDialog) window.htOpenDialog(modal, function(){ modal.classList.remove('open'); window.htCloseDialog(modal); });
    setTimeout(function () {
      try { ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length); } catch (e) {}
    }, 60);
  }

  var _origWriteText = (navigator.clipboard && typeof navigator.clipboard.writeText === 'function')
    ? navigator.clipboard.writeText.bind(navigator.clipboard)
    : null;

  window.htCopyText = function (txt, msg) {
    var str = String(txt || '');
    var done = function () {
      var t = document.getElementById('toast');
      if (t && msg) {
        t.textContent = msg;
        t.classList.remove('hidden');
        clearTimeout(window._htCopyToast);
        window._htCopyToast = setTimeout(function () { t.classList.add('hidden'); }, 2400);
      }
      if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) {}
    };
    if (_origWriteText && window.isSecureContext && !IS_IOS_PWA) {
      return _origWriteText(str).then(function () { done(); return { ok: true, manual: false }; }).catch(function () {
        if (htFallbackCopy(str)) { done(); return { ok: true, manual: false }; }
        showManualCopyModal(str);
        return { ok: false, manual: true };
      });
    }
    if (htFallbackCopy(str)) {
      done();
      return Promise.resolve({ ok: true, manual: false });
    }
    showManualCopyModal(str);
    return Promise.resolve({ ok: false, manual: true });
  };

  try {
    if (_origWriteText) {
      navigator.clipboard.writeText = function (txt) {
        var str = String(txt || '');
        if (IS_IOS_PWA && htFallbackCopy(str)) return Promise.resolve();
        return _origWriteText(str).catch(function (err) {
          if (htFallbackCopy(str)) return Promise.resolve();
          showManualCopyModal(str);
          return Promise.reject(err);
        });
      };
    } else {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: function (txt) {
            var str = String(txt || '');
            if (htFallbackCopy(str)) return Promise.resolve();
            showManualCopyModal(str);
            return Promise.reject(new Error('manual copy opened'));
          }
        }
      });
    }
  } catch (e) {}

  // Convert data:image/... URI to binary Blob reliably
  function dataUrlToBlob(dataUrl) {
    var parts = dataUrl.split(',');
    var mimeMatch = parts[0].match(/:(.*?);/);
    var mime = mimeMatch ? mimeMatch[1] : 'image/png';
    var bin = atob(parts[1]);
    var len = bin.length;
    var u8 = new Uint8Array(len);
    for (var i = 0; i < len; i++) u8[i] = bin.charCodeAt(i);
    return new Blob([u8], { type: mime });
  }

  function showSaveImageLightbox(imgSrc, filename, blobObj) {
    var modal = document.getElementById('htSaveImgModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'htSaveImgModal'; modal.setAttribute('data-clarity-mask', 'true');
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-label', 'ذخیره تصویر خروجی');
      modal.innerHTML =
        '<div class="ht-save-box" onclick="event.stopPropagation()">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
            '<span style="font-size:13px;font-weight:900;">📸 تصویر آماده ذخیره است</span>' +
            '<button id="htSaveCloseBtn" type="button" aria-label="بستن پنجره" style="width:32px;height:32px;border-radius:10px;border:none;background:rgba(148,163,184,0.22);color:inherit;font-weight:900;cursor:pointer;">✕</button>' +
          '</div>' +
          '<div class="ht-save-img-wrap"><img id="htSavePreviewImg" alt="تصویر خروجی حسابتیک" /></div>' +
          '<p style="font-size:11.5px;opacity:0.85;line-height:1.7;margin:0;">در آیفون، دکمه پایین را بزنید و <b>Save Image</b> را انتخاب کنید؛ یا انگشتتان را روی عکس نگه دارید و <b>Save to Photos</b> بزنید.</p>' +
          '<button id="htSaveShareBtn" type="button" class="ht-save-btn">📥 ذخیره در گالری / اشتراک‌گذاری</button>' +
        '</div>';
      modal.addEventListener('click', function () { window.htCloseDialog(modal); });
      document.body.appendChild(modal);
      document.getElementById('htSaveCloseBtn').addEventListener('click', function () { window.htCloseDialog(modal); });
    }
    var imgEl = document.getElementById('htSavePreviewImg');
    imgEl.src = imgSrc;
    var shareBtn = document.getElementById('htSaveShareBtn');
    shareBtn.onclick = function () {
      if (blobObj && navigator.share && navigator.canShare) {
        try {
          var file = new File([blobObj], filename || 'hesabtick.png', { type: blobObj.type || 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            navigator.share({ files: [file], title: 'حسابتیک' }).catch(function () {});
            return;
          }
        } catch (e) {}
      }
      if (blobObj) {
        var openUrl = URL.createObjectURL(blobObj);
        window.open(openUrl, '_blank');
        setTimeout(function () { try { URL.revokeObjectURL(openUrl); } catch (e) {} }, 15000);
        return;
      }
      window.open(imgSrc, '_blank');
    };
    modal.classList.add('open'); if (window.htOpenDialog) window.htOpenDialog(modal, function(){ modal.classList.remove('open'); window.htCloseDialog(modal); });
  }

  // Global Download Interceptor for BOTH `data:image/*` AND `blob:` (PDF/JSON/SVG/PNG) across ALL 13 pages!
  var _nativeAnchorClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    try {
      var dlName = this.getAttribute('download');
      var href = this.getAttribute('href') || '';
      if (!this._htBypass && dlName && /^data:image\/(png|jpeg|jpg|webp)/i.test(href)) {
        var blob = dataUrlToBlob(href);
        if (IS_IOS) {
          var file = new File([blob], dlName, { type: blob.type });
          if (IS_IOS_PWA || (navigator.canShare && navigator.canShare({ files: [file] }))) {
            if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
              navigator.share({ files: [file], title: dlName }).catch(function (err) {
                if (err && err.name !== 'AbortError') showSaveImageLightbox(href, dlName, blob);
              });
              return;
            }
            showSaveImageLightbox(href, dlName, blob);
            return;
          }
        }
        var objUrl = URL.createObjectURL(blob);
        var tmpA = document.createElement('a');
        tmpA._htBypass = true;
        tmpA.href = objUrl;
        tmpA.download = dlName;
        tmpA.style.display = 'none';
        document.body.appendChild(tmpA);
        _nativeAnchorClick.call(tmpA);
        setTimeout(function () {
          try { document.body.removeChild(tmpA); } catch (e) {}
          try { URL.revokeObjectURL(objUrl); } catch (e) {}
        }, 4000);
        return;
      }
      // Direct-tap iOS PWA File Save Sheet (avoids async popup-blocker on window.open!)
      function showSaveFileSheet(fileBlobUrl, fname, blobRef) {
        var modal = document.getElementById('htSaveFileModal');
        if (!modal) {
          modal = document.createElement('div');
          modal.id = 'htSaveFileModal'; modal.setAttribute('data-clarity-mask', 'true');
          modal.setAttribute('role', 'dialog');
          modal.setAttribute('aria-modal', 'true');
          modal.setAttribute('aria-label', 'ذخیره فایل خروجی');
          modal.style.cssText = 'position:fixed;inset:0;z-index:10055;background:rgba(5,8,17,0.88);backdrop-filter:blur(14px);display:none;align-items:center;justify-content:center;padding:16px;direction:rtl;';
          modal.innerHTML =
            '<div class="ht-save-box" onclick="event.stopPropagation()">' +
              '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
                '<span style="font-size:13px;font-weight:900;">📄 فایل آماده ذخیره است</span>' +
                '<button id="htSfCloseBtn" type="button" aria-label="بستن پنجره" style="width:36px;height:36px;border-radius:10px;border:none;background:rgba(148,163,184,0.22);color:inherit;font-weight:900;cursor:pointer;">✕</button>' +
              '</div>' +
              '<p id="htSfName" style="font-size:12px;opacity:0.85;margin:0;direction:ltr;word-break:break-all;"></p>' +
              '<a id="htSfDirectLink" target="_blank" rel="noopener noreferrer" class="ht-save-btn" style="display:block;text-decoration:none;text-align:center;">📥 باز کردن / ذخیره فایل</a>' +
              '<button id="htSfShareBtn" type="button" style="width:100%;padding:10px 14px;border-radius:14px;border:1px solid rgba(148,163,184,0.35);background:transparent;color:inherit;font-size:12px;font-weight:800;cursor:pointer;">📤 اشتراک‌گذاری (Share)</button>' +
            '</div>';
          modal.addEventListener('click', function () { window.htCloseDialog(modal); });
          document.body.appendChild(modal);
          document.getElementById('htSfCloseBtn').addEventListener('click', function () { window.htCloseDialog(modal); });
        }
        document.getElementById('htSfName').textContent = fname || 'hesabtick-file';
        var linkEl = document.getElementById('htSfDirectLink');
        linkEl._htBypass = true;
        linkEl.href = fileBlobUrl;
        linkEl.setAttribute('download', fname || 'hesabtick-file');
        var shBtn = document.getElementById('htSfShareBtn');
        shBtn.onclick = function () {
          if (blobRef && navigator.share && navigator.canShare) {
            try {
              var f = new File([blobRef], fname || 'hesabtick-file', { type: blobRef.type || 'application/octet-stream' });
              if (navigator.canShare({ files: [f] })) {
                navigator.share({ files: [f], title: fname || 'حسابتیک' }).catch(function () {});
                return;
              }
            } catch (e) {}
          }
          linkEl.click();
        };
        modal._activeBlobUrl = fileBlobUrl;
        modal.style.display = 'flex'; if (window.htOpenDialog) window.htOpenDialog(modal, function(){ window.htCloseDialog(modal); });
      }

      // Handle `blob:` downloads (PDF, JSON backups, SVG, Canvas blobs) cleanly on iOS PWA + prevent memory leaks!
      if (!this._htBypass && dlName && /^blob:/i.test(href)) {
        var blobHref = href;
        if (IS_IOS_PWA) {
          var sheetOwned = false;
          var openSheet = function (bObj) { sheetOwned = true; showSaveFileSheet(blobHref, dlName, bObj); };
          fetch(blobHref).then(function (r) { return r.blob(); }).then(function (b) {
            if (navigator.share && navigator.canShare) {
              var f = new File([b], dlName, { type: b.type || 'application/octet-stream' });
              if (navigator.canShare({ files: [f] })) {
                return navigator.share({ files: [f], title: dlName }).then(function () {
                  setTimeout(function () { if (!sheetOwned) try { URL.revokeObjectURL(blobHref); } catch (e) {} }, 15000);
                }).catch(function (err) {
                  if (err && err.name !== 'AbortError') openSheet(b);
                  else setTimeout(function () { if (!sheetOwned) try { URL.revokeObjectURL(blobHref); } catch (e) {} }, 15000);
                });
              }
            }
            openSheet(b);
          }).catch(function () {
            openSheet(null);
          });
          return;
        }
        var wasDetached = !this.isConnected;
        this._htBypass = true;
        if (wasDetached) {
          this.style.display = 'none';
          document.body.appendChild(this);
        }
        _nativeAnchorClick.call(this);
        var selfEl = this;
        setTimeout(function () {
          if (wasDetached) { try { document.body.removeChild(selfEl); } catch (e) {} }
          try { URL.revokeObjectURL(blobHref); } catch (e) {}
        }, IS_IOS ? 120000 : 12000);
        return;
      }
    } catch (e) {}
    return _nativeAnchorClick.apply(this, arguments);
  };


  // Clean up old permanent localStorage key from v3 so closing the site resets cleanly to OS theme!
  try { localStorage.removeItem('hesabtick_theme_v1'); } catch (e) {}

  // ==================== 1. SESSION-SYNCED 3-THEME ENGINE ====================
  var THEME_META = {
    dark: {
      label: 'تیره',
      title: 'شب کهکشانی',
      sub: 'تیره عمیق و خوانا',
      chromeColor: '#0B1324',
      svg: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" fill="currentColor" fill-opacity="0.24"/></svg>'
    },
    light: {
      label: 'روشن',
      title: 'سفید ابریشمی',
      sub: 'روشن، تمیز و مینیمال',
      chromeColor: '#F4F7FC',
      svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4.5" fill="currentColor" fill-opacity="0.25"/><line x1="12" y1="2" x2="12" y2="4.5"/><line x1="12" y1="19.5" x2="12" y2="22"/><line x1="4.93" y1="4.93" x2="6.7" y2="6.7"/><line x1="17.3" y1="17.3" x2="19.07" y2="19.07"/><line x1="2" y1="12" x2="4.5" y2="12"/><line x1="19.5" y1="12" x2="22" y2="12"/><line x1="4.93" y1="19.07" x2="6.7" y2="17.3"/><line x1="17.3" y1="6.7" x2="19.07" y2="4.93"/></svg>'
    },
    glass: {
      label: 'شیشه‌ای',
      title: 'شیشه‌ای کریستالی',
      sub: 'کارت‌های شفاف و درخشان',
      chromeColor: '#070B18',
      svg: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l2.6 6.4L21 11l-6.4 2.6L12 20l-2.6-6.4L3 11l6.4-2.6L12 2z" fill="currentColor" fill-opacity="0.30"/><circle cx="19" cy="5" r="1.3" fill="currentColor"/><circle cx="5" cy="19" r="1.1" fill="currentColor"/></svg>'
    },
    auto: {
      label: 'خودکار',
      title: 'هماهنگ با گوشی',
      sub: 'تنظیم خودکار سیستم',
      svg: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor"/></svg>'
    }
  };

  function getSessionPref() {
    try {
      var lv = localStorage.getItem(LOCAL_THEME_KEY);
      if (lv === 'dark' || lv === 'light' || lv === 'glass' || lv === 'auto') return lv;
    } catch (e) {}
    try {
      var v = sessionStorage.getItem(SESSION_THEME_KEY);
      if (v === 'dark' || v === 'light' || v === 'glass' || v === 'auto') return v;
    } catch (e) {}
    return 'auto';
  }

  function resolveEffectiveTheme(pref) {
    if (pref === 'dark' || pref === 'light' || pref === 'glass') return pref;
    try {
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
        return 'light';
      }
    } catch (e) {}
    return 'dark';
  }

  function applyTheme(pref, persist) {
    if (persist) {
      try {
        if (pref === 'auto') { localStorage.removeItem(LOCAL_THEME_KEY); sessionStorage.removeItem(SESSION_THEME_KEY); }
        else { localStorage.setItem(LOCAL_THEME_KEY, pref); sessionStorage.setItem(SESSION_THEME_KEY, pref); }
      } catch (e) {}
    }
    var eff = resolveEffectiveTheme(pref);
    var root = document.documentElement;
    root.setAttribute('data-theme', eff);
    root.setAttribute('data-theme-pref', pref);

    if (eff === 'light') root.classList.remove('dark');
    else root.classList.add('dark');

    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme && THEME_META[eff]) {
      metaTheme.setAttribute('content', THEME_META[eff].chromeColor);
    }
    root.style.colorScheme = eff === 'light' ? 'light' : 'dark';

    // Tell Service Worker the active theme so the NEXT page arrives pre-themed from byte 0 (ZERO flash!)
    syncThemeToSW(eff);
    updateSwitcherUI(pref, eff);
  }

  function syncThemeToSW(eff) {
    try {
      if ('serviceWorker' in navigator) {
        if (navigator.serviceWorker.controller) {
          navigator.serviceWorker.controller.postMessage({ type: 'HT_SET_THEME', theme: eff });
        } else if (navigator.serviceWorker.ready) {
          navigator.serviceWorker.ready.then(function (reg) {
            if (reg && reg.active) reg.active.postMessage({ type: 'HT_SET_THEME', theme: eff });
          }).catch(function () {});
        }
      }
    } catch (e) {}
  }

  function updateSwitcherUI(pref, eff) {
    var trig = document.getElementById('htThemeTrigger');
    if (trig) {
      var info = THEME_META[eff] || THEME_META.dark;
      var ico = trig.querySelector('.ht-th-ico');
      var lbl = trig.querySelector('.ht-th-lbl');
      if (ico) ico.innerHTML = info.svg;
      if (lbl) lbl.textContent = info.label;
      trig.title = 'تغییر تم ظاهری (فعلی: ' + info.title + ')';
    }
    var opts = document.querySelectorAll('#htThemeMenu .ht-tm-opt');
    for (var i = 0; i < opts.length; i++) {
      opts[i].classList.toggle('active', opts[i].getAttribute('data-pref') === pref);
    }
  }

  // Apply immediately on page entry
  applyTheme(getSessionPref(), false);

  // Sync automatically if user navigates Back/Forward (bfcache) across any of the 13 pages!
  window.addEventListener('pageshow', function () {
    applyTheme(getSessionPref(), false);
  });

  // React live if the phone/OS switches Dark <-> Light while in Auto mode
  try {
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: light)');
      var onOsChange = function () {
        if (getSessionPref() === 'auto') applyTheme('auto', false);
      };
      if (mq.addEventListener) mq.addEventListener('change', onOsChange);
      else if (mq.addListener) mq.addListener(onOsChange);
    }
  } catch (e) {}

  function injectThemeSwitcher() {
    if (document.getElementById('htThemeWrap')) return;
    var header = document.querySelector('header');
    if (!header) return;

    // Explicit slot first, safe fallback to header control container
    var bar = header.firstElementChild;
    var targetGroup = header.querySelector('[data-ht-slot="controls"]') ||
      ((bar && bar.lastElementChild && bar.lastElementChild.tagName === 'DIV')
        ? bar.lastElementChild
        : header.querySelector('.shrink-0:last-child'));
    if (!targetGroup) return;

    var wrap = document.createElement('div');
    wrap.id = 'htThemeWrap';
    wrap.innerHTML =
      '<button id="htThemeTrigger" type="button" aria-haspopup="true" aria-expanded="false" aria-label="تغییر تم ظاهری کل سایت">' +
        '<span class="ht-th-ico"></span>' +
        '<span class="ht-th-lbl">تم</span>' +
      '</button>';

    targetGroup.insertBefore(wrap, targetGroup.firstChild);

    var menu = document.createElement('div');
    menu.id = 'htThemeMenu';
    menu.setAttribute('role', 'menu');
    menu.innerHTML =
      '<div class="ht-tm-head"><span>🎨 تم کل سایت</span><span>حسابتیک</span></div>' +
      '<button type="button" class="ht-tm-opt" data-pref="dark" role="menuitem">' +
        '<span class="ht-tm-left"><span class="ht-tm-swatch ht-sw-dark">' + THEME_META.dark.svg + '</span>' +
        '<span class="ht-tm-txt"><span>' + THEME_META.dark.title + '</span><span class="ht-tm-sub">' + THEME_META.dark.sub + '</span></span></span>' +
        '<span class="ht-tm-check">✓</span>' +
      '</button>' +
      '<button type="button" class="ht-tm-opt" data-pref="light" role="menuitem">' +
        '<span class="ht-tm-left"><span class="ht-tm-swatch ht-sw-light">' + THEME_META.light.svg + '</span>' +
        '<span class="ht-tm-txt"><span>' + THEME_META.light.title + '</span><span class="ht-tm-sub">' + THEME_META.light.sub + '</span></span></span>' +
        '<span class="ht-tm-check">✓</span>' +
      '</button>' +
      '<button type="button" class="ht-tm-opt" data-pref="glass" role="menuitem">' +
        '<span class="ht-tm-left"><span class="ht-tm-swatch ht-sw-glass">' + THEME_META.glass.svg + '</span>' +
        '<span class="ht-tm-txt"><span>' + THEME_META.glass.title + '</span><span class="ht-tm-sub">' + THEME_META.glass.sub + '</span></span></span>' +
        '<span class="ht-tm-check">✓</span>' +
      '</button>' +
      '<button type="button" class="ht-tm-opt" data-pref="auto" role="menuitem">' +
        '<span class="ht-tm-left"><span class="ht-tm-swatch ht-sw-auto">' + THEME_META.auto.svg + '</span>' +
        '<span class="ht-tm-txt"><span>' + THEME_META.auto.title + '</span><span class="ht-tm-sub">' + THEME_META.auto.sub + '</span></span></span>' +
        '<span class="ht-tm-check">✓</span>' +
      '</button>';
    document.body.appendChild(menu);

    var trig = document.getElementById('htThemeTrigger');
    function positionMenu() {
      var r = trig.getBoundingClientRect();
      var menuW = 242;
      var leftPos = r.left;
      if (leftPos + menuW > window.innerWidth - 12) leftPos = window.innerWidth - menuW - 12;
      if (leftPos < 12) leftPos = 12;
      menu.style.top = (r.bottom + 8) + 'px';
      menu.style.left = leftPos + 'px';
    }

    function openMenu() {
      positionMenu();
      menu.classList.add('open');
      trig.setAttribute('aria-expanded', 'true');
    }
    function closeMenu() {
      menu.classList.remove('open');
      trig.setAttribute('aria-expanded', 'false');
    }

    trig.addEventListener('click', function (e) {
      e.stopPropagation();
      if (menu.classList.contains('open')) closeMenu();
      else openMenu();
    });

    menu.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('.ht-tm-opt');
      if (!btn) return;
      var chosen = btn.getAttribute('data-pref');
      applyTheme(chosen, true);
      closeMenu();
      var toast = document.getElementById('toast');
      if (toast) {
        var isSamsungForceDark = IS_SAMSUNG && chosen === 'light' &&
          window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
        var msg = isSamsungForceDark
          ? 'حالت تیره مرورگر سامسونگ روشن است؛ برای دیدن تم روشن، از منوی ☰ مرورگر حالت روشن را بزنید ☀️'
          : (chosen === 'auto' ? 'تم هماهنگ با گوشی برای کل سایت فعال شد 🔄'
          : (chosen === 'light' ? 'تم سفید ابریشمی برای کل سایت فعال شد ☀️'
          : (chosen === 'glass' ? 'تم شیشه‌ای کریستالی برای کل سایت فعال شد ✨' : 'تم شب کهکشانی برای کل سایت فعال شد 🌙')));
        toast.textContent = msg;
        toast.classList.remove('hidden');
        clearTimeout(window._htThemeToast);
        window._htThemeToast = setTimeout(function () { toast.classList.add('hidden'); }, isSamsungForceDark ? 4800 : 2200);
      }
    });

    document.addEventListener('click', function (e) {
      if (menu.classList.contains('open') && !menu.contains(e.target) && !wrap.contains(e.target)) {
        closeMenu();
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.classList.contains('open')) closeMenu();
    });
    window.addEventListener('resize', function () {
      if (menu.classList.contains('open')) positionMenu();
    });

    var curPref = getSessionPref();
    updateSwitcherUI(curPref, resolveEffectiveTheme(curPref));
  }

  // ==================== 2. SERVICE WORKER REGISTRATION (INSTANT UPDATE) ====================
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then(function (reg) {
        if (reg && typeof reg.update === 'function') {
          reg.update().catch(function () {});
        }
      }).catch(function () {});
    });
  }

  // ==================== 3. BRAND ICONS & MANIFEST FALLBACKS ====================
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

  // ==================== 4. SYNC RECENTLY VISITED TOOLS ====================
  try {
    var seg = (location.pathname.split('/').filter(Boolean)[0] || '').toLowerCase();
    if (TOOL_IDS.indexOf(seg) !== -1) {
      var prev = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
      if (!Array.isArray(prev)) prev = [];
      var next = [seg].concat(prev.filter(function (id) { return id !== seg; })).slice(0, 4);
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    }
  } catch (e) {}

  // ==================== 5. ZERO-LATENCY NAVIGATION + SAMSUNG FORCE-DARK DETECTOR ====================
  function detectAndHandleSamsungForceDark() {
    if (!IS_SAMSUNG) return;
    try { if (localStorage.getItem('ht_samsung_fd_dismissed_v1') === '1') return; } catch (e) {}
    var img = new Image();
    img.onload = function () {
      try {
        var c = document.createElement('canvas'); c.width = 4; c.height = 4;
        var ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, 4, 4);
        var red = ctx.getImageData(1, 1, 1, 1).data[0];
        if (red < 250) {
          document.documentElement.classList.add('ht-samsung-forcedark');
          if (!document.getElementById('htSamsungNotice') && document.body) {
            var bar = document.createElement('div');
            bar.id = 'htSamsungNotice'; bar.style.cssText = 'position:fixed;bottom:14px;left:14px;right:14px;z-index:96;';
            bar.setAttribute('role', 'status');
            bar.innerHTML =
              '<div class="ht-sn-inner">' +
                '<span>🌙 <b>حالت تیره اجباری مرورگر سامسونگ</b> رنگ‌های سایت را تغییر داده است. برای نمایش رنگ‌های اصلی، از منوی <b>☰</b> مرورگر گزینه <b>Light mode</b> را بزنید یا سایت را با <b>Chrome</b> باز کنید. (کارت‌های عکس دانلودی کاملاً سالم ذخیره می‌شوند.)</span>' +
                '<button type="button" class="ht-sn-close" aria-label="بستن اعلان">متوجه شدم ✕</button>' +
              '</div>';
            bar.querySelector('.ht-sn-close').addEventListener('click', function () {
              bar.remove();
              try { localStorage.setItem('ht_samsung_fd_dismissed_v1', '1'); } catch (e) {}
            });
            document.body.insertBefore(bar, document.body.firstChild);
          }
        }
      } catch (e) {}
    };
    img.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><rect width="4" height="4" fill="#ffffff"/></svg>');
  }

  function initGlobalTransitions() {
    detectAndHandleSamsungForceDark();
  }

  function onDomReady() {
    injectThemeSwitcher();
    initGlobalTransitions();
    applyClarityPrivacyMasks();
    initA11yObservers();
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (a) syncThemeToSW(resolveEffectiveTheme(getSessionPref()));
    }, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onDomReady);
  } else {
    onDomReady();
  }

  // ==================== 6. GLOBAL KEYBOARD SHORTCUT (Alt + H -> Home) ====================
  document.addEventListener('keydown', function (e) {
    if (e.altKey && !e.ctrlKey && !e.metaKey && (e.code === 'KeyH' || e.key === 'h' || e.key === 'H')) {
      if (e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
      if (location.pathname !== '/' && location.pathname !== '/index.html') {
        e.preventDefault();
        location.href = '/';
      }
    }
  });

  // ==================== 6B. PRIVACY MASKING FOR MICROSOFT CLARITY (ALL TOOL PAGES!) ====================
  function applyClarityPrivacyMasks() {
    var seg = (location.pathname.split('/').filter(Boolean)[0] || '').toLowerCase();
    var toolRoutes = ['gold', 'rahn', 'ghesti', 'bank', 'time', 'date', 'dong', 'factor', 'kar', 'health', 'qr', 'media', 'pdf', 'resume'];
    if (toolRoutes.indexOf(seg) !== -1) {
      document.body.setAttribute('data-clarity-mask', 'true');
      var hdr = document.querySelector('header');
      if (hdr) hdr.setAttribute('data-clarity-unmask', 'true');
    }
  }

  // ==================== 6B2. SHARED V15 UTILITIES (DEBOUNCE, HANDOFF BUS, WEB SHARE, CLARITY EVENTS) ====================
  window.htSchedule = function (fn, wait) {
    var delay = typeof wait === 'number' ? wait : 150;
    var timer = null, raf = null;
    return function () {
      var args = arguments, ctx = this;
      clearTimeout(timer);
      timer = setTimeout(function () {
        if (raf) cancelAnimationFrame(raf);
        raf = requestAnimationFrame(function () {
          raf = null;
          fn.apply(ctx, args);
        });
      }, delay);
    };
  };

  var HT_HANDOFF_KEY = 'ht_handoff_v1';
  window.htSend = function (toUrl, payload) {
    try {
      sessionStorage.setItem(HT_HANDOFF_KEY, JSON.stringify({
        v: 1,
        from: location.pathname,
        to: toUrl,
        ts: Date.now(),
        payload: payload || {}
      }));
    } catch (e) {}
    location.href = toUrl;
  };

  window.htReceive = function () {
    try {
      var raw = sessionStorage.getItem(HT_HANDOFF_KEY);
      if (!raw) return null;
      sessionStorage.removeItem(HT_HANDOFF_KEY);
      var msg = JSON.parse(raw);
      if (msg && msg.payload && (Date.now() - (msg.ts || 0)) < 10 * 60 * 1000) {
        return msg;
      }
    } catch (e) {}
    return null;
  };

  window.htTrack = function (eventName, toolName) {
    try {
      if (typeof window.clarity === 'function') {
        if (toolName) window.clarity('set', 'tool', String(toolName));
        window.clarity('event', String(eventName));
      }
    } catch (e) {}
  };

  window.htShareCanvas = async function (canvas, filename, title, text, onStatus) {
    try {
      if (document.fonts && document.fonts.ready) {
        await Promise.race([document.fonts.ready, new Promise(function (r) { setTimeout(r, 900); })]);
      }
    } catch (e) {}
    var blob = await new Promise(function (res) {
      if (canvas && canvas.toBlob) canvas.toBlob(res, 'image/png');
      else res(null);
    });
    if (!blob) {
      if (onStatus) onStatus('ساخت تصویر ناموفق بود', false);
      return false;
    }
    var fname = filename || 'hesabtick-card.png';
    try {
      var file = new File([blob], fname, { type: 'image/png' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: title || 'حسابتیک', text: text || '' });
        window.htTrack('export_or_share', 'share');
        if (onStatus) onStatus('کارت با موفقیت ارسال شد ✓', true);
        return true;
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return false;
    }
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = fname;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 15000);
    window.htTrack('export_or_share', 'download');
    if (onStatus) onStatus('تصویر با موفقیت ذخیره شد ✓', true);
    return true;
  };


  // ==================== 6C. ACCESSIBLE DIALOG LIFECYCLE + ARIA TAB SYNC ====================
  var _htOpenDialogs = [];
  function getFocusable(root) {
    if (!root || !root.querySelectorAll) return [];
    return Array.prototype.slice.call(
      root.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter(function (el) { return el.offsetParent !== null; });
  }

  window.htOpenDialog = function (modalEl, closeFn) {
    if (!modalEl) return;
    var opener = document.activeElement;
    modalEl.setAttribute('role', 'dialog');
    modalEl.setAttribute('aria-modal', 'true');
    if (modalEl.classList.contains('hidden')) modalEl.classList.remove('hidden');
    if (modalEl.style.display === 'none') modalEl.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    for (var di = _htOpenDialogs.length - 1; di >= 0; di--) {
      if (_htOpenDialogs[di].el === modalEl) _htOpenDialogs.splice(di, 1);
    }
    _htOpenDialogs.push({ el: modalEl, opener: opener, closeFn: closeFn || null });
    setTimeout(function () {
      var list = getFocusable(modalEl);
      if (list.length) {
        var preferred = modalEl.querySelector('input:not([type="hidden"]), textarea, select') || list[0];
        try { preferred.focus(); } catch (e) {}
      }
    }, 30);
  };

  window.htCloseDialog = function (modalEl) {
    if (modalEl && modalEl._activeBlobUrl) { try { URL.revokeObjectURL(modalEl._activeBlobUrl); } catch (e) {} modalEl._activeBlobUrl = null; }
    if (!modalEl) return;
    if (modalEl.classList.contains('open')) modalEl.classList.remove('open');
    else if (modalEl.id === 'htSaveFileModal') modalEl.style.display = 'none';
    else modalEl.classList.add('hidden');
    var entry = null;
    for (var i = _htOpenDialogs.length - 1; i >= 0; i--) {
      if (_htOpenDialogs[i].el === modalEl) {
        entry = _htOpenDialogs.splice(i, 1)[0];
        break;
      }
    }
    if (_htOpenDialogs.length === 0) {
      document.body.style.overflow = '';
    }
    if (entry && entry.opener && typeof entry.opener.focus === 'function') {
      try { entry.opener.focus(); } catch (e) {}
    }
  };

  // Global Escape + Tab Focus Trap for all open dialogs (both static & dynamic overlays)
  document.addEventListener('keydown', function (e) {
    var topEntry = _htOpenDialogs.length ? _htOpenDialogs[_htOpenDialogs.length - 1] : null;
    // Also detect dynamically opened .open overlays (htSaveImgModal / htManualCopyModal / htSaveFileModal)
    var activeModal = topEntry ? topEntry.el : (
      document.querySelector('#htManualCopyModal.open, #htSaveImgModal.open') ||
      (document.getElementById('htSaveFileModal') && document.getElementById('htSaveFileModal').style.display === 'flex' ? document.getElementById('htSaveFileModal') : null)
    );
    if (!activeModal) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      if (topEntry && typeof topEntry.closeFn === 'function') {
        topEntry.closeFn();
      } else {
        window.htCloseDialog(activeModal);
      }
      return;
    }

    if (e.key === 'Tab') {
      var focusables = getFocusable(activeModal);
      if (!focusables.length) return;
      var first = focusables[0], last = focusables[focusables.length - 1];
      if (e.shiftKey && (document.activeElement === first || !activeModal.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !activeModal.contains(document.activeElement))) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  function syncAriaSelectionStates() {
    var tabBtns = document.querySelectorAll('.tab-btn');
    for (var i = 0; i < tabBtns.length; i++) {
      var b = tabBtns[i];
      var isAct = b.classList.contains('active');
      if (b.parentElement && !b.parentElement.getAttribute('role')) {
        b.parentElement.setAttribute('role', 'tablist');
      }
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', isAct ? 'true' : 'false');
    }
    var toggleBtns = document.querySelectorAll('.cat-btn, .chip-btn, .sub-pill, .type-pill, .legal-tab');
    for (var j = 0; j < toggleBtns.length; j++) {
      var tb = toggleBtns[j];
      tb.setAttribute('aria-pressed', tb.classList.contains('active') ? 'true' : 'false');
    }
    // Ensure icon-only close buttons (✕) always have an accessible name
    var allBtns = document.querySelectorAll('button:not([aria-label])');
    for (var k = 0; k < allBtns.length; k++) {
      var txt = (allBtns[k].textContent || '').trim();
      if (txt === '✕' || txt === '×') {
        allBtns[k].setAttribute('aria-label', 'بستن');
      }
    }
  }

  window.htSyncAria = syncAriaSelectionStates;
  function initA11yObservers() {
    syncAriaSelectionStates();
  }

  // ==================== 7. MICROSOFT CLARITY ANALYTICS (HASH & QUERY PRIVACY GUARD) ====================
  var _hasSensitiveHash = /^#(view|backup)=/i.test(location.hash || '');
  if (_hasSensitiveHash) {
    window.__htInitHash = location.hash;
    try { if (history.replaceState) history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  }
  var _sensQ = /(?:^|[?&])(wage|base|days|income|dep|rent|rate|price|weight|wage|profit|for)=/i;
  if (_sensQ.test(location.search || '')) {
    window.__htInitQuery = location.search;
    try {
      var spClean = new URLSearchParams(location.search);
      ['wage','base','days','income','dep','rent','rate','price','weight','profit','for'].forEach(function (k) { spClean.delete(k); });
      var cleanQs = spClean.toString();
      if (history.replaceState) history.replaceState(null, '', location.pathname + (cleanQs ? '?' + cleanQs : '') + location.hash);
    } catch (e) {}
  }
  if (location.protocol === 'https:' && !_hasSensitiveHash) {
    (function (c, l, a, r, i, t, y) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i + '?ref=bwt';
      y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
    })(window, document, 'clarity', 'script', 'zu2pc8j9kn');
  }


  // ==================== 8. UNIVERSAL INTERACTIVE IMAGE CROPPER (v22.0 HARDENED) ====================
  window.htOpenImageCropper = function (source, opts) {
    if (window.__htCropBusy) return Promise.resolve(null);
    opts = opts || {};
    var FA_D = ['۰','۱','۲','۳','۴','۵','۶','۷','۸','۹'];
    function toFa(s) { return String(s).replace(/\d/g, function (d) { return FA_D[Number(d)]; }); }

    function loadSourceImage(src) {
      return new Promise(function (resolve, reject) {
        if (src instanceof HTMLImageElement && src.naturalWidth > 0) { resolve({ img: src, revoke: null }); return; }
        var url = null, revoke = null;
        if (src instanceof Blob) { url = URL.createObjectURL(src); revoke = url; }
        else if (typeof src === 'string') { url = src; }
        else { reject(new Error('invalid source')); return; }
        var im = new Image();
        im.onload = function () { resolve({ img: im, revoke: revoke }); };
        im.onerror = function () { if (revoke) try { URL.revokeObjectURL(revoke); } catch (e) {} reject(new Error('load failed')); };
        im.src = url;
      });
    }

    window.__htCropBusy = true;
    return loadSourceImage(source).then(function (loaded) {
      return new Promise(function (resolve) {
        var baseImg = loaded.img;
        var srcCanvas = document.createElement('canvas');
        var bw = baseImg.naturalWidth || baseImg.width || 1;
        var bh = baseImg.naturalHeight || baseImg.height || 1;
        var initScale = Math.min(1, 2400 / Math.max(bw, bh, 1));
        if (bw * bh * initScale * initScale > 5500000) initScale = Math.min(initScale, Math.sqrt(5500000 / (bw * bh)));
        srcCanvas.width = Math.max(1, Math.round(bw * initScale));
        srcCanvas.height = Math.max(1, Math.round(bh * initScale));
        srcCanvas.getContext('2d').drawImage(baseImg, 0, 0, srcCanvas.width, srcCanvas.height);
        if (loaded.revoke) { try { URL.revokeObjectURL(loaded.revoke); } catch (e) {} }

        var RATIO_DEFS = {
          free:  { label: 'آزاد', val: 0 },
          '1:1': { label: '۱:۱ مربع', val: 1 },
          '4:3': { label: '۴:۳', val: 4 / 3 },
          '3:4': { label: '۳:۴ عمودی', val: 3 / 4 },
          '16:9': { label: '۱۶:۹', val: 16 / 9 },
          a4:    { label: 'A4', val: 210 / 297 }
        };
        var lockAspect = Boolean(opts.lockAspect);
        var aspect = typeof opts.aspect === 'number' ? opts.aspect : 0;
        var circlePreview = Boolean(opts.circlePreview);
        var maxDim = opts.maxDim || 1400;
        var mime = opts.mime || 'image/jpeg';
        var quality = typeof opts.quality === 'number' ? opts.quality : 0.90;
        var presets = Array.isArray(opts.presets) && opts.presets.length ? opts.presets : ['free', '1:1', '4:3', '3:4', '16:9'];
        var allowSkip = opts.allowSkip !== false;

        var modal = document.getElementById('htCropModal');
        if (!modal) {
          modal = document.createElement('div');
          modal.id = 'htCropModal';
          modal.innerHTML =
            '<div class="ht-crop-box" onclick="event.stopPropagation()">' +
              '<div class="ht-crop-head">' +
                '<div id="htCropTitle" class="ht-crop-title">✂️ برش و تنظیم تصویر</div>' +
                '<button id="htCropCloseBtn" type="button" class="ht-crop-close" aria-label="بستن">✕</button>' +
              '</div>' +
              '<div id="htCropStage" class="ht-crop-stage"><canvas id="htCropCanvas"></canvas></div>' +
              '<div class="ht-crop-bar">' +
                '<div id="htCropRatios" class="ht-crop-ratios"></div>' +
                '<div style="display:flex;align-items:center;gap:8px;">' +
                  '<span id="htCropDims" class="ht-crop-meta"></span>' +
                  '<button id="htCropRotBtn" type="button" class="ht-crop-pill">↻ چرخش ۹۰°</button>' +
                '</div>' +
              '</div>' +
              '<div class="ht-crop-actions">' +
                '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
                  '<button id="htCropCancelBtn" type="button" class="ht-crop-btn-sec">انصراف</button>' +
                  '<button id="htCropSkipBtn" type="button" class="ht-crop-btn-sec">استفاده کامل (بدون برش)</button>' +
                '</div>' +
                '<button id="htCropConfirmBtn" type="button" class="ht-crop-btn-pri">✓ تأیید و اعمال برش</button>' +
              '</div>' +
            '</div>';
          document.body.appendChild(modal);
        }

        document.getElementById('htCropTitle').textContent = opts.title || '✂️ برش و تنظیم تصویر';
        var skipBtn = document.getElementById('htCropSkipBtn');
        skipBtn.style.display = allowSkip ? '' : 'none';

        var cv = document.getElementById('htCropCanvas');
        var ctx = cv.getContext('2d');
        var ratiosWrap = document.getElementById('htCropRatios');
        var dimsEl = document.getElementById('htCropDims');

        var rect = { x: 0.05, y: 0.05, w: 0.90, h: 0.90 };
        var dispW = 480, dispH = 360;
        var drag = null;
        var resolved = false;

        function finish(result) {
          if (resolved) return;
          resolved = true;
          window.__htCropBusy = false;
          window.removeEventListener('resize', layoutCanvas);
          cv.onpointerdown = null; cv.onpointermove = null; cv.onpointerup = null; cv.onpointercancel = null;
          if (srcCanvas) { try { srcCanvas.width = 0; srcCanvas.height = 0; } catch (e) {} srcCanvas = null; }
          if (window.htCloseDialog) window.htCloseDialog(modal);
          else modal.classList.remove('open');
          resolve(result);
        }

        function resetCropForAspect(a) {
          if (!srcCanvas) return;
          var iw = srcCanvas.width, ih = srcCanvas.height;
          if (!a || a <= 0) { rect = { x: 0.04, y: 0.04, w: 0.92, h: 0.92 }; }
          else {
            var imgRatio = iw / ih, nw, nh;
            if (imgRatio > a) { nh = 0.88; nw = (nh * ih * a) / iw; }
            else { nw = 0.88; nh = (nw * iw / a) / ih; }
            if (nw > 0.96) { nw = 0.96; nh = (nw * iw / a) / ih; }
            if (nh > 0.96) { nh = 0.96; nw = (nh * ih * a) / iw; }
            rect = { x: (1 - nw) / 2, y: (1 - nh) / 2, w: nw, h: nh };
          }
          draw();
        }

        function renderRatioButtons() {
          if (lockAspect) { ratiosWrap.innerHTML = '<span class="ht-crop-pill active">🔒 نسبت ۱:۱ مربع</span>'; return; }
          ratiosWrap.innerHTML = presets.map(function (k) {
            var def = RATIO_DEFS[k]; if (!def) return '';
            var isAct = (aspect === 0 && def.val === 0) || (aspect > 0 && def.val > 0 && Math.abs(aspect - def.val) < 0.02);
            return '<button type="button" data-rkey="' + k + '" class="ht-crop-pill' + (isAct ? ' active' : '') + '">' + def.label + '</button>';
          }).join('');
          ratiosWrap.querySelectorAll('[data-rkey]').forEach(function (b) {
            b.onclick = function () {
              var def = RATIO_DEFS[b.getAttribute('data-rkey')]; if (!def) return;
              aspect = def.val; renderRatioButtons(); resetCropForAspect(aspect);
            };
          });
        }

        function layoutCanvas() {
          if (!srcCanvas) return;
          var st = document.getElementById('htCropStage');
          var maxW = Math.max(220, (st.clientWidth || 520) - 8);
          var maxH = Math.max(200, Math.min(Math.round(window.innerHeight * 0.50), 420));
          var sc = Math.min(maxW / srcCanvas.width, maxH / srcCanvas.height);
          if (srcCanvas.width * sc < 140 && srcCanvas.height * sc < 140) sc = Math.min(maxW / srcCanvas.width, maxH / srcCanvas.height, 2);
          dispW = Math.max(24, Math.round(srcCanvas.width * sc));
          dispH = Math.max(24, Math.round(srcCanvas.height * sc));
          var dpr = Math.min(window.devicePixelRatio || 2, 2);
          cv.width = Math.round(dispW * dpr); cv.height = Math.round(dispH * dpr);
          cv.style.width = dispW + 'px'; cv.style.height = dispH + 'px';
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          draw();
        }

        function draw() {
          if (!srcCanvas) return;
          ctx.clearRect(0, 0, dispW, dispH);
          ctx.drawImage(srcCanvas, 0, 0, dispW, dispH);
          var rx = rect.x * dispW, ry = rect.y * dispH, rw = rect.w * dispW, rh = rect.h * dispH;
          ctx.save();
          ctx.fillStyle = 'rgba(3, 6, 16, 0.62)';
          ctx.fillRect(0, 0, dispW, ry); ctx.fillRect(0, ry + rh, dispW, dispH - (ry + rh));
          ctx.fillRect(0, ry, rx, rh); ctx.fillRect(rx + rw, ry, dispW - (rx + rw), rh);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'; ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(rx + rw / 3, ry); ctx.lineTo(rx + rw / 3, ry + rh);
          ctx.moveTo(rx + (2 * rw) / 3, ry); ctx.lineTo(rx + (2 * rw) / 3, ry + rh);
          ctx.moveTo(rx, ry + rh / 3); ctx.lineTo(rx + rw, ry + rh / 3);
          ctx.moveTo(rx, ry + (2 * rh) / 3); ctx.lineTo(rx + rw, ry + (2 * rh) / 3);
          ctx.stroke();
          if (circlePreview) {
            ctx.save(); ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)'; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.arc(rx + rw / 2, ry + rh / 2, Math.min(rw, rh) / 2 - 2, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
          }
          ctx.strokeStyle = '#34D399'; ctx.lineWidth = 2.2;
          ctx.strokeRect(rx + 1, ry + 1, Math.max(2, rw - 2), Math.max(2, rh - 2));
          [[rx, ry], [rx + rw, ry], [rx, ry + rh], [rx + rw, ry + rh]].forEach(function (pt) {
            ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#059669'; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.arc(pt[0], pt[1], 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          });
          ctx.restore();
          var outW = Math.max(1, Math.round(rect.w * srcCanvas.width));
          var outH = Math.max(1, Math.round(rect.h * srcCanvas.height));
          var outSc = Math.min(1, maxDim / Math.max(outW, outH, 1));
          dimsEl.textContent = toFa(Math.round(outW * outSc)) + ' × ' + toFa(Math.round(outH * outSc)) + ' px';
        }

        function hitTest(px, py) {
          var rx = rect.x * dispW, ry = rect.y * dispH, rw = rect.w * dispW, rh = rect.h * dispH, hitR = 24;
          if (Math.hypot(px - rx, py - ry) <= hitR) return 'nw';
          if (Math.hypot(px - (rx + rw), py - ry) <= hitR) return 'ne';
          if (Math.hypot(px - rx, py - (ry + rh)) <= hitR) return 'sw';
          if (Math.hypot(px - (rx + rw), py - (ry + rh)) <= hitR) return 'se';
          if (px >= rx && px <= rx + rw && py >= ry && py <= ry + rh) return 'move';
          return null;
        }
        function getCanvasPt(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

        cv.onpointerdown = function (e) {
          var pt = getCanvasPt(e), mode = hitTest(pt.x, pt.y); if (!mode) return;
          e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (ex) {}
          drag = { mode: mode, sx: pt.x, sy: pt.y, ox: rect.x, oy: rect.y, ow: rect.w, oh: rect.h };
        };
        cv.onpointermove = function (e) {
          var pt = getCanvasPt(e);
          if (!drag) {
            var h = hitTest(pt.x, pt.y);
            cv.style.cursor = h === 'move' ? 'move' : (h === 'nw' || h === 'se' ? 'nwse-resize' : (h === 'ne' || h === 'sw' ? 'nesw-resize' : 'default'));
            return;
          }
          e.preventDefault();
          var dx = (pt.x - drag.sx) / dispW, dy = (pt.y - drag.sy) / dispH;
          var minW = Math.min(0.45, Math.max(0.06, 32 / dispW)), minH = Math.min(0.45, Math.max(0.06, 32 / dispH));
          if (drag.mode === 'move') {
            rect.x = Math.max(0, Math.min(1 - drag.ow, drag.ox + dx));
            rect.y = Math.max(0, Math.min(1 - drag.oh, drag.oy + dy));
            draw(); return;
          }
          var x1 = drag.ox, y1 = drag.oy, x2 = drag.ox + drag.ow, y2 = drag.oy + drag.oh;
          if (drag.mode.indexOf('w') !== -1) x1 = Math.max(0, Math.min(x2 - minW, drag.ox + dx));
          if (drag.mode.indexOf('e') !== -1) x2 = Math.min(1, Math.max(x1 + minW, drag.ox + drag.ow + dx));
          if (drag.mode.indexOf('n') !== -1) y1 = Math.max(0, Math.min(y2 - minH, drag.oy + dy));
          if (drag.mode.indexOf('s') !== -1) y2 = Math.min(1, Math.max(y1 + minH, drag.oy + drag.oh + dy));
          if (aspect > 0) {
            var iw = srcCanvas.width, ih = srcCanvas.height;
            var anchorX = drag.mode.indexOf('w') !== -1 ? (drag.ox + drag.ow) : drag.ox;
            var anchorY = drag.mode.indexOf('n') !== -1 ? (drag.oy + drag.oh) : drag.oy;
            var rawW = Math.abs((drag.mode.indexOf('w') !== -1 ? x1 : x2) - anchorX);
            var rawH = Math.abs((drag.mode.indexOf('n') !== -1 ? y1 : y2) - anchorY);
            var wFromH = (rawH * ih * aspect) / iw;
            var targetW = (Math.abs(dx) * dispW >= Math.abs(dy) * dispH) ? rawW : wFromH;
            var targetH = (targetW * iw / aspect) / ih;
            var minScaleUp = Math.max(1, minW / Math.max(1e-6, targetW), minH / Math.max(1e-6, targetH));
            targetW *= minScaleUp; targetH *= minScaleUp;
            var maxAvailW = drag.mode.indexOf('w') !== -1 ? anchorX : (1 - anchorX);
            var maxAvailH = drag.mode.indexOf('n') !== -1 ? anchorY : (1 - anchorY);
            if (targetW > maxAvailW) { targetW = maxAvailW; targetH = (targetW * iw / aspect) / ih; }
            if (targetH > maxAvailH) { targetH = maxAvailH; targetW = (targetH * ih * aspect) / iw; }
            rect.w = targetW; rect.h = targetH;
            rect.x = Math.max(0, drag.mode.indexOf('w') !== -1 ? (anchorX - rect.w) : anchorX);
            rect.y = Math.max(0, drag.mode.indexOf('n') !== -1 ? (anchorY - rect.h) : anchorY);
          } else {
            rect.x = x1; rect.y = y1; rect.w = x2 - x1; rect.h = y2 - y1;
          }
          draw();
        };
        cv.onpointerup = function () { drag = null; };
        cv.onpointercancel = function () { drag = null; };

        function rotateSource90() {
          if (!srcCanvas) return;
          var oldC = srcCanvas, rotC = document.createElement('canvas');
          rotC.width = oldC.height; rotC.height = oldC.width;
          var rctx = rotC.getContext('2d');
          rctx.translate(rotC.width / 2, rotC.height / 2); rctx.rotate(Math.PI / 2);
          rctx.drawImage(oldC, -oldC.width / 2, -oldC.height / 2);
          try { oldC.width = 0; oldC.height = 0; } catch (e) {}
          srcCanvas = rotC; layoutCanvas(); resetCropForAspect(aspect);
        }

        function exportResult(useFull) {
          if (!srcCanvas) { finish(null); return; }
          var sx = useFull ? 0 : Math.max(0, Math.min(srcCanvas.width - 1, Math.round(rect.x * srcCanvas.width)));
          var sy = useFull ? 0 : Math.max(0, Math.min(srcCanvas.height - 1, Math.round(rect.y * srcCanvas.height)));
          var sw = useFull ? srcCanvas.width : Math.max(1, Math.min(srcCanvas.width - sx, Math.round(rect.w * srcCanvas.width)));
          var sh = useFull ? srcCanvas.height : Math.max(1, Math.min(srcCanvas.height - sy, Math.round(rect.h * srcCanvas.height)));
          var sc = Math.min(1, maxDim / Math.max(sw, sh, 1));
          var ow = Math.max(1, Math.round(sw * sc)), oh = Math.max(1, Math.round(sh * sc));
          var out = document.createElement('canvas'); out.width = ow; out.height = oh;
          var octx = out.getContext('2d');
          if (mime === 'image/jpeg') { octx.fillStyle = '#FFFFFF'; octx.fillRect(0, 0, ow, oh); }
          octx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, ow, oh);
          if (out.toBlob) {
            out.toBlob(function (blob) {
              if (!blob) {
                var fbUrl = mime === 'image/png' ? out.toDataURL('image/png') : out.toDataURL(mime, quality);
                try { out.width = 0; out.height = 0; } catch (e) {}
                finish({ dataUrl: fbUrl, blob: null, width: ow, height: oh }); return;
              }
              var rd = new FileReader();
              rd.onload = function () { try { out.width = 0; out.height = 0; } catch (e) {} finish({ dataUrl: rd.result, blob: blob, width: ow, height: oh }); };
              rd.onerror = function () {
                var fbUrl = mime === 'image/png' ? out.toDataURL('image/png') : out.toDataURL(mime, quality);
                try { out.width = 0; out.height = 0; } catch (e) {}
                finish({ dataUrl: fbUrl, blob: blob, width: ow, height: oh });
              };
              rd.readAsDataURL(blob);
            }, mime, mime === 'image/png' ? undefined : quality);
          } else {
            var dataUrl = mime === 'image/png' ? out.toDataURL('image/png') : out.toDataURL(mime, quality);
            try { out.width = 0; out.height = 0; } catch (e) {}
            finish({ dataUrl: dataUrl, blob: null, width: ow, height: oh });
          }
        }

        document.getElementById('htCropRotBtn').onclick = rotateSource90;
        document.getElementById('htCropConfirmBtn').onclick = function () { exportResult(false); };
        skipBtn.onclick = function () { exportResult(true); };
        document.getElementById('htCropCancelBtn').onclick = function () { finish(null); };
        document.getElementById('htCropCloseBtn').onclick = function () { finish(null); };
        modal.onclick = function () { finish(null); };

        modal.classList.add('open');
        if (window.htOpenDialog) window.htOpenDialog(modal, function () { finish(null); });
        renderRatioButtons();
        setTimeout(function () { layoutCanvas(); resetCropForAspect(aspect); }, 25);
        window.addEventListener('resize', layoutCanvas);
      });
    }).catch(function () {
      window.__htCropBusy = false;
      return null;
    });
  };

})();
