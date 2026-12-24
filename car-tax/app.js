/* ==========================================================================
   자동차세 연납 할인 계산기 — car-tax/app.js
   공식 기준 (확인일 2026-12-24)
   · 공제이자율 5% (지방세법 시행령 제125조 제6항)
   · 공제액 = 연세액 × 납부기한 다음 날~12월 31일 일수 / 365 × 5%
     1월 334일 → 약 4.58% · 3월 275일 → 약 3.77% · 6월 184일 → 약 2.52%
     9월은 제2기분(연세액의 1/2) × 92/184 × 5% → 연세액의 약 1.25%
   · 승용차 세율 (지방세법 제127조 제1항 제1호)
     비영업용 1,000cc 이하 80원 · 1,600cc 이하 140원 · 초과 200원
     영업용   1,600cc 이하 18원 · 2,500cc 이하 19원 · 초과 24원
   · 차령 경감 (제127조 제1항 제2호): 비영업용 승용차, 각 기분 A/2 − (A/2×5%)(n−2), n=차령(2~12)
     → 차령 3년차 5%, 매년 5%p, 12년 이상 50%
   · 차령 = 과세연도 − 기산일 연도 + 1 (상반기 기산 기준, 시행령 제122조)
   · 지방교육세 = 자동차세액의 30% (지방세법 제151조)
   계산 코어는 window.CarTaxCalc 로 노출되어 테스트에서 직접 호출합니다.
   ========================================================================== */
