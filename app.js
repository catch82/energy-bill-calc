/* ==========================================================================
   생활요금 계산기 — app.js
   · 주택용 전기요금(누진제) 계산 : 한국전력 주택용 요금표 (확인일 2026-12-24)
   · 도시가스 난방비 추정 계산 : 주택용 도시가스 소매요금 (2026-12 기준)
   · 계산 로직은 window.EnergyCalc 로 노출되어 테스트 스크립트에서 직접 호출합니다.
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     1. 요금표 데이터 (공식 자료 확인일: 2026-12-24)
     - 주택용 전기요금표: 기본요금·전력량요금 (2023.5.16 조정, 2026-12 기준 동일)
       저압 910·1,600·7,300원 / 120.0·214.6·307.3원/kWh / 슈퍼유저 736.2원/kWh
       고압 730·1,260·6,060원 / 105.0·174.0·242.3원/kWh / 슈퍼유저 601.3원/kWh
     - 기후환경요금 9.0원/kWh, 연료비조정요금 +5.0원/kWh (2026 4분기 ~ 2027 1분기)
     - 부가가치세 10%, 전력산업기반기금 2.7% (2025.7.1 사용분부터)
     - 하계(7~8월) 구간 300·450kWh / 기타계절 200·400kWh
     - 슈퍼유저: 하계(7~8월)·동계(12~2월) 월 1,000kWh 초과분에만 적용
     ------------------------------------------------------------------------ */
  var TARIFF = {
    verifiedAt: '2026-12-24',
    climateRate: 9.0,
    fuelAdjustRate: 5.0,
    fuelAdjustPeriod: '2026년 4분기~2027년 1분기',
    vatRate: 0.10,
    fundRate: 0.027,
    superuserCap: 1000,
    bounds: { general: [200, 400], summer: [300, 450] },
    contracts: {
      low: {
        label: '저압',
        basic: [910, 1600, 7300],
        energy: [120.0, 214.6, 307.3],
        superuser: 736.2
      },
      high: {
        label: '고압',
        basic: [730, 1260, 6060],
        energy: [105.0, 174.0, 242.3],
        superuser: 601.3
      }
    }
  };

  /* 복지·가족 할인 (한전 기본공급약관 제67조, 시행세칙 제48조 / 정부24 안내)
     - 정액형: 전기요금계에서 한도까지 차감. 여름철(6~8월 사용분) 한도 상향.
     - 정률형(대가족·다자녀·출산가구): 전기요금계의 30%, 월 16,000원 한도.
     ※ 할인은 부가세·기반기금을 붙이기 전 '전기요금계'에서 빠집니다. */
  var DISCOUNTS = {
    none: { label: '할인 없음', type: 'none' },
    family: { label: '대가족·다자녀·출산가구 (30%)', type: 'rate', rate: 0.30, cap: 16000 },
    basic_medical: { label: '기초생활수급자 (생계·의료)', type: 'fixed', cap: 16000, capSummer: 20000 },
    basic_housing: { label: '기초생활수급자 (주거·교육)', type: 'fixed', cap: 10000, capSummer: 12000 },
    near_poor: { label: '차상위계층', type: 'fixed', cap: 8000, capSummer: 10000 },
    disabled: { label: '중증 장애인·유공자', type: 'fixed', cap: 16000, capSummer: 20000 }
  };

  var SUMMER_WELFARE_MONTHS = [6, 7, 8]; // 여름철 복지할인 한도 상향 (6~8월 사용분)
  var SUPERUSER_MONTHS = [7, 8, 12, 1, 2]; // 하계(7~8)·동계(12~2)

  /* 도시가스 주택용 소매요금 (부가세 별도, 원/MJ)
     2026년 12월 기준 · 시·도 대표 공급사 요금표 확인 (서울시 물가정보 2026-11-1 적용 / 서울도시가스 2026-12-1 시행
     / 경기·인천·부산·대구·광주·대전·울산·세종 각 공급사 2026-12 요금표) */
  var GAS_REGIONS = {
    seoul: {
      name: '서울', short: '서울', provider: '서울도시가스·코원에너지서비스·예스코 등',
      cooking: 22.5268, heating: 22.5268, baseFee: 1250, applied: '2026-12-01', source: '서울도시가스 가스요금표 · 서울시 물가정보'
    },
    gyeonggi: {
      name: '경기', short: '경기', provider: '삼천리·코원에너지서비스 등',
      cooking: 22.6226, heating: 22.6226, baseFee: 1250, applied: '2026-12-01', source: '한국도시가스협회 시·도별 요금표'
    },
    incheon: {
      name: '인천', short: '인천', provider: '인천도시가스·삼천리 등',
      cooking: 22.5084, heating: 22.5084, baseFee: 1000, applied: '2026-12-01', source: '한국도시가스협회 시·도별 요금표'
    },
    busan: {
      name: '부산', short: '부산', provider: '부산도시가스',
      cooking: 23.2186, heating: 23.2186, baseFee: 900, applied: '2026-12-01', source: '부산도시가스 요금표'
    },
    daegu: {
      name: '대구', short: '대구', provider: '대성에너지',
      cooking: 23.7742, heating: 23.7742, baseFee: 900, applied: '2026-12-01', source: '대성에너지 요금표'
    },
    gwangju: {
      name: '광주', short: '광주', provider: '해양에너지',
      cooking: 22.0252, heating: 23.2970, baseFee: 750, applied: '2026-12-01', source: '해양에너지 요금표'
    },
    daejeon: {
      name: '대전', short: '대전', provider: 'CNCITY에너지',
      cooking: 23.2332, heating: 24.0740, baseFee: 850, applied: '2026-12-01', source: 'CNCITY에너지 요금표'
    },
    ulsan: {
      name: '울산', short: '울산', provider: '경동도시가스',
      cooking: 22.8770, heating: 22.8770, baseFee: 778, applied: '2026-12-01', source: '경동도시가스 요금표'
    },
    sejong: {
      name: '세종', short: '세종', provider: 'JB·충청에너지 등',
      cooking: 22.3077, heating: 24.4906, baseFee: 820, applied: '2026-12-01', source: '한국도시가스협회 시·도별 요금표'
    }
  };

  var GAS_COOKING_LIMIT_MJ = 516; // 취사·난방 겸용: 516MJ까지 취사 단가, 초과분 난방 단가 (협회 기준)
  var DEFAULT_HEAT_FACTOR = 42.5; // m³ → MJ 추정 열량계수

  /* ------------------------------------------------------------------------
     2. 순수 계산 함수
     ------------------------------------------------------------------------ */
  function floorWon(x) {
    return Math.floor(x + 1e-6);
  }

  function floor10(x) {
    return Math.floor((x + 1e-6) / 10) * 10;
  }

  function seasonOf(month) {
    return (month === 7 || month === 8) ? 'summer' : 'general';
  }

  function isSuperuserMonth(month) {
    return SUPERUSER_MONTHS.indexOf(month) !== -1;
  }

  function isWelfareSummer(month) {
    return SUMMER_WELFARE_MONTHS.indexOf(month) !== -1;
  }

  /**
   * 주택용 전기요금 계산
   * @param {{usage:number, contract?:'low'|'high', month?:number, discount?:string}} opts
   */
  function calcElectricity(opts) {
    opts = opts || {};
    var usage = Math.max(0, Number(opts.usage) || 0);
    var contract = opts.contract === 'high' ? 'high' : 'low';
    var month = Math.min(12, Math.max(1, Math.round(Number(opts.month) || 12)));
    var discountKey = DISCOUNTS[opts.discount] ? opts.discount : 'none';
    var c = TARIFF.contracts[contract];
    var season = seasonOf(month);
    var bounds = TARIFF.bounds[season];
    var b1 = bounds[0];
    var b2 = bounds[1];
    var superMonth = isSuperuserMonth(month);
    var superCap = superMonth ? TARIFF.superuserCap : Infinity;

    // 구간별 사용량
    var t1 = Math.min(usage, b1);
    var t2 = Math.max(0, Math.min(usage, b2) - b1);
    var t3 = Math.max(0, Math.min(usage, superCap) - b2);
    var tSuper = Math.max(0, usage - superCap);

    var tierIdx = usage <= b1 ? 0 : (usage <= b2 ? 1 : 2);
    var basic = c.basic[tierIdx];

    // 전력량요금 (원 미만 절사)
    var energyRaw = t1 * c.energy[0] + t2 * c.energy[1] + t3 * c.energy[2] + tSuper * c.superuser;
    var energy = floorWon(energyRaw);
    // 기후환경요금 / 연료비조정요금 (원 미만 절사)
    var climate = floorWon(usage * TARIFF.climateRate);
    var fuel = floorWon(usage * TARIFF.fuelAdjustRate);

    var subtotal = basic + energy + climate + fuel; // 전기요금계

    // 할인 (전기요금계에서 차감)
    var d = DISCOUNTS[discountKey];
    var discount = 0;
    var discountNote = '';
    if (subtotal > 0 && d.type === 'fixed') {
      var cap = isWelfareSummer(month) ? d.capSummer : d.cap;
      discount = Math.min(subtotal, cap);
      discountNote = '정액 ' + cap.toLocaleString('ko-KR') + '원 한도' + (isWelfareSummer(month) ? ' (6~8월 상향)' : '');
    } else if (subtotal > 0 && d.type === 'rate') {
      var rateCap = Math.min(subtotal, Math.floor(subtotal * d.rate + 1e-6), d.cap);
      discount = Math.max(0, rateCap);
      discountNote = '전기요금계의 30% · 월 ' + d.cap.toLocaleString('ko-KR') + '원 한도';
    }
    var afterDiscount = subtotal - discount;

    // 부가가치세 (원 미만 반올림), 전력산업기반기금 (10원 미만 절사), 청구액 10원 미만 절사
    var vat = Math.round(afterDiscount * TARIFF.vatRate);
    var fund = floor10(afterDiscount * TARIFF.fundRate);
    var total = floor10(afterDiscount + vat + fund);

    // 다음 구간 안내
    var next = null;
    if (usage < b1) {
      next = { tier: 1, boundary: b1, remain: b1 - usage, nextBasic: c.basic[1], curBasic: c.basic[0], nextRate: c.energy[1] };
    } else if (usage < b2) {
      next = { tier: 2, boundary: b2, remain: b2 - usage, nextBasic: c.basic[2], curBasic: c.basic[1], nextRate: c.energy[2] };
    } else if (superMonth && usage < TARIFF.superuserCap) {
      next = { tier: 'super', boundary: TARIFF.superuserCap, remain: TARIFF.superuserCap - usage, nextBasic: c.basic[2], curBasic: c.basic[2], nextRate: c.superuser };
    }

    return {
      usage: usage,
      contract: contract,
      contractLabel: c.label,
      month: month,
      season: season,
      superMonth: superMonth,
      discountKey: discountKey,
      discountLabel: d.label,
      tierIdx: tierIdx,
      tierNo: tierIdx + 1,
      bounds: bounds,
      quantities: { t1: t1, t2: t2, t3: t3, tSuper: tSuper },
      basic: basic,
      energy: energy,
      energyRaw: energyRaw,
      climate: climate,
      fuel: fuel,
      subtotal: subtotal,
      discount: discount,
      discountNote: discountNote,
      afterDiscount: afterDiscount,
      vat: vat,
      fund: fund,
      total: total,
      avgPerKwh: usage > 0 ? total / usage : 0,
      superuserRate: c.superuser,
      next: next
    };
  }

  /**
   * 도시가스 요금 추정 계산
   * @param {{mj:number, heatingRate:number, cookingRate?:number, baseFee:number, combined?:boolean}} opts
   */
  function calcGas(opts) {
    opts = opts || {};
    var mj = Math.max(0, Number(opts.mj) || 0);
    var heatingRate = Math.max(0, Number(opts.heatingRate) || 0);
    var cookingRate = Math.max(0, Number(opts.cookingRate) || 0);
    var baseFee = Math.max(0, Number(opts.baseFee) || 0);
    var combined = !!opts.combined;
    var split = combined && cookingRate > 0 && Math.abs(cookingRate - heatingRate) > 1e-9;

    var cookingPart;
    var heatingPart;
    var usageRaw;
    if (split) {
      cookingPart = Math.min(mj, GAS_COOKING_LIMIT_MJ);
      heatingPart = Math.max(0, mj - GAS_COOKING_LIMIT_MJ);
      usageRaw = cookingPart * cookingRate + heatingPart * heatingRate;
    } else {
      cookingPart = 0;
      heatingPart = mj;
      usageRaw = mj * heatingRate;
    }

    var usageCharge = floorWon(usageRaw); // 원 미만 절사
    var subtotal = usageCharge + baseFee; // 공급가액 소계
    var vat = floorWon(subtotal * TARIFF.vatRate); // 부가세 (원 미만 절사)
    var total = floor10(subtotal + vat); // 청구액 (10원 미만 절사)

    return {
      mj: mj,
      heatingRate: heatingRate,
      cookingRate: cookingRate,
      baseFee: baseFee,
      combined: combined,
      split: split,
      cookingPart: cookingPart,
      heatingPart: heatingPart,
      usageRaw: usageRaw,
      usageCharge: usageCharge,
      subtotal: subtotal,
      vat: vat,
      total: total,
      avgPerMj: mj > 0 ? total / mj : 0
    };
  }

  /* ------------------------------------------------------------------------
     3. 표시 도우미
     ------------------------------------------------------------------------ */
  var nf = new Intl.NumberFormat('ko-KR');

  function num(n) {
    return nf.format(Math.round(n));
  }

  function won(n) {
    return nf.format(Math.round(n)) + '원';
  }

  function usageStr(u) {
    var v = Math.round(u * 10) / 10;
    return Number.isInteger(v) ? nf.format(v) : v.toFixed(1);
  }

  function rateStr(r) {
    var s = Number(r).toFixed(4).replace(/(\.\d*?)0+$/, '$1');
    if (/\.$/.test(s)) s += '0';
    return s;
  }

  function mjStr(mj) {
    var v = Math.round(mj * 10) / 10;
    return Number.isInteger(v) ? nf.format(v) : v.toFixed(1);
  }

  function $(id) {
    return document.getElementById(id);
  }

  /* ------------------------------------------------------------------------
     4. UI 상태
     ------------------------------------------------------------------------ */
  function readElectric() {
    var month = parseInt($('elec-month').value, 10) || 12;
    var contractEl = document.querySelector('input[name="elec-contract"]:checked');
    var usage = parseFloat($('elec-usage').value);
    if (isNaN(usage) || usage < 0) usage = 0;
    if (usage > 3000) usage = 3000;
    var household = parseInt($('elec-household').value, 10) || 1;
    var discount = $('elec-discount').value || 'none';
    var lastRaw = parseFloat($('elec-last').value);
    var last = (isNaN(lastRaw) || lastRaw <= 0) ? null : Math.min(lastRaw, 3000);
    return {
      month: month,
      contract: contractEl ? contractEl.value : 'low',
      usage: usage,
      household: household,
      discount: discount,
      lastUsage: last
    };
  }

  var elecState = { month: null };

  function tierRangeLabel(tierIdx, bounds) {
    var b1 = bounds[0];
    var b2 = bounds[1];
    if (tierIdx === 0) return b1 + 'kWh 이하';
    if (tierIdx === 1) return (b1 + 1) + '~' + b2 + 'kWh';
    return (b2 + 1) + 'kWh 초과';
  }

  function renderElectric() {
    var st = readElectric();
    var r = calcElectricity({ usage: st.usage, contract: st.contract, month: st.month, discount: st.discount });
    var c = TARIFF.contracts[st.contract];
    var b1 = r.bounds[0];
    var b2 = r.bounds[1];
    var usage = r.usage;
    var seasonLabel = r.season === 'summer' ? '하계' : '기타계절';

    // ---- 결과 요약 ----
    $('elec-total').textContent = num(r.total);
    $('elec-total-val').textContent = won(r.total);

    var badge = $('elec-tier-badge');
    badge.className = 'badge';
    if (r.quantities.tSuper > 0) {
      badge.classList.add('badge--rose');
      badge.textContent = '슈퍼유저 구간';
    } else if (r.tierIdx === 0) {
      badge.classList.add('badge--emerald');
      badge.textContent = '1단계';
    } else if (r.tierIdx === 1) {
      badge.classList.add('badge--amber');
      badge.textContent = '2단계';
    } else {
      badge.classList.add('badge--orange');
      badge.textContent = '3단계';
    }

    var subParts = [
      usageStr(usage) + 'kWh',
      r.contractLabel,
      st.month + '월(' + seasonLabel + ')',
      r.discountLabel
    ];
    if (r.quantities.tSuper > 0) subParts.push('슈퍼유저 ' + usageStr(r.quantities.tSuper) + 'kWh');
    $('elec-sub').textContent = subParts.join(' · ');
    $('elec-avg').textContent = usage > 0
      ? '1kWh당 평균 약 ' + r.avgPerKwh.toFixed(1) + '원 (부가세·기반기금 포함)'
      : '사용량을 입력하면 예상 요금이 계산돼요';

    // ---- 사용 월 안내 ----
    var seasonHint = $('elec-season-hint');
    var monthNote = $('elec-month-note');
    if (r.season === 'summer') {
      seasonHint.textContent = '하계 구간 ' + b1 + '/' + b2 + 'kWh';
      monthNote.textContent = '7~8월은 하계 누진 구간(300·450kWh)이 적용되고, 1,000kWh 초과분에는 슈퍼유저 요금이 붙어요.';
    } else if (r.superMonth) {
      seasonHint.textContent = '기타계절 구간 · 동계 슈퍼유저 대상';
      monthNote.textContent = '12~2월은 기타계절 구간(200·400kWh) 그대로이고, 1,000kWh 초과분에만 슈퍼유저 요금(저압 736.2원·고압 601.3원/kWh)이 붙어요.';
    } else {
      seasonHint.textContent = '기타계절 구간 ' + b1 + '/' + b2 + 'kWh';
      monthNote.textContent = r.month + '월은 기타계절(200·400kWh) 구간이에요. 이 달은 1,000kWh를 넘어도 슈퍼유저 요금이 붙지 않아요.';
    }

    // ---- 누진 구간 막대 ----
    var track = $('elec-tier-track');
    var maxScale = TARIFF.superuserCap;
    var segDefs = [
      { tier: '1', from: 0, to: b1 },
      { tier: '2', from: b1, to: b2 },
      { tier: '3', from: b2, to: maxScale }
    ];
    var html = '';
    for (var i = 0; i < segDefs.length; i++) {
      var s = segDefs[i];
      var widthPct = ((s.to - s.from) / maxScale) * 100;
      var used = Math.max(0, Math.min(usage, s.to) - s.from);
      var fillPct = ((s.to - s.from) > 0 ? used / (s.to - s.from) : 0) * 100;
      html += '<div class="tier-seg" data-tier="' + s.tier + '" style="width:' + widthPct + '%">' +
        '<span class="fill" style="width:' + fillPct + '%"></span></div>';
    }
    if (r.quantities.tSuper > 0) {
      // 슈퍼유저 사용 시 마지막 구간을 붉게 표시
      html += '<div class="tier-seg" data-tier="s" style="width:3px"><span class="fill" style="width:100%"></span></div>';
    }
    track.innerHTML = html;

    var marker = $('elec-tier-marker');
    var posPct = Math.max(0, Math.min(usage, maxScale) / maxScale) * 100;
    marker.style.left = posPct + '%';
    marker.textContent = usageStr(usage) + 'kWh';

    var scale = $('elec-tier-scale');
    scale.innerHTML =
      '<span style="left:0">0</span>' +
      '<span style="left:' + ((b1 / maxScale) * 100) + '%">' + b1 + '</span>' +
      '<span style="left:' + ((b2 / maxScale) * 100) + '%">' + b2 + '</span>' +
      '<span style="left:100%">1,000kWh</span>';

    var legend = $('elec-tier-legend');
    legend.innerHTML =
      '<span><i style="background:#10b981"></i>1단계 ~' + b1 + 'kWh</span>' +
      '<span><i style="background:#f59e0b"></i>2단계 ~' + b2 + 'kWh</span>' +
      '<span><i style="background:#f97316"></i>3단계 ~1,000kWh</span>' +
      (r.superMonth ? '<span><i style="background:#dc2626"></i>슈퍼유저 1,000kWh 초과</span>' : '');

    // ---- 다음 구간 안내 문구 ----
    var msg = $('elec-tier-msg');
    var superRateStr = rateStr(c.superuser);
    var curRate = c.energy[r.tierIdx];
    var marginal = Math.round((curRate + TARIFF.climateRate + TARIFF.fuelAdjustRate) * (1 + TARIFF.vatRate));
    if (usage <= 0) {
      msg.innerHTML = '사용량을 입력하면 지금 <strong>누진 단계</strong>와 <strong>다음 구간까지 남은 kWh</strong>를 알려 드려요. 사용량이 0kWh여도 기본요금은 부과돼요.';
    } else if (r.quantities.tSuper > 0) {
      msg.innerHTML = '1,000kWh를 넘어 <span class="warn">초과분 ' + usageStr(r.quantities.tSuper) + 'kWh에 슈퍼유저 요금(kWh당 ' + superRateStr + '원)</span>이 적용됐어요. 3단계 단가(' + rateStr(c.energy[2]) + '원)의 약 ' + (c.superuser / c.energy[2]).toFixed(1) + '배예요.';
    } else if (r.next) {
      var prefix = r.next.tier === 'super'
        ? '지금은 <strong>3단계</strong>예요. <strong>' + usageStr(r.next.remain) + 'kWh</strong>만 더 쓰면 1,000kWh를 넘어 <span class="warn">슈퍼유저 요금(kWh당 ' + superRateStr + '원)</span>이 붙어요.'
        : (r.next.tier === 1
          ? '지금은 <strong>1단계</strong>예요. <strong>' + usageStr(r.next.remain) + 'kWh</strong>만 더 쓰면 ' + r.next.boundary + 'kWh를 넘어 <span class="warn">2단계</span>가 돼요. 그때 기본요금이 ' + num(r.next.curBasic) + '원 → ' + num(r.next.nextBasic) + '원으로 오르고, 넘는 사용분에는 kWh당 ' + rateStr(r.next.nextRate) + '원이 붙어요.'
          : '지금은 <strong>2단계</strong>예요. <strong>' + usageStr(r.next.remain) + 'kWh</strong>만 더 쓰면 ' + r.next.boundary + 'kWh를 넘어 <span class="warn">3단계</span>가 돼요. 그때 기본요금이 ' + num(r.next.curBasic) + '원 → ' + num(r.next.nextBasic) + '원으로 오르고, 넘는 사용분에는 kWh당 ' + rateStr(r.next.nextRate) + '원이 붙어요.');
      if (r.next.remain <= 0.5) {
        prefix = '딱 ' + r.next.boundary + 'kWh 경계예요. 1kWh만 더 쓰면 다음 구간으로 올라가요. ' + prefix;
      } else {
        prefix += ' (지금 구간에서 1kWh를 더 쓰면 세금·기금 포함 약 ' + num(marginal) + '원씩 늘어요)';
      }
      msg.innerHTML = prefix;
    } else if (r.superMonth) {
      msg.innerHTML = '지금은 <strong>3단계</strong>예요. 1,000kWh 초과분에는 슈퍼유저 요금(kWh당 ' + superRateStr + '원)이 적용돼요. (지금 구간에서 1kWh를 더 쓰면 세금·기금 포함 약 ' + num(marginal) + '원씩 늘어요)';
    } else {
      msg.innerHTML = '지금은 최고 구간인 <strong>3단계</strong>예요. ' + b2 + 'kWh를 넘은 ' + usageStr(usage - b2) + 'kWh에 kWh당 ' + rateStr(c.energy[2]) + '원이 적용됐어요. ' + r.month + '월은 슈퍼유저 기간(7~8월·12~2월)이 아니라 1,000kWh를 넘어도 3단계 단가 그대로예요.';
    }

    // ---- 지난달 대비 ----
    var compareBox = $('elec-compare');
    if (st.lastUsage !== null) {
      var lastMonth = st.month === 1 ? 12 : st.month - 1;
      var lastR = calcElectricity({ usage: st.lastUsage, contract: st.contract, month: lastMonth, discount: st.discount });
      var diff = r.total - lastR.total;
      var usageDiff = usage - st.lastUsage;
      compareBox.hidden = false;
      compareBox.classList.remove('is-up', 'is-down');
      var icon = '＝';
      var verdict = '같아요';
      if (diff > 0) { compareBox.classList.add('is-up'); icon = '▲'; verdict = '많아요'; }
      else if (diff < 0) { compareBox.classList.add('is-down'); icon = '▼'; verdict = '적어요'; }
      compareBox.querySelector('.compare-icon').textContent = icon;
      var usageTxt = '';
      if (Math.abs(usageDiff) > 1e-9) {
        usageTxt = ' (사용량 ' + (usageDiff > 0 ? '+' : '−') + usageStr(Math.abs(usageDiff)) + 'kWh)';
      }
      $('elec-compare-text').innerHTML =
        '지난달(' + lastMonth + '월) <strong>' + usageStr(st.lastUsage) + 'kWh</strong>는 약 <strong>' + won(lastR.total) + '</strong>이었어요. 이번 달은 그보다 <strong>' + num(Math.abs(diff)) + '원 ' + verdict + '</strong>' + usageTxt + '. ' +
        '<span style="opacity:.75">지난달 금액은 ' + lastMonth + '월 기준 누진 구간으로 다시 계산한 예상치예요.</span>';
    } else {
      compareBox.hidden = true;
    }

    // ---- 상세 내역 ----
    $('elec-basic-note').textContent = r.tierNo + '단계 · ' + tierRangeLabel(r.tierIdx, r.bounds);
    $('elec-basic-val').textContent = won(r.basic);

    var energyParts = [];
    if (r.quantities.t1 > 0) energyParts.push(usageStr(r.quantities.t1) + 'kWh × ' + rateStr(c.energy[0]) + '원');
    if (r.quantities.t2 > 0) energyParts.push(usageStr(r.quantities.t2) + 'kWh × ' + rateStr(c.energy[1]) + '원');
    if (r.quantities.t3 > 0) energyParts.push(usageStr(r.quantities.t3) + 'kWh × ' + rateStr(c.energy[2]) + '원');
    if (r.quantities.tSuper > 0) energyParts.push(usageStr(r.quantities.tSuper) + 'kWh × ' + superRateStr + '원(슈퍼유저)');
    $('elec-energy-note').textContent = energyParts.length ? energyParts.join(' + ') : '사용량 없음';
    $('elec-energy-val').textContent = won(r.energy);

    $('elec-climate-note').textContent = usageStr(usage) + 'kWh × ' + rateStr(TARIFF.climateRate) + '원';
    $('elec-climate-val').textContent = won(r.climate);
    $('elec-fuel-note').textContent = usageStr(usage) + 'kWh × +' + rateStr(TARIFF.fuelAdjustRate) + '원 (' + TARIFF.fuelAdjustPeriod + ')';
    $('elec-fuel-val').textContent = won(r.fuel);
    $('elec-subtotal-val').textContent = won(r.subtotal);

    var discountRow = $('elec-discount-row');
    if (r.discount > 0) {
      discountRow.hidden = false;
      $('elec-discount-note-row').textContent = r.discountNote;
      $('elec-discount-val').textContent = '−' + won(r.discount);
    } else {
      discountRow.hidden = true;
    }

    $('elec-vat-val').textContent = won(r.vat);
    $('elec-fund-val').textContent = won(r.fund);

    // ---- 할인 안내 문구 ----
    var discountNote = $('elec-discount-note');
    discountNote.className = 'hint-line';
    if (st.discount === 'none') {
      if (st.household >= 5) {
        discountNote.className = 'hint-line';
        discountNote.innerHTML = '<strong style="color:#047857">5인 이상 가구라면 대가족 할인(30%, 월 16,000원 한도)</strong>을 받을 수 있어요. 신청은 한전ON이나 고객센터(123)에서!';
      } else {
        discountNote.textContent = '복지·가족 할인은 신청한 경우에만 적용돼요. 6~8월 사용분은 정액 할인 한도가 올라가요.';
      }
    } else if (st.discount === 'family') {
      discountNote.innerHTML = st.household >= 5
        ? '가구원 5인 이상 가구예요. <strong>대가족 30% 할인</strong>(월 16,000원 한도)을 신청하면 적용돼요. 자녀 3인 이상·출산가구도 같은 할인이 적용돼요.'
        : '대가족 할인은 <strong>가구원 5인 이상</strong>(또는 자녀 3인 이상·출산가구)이 대상이에요. 신청 후 적용돼요.';
    } else {
      discountNote.textContent = '정액 할인은 6~8월 사용분에 한도가 올라가요(생계·의료 20,000원 / 주거·교육 12,000원 / 차상위 10,000원). 한전ON이나 123에서 신청해야 적용돼요.';
    }

    // range 배경 채움
    var range = $('elec-usage-range');
    var pct = Math.max(0, Math.min(100, (usage / 1000) * 100));
    range.style.setProperty('--range-pct', pct + '%');
    range.style.setProperty('--range-pct', pct + '%');
  }

  /* ---------------- 도시가스 UI ---------------- */

  var gasUnit = 'cbm';

  function readGas() {
    var regionId = $('gas-region').value;
    var region = GAS_REGIONS[regionId] || null;
    var usage = parseFloat($('gas-usage').value);
    if (isNaN(usage) || usage < 0) usage = 0;
    var factor = parseFloat($('gas-factor').value);
    if (isNaN(factor) || factor <= 0) factor = DEFAULT_HEAT_FACTOR;
    var rate = parseFloat($('gas-rate').value);
    if (isNaN(rate) || rate < 0) rate = 0;
    var baseFee = parseFloat($('gas-base').value);
    if (isNaN(baseFee) || baseFee < 0) baseFee = 0;
    var cooking = parseFloat($('gas-cooking').value);
    if (isNaN(cooking) || cooking < 0) cooking = 0;
    var combined = $('gas-combined').checked;
    var pyeong = parseFloat($('gas-pyeong').value);
    if (isNaN(pyeong) || pyeong <= 0) pyeong = 0;
    var heatingType = $('gas-heating').value;
    return {
      unit: gasUnit,
      usage: usage,
      factor: factor,
      regionId: regionId,
      region: region,
      rate: rate,
      baseFee: baseFee,
      cooking: cooking,
      combined: combined,
      pyeong: pyeong,
      heatingType: heatingType
    };
  }

  function updateGasUnitUI() {
    var isCbm = gasUnit === 'cbm';
    $('gas-usage-unit').textContent = isCbm ? 'm³' : 'MJ';
    $('gas-usage-hint').textContent = isCbm ? '계량기 지침 차이' : '고지서의 사용열량';
    $('gas-factor-field').hidden = !isCbm;

    var presets = $('gas-presets');
    var values = isCbm ? [50, 100, 150, 200] : [1000, 2000, 3000, 5000];
    presets.innerHTML = values.map(function (v) {
      return '<button class="chip" type="button" data-gas-preset="' + v + '">' + nf.format(v) + (isCbm ? 'm³' : 'MJ') + '</button>';
    }).join('');
  }

  function updateGasRegionUI(keepValues) {
    var regionId = $('gas-region').value;
    var region = GAS_REGIONS[regionId];
    var hint = $('gas-region-hint');
    var detail = $('gas-region-detail');
    var cookingField = $('gas-cooking-field');

    if (region) {
      if (!keepValues) {
        $('gas-rate').value = region.heating;
        $('gas-base').value = region.baseFee;
        $('gas-cooking').value = region.cooking;
      }
      hint.textContent = '적용 ' + region.applied + ' · 부가세 별도';
      detail.textContent = region.provider + ' · ' + region.source + ' · 주택용 ' + rateStr(region.heating) + '원/MJ, 기본요금 ' + num(region.baseFee) + '원/월';
      var hasDiff = Math.abs(region.cooking - region.heating) > 1e-9;
      cookingField.hidden = !hasDiff;
      if (!hasDiff) $('gas-combined').checked = true;
    } else {
      hint.textContent = '내 고지서 기준 입력';
      detail.textContent = '고지서에 적힌 주택용 단가(원/MJ, 부가세 별도)와 기본요금을 직접 입력하세요. 단가가 바뀌면 지역은 자동으로 "직접 입력"이 돼요.';
      cookingField.hidden = true;
    }
  }

  function renderGas() {
    var st = readGas();
    var mj = st.unit === 'cbm' ? st.usage * st.factor : st.usage;
    var r = calcGas({
      mj: mj,
      heatingRate: st.rate,
      cookingRate: st.cooking,
      baseFee: st.baseFee,
      combined: st.combined
    });

    // 입력 단위 안내
    var convNote = $('gas-conv-note');
    if (st.unit === 'cbm') {
      convNote.textContent = usageStr(st.usage) + 'm³ × ' + st.factor + 'MJ/m³ = 약 ' + mjStr(mj) + 'MJ (열량계수는 추정값이에요)';
    } else {
      convNote.textContent = '고지서에 적힌 사용열량(MJ)을 그대로 입력했어요.';
    }

    // 결과 요약
    $('gas-total').textContent = num(r.total);
    $('gas-total-val').textContent = won(r.total);
    var regionName = st.region ? st.region.short : '직접 입력';
    $('gas-sub').textContent = mjStr(mj) + 'MJ · ' + regionName + ' · 부가세 10% 포함';
    $('gas-avg').textContent = mj > 0
      ? '1MJ당 평균 약 ' + r.avgPerMj.toFixed(1) + '원 (부가세 포함)'
      : '사용량을 입력하면 예상 요금이 계산돼요';

    // 상세 내역
    $('gas-mj-note').textContent = st.unit === 'cbm'
      ? usageStr(st.usage) + 'm³ × ' + st.factor + 'MJ/m³'
      : '고지서 사용열량 직접 입력';
    $('gas-mj-val').textContent = mjStr(mj) + 'MJ';

    if (r.split) {
      $('gas-usage-charge-note').textContent =
        num(r.cookingPart) + 'MJ × ' + rateStr(r.cookingRate) + '원 + ' + num(r.heatingPart) + 'MJ × ' + rateStr(r.heatingRate) + '원';
    } else {
      $('gas-usage-charge-note').textContent = mjStr(mj) + 'MJ × ' + rateStr(r.heatingRate) + '원';
    }
    $('gas-usage-charge-val').textContent = won(r.usageCharge);
    $('gas-base-note').textContent = st.region ? st.region.provider.split('·')[0].trim() + ' 기준 월 기본요금' : '가구당 월 기본요금';
    $('gas-base-val').textContent = won(r.baseFee);
    $('gas-subtotal-val').textContent = won(r.subtotal);
    $('gas-vat-val').textContent = won(r.vat);

    // 평수 참고
    var pyeongLine = $('gas-pyeong-line');
    if (st.pyeong > 0 && mj > 0) {
      pyeongLine.hidden = false;
      pyeongLine.textContent = '입력한 사용량은 평당 약 ' + (mj / st.pyeong).toFixed(1) + 'MJ 예요 (' + mjStr(mj) + 'MJ ÷ ' + st.pyeong + '평, 참고용).';
    } else {
      pyeongLine.hidden = true;
    }

    // 난방 방식 안내
    var note = $('gas-heating-note');
    var notice = $('gas-notice');
    note.hidden = true;
    notice.hidden = true;
    if (st.heatingType === 'central') {
      note.hidden = false;
      note.innerHTML = '<strong>중앙난방</strong>은 세대별 계량기가 없으면 면적·사용일수를 기준으로 관리비에 부과돼요. 아래 계산은 도시가스 주택용 단가 기준 추정치라 실제 관리비와 차이가 클 수 있어요.';
      notice.hidden = false;
      notice.textContent = '중앙난방(관리비 부과) 가구예요. 실제 난방비는 관리사무소 고지 내역을 확인하세요.';
    } else if (st.heatingType === 'district') {
      note.hidden = false;
      note.innerHTML = '<strong>지역난방</strong>은 도시가스가 아니라 지역난방 사업자의 열요금(원/MJ)을 적용해요. 이 계산기의 도시가스 단가와 금액이 달라요.';
      notice.hidden = false;
      notice.textContent = '지역난방 가구예요. 이 계산 결과는 도시가스 단가 기준 추정이라 실제 열요금과 달라요.';
    }

    // 출처 문구
    $('gas-disclaimer').textContent = '주택용 도시가스는 계절별 단가 차이가 없어요. 실제 고지서는 월별 평균열량·보정계수·검침일·요금 경감·지역 공급사에 따라 달라질 수 있는 참고용 추정입니다.';
  }

  /* ------------------------------------------------------------------------
     5. 이벤트 연결
     ------------------------------------------------------------------------ */
  function parseNumInput(el, opts) {
    opts = opts || {};
    var raw = el.value;
    if (raw === '' || raw === null) return 0;
    var v = parseFloat(raw);
    if (isNaN(v)) return 0;
    if (v < 0) v = 0;
    if (opts.max && v > opts.max) v = opts.max;
    return v;
  }

  function initElectricUI() {
    // 기본 사용 월: 현재 월
    var nowMonth = new Date().getMonth() + 1;
    $('elec-month').value = String(nowMonth);
    elecState.month = nowMonth;

    $('elec-month').addEventListener('change', function () {
      elecState.month = parseInt(this.value, 10) || 12;
      renderElectric();
    });

    var contractInputs = document.querySelectorAll('input[name="elec-contract"]');
    for (var i = 0; i < contractInputs.length; i++) {
      contractInputs[i].addEventListener('change', renderElectric);
    }

    var usageInput = $('elec-usage');
    var usageRange = $('elec-usage-range');

    usageRange.addEventListener('input', function () {
      usageInput.value = this.value;
      renderElectric();
    });

    usageInput.addEventListener('input', function () {
      var v = parseNumInput(this, { max: 3000 });
      if (v > 1000) {
        usageRange.value = 1000;
      } else {
        usageRange.value = Math.round(v / 10) * 10;
      }
      renderElectric();
    });

    usageInput.addEventListener('blur', function () {
      var v = parseNumInput(this, { max: 3000 });
      this.value = String(Math.round(v));
      usageRange.value = Math.min(1000, Math.round(v / 10) * 10);
      renderElectric();
    });

    $('elec-household').addEventListener('change', renderElectric);
    $('elec-discount').addEventListener('change', renderElectric);
    $('elec-last').addEventListener('input', renderElectric);
    $('elec-last').addEventListener('blur', function () {
      if (this.value !== '') {
        var v = parseNumInput(this, { max: 3000 });
        this.value = v > 0 ? String(Math.round(v)) : '';
      }
      renderElectric();
    });
  }

  function initGasUI() {
    var unitInputs = document.querySelectorAll('input[name="gas-unit"]');
    for (var i = 0; i < unitInputs.length; i++) {
      unitInputs[i].addEventListener('change', function () {
        var prev = gasUnit;
        gasUnit = this.value;
        if (prev !== gasUnit) {
          var usageEl = $('gas-usage');
          var v = parseNumInput(usageEl);
          var factor = parseNumInput($('gas-factor')) || DEFAULT_HEAT_FACTOR;
          if (gasUnit === 'mj') {
            usageEl.value = String(Math.round(v * factor));
          } else {
            usageEl.value = String(Math.round((v / factor) * 10) / 10);
          }
        }
        updateGasUnitUI();
        renderGas();
      });
    }

    $('gas-usage').addEventListener('input', renderGas);
    $('gas-presets').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-gas-preset]') : null;
      if (!btn) return;
      $('gas-usage').value = btn.getAttribute('data-gas-preset');
      renderGas();
    });

    $('gas-factor').addEventListener('input', renderGas);

    $('gas-region').addEventListener('change', function () {
      updateGasRegionUI(false);
      renderGas();
    });

    function onManualRateEdit() {
      var region = GAS_REGIONS[$('gas-region').value];
      if (!region) return;
      var rate = parseFloat($('gas-rate').value);
      var base = parseFloat($('gas-base').value);
      var cooking = parseFloat($('gas-cooking').value);
      var changed = Math.abs((isNaN(rate) ? 0 : rate) - region.heating) > 1e-9 ||
        Math.abs((isNaN(base) ? 0 : base) - region.baseFee) > 1e-9 ||
        (Math.abs(region.cooking - region.heating) > 1e-9 && Math.abs((isNaN(cooking) ? 0 : cooking) - region.cooking) > 1e-9);
      if (changed) {
        $('gas-region').value = 'custom';
        updateGasRegionUI(true);
      }
    }

    $('gas-rate').addEventListener('input', function () { onManualRateEdit(); renderGas(); });
    $('gas-base').addEventListener('input', function () { onManualRateEdit(); renderGas(); });
    $('gas-cooking').addEventListener('input', function () { onManualRateEdit(); renderGas(); });
    $('gas-combined').addEventListener('change', renderGas);
    $('gas-pyeong').addEventListener('input', renderGas);
    $('gas-heating').addEventListener('change', renderGas);

    updateGasUnitUI();
    updateGasRegionUI(false);
  }

  function initTabs() {
    var tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
    var panels = {
      electric: $('panel-electric'),
      gas: $('panel-gas')
    };

    function activate(name, focusTab) {
      tabs.forEach(function (tab) {
        var on = tab.getAttribute('data-tab') === name;
        tab.setAttribute('aria-selected', on ? 'true' : 'false');
        tab.tabIndex = on ? 0 : -1;
        panels[tab.getAttribute('data-tab')].hidden = !on;
        if (on && focusTab) tab.focus();
      });
      try {
        var url = new URL(window.location.href);
        if (name === 'gas') {
          url.searchParams.set('tab', 'gas');
        } else {
          url.searchParams.delete('tab');
        }
        window.history.replaceState(null, '', url.toString());
      } catch (err) { /* file:// 등에서는 주소 변경 생략 */ }
    }

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        activate(tab.getAttribute('data-tab'), false);
      });
      tab.addEventListener('keydown', function (e) {
        var idx = tabs.indexOf(tab);
        var nextIdx = null;
        if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
        if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
        if (e.key === 'Home') nextIdx = 0;
        if (e.key === 'End') nextIdx = tabs.length - 1;
        if (nextIdx !== null) {
          e.preventDefault();
          activate(tabs[nextIdx].getAttribute('data-tab'), true);
        }
      });
    });

    // URL의 ?tab=gas 로 바로 열기
    var initial = 'electric';
    try {
      var params = new URLSearchParams(window.location.search);
      if (params.get('tab') === 'gas' || window.location.hash === '#gas') initial = 'gas';
    } catch (err2) { /* noop */ }
    if (initial === 'gas') activate('gas', false);
  }

  function init() {
    initTabs();
    initElectricUI();
    initGasUI();
    renderElectric();
    renderGas();
  }

  /* 테스트/디버그용 공개 API */
  var EnergyCalc = {
    TARIFF: TARIFF,
    DISCOUNTS: DISCOUNTS,
    GAS_REGIONS: GAS_REGIONS,
    GAS_COOKING_LIMIT_MJ: GAS_COOKING_LIMIT_MJ,
    DEFAULT_HEAT_FACTOR: DEFAULT_HEAT_FACTOR,
    seasonOf: seasonOf,
    isSuperuserMonth: isSuperuserMonth,
    isWelfareSummer: isWelfareSummer,
    calcElectricity: calcElectricity,
    calcGas: calcGas
  };

  if (typeof window !== 'undefined') {
    window.EnergyCalc = EnergyCalc;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = EnergyCalc;
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})();
