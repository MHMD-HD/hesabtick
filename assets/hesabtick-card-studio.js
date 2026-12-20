/*! HesabTick Card Studio v1.0 — zero-dependency HTML5 Canvas share cards (RTL-safe)
 *  Usage:  HTCard.export(spec, { theme:'auto'|'dark'|'light', format:'post'|'story', scale:1|2, filename })
 *  All text is drawn as single-direction "runs" (Persian run = rtl, number/URL run = ltr) that are
 *  positioned manually. The browser's BiDi algorithm never sees mixed text, so Android Chrome,
 *  iOS Safari and desktop browsers render the card identically.
 */
(function (root) {
  'use strict';

  var W = 1080, PAD = 64, INNER = W - PAD * 2;
  var FAMILY = "Vazirmatn, Tahoma, 'Segoe UI', sans-serif";
  var MAX_PIXELS = 16000000; // iOS Safari canvas limit is about 16.7M px

  // ------------------------------------------------------------------ palettes
  var TOOLS = {
    gold:    { name: 'طلا و سکه',      path: 'gold',       a: '#F5B83D', b: '#FDE68A', c: '#FB923C', la: '#B45309', lb: '#A16207' },
    maliat:  { name: 'مالیات حقوق',    path: 'kar/maliat', a: '#38BDF8', b: '#818CF8', c: '#22D3EE', la: '#0369A1', lb: '#4338CA' },
    eydi:    { name: 'عیدی و سنوات',   path: 'kar/eydi',   a: '#34D399', b: '#FBBF24', c: '#F472B6', la: '#047857', lb: '#B45309' },
    payslip: { name: 'فیش حقوقی',      path: 'kar',        a: '#818CF8', b: '#34D399', c: '#38BDF8', la: '#4338CA', lb: '#047857' },
    rahn:    { name: 'رهن و اجاره',    path: 'rahn',       a: '#2DD4BF', b: '#FBBF24', c: '#38BDF8', la: '#0F766E', lb: '#B45309' },
    ghesti:  { name: 'وام و اقساط',    path: 'ghesti',     a: '#FB7185', b: '#2DD4BF', c: '#FBBF24', la: '#BE123C', lb: '#0F766E' }
  };
  var THEMES = {
    dark:  { mode: 'dark',  bg0: '#050913', bg1: '#0A1222', panel: 'rgba(255,255,255,0.045)', panel2: 'rgba(255,255,255,0.028)',
             line: 'rgba(255,255,255,0.10)', fg: '#F8FAFC', fg2: '#CBD5E1', fg3: '#94A3B8', fg4: '#64748B',
             track: 'rgba(255,255,255,0.07)', pos: '#34D399', neg: '#FB7185', warn: '#FBBF24', glow: 0.22, ink: 0.075, shadow: 'rgba(0,0,0,0.45)' },
    light: { mode: 'light', bg0: '#F8FAFD', bg1: '#EDF2FA', panel: 'rgba(255,255,255,0.92)', panel2: 'rgba(255,255,255,0.7)',
             line: 'rgba(15,23,42,0.10)', fg: '#0F172A', fg2: '#334155', fg3: '#475569', fg4: '#64748B',
             track: 'rgba(15,23,42,0.07)', pos: '#047857', neg: '#BE123C', warn: '#B45309', glow: 0.16, ink: 0.07, shadow: 'rgba(15,23,42,0.12)' }
  };

  // ------------------------------------------------------------------ number formatting (Persian)
  var FA = '۰۱۲۳۴۵۶۷۸۹';
  function fa(s) { return String(s).replace(/[0-9]/g, function (d) { return FA[d]; }); }
  function num(n, dec) {
    n = Number(n);
    if (!isFinite(n)) return '—';
    var neg = n < 0; n = Math.abs(n);
    var s = dec ? n.toFixed(dec).replace(/\.?0+$/, '') : String(Math.round(n));
    var p = s.split('.');
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '\u2212' : '') + fa(p[0].replace(/,/g, '٬') + (p[1] ? '٫' + p[1] : ''));
  }
  function pct(n, dec) { return num(n, dec == null ? 1 : dec) + '٪'; }
  function million(n, dec) { return num(n / 1e6, dec == null ? 1 : dec); }
  function jalaliStamp(d) {
    d = d || new Date();
    try {
      var date = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-arabext', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Tehran' }).format(d);
      var time = new Intl.DateTimeFormat('fa-IR-u-nu-arabext', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Tehran' }).format(d);
      return { date: date.replace(/\u200f/g, ''), time: time.replace(/[\u200e\u200f]/g, '') };
    } catch (e) { return { date: '', time: '' }; }
  }

  // ------------------------------------------------------------------ color + geometry helpers
  function rgba(hex, a) {
    var h = hex.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&');
    var n = parseInt(h, 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function rr(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function font(weight, size) { return weight + ' ' + size + 'px ' + FAMILY; }

  // ------------------------------------------------------------------ RTL-safe text engine
  var CUR = { T: null, P: null }; // active theme/palette while rendering (lets parts use tone keys)
  var seg = (typeof Intl !== 'undefined' && Intl.Segmenter) ? new Intl.Segmenter('fa', { granularity: 'grapheme' }) : null;
  function graphemes(s) { return seg ? Array.from(seg.segment(s), function (x) { return x.segment; }) : Array.from(s); }
  function isLtrRun(s) { return !/[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(s.replace(/[۰-۹٬٫٪\u2212]/g, '')); }

  // One run = one fillText call, one direction. Never mix scripts inside a run.
  function run(ctx, t, x, y, o) {
    ctx.save();
    ctx.font = font(o.w || 700, o.s || 22);
    ctx.fillStyle = (o.c && CUR.T && !/^(#|rgb)/.test(o.c)) ? toneColor(CUR.T, CUR.P, o.c) : (o.c || '#fff');
    ctx.direction = o.d || (isLtrRun(t) ? 'ltr' : 'rtl');
    ctx.textAlign = o.a || 'right';      // only absolute 'left' | 'right' | 'center'
    ctx.textBaseline = 'alphabetic';
    if (o.alpha != null) ctx.globalAlpha = o.alpha;
    ctx.fillText(t, x, y);
    ctx.restore();
  }
  function measure(ctx, t, w, s) { ctx.save(); ctx.font = font(w, s); var m = ctx.measureText(t).width; ctx.restore(); return m; }

  // Inline composer: parts are listed in Persian reading order (first = rightmost).
  // part = { t, w, s, c, d?, gap? }
  function inline(ctx, parts, x, y, align) {
    var widths = parts.map(function (p) { return measure(ctx, p.t, p.w || 700, p.s || 22); });
    var total = widths.reduce(function (a, b, i) { return a + b + (i ? (parts[i].gap == null ? 8 : parts[i].gap) : 0); }, 0);
    var cur = align === 'left' ? x + total : align === 'center' ? x + total / 2 : x;
    parts.forEach(function (p, i) {
      if (i) cur -= (p.gap == null ? 8 : p.gap);
      run(ctx, p.t, cur, y, { w: p.w, s: p.s, c: p.c, d: p.d, a: 'right' });
      cur -= widths[i];
    });
    return total;
  }
  function inlineWidth(ctx, parts) {
    return parts.reduce(function (a, p, i) { return a + measure(ctx, p.t, p.w || 700, p.s || 22) + (i ? (p.gap == null ? 8 : p.gap) : 0); }, 0);
  }
  // Shrink font size until the text fits, then ellipsize by grapheme (never splits a ZWNJ word or a combining mark).
  function fit(ctx, t, w, s, min, maxW) {
    var size = s;
    while (size > min && measure(ctx, t, w, size) > maxW) size -= 1;
    if (measure(ctx, t, w, size) <= maxW) return { t: t, s: size };
    var g = graphemes(t);
    while (g.length > 1 && measure(ctx, g.join('') + '…', w, size) > maxW) g.pop();
    return { t: g.join('').replace(/[\s\u200c]+$/, '') + '…', s: size };
  }
  function wrap(ctx, t, w, s, maxW, maxLines) {
    var words = String(t).split(/\s+/), lines = [], line = '';
    words.forEach(function (wd) {
      var test = line ? line + ' ' + wd : wd;
      if (measure(ctx, test, w, s) <= maxW || !line) line = test; else { lines.push(line); line = wd; }
    });
    if (line) lines.push(line);
    if (lines.length > maxLines) {
      var rest = lines.slice(maxLines - 1).join(' ');
      lines = lines.slice(0, maxLines - 1).concat([fit(ctx, rest, w, s, s, maxW).t]);
    }
    return lines;
  }
  // value object → parts. v: number | string, u: unit (Persian), tone color
  function valueParts(v, u, size, color, unitColor, weight) {
    var p = [{ t: typeof v === 'number' ? num(v) : String(v), w: weight || 900, s: size, c: color, d: 'ltr' }];
    if (u) p.push({ t: u, w: 700, s: Math.round(size * 0.58), c: unitColor || color, d: 'rtl', gap: Math.round(size * 0.22) });
    return p;
  }
  // Shrink a value+unit pair until it fits
  function fitValue(ctx, v, u, size, min, maxW, color, unitColor) {
    var s = size, parts;
    do { parts = valueParts(v, u, s, color, unitColor); s -= 2; } while (s >= min && inlineWidth(ctx, parts) > maxW);
    return parts;
  }

  // ------------------------------------------------------------------ primitives
  function glassPanel(ctx, x, y, w, h, r, T, P, strong) {
    ctx.save();
    ctx.shadowColor = T.shadow; ctx.shadowBlur = strong ? 46 : 24; ctx.shadowOffsetY = strong ? 18 : 8;
    rr(ctx, x, y, w, h, r); ctx.fillStyle = T.mode === 'dark' ? '#0B1324' : '#FFFFFF'; ctx.fill();
    ctx.restore();
    ctx.save();
    rr(ctx, x, y, w, h, r);
    var g = ctx.createLinearGradient(x, y, x + w, y + h);
    if (T.mode === 'dark') { g.addColorStop(0, rgba(P.a, strong ? 0.11 : 0.05)); g.addColorStop(0.55, 'rgba(255,255,255,0.025)'); g.addColorStop(1, rgba(P.b, strong ? 0.07 : 0.03)); }
    else { g.addColorStop(0, rgba(P.a, strong ? 0.10 : 0.04)); g.addColorStop(1, 'rgba(255,255,255,0.0)'); }
    ctx.fillStyle = g; ctx.fill();
    var sg = ctx.createLinearGradient(x + w, y, x, y + h);
    sg.addColorStop(0, rgba(P.a, strong ? 0.75 : 0.35)); sg.addColorStop(0.5, T.line); sg.addColorStop(1, rgba(P.b, strong ? 0.45 : 0.2));
    ctx.strokeStyle = sg; ctx.lineWidth = strong ? 2 : 1.4; ctx.stroke();
    // inner top highlight (glass edge)
    ctx.beginPath(); ctx.moveTo(x + r, y + 1.5); ctx.lineTo(x + w - r, y + 1.5);
    ctx.strokeStyle = T.mode === 'dark' ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
  }
  function pill(ctx, x, y, w, h, fill, stroke) {
    rr(ctx, x, y, w, h, h / 2); ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.4; ctx.stroke(); }
  }
  function ring(ctx, cx, cy, r, th, frac, color, color2, track) {
    ctx.save(); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.strokeStyle = track; ctx.lineWidth = th; ctx.stroke();
    frac = Math.max(0, Math.min(1, frac));
    if (frac > 0.001) {
      var g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r); g.addColorStop(0, color); g.addColorStop(1, color2 || color);
      ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2); ctx.strokeStyle = g; ctx.lineWidth = th; ctx.stroke();
    }
    ctx.restore();
  }
  function icon(ctx, kind, cx, cy, s, color) {
    ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = Math.max(2, s / 7); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    if (kind === 'check') { ctx.moveTo(cx - s * 0.32, cy + 0.02 * s); ctx.lineTo(cx - s * 0.08, cy + s * 0.26); ctx.lineTo(cx + s * 0.34, cy - s * 0.24); ctx.stroke(); }
    else if (kind === 'alert') { ctx.moveTo(cx, cy - s * 0.3); ctx.lineTo(cx, cy + s * 0.06); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy + s * 0.27, s * 0.06, 0, 7); ctx.fill(); }
    else if (kind === 'x') { ctx.moveTo(cx - s * 0.25, cy - s * 0.25); ctx.lineTo(cx + s * 0.25, cy + s * 0.25); ctx.moveTo(cx + s * 0.25, cy - s * 0.25); ctx.lineTo(cx - s * 0.25, cy + s * 0.25); ctx.stroke(); }
    else if (kind === 'down') { ctx.moveTo(cx, cy - s * 0.3); ctx.lineTo(cx, cy + s * 0.28); ctx.moveTo(cx - s * 0.24, cy + s * 0.05); ctx.lineTo(cx, cy + s * 0.3); ctx.lineTo(cx + s * 0.24, cy + s * 0.05); ctx.stroke(); }
    else if (kind === 'up') { ctx.moveTo(cx, cy + s * 0.3); ctx.lineTo(cx, cy - s * 0.28); ctx.moveTo(cx - s * 0.24, cy - s * 0.05); ctx.lineTo(cx, cy - s * 0.3); ctx.lineTo(cx + s * 0.24, cy - s * 0.05); ctx.stroke(); }
    else if (kind === 'arrow') { ctx.moveTo(cx + s * 0.3, cy); ctx.lineTo(cx - s * 0.3, cy); ctx.moveTo(cx - s * 0.06, cy - s * 0.24); ctx.lineTo(cx - s * 0.3, cy); ctx.lineTo(cx - s * 0.06, cy + s * 0.24); ctx.stroke(); }
    else if (kind === 'cal') { rr(ctx, cx - s * 0.36, cy - s * 0.3, s * 0.72, s * 0.64, s * 0.12); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx - s * 0.36, cy - s * 0.08); ctx.lineTo(cx + s * 0.36, cy - s * 0.08); ctx.moveTo(cx - s * 0.16, cy - s * 0.42); ctx.lineTo(cx - s * 0.16, cy - s * 0.22); ctx.moveTo(cx + s * 0.16, cy - s * 0.42); ctx.lineTo(cx + s * 0.16, cy - s * 0.22); ctx.stroke(); }
    else if (kind === 'building') { ctx.strokeRect(cx - s * 0.3, cy - s * 0.34, s * 0.6, s * 0.7); ctx.beginPath(); for (var i = 0; i < 3; i++) { ctx.moveTo(cx - s * 0.14, cy - s * 0.18 + i * s * 0.18); ctx.lineTo(cx - s * 0.04, cy - s * 0.18 + i * s * 0.18); ctx.moveTo(cx + s * 0.04, cy - s * 0.18 + i * s * 0.18); ctx.lineTo(cx + s * 0.14, cy - s * 0.18 + i * s * 0.18); } ctx.stroke(); }
    ctx.restore();
  }
  function onFill(T) { return T.mode === 'dark' ? '#0B1324' : '#FFFFFF'; } // text on a saturated accent fill
  function toneColor(T, P, tone) {
    var acc = T.mode === 'dark' ? P.a : P.la;
    if (tone === 'fg2') return T.fg2; if (tone === 'fg3') return T.fg3; if (tone === 'fg4') return T.fg4;
    return tone === 'pos' ? T.pos : tone === 'neg' ? T.neg : tone === 'warn' ? T.warn : tone === 'muted' ? T.fg3 : tone === 'accent' ? acc : tone === 'accent2' ? (T.mode === 'dark' ? P.b : P.lb) : (tone || T.fg);
  }

  // ------------------------------------------------------------------ background (midnight + aurora + banknote guilloche)
  function drawBackground(ctx, H, T, P) {
    var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, T.bg0); g.addColorStop(1, T.bg1);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    [[W * 0.9, 90, 640, P.a, T.glow], [W * 0.05, Math.min(H * 0.55, 900), 600, P.b, T.glow * 0.65], [W * 0.55, H + 120, 560, P.c, T.glow * 0.45]].forEach(function (b) {
      var rg = ctx.createRadialGradient(b[0], b[1], 10, b[0], b[1], b[2]);
      rg.addColorStop(0, rgba(b[3], b[4])); rg.addColorStop(1, rgba(b[3], 0));
      ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    });
    // Guilloche: interlaced sine bands (banknote security-print motif), top-left so it never sits under the hero number
    ctx.save(); ctx.globalAlpha = T.ink; ctx.lineWidth = 1;
    for (var k = 0; k < 16; k++) {
      ctx.beginPath();
      for (var x = -10; x <= W * 0.62; x += 6) {
        var y = 54 + k * 7 + Math.sin(x / 58 + k * 0.42) * 22 + Math.sin(x / 23 - k) * 4;
        if (x === -10) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = k % 2 ? P.a : P.b; ctx.stroke();
    }
    ctx.restore();
    // micro dot grid
    ctx.save(); ctx.fillStyle = T.mode === 'dark' ? 'rgba(255,255,255,0.028)' : 'rgba(15,23,42,0.035)';
    for (var gy = 24; gy < H; gy += 28) for (var gx = 24; gx < W; gx += 28) ctx.fillRect(gx, gy, 1.6, 1.6);
    ctx.restore();
    // card frame
    ctx.save(); rr(ctx, 16, 16, W - 32, H - 32, 44); ctx.strokeStyle = T.mode === 'dark' ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.08)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
  }

  // ------------------------------------------------------------------ blocks (each: { h, draw(ctx, y) })
  function blockHeader(ctx, spec, T, P) {
    return { h: 92, draw: function (y) {
      // brand lockup (right)
      var lx = W - PAD - 62;
      ctx.save(); rr(ctx, lx, y, 62, 62, 18);
      var lg = ctx.createLinearGradient(lx, y, lx + 62, y + 62); lg.addColorStop(0, '#34D399'); lg.addColorStop(1, '#38BDF8'); ctx.fillStyle = lg; ctx.fill();
      rr(ctx, lx + 3, y + 3, 56, 56, 15.5); ctx.fillStyle = T.mode === 'dark' ? '#050913' : '#FFFFFF'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(lx + 17, y + 33); ctx.lineTo(lx + 27, y + 43); ctx.lineTo(lx + 46, y + 21);
      ctx.strokeStyle = lg; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore();
      run(ctx, 'حساب‌تیک', lx - 16, y + 30, { w: 900, s: 30, c: T.fg });
      run(ctx, 'hesabtick.ir', lx - 16, y + 58, { w: 700, s: 18, c: T.mode === 'dark' ? '#34D399' : '#047857', d: 'ltr' });
      // Jalali stamp chip (left)
      var st = spec.stamp || jalaliStamp(spec.date);
      var parts = [{ t: st.date, w: 700, s: 19, c: T.fg2, d: 'rtl' }, { t: '•', w: 700, s: 19, c: T.fg4, d: 'ltr', gap: 10 }, { t: st.time, w: 800, s: 19, c: T.fg2, d: 'ltr', gap: 10 }];
      var cw = inlineWidth(ctx, parts) + 76;
      pill(ctx, PAD, y + 8, cw, 48, T.panel, T.line);
      icon(ctx, 'cal', PAD + 28, y + 33, 22, T.fg3);
      inline(ctx, parts, PAD + cw - 22, y + 39, 'right');
    } };
  }
  function blockTitle(ctx, spec, T, P) {
    var lines = wrap(ctx, spec.title || '', 900, 46, INNER, 2);
    var h = 50 + 48 + (lines.length - 1) * 62 + (spec.subtitle ? 44 : 0) + 34;
    return { h: h, draw: function (y) {
      var acc = toneColor(T, P, 'accent');
      var eyebrow = [{ t: P.name, w: 800, s: 19, c: acc, d: 'rtl' }];
      if (spec.eyebrow) eyebrow.push({ t: '•', w: 700, s: 19, c: T.fg4, d: 'ltr', gap: 10 }, { t: spec.eyebrow, w: 700, s: 19, c: T.fg2, d: 'rtl', gap: 10 });
      var ew = inlineWidth(ctx, eyebrow) + 58;
      pill(ctx, W - PAD - ew, y, ew, 40, rgba(P.a, T.mode === 'dark' ? 0.12 : 0.10), rgba(P.a, 0.35));
      ctx.beginPath(); ctx.arc(W - PAD - 22, y + 20, 6, 0, 7); ctx.fillStyle = acc; ctx.fill();
      inline(ctx, eyebrow, W - PAD - 38, y + 27, 'right');
      if (spec.watermark) {
        var ww = measure(ctx, spec.watermark, 800, 17) + 32;
        pill(ctx, PAD, y + 4, ww, 34, rgba('#FBBF24', 0.14), rgba('#FBBF24', 0.5));
        run(ctx, spec.watermark, PAD + ww / 2, y + 27, { w: 800, s: 17, c: T.warn, a: 'center', d: 'rtl' });
      }
      var ty = y + 50 + 48;
      lines.forEach(function (ln, i) { run(ctx, ln, W - PAD, ty, { w: 900, s: 46, c: T.fg, d: 'rtl' }); if (i < lines.length - 1) ty += 62; });
      if (spec.subtitle) { var st = fit(ctx, spec.subtitle, 600, 22, 17, INNER); run(ctx, st.t, W - PAD, ty + 44, { w: 600, s: st.s, c: T.fg3, d: 'rtl' }); }
    } };
  }
  // hero: { label, value, unit, sub, subParts?, ring:{ frac, text, label } , chips:[{t,tone}] }
  function blockHero(ctx, spec, T, P) {
    var hero = spec.hero; if (!hero) return null;
    var chipRows = [];
    if (hero.chips && hero.chips.length) {
      var curRow = [], curW = 0, maxRowW = INNER - 80;
      hero.chips.forEach(function (c) {
        var col = toneColor(T, P, c.tone);
        var parts = c.parts || [{ t: c.t, w: 700, s: 18, c: col }];
        var cw = inlineWidth(ctx, parts) + 36;
        if (curRow.length && curW + 12 + cw > maxRowW) { chipRows.push(curRow); curRow = []; curW = 0; }
        curRow.push({ c: c, col: col, parts: parts, cw: cw });
        curW += (curRow.length > 1 ? 12 : 0) + cw;
      });
      if (curRow.length) chipRows.push(curRow);
    }
    var h = 250 + (chipRows.length ? chipRows.length * 56 + 6 : 0);
    return { h: h + 28, draw: function (y) {
      glassPanel(ctx, PAD, y, INNER, h, 34, T, P, true);
      var hasRing = !!hero.ring, ringD = 178, textR = W - PAD - 40, textW = INNER - 80 - (hasRing ? ringD + 40 : 0);
      run(ctx, hero.label, textR, y + 58, { w: 700, s: 24, c: T.fg2, d: 'rtl' });
      var vp = fitValue(ctx, hero.value, hero.unit, 88, 44, textW, T.mode === 'dark' ? '#FFFFFF' : T.fg, T.fg3);
      // accent underline glow behind the number
      var vw = inlineWidth(ctx, vp);
      var ug = ctx.createLinearGradient(textR - vw, 0, textR, 0); ug.addColorStop(0, rgba(P.b, 0)); ug.addColorStop(0.3, rgba(P.a, 0.5)); ug.addColorStop(1, rgba(P.a, 0.9));
      ctx.fillStyle = ug; rr(ctx, textR - vw, y + 160, vw, 6, 3); ctx.fill();
      inline(ctx, vp, textR, y + 148, 'right');
      if (hero.subParts) inline(ctx, hero.subParts, textR, y + 205, 'right');
      else if (hero.sub) { var sb = fit(ctx, hero.sub, 600, 21, 16, textW); run(ctx, sb.t, textR, y + 205, { w: 600, s: sb.s, c: T.fg3 }); }
      if (hasRing) {
        var cx = PAD + 40 + ringD / 2, cy = y + 125;
        ring(ctx, cx, cy, ringD / 2 - 12, 18, hero.ring.frac, toneColor(T, P, 'accent'), toneColor(T, P, 'accent2'), T.track);
        var rt = fit(ctx, hero.ring.text, 900, 38, 22, ringD - 60);
        run(ctx, rt.t, cx, cy + 10, { w: 900, s: rt.s, c: T.fg, a: 'center', d: 'ltr' });
        run(ctx, hero.ring.label, cx, cy + 40, { w: 700, s: 17, c: T.fg3, a: 'center', d: 'rtl' });
      }
      if (chipRows.length) {
        var startCy = y + 242;
        chipRows.forEach(function (row, ri) {
          var cxr = W - PAD - 40, cyy = startCy + ri * 56;
          row.forEach(function (item) {
            pill(ctx, cxr - item.cw, cyy, item.cw, 44, rgba(item.col.indexOf('#') === 0 ? item.col : '#94A3B8', 0.12), rgba(item.col.indexOf('#') === 0 ? item.col : '#94A3B8', 0.4));
            inline(ctx, item.parts, cxr - 18, cyy + 29, 'right');
            cxr -= item.cw + 12;
          });
        });
      }
    } };
  }
  // kpis: [{ label, value, unit, tone, hint }]
  function blockKpis(ctx, spec, T, P) {
    var k = spec.kpis; if (!k || !k.length) return null;
    var n = k.length, gap = 16, cw = (INNER - gap * (n - 1)) / n, h = 124;
    return { h: h + 24, draw: function (y) {
      k.forEach(function (it, i) {
        var x = W - PAD - (i + 1) * cw - i * gap;
        glassPanel(ctx, x, y, cw, h, 24, T, P, false);
        var col = toneColor(T, P, it.tone);
        ctx.beginPath(); ctx.arc(x + cw - 24, y + 35, 6, 0, 7); ctx.fillStyle = col; ctx.fill();
        var lb = fit(ctx, it.label, 700, 18, 14, cw - 54); run(ctx, lb.t, x + cw - 40, y + 41, { w: 700, s: lb.s, c: T.fg3, d: 'rtl' });
        var vp = fitValue(ctx, it.value, it.unit, 34, 18, cw - 40, col, T.fg3);
        inline(ctx, vp, x + cw - 22, y + 90, 'right');
        if (it.hint) { var hn = fit(ctx, it.hint, 600, 15, 12, cw - 40); run(ctx, hn.t, x + cw - 22, y + 114, { w: 600, s: hn.s, c: T.fg4, d: 'rtl' }); }
      });
    } };
  }
  function vizFrame(ctx, y, h, title, T, P, legendRight) {
    glassPanel(ctx, PAD, y, INNER, h, 30, T, P, false);
    run(ctx, title, W - PAD - 32, y + 46, { w: 800, s: 22, c: T.fg, d: 'rtl' });
    if (legendRight) legendRight();
  }

  // ---------- VIZ 1: gold stacked breakdown bar
  function vizStack(ctx, v, T, P) {
    var segs = v.segments, total = segs.reduce(function (a, s) { return a + s.value; }, 0) || 1;
    var legendRows = Math.ceil(segs.length / 2), h = 96 + 62 + legendRows * 70 + (v.resale ? 92 : 0) + 18;
    return { h: h + 24, draw: function (y) {
      vizFrame(ctx, y, h, v.title || 'سهم هر جزء از مبلغ فاکتور', T, P);
      var bx = PAD + 32, bw = INNER - 64, by = y + 80, bh = 54, cur = bx + bw;
      var minW = 14, widths = segs.map(function (s) { return Math.max(minW, s.value / total * bw); });
      var scale = bw / widths.reduce(function (a, b) { return a + b; }, 0);
      ctx.save(); rr(ctx, bx, by, bw, bh, bh / 2); ctx.clip();
      segs.forEach(function (s, i) {
        var w = widths[i] * scale, x = cur - w, col = s.color || [P.a, P.b, '#38BDF8', T.neg][i % 4];
        var g = ctx.createLinearGradient(0, by, 0, by + bh); g.addColorStop(0, col); g.addColorStop(1, rgba(col, 0.72));
        ctx.fillStyle = g; ctx.fillRect(x, by, w, bh);
        if (i) { ctx.fillStyle = T.mode === 'dark' ? '#0B1324' : '#FFFFFF'; ctx.fillRect(cur - 1.5, by, 3, bh); }
        var p = s.value / total * 100;
        if (w > 92) run(ctx, pct(p, p < 10 ? 1 : 0), x + w / 2, by + 36, { w: 900, s: 21, c: '#0B1324', a: 'center', d: 'ltr' });
        cur = x;
      });
      ctx.restore();
      // legend 2 columns
      var ly = by + bh + 34, colW = (INNER - 64 - 24) / 2;
      segs.forEach(function (s, i) {
        var col = s.color || [P.a, P.b, '#38BDF8', T.neg][i % 4], c = i % 2, r = Math.floor(i / 2);
        var xr = W - PAD - 32 - c * (colW + 24), yy = ly + r * 70;
        rr(ctx, xr - colW, yy, colW, 58, 16); ctx.fillStyle = T.panel2; ctx.fill(); ctx.strokeStyle = T.line; ctx.lineWidth = 1; ctx.stroke();
        rr(ctx, xr - 26, yy + 19, 12, 20, 4); ctx.fillStyle = col; ctx.fill();
        var lb = fit(ctx, s.label, 700, 19, 15, colW * 0.5); run(ctx, lb.t, xr - 38, yy + 36, { w: 700, s: lb.s, c: T.fg2, d: 'rtl' });
        inline(ctx, [{ t: num(s.value), w: 800, s: 19, c: T.fg, d: 'ltr' }, { t: '(' + pct(s.value / total * 100, 1) + ')', w: 600, s: 16, c: T.fg3, d: 'ltr', gap: 8 }], xr - colW + 16, yy + 36, 'left');
      });
      if (v.resale) {
        var ry = ly + legendRows * 70 + 14, rs = v.resale, col = toneColor(T, P, rs.tone || 'neg');
        rr(ctx, PAD + 32, ry, INNER - 64, 72, 36); ctx.fillStyle = rgba(col.indexOf('#') === 0 ? col : '#FB7185', 0.10); ctx.fill(); ctx.strokeStyle = rgba(col.indexOf('#') === 0 ? col : '#FB7185', 0.4); ctx.lineWidth = 1.4; ctx.stroke();
        ctx.beginPath(); ctx.arc(W - PAD - 70, ry + 36, 22, 0, 7); ctx.fillStyle = rgba(col.indexOf('#') === 0 ? col : '#FB7185', 0.18); ctx.fill();
        icon(ctx, rs.delta < 0 ? 'down' : 'up', W - PAD - 70, ry + 36, 24, col);
        var rsL = fit(ctx, rs.label, 800, 21, 14, INNER - 480); run(ctx, rsL.t, W - PAD - 106, ry + 44, { w: 800, s: rsL.s, c: T.fg, d: 'rtl' });
        inline(ctx, [{ t: num(rs.value), w: 900, s: 24, c: T.fg, d: 'ltr' }, { t: 'تومان', w: 700, s: 16, c: T.fg3, d: 'rtl', gap: 6 },
          { t: (rs.delta < 0 ? '' : '+') + pct(rs.delta, 1), w: 900, s: 20, c: col, d: 'ltr', gap: 14 }], PAD + 56, ry + 45, 'left');
      }
    } };
  }

  // ---------- VIZ 2: maliat bracket ladder
  function vizLadder(ctx, v, T, P) {
    var B = v.brackets, rowH = 66, h = 92 + B.length * rowH + 16;
    var maxW = 0; B.forEach(function (b) { if (isFinite(b.to)) maxW = Math.max(maxW, b.to - b.from); });
    return { h: h + 24, draw: function (y) {
      vizFrame(ctx, y, h, v.title || 'نردبان پله‌های مالیاتی', T, P, function () {
        run(ctx, v.unitNote || 'ارقام به تومان', PAD + 32, y + 46, { w: 600, s: 17, c: T.fg4, a: 'left', d: 'rtl' });
      });
      var topIdx = -1; B.forEach(function (b, i) { if (b.inB > 0) topIdx = i; });
      B.forEach(function (b, i) {
        var yy = y + 78 + i * rowH, active = b.inB > 0, isTop = i === topIdx;
        var rate = Math.round(b.rate * 100), heat = b.rate / 0.30;
        var chipCol = rate === 0 ? T.pos : (heat > 0.66 ? T.neg : heat > 0.4 ? T.warn : toneColor(T, P, 'accent'));
        ctx.save(); ctx.globalAlpha = active ? 1 : 0.38;
        // rate chip (right)
        var chipX = W - PAD - 32 - 92;
        pill(ctx, chipX, yy + 10, 92, 44, rgba(chipCol, 0.14), rgba(chipCol, 0.55));
        run(ctx, fa(rate) + '٪', chipX + 46, yy + 40, { w: 900, s: 22, c: chipCol, a: 'center', d: 'ltr' });
        // ladder track: each step indents 22px → staircase silhouette
        var step = i * 22, trackR = chipX - 18 - step, trackL = PAD + 32 + 250, tw = trackR - trackL;
        rr(ctx, trackL, yy + 18, tw, 28, 14); ctx.fillStyle = T.track; ctx.fill();
        var width = isFinite(b.to) ? (b.to - b.from) : maxW, frac = Math.min(1, b.inB / width);
        if (frac > 0) {
          var fw = Math.max(28, tw * frac), g = ctx.createLinearGradient(trackR - fw, 0, trackR, 0);
          g.addColorStop(0, rgba(chipCol, 0.55)); g.addColorStop(1, chipCol);
          rr(ctx, trackR - fw, yy + 18, fw, 28, 14); ctx.fillStyle = g; ctx.fill();
        }
        var rangeTxt = isFinite(b.to) ? (million(b.from, 0) + ' تا ' + million(b.to, 0) + ' میلیون') : ('بیش از ' + million(b.from, 0) + ' میلیون');
        run(ctx, rangeTxt, trackL + 14, yy + 38, { w: 700, s: 15, c: frac > 0.55 ? onFill(T) : T.fg3, a: 'left', d: 'rtl' });
        // amounts (left column)
        inline(ctx, [{ t: num(b.inB), w: 800, s: 19, c: T.fg, d: 'ltr' }], PAD + 32, yy + 30, 'left');
        if (rate > 0) inline(ctx, [{ t: 'مالیات', w: 600, s: 14, c: T.fg4, d: 'rtl' }, { t: num(b.tax), w: 800, s: 15, c: b.tax > 0 ? T.neg : T.fg4, d: 'ltr', gap: 6 }], PAD + 32, yy + 54, 'left');
        else run(ctx, 'معاف', PAD + 32, yy + 54, { w: 700, s: 14, c: T.pos, a: 'left', d: 'rtl' });
        ctx.restore();
        if (isTop) {
          var tg = 'پله شما', tw2 = measure(ctx, tg, 800, 14) + 22;
          pill(ctx, trackR - tw2 - 6, yy - 6, tw2, 26, chipCol, null);
          run(ctx, tg, trackR - 6 - tw2 / 2, yy + 13, { w: 800, s: 14, c: onFill(T), a: 'center', d: 'rtl' });
        }
      });
    } };
  }

  // ---------- VIZ 3: eydi 60-day formula vs 90-day cap gauge
  // v: { formula (full-year 60-day value), cap (90-day legal cap), floor (60-day min-wage floor), payable (prorated), days, yearDays }
  function vizGauge(ctx, v, T, P) {
    var h = 400;
    return { h: h + 24, draw: function (y) {
      vizFrame(ctx, y, h, v.title || 'فرمول ۶۰ روزه در برابر سقف قانونی ۹۰ روزه', T, P);
      var cx = PAD + 32 + 205, cy = y + 282, R = 168, th = 28;
      var full = Math.min(v.formula, v.cap), maxV = Math.max(v.cap, v.formula) * 1.1;
      var A = function (val) { return Math.PI + Math.min(val, maxV) / maxV * Math.PI; };
      var arc = function (from, to, col, w, r, cap) {
        ctx.save(); ctx.lineCap = cap || 'butt'; ctx.beginPath(); ctx.arc(cx, cy, r || R, A(from), A(to)); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); ctx.restore();
      };
      arc(0, maxV, T.track, th);
      arc(0, v.floor, rgba(T.pos, 0.22), th);
      arc(v.floor, v.cap, rgba(toneColor(T, P, 'accent'), 0.18), th);
      if (v.formula > v.cap) { ctx.save(); ctx.setLineDash([5, 6]); arc(v.cap, v.formula, T.neg, th * 0.5); ctx.restore(); }
      var g = ctx.createLinearGradient(cx - R, 0, cx + R, 0); g.addColorStop(0, toneColor(T, P, 'accent')); g.addColorStop(1, toneColor(T, P, 'accent2'));
      arc(0, full, g, th * 0.62, R, 'round');                                   // full-year entitlement (after cap)
      if (v.payable < full - 1) arc(0, v.payable, toneColor(T, P, 'accent2'), 10, R - th - 8, 'round'); // prorated payable (inner)
      var angGap = Math.abs(A(v.cap) - A(v.floor));
      (angGap < 0.34 ? [[v.cap, 'سقف ۹۰ روز']] : [[v.floor, 'کف ۶۰ روز'], [v.cap, 'سقف ۹۰ روز']]).forEach(function (m) {
        var a = A(m[0]), c = Math.cos(a), s2 = Math.sin(a);
        ctx.save(); ctx.beginPath(); ctx.moveTo(cx + c * (R - th / 2 - 2), cy + s2 * (R - th / 2 - 2)); ctx.lineTo(cx + c * (R + th / 2 + 8), cy + s2 * (R + th / 2 + 8));
        ctx.strokeStyle = T.fg2; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
        run(ctx, m[1], cx + c * (R + th / 2 + 22), cy + s2 * (R + th / 2 + 22), { w: 700, s: 15, c: T.fg3, a: c < -0.2 ? 'right' : c > 0.2 ? 'left' : 'center', d: 'rtl' });
      });
      run(ctx, million(v.payable, 1), cx, cy - 34, { w: 900, s: 46, c: T.fg, a: 'center', d: 'ltr' });
      var sub = v.days && v.days < (v.yearDays || 365) ? ('میلیون تومان برای ' + fa(v.days) + ' روز') : 'میلیون تومان عیدی';
      run(ctx, sub, cx, cy + 2, { w: 700, s: 17, c: T.fg3, a: 'center', d: 'rtl' });
      var lx0 = W - PAD - 40, ly0 = y + 112, rows = [
        ['فرمول ۶۰ روز مزد شما (سال کامل)', v.formula, v.formula > v.cap ? T.neg : toneColor(T, P, 'accent2')],
        ['سقف قانونی (۹۰ روز حداقل مزد)', v.cap, toneColor(T, P, 'accent')],
        ['کف قانونی (۶۰ روز حداقل مزد)', v.floor, T.pos],
        ['عیدی متناسب با کارکرد شما', v.payable, T.fg]
      ];
      rows.forEach(function (r, i) {
        var yy = ly0 + i * 54;
        rr(ctx, lx0 - 14, yy - 16, 14, 14, 4); ctx.fillStyle = r[2]; ctx.fill();
        var lb = fit(ctx, r[0], 700, 17, 13, 300); run(ctx, lb.t, lx0 - 26, yy - 3, { w: 700, s: lb.s, c: T.fg3, d: 'rtl' });
        inline(ctx, [{ t: num(r[1]), w: 800, s: 20, c: T.fg, d: 'ltr' }, { t: 'تومان', w: 600, s: 13, c: T.fg4, d: 'rtl', gap: 5 }], lx0 - 26, yy + 23, 'right');
      });
      var capped = v.formula > v.cap, sTxt = capped ? 'فرمول شما از سقف بیشتر است؛ سقف ۹۰ روزه اعمال شد' : 'زیر سقف قانونی؛ فرمول ۶۰ روزه اعمال شد';
      var sCol = capped ? T.warn : T.pos, sw = Math.min(400, measure(ctx, sTxt, 700, 15) + 30);
      pill(ctx, lx0 - sw, y + h - 66, sw, 40, rgba(sCol, 0.12), rgba(sCol, 0.45));
      var sf = fit(ctx, sTxt, 700, 15, 12, sw - 24); run(ctx, sf.t, lx0 - sw / 2, y + h - 40, { w: 700, s: sf.s, c: sCol, a: 'center', d: 'rtl' });
    } };
  }

  // ---------- VIZ 4: payslip earnings vs deductions balance
  function vizBalance(ctx, v, T, P) {
    var bx0 = PAD + 32, bw0 = INNER - 64 - 150, right0 = bx0 + bw0 + 150;
    var allLeg = (v.earnings || []).concat(v.deductions || []);
    var legRows = 1, lx0 = right0;
    allLeg.forEach(function (it) {
      var w0 = measure(ctx, it.label, 700, 15) + 34;
      if (lx0 - w0 < PAD + 32) { lx0 = right0; legRows++; }
      lx0 -= w0 + 10;
    });
    var h = 258 + legRows * 36 + (v.employer ? 116 : 16);
    return { h: h + 24, draw: function (y) {
      vizFrame(ctx, y, h, v.title || 'ترازوی دریافتی‌ها و کسورات', T, P);
      var gross = v.earnings.reduce(function (a, e) { return a + e.value; }, 0) || 1;
      var ded = v.deductions.reduce(function (a, e) { return a + e.value; }, 0);
      var bx = PAD + 32, bw = INNER - 64 - 150, right = bx + bw + 150;
      var drawBar = function (yy, items, palette, label, totalVal, totalCol) {
        run(ctx, label, right, yy + 34, { w: 800, s: 19, c: T.fg2, d: 'rtl' });
        inline(ctx, [{ t: num(totalVal), w: 900, s: 20, c: totalCol, d: 'ltr' }], right, yy + 62, 'right');
        var cur = bx + bw;
        rr(ctx, bx, yy + 14, bw, 44, 14); ctx.fillStyle = T.track; ctx.fill();
        ctx.save(); rr(ctx, bx, yy + 14, bw, 44, 14); ctx.clip();
        items.forEach(function (it, i) {
          var w = it.value / gross * bw, col = palette[i % palette.length];
          ctx.fillStyle = col; ctx.fillRect(cur - w, yy + 14, w, 44);
          if (i) { ctx.fillStyle = T.mode === 'dark' ? '#0B1324' : '#FFFFFF'; ctx.fillRect(cur - 1, yy + 14, 2, 44); }
          cur -= w;
        });
        ctx.restore();
        return cur;
      };
      var ePal = [toneColor(T, P, 'accent'), rgba(P.a, 0.7), P.c, rgba(P.c, 0.6), rgba(P.b, 0.8)];
      var dPal = [T.neg, rgba(T.neg.indexOf('#') === 0 ? T.neg : '#FB7185', 0.65), T.warn];
      drawBar(y + 70, v.earnings, ePal, 'دریافتی‌ها', gross, T.fg);
      var dEnd = drawBar(y + 160, v.deductions, dPal, 'کسورات', ded, T.neg);
      // net remainder outline (dashed) on deductions row — clamped when deductions >= gross!
      var safeDEnd = Math.max(bx, Math.min(bx + bw, dEnd));
      if (safeDEnd - bx > 24) {
        ctx.save(); ctx.setLineDash([7, 6]); rr(ctx, bx + 2, y + 176, safeDEnd - bx - 6, 40, 12); ctx.strokeStyle = T.pos; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
        if (safeDEnd - bx > 200 && gross > ded) inline(ctx, [{ t: 'خالص', w: 800, s: 17, c: T.pos, d: 'rtl' }, { t: num(gross - ded), w: 900, s: 18, c: T.pos, d: 'ltr', gap: 8 }], bx + (safeDEnd - bx) / 2, y + 203, 'center');
      }
      // legend chips
      var lx = right, ly = y + 266;
      v.earnings.concat(v.deductions).forEach(function (it, i) {
        var col = i < v.earnings.length ? ePal[i % ePal.length] : dPal[(i - v.earnings.length) % dPal.length];
        var t = it.label, w = measure(ctx, t, 700, 15) + 34;
        if (lx - w < PAD + 32) { lx = right; ly += 36; }
        rr(ctx, lx - 16, ly - 13, 10, 10, 3); ctx.fillStyle = col; ctx.fill();
        run(ctx, t, lx - 22, ly - 3, { w: 700, s: 15, c: T.fg3, d: 'rtl' });
        lx -= w + 10;
      });
      if (v.employer) {
        var ey = y + h - 104;
        rr(ctx, PAD + 32, ey, INNER - 64, 80, 22); ctx.fillStyle = rgba(P.c, 0.08); ctx.fill(); ctx.strokeStyle = rgba(P.c, 0.35); ctx.lineWidth = 1.2; ctx.stroke();
        icon(ctx, 'building', W - PAD - 72, ey + 40, 30, toneColor(T, P, 'accent'));
        run(ctx, v.employer.label || 'هزینه کامل کارفرما', W - PAD - 104, ey + 36, { w: 800, s: 20, c: T.fg, d: 'rtl' });
        run(ctx, v.employer.note || '', W - PAD - 104, ey + 62, { w: 600, s: 15, c: T.fg3, d: 'rtl' });
        inline(ctx, [{ t: num(v.employer.value), w: 900, s: 28, c: T.fg, d: 'ltr' }, { t: 'تومان', w: 700, s: 16, c: T.fg3, d: 'rtl', gap: 6 }], PAD + 56, ey + 50, 'left');
      }
    } };
  }

  // ---------- VIZ 5: rahn negotiation ladder
  function vizNegotiation(ctx, v, T, P) {
    var rowH = 84, h = 120 + v.rows.length * rowH;
    return { h: h + 24, draw: function (y) {
      vizFrame(ctx, y, h, v.title || 'نردبان مذاکره: ۵ حالت توافق', T, P);
      var labelW = 190, colGap = 28, area = INNER - 64 - labelW - 20, colW = (area - colGap) / 2;
      var rightCol = W - PAD - 32 - labelW - 20, leftCol = rightCol - colW - colGap;
      run(ctx, 'ودیعه (رهن)', rightCol, y + 92, { w: 700, s: 16, c: toneColor(T, P, 'accent'), d: 'rtl' });
      run(ctx, 'اجاره ماهانه', leftCol, y + 92, { w: 700, s: 16, c: toneColor(T, P, 'accent2'), d: 'rtl' });
      v.rows.forEach(function (r, i) {
        var yy = y + 108 + i * rowH, hi = i === v.highlight;
        if (hi) {
          ctx.save(); ctx.shadowColor = rgba(P.a, 0.45); ctx.shadowBlur = 26;
          rr(ctx, PAD + 20, yy, INNER - 40, rowH - 10, 20); ctx.fillStyle = rgba(P.a, T.mode === 'dark' ? 0.12 : 0.09); ctx.fill(); ctx.restore();
          rr(ctx, PAD + 20, yy, INNER - 40, rowH - 10, 20); ctx.strokeStyle = rgba(P.a, 0.65); ctx.lineWidth = 1.6; ctx.stroke();
        } else if (i % 2 === 0) { rr(ctx, PAD + 20, yy, INNER - 40, rowH - 10, 20); ctx.fillStyle = T.panel2; ctx.fill(); }
        var lb = fit(ctx, r.label, 800, 19, 14, labelW - 10); run(ctx, lb.t, W - PAD - 44, yy + (hi ? 32 : 45), { w: 800, s: lb.s, c: T.fg, d: 'rtl' });
        if (hi) {
          var tg = v.highlightLabel || 'پیشنهاد متعادل', tw = measure(ctx, tg, 800, 13) + 20;
          pill(ctx, W - PAD - 44 - tw, yy + 42, tw, 24, toneColor(T, P, 'accent'), null);
          run(ctx, tg, W - PAD - 44 - tw / 2, yy + 59, { w: 800, s: 13, c: onFill(T), a: 'center', d: 'rtl' });
        }
        var bar = function (xr, frac, col, val) {
          rr(ctx, xr - colW, yy + 44, colW, 14, 7); ctx.fillStyle = T.track; ctx.fill();
          frac = Math.max(0, Math.min(1, frac)); if (frac > 0) { var bwF = Math.min(colW, Math.max(14, colW * frac)); rr(ctx, xr - bwF, yy + 44, bwF, 14, 7); ctx.fillStyle = col; ctx.fill(); }
          inline(ctx, val > 0 ? [{ t: num(val), w: 800, s: 19, c: T.fg, d: 'ltr' }, { t: 'تومان', w: 600, s: 13, c: T.fg4, d: 'rtl', gap: 5 }] : [{ t: '—', w: 800, s: 19, c: T.fg4, d: 'ltr' }], xr, yy + 32, 'right');
        };
        bar(rightCol, v.fullDep ? r.dep / v.fullDep : 0, toneColor(T, P, 'accent'), r.dep);
        bar(leftCol, v.fullRent ? r.rent / v.fullRent : 0, toneColor(T, P, 'accent2'), r.rent);
      });
    } };
  }

  // ---------- VIZ 6: ghesti donut + nominal vs real rate
  function vizDonut(ctx, v, T, P) {
    var hasRates = Boolean(v.rates && isFinite(v.rates.nominal) && isFinite(v.rates.real));
    var h = hasRates ? 448 : 336;
    return { h: h + 24, draw: function (y) {
      vizFrame(ctx, y, h, v.title || 'اصل وام در برابر هزینه واقعی', T, P);
      var total = v.parts.reduce(function (a, p) { return a + p.value; }, 0) || 1;
      var cx = PAD + 32 + 160, cy = y + (hasRates ? 250 : 196), R = hasRates ? 128 : 108, th = hasRates ? 40 : 34, start = -Math.PI / 2;
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.strokeStyle = T.track; ctx.lineWidth = th; ctx.stroke();
      v.parts.forEach(function (p, i) {
        var sweep = p.value / total * Math.PI * 2, col = p.color || [toneColor(T, P, 'accent2'), toneColor(T, P, 'accent'), T.warn][i % 3];
        if (sweep > 0.002) { var padA = sweep > 0.06 ? 0.024 : 0; ctx.beginPath(); ctx.arc(cx, cy, R, start + padA, start + sweep - padA); ctx.strokeStyle = col; ctx.lineWidth = th; ctx.stroke(); } start += sweep;
      });
      ctx.restore();
      run(ctx, v.center.value, cx, cy + 8, { w: 900, s: 36, c: T.fg, a: 'center', d: 'ltr' });
      run(ctx, v.center.label, cx, cy + 40, { w: 700, s: 16, c: T.fg3, a: 'center', d: 'rtl' });
      // legend
      var lx = W - PAD - 44, ly = y + 102;
      v.parts.forEach(function (p, i) {
        var col = p.color || [toneColor(T, P, 'accent2'), toneColor(T, P, 'accent'), T.warn][i % 3], yy = ly + i * 46;
        rr(ctx, lx - 14, yy - 15, 14, 14, 4); ctx.fillStyle = col; ctx.fill();
        run(ctx, p.label, lx - 26, yy - 2, { w: 700, s: 18, c: T.fg2, d: 'rtl' });
        inline(ctx, [{ t: num(p.value), w: 800, s: 18, c: T.fg, d: 'ltr' }, { t: '(' + pct(p.value / total * 100, 1) + ')', w: 600, s: 15, c: T.fg3, d: 'ltr', gap: 6 }], PAD + 400, yy - 2, 'left');
      });
      // nominal vs real (optional)
      if (hasRates) {
        var rx = PAD + 400, rw = W - PAD - 44 - rx, ry = ly + v.parts.length * 46 + 14;
        var maxR = Math.max(1, v.rates.nominal, v.rates.real) * 1.32;
        [['نرخ اعلامی', v.rates.nominal, T.fg3], ['نرخ مؤثر واقعی (IRR)', v.rates.real, toneColor(T, P, 'accent')]].forEach(function (r, i) {
          var yy = ry + i * 62;
          run(ctx, r[0], rx + rw, yy + 4, { w: 700, s: 16, c: T.fg3, d: 'rtl' });
          rr(ctx, rx, yy + 16, rw, 20, 10); ctx.fillStyle = T.track; ctx.fill();
          var fw = Math.max(0, Math.min(rw, rw * Math.max(0, r[1]) / maxR));
          if (fw > 0) { rr(ctx, rx + rw - fw, yy + 16, fw, 20, 10); ctx.fillStyle = r[2]; ctx.fill(); }
          run(ctx, pct(r[1], 1), rx + rw - fw - 10, yy + 33, { w: 900, s: 18, c: T.fg, a: 'right', d: 'ltr' });
        });
        var delta = v.rates.real - v.rates.nominal, dc = delta > 0.05 ? T.neg : T.pos;
        var dParts = Math.abs(delta) < 0.05
          ? [{ t: 'منطبق با نرخ اعلامی (بدون هزینه پنهان)', w: 700, s: 15, c: T.pos, d: 'rtl' }]
          : [{ t: delta > 0 ? 'گران‌تر از نرخ اعلامی' : 'ارزان‌تر از نرخ اعلامی', w: 700, s: 16, c: dc, d: 'rtl' }, { t: (delta > 0 ? '+' : '') + num(delta, 1), w: 900, s: 17, c: dc, d: 'ltr', gap: 8 }, { t: 'واحد درصد', w: 700, s: 15, c: dc, d: 'rtl', gap: 6 }];
        var dw = inlineWidth(ctx, dParts) + 30;
        pill(ctx, rx + rw - dw, ry + 128, dw, 38, rgba(dc, 0.12), rgba(dc, 0.45));
        inline(ctx, dParts, rx + rw - 15, ry + 153, 'right');
      }
    } };
  }

  var VIZ = { stack: vizStack, ladder: vizLadder, gauge: vizGauge, balance: vizBalance, negotiation: vizNegotiation, donut: vizDonut };

  // verdict: { tone:'pos'|'warn'|'neg', text, sub }
  function blockVerdict(ctx, spec, T, P) {
    var v = spec.verdict; if (!v) return null;
    var h = v.sub ? 96 : 76;
    return { h: h + 24, draw: function (y) {
      var col = toneColor(T, P, v.tone), base = col.indexOf('#') === 0 ? col : '#34D399';
      rr(ctx, PAD, y, INNER, h, 28); ctx.fillStyle = rgba(base, 0.11); ctx.fill(); ctx.strokeStyle = rgba(base, 0.5); ctx.lineWidth = 1.6; ctx.stroke();
      ctx.beginPath(); ctx.arc(W - PAD - 46, y + h / 2, 24, 0, 7); ctx.fillStyle = col; ctx.fill();
      icon(ctx, v.tone === 'pos' ? 'check' : v.tone === 'neg' ? 'x' : 'alert', W - PAD - 46, y + h / 2, 26, T.mode === 'dark' ? '#0B1324' : '#FFFFFF');
      var tt = fit(ctx, v.text, 800, 23, 16, INNER - 120);
      run(ctx, tt.t, W - PAD - 86, y + (v.sub ? 42 : 46), { w: 800, s: tt.s, c: T.fg, d: 'rtl' });
      if (v.sub) { var ss = fit(ctx, v.sub, 600, 16, 13, INNER - 120); run(ctx, ss.t, W - PAD - 86, y + 72, { w: 600, s: ss.s, c: T.fg3, d: 'rtl' }); }
    } };
  }
  // rows: [{ label, value, unit, tone }]
  function blockRows(ctx, spec, T, P) {
    var R = spec.rows; if (!R || !R.length) return null;
    var rowH = 58, h = R.length * rowH + 20;
    return { h: h + 24, draw: function (y) {
      glassPanel(ctx, PAD, y, INNER, h, 26, T, P, false);
      R.forEach(function (r, i) {
        var yy = y + 10 + i * rowH;
        if (i) { ctx.beginPath(); ctx.moveTo(PAD + 28, yy); ctx.lineTo(W - PAD - 28, yy); ctx.strokeStyle = T.line; ctx.lineWidth = 1; ctx.stroke(); }
        var vp = valueParts(r.value, r.unit, 21, toneColor(T, P, r.tone), T.fg4, 800);
        var vw = inlineWidth(ctx, vp);
        var lb = fit(ctx, r.label, 700, 19, 14, INNER - 80 - vw - 30);
        run(ctx, lb.t, W - PAD - 30, yy + 37, { w: 700, s: lb.s, c: T.fg2, d: 'rtl' });
        inline(ctx, vp, PAD + 30, yy + 37, 'left');
      });
    } };
  }
  function blockFooter(ctx, spec, T, P) {
    return { h: 128, draw: function (y) {
      var g = ctx.createLinearGradient(PAD, 0, W - PAD, 0); g.addColorStop(0, rgba(P.b, 0)); g.addColorStop(0.5, rgba(P.a, 0.5)); g.addColorStop(1, rgba(P.a, 0));
      ctx.fillStyle = g; ctx.fillRect(PAD, y + 6, INNER, 1.5);
      var url = 'hesabtick.ir/' + String(spec.path || P.path).replace(/^\/+/, '');
      var up = [{ t: url, w: 800, s: 21, c: T.mode === 'dark' ? '#FFFFFF' : T.fg, d: 'ltr' }];
      var uw = inlineWidth(ctx, up) + 84;
      pill(ctx, PAD, y + 34, uw, 56, rgba(P.a, T.mode === 'dark' ? 0.14 : 0.10), rgba(P.a, 0.55));
      ctx.beginPath(); ctx.arc(PAD + 30, y + 62, 16, 0, 7); ctx.fillStyle = toneColor(T, P, 'accent'); ctx.fill();
      icon(ctx, 'arrow', PAD + 30, y + 62, 18, T.mode === 'dark' ? '#0B1324' : '#FFFFFF');
      inline(ctx, up, PAD + uw - 22, y + 70, 'right');
      var maxT = INNER - uw - 30;
      var l1 = fit(ctx, spec.footerCta || 'شما هم رایگان و بدون ثبت‌نام حساب کنید', 800, 20, 15, maxT);
      run(ctx, l1.t, W - PAD, y + 56, { w: 800, s: l1.s, c: T.fg2, d: 'rtl' });
      var l2 = fit(ctx, spec.disclaimer || 'برآورد آموزشی؛ جایگزین سند رسمی نیست', 600, 15, 12, maxT);
      run(ctx, l2.t, W - PAD, y + 86, { w: 600, s: l2.s, c: T.fg4, d: 'rtl' });
    } };
  }

  // ------------------------------------------------------------------ layout + render
  function getSavedCardTheme() {
    try { var v = localStorage.getItem('ht-card-theme'); if (v === 'dark' || v === 'light' || v === 'auto') return v; } catch (e) {}
    return 'auto';
  }
  function resolveTheme(t) {
    var pref = (t === 'light' || t === 'dark') ? t : getSavedCardTheme();
    if (pref === 'light' || pref === 'dark') return pref;
    var a = (typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme')) || 'dark';
    return a === 'light' ? 'light' : 'dark'; // glass exports as dark (photographs best in chats)
  }
  function ensureFonts() {
    if (typeof document === 'undefined' || !document.fonts || !document.fonts.load) return Promise.resolve();
    var ws = [600, 700, 800, 900].map(function (w) { return document.fonts.load(w + ' 32px Vazirmatn', 'حساب۱۲۳'); });
    return Promise.race([Promise.all(ws), new Promise(function (r) { setTimeout(r, 2500); })]).catch(function () {});
  }
  function layout(ctx, spec, T, P) {
    var blocks = [blockHeader(ctx, spec, T, P), blockTitle(ctx, spec, T, P), blockHero(ctx, spec, T, P), blockKpis(ctx, spec, T, P)];
    if (spec.viz && VIZ[spec.viz.type]) blocks.push(VIZ[spec.viz.type](ctx, spec.viz, T, P));
    blocks.push(blockVerdict(ctx, spec, T, P), blockRows(ctx, spec, T, P), blockFooter(ctx, spec, T, P));
    return blocks.filter(Boolean);
  }
  function render(spec, opts) {
    opts = opts || {};
    return ensureFonts().then(function () {
      var T = THEMES[resolveTheme(opts.theme || spec.theme)], P = TOOLS[spec.tool] || TOOLS.gold;
      CUR.T = T; CUR.P = P;
      var probe = document.createElement('canvas').getContext('2d');
      var blocks = layout(probe, spec, T, P);
      var contentH = 56 + blocks.reduce(function (a, b) { return a + b.h; }, 0) + 24;
      var story = opts.format === 'story', H = story ? Math.max(1920, contentH) : contentH;
      var scale = opts.scale || 1;
      while (W * scale * H * scale > MAX_PIXELS && scale > 1) scale -= 0.25;
      var c = document.createElement('canvas'); c.width = Math.round(W * scale); c.height = Math.round(H * scale);
      c.setAttribute('dir', 'rtl');
      var ctx = c.getContext('2d'); ctx.scale(scale, scale);
      if ('fontKerning' in ctx) ctx.fontKerning = 'normal';
      ctx.imageSmoothingQuality = 'high';
      drawBackground(ctx, H, T, P);
      var y = story ? Math.round((H - contentH) / 2) + 56 : 56;
      blocks = layout(ctx, spec, T, P);
      blocks.forEach(function (b) { b.draw(y); y += b.h; });
      return c;
    });
  }

  // ------------------------------------------------------------------ export (share sheet → download → new tab)
  function save(canvas, filename, title) {
    filename = filename || 'hesabtick-card.png';
    return new Promise(function (resolve) { canvas.toBlob(resolve, 'image/png'); }).then(function (blob) {
      if (!blob) throw new Error('toBlob failed');
      var file = (typeof File !== 'undefined') ? new File([blob], filename, { type: 'image/png' }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] }) && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) {
        return navigator.share({ files: [file], title: title || 'حساب‌تیک' }).then(function () { return 'shared'; }, function () { return download(blob, filename); });
      }
      return download(blob, filename);
    });
  }
  function download(blob, filename) {
    var url = URL.createObjectURL(blob);
    var inApp = /Telegram|Instagram|FBAN|FBAV|; wv\)/i.test(navigator.userAgent);
    if (inApp) { window.open(url, '_blank'); return 'opened'; } // in-app webviews ignore download attr: user long-presses the image
    var a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    return 'downloaded';
  }
  function exportCard(spec, opts) {
    opts = opts || {};
    return render(spec, opts).then(function (c) { return save(c, opts.filename, spec.title); });
  }

  function setCardTheme(t) {
    if (t !== 'auto' && t !== 'dark' && t !== 'light') return;
    try { localStorage.setItem('ht-card-theme', t); } catch (e) {}
  }
  root.HTCard = { version: '1.1.0', render: render, export: exportCard, save: save,
    getThemePref: getSavedCardTheme, setThemePref: setCardTheme, TOOLS: TOOLS, THEMES: THEMES,
    fmt: { fa: fa, num: num, pct: pct, million: million, stamp: jalaliStamp } };
})(window);
