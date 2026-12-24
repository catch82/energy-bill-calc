/* ==========================================================================
   연말정산 환급액 간이 계산기 — year-end-tax/app.js
   2026년 귀속(2027년 1월 정산) · 국세청 공개 기준 확인일 2026-12-24
   모든 금액 단위는 '만원'(계산 내부)이며 화면 표시는 원 단위로 반올림합니다.

   · 근로소득공제 (소득세법 제47조): 500만원 이하 70% / 1,500 이하 350 + 40% /
     4,500 이하 750 + 15% / 1억 이하 1,200 + 5% / 초과 1,475 + 2% (한도 2,000만원)
   · 기본공제: 1인당 150만원 (부양가족 수에 본인 포함)
   · 신용카드 등 소득공제 (조특법 제126조의2): 총급여 25% 초과분 × 15%
     한도 300만원(총급여 7,000만원 이하) / 250만원(초과) — 자녀 수 상향·추가공제 미반영
   · 의료비 세액공제: (의료비 − 총급여 3%) × 15% (부양가족 700만원 한도 미적용)
   · 교육비 세액공제: 교육비 × 15% (1인당 한도 미적용)
   · 월세 세액공제 (조특법 제95조의2): 총급여 5,500만원 이하 17%, 8,000만원 이하 15%,
     월세액 연 1,000만원 한도, 총급여 8,000만원 초과 시 0
   · 연금저축·IRP 세액공제 (소득세법 제59조의3): 납입액 연 900만원 한도,
     총급여 5,500만원 이하 16.5%, 5,500만원 초과 13.2% (지방소득세 포함 비율)
   · 종합소득세 기본세율 (소득세법 제55조): 6%~45% 누진, 누진공제는 국세청 표 기준
   계산 코어는 window.YearEndTaxCalc 로 노출됩니다.
   ========================================================================== */
