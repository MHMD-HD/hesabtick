/* ==========================================================================
 * HesabTick Centralized Iranian Law & Statutory Config + Pure Integer-Rial Engine
 * Version: 18.0.1 | Last Reviewed: 1405/09/28 (2026-12-19)
 * Principle: Single source of truth. All monetary law figures stored in INTEGER RIALS.
 * NEVER cache statutory figures in localStorage; unverified/pending items flagged explicitly.
 * ========================================================================== */
(function () {
  'use strict';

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
          number: '۱۴۰۴/۱۲/۲۴',
          status: 'verified'
        },
        housing: {
          title: 'تصویب‌نامه حق مسکن هیئت وزیران',
          number: '۹۲۳۴ مورخ ۱۴۰۵/۰۲/۱۵',
          status: 'verified'
        },
        tax: {
          title: 'بخشنامه احکام مالیاتی قانون بودجه ۱۴۰۵',
          number: '۲۰۰/۱۰۰۵/ص مورخ ۱۴۰۵/۰۱/۳۱',
          status: 'verified'
        },
        taxCircular59: {
          title: 'بخشنامه حدود متعارف مزایای حقوق (مسکن، بن و اولاد)',
          number: '۲۰۰/۱۴۰۵/۵۹ مورخ ۱۴۰۵/۰۷/۲۷',
          status: 'verified'
        },
        ssRuling: {
          title: 'دادنامه هیئت عمومی دیوان عدالت اداری (کسر حق بیمه)',
          number: '۱۴۱۵ مورخ ۱۴۰۰/۰۶/۰۲',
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
        dailySeniorityRial: 166667,         // ~16,667 Toman (500,001 Toman / 30d)
        monthlyHousingRial: 30000000,       // 3,000,000 Toman
        monthlyBonOfficialRial: 22000000,   // 2,200,000 Toman (Farvardin-Azar 1405 final)
        monthlyBonProposedRial: 52000000,   // 5,200,000 Toman (PENDING final circular!)
        monthlyBonProposedStatus: 'pending',
        monthlyMarriageRial: 5000000,       // 500,000 Toman
        childAllowanceFactor: 3,            // 3 * dailyMinWage = 1,662,555 Toman
        eydiMinDays: 60,                    // 33,251,100 Toman
        eydiCapDays: 90,                    // 49,876,650 Toman
        yearDays: 365,
        ssEmployeeRate: 0.07,
        ssEmployerRate: 0.23,
        ssCapMultiple: 7,
        monthlyWorkHours: 220
      },
      salaryTax: {
        annualExemptionRial: 4800000000,    // 480,000,000 Toman / year
        monthlyExemptionRial: 400000000,    // 40,000,000 Toman / month
        eydiAnnualExemptRial: 400000000,    // 1/12 of annual exemption = 40M Toman (Art. 91-10)
        // Fixed statutory annual brackets (Rials): [from, to, rate]
        annualBracketsRial: [
          { from: 0,           to: 4800000000,  rate: 0.00, label: 'معاف (ماده ۸۴)' },
          { from: 4800000000,  to: 9600000000,  rate: 0.10, label: 'پله اول (۱۰٪)' },
          { from: 9600000000,  to: 12000000000, rate: 0.15, label: 'پله دوم (۱۵٪)' },
          { from: 12000000000, to: 14400000000, rate: 0.20, label: 'پله سوم (۲۰٪)' },
          { from: 14400000000, to: 16800000000, rate: 0.25, label: 'پله چهارم (۲۵٪)' },
          { from: 16800000000, to: Infinity,    rate: 0.30, label: 'پله پنجم (۳۰٪)' }
        ],
        flatFacultyJudgeRate: 0.10,
        deprivedAreaDiscount: 0.50          // Art. 92 (conditional on verified employment in listed region)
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

  function getCurrentJalaliYear(dateObj) {
    try {
      var d = dateObj || new Date();
      var yStr = new Intl.DateTimeFormat('en-US-u-ca-persian', { year: 'numeric', timeZone: 'Asia/Tehran' }).format(d);
      var m = toEnDigits(yStr).match(/\d{4}/);
      if (m) return parseInt(m[0], 10);
    } catch (e) {}
    return 1405;
  }

  function resolveYear(requestedYear, dateObj) {
    var curY = getCurrentJalaliYear(dateObj);
    var target = requestedYear || curY;
    var cfg = YEARS[target];
    if (cfg && cfg.status === 'verified') {
      return { allowed: true, expired: false, year: target, currentJalaliYear: curY, config: cfg };
    }
    return {
      allowed: false,
      expired: true,
      year: target,
      currentJalaliYear: curY,
      lastVerifiedYear: 1405,
      lastVerifiedConfig: YEARS[1405],
      reason: cfg ? 'YEAR_PENDING_VERIFICATION' : 'YEAR_NOT_CONFIGURED'
    };
  }

  // Exact integer-Rial progressive tax calculator for periodMonths (1..12; 12 = full annual)
  // Uses official 1405 fixed statutory brackets scaled strictly by periodMonths/12!
  function calcTaxRial(taxableRial, opts) {
    opts = opts || {};
    var year = opts.year || 1405;
    var cfg = YEARS[year];
    if (!cfg || !cfg.salaryTax || cfg.status !== 'verified') {
      return { error: 'YEAR_NOT_VERIFIED', taxRial: 0, maxRate: 0, breakdown: [] };
    }
    var amt = Math.round(Number(taxableRial) || 0);
    if (amt <= 0) return { taxRial: 0, maxRate: 0, effectiveRatePct: 0, breakdown: [] };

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
      // Shift bracket widths preserving statutory fixed widths (480M, 240M, 240M, 240M annual)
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

    var finalTaxRial = Math.round(totalTaxFloat);
    if (opts.deprivedArea50) {
      finalTaxRial = Math.round(finalTaxRial * (1 - cfg.salaryTax.deprivedAreaDiscount));
    }
    return {
      taxRial: Math.max(0, finalTaxRial),
      beforeDiscountRial: Math.round(totalTaxFloat),
      maxRate: topRate,
      effectiveRatePct: amt > 0 ? (finalTaxRial / amt) * 100 : 0,
      breakdown: breakdown
    };
  }

  // Cumulative period-to-date payroll tax (Tm = max(0, T(YTD_m) - paidPrev))
  function calcCumulativeTaxRial(ytdTaxableRial, monthsElapsed, paidPrevTaxRial, opts) {
    var m = Math.max(1, Math.min(12, Math.round(Number(monthsElapsed) || 1)));
    var res = calcTaxRial(ytdTaxableRial, Object.assign({}, opts, { periodMonths: m }));
    var prev = Math.max(0, Math.round(Number(paidPrevTaxRial) || 0));
    var dueRial = res.taxRial - prev;
    return {
      ytdTaxRial: res.taxRial,
      paidPrevRial: prev,
      dueNowRial: Math.max(0, dueRial),
      overpaidRial: dueRial < 0 ? Math.abs(dueRial) : 0,
      maxRate: res.maxRate,
      effectiveRatePct: res.effectiveRatePct,
      breakdown: res.breakdown
    };
  }

  // Marginal Eydi tax in Rials (exempt up to 400,000,000 Rials in 1405; excess stacked on top of period taxable salary)
  function calcEydiTaxRial(grossEydiRial, otherTaxableRial, opts) {
    opts = opts || {};
    var year = opts.year || 1405;
    var cfg = YEARS[year];
    if (!cfg || !cfg.salaryTax) return { taxRial: 0, excessRial: 0, isEstimate: true };
    var exempt = (typeof opts.customEydiExemptRial === 'number' && opts.customEydiExemptRial > 0)
      ? Math.round(opts.customEydiExemptRial)
      : cfg.salaryTax.eydiAnnualExemptRial;
    var excess = Math.max(0, Math.round(grossEydiRial || 0) - exempt);
    if (excess <= 0) return { taxRial: 0, excessRial: 0, isEstimate: false };
    var periodMonths = Math.max(1, Math.min(12, Math.round(Number(opts.periodMonths) || 1)));
    var other = Math.max(0, Math.round(otherTaxableRial || 0));
    if (other > 0) {
      var withE = calcTaxRial(other + excess, Object.assign({}, opts, { periodMonths: periodMonths })).taxRial;
      var baseE = calcTaxRial(other, Object.assign({}, opts, { periodMonths: periodMonths })).taxRial;
      return { taxRial: Math.max(0, withE - baseE), excessRial: excess, isEstimate: false };
    }
    var freePeriod = Math.round(cfg.salaryTax.annualExemptionRial * (periodMonths / 12));
    var minTax = calcTaxRial(freePeriod + excess, Object.assign({}, opts, { periodMonths: periodMonths })).taxRial;
    return { taxRial: minTax, excessRial: excess, isEstimate: true };
  }

  // Shared Trust Badge Renderer ("آخرین بازبینی قانونی + منبع مصوبه")
  function renderLawBadge(targetEl, sourceKeys) {
    if (!targetEl) return;
    var status = resolveYear(null);
    if (status.expired) {
      targetEl.innerHTML =
        '<div class="p-3 rounded-2xl bg-amber-500/15 border border-amber-400/45 text-[11px] text-amber-100 leading-relaxed text-right">' +
          '<b>⚠️ توجه به تغییر سال شمسی (' + status.currentJalaliYear + '):</b> ارقام رسمی سال جدید هنوز در سیستم ثبت و تأیید نشده‌اند؛ آخرین ارقام تأییدشده مربوط به سال ۱۴۰۵ است.' +
        '</div>';
      return;
    }
    var cfg = status.config;
    var keys = Array.isArray(sourceKeys) && sourceKeys.length ? sourceKeys : ['labor', 'tax'];
    var srcTexts = keys.map(function (k) {
      var s = cfg.sources[k];
      return s ? (s.title + ' (' + s.number + ')') : '';
    }).filter(Boolean).join(' • ');
    targetEl.innerHTML =
      '<div class="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-emerald-500/[0.08] border border-emerald-400/30 text-[11px] text-emerald-100 text-right">' +
        '<span>✅ <b>مبنای قانونی تأییدشده سال ۱۴۰۵</b> • آخرین بازبینی: <b>' + cfg.reviewedAtFa + '</b></span>' +
        '<span class="text-slate-300 text-[10.5px]">' + srcTexts + '</span>' +
      '</div>';
  }

  window.HT_LAW = Object.freeze({
    schemaVersion: 1,
    rev: '18.0.1',
    defaultYear: 1405,
    years: Object.freeze(YEARS),
    tomanToRial: function (t) { return Math.round((Number(t) || 0) * 10); },
    rialToToman: function (r) { return Math.round((Number(r) || 0) / 10); },
    getCurrentJalaliYear: getCurrentJalaliYear,
    resolveYear: resolveYear,
    calcTaxRial: calcTaxRial,
    calcCumulativeTaxRial: calcCumulativeTaxRial,
    calcEydiTaxRial: calcEydiTaxRial,
    renderLawBadge: renderLawBadge
  });
})();
