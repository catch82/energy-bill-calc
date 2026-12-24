/* ==========================================================================
   2026·2027 최저시급 주휴수당·월급 계산기 — min-wage/app.js
   공식 기준 (확인일 2026-12-24)
   · 2027년 최저시급 10,700원 (고용노동부 고시 제2026-60호, 2026-08-05)
     2027.1.1 ~ 2027.12.31 적용 · 주 40시간(209시간) 월 환산 2,236,300원
   · 2026년 최저시급 10,320원 (고용노동부 고시 제2025-47호)
     2026.1.1 ~ 2026.12.31 적용 · 주 40시간(209시간) 월 환산 2,156,880원
   · 기본 적용 연도는 2027년이며, 상단 연도 토글로 2026년 기준도 계산할 수 있습니다.
   · 주휴수당: 1주 소정근로시간 15시간 이상 + 소정근로일 개근
     주휴시간 = min(주 근무시간, 40) ÷ 40 × 8  (최대 8시간)
     주휴수당 = 주휴시간 × 시급
   · 월 환산: 월 소정근로시간 = round((주 근무 + 주휴) × 4.345)
     40시간 풀타임 → 209시간 (고용노동부 월 환산 기준과 동일)
   계산 코어는 window.MinWageCalc 로 노출됩니다.
   ========================================================================== */