(function () {
  'use strict';

  var CONST = {
    earnedCap: 2000,
    basicPerPerson: 150,
    cardThresholdRate: 0.25,
    cardCreditRate: 0.15,
    cardLimitLow: 300,
    cardLimitHigh: 250,
    cardLimitCut: 7000,
    medicalThresholdRate: 0.03,
    medicalRate: 0.15,
    eduRate: 0.15,
    rentRateLow: 0.17,
    rentRateHigh: 0.15,
    rentLimit: 1000,
    rentCutHigh: 8000,
    rentCutLow: 5500,
    // 연금저축·IRP 세액공제율 (소득세법 제59조의3, 지방소득세 포함)
    // 총급여 5,500만원 이하 16.5% · 5,500만원 초과 13.2%
    pensionRateUnder: 0.165,
    pensionRateOver: 0.132,
    pensionLimit: 900,
    pensionCut: 5500
  };

  var BRACKETS = [
    { upper: 1400, rate: 0.06, prog: 0, label: '1,400만원 이하 · 6%' },
    { upper: 5000, rate: 0.15, prog: 126, label: '5,000만원 이하 · 15%' },
    { upper: 8800, rate: 0.24, prog: 576, label: '8,800만원 이하 · 24%' },
    { upper: 15000, rate: 0.35, prog: 1544, label: '1억 5,000만원 이하 · 35%' },
    { upper: 30000, rate: 0.38, prog: 1994, label: '3억원 이하 · 38%' },
    { upper: 50000, rate: 0.40, prog: 2594, label: '5억원 이하 · 40%' },
    { upper: 100000, rate: 0.42, prog: 3594, label: '10억원 이하 · 42%' },
    { upper: Infinity, rate: 0.45, prog: 6594, label: '10억원 초과 · 45%' }
  ];

  /* ---------- 계산 코어 (단위: 만원) ---------- */

  function earnedDeduction(gross) {
    gross = Math.max(0, Number(gross) || 0);
    var d;
    if (gross <= 500) d = gross * 0.7;
    else if (gross <= 1500) d = 350 + (gross - 500) * 0.4;
    else if (gross <= 4500) d = 750 + (gross - 1500) * 0.15;
    else if (gross <= 10000) d = 1200 + (gross - 4500) * 0.05;
    else d = 1475 + (gross - 10000) * 0.02;
    d = Math.min(d, CONST.earnedCap);
    return Math.min(d, gross);
  }

  function basicDeduction(family) {
    family = Math.max(1, Number(family) || 1);
    return CONST.basicPerPerson * family;
  }

  function cardDeduction(gross, card) {
    gross = Math.max(0, Number(gross) || 0);
    card = Math.max(0, Number(card) || 0);
    var threshold = gross * CONST.cardThresholdRate;
    var eligible = Math.max(0, card - threshold);
    var limit = gross <= CONST.cardLimitCut ? CONST.cardLimitLow : CONST.cardLimitHigh;
    var raw = eligible * CONST.cardCreditRate;
    var deduction = Math.min(raw, limit);
    return {
      threshold: threshold,
      eligible: eligible,
      limit: limit,
      raw: raw,
      deduction: deduction,
      passed: eligible > 0,
      limitHit: raw > limit
    };
  }

  function bracketOf(taxable) {
    for (var i = 0; i < BRACKETS.length; i++) {
      if (taxable <= BRACKETS[i].upper) return BRACKETS[i];
    }
    return BRACKETS[BRACKETS.length - 1];
  }

  function incomeTax(taxable) {
    taxable = Math.max(0, Number(taxable) || 0);
    if (taxable <= 0) return 0;
    var b = bracketOf(taxable);
    return Math.max(0, taxable * b.rate - b.prog);
  }

  function calcYearEnd(input) {
    var gross = Math.max(0, Number(input.gross) || 0);
    var family = Math.max(1, Number(input.family) || 1);
    var card = Math.max(0, Number(input.card) || 0);
    var medical = Math.max(0, Number(input.medical) || 0);
    var edu = Math.max(0, Number(input.edu) || 0);
    var rent = Math.max(0, Number(input.rent) || 0);
    var rentOk = !!input.rentOk;
    var pension = Math.max(0, Number(input.pension) || 0);
    var hasPaid = input.paid !== null && input.paid !== undefined && input.paid !== '' && isFinite(Number(input.paid));
    var paid = hasPaid ? Math.max(0, Number(input.paid)) : null;

    // 소득공제
    var earned = earnedDeduction(gross);
    var earnedIncome = Math.max(0, gross - earned);
    var basic = Math.min(basicDeduction(family), earnedIncome);
    var cardD = cardDeduction(gross, card);
    var taxable = Math.max(0, earnedIncome - basic - cardD.deduction);

    // 산출세액
    var bracket = bracketOf(taxable);
    var outputTax = incomeTax(taxable);

    // 세액공제 — 의료비
    var medicalThreshold = gross * CONST.medicalThresholdRate;
    var medicalExcess = Math.max(0, medical - medicalThreshold);
    var medicalCredit = medicalExcess * CONST.medicalRate;

    // 세액공제 — 교육비
    var eduCredit = edu * CONST.eduRate;

    // 세액공제 — 월세
    var rentRate = 0;
    var rentReason = '';
    if (!rentOk) rentReason = 'requirements';
    else if (rent <= 0) rentReason = 'empty';
    else if (gross <= CONST.rentCutLow) rentRate = CONST.rentRateLow;
    else if (gross <= CONST.rentCutHigh) rentRate = CONST.rentRateHigh;
    else rentReason = 'income';

    var rentBase = Math.min(rent, CONST.rentLimit);
    var rentCredit = (rentOk && rentRate > 0) ? rentBase * rentRate : 0;

    // 세액공제 — 연금저축·IRP (총급여 5,500만원 이하 16.5%, 초과 13.2%)
    var pensionRate = gross <= CONST.pensionCut ? CONST.pensionRateUnder : CONST.pensionRateOver;
    var pensionBase = Math.min(pension, CONST.pensionLimit);
    var pensionCredit = pensionBase * pensionRate;

    var creditTotal = medicalCredit + eduCredit + rentCredit + pensionCredit;
    var creditApplied = Math.min(creditTotal, outputTax);
    var decisionTax = Math.max(0, outputTax - creditTotal);

    // 절세 효과 (신용카드 소득공제 + 세액공제)
    var outputNoCard = incomeTax(Math.max(0, earnedIncome - basic));
    var cardTaxSaved = Math.max(0, outputNoCard - outputTax);
    var creditSaved = Math.min(creditTotal, outputTax);
    var totalSaving = cardTaxSaved + creditSaved;

    var refund = hasPaid ? paid - decisionTax : null;

    return {
      gross: gross, family: family, card: card, medical: medical, edu: edu, rent: rent,
      rentOk: rentOk, pension: pension, hasPaid: hasPaid, paid: paid,
      earned: earned, earnedIncome: earnedIncome, basic: basic,
      cardThreshold: cardD.threshold, cardEligible: cardD.eligible, cardLimit: cardD.limit,
      cardRaw: cardD.raw, cardDeduction: cardD.deduction, cardPassed: cardD.passed, cardLimitHit: cardD.limitHit,
      taxable: taxable, bracketLabel: bracket.label, taxRate: bracket.rate, outputTax: outputTax,
      medicalThreshold: medicalThreshold, medicalExcess: medicalExcess, medicalCredit: medicalCredit,
      eduCredit: eduCredit,
      rentRate: rentRate, rentBase: rentBase, rentCredit: rentCredit, rentReason: rentReason,
      pensionRate: pensionRate, pensionBase: pensionBase, pensionCredit: pensionCredit,
      creditTotal: creditTotal, creditApplied: creditApplied, decisionTax: decisionTax,
      cardTaxSaved: cardTaxSaved, creditSaved: creditSaved, totalSaving: totalSaving,
      refund: refund
    };
  }

  /* ---------- 표시 도우미 ---------- */

  function toWon(man) {
    return Math.round((Number(man) || 0) * 10000);
  }

  function won(n) {
    return Math.round(Number(n) || 0).toLocaleString('ko-KR');
  }

  function man(v) {
    var x = Math.round((Number(v) || 0) * 10) / 10;
    return x.toLocaleString('ko-KR', { maximumFractionDigits: 1 });
  }

  function pct(r) {
    return (Math.round((Number(r) || 0) * 1000) / 10) + '%';
  }

  function $(id) {
    return document.getElementById(id);
  }

  function readState() {
    var paidRaw = $('yt-paid') ? $('yt-paid').value : '';
    return {
      gross: $('yt-gross').value,
      family: $('yt-family').value,
      card: $('yt-card').value,
      medical: $('yt-medical').value,
      edu: $('yt-edu').value,
      rent: $('yt-rent').value,
      rentOk: $('yt-rent-ok').checked,
      pension: $('yt-pension').value,
      paid: paidRaw === '' ? null : paidRaw
    };
  }

  function cardHtml(o) {
    return '<div class="credit-card' + (o.off ? ' is-off' : '') + '">' +
      '<div class="credit-head">' +
        '<span class="credit-title">' + o.title + ' <span class="credit-tag' + (o.tagClass ? ' ' + o.tagClass : '') + '">' + o.tag + '</span></span>' +
        '<span class="credit-amount' + (o.amount === 0 ? ' is-zero' : '') + '">' + won(toWon(o.amount)) + '원</span>' +
      '</div>' +
      '<p class="credit-detail">' + o.detail + '</p>' +
    '</div>';
  }

  function render() {
    var st = readState();
    var r = calcYearEnd(st);

    // 결과 카드
    var label, badge, badgeClass, amount, unit, sub, avg;
    if (r.hasPaid) {
      var refundWon = toWon(r.refund);
      if (refundWon >= 0) {
        label = '예상 환급액';
        badge = '환급 예상';
        badgeClass = 'badge--emerald';
      } else {
        label = '예상 추가납부액';
        badge = '추가납부 예상';
        badgeClass = 'badge--rose';
      }
      amount = won(Math.abs(refundWon));
      unit = '원';
      sub = '결정세액 <strong>' + won(toWon(r.decisionTax)) + '원</strong> − 기납부세액 <strong>' + won(toWon(r.paid)) + '원</strong>';
      avg = '기납부세액은 급여명세서의 소득세 누계(지방소득세 제외) 기준이에요';
    } else {
      label = '절세 예상액 · 세액공제 + 카드 소득공제';
      badge = '절세 예상';
      badgeClass = 'badge--emerald';
      amount = won(toWon(r.totalSaving));
      unit = '원';
      sub = '세액공제 합계 <strong>' + won(toWon(r.creditSaved)) + '원</strong> · 신용카드 소득공제로 <strong>' + won(toWon(r.cardTaxSaved)) + '원</strong> 절세';
      avg = '기납부세액을 입력하면 환급/추가납부를 추정해 드려요';
    }
    $('yt-label').textContent = label;
    $('yt-badge').textContent = badge;
    $('yt-badge').className = 'badge ' + badgeClass;
    $('yt-amount').textContent = amount;
    $('yt-unit').textContent = unit;
    $('yt-sub').innerHTML = sub;
    $('yt-avg').textContent = avg;

    // 미니 박스
    $('yt-mini-output').textContent = won(toWon(r.outputTax)) + '원';
    $('yt-mini-credit').textContent = won(toWon(r.creditSaved)) + '원';
    $('yt-mini-decision').textContent = won(toWon(r.decisionTax)) + '원';
    $('yt-mini-saving').textContent = won(toWon(r.totalSaving)) + '원';

    // 계산 흐름 표
    $('yt-row-gross').textContent = won(toWon(r.gross)) + '원';
    $('yt-row-earned-note').textContent = '총급여 ' + man(r.gross) + '만원 구간 공제율 적용 · 한도 2,000만원';
    $('yt-row-earned').textContent = '-' + won(toWon(r.earned)) + '원';
    $('yt-row-earned-income').textContent = won(toWon(r.earnedIncome)) + '원';
    $('yt-row-basic-note').textContent = '부양가족 ' + r.family + '명 × 150만원';
    $('yt-row-basic').textContent = '-' + won(toWon(r.basic)) + '원';
    $('yt-row-card-note').textContent = '총급여 25%(' + man(r.cardThreshold) + '만원) 초과분 ' + man(r.cardEligible) + '만원 × 15% · 한도 ' + man(r.cardLimit) + '만원';
    $('yt-row-card').textContent = '-' + won(toWon(r.cardDeduction)) + '원';
    $('yt-row-taxable').textContent = won(toWon(r.taxable)) + '원';
    $('yt-row-output-note').textContent = '과세표준 ' + man(r.taxable) + '만원 · ' + r.bracketLabel + (r.taxable > 1400 ? ' (누진공제 적용)' : '');
    $('yt-row-output').textContent = won(toWon(r.outputTax)) + '원';
    $('yt-row-medical-note').textContent = '총급여 3%(' + man(r.medicalThreshold) + '만원) 초과분 ' + man(r.medicalExcess) + '만원 × 15%';
    $('yt-row-medical').textContent = '-' + won(toWon(r.medicalCredit)) + '원';
    $('yt-row-edu-note').textContent = '교육비 ' + man(r.edu) + '만원 × 15%';
    $('yt-row-edu').textContent = '-' + won(toWon(r.eduCredit)) + '원';
    $('yt-row-rent-note').textContent = r.rentRate > 0
      ? '월세 ' + man(r.rentBase) + '만원(한도 1,000만원) × ' + pct(r.rentRate)
      : (r.rentReason === 'requirements' ? '요건 체크 필요' : (r.rentReason === 'income' ? '총급여 8,000만원 초과로 대상 아님' : '입력 없음'));
    $('yt-row-rent').textContent = '-' + won(toWon(r.rentCredit)) + '원';
    $('yt-row-pension-note').textContent = '납입 ' + man(r.pensionBase) + '만원(한도 900만원) × ' + pct(r.pensionRate);
    $('yt-row-pension').textContent = '-' + won(toWon(r.pensionCredit)) + '원';
    $('yt-row-credit-total').textContent = '-' + won(toWon(r.creditSaved)) + '원';
    $('yt-row-decision').textContent = won(toWon(r.decisionTax)) + '원';

    // 항목별 카드
    var cards = [];
    cards.push(cardHtml({
      title: '신용카드 등 소득공제',
      tag: r.cardPassed ? '문턱 통과' : '문턱 미달',
      tagClass: r.cardPassed ? '' : 'credit-tag--off',
      off: !r.cardPassed,
      amount: r.cardDeduction,
      detail: '문턱 총급여 25% = <strong>' + man(r.cardThreshold) + '만원</strong> · 사용액 ' + man(r.card) + '만원 중 초과분 <strong>' + man(r.cardEligible) + '만원</strong> × 15% = ' + man(r.cardRaw) + '만원' +
        (r.cardLimitHit ? ' → 한도 ' + man(r.cardLimit) + '만원 적용' : ' (한도 ' + man(r.cardLimit) + '만원 이내)') +
        '. 체크카드·현금영수증은 공제율 30%라 실제로는 더 유리할 수 있어요.'
    }));
    cards.push(cardHtml({
      title: '의료비 세액공제',
      tag: r.medicalExcess > 0 ? '문턱 통과' : (r.medical > 0 ? '문턱 미달' : '입력 없음'),
      tagClass: r.medicalExcess > 0 ? '' : 'credit-tag--off',
      off: r.medicalExcess <= 0,
      amount: r.medicalCredit,
      detail: '문턱 총급여 3% = <strong>' + man(r.medicalThreshold) + '만원</strong> · 의료비 ' + man(r.medical) + '만원 중 초과분 <strong>' + man(r.medicalExcess) + '만원</strong> × 15% = ' + man(r.medicalCredit) + '만원'
    }));
    cards.push(cardHtml({
      title: '교육비 세액공제',
      tag: r.eduCredit > 0 ? '적용' : '입력 없음',
      tagClass: r.eduCredit > 0 ? '' : 'credit-tag--off',
      off: r.eduCredit <= 0,
      amount: r.eduCredit,
      detail: '교육비 ' + man(r.edu) + '만원 × 15% = ' + man(r.eduCredit) + '만원 · 취학전·초중고 1인당 300만원, 대학생 1인당 900만원 한도(이 계산기는 한도 미적용)'
    }));
    var rentTag, rentTagClass;
    if (r.rentCredit > 0) { rentTag = '적용 · ' + pct(r.rentRate); rentTagClass = ''; }
    else if (r.rentReason === 'requirements') { rentTag = '요건 미확인'; rentTagClass = 'credit-tag--warn'; }
    else if (r.rentReason === 'income') { rentTag = '총급여 초과'; rentTagClass = 'credit-tag--warn'; }
    else { rentTag = '입력 없음'; rentTagClass = 'credit-tag--off'; }
    cards.push(cardHtml({
      title: '월세 세액공제',
      tag: rentTag,
      tagClass: rentTagClass,
      off: r.rentCredit <= 0,
      amount: r.rentCredit,
      detail: '총급여 5,500만원 이하 17% · 8,000만원 이하 15% · 월세액 연 1,000만원 한도 · 무주택 세대주 요건 확인 필요' +
        (r.rentCredit > 0 ? ' → 월세 ' + man(r.rentBase) + '만원 × ' + pct(r.rentRate) + ' = ' + man(r.rentCredit) + '만원' : '')
    }));
    cards.push(cardHtml({
      title: '연금저축·IRP 세액공제',
      tag: r.pensionCredit > 0 ? '적용 · ' + pct(r.pensionRate) : '입력 없음',
      tagClass: r.pensionCredit > 0 ? '' : 'credit-tag--off',
      off: r.pensionCredit <= 0,
      amount: r.pensionCredit,
      detail: '납입 ' + man(r.pension) + '만원 중 공제대상 ' + man(r.pensionBase) + '만원(합산 한도 900만원 · 연금저축만이면 600만원) × ' + pct(r.pensionRate) + ' = ' + man(r.pensionCredit) + '만원 (지방소득세 포함)'
    }));
    $('yt-credit-list').innerHTML = cards.join('');

    // 안내 문구
    var notes = [];
    if (r.gross <= 0) notes.push('총급여를 입력해 주세요.');
    if (r.medicalExcess > 700) {
      notes.push('의료비 공제대상 금액(' + man(r.medicalExcess) + '만원)이 700만원을 넘어요. 부양가족 의료비는 연 700만원 한도(본인·65세 이상·6세 이하·장애인 의료비는 한도 없음)예요.');
    }
    if (r.rent > 0 && !r.rentOk) notes.push('월세 공제 요건 체크가 꺼져 있어 월세 세액공제를 반영하지 않았어요.');
    if (r.rentOk && r.rent > 0 && r.rentReason === 'income') notes.push('총급여 8,000만원 초과로 월세 세액공제 대상이 아니에요.');
    if (r.edu > 300) notes.push('교육비는 1인당 한도(취학전·초중고 300만원, 대학 900만원)가 있어요 — 이 계산기는 한도를 적용하지 않았어요.');
    if (r.hasPaid && r.outputTax > 0 && r.creditTotal > r.outputTax) notes.push('세액공제 합계가 산출세액보다 커서 산출세액까지만 반영했어요(초과분 소멸).');
    var notice = $('yt-notice');
    if (notes.length) {
      notice.innerHTML = notes.join('<br>');
      notice.hidden = false;
    } else {
      notice.hidden = true;
      notice.textContent = '';
    }
  }

  function init() {
    var form = $('yt-form');
    if (!form) return;
    form.addEventListener('input', render);
    form.addEventListener('change', render);
    render();
  }

  var YearEndTaxCalc = {
    CONST: CONST,
    BRACKETS: BRACKETS,
    earnedDeduction: earnedDeduction,
    basicDeduction: basicDeduction,
    cardDeduction: cardDeduction,
    incomeTax: incomeTax,
    calcYearEnd: calcYearEnd
  };

  if (typeof window !== 'undefined') window.YearEndTaxCalc = YearEndTaxCalc;
  if (typeof module !== 'undefined' && module.exports) module.exports = YearEndTaxCalc;

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})();