(function () {
  'use strict';

  var YEAR = 2027;
  var DAYS_IN_YEAR = 365;
  var INTEREST_RATE = 0.05;
  var EDU_TAX_RATE = 0.30;
  var PREPAY_DAYS = { 1: 334, 3: 275, 6: 184, 9: 92 };

  var CC_RATES = {
    personal: [[1000, 80], [1600, 140], [Infinity, 200]],
    business: [[1600, 18], [2500, 19], [Infinity, 24]],
    light: [[Infinity, 80]]
  };

  var MIN_ANNUAL_ONLY_JAN_MAR = 100000; // 연세액 10만원 이하 → 1·3월만 연납 가능(위택스 안내)

  /* 신청 월별 연세액 대비 공제율 */
  function prepayRate(month) {
    month = Number(month);
    if (month === 9) {
      // 제2기분 세액(연세액의 1/2) × 92/184 × 5%
      return (PREPAY_DAYS[9] / 184) * INTEREST_RATE * 0.5;
    }
    if (!PREPAY_DAYS[month]) return 0;
    return (PREPAY_DAYS[month] / DAYS_IN_YEAR) * INTEREST_RATE;
  }

  /* 차령(2027년 기준) — 상반기 기산 기준: 과세연도 − 등록연도 + 1, 12년 초과는 12년으로 봄 */
  function ageOf(firstYear) {
    var raw = YEAR - Number(firstYear) + 1;
    return { raw: raw, n: Math.max(1, Math.min(12, raw)) };
  }

  /* 차령 경감률 — 비영업용 승용차(개인·경차)만 적용, 영업용은 0 */
  function ageReduction(vehicle, firstYear) {
    if (vehicle === 'business') return { raw: null, n: null, rate: 0 };
    var a = ageOf(firstYear);
    if (a.raw < 3) return { raw: a.raw, n: a.n, rate: 0 };
    return { raw: a.raw, n: a.n, rate: Math.min(0.5, 0.05 * (a.n - 2)) };
  }

  /* cc당 세액 */
  function ccRate(vehicle, cc) {
    var table = CC_RATES[vehicle] || CC_RATES.personal;
    cc = Math.max(0, Number(cc) || 0);
    for (var i = 0; i < table.length; i++) {
      if (cc <= table[i][0]) return table[i][1];
    }
    return table[table.length - 1][1];
  }

  /* 간편 계산: 배기량·차종·최초 등록연도 → 연세액(자동차세 + 지방교육세) */
  function calcAnnual(opts) {
    var vehicle = opts.vehicle || 'personal';
    var cc = Math.max(0, Number(opts.cc) || 0);
    var billableCc = vehicle === 'light' ? Math.min(cc, 1000) : cc;
    var rate = ccRate(vehicle, billableCc);
    var base = billableCc * rate;
    var red = ageReduction(vehicle, opts.firstYear);
    var autoTax = Math.round(base * (1 - red.rate));
    var eduTax = Math.round(autoTax * EDU_TAX_RATE);
    return {
      vehicle: vehicle,
      cc: billableCc,
      ccRate: rate,
      base: base,
      ageRaw: red.raw,
      ageN: red.n,
      reductionRate: red.rate,
      autoTax: autoTax,
      eduTax: eduTax,
      annualTotal: autoTax + eduTax
    };
  }

  /* 연세액 + 신청 월 → 공제액·납부액 */
  function calcPrepay(annualTotal, month) {
    annualTotal = Math.max(0, Math.round(Number(annualTotal) || 0));
    var rate = prepayRate(month);
    var saving = Math.round(annualTotal * rate);
    return {
      month: Number(month),
      rate: rate,
      saving: saving,
      payment: Math.max(0, annualTotal - saving)
    };
  }

  /* 전체 계산 */
  function calcCarTax(opts) {
    var annual, detail = null;
    if (opts.mode === 'simple') {
      detail = calcAnnual(opts);
      annual = detail.annualTotal;
    } else {
      annual = Math.max(0, Math.round(Number(opts.annual) || 0));
    }
    var prepay = calcPrepay(annual, opts.month);
    var table = [1, 3, 6, 9].map(function (m) {
      var p = calcPrepay(annual, m);
      return { month: m, rate: p.rate, saving: p.saving, payment: p.payment };
    });
    return { annualTotal: annual, detail: detail, prepay: prepay, table: table };
  }

  /* ------------------------------ UI ------------------------------ */

  function won(n) {
    return Math.round(Number(n) || 0).toLocaleString('ko-KR');
  }

  function pct(r) {
    return (Number(r) * 100).toFixed(2) + '%';
  }

  function $(id) {
    return document.getElementById(id);
  }

  var MONTH_HINT = {
    1: '2027년 1월 신청: 1월 16일~2월 1일 예정(1월 31일 일요일) · 2~12월분 공제',
    3: '3월 신청: 3월 16일~3월 31일 · 4~12월분 공제',
    6: '6월 신청: 6월 16일~6월 30일 · 7~12월분 공제',
    9: '9월 신청: 9월 16일~9월 30일 · 제2기분(10~12월분) 공제'
  };

  function readState() {
    var mode = document.querySelector('input[name="ct-mode"]:checked');
    var month = document.querySelector('input[name="ct-month"]:checked');
    return {
      mode: mode ? mode.value : 'direct',
      month: month ? Number(month.value) : 1,
      annual: $('ct-annual') ? $('ct-annual').value : '',
      vehicle: $('ct-vehicle') ? $('ct-vehicle').value : 'personal',
      cc: $('ct-cc') ? $('ct-cc').value : '',
      firstYear: $('ct-year') ? $('ct-year').value : 2022
    };
  }

  function buildYears() {
    var sel = $('ct-year');
    if (!sel) return;
    var html = '';
    for (var y = YEAR; y >= 1995; y--) {
      html += '<option value="' + y + '"' + (y === 2022 ? ' selected' : '') + '>' + y + '년</option>';
    }
    sel.innerHTML = html;
  }

  function render() {
    var st = readState();
    var res = calcCarTax(st);

    // 모드별 패널 표시
    var isSimple = st.mode === 'simple';
    $('ct-direct-panel').hidden = isSimple;
    $('ct-simple-panel').hidden = !isSimple;
    $('ct-row-auto').hidden = !isSimple;
    $('ct-row-edu').hidden = !isSimple;

    // 간편 계산 힌트
    if (isSimple) {
      var d = res.detail;
      var ageTxt;
      if (st.vehicle === 'business') {
        ageTxt = '영업용 승용차는 차령 경감이 적용되지 않아요.';
      } else if (d.ageRaw < 3) {
        ageTxt = '2027년 기준 차령 ' + d.ageRaw + '년 → 차령 3년 미만이라 경감 없음(3년차부터 5%).';
      } else {
        ageTxt = '2027년 기준 차령 ' + d.ageRaw + '년(계산 차령 ' + d.ageN + '년) → ' + Math.round(d.reductionRate * 100) + '% 경감 적용.';
      }
      $('ct-age-hint').textContent = ageTxt + ' 최초 등록연도만 반영(상반기 등록 기준)이라 하반기 등록 차량은 실제와 조금 다를 수 있어요.';
    }

    // 결과 숫자
    $('ct-saving').textContent = won(res.prepay.saving);
    $('ct-badge').textContent = st.month + '월 신청 · 약 ' + pct(res.prepay.rate);
    $('ct-sub').innerHTML = '연세액 <strong>' + won(res.annualTotal) + '원</strong> → 납부 예상액 <strong>' + won(res.prepay.payment) + '원</strong>';
    $('ct-avg').textContent = '연세액의 ' + pct(res.prepay.rate) + ' 절감 · 지방교육세 포함 연세액 기준';
    $('ct-month-hint').textContent = MONTH_HINT[st.month] || '';

    // 상세 내역
    if (isSimple && res.detail) {
      var dd = res.detail;
      $('ct-auto-note').textContent = won(dd.cc) + 'cc × ' + dd.ccRate + '원' + (dd.reductionRate > 0 ? ' · 차령 ' + Math.round(dd.reductionRate * 100) + '% 경감' : ' · 차령 경감 없음');
      $('ct-auto-val').textContent = won(dd.autoTax) + '원';
      $('ct-edu-val').textContent = won(dd.eduTax) + '원';
      $('ct-annual-note').textContent = '자동차세 ' + won(dd.autoTax) + '원 + 지방교육세 ' + won(dd.eduTax) + '원';
    } else {
      $('ct-annual-note').textContent = '직접 입력한 연세액';
    }
    $('ct-annual-val').textContent = won(res.annualTotal) + '원';
    $('ct-disc-note').textContent = st.month === 9
      ? '제2기분(연세액의 1/2) × 92/184 × 5% = ' + pct(res.prepay.rate)
      : '연세액 × ' + (PREPAY_DAYS[st.month] || 0) + '/365 × 5% = ' + pct(res.prepay.rate);
    $('ct-disc-val').textContent = '-' + won(res.prepay.saving) + '원';
    $('ct-pay-val').textContent = won(res.prepay.payment) + '원';
    $('ct-pay-note').textContent = PREPAY_DAYS[st.month] + '일분 공제 후';

    // 비교 표
    var tb = $('ct-table-body');
    var rows = '';
    res.table.forEach(function (row) {
      rows += '<tr' + (row.month === st.month ? ' class="is-active"' : '') + '>' +
        '<td>' + row.month + '월</td>' +
        '<td>' + pct(row.rate) + '</td>' +
        '<td class="save">' + won(row.saving) + '원</td>' +
        '<td>' + won(row.payment) + '원</td>' +
        '</tr>';
    });
    tb.innerHTML = rows;

    // 안내 문구
    var notes = [];
    if (res.annualTotal <= 0) {
      notes.push('연세액을 입력해 주세요.');
    } else if (res.annualTotal <= MIN_ANNUAL_ONLY_JAN_MAR) {
      notes.push('연세액이 10만원 이하인 차량은 1월·3월에만 연납 신청할 수 있어요(위택스 안내).');
    }
    if (st.month === 9) {
      notes.push('9월 연납은 제2기분(7~12월분)만 대상이에요. 1기분은 6월에 이미 납부했어요.');
    }
    if (isSimple) {
      if (st.vehicle === 'light') {
        notes.push('경차(경형자동차)는 취득세만 감면되고 자동차세 별도 감면은 없어요. 1,000cc 이하 세율(cc당 80원)이 적용돼요.');
      } else if (st.vehicle === 'business') {
        notes.push('영업용 승용차는 차령 경감이 없어요.');
      }
    }
    var notice = $('ct-notice');
    if (notes.length) {
      notice.innerHTML = notes.join('<br>');
      notice.hidden = false;
    } else {
      notice.hidden = true;
      notice.textContent = '';
    }
  }

  function init() {
    buildYears();
    var form = $('ct-form');
    if (!form) return;
    form.addEventListener('input', render);
    form.addEventListener('change', render);
    render();
  }

  var CarTaxCalc = {
    YEAR: YEAR,
    INTEREST_RATE: INTEREST_RATE,
    EDU_TAX_RATE: EDU_TAX_RATE,
    PREPAY_DAYS: PREPAY_DAYS,
    CC_RATES: CC_RATES,
    prepayRate: prepayRate,
    ageOf: ageOf,
    ageReduction: ageReduction,
    ccRate: ccRate,
    calcAnnual: calcAnnual,
    calcPrepay: calcPrepay,
    calcCarTax: calcCarTax
  };

  if (typeof window !== 'undefined') window.CarTaxCalc = CarTaxCalc;
  if (typeof module !== 'undefined' && module.exports) module.exports = CarTaxCalc;

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})();
