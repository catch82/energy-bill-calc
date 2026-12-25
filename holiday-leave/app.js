/* ==========================================================================
   2027 공휴일·황금연휴·연차 계산기 (/holiday-leave/)
   - 데이터: 우주항공청 「2027년 월력요항」(2026-06-29) · 한국천문연구원 2027 달력자료
             · 「관공서의 공휴일에 관한 규정」 (대통령령 제36290호, 2026-04-30 일부개정)
   - 모든 계산은 브라우저 안에서만 하며 서버로 아무것도 보내지 않습니다.
   ========================================================================== */
(function (global) {
  'use strict';

  var YEAR = 2027;
  var WD_SHORT = ['일', '월', '화', '수', '목', '금', '토'];
  var WD_FULL = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
  var SITE = 'https://catch82.github.io/energy-bill-calc/holiday-leave/';

  /* 2027년 관공서 공휴일 24일 (일요일 4일·토요일 5일·평일 15일 포함) — kind: 'holiday' 일반 공휴일 / 'sub' 대체공휴일 */
  var HOLIDAYS = [
    { date: '2027-01-01', name: '신정', short: '신정', group: '신정', sub: '1월 1일', kind: 'holiday' },
    { date: '2027-02-06', name: '설날 연휴', short: '설날', group: '설날', sub: '음력 12월 30일 · 설날 전날', kind: 'holiday' },
    { date: '2027-02-07', name: '설날', short: '설날', group: '설날', sub: '음력 1월 1일 · 일요일과 겹침', kind: 'holiday' },
    { date: '2027-02-08', name: '설날 연휴', short: '설날', group: '설날', sub: '음력 1월 2일 · 설날 다음 날', kind: 'holiday' },
    { date: '2027-02-09', name: '대체공휴일', short: '대체', group: '설날', sub: '설날(2/7·일)이 일요일과 겹쳐 2월 9일이 대체공휴일', kind: 'sub' },
    { date: '2027-03-01', name: '삼일절', short: '삼일절', group: '삼일절', sub: '국경일', kind: 'holiday' },
    { date: '2027-05-01', name: '노동절', short: '노동절', group: '노동절', sub: '5월 1일 · 2026년 공휴일 지정(대체공휴일 적용)', kind: 'holiday' },
    { date: '2027-05-03', name: '대체공휴일', short: '대체', group: '노동절', sub: '노동절(5/1·토)이 토요일과 겹쳐 5월 3일이 대체공휴일', kind: 'sub' },
    { date: '2027-05-05', name: '어린이날', short: '어린이', group: '어린이날', sub: '5월 5일', kind: 'holiday' },
    { date: '2027-05-13', name: '부처님오신날', short: '부처님', group: '부처님오신날', sub: '음력 4월 8일', kind: 'holiday' },
    { date: '2027-06-06', name: '현충일', short: '현충일', group: '현충일', sub: '6월 6일 · 일요일과 겹침, 대체공휴일 대상 아님', kind: 'holiday' },
    { date: '2027-07-17', name: '제헌절', short: '제헌절', group: '제헌절', sub: '국경일 · 2026년 공휴일 재지정(대체공휴일 적용)', kind: 'holiday' },
    { date: '2027-07-19', name: '대체공휴일', short: '대체', group: '제헌절', sub: '제헌절(7/17·토)이 토요일과 겹쳐 7월 19일이 대체공휴일', kind: 'sub' },
    { date: '2027-08-15', name: '광복절', short: '광복절', group: '광복절', sub: '국경일 · 일요일과 겹침', kind: 'holiday' },
    { date: '2027-08-16', name: '대체공휴일', short: '대체', group: '광복절', sub: '광복절(8/15·일)이 일요일과 겹쳐 8월 16일이 대체공휴일', kind: 'sub' },
    { date: '2027-09-14', name: '추석 연휴', short: '추석', group: '추석', sub: '음력 8월 14일 · 추석 전날', kind: 'holiday' },
    { date: '2027-09-15', name: '추석', short: '추석', group: '추석', sub: '음력 8월 15일', kind: 'holiday' },
    { date: '2027-09-16', name: '추석 연휴', short: '추석', group: '추석', sub: '음력 8월 16일 · 추석 다음 날', kind: 'holiday' },
    { date: '2027-10-03', name: '개천절', short: '개천절', group: '개천절', sub: '국경일 · 일요일과 겹침', kind: 'holiday' },
    { date: '2027-10-04', name: '대체공휴일', short: '대체', group: '개천절', sub: '개천절(10/3·일)이 일요일과 겹쳐 10월 4일이 대체공휴일', kind: 'sub' },
    { date: '2027-10-09', name: '한글날', short: '한글날', group: '한글날', sub: '국경일 · 토요일과 겹침', kind: 'holiday' },
    { date: '2027-10-11', name: '대체공휴일', short: '대체', group: '한글날', sub: '한글날(10/9·토)이 토요일과 겹쳐 10월 11일이 대체공휴일', kind: 'sub' },
    { date: '2027-12-25', name: '기독탄신일', short: '성탄절', group: '기독탄신일', sub: '12월 25일 · 성탄절, 토요일과 겹침', kind: 'holiday' },
    { date: '2027-12-27', name: '대체공휴일', short: '대체', group: '기독탄신일', sub: '기독탄신일(12/25·토)이 토요일과 겹쳐 12월 27일이 대체공휴일', kind: 'sub' }
  ];

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  var START = Date.UTC(YEAR, 0, 1);
  var N = Math.round((Date.UTC(YEAR + 1, 0, 1) - START) / 86400000); /* 365 */

  var byDate = {};
  HOLIDAYS.forEach(function (h) { byDate[h.date] = h; });

  /* 2027년 하루하루: 요일·주말·공휴일·휴일 여부 */
  var DAYS = [];
  for (var i0 = 0; i0 < N; i0++) {
    var dt = new Date(START + i0 * 86400000);
    var m0 = dt.getUTCMonth() + 1;
    var d0 = dt.getUTCDate();
    var wd0 = dt.getUTCDay();
    var ds0 = YEAR + '-' + pad(m0) + '-' + pad(d0);
    var h0 = byDate[ds0] || null;
    var weekend0 = (wd0 === 0 || wd0 === 6);
    DAYS.push({
      i: i0, m: m0, d: d0, wd: wd0, date: ds0,
      holiday: h0,
      isWeekend: weekend0,
      isRest: weekend0 || !!h0,
      isWork: !(weekend0 || !!h0)
    });
  }

  function day(i) { return DAYS[i]; }
  function md(i) { var x = DAYS[i]; return x.m + '/' + x.d; }
  function mdWd(i) { var x = DAYS[i]; return x.m + '/' + x.d + '(' + WD_SHORT[x.wd] + ')'; }
  function dotDate(i) { var x = DAYS[i]; return YEAR + '.' + x.m + '. ' + x.d + '.(' + WD_SHORT[x.wd] + ')'; }
  function fullDate(i) { var x = DAYS[i]; return YEAR + '년 ' + x.m + '월 ' + x.d + '일(' + WD_SHORT[x.wd] + ')'; }
  function eff1(n) { return (Math.round(n * 10) / 10).toFixed(1); }

  /* ---------- 월별 통계 ---------- */
  function monthStats() {
    var out = [];
    for (var m = 1; m <= 12; m++) {
      var hols = [], rest = 0, work = 0, subs = 0, total = 0;
      for (var i = 0; i < N; i++) {
        var x = DAYS[i];
        if (x.m !== m) continue;
        total++;
        if (x.holiday) { hols.push(x); if (x.holiday.kind === 'sub') subs++; }
        if (x.isRest) rest++; else work++;
      }
      out.push({ month: m, days: total, holidays: hols.length, subs: subs, rest: rest, work: work, list: hols });
    }
    return out;
  }

  function totals() {
    var t = { days: N, holidays: 0, subs: 0, weekdayHolidays: 0, weekendHolidays: 0, rest: 0, work: 0 };
    for (var i = 0; i < N; i++) {
      var x = DAYS[i];
      if (x.holiday) {
        t.holidays++;
        if (x.holiday.kind === 'sub') t.subs++;
        if (x.isWeekend) t.weekendHolidays++; else t.weekdayHolidays++;
      }
      if (x.isRest) t.rest++; else t.work++;
    }
    return t;
  }

  /* ---------- 휴일 덩어리(연속 휴일 구간) ---------- */
  function restBlocks() {
    var blocks = [], i = 0;
    while (i < N) {
      if (DAYS[i].isRest) {
        var j = i;
        while (j + 1 < N && DAYS[j + 1].isRest) j++;
        blocks.push({ a: i, b: j, len: j - i + 1 });
        i = j + 1;
      } else {
        i++;
      }
    }
    return blocks;
  }

  function longestNoLeave() {
    var blocks = restBlocks();
    var best = blocks[0];
    for (var i = 1; i < blocks.length; i++) {
      if (blocks[i].len > best.len) best = blocks[i];
    }
    return windowInfo(best.a, best.b);
  }

  function longWeekends() { /* 3일 이상 이어지는 연휴(연차 없이) */
    return restBlocks().filter(function (b) { return b.len >= 3; }).map(function (b) { return windowInfo(b.a, b.b); });
  }

  /* ---------- 구간 정보 ---------- */
  function windowInfo(a, b) {
    var leaves = [], weekend = 0, holiday = 0, tags = [], seen = {};
    for (var i = a; i <= b; i++) {
      var x = DAYS[i];
      if (x.isWork) leaves.push(i);
      else if (x.isWeekend) weekend++;
      else holiday++;
      if (x.holiday && !seen[x.holiday.group]) { seen[x.holiday.group] = true; tags.push(x.holiday.group); }
    }
    return {
      a: a, b: b, len: b - a + 1, start: DAYS[a], end: DAYS[b],
      startDate: DAYS[a].date, endDate: DAYS[b].date,
      leaves: leaves.length, leaveIdx: leaves,
      leaveDates: leaves.map(function (i) { return DAYS[i].date; }),
      weekend: weekend, holiday: holiday, leave: leaves.length,
      startRest: DAYS[a].isRest,
      tags: tags,
      eff: leaves.length ? (b - a + 1) / leaves.length : 0
    };
  }

  /* ---------- 핵심: 남은 연차 k일로 만들 수 있는 가장 긴 연속 휴식 ----------
     달력 모든 날을 시작점으로 두고, 평일(근무일)을 k일까지 연차로 메울 때
     가장 길게 이어지는 구간을 찾습니다. (주 5일제: 토·일 + 법정 공휴일 = 휴일)
     tie-break: 길이 ↓ → 쓴 연차 ↑(적게) → 휴일로 시작 → 이른 날짜 */
  function topWindows(k) {
    var cands = [];
    for (var a = 0; a < N; a++) {
      var used = 0, b = a - 1;
      while (b + 1 < N) {
        if (DAYS[b + 1].isWork) {
          if (used + 1 > k) break;
          used++;
        }
        b++;
      }
      if (b >= a) {
        cands.push({ a: a, b: b, len: b - a + 1, leaves: used, startRest: DAYS[a].isRest ? 0 : 1 });
      }
    }
    cands.sort(function (x, y) {
      return (y.len - x.len) || (x.leaves - y.leaves) || (x.startRest - y.startRest) || (x.a - y.a);
    });
    var out = [];
    for (var i = 0; i < cands.length; i++) {
      var c = cands[i], contained = false;
      for (var j = 0; j < out.length; j++) {
        if (c.a >= out[j].a && c.b <= out[j].b) { contained = true; break; }
      }
      if (!contained) out.push(c);
    }
    return out;
  }

  function bestForLeaves(k) {
    k = Math.round(Number(k));
    if (!isFinite(k) || k < 1) k = 1;
    if (k > 15) k = 15;
    var top = topWindows(k);
    var primary = windowInfo(top[0].a, top[0].b);
    var alts = [], i;
    /* 1차: 주 추천과 절반 넘게 겹치지 않는 다른 시즌 조합 */
    for (i = 1; i < top.length && alts.length < 2; i++) {
      var w = windowInfo(top[i].a, top[i].b);
      var ov = Math.max(0, Math.min(w.b, primary.b) - Math.max(w.a, primary.a) + 1);
      if (ov * 2 > w.len) continue;
      alts.push(w);
    }
    /* 2차: 부족하면 겹치는 후보로 채움 */
    for (i = 1; i < top.length && alts.length < 2; i++) {
      var w2 = windowInfo(top[i].a, top[i].b);
      var dup = (w2.a === primary.a && w2.b === primary.b) || alts.some(function (x) { return x.a === w2.a && x.b === w2.b; });
      if (!dup) alts.push(w2);
    }
    return { k: k, primary: primary, alts: alts, left: k - primary.leaves };
  }

  /* ---------- 황금연휴·연차 효율 TOP 10 (연차 1~10일 각각의 최장 조합을 효율 순으로) ---------- */
  function ranking() {
    var rows = [];
    for (var k = 1; k <= 10; k++) {
      var r = bestForLeaves(k);
      var p = r.primary;
      rows.push({ k: k, len: p.len, leaves: p.leaves, eff: p.len / p.leaves, w: p, alts: r.alts });
    }
    rows.sort(function (x, y) { return (y.eff - x.eff) || (y.len - x.len) || (x.k - y.k); });
    rows.forEach(function (row, i) { row.rank = i + 1; });
    return rows;
  }

  /* ---------- 공유용 텍스트 ---------- */
  function shareText(k) {
    var r = bestForLeaves(k), p = r.primary;
    var lines = [];
    lines.push('📅 2027년 연차 추천 — 남은 연차 ' + k + '일');
    lines.push('→ 최대 ' + p.len + '일 연속 휴식!');
    lines.push(dotDate(p.a) + ' ~ ' + dotDate(p.b));
    if (p.leaveIdx.length) {
      lines.push('연차 쓸 날: ' + p.leaveIdx.map(mdWd).join(', '));
    }
    lines.push('구성: 주말 ' + p.weekend + '일 + 공휴일 ' + p.holiday + '일 + 연차 ' + p.leave + '일');
    if (r.alts.length) {
      lines.push('다른 추천: ' + r.alts.map(function (w) { return shortSpan(w) + ' ' + w.len + '일(연차 ' + w.leaves + '일)'; }).join(' / '));
    }
    lines.push('2027 공휴일·연차 계산기 ' + SITE);
    return lines.join('\n');
  }

  var api = {
    YEAR: YEAR, N: N, WD_SHORT: WD_SHORT, WD_FULL: WD_FULL,
    HOLIDAYS: HOLIDAYS, DAYS: DAYS,
    md: md, mdWd: mdWd, fullDate: fullDate, dotDate: dotDate,
    monthStats: monthStats, totals: totals, restBlocks: restBlocks,
    longestNoLeave: longestNoLeave, longWeekends: longWeekends,
    windowInfo: windowInfo, topWindows: topWindows, bestForLeaves: bestForLeaves,
    ranking: ranking, shareText: shareText
  };
  global.HolidayLeave = api;

  /* ======================================================================
     화면(UI) — 브라우저에서만 실행
     ====================================================================== */
  if (typeof document === 'undefined') return;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function spanText(win) {
    return fullDate(win.a) + ' ~ ' + fullDate(win.b);
  }
  function shortSpan(win) {
    function f(i) {
      var x = DAYS[i];
      return x.m + '/' + x.d + '(' + WD_SHORT[x.wd] + ')';
    }
    return f(win.a) + ' ~ ' + f(win.b);
  }

  /* --- 요약 숫자 (정적 HTML 값과 같은지 맞춰 둠) --- */
  function renderSummary() {
    var t = totals(), lw = longWeekends();
    var map = {
      'hl-sum-holidays': t.holidays,
      'hl-sum-subs': t.subs,
      'hl-sum-longweek': lw.length,
      'hl-sum-rest': t.rest,
      'hl-sum-work': t.work,
      'hl-sum-weekday-hols': t.weekdayHolidays
    };
    Object.keys(map).forEach(function (id) {
      var el = $(id);
      if (el) el.textContent = String(map[id]);
    });
  }

  /* --- 추천 기간 미니 캘린더 --- */
  function renderCalendar(win) {
    var html = '<div class="hl-cal-head" aria-hidden="true">' +
      WD_SHORT.map(function (w) { return '<span>' + w + '</span>'; }).join('') + '</div>';
    html += '<div class="hl-cal-grid">';
    var lead = DAYS[win.a].wd;
    for (var k = 0; k < lead; k++) html += '<span class="hl-day is-blank" aria-hidden="true"></span>';
    for (var i = win.a; i <= win.b; i++) {
      var x = DAYS[i], cls, tag;
      if (x.isWork) { cls = 'is-leave'; tag = '연차'; }
      else if (x.isWeekend) { cls = 'is-weekend'; tag = x.holiday ? x.holiday.short : (x.wd === 0 ? '일' : '토'); }
      else { cls = 'is-holiday'; tag = x.holiday ? x.holiday.short : '공휴일'; }
      html += '<span class="hl-day ' + cls + '" data-date="' + x.date + '" title="' + esc(x.date + ' ' + (x.holiday ? x.holiday.name : (x.isWork ? '연차' : '주말'))) + '">' +
        '<span>' + x.d + '</span><small>' + esc(tag) + '</small></span>';
    }
    html += '</div>';
    html += '<div class="hl-legend" aria-hidden="true">' +
      '<span><i class="lg-weekend"></i>주말</span>' +
      '<span><i class="lg-holiday"></i>공휴일·대체공휴일</span>' +
      '<span><i class="lg-leave"></i>연차 사용</span></div>';
    $('hl-cal').innerHTML = html;
  }

  function renderPlanner(k) {
    var r = bestForLeaves(k), p = r.primary;
    $('hl-badge-n').textContent = String(k);
    $('hl-total').textContent = String(p.len);
    $('hl-period').textContent = spanText(p);
    $('hl-eff-badge').textContent = '연차 1일당 ' + eff1(p.len / Math.max(1, p.leaves)) + '일 휴식';

    if (p.leaveIdx.length) {
      $('hl-leave-list').textContent = '연차 ' + p.leaves + '일: ' + p.leaveIdx.map(mdWd).join(', ');
    } else {
      $('hl-leave-list').textContent = '연차를 쓰지 않아도 이어지는 연휴예요.';
    }

    renderCalendar(p);

    $('hl-mini-rest').textContent = (p.weekend + p.holiday) + '일';
    $('hl-mini-rest').title = '주말 ' + p.weekend + '일 + 평일 공휴일 ' + p.holiday + '일';
    $('hl-mini-used').textContent = p.leaves + '일';
    $('hl-mini-left').textContent = r.left + '일';
    $('hl-mini-eff').textContent = eff1(p.len / Math.max(1, p.leaves)) + '일';

    /* 구성 표 */
    var rows = '';
    rows += '<div class="bill-row"><div class="name">주말 (토·일) <small>토요일·일요일과 겹친 공휴일 포함</small></div><div class="val">' + p.weekend + '일</div></div>';
    rows += '<div class="bill-row"><div class="name">평일 공휴일 <small>' + (p.tags.length ? esc(p.tags.join(' · ')) : '해당 기간 공휴일 없음') + '</small></div><div class="val">' + p.holiday + '일</div></div>';
    rows += '<div class="bill-row bill-row--discount"><div class="name">연차 사용 <small>' + (p.leaveIdx.length ? esc(p.leaveIdx.map(mdWd).join(', ')) : '없음') + '</small></div><div class="val">' + p.leaves + '일</div></div>';
    rows += '<div class="bill-row bill-row--total"><div class="name">연속 휴식 <small>' + esc(shortSpan(p)) + ' · 남는 연차 ' + r.left + '일</small></div><div class="val">' + p.len + '일</div></div>';
    $('hl-breakdown').innerHTML = rows;

    /* 다른 추천 조합 */
    if (r.alts.length) {
      $('hl-alts').innerHTML = r.alts.map(function (w) {
        return '<div class="hl-alt"><div><b>' + esc(shortSpan(w)) + '</b> · ' + w.len + '일 연속' +
          (w.tags.length ? ' <small style="color:#64748b">(' + esc(w.tags.join('·')) + ')</small>' : '') +
          '</div><span>연차 ' + w.leaves + '일</span></div>';
      }).join('');
    } else {
      $('hl-alts').innerHTML = '<p class="hint-line">다른 추천 조합이 없어요.</p>';
    }

    $('hl-share-status').textContent = '';
    $('hl-share-status').classList.remove('is-error');
  }

  /* --- 황금연휴·연차 효율 랭킹 --- */
  function renderRanking() {
    var rows = ranking();
    $('hl-rank').innerHTML = rows.map(function (row) {
      var p = row.w;
      var altText = '';
      if (row.alts && row.alts.length) {
        altText = ' · 다른 조합: ' + row.alts.map(function (w) { return shortSpan(w) + ' ' + w.len + '일'; }).join(', ');
      }
      return '<li class="hl-rank-item' + (row.rank <= 3 ? ' is-top' : '') + '">' +
        '<span class="hl-rank-no">' + row.rank + '</span>' +
        '<div class="hl-rank-main">' +
          '<p class="hl-rank-title">연차 <strong>' + row.k + '일</strong> 쓰면 <strong class="hl-num">' + row.len + '일</strong> 연속 휴식!</p>' +
          '<p class="hl-rank-sub">' + esc(shortSpan(p)) + (p.leaveIdx.length ? ' · 연차 ' + esc(p.leaveIdx.map(mdWd).join(', ')) : '') +
            (p.tags.length ? ' · ' + esc(p.tags.join('·')) : '') + esc(altText) + '</p>' +
        '</div>' +
        '<span class="hl-rank-eff">' + eff1(row.eff) + '일<small>연차 1일당</small></span>' +
      '</li>';
    }).join('');

    var lw = longestNoLeave();
    $('hl-noleave').innerHTML = '<strong>연차 없이 가장 긴 연휴</strong> · ' + esc(fullDate(lw.a)) + ' ~ ' + esc(fullDate(lw.b)) + ' <strong>' + lw.len + '일</strong> (설날 연휴 + 대체공휴일)' +
      ' · 3일 이상 이어지는 연휴는 2027년에 모두 ' + longWeekends().length + '번이에요.';
  }

  /* ---------- PNG 이미지 (1080px 캔버스에 직접 그리기) ---------- */
  var FONT = "'Noto Sans KR','Apple SD Gothic Neo','Malgun Gothic',sans-serif";

  function drawCard(k) {
    var r = bestForLeaves(k), p = r.primary;
    var W = 1080, P = 72, IW = W - P * 2;
    var ops = [], y = 0;
    var probe = document.createElement('canvas').getContext('2d');
    function font(size, bold) { return (bold ? '700 ' : '400 ') + size + 'px ' + FONT; }
    function wrap(text, size, bold, max) {
      probe.font = font(size, bold);
      var lines = [], line = '';
      Array.from(String(text)).forEach(function (ch) {
        if (line && probe.measureText(line + ch).width > max) { lines.push(line.replace(/\s+$/, '')); line = ch.trim() ? ch : ''; }
        else line += ch;
      });
      lines.push(line);
      return lines;
    }
    function text(t, x, ty, size, bold, color, align) {
      ops.push(function (g) { g.font = font(size, bold); g.fillStyle = color; g.textAlign = align || 'left'; g.textBaseline = 'top'; g.fillText(t, x, ty); });
    }
    function rect(x, ry, w, h, color, r2) {
      ops.push(function (g) {
        g.fillStyle = color;
        if (r2) { g.beginPath(); g.moveTo(x + r2, ry); g.arcTo(x + w, ry, x + w, ry + h, r2); g.arcTo(x + w, ry + h, x, ry + h, r2); g.arcTo(x, ry + h, x, ry, r2); g.arcTo(x, ry, x + w, ry, r2); g.closePath(); g.fill(); }
        else g.fillRect(x, ry, w, h);
      });
    }
    function para(t, size, color, bold, align, dy) {
      var ls = wrap(t, size, bold, IW);
      ls.forEach(function (l) { text(l, align === 'center' ? W / 2 : P, y, size, bold, color, align); y += size * 1.5; });
      if (dy) y += dy;
    }
    function label(t, size, color) { y += size * 1.35; text(t, P, y, size, true, color); y += size * 1.5; }

    y = 72;
    para('2027 공휴일·연차 계산기', 26, '#059669', true);
    y += 6;
    para('연차 ' + k + '일이면 최대', 44, '#0f172a', true);
    text(String(p.len), P, y - 6, 96, true, '#047857');
    probe.font = font(96, true);
    var numW = probe.measureText(String(p.len)).width;
    text('일 연속 휴식!', P + numW + 16, y + 42, 52, true, '#0f172a');
    y += 118;
    para(dotDate(p.a) + ' ~ ' + dotDate(p.b), 34, '#334155', true);
    y += 26;

    rect(P, y, IW, 118, '#ecfdf5', 20);
    text('주말 ' + p.weekend + '일 + 공휴일 ' + p.holiday + '일 + 연차 ' + p.leaves + '일', P + 28, y + 24, 32, true, '#047857');
    text('휴식 효율: 연차 1일당 ' + eff1(p.len / Math.max(1, p.leaves)) + '일', P + 28, y + 66, 26, false, '#334155');
    y += 118 + 30;

    label('연차로 쉬는 날', 30, '#b45309');
    para(p.leaveIdx.length ? p.leaveIdx.map(function (i) { return fullDate(i); }).join('  ·  ') : '연차 사용 없음', 30, '#0f172a', true);
    y += 16;

    /* 미니 캘린더 */
    var GAP = 8, TW = (IW - GAP * 6) / 7, TH = 78;
    var wk = ['일', '월', '화', '수', '목', '금', '토'];
    for (var w0 = 0; w0 < 7; w0++) {
      text(wk[w0], P + w0 * (TW + GAP) + TW / 2, y, 22, true, w0 === 0 ? '#dc2626' : (w0 === 6 ? '#2563eb' : '#64748b'), 'center');
    }
    y += 34;
    var col = DAYS[p.a].wd, rowY = y;
    for (var i = p.a; i <= p.b; i++) {
      var x = DAYS[i];
      var bg, fg, tag;
      if (x.isWork) { bg = '#fff7ed'; fg = '#c2410c'; tag = '연차'; }
      else if (x.holiday) { bg = '#ecfdf5'; fg = '#047857'; tag = x.holiday.short; }
      else { bg = '#eff6ff'; fg = '#1d4ed8'; tag = x.wd === 0 ? '일' : '토'; }
      var tx = P + col * (TW + GAP);
      rect(tx, rowY, TW, TH, bg, 12);
      text(String(x.d), tx + TW / 2, rowY + 10, 28, true, fg, 'center');
      text(tag, tx + TW / 2, rowY + 46, 17, true, fg, 'center');
      col++;
      if (col === 7) { col = 0; rowY += TH + GAP; }
    }
    y = rowY + TH + 34;

    if (r.alts.length) {
      label('다른 추천 조합', 30, '#047857');
      r.alts.forEach(function (w) {
        para(shortSpan(w) + ' · ' + w.len + '일 연속 (연차 ' + w.leaves + '일)', 28, '#334155', false);
      });
      y += 12;
    }

    para('주 5일제(월~금 근무) 기준 · 법정 공휴일(대체공휴일 포함) 반영 · 임시공휴일·회사 휴무 미반영', 22, '#64748b', false);
    y += 10;
    para('생활요금 계산기 · ' + SITE.replace('https://', ''), 24, '#059669', true);
    y += 44;

    var cv = document.createElement('canvas');
    cv.width = W;
    cv.height = Math.ceil(y);
    var g = cv.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, cv.height);
    g.fillStyle = '#059669';
    g.fillRect(0, 0, W, 16);
    ops.forEach(function (f) { f(g); });
    return cv;
  }

  var lastUrl = null;
  function savePng() {
    var k = Number($('hl-days').value) || 1;
    var r = bestForLeaves(k), p = r.primary;
    var file = '2027_연차추천_' + k + '일_' + p.len + '일연속.png';
    var btn = $('hl-png');
    function go() {
      drawCard(k).toBlob(function (blob) {
        btn.disabled = false;
        if (!blob) { setStatus('이미지를 만들지 못했어요. 다시 시도해 주세요.', true); return; }
        if (lastUrl) URL.revokeObjectURL(lastUrl);
        lastUrl = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = lastUrl;
        a.download = file;
        document.body.appendChild(a);
        a.click();
        a.remove();
        $('hl-openimg').hidden = false;
        setStatus('PNG 이미지를 저장했어요. 저장이 안 되면 아래 「이미지 열기」를 눌러 길게 눌러 저장하세요.', false);
        if (typeof gtag === 'function') gtag('event', 'holiday_png_download', { leaves: k, days: p.len });
      }, 'image/png');
    }
    btn.disabled = true;
    var ready = (document.fonts && document.fonts.load)
      ? Promise.all([document.fonts.load("400 30px 'Noto Sans KR'", '연차'), document.fonts.load("700 30px 'Noto Sans KR'", '연차')])
      : Promise.resolve();
    Promise.race([ready, new Promise(function (res) { setTimeout(res, 1500); })]).then(go, go);
  }

  function openImage() {
    var k = Number($('hl-days').value) || 1;
    $('hl-img-preview').src = drawCard(k).toDataURL('image/png');
    openModal('hl-img-modal');
  }

  function setStatus(msg, isError) {
    var el = $('hl-share-status');
    el.textContent = msg;
    el.classList.toggle('is-error', !!isError);
  }

  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  function shareResult() {
    var k = Math.round(Number($('hl-days').value) || 1);
    var text = shareText(k);
    if (navigator.share) {
      navigator.share({ title: '2027 연차 추천 — 연차 ' + k + '일', text: text }).then(function () {
        setStatus('공유 창을 열었어요.', false);
        if (typeof gtag === 'function') gtag('event', 'holiday_share', { method: 'share', leaves: k });
      }, function (err) {
        if (err && err.name === 'AbortError') { setStatus('공유를 취소했어요.', false); return; }
        copyFlow(text, k);
      });
      return;
    }
    copyFlow(text, k);
  }
  function copyFlow(text, k) {
    copyToClipboard(text).then(function (ok) {
      if (ok) {
        setStatus('추천 결과를 텍스트로 복사했어요. 카톡·메모에 붙여넣어 보세요!', false);
        if (typeof gtag === 'function') gtag('event', 'holiday_share', { method: 'copy', leaves: k });
      } else {
        $('hl-share-area').value = text;
        openModal('hl-share-modal');
        setStatus('자동 복사가 안 돼요. 열린 창의 글자를 길게 눌러 복사해 주세요.', true);
      }
    });
  }

  /* ---------- 모달 ---------- */
  var opener = null;
  function openModal(id) {
    opener = document.activeElement;
    $(id).hidden = false;
    var focusEl = $(id).querySelector('button');
    if (focusEl) focusEl.focus();
  }
  function closeModal() {
    ['hl-share-modal', 'hl-img-modal'].forEach(function (id) { if ($(id)) $(id).hidden = true; });
    if (opener && opener.focus) opener.focus();
  }

  /* ---------- 연차 일수 입력 ---------- */
  function clampDays(v) {
    v = Math.round(Number(v));
    if (!isFinite(v)) v = 1;
    return Math.max(1, Math.min(15, v));
  }
  function setDays(v, fromInput) {
    v = clampDays(v);
    $('hl-days').value = v;
    $('hl-range').value = v;
    document.querySelectorAll('#hl-presets .chip').forEach(function (b) {
      var on = Number(b.dataset.days) === v;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $('hl-minus').disabled = v <= 1;
    $('hl-plus').disabled = v >= 15;
    $('hl-openimg').hidden = true;
    renderPlanner(v);
    if (!fromInput && typeof gtag === 'function') gtag('event', 'holiday_leaves_select', { leaves: v });
  }

  function init() {
    renderSummary();
    renderRanking();
    setDays($('hl-days').value || 3, true);

    $('hl-days').addEventListener('input', function () {
      var v = Math.round(Number($('hl-days').value));
      if (!isFinite(v) || v < 1) return;
      setDays(v, true);
    });
    $('hl-days').addEventListener('change', function () { setDays($('hl-days').value, false); });
    $('hl-days').addEventListener('blur', function () { setDays($('hl-days').value, true); });
    $('hl-range').addEventListener('input', function () { setDays($('hl-range').value, true); });
    $('hl-range').addEventListener('change', function () { setDays($('hl-range').value, false); });
    $('hl-minus').addEventListener('click', function () { setDays(Number($('hl-days').value) - 1, false); });
    $('hl-plus').addEventListener('click', function () { setDays(Number($('hl-days').value) + 1, false); });
    document.querySelectorAll('#hl-presets .chip').forEach(function (b) {
      b.addEventListener('click', function () { setDays(Number(b.dataset.days), false); });
    });

    $('hl-png').addEventListener('click', savePng);
    $('hl-share').addEventListener('click', shareResult);
    $('hl-openimg').addEventListener('click', openImage);
    $('hl-share-copy').addEventListener('click', function () {
      var ta = $('hl-share-area');
      ta.select();
      var ok = legacyCopy(ta.value);
      if (ok) setStatus('복사했어요. 카톡·메모에 붙여넣어 보세요!', false);
      else setStatus('글자를 길게 눌러 직접 복사해 주세요.', true);
    });
    document.querySelectorAll('.hl-modal').forEach(function (m) {
      m.addEventListener('click', function (e) { if (e.target === m || e.target.hasAttribute('data-close')) closeModal(); });
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window !== 'undefined' ? window : this);