(function () {
  'use strict';

  var MIN_WAGE_2026 = 10320;
  var MIN_WAGE_2027 = 10700;
  var MIN_WAGE_BY_YEAR = { '2026': MIN_WAGE_2026, '2027': MIN_WAGE_2027 };
  var DEFAULT_YEAR = 2027;
  var WEEKLY_LEAVE_MIN_HOURS = 15;
  var WEEKS_PER_MONTH = 4.345;
  var STANDARD_MONTH_HOURS = 209;

  function yearOf(value) {
    var y = Number(value);
    return MIN_WAGE_BY_YEAR[String(y)] ? y : DEFAULT_YEAR;
  }

  function minWageOf(year) {
    return MIN_WAGE_BY_YEAR[String(yearOf(year))];
  }

  function calcMinWage(opts) {
    opts = opts || {};
    var year = yearOf(opts.year);
    var minWage = minWageOf(year);
    var hourly = Math.max(0, Number(opts.hourly) || 0);
    var hoursPerDay = Math.max(0, Number(opts.hoursPerDay) || 0);
    var daysPerWeek = Math.max(0, Number(opts.daysPerWeek) || 0);
    var extra = Math.max(0, Math.round(Number(opts.extra) || 0));

    var weeklyWork = hoursPerDay * daysPerWeek;
    var hasLeave = weeklyWork >= WEEKLY_LEAVE_MIN_HOURS;
    var leaveHours = hasLeave ? (Math.min(weeklyWork, 40) / 40) * 8 : 0;
    var workPay = Math.round(weeklyWork * hourly);
    var leavePay = Math.round(leaveHours * hourly);
    var weeklyPay = workPay + leavePay;

    var monthlyHours = Math.round((weeklyWork + leaveHours) * WEEKS_PER_MONTH);
    var monthlyBase = Math.round(monthlyHours * hourly);
    var monthlyTotal = monthlyBase + extra;

    var isBelowMinWage = hourly < minWage;
    var shortfallPerHour = Math.max(0, minWage - hourly);
    var shortfallMonthly = Math.round(shortfallPerHour * monthlyHours);

    return {
      year: year,
      minWage: minWage,
      hourly: hourly,
      hoursPerDay: hoursPerDay,
      daysPerWeek: daysPerWeek,
      extra: extra,
      weeklyWork: weeklyWork,
      hasLeave: hasLeave,
      leaveHours: leaveHours,
      workPay: workPay,
      leavePay: leavePay,
      weeklyPay: weeklyPay,
      monthlyHours: monthlyHours,
      monthlyBase: monthlyBase,
      monthlyTotal: monthlyTotal,
      isBelowMinWage: isBelowMinWage,
      shortfallPerHour: shortfallPerHour,
      shortfallMonthly: shortfallMonthly,
      meetsStandardHours: monthlyHours === STANDARD_MONTH_HOURS && weeklyWork === 40
    };
  }

  function num(n) {
    return Math.round(Number(n) || 0).toLocaleString('ko-KR');
  }

  function hoursStr(h) {
    var x = Math.round((Number(h) || 0) * 100) / 100;
    return x.toLocaleString('ko-KR', { maximumFractionDigits: 2 }) + '시간';
  }

  function $(id) {
    return document.getElementById(id);
  }

  function readYear() {
    var checked = document.querySelector('input[name="mw-year"]:checked');
    return yearOf(checked ? checked.value : DEFAULT_YEAR);
  }

  function readState() {
    return {
      year: readYear(),
      hourly: $('mw-hourly').value,
      hoursPerDay: $('mw-hours').value,
      daysPerWeek: $('mw-days').value,
      extra: $('mw-extra').value
    };
  }

  function render() {
    var st = readState();
    var r = calcMinWage(st);

    // 연도 기준 안내
    $('mw-year-note').textContent = r.year + '년 최저시급 ' + num(r.minWage) + '원 기준 · 주 40시간 월 환산 ' +
      num(r.minWage * STANDARD_MONTH_HOURS) + '원(209시간)으로 최저시급 미달 여부를 판정해요.';
    if ($('mw-hourly-hint')) $('mw-hourly-hint').textContent = r.year + ' 최저시급 ' + num(r.minWage) + '원';

    // 배지 · 금액
    $('mw-monthly').textContent = num(r.monthlyTotal);
    $('mw-sub').innerHTML = '시급 <strong>' + num(r.hourly) + '원</strong> · 주 ' + hoursStr(r.weeklyWork) + '(' + num(r.daysPerWeek) + '일×' + hoursStr(r.hoursPerDay) + ') · 주휴 ' + hoursStr(r.leaveHours) + ' · 월 ' + num(r.monthlyHours) + '시간';
    $('mw-avg').textContent = '월 소정근로시간 ' + num(r.monthlyHours) + '시간 = (주 ' + hoursStr(r.weeklyWork + r.leaveHours) + ' × 4.345주) 반올림' +
      (r.meetsStandardHours ? ' · 고용노동부 월 환산 기준(209시간)과 같아요' : '');

    var badgeMin = $('mw-badge-min');
    if (r.isBelowMinWage) {
      badgeMin.textContent = '최저시급 미달';
      badgeMin.className = 'badge badge--rose';
    } else if (r.hourly === r.minWage) {
      badgeMin.textContent = r.year + ' 최저시급과 같음';
      badgeMin.className = 'badge badge--emerald';
    } else {
      badgeMin.textContent = '최저시급 이상';
      badgeMin.className = 'badge badge--emerald';
    }

    // 미니 박스
    $('mw-mini-leave-status').textContent = r.hasLeave ? '발생' : '미발생';
    $('mw-mini-leave-status').className = 'v ' + (r.hasLeave ? 'is-emerald' : 'is-rose');
    $('mw-mini-leave-hours').textContent = hoursStr(r.leaveHours);
    $('mw-mini-leave-pay').textContent = num(r.leavePay) + '원';
    $('mw-mini-weekly').textContent = num(r.weeklyPay) + '원';

    // 계산 내역
    $('mw-week-hint').textContent = '주 근무시간 = ' + hoursStr(r.hoursPerDay) + ' × ' + num(r.daysPerWeek) + '일 = ' + hoursStr(r.weeklyWork) + ' (휴게시간 제외한 소정근로시간)';
    $('mw-row-worktime').textContent = hoursStr(r.weeklyWork);
    $('mw-row-worktime-note').textContent = num(r.hoursPerDay) + '시간 × ' + num(r.daysPerWeek) + '일';
    $('mw-row-workpay').textContent = num(r.workPay) + '원';
    $('mw-row-workpay-note').textContent = hoursStr(r.weeklyWork) + ' × ' + num(r.hourly) + '원';
    $('mw-row-leavehours').textContent = hoursStr(r.leaveHours);
    $('mw-row-leavehours-note').textContent = r.hasLeave
      ? '주 15시간 이상 → (주 ' + hoursStr(Math.min(r.weeklyWork, 40)) + ' ÷ 40) × 8' + (r.weeklyWork > 40 ? ' (최대 8시간)' : '')
      : '주 15시간 미만 → 주휴수당 없음';
    $('mw-row-leavepay').textContent = num(r.leavePay) + '원';
    $('mw-row-leavepay-note').textContent = hoursStr(r.leaveHours) + ' × ' + num(r.hourly) + '원';
    $('mw-row-weekly').textContent = num(r.weeklyPay) + '원';
    $('mw-row-monthhours').textContent = num(r.monthlyHours) + '시간';
    $('mw-row-monthhours-note').textContent = '(' + hoursStr(r.weeklyWork) + ' + 주휴 ' + hoursStr(r.leaveHours) + ') × 4.345주 = ' + (Math.round((r.weeklyWork + r.leaveHours) * WEEKS_PER_MONTH * 100) / 100).toLocaleString('ko-KR') + ' → 반올림';
    $('mw-row-monthbase').textContent = num(r.monthlyBase) + '원';
    $('mw-row-monthbase-note').textContent = num(r.monthlyHours) + '시간 × ' + num(r.hourly) + '원';
    $('mw-row-extra').textContent = num(r.extra) + '원';
    $('mw-row-total').textContent = num(r.monthlyTotal) + '원';

    // 안내 문구
    var notes = [];
    if (r.hourly <= 0) {
      notes.push('시급을 입력해 주세요.');
    } else if (r.isBelowMinWage) {
      notes.push('<strong>' + r.year + '년 최저시급 ' + num(r.minWage) + '원보다 ' + num(r.shortfallPerHour) + '원 낮아요.</strong> 월 기준 약 ' + num(r.shortfallMonthly) + '원 부족해요(월 ' + num(r.monthlyHours) + '시간 기준). 최저임금 미달은 법 위반이에요.');
    }
    if (r.weeklyWork > 0 && !r.hasLeave) {
      notes.push('주 ' + hoursStr(r.weeklyWork) + '은 15시간 미만이라 주휴수당이 발생하지 않아요.');
    } else if (r.hasLeave) {
      notes.push('주 ' + hoursStr(r.weeklyWork) + '은 15시간 이상이라, 소정근로일을 개근하면 주휴수당 ' + num(r.leavePay) + '원이 발생해요.');
    }
    if (r.weeklyWork > 52) {
      notes.push('주 근무시간이 52시간을 넘어요. 근로기준법상 주 최대 근로시간(연장 포함 52시간)을 확인해 보세요.');
    }
    var notice = $('mw-notice');
    if (notes.length) {
      notice.innerHTML = notes.join('<br>');
      notice.hidden = false;
    } else {
      notice.hidden = true;
      notice.textContent = '';
    }
  }

  function init() {
    var form = $('mw-form');
    if (!form) return;
    form.addEventListener('input', render);
    form.addEventListener('change', render);
    var presets = $('mw-presets');
    if (presets) {
      presets.addEventListener('click', function (e) {
        var btn = e.target.closest('button[data-hours]');
        if (!btn) return;
        $('mw-hours').value = btn.getAttribute('data-hours');
        $('mw-days').value = btn.getAttribute('data-days');
        render();
      });
    }
    var hourly = $('mw-hourly');
    if (hourly) {
      hourly.addEventListener('blur', function () {
        if (hourly.value !== '' && !isNaN(Number(hourly.value))) render();
      });
    }
    // 적용 연도 토글: 시급을 그대로 두었다면(직전 연도 최저시급과 같으면) 새 연도 최저시급으로 함께 바꿔 줍니다.
    var yearToggle = $('mw-year-toggle');
    var currentYear = readYear();
    if (yearToggle) {
      yearToggle.addEventListener('change', function () {
        var nextYear = readYear();
        if (nextYear !== currentYear && hourly) {
          var cur = Number(hourly.value);
          if (hourly.value !== '' && cur === minWageOf(currentYear)) {
            hourly.value = String(minWageOf(nextYear));
          }
        }
        currentYear = nextYear;
        render();
      });
    }
    render();
  }

  var MinWageCalc = {
    MIN_WAGE_2026: MIN_WAGE_2026,
    MIN_WAGE_2027: MIN_WAGE_2027,
    MIN_WAGE_BY_YEAR: MIN_WAGE_BY_YEAR,
    DEFAULT_YEAR: DEFAULT_YEAR,
    WEEKLY_LEAVE_MIN_HOURS: WEEKLY_LEAVE_MIN_HOURS,
    WEEKS_PER_MONTH: WEEKS_PER_MONTH,
    STANDARD_MONTH_HOURS: STANDARD_MONTH_HOURS,
    minWageOf: minWageOf,
    calcMinWage: calcMinWage
  };

  if (typeof window !== 'undefined') window.MinWageCalc = MinWageCalc;
  if (typeof module !== 'undefined' && module.exports) module.exports = MinWageCalc;

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})();
