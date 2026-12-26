/*! HesabTick PDF Studio Engine v2.0 — 100% Client-Side, Privacy-First (hesabtick.ir/pdf/) */
(function (root) {
  'use strict';

  var FA = ['۰','۱','۲','۳','۴','۵','۶','۷','۸','۹'];
  function toEnDigits(str) {
    return String(str || '')
      .replace(/[۰-۹]/g, function (d) { return String(FA.indexOf(d)); })
      .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
      .replace(/٫/g, '.')
      .replace(/[٬،]/g, ',');
  }
  function toFaDigits(str) {
    return String(str).replace(/\d/g, function (d) { return FA[Number(d)]; });
  }
  function escHtml(s) {
    return String(s || '').replace(/[&<>"']/g, function (m) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m];
    });
  }
  function fmtBytes(bytes) {
    bytes = Number(bytes) || 0;
    if (bytes < 1024) return toFaDigits(Math.round(bytes)) + ' بایت';
    if (bytes < 1024 * 1024) return toFaDigits((bytes / 1024).toFixed(bytes < 102400 ? 1 : 0)) + ' کیلوبایت';
    return toFaDigits((bytes / (1024 * 1024)).toFixed(2)) + ' مگابایت';
  }
  function showToast(msg, isError) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.className = 'fixed bottom-6 left-1/2 -translate-x-1/2 z-[95] px-4 py-2.5 rounded-2xl text-xs font-extrabold shadow-2xl border ' +
      (isError ? 'bg-slate-900/95 border-rose-400/60 text-rose-200' : 'bg-slate-900/95 border-emerald-400/50 text-emerald-300');
    clearTimeout(root._htPdfToast);
    root._htPdfToast = setTimeout(function () { t.classList.add('hidden'); }, isError ? 4200 : 2800);
  }

  // ==================== SMART SCRIPT LOADER (LOCAL VENDOR FIRST -> JSDELIVR FALLBACK) ====================
  var _pdfLibPromise = null;
  var _pdfJsPromise = null;

  function loadScriptTag(src) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var s = document.createElement('script');
      var timer = setTimeout(function () {
        if (done) return;
        done = true; s.remove();
        reject(new Error('Failed to load ' + src + ' (timeout)'));
      }, 15000);
      s.src = src;
      s.async = true;
      s.onload = function () { if (done) return; done = true; clearTimeout(timer); resolve(src); };
      s.onerror = function () { if (done) return; done = true; clearTimeout(timer); s.remove(); reject(new Error('Failed to load ' + src)); };
      document.head.appendChild(s);
    });
  }

  function loadPdfLib() {
    if (root.PDFLib) return Promise.resolve(root.PDFLib);
    if (_pdfLibPromise) return _pdfLibPromise;
    _pdfLibPromise = loadScriptTag('/assets/vendor/pdf-lib.min.js')
      .catch(function () {
        return loadScriptTag('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js');
      })
      .then(function () {
        if (!root.PDFLib) throw new Error('PDFLib unavailable');
        return root.PDFLib;
      })
      .catch(function (err) {
        _pdfLibPromise = null;
        throw err;
      });
    return _pdfLibPromise;
  }

  function configurePdfJsWorker(lib) {
    if (!lib || !lib.GlobalWorkerOptions) return Promise.resolve(lib);
    if (lib._htWorkerReady) return Promise.resolve(lib);
    return fetch('/assets/vendor/pdf.worker.min.js')
      .then(function (r) {
        if (r && r.ok) {
          lib.GlobalWorkerOptions.workerSrc = '/assets/vendor/pdf.worker.min.js';
          lib._htWorkerReady = true;
          return lib;
        }
        throw new Error('local worker missing');
      })
      .catch(function () {
        return fetch('https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js')
          .then(function (r) { if (!r.ok) throw new Error('cdn worker fail'); return r.blob(); })
          .then(function (b) {
            lib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([b], { type: 'application/javascript' }));
            lib._htWorkerReady = true;
            return lib;
          })
          .catch(function () {
            lib._htDisableWorker = true;
            lib._htWorkerReady = true;
            return lib;
          });
      });
  }

  function loadPdfJs() {
    if (root.pdfjsLib && root.pdfjsLib._htWorkerReady) return Promise.resolve(root.pdfjsLib);
    if (_pdfJsPromise) return _pdfJsPromise;
    _pdfJsPromise = loadScriptTag('/assets/vendor/pdf.min.js')
      .catch(function () {
        return loadScriptTag('https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js');
      })
      .then(function () {
        if (!root.pdfjsLib) throw new Error('pdfjsLib unavailable');
        return configurePdfJsWorker(root.pdfjsLib);
      })
      .catch(function (err) {
        _pdfJsPromise = null;
        throw err;
      });
    return _pdfJsPromise;
  }

  function openPdfJsDoc(uint8) {
    return loadPdfJs().then(function (lib) {
      var safeCopy = new Uint8Array(uint8).slice();
      var opts = { data: safeCopy, isEvalSupported: false };
      if (lib._htDisableWorker) opts.disableWorker = true;
      return lib.getDocument(opts).promise;
    });
  }

  function classifyPdfError(err) {
    var msg = String((err && (err.name + ' ' + err.message)) || err || '').toLowerCase();
    if (msg.indexOf('encrypt') !== -1 || msg.indexOf('password') !== -1) {
      return 'این فایل PDF رمزدار (قفل‌شده) است. ابتدا رمز آن را بردارید و نسخه بدون رمز را انتخاب کنید.';
    }
    if (msg.indexOf('invalid') !== -1 || msg.indexOf('header') !== -1 || msg.indexOf('corrupt') !== -1 || msg.indexOf('parse') !== -1) {
      return 'فایل انتخاب‌شده یک PDF سالم و استاندارد نیست یا آسیب دیده است.';
    }
    if (msg.indexOf('failed to load') !== -1 || msg.indexOf('unavailable') !== -1) {
      return 'بارگذاری موتور PDF ناموفق بود؛ لطفاً اتصال اینترنت را بررسی کرده و دوباره تلاش کنید.';
    }
    return 'در پردازش فایل PDF خطایی رخ داد. لطفاً فایل را بررسی کرده و دوباره تلاش کنید.';
  }

  // ==================== INDEXEDDB FILE HANDOFF (DROP-FIRST HUB + TOOL-TO-TOOL) ====================
  var DB_NAME = 'ht_pdf_handoff_db_v1';
  var STORE_NAME = 'handoff';

  function openHandoffDb() {
    return new Promise(function (resolve, reject) {
      if (!root.indexedDB) return reject(new Error('no idb'));
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function (e) {
        var db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function handoffSave(fileItems, meta) {
    return openHandoffDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put({ files: fileItems, meta: meta || {}, ts: Date.now() }, 'latest');
        tx.oncomplete = function () { db.close(); resolve(true); };
        tx.onerror = function () { db.close(); reject(tx.error); };
      });
    }).catch(function () { return false; });
  }

  function handoffPop() {
    return openHandoffDb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(STORE_NAME, 'readwrite');
        var store = tx.objectStore(STORE_NAME);
        var getReq = store.get('latest');
        getReq.onsuccess = function () {
          var val = getReq.result;
          store.delete('latest');
          if (val && val.files && val.files.length && (Date.now() - (val.ts || 0)) < 15 * 60 * 1000) {
            resolve(val);
          } else {
            resolve(null);
          }
        };
        getReq.onerror = function () { resolve(null); };
        tx.oncomplete = function () { db.close(); };
      });
    }).catch(function () { return null; });
  }

  function sendBlobToTool(blob, filename, targetUrl) {
    return blob.arrayBuffer().then(function (buf) {
      return handoffSave([{ name: filename || 'hesabtick.pdf', type: blob.type || 'application/pdf', buffer: buf }], { from: location.pathname });
    }).then(function (ok) {
      if (!ok) { showToast('مرورگر در حالت ناشناس (Incognito) اجازه انتقال خودکار فایل بین ابزارها را نداد؛ لطفاً ابتدا فایل را دانلود کنید.', true); return false; }
      location.href = targetUrl; return true;
    });
  }

  // ==================== SAFE SEQUENTIAL THUMBNAIL RENDERER (iOS OOM-SAFE) ====================
  var _thumbQueue = Promise.resolve();
  function queueThumbRender(pdfDoc, pageNum, canvas, maxW) {
    maxW = maxW || 220;
    _thumbQueue = _thumbQueue.then(function () {
      if (!canvas || !canvas.isConnected) return;
      return pdfDoc.getPage(pageNum).then(function (page) {
        var vp1 = page.getViewport({ scale: 1 });
        var scale = Math.min(1.2, maxW / Math.max(1, vp1.width));
        var vp = page.getViewport({ scale: scale });
        canvas.width = Math.max(1, Math.round(vp.width));
        canvas.height = Math.max(1, Math.round(vp.height));
        var ctx = canvas.getContext('2d', { alpha: false });
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        return page.render({ canvasContext: ctx, viewport: vp }).promise.then(function () {
          try { if (page.cleanup) page.cleanup(); } catch (e) {}
        }, function () {
          try { if (page.cleanup) page.cleanup(); } catch (e) {}
        });
      }).catch(function () {});
    });
    return _thumbQueue;
  }

  // ==================== PAGE RANGE PARSER (e.g., "1-3, 5, 8-10" or "۱-۳، ۵") ====================
  function parsePageRange(inputStr, maxPage) {
    var s = toEnDigits(inputStr).replace(/تا/g, '-').replace(/[–—]/g, '-').replace(/;/g, ',').trim();
    if (!s) return { pages: [], error: '' };
    var parts = s.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    var set = {}, out = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (/^\d+$/.test(p)) {
        var n = parseInt(p, 10);
        if (n >= 1 && n <= maxPage && !set[n]) { set[n] = true; out.push(n); }
      } else if (/^\d+\s*-\s*\d+$/.test(p)) {
        var ab = p.split('-').map(function (v) { return parseInt(v.trim(), 10); });
        var start = Math.max(1, Math.min(ab[0], ab[1]));
        var end = Math.min(maxPage, Math.max(ab[0], ab[1]));
        for (var k = start; k <= end; k++) {
          if (!set[k]) { set[k] = true; out.push(k); }
        }
      } else {
        return { pages: [], error: 'فرمت بازه معتبر نیست؛ مثال صحیح: ۱-۳، ۵، ۸-۱۰' };
      }
    }
    return { pages: out, error: out.length ? '' : 'هیچ صفحه معتبری در این بازه پیدا نشد.' };
  }

  // ==================== ZERO-DEPENDENCY NATIVE PDF 1.4 JPEG PACKER ====================
  // Produces clean, universally readable multi-page PDF files (used by Image-to-PDF & Smart Compression)
  function dataUrlToUint8(dataUrl) {
    var b64 = dataUrl.split(',')[1];
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function buildPdfFromJpegs(pages, opts) {
    opts = opts || {};
    var sizeMode = opts.sizeMode || 'a4p'; // 'a4p' | 'a4l' | 'a5p' | 'fit'
    var margin = typeof opts.margin === 'number' ? opts.margin : 18;
    var enc = new TextEncoder();
    var chunks = [];
    var offsets = [0];
    var offset = 0;
    function pushStr(s) { var b = enc.encode(s); chunks.push(b); offset += b.length; }
    function pushBin(b) { chunks.push(b); offset += b.length; }

    pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    var firstPageObj = 4;
    var pageIds = pages.map(function (_, i) { return firstPageObj + i * 3; });
    offsets[1] = offset; pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
    offsets[2] = offset; pushStr('2 0 obj\n<< /Type /Pages /Kids [' + pageIds.map(function (id) { return id + ' 0 R'; }).join(' ') + '] /Count ' + pages.length + ' >>\nendobj\n');
    offsets[3] = offset; pushStr('3 0 obj\n<< /Producer (HesabTick.ir) /Creator (https://hesabtick.ir/pdf/) >>\nendobj\n');

    pages.forEach(function (pg, idx) {
      var cw = pg.width, ch = pg.height, imgBytes = pg.jpegBytes;
      var pageW, pageH, m = margin;
      if (sizeMode === 'fit') {
        // Convert px at 96dpi -> pt (72/96 = 0.75) or preserve exact pagePt if supplied!
        pageW = pg.pageW || Math.max(72, cw * 0.75);
        pageH = pg.pageH || Math.max(72, ch * 0.75);
        m = 0;
      } else if (sizeMode === 'a4l') {
        pageW = 841.89; pageH = 595.28;
      } else if (sizeMode === 'a5p') {
        pageW = 419.53; pageH = 595.28;
      } else {
        pageW = 595.28; pageH = 841.89;
      }
      var availW = Math.max(10, pageW - m * 2);
      var availH = Math.max(10, pageH - m * 2);
      var ratio = Math.min(availW / cw, availH / ch);
      var dw = (cw * ratio).toFixed(2);
      var dh = (ch * ratio).toFixed(2);
      var dx = ((pageW - Number(dw)) / 2).toFixed(2);
      var dy = ((pageH - Number(dh)) / 2).toFixed(2);

      var pId = firstPageObj + idx * 3, imId = pId + 1, ctId = pId + 2;
      offsets[pId] = offset;
      pushStr(pId + ' 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pageW.toFixed(2) + ' ' + pageH.toFixed(2) + '] /Resources << /XObject << /Im0 ' + imId + ' 0 R >> >> /Contents ' + ctId + ' 0 R >>\nendobj\n');
      offsets[imId] = offset;
      pushStr(imId + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + cw + ' /Height ' + ch + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + imgBytes.length + ' >>\nstream\n');
      pushBin(imgBytes);
      pushStr('\nendstream\nendobj\n');
      var stream = 'q\n' + dw + ' 0 0 ' + dh + ' ' + dx + ' ' + dy + ' cm\n/Im0 Do\nQ\n';
      offsets[ctId] = offset;
      pushStr(ctId + ' 0 obj\n<< /Length ' + stream.length + ' >>\nstream\n' + stream + 'endstream\nendobj\n');
    });

    var xrefPos = offset, objCount = firstPageObj + pages.length * 3;
    pushStr('xref\n0 ' + objCount + '\n0000000000 65535 f \n');
    for (var id = 1; id < objCount; id++) pushStr(String(offsets[id]).padStart(10, '0') + ' 00000 n \n');
    pushStr('trailer\n<< /Size ' + objCount + ' /Root 1 0 R /Info 3 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF');
    return new Blob(chunks, { type: 'application/pdf' });
  }

  // ==================== SAFE BLOB DOWNLOAD ====================
  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename || 'hesabtick.pdf';
    a.click();
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 15000);
  }

  // ==================== RENDER POST-DOWNLOAD GOLDEN MOMENT BOX ====================
  function renderGoldenResult(containerEl, opts) {
    if (!containerEl) return;
    var nextBtn = opts.nextAction
      ? '<button type="button" id="htGoldenNextBtn" class="px-4 py-2.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 font-black text-xs transition">' + escHtml(opts.nextAction.label) + '</button>'
      : '';
    containerEl.innerHTML =
      '<div class="p-4 sm:p-5 rounded-3xl bg-emerald-500/[0.09] border border-emerald-400/40 space-y-3.5 text-right">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div class="flex items-center gap-2">' +
            '<span class="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-base">✅</span>' +
            '<div><div class="text-sm font-black text-emerald-300">' + escHtml(opts.title || 'فایل PDF شما آماده و دانلود شد!') + '</div>' +
            '<div class="text-[11.5px] text-slate-200 mt-0.5">' + escHtml(opts.summary || '') + '</div></div>' +
          '</div>' +
          '<span class="text-[10.5px] font-bold px-2.5 py-1 rounded-full bg-white/10 text-emerald-200">کاملاً رایگان و بدون واترمارک</span>' +
        '</div>' +
        '<div class="flex flex-wrap items-center gap-2 pt-1">' +
          '<button type="button" id="htGoldenRedownloadBtn" class="px-4 py-2.5 rounded-xl bg-gradient-to-l from-emerald-400 to-sky-400 text-[#050811] font-black text-xs transition">دانلود مجدد فایل ⬇️</button>' +
          nextBtn +
          '<button type="button" id="htGoldenShareBtn" class="px-3.5 py-2.5 rounded-xl bg-white/[0.07] hover:bg-white/15 border border-white/15 text-slate-200 font-bold text-xs transition">معرفی به دوستان 📋</button>' +
        '</div>' +
      '</div>';
    containerEl.classList.remove('hidden');
    var dlBtn = document.getElementById('htGoldenRedownloadBtn');
    if (dlBtn && opts.blob) {
      dlBtn.onclick = function () { downloadBlob(opts.blob, opts.filename); };
    }
    var nxBtn = document.getElementById('htGoldenNextBtn');
    if (nxBtn && opts.nextAction && opts.blob) {
      nxBtn.onclick = function () { sendBlobToTool(opts.blob, opts.filename, opts.nextAction.url); };
    }
    var shBtn = document.getElementById('htGoldenShareBtn');
    if (shBtn) {
      shBtn.onclick = function () {
        var shareUrl = location.origin + location.pathname;
        var shareTxt = 'ابزار آنلاین رایگان و بدون واترمارک PDF حسابتیک (بدون آپلود به سرور): ' + shareUrl;
        if (root.htCopyText) root.htCopyText(shareTxt, 'لینک معرفی کپی شد! ممنون از حمایتت 💛');
        else navigator.clipboard.writeText(shareTxt).then(function () { showToast('لینک معرفی کپی شد 💛'); }).catch(function () {});
      };
    }
  }

  function sanitizeFilename(name, fallback) {
    var base = String(name || fallback || 'hesabtick-document').replace(/[\\/:*?"<>|]+/g, '').trim();
    if (!base) base = fallback || 'hesabtick-document';
    if (!/\.pdf$/i.test(base)) base += '.pdf';
    return base;
  }


  // ==================== ROTATION & CROPBOX-AWARE VISUAL OVERLAY HELPER ====================
  function getVisualPageBox(pg) {
    var box = (typeof pg.getCropBox === 'function') ? pg.getCropBox() : pg.getMediaBox();
    var rot = ((pg.getRotation ? pg.getRotation().angle : 0) % 360 + 360) % 360;
    var swapped = (rot === 90 || rot === 270);
    return {
      cx: box.x || 0, cy: box.y || 0,
      rawW: box.width, rawH: box.height,
      rot: rot,
      visW: swapped ? box.height : box.width,
      visH: swapped ? box.width : box.height
    };
  }

  function drawImageVisual(PDFLib, pg, img, vx, vy, vw, vh, opacity) {
    var b = getVisualPageBox(pg);
    var R = b.rot;
    var blVx = vx, blVy = vy + vh;
    var x, y;
    if (R === 90) {
      x = b.cx + blVy;
      y = b.cy + blVx;
    } else if (R === 180) {
      x = b.cx + (b.rawW - blVx);
      y = b.cy + blVy;
    } else if (R === 270) {
      x = b.cx + (b.rawW - blVy);
      y = b.cy + (b.rawH - blVx);
    } else {
      x = b.cx + blVx;
      y = b.cy + (b.rawH - blVy);
    }
    var opts = { x: x, y: y, width: vw, height: vh };
    if (typeof opacity === 'number') opts.opacity = opacity;
    if (R) opts.rotate = PDFLib.degrees(R);
    pg.drawImage(img, opts);
  }


  var LIMITS = {
    merge:    { minFiles: 2, maxFiles: 25, maxTotalMB: 150, maxTotalPages: 400 },
    compress: { maxFileMB: 100, maxPages: 120 },
    split:    { maxFileMB: 150, maxPages: 300, maxSeparateZip: 60 },
    i2p:      { minFiles: 1, maxFiles: 60, maxTotalMB: 120 },
    p2i:      { maxFileMB: 100, maxPages: 200, maxZipPages: 50 },
    sign:     { maxFileMB: 100, maxPages: 300, maxLayers: 20 },
    rotate:   { maxFileMB: 150, maxPages: 300 },
    pagenum:  { maxFileMB: 100, maxPages: 300 }
  };
  function checkFileSizeLimit(byteLen, maxMB) {
    if (byteLen > maxMB * 1024 * 1024) {
      showToast('حجم این فایل بیش از سقف مجاز مرورگر (' + toFaDigits(maxMB) + ' مگابایت) است؛ فایل سبک‌تری انتخاب کنید.', true);
      return false;
    }
    return true;
  }
  function safeDestroyPdf(doc) {
    if (!doc) return;
    try { if (typeof doc.cleanup === 'function') doc.cleanup(); if (typeof doc.destroy === 'function') doc.destroy(); } catch (e) {}
  }
  function cleanupCanvas(c) { if (!c) return; try { c.width = 0; c.height = 0; } catch (e) {} }
  var _webpSupported = null;
  function supportsWebpEncode() {
    if (_webpSupported !== null) return _webpSupported;
    try { var c = document.createElement('canvas'); c.width = 2; c.height = 2; _webpSupported = c.toDataURL('image/webp').indexOf('data:image/webp') === 0; c.width = 0; c.height = 0; } catch (e) { _webpSupported = false; }
    return _webpSupported;
  }
  var _crcTable = null;
  function getCrcTable() {
    if (_crcTable) return _crcTable;
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c >>> 0; }
    return (_crcTable = t);
  }
  function crc32(bytes) {
    var t = getCrcTable(), c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = t[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function buildZipBlob(entries) {
    var enc = new TextEncoder(), localParts = [], centralParts = [], offset = 0, now = new Date();
    var dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((now.getSeconds() >> 1) & 31);
    var dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);
    var usedNames = Object.create(null);
    entries.forEach(function (ent, idx) {
      var rawN = String(ent.name || ('file-' + (idx + 1) + '.bin')).replace(/[\\/]+/g, '_').replace(/\.\.+|[:*?"<>|]/g, '').trim() || ('file-' + (idx + 1) + '.bin');
      if (usedNames[rawN]) {
        var dot = rawN.lastIndexOf('.');
        var stem = dot > 0 ? rawN.slice(0, dot) : rawN, ext = dot > 0 ? rawN.slice(dot) : '';
        var n = 2; while (usedNames[stem + '-' + n + ext]) n++;
        rawN = stem + '-' + n + ext;
      }
      usedNames[rawN] = true;
      var nameBytes = enc.encode(rawN);
      var data = ent.bytes instanceof Uint8Array ? ent.bytes : new Uint8Array(ent.bytes), crc = crc32(data);
      var lh = new ArrayBuffer(30), lv = new DataView(lh);
      lv.setUint32(0, 0x04034B50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true); lv.setUint16(8, 0, true);
      lv.setUint16(10, dosTime, true); lv.setUint16(12, dosDate, true); lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true); lv.setUint16(26, nameBytes.length, true); lv.setUint16(28, 0, true);
      localParts.push(new Uint8Array(lh), nameBytes, data);
      var ch = new ArrayBuffer(46), cv = new DataView(ch);
      cv.setUint32(0, 0x02014B50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true); cv.setUint16(12, dosTime, true); cv.setUint16(14, dosDate, true); cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true); cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true); cv.setUint16(32, 0, true); cv.setUint16(34, 0, true); cv.setUint16(36, 0, true); cv.setUint32(38, 0, true); cv.setUint32(42, offset, true);
      centralParts.push(new Uint8Array(ch), nameBytes);
      offset += 30 + nameBytes.length + data.length;
    });
    var centralSize = centralParts.reduce(function (s, b) { return s + b.length; }, 0);
    var eocd = new ArrayBuffer(22), ev = new DataView(eocd);
    ev.setUint32(0, 0x06054B50, true); ev.setUint16(4, 0, true); ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true); ev.setUint32(16, offset, true); ev.setUint16(20, 0, true);
    return new Blob(localParts.concat(centralParts, [new Uint8Array(eocd)]), { type: 'application/zip' });
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('dragover', function (e) { e.preventDefault(); }, false);
    window.addEventListener('drop', function (e) { e.preventDefault(); }, false);
  }

  root.HTPdf = {
    version: '2.0.0',
    LIMITS: LIMITS,
    checkFileSizeLimit: checkFileSizeLimit,
    safeDestroyPdf: safeDestroyPdf,
    cleanupCanvas: cleanupCanvas,
    supportsWebpEncode: supportsWebpEncode,
    buildZipBlob: buildZipBlob,
    toEnDigits: toEnDigits,
    toFaDigits: toFaDigits,
    escHtml: escHtml,
    fmtBytes: fmtBytes,
    showToast: showToast,
    loadPdfLib: loadPdfLib,
    loadPdfJs: loadPdfJs,
    openPdfJsDoc: openPdfJsDoc,
    classifyPdfError: classifyPdfError,
    handoffSave: handoffSave,
    handoffPop: handoffPop,
    sendBlobToTool: sendBlobToTool,
    queueThumbRender: queueThumbRender,
    parsePageRange: parsePageRange,
    dataUrlToUint8: dataUrlToUint8,
    buildPdfFromJpegs: buildPdfFromJpegs,
    downloadBlob: downloadBlob,
    renderGoldenResult: renderGoldenResult,
    sanitizeFilename: sanitizeFilename,
    getVisualPageBox: getVisualPageBox,
    drawImageVisual: drawImageVisual
  };
})(window);
