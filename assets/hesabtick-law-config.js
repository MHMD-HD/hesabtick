/* ==========================================================================
 * HesabTick Centralized Iranian Law Config & Integer-Rial Engine — v19.0
 * Last Reviewed: 1405/09/28 (2026-12-19)
 * - Deeply frozen (deepFreeze) immutable single source of truth
 * - Strict year & effective date verification (never silently uses 1405 in 1406!)
 * - Monotonic Eydi tax calculation (separates null/unknown vs explicit 0)
 * - Error propagation across cumulative & Eydi tax calculators
 * ========================================================================== */
(function () {
  'use strict';

  function deepFreeze(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    Object.freeze(obj);
    Object.keys(obj).forEach(function (k) {
      var v = obj[k];
      if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v);
    });
    return obj;
  }

  var YEARS = {
    1405: {
      year: 1405,
      status: 'verified',
      effectiveFrom: '2026-03-21',
      effectiveTo: '2027-03-20',
      reviewedAtFa: '۲۸ آذر ۱۴۰۵',
      reviewedAtIso: '2026-12-19',
      sources: {
        labor: {
          title: 'مصوبه مزد شورای عالی کار ۱۴۰۵',
          number: 'مورخ ۱۴۰۴/۱۲/۲۴',
          issuedAt: '1404/12/24',
          status: 'verified'
        },
        housing: {
          title: 'تصویب‌نامه حق مسکن هیئت وزیران',
          number: 'شماره ۹۲۳۴ مورخ ۱۴۰۵/۰۲/۱۵',
          issuedAt: '1405/02/15',
          status: 'verified'
        },
        tax: {
          title: 'بخشنامه احکام مالیاتی قانون بودجه ۱۴۰۵',
          number: 'شماره ۲۰۰/۱۰۰۵/ص مورخ ۱۴۰۵/۰۱/۳۱',
          issuedAt: '1405/01/31',
          status: 'verified'
        },
        taxCircular59: {
          title: 'بخشنامه حدود متعارف مزایای حقوق (مسکن، بن و اولاد)',
          number: 'شماره ۲۰۰/۱۴۰۵/۵۹ مورخ ۱۴۰۵/۰۷/۲۷',
          issuedAt: '1405/07/27',
          effectiveFromJalali: '1405/07/27',
          effectiveMonth: 8,
          status: 'verified'
        },
        ssRuling: {
          title: 'دادنامه هیئت عمومی دیوان عدالت اداری (کسر حق بیمه)',
          number: 'شماره ۱۴۱۵ مورخ ۱۴۰۰/۰۶/۰۲',
          issuedAt: '1400/06/02',
          status: 'verified'
        },
        art92: {
          title: 'ماده ۹۲ قانون مالیات‌های مستقیم (مناطق کمترتوسعه‌یافته)',
          number: 'تخفیف ۵۰٪ مشروط به فهرست رسمی سازمان برنامه',
          status: 'verified'
        },
        bonProposed: {
          title: 'مصوبه جلسه ۳۴۶ شورای عالی کار (بن ۵.۲ میلیون)',
          number: '۱۸ آذر ۱۴۰۵ — در انتظار ابلاغ نهایی',
          status: 'pending'
        },
        goldVat: {
          title: 'قانون مالیات بر ارزش افزوده (اجرت، سود و حق‌العمل طلا)',
          number: 'نرخ ۱۰٪ سال ۱۴۰۵ (اصل طلا معاف)',
          status: 'verified'
        }
      },
      // All amounts in INTEGER RIALS (1 Toman = 10 Rials)
      labor: {
        dailyMinWageRial: 5541850,          // 554,185 Toman
        monthlyMinWage30Rial: 166255500,    // 16,625,550 Toman
        dailySeniorityRial: 166667,         // 166,667 Rial/day = 5,000,010 Rial (500,001 Toman) per 30d
        monthlyHousingRial: 30000000,       // 3,000,000 Toman
        monthlyBonOfficialRial: 22000000,   // 2,200,000 Toman (Farvardin-Azar 1405 final)
        monthlyBonProposedRial: 52000000,   // 5,200,000 Toman (PENDING final circular!)
        monthlyBonProposedStatus: 'pending',
        monthlyMarriageRial: 5000000,       // 500,000 Toman
        childAllowanceFactor: 3,            // 3 * dailyMinWage = 1,662,555 Toman/child
        eydiMinDays: 60,                    // 33,251,100 Toman
        eydiCapDays: 90,                    // 49,876,650 Toman
        yearDays: 365,
        ssEmployeeRate: 0.07,
        ssEmployerBaseRate: 0.20,
        ssUnemploymentRate: 0.03,
        ssEmployerRate: 0.23,               // 20% employer + 3% unemployment insurance
        ssCapMultiple: 7,
        monthlyWorkHours: 220
      },
      salaryTax: {
        annualExemptionRial: 4800000000,    // 480,000,000 Toman / year
        monthlyExemptionRial: 400000000,    // 40,000,000 Toman / month
        eydiAnnualExemptRial: 400000000,    // 1/12 of annual exemption = 40M Toman (Art. 91-10)
        annualBracketsRial: [
          { from: 0,           to: 4800000000,  rate: 0.00, label: 'معاف (ماده ۸۴)' },
          { from: 4800000000,  to: 9600000000,  rate: 0.10, label: 'پله اول (۱۰٪)' },
          { from: 9600000000,  to: 12000000000, rate: 0.15, label: 'پله دوم (۱۵٪)' },
          { from: 12000000000, to: 14400000000, rate: 0.20, label: 'پله سوم (۲۰٪)' },
          { from: 14400000000, to: 16800000000, rate: 0.25, label: 'پله چهارم (۲۵٪)' },
          { from: 16800000000, to: Infinity,    rate: 0.30, label: 'پله پنجم (۳۰٪)' }
        ],
        flatFacultyJudgeRate: 0.10,
        deprivedAreaDiscount: 0.50          // Art. 92 (50% discount for listed deprived regions)
      },
      gold: {
        vatRatePct: 10,
        rawGoldExempt: true,
        unionProfitCapPct: 7,
        mesghalTo18kFactor: 4.3318
      }
    },
    1406: {
      year: 1406,
      status: 'pending',
      effectiveFrom: '2027-03-21',
      effectiveTo: '2028-03-19',
      reviewedAtFa: null,
      reviewedAtIso: null,
      sources: {},
      labor: null,
      salaryTax: null,
      gold: null,
      calendar: {
        isLeap: false,
        yearDays: 365,
        esfandDays: 29,
        farvardin1Gregorian: '2027-03-21',
        farvardinSolarHolidays: [1, 2, 3, 4, 12, 13],
        farvardinLunarProvisional: [14]
      }
    }
  };

  function toEnDigits(str) {
    var fa = '۰۱۲۳۴۵۶۷۸۹', ar = '٠١٢٣٤٥٦٧٨٩';
    return String(str || '')
      .replace(/[۰-۹]/g, function (d) { return String(fa.indexOf(d)); })
      .replace(/[٠-٩]/g, function (d) { return String(ar.indexOf(d)); });
  }

  function toFaDigits(str) {
    var fa = '۰۱۲۳۴۵۶۷۸۹';
    return String(str).replace(/[0-9]/g, function (d) { return fa[Number(d)]; });
  }

  function getCurrentJalaliYear(dateObj) {
    try {
      var d = dateObj || new Date();
      var yStr = new Intl.DateTimeFormat('en-US-u-ca-persian', { year: 'numeric', timeZone: 'Asia/Tehran' }).format(d);
      var m = toEnDigits(yStr).match(/\d{4}/);
      if (m) return parseInt(m[0], 10);
    } catch (e) {}
    return null; // Never pretend an unknown date is 1405!
  }

  function getCurrentJalaliMonth(dateObj) {
    try {
      var d = dateObj || new Date();
      var mStr = new Intl.DateTimeFormat('en-US-u-ca-persian', { month: 'numeric', timeZone: 'Asia/Tehran' }).format(d);
      var m = parseInt(toEnDigits(mStr).replace(/\D/g, ''), 10);
      if (m >= 1 && m <= 12) return m;
    } catch (e) {}
    return 9;
  }

  function isoDateTehran(d) {
    var dt = d || new Date();
    try {
      var parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(dt);
      var o = {};
      parts.forEach(function (p) { if (p.type !== 'literal') o[p.type] = p.value; });
      if (o.year && o.month && o.day) return o.year + '-' + o.month + '-' + o.day;
    } catch (e) {}
    var y = dt.getUTCFullYear();
    var m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    var day = String(dt.getUTCDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  // requestedYear: null -> auto-detect current Jalali year; explicit number (e.g. 1405) -> allow historical verified year if explicitly chosen!
  function resolveYear(requestedYear, dateObj) {
    var curY = getCurrentJalaliYear(dateObj);
    var isExplicit = requestedYear !== null && requestedYear !== undefined;
    var target = isExplicit ? Number(requestedYear) : curY;
    if (!target) {
      return { allowed: false, expired: true, isHistorical: false, year: null, currentJalaliYear: null, config: null, lastVerifiedYear: 1405, lastVerifiedConfig: YEARS[1405], reason: 'DATE_UNAVAILABLE' };
    }
    var cfg = YEARS[target];
    if (!cfg) {
      return { allowed: false, expired: true, isHistorical: false, year: target, currentJalaliYear: curY, config: null, lastVerifiedYear: 1405, lastVerifiedConfig: YEARS[1405], reason: 'YEAR_NOT_CONFIGURED' };
    }
    if (cfg.status !== 'verified' || !cfg.effectiveFrom || !cfg.effectiveTo) {
      return { allowed: false, expired: true, isHistorical: false, year: target, currentJalaliYear: curY, config: null, lastVerifiedYear: 1405, lastVerifiedConfig: YEARS[1405], reason: 'YEAR_PENDING_VERIFICATION' };
    }
    var todayIso = isoDateTehran(dateObj);
    var inWindow = todayIso >= cfg.effectiveFrom && todayIso <= cfg.effectiveTo;
    var isHistorical = Boolean(curY && target < curY);
    if (!isExplicit && !inWindow) {
      return { allowed: false, expired: true, isHistorical: isHistorical, year: target, currentJalaliYear: curY, config: null, lastVerifiedYear: 1405, lastVerifiedConfig: YEARS[1405], reason: 'YEAR_OUTSIDE_EFFECTIVE_WINDOW' };
    }
    return { allowed: true, expired: !inWindow, isHistorical: isHistorical, year: target, currentJalaliYear: curY, config: cfg, lastVerifiedYear: 1405, lastVerifiedConfig: YEARS[1405], reason: null };
  }

  // Exact integer-Rial progressive tax calculator for periodMonths (1..12; 12 = full annual)
  function calcTaxRial(taxableRial, opts) {
    opts = opts || {};
    var yr = resolveYear(opts.year != null ? opts.year : 1405, opts.dateObj);
    if (!yr.allowed || !yr.config || !yr.config.salaryTax) {
      return { error: yr.reason || 'YEAR_NOT_VERIFIED', taxRial: null, beforeDiscountRial: null, discountRial: 0, maxRate: 0, effectiveRatePct: 0, breakdown: [] };
    }
    var cfg = yr.config;
    var amt = Math.round(Number(taxableRial) || 0);
    if (amt <= 0) {
      return { error: null, taxRial: 0, beforeDiscountRial: 0, discountRial: 0, maxRate: 0, effectiveRatePct: 0, breakdown: [] };
    }

    var periodMonths = Math.max(1, Math.min(12, Math.round(Number(opts.periodMonths) || 12)));
    var scale = periodMonths / 12;
    var customExemptRial = (typeof opts.customAnnualExemptionRial === 'number' && opts.customAnnualExemptionRial > 0)
      ? Math.round(opts.customAnnualExemptionRial * scale)
      : Math.round(cfg.salaryTax.annualExemptionRial * scale);

    var breakdown = [];
    var totalTaxFloat = 0;
    var topRate = 0;

    if (opts.mode === 'flat10') {
      var taxableAbove = Math.max(0, amt - customExemptRial);
      var flatTax = taxableAbove * cfg.salaryTax.flatFacultyJudgeRate;
      breakdown.push({ label: 'معافیت قانونی (ماده ۸۴)', fromRial: 0, toRial: customExemptRial, inBracketRial: Math.min(amt, customExemptRial), rate: 0, taxRial: 0 });
      if (taxableAbove > 0) {
        breakdown.push({ label: 'نرخ مقطوع ۱۰٪ (هیئت علمی و قضات)', fromRial: customExemptRial, toRial: Infinity, inBracketRial: taxableAbove, rate: 0.10, taxRial: Math.round(flatTax) });
        topRate = 10;
      }
      totalTaxFloat = flatTax;
    } else {
      var rawB = cfg.salaryTax.annualBracketsRial;
      var cursor = 0;
      for (var i = 0; i < rawB.length; i++) {
        var b = rawB[i];
        var widthRial = (i === 0)
          ? customExemptRial
          : (b.to === Infinity ? Infinity : Math.round((b.to - b.from) * scale));
        var upper = widthRial === Infinity ? Infinity : (cursor + widthRial);
        var inB = amt > cursor ? Math.min(amt - cursor, widthRial) : 0;
        var tHere = inB * b.rate;
        totalTaxFloat += tHere;
        if (inB > 0 && b.rate > 0) topRate = Math.round(b.rate * 100);
        breakdown.push({
          label: b.label,
          fromRial: cursor,
          toRial: upper,
          inBracketRial: Math.round(inB),
          rate: b.rate,
          taxRial: Math.round(tHere)
        });
        cursor = upper;
      }
    }

    var beforeDiscountRial = Math.round(totalTaxFloat);
    var discountRial = opts.deprivedArea50 ? Math.round(beforeDiscountRial * cfg.salaryTax.deprivedAreaDiscount) : 0;
    var finalTaxRial = Math.max(0, beforeDiscountRial - discountRial);
    return {
      error: null,
      taxRial: finalTaxRial,
      beforeDiscountRial: beforeDiscountRial,
      discountRial: discountRial,
      maxRate: topRate,
      effectiveRatePct: amt > 0 ? (finalTaxRial / amt) * 100 : 0,
      breakdown: breakdown
    };
  }

  // Cumulative period-to-date payroll tax (propagates errors strictly!)
  function calcCumulativeTaxRial(ytdTaxableRial, monthsElapsed, paidPrevTaxRial, opts) {
    var m = Math.max(1, Math.min(12, Math.round(Number(monthsElapsed) || 1)));
    var res = calcTaxRial(ytdTaxableRial, Object.assign({}, opts, { periodMonths: m }));
    if (res.error) {
      return { error: res.error, ytdTaxRial: null, beforeDiscountRial: null, discountRial: 0, paidPrevRial: 0, dueNowRial: null, overpaidRial: 0, maxRate: 0, effectiveRatePct: 0, breakdown: [] };
    }
    var prev = Math.max(0, Math.round(Number(paidPrevTaxRial) || 0));
    var dueRial = res.taxRial - prev;
    return {
      error: null,
      ytdTaxRial: res.taxRial,
      beforeDiscountRial: res.beforeDiscountRial,
      discountRial: res.discountRial,
      paidPrevRial: prev,
      dueNowRial: Math.max(0, dueRial),
      overpaidRial: dueRial < 0 ? Math.abs(dueRial) : 0,
      maxRate: res.maxRate,
      effectiveRatePct: res.effectiveRatePct,
      breakdown: res.breakdown
    };
  }

  // Monotonic Marginal Eydi tax in Rials:
  // otherTaxableRial === null/undefined -> conservative assumption (monthly exemption already consumed)
  // otherTaxableRial === 0 (or any number >= 0) -> exact stacking on top of otherTaxableRial!
  function calcEydiTaxRial(grossEydiRial, otherTaxableRial, opts) {
    opts = opts || {};
    var yr = resolveYear(opts.year != null ? opts.year : 1405, opts.dateObj);
    if (!yr.allowed || !yr.config || !yr.config.salaryTax) {
      return { error: yr.reason || 'YEAR_NOT_VERIFIED', taxRial: null, excessRial: 0, isEstimate: true };
    }
    var cfg = yr.config;
    var exempt = (typeof opts.customEydiExemptRial === 'number' && opts.customEydiExemptRial > 0)
      ? Math.round(opts.customEydiExemptRial)
      : (typeof opts.customAnnualExemptionRial === 'number' && opts.customAnnualExemptionRial > 0
          ? Math.round(opts.customAnnualExemptionRial / 12)
          : cfg.salaryTax.eydiAnnualExemptRial);

    var excess = Math.max(0, Math.round(grossEydiRial || 0) - exempt);
    if (excess <= 0) return { error: null, taxRial: 0, excessRial: 0, isEstimate: false };

    var periodMonths = Math.max(1, Math.min(12, Math.round(Number(opts.periodMonths) || 1)));
    var annualEx = (typeof opts.customAnnualExemptionRial === 'number' && opts.customAnnualExemptionRial > 0)
      ? opts.customAnnualExemptionRial
      : cfg.salaryTax.annualExemptionRial;
    var freePeriod = Math.round(annualEx * (periodMonths / 12));

    var isUnknown = (otherTaxableRial === null || otherTaxableRial === undefined || otherTaxableRial === '');
    var base = isUnknown ? freePeriod : Math.max(0, Math.round(Number(otherTaxableRial) || 0));

    var withE = calcTaxRial(base + excess, Object.assign({}, opts, { periodMonths: periodMonths }));
    var withoutE = calcTaxRial(base, Object.assign({}, opts, { periodMonths: periodMonths }));
    if (withE.error || withoutE.error) {
      return { error: withE.error || withoutE.error, taxRial: null, excessRial: excess, isEstimate: isUnknown };
    }
    return {
      error: null,
      taxRial: Math.max(0, withE.taxRial - withoutE.taxRial),
      excessRial: excess,
      isEstimate: isUnknown
    };
  }

  // Theme-safe Trust Badge Renderer (readable in Dark, Light & Glass themes!)
  function renderLawBadge(targetEl, sourceKeys, requestedYear) {
    if (!targetEl) return;
    var status = resolveYear(requestedYear != null ? requestedYear : null);
    if (!status.allowed) {
      targetEl.innerHTML =
        '<div class="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/45 text-[11.5px] text-amber-200 leading-relaxed text-right">' +
          '<b>⚠️ توجه به سال ' + toFaDigits(status.year || '') + ':</b> ارقام و بخشنامه‌های رسمی این سال هنوز ثبت و تأیید نشده‌اند. برای محاسبه سال گذشته می‌توانید سال <b>۱۴۰۵</b> را انتخاب کنید.' +
        '</div>';
      return;
    }
    var cfg = status.config;
    var keys = Array.isArray(sourceKeys) && sourceKeys.length ? sourceKeys : ['labor', 'tax'];
    var srcTexts = keys.map(function (k) {
      var s = cfg.sources[k];
      return s ? (s.title + ' (' + s.number + ')') : '';
    }).filter(Boolean).join(' • ');
    var histNote = status.isHistorical ? ' (محاسبه تاریخی سال ' + toFaDigits(cfg.year) + ')' : '';
    targetEl.innerHTML =
      '<div class="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 text-[11px] text-emerald-200 text-right">' +
        '<span>✅ <b>مبنای قانونی تأییدشده سال ' + toFaDigits(cfg.year) + histNote + '</b> • آخرین بازبینی: <b>' + cfg.reviewedAtFa + '</b></span>' +
        '<span class="text-slate-300 text-[10.5px]">' + srcTexts + '</span>' +
      '</div>';
  }

  deepFreeze(YEARS);

  window.HT_LAW = deepFreeze({
    schemaVersion: 2,
    rev: '19.0.0',
    defaultYear: 1405,
    years: YEARS,
    tomanToRial: function (t) { return Math.round((Number(t) || 0) * 10); },
    rialToToman: function (r) { return Math.round((Number(r) || 0) / 10); },
    getCurrentJalaliYear: getCurrentJalaliYear,
    getCurrentJalaliMonth: getCurrentJalaliMonth,
    resolveYear: resolveYear,
    calcTaxRial: calcTaxRial,
    calcCumulativeTaxRial: calcCumulativeTaxRial,
    calcEydiTaxRial: calcEydiTaxRial,
    renderLawBadge: renderLawBadge
  });
})();
