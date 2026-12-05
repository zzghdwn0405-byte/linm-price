(function () {
  var D = window.__LINM__;
  if (!D) { document.body.innerHTML = '<p style="padding:24px;color:#8b97ab">데이터를 불러오지 못했습니다 (data.js).</p>'; return; }

  /* ── helpers ─────────────────────────────── */
  var WON = function (n) { return n == null ? '—' : Math.round(n).toLocaleString('ko-KR') + '원'; };
  var MAN = function (n) {
    if (n == null) return '—';
    if (n >= 100000000) return (n / 100000000).toFixed(1).replace(/\.0$/, '') + '억';
    if (n >= 10000) return Math.round(n / 10000).toLocaleString('ko-KR') + '만';
    return Math.round(n).toLocaleString('ko-KR');
  };
  var PCT = function (v) { return (v == null) ? '—' : (v > 0 ? '+' : '') + Math.round(v) + '%'; };
  var GRADE_ORDER = ['유일', '다중신화', '1신화', '신스만', '전설', '준전설', '스타터'];
  var GRADE_LABEL = {
    '유일': '유일 변신·인형·성물', '다중신화': '신화 2개 이상', '1신화': '신화 1개',
    '신스만': '신화 스킬만', '전설': '전설 다수', '준전설': '전설 소수', '스타터': '영웅·스타터'
  };
  var VERDICT_CLS = { '꿀매': 'g', '참고': 'c', '적정': 'f', '고평가': 'b', '보류': 'n', '의심': 'w' };
  var VERDICT_TXT = { '보류': '보류', '의심': '의심' };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var BT = 'https://www.barotem.com/product/view/';
  var btHref = function (id) { return id ? BT + encodeURIComponent(String(id)) : null; };
  var FORM_LBL = { '몸만': '몸만', '통': '통(풀셋)' };

  /* ── header ──────────────────────────────── */
  var t = D.meta.collected_at;
  var dt = t.slice(0, 16).replace('T', ' ');
  $('#upd').textContent = dt;
  $('#upd-sub').textContent = '표본 ' + (D.stat.total_rows || (D.stat.live_raw + D.stat.sold_raw)).toLocaleString('ko-KR') +
    '건 · 판매 ' + D.stat.live_raw.toLocaleString('ko-KR') + ' / 체결 ' + D.stat.sold_raw.toLocaleString('ko-KR');
  (function tierLine() {
    var m = D.meta, t = m.tiers || {};
    var bt = m.backtest || {};
    var pct = function (a) { return a ? (a[1] * 100).toFixed(1) + '%' : '측정 불가'; };
    $('#upd-tier').innerHTML = '티어 A <b>' + (t.A || 0) + '</b> · B <b>' + (t.B || 0) + '</b> · C <b>' + (t.C || 0) + '</b>' +
      ' <i>백테스트 오차 A ' + pct(bt.A) + ' · B ' + pct(bt.B) + ' · C ' + pct(bt.C) + '</i>';
  })();
  $('#foot-time').textContent = dt + ' KST · ' + (D.meta.pages || '');

  /* ── tabs ────────────────────────────────── */
  var PANES = { price: '#pane-price', group: '#pane-group', resell: '#pane-resell', insight: '#pane-insight' };
  $$('.tab').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('.tab').forEach(function (x) { x.classList.remove('on'); x.setAttribute('aria-selected', 'false'); });
      b.classList.add('on'); b.setAttribute('aria-selected', 'true');
      Object.keys(PANES).forEach(function (k) { $(PANES[k]).classList.toggle('on', k === b.dataset.tab); });
      window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
    });
  });

  /* ═══════════ TAB 1 : 매물 시세 ═══════════ */
  var LS = D.listings;
  $('#hero-total').textContent = (D.stat.live_raw + D.stat.sold_raw).toLocaleString('ko-KR');
  $('#hero-sold').textContent = D.stat.sold_raw;
  $('#tab-price-n').textContent = LS.length + '건';
  $('#tab-resell-n').textContent = D.resell.length + '건';

  (function gradeTable() {
    var rows = ['<div class="grow th"><span>등급</span><span style="text-align:right;color:#7fa5ff">신섭 중앙값</span><span style="text-align:right;color:#4fd1a5">구섭 중앙값</span></div>'];
    var best = null;
    GRADE_ORDER.forEach(function (g) {
      var d = D.grade_summary[g]; if (!d) return;
      var a = d['신섭'], b = d['구섭'];
      if (!a.sold_n && !b.sold_n) return;
      var gap = (a.sold_med && b.sold_med) ? Math.round((a.sold_med / b.sold_med - 1) * 100) : null;
      if (gap != null && (!best || Math.abs(gap) > Math.abs(best.gap))) best = { g: g, gap: gap, a: a.sold_med, b: b.sold_med };
      rows.push('<div class="grow" data-grade="' + g + '">' +
        '<span class="gname">' + g + '<i>' + GRADE_LABEL[g] + '</i></span>' +
        '<span class="gval new">' + MAN(a.sold_med) + (a.sold_med ? '원' : '') + '<small>n ' + a.sold_n + '</small></span>' +
        '<span class="gval old">' + MAN(b.sold_med) + (b.sold_med ? '원' : '') + '<small>n ' + b.sold_n + '</small></span></div>');
    });
    $('#grade-table').innerHTML = rows.join('');
    if (best) {
      $('#hero-insight').innerHTML = '<b>' + best.g + '</b> 등급은 신섭 중앙값이 구섭보다 <b>' +
        (best.gap > 0 ? '+' : '') + best.gap + '%</b> ' + (best.gap > 0 ? '높습니다' : '낮습니다') +
        ' · ' + MAN(best.a) + '원 vs ' + MAN(best.b) + '원' +
        '<br><span class="dim">판정은 등급·거래형태·계정유형·계열·레벨까지 맞춘 체결가로만 냅니다. 이 표는 시장 전체 중앙값입니다.</span>';
    }
    $$('#grade-table .grow[data-grade]').forEach(function (el) {
      el.addEventListener('click', function () {
        setChip('#f-grade', el.dataset.grade);
        renderList();
        document.querySelector('#list').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  })();

  // 판정 요약 (v6 기준 + v5 참고 병기) — 배지를 누르면 그 판정만 필터링 (v7)
  (function verdictSummary() {
    var s = D.stat, h = s.hold_why || {}, rc = s.ref_counts || {};
    // 배지 = 필터 버튼. 0건은 disabled
    var btn = function (kind, label, cls, n) {
      n = +n || 0;
      var dis = n <= 0;
      return '<button type="button" class="vs-chip vs-btn ' + cls + '" data-kind="' + kind + '"' +
        ' data-label="' + esc(label) + '" aria-pressed="false"' + (dis ? ' disabled aria-disabled="true"' : '') +
        ' title="' + esc(label) + (dis ? ' 0건 — 누를 수 없습니다' : ' ' + n.toLocaleString('ko-KR') + '건만 보기') + '">' +
        esc(label) + ' <b>' + n.toLocaleString('ko-KR') + '</b></button>';
    };
    var tap = '<span class="vs-tap">숫자를 누르면 그 판정만 모아 봅니다 · 다시 누르면 해제</span>';
    $('#vsum').innerHTML =
      '<span class="vs-chip n">v6 판정 <b>' + (s.judged || 0) + '</b> / ' + s.live_n + '건</span>' +
      btn('v6', '꿀매', 'n', s.sweet) +
      btn('v6', '리셀', 'n', s.resell) +
      '<span class="vs-note"><b>v6 엄격 기준(티어 A·체결 5건·편차 1.5)을 통과하는 매물이 없어 확정 판정은 0건</b>입니다 — ' +
      'A티어 표본 부족(레벨 미상 ' + h.level + ' · 체결 부족 ' + h.sample + ' · 편차 큼 ' + h.spread + ').</span>' + tap;
    $('#refsum').innerHTML =
      '<span class="vs-chip c">참고(오차 ~48%)</span>' +
      btn('ref', '꿀매', 'g', rc['꿀매']) +
      btn('ref', '적정', 'f', rc['적정']) +
      btn('ref', '고평가', 'b', rc['고평가']) +
      btn('ref', '의심', 'w', rc['의심']) +
      btn('ref', '보류', 'n', rc['보류']) +
      '<span class="vs-note">v5 규칙(등급·거래형태·계정유형·계열 하드키 + 체결 5건 + 편차 2.0) 판정입니다. ' +
      '백테스트 중앙 오차가 48%라 <b>참고용으로만</b> 표시하고, 꿀매·리셀 확정은 v6 기준만 인정합니다.</span>' + tap;
  })();

  /* ── 필터 ────────────────────────────────── */
  var state = { group: '전체', server: '전체', job: '전체', grade: '전체', q: '', sort: 'sweet', shown: 30, judgedOnly: false, verdictFilter: null };

  $$('#seg-group button').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('#seg-group button').forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('on'); state.group = b.dataset.g; state.server = '전체';
      buildServerSelect(); renderList();
    });
  });

  function buildServerSelect() {
    var opts = ['<option value="전체">전체 서버</option>'];
    D.servers.filter(function (s) { return state.group === '전체' || s.group === state.group; })
      .slice(0, 40).forEach(function (s) {
        opts.push('<option value="' + esc(s.server) + '">' + esc(s.server) + ' (' + s.group + ')</option>');
      });
    $('#f-server').innerHTML = opts.join('');
    if (state.server !== '전체') $('#f-server').value = state.server;
  }
  buildServerSelect();
  $('#f-server').addEventListener('change', function () { state.server = this.value; renderList(); });

  var JOBS = ['전체'].concat(['기사', '요정', '마법사', '총사', '투사', '군주', '신성검사', '광전사', '뇌신', '암흑기사', '마검사', '다크엘프', '사신']);
  $('#f-job').innerHTML = JOBS.map(function (j, i) { return '<button class="chip' + (i === 0 ? ' on' : '') + '" data-v="' + j + '">' + j + '</button>'; }).join('');
  var GRADES = ['전체'].concat(GRADE_ORDER);
  $('#f-grade').innerHTML = GRADES.map(function (g, i) { return '<button class="chip' + (i === 0 ? ' on' : '') + '" data-v="' + g + '">' + g + '</button>'; }).join('');

  function chipHandler(sel, key) {
    $$(sel + ' .chip').forEach(function (b) {
      b.addEventListener('click', function () {
        $$(sel + ' .chip').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on'); state[key] = b.dataset.v; state.shown = 30; renderList();
      });
    });
  }
  function setChip(sel, val) {
    $$(sel + ' .chip').forEach(function (x) { x.classList.toggle('on', x.dataset.v === val); });
    if (sel === '#f-job') state.job = val; else state.grade = val;
    state.shown = 30;
  }
  chipHandler('#f-job', 'job');
  chipHandler('#f-grade', 'grade');

  var qTimer = null;
  $('#f-q').addEventListener('input', function () {
    var v = this.value.trim();
    clearTimeout(qTimer);
    qTimer = setTimeout(function () { state.q = v; state.shown = 30; renderList(); }, 220);
  });
  $('#f-sort').addEventListener('change', function () { state.sort = this.value; state.shown = 30; renderList(); });
  $('#f-judged').addEventListener('click', function () {
    state.judgedOnly = !state.judgedOnly;
    this.classList.toggle('on', state.judgedOnly);
    state.shown = 30; renderList();
  });

  var REG = function (s) {
    var m = /(\d+)월\s*(\d+)일\s*(\d+):(\d+)/.exec(s || '');
    return m ? (+m[1]) * 1000000 + (+m[2]) * 10000 + (+m[3]) * 100 + (+m[4]) : 0;
  };
  var VC = { '꿀매': 0, '참고': 1, '적정': 2, '고평가': 3, '의심': 4, '보류': 5 };
  var rvOf = function (x) { return (x.rf && x.rf.v) || '보류'; };
  var isJudged = function (x) { return x.v !== '보류' || rvOf(x) !== '보류'; };

  /* ── 판정 배지 → 목록 필터 (v7) ───────────── */
  var RESELL_IDS = {};
  (D.resell || []).forEach(function (r) { if (r && r.id != null) RESELL_IDS[r.id] = 1; });
  var FILTER_LABEL = { ref: '참고', v6: 'v6 판정' };

  function hitVerdict(x, vf) {
    if (vf.kind === 'ref') return rvOf(x) === vf.label;
    if (vf.label === '리셀') return !!RESELL_IDS[x.i];
    return (x.v || '보류') === vf.label;
  }

  function renderVerdictBar(n) {
    var bar = $('#verdict-bar');
    if (!bar) return;
    var vf = state.verdictFilter;
    if (!vf) { bar.hidden = true; bar.innerHTML = ''; return; }
    bar.hidden = false;
    bar.innerHTML = '<span class="vb-k">현재 필터</span>' +
      '<span class="vb-t">' + (FILTER_LABEL[vf.kind] || vf.kind) + ' · ' + esc(vf.label) + '</span>' +
      '<span class="vb-n">' + (+n || 0).toLocaleString('ko-KR') + '건</span>' +
      '<button type="button" class="vbar-x" id="vbar-clear">해제 ✕</button>';
    $('#vbar-clear').addEventListener('click', clearVerdict);
  }

  function syncVerdictButtons() {
    var vf = state.verdictFilter;
    $$('.vs-btn').forEach(function (b) {
      var on = !!vf && vf.kind === b.dataset.kind && vf.label === b.dataset.label;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function scrollToResults() {
    var bar = $('#verdict-bar');
    var target = (bar && !bar.hidden) ? bar : $('#list');
    if (!target) return;
    var head = document.querySelector('.top');
    var off = head ? head.offsetHeight : 0;
    var y = target.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop) - off - 8;
    window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
  }

  function setVerdict(vf) {
    state.verdictFilter = vf;
    state.shown = 30;
    syncVerdictButtons();
    renderList();
    if (vf) scrollToResults();
  }

  function clearVerdict() { if (state.verdictFilter) setVerdict(null); }

  $$('.vs-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      if (b.disabled) return;
      var f = { kind: b.dataset.kind, label: b.dataset.label };
      var same = !!state.verdictFilter && state.verdictFilter.kind === f.kind && state.verdictFilter.label === f.label;
      setVerdict(same ? null : f);
    });
  });

  function filtered() {
    var q = state.q.toLowerCase();
    var arr = LS.filter(function (x) {
      if (state.group !== '전체' && x.g !== state.group) return false;
      if (state.server !== '전체' && x.sb !== state.server) return false;
      if (state.job !== '전체' && x.j !== state.job) return false;
      if (state.grade !== '전체' && x.gr !== state.grade) return false;
      if (state.verdictFilter && !hitVerdict(x, state.verdictFilter)) return false;
      if (state.judgedOnly && !isJudged(x)) return false;
      if (q && x.t.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var s = state.sort;
    arr.sort(function (a, b) {
      if (s === 'sweet') {
        var d = VC[a.v] - VC[b.v]; if (d) return d;
        var dr = (VC[rvOf(a)] || 5) - (VC[rvOf(b)] || 5); if (dr) return dr;
        return (a.vs == null ? 999 : a.vs) - (b.vs == null ? 999 : b.vs);
      }
      if (s === 'new') return REG(b.rg) - REG(a.rg);
      if (s === 'low') return a.p - b.p;
      if (s === 'high') return b.p - a.p;
      return (a.vs == null ? 999 : a.vs) - (b.vs == null ? 999 : b.vs);
    });
    return arr;
  }

  function chipsHTML(pc) {
    if (!pc || !pc.length) return '';
    return '<div class="pchips">' + pc.map(function (c) {
      return '<span class="pchip ' + c[1] + '">' + esc(c[0]) + '</span>';
    }).join('') + '</div>';
  }

  function refLine(x) {
    if (!D.meta || !D.meta.allow_ref || !x.rf) return '';
    var r = x.rf;
    if (!r.v || r.v === '보류') return '';
    var cls = VERDICT_CLS[r.v] || 'n';
    var vs = (r.p50 && x.p) ? Math.round((x.p / r.p50 - 1) * 100) : null;
    var txt = r.v + (vs == null ? '' : ' ' + PCT(vs));
    return '<div class="refline"><span class="rl-tag">참고(오차 ~48%)</span>' +
      '<span class="vd ' + cls + ' rl-v">' + esc(txt) + '</span>' +
      '<span class="rl-n">v5 규칙 · 체결 ' + (r.nu || 0) + '건' + (r.sp ? ' · 편차 ' + r.sp : '') +
      (r.p25 && r.p75 ? ' · P25~P75 ' + MAN(r.p25) + '~' + MAN(r.p75) : '') + '</span></div>';
  }

  function card(x) {
    var vc = VERDICT_CLS[x.v] || 'n';
    var vtxt = VERDICT_TXT[x.v] || (x.v + ' ' + PCT(x.vs));
    var conf = x.c === '높음' ? '<span class="conf 높음">신뢰높음</span>'
      : (x.c === '보통' ? '<span class="conf 보통">참고용</span>' : '');
    var why = (x.v === '보류' && x.why) ? '<span class="why">' + esc(x.why) + '</span>' : '';
    var bar = '';
    if (x.a && x.b && x.b > x.a) {
      var pos = Math.min(Math.max((x.p - x.a) / (x.b - x.a), 0), 1) * 100;
      pos = Math.max(2, Math.min(98, pos));
      bar = '<div class="bar"><span class="band" style="left:0;right:0"></span><span class="dot" style="left:' + pos.toFixed(1) + '%"></span></div>' +
        '<div class="bar-l"><span>P25 ' + MAN(x.a) + '</span><span>중앙 ' + MAN(x.m) + '</span><span>P75 ' + MAN(x.b) + '</span></div>';
    }
    var cmp;
    if (x.nu > 0 && x.m != null) {
      cmp = '체결 <b>' + x.nu + '건</b> 중앙 <b>' + WON(x.m) + '</b>' + (x.n > x.nu ? ' <span class="dim">(후보 ' + x.n + ')</span>' : '');
    } else if (x.nu > 0) {
      cmp = '체결 <b>' + x.nu + '건</b> · 표본 부족';
    } else {
      cmp = '같은 조건 체결 표본 없음';
    }
    var ev = '<details class="ev"><summary>근거 · 비교 ' + x.n + '건(체결 ' + x.nu + ')' +
      (x.a && x.b ? ' · P25 ' + MAN(x.a) + '~P75 ' + MAN(x.b) + ' · 편차 ' + x.sp : '') +
      '</summary><div class="ev-body">' +
      '<p>' + esc(x.gr) + ' · ' + esc(x.fm === '모름' ? '거래형태 미표기' : (FORM_LBL[x.fm] || x.fm)) +
      ' · ' + esc(x.ac === '모름' ? '계정 미표기' : (x.ac === '선물' ? '선물하기' : '구글')) +
      (x.lv ? ' · Lv' + x.lv + '±3' : '') + ' 의 거래완료만 비교했습니다.</p>' +
      (x.v === '보류' && x.why ? '<p class="warn">보류 사유: ' + esc(x.why) + '</p>' : '') +
      (x.pr && x.pr.length ? '<p class="dim">체결가 ' + x.pr.length + '건: ' + x.pr.slice(0, 10).map(MAN).join(' · ') + (x.pr.length > 10 ? ' …' : '') + '</p>' : '') +
      (D.meta.allow_ref && x.rf && x.rf.v && x.rf.v !== '보류'
        ? '<p class="refnote">v5 참고 판정: <b>' + esc(x.rf.v) + '</b>' + (x.rf.p25 ? ' · P25 ' + MAN(x.rf.p25) + ' / 중앙 ' + MAN(x.rf.p50) + ' / P75 ' + MAN(x.rf.p75) : '') +
          ' · 체결 ' + (x.rf.nu || 0) + '건' + (x.rf.sp ? ' · 편차 ' + x.rf.sp : '') +
          ' — <b>참고용</b>입니다(백테스트 오차 ~48%). 꿀매·리셀 확정은 v6 티어 기준만 인정합니다.</p>'
        : '') +
      '<p class="dim">수수료 5%(최대 45,000원)는 리셀 계산에만 씁니다. 시세 판정은 체결가만 봅니다.</p>' +
      '</div></details>';
    return '<article class="card v-' + x.v + '">' +
      '<div class="c-top"><span class="srv ' + (x.g === '신섭' ? 'new' : 'old') + '">' + x.g + '</span>' +
      '<span class="tier t-' + x.tr + '" title="A=거래형태·계정유형 둘 다 표기 / B=하나만 / C=둘 다 없음">' + x.tr + '</span>' +
      '<span class="meta">' + esc(x.sb) + ' · <b>' + esc(x.j) + '</b>' + (x.lv ? ' · Lv' + x.lv : '') + '</span>' +
      '<span class="vd ' + vc + '">' + vtxt + '</span>' + conf + why + '</div>' +
      '<a class="title" href="' + btHref(x.i) + '" target="_blank" rel="noopener noreferrer">' + esc(x.t) + '<i class="go" aria-hidden="true">↗</i></a>' +
      chipsHTML(x.pc) + refLine(x) +
      '<div class="price-row"><b>' + WON(x.p) + '</b><span class="cmp">' + cmp + '</span></div>' +
      bar + ev +
      '<a class="btn-open" href="' + btHref(x.i) + '" target="_blank" rel="noopener noreferrer"><span>바로템 원문 열기</span><i class="go" aria-hidden="true">↗</i></a>' +
      '</article>';
  }

  function renderList() {
    var arr = filtered();
    $('#list-count').textContent = arr.length.toLocaleString('ko-KR');
    $('#list-judged').textContent = arr.filter(isJudged).length.toLocaleString('ko-KR');
    var slice = arr.slice(0, state.shown);
    $('#list').innerHTML = slice.length ? slice.map(card).join('') :
      '<div class="empty">조건에 맞는 매물이 없습니다. 필터를 풀어 보세요.</div>';
    $('#more').hidden = arr.length <= state.shown;
    $('#more').textContent = '더 보기 (' + Math.max(0, arr.length - state.shown) + '건)';
    renderVerdictBar(arr.length);
  }
  $('#more').addEventListener('click', function () { state.shown += 30; renderList(); });
  renderList();

  /* ═══════════ TAB 2 : 스펙 그룹 ═══════════ */
  (function groups() {
    var sel = $('#g-select');
    sel.innerHTML = D.groups.map(function (g, i) {
      return '<option value="' + i + '">' + g.g + ' · ' + g.gr + ' — 거래완료 ' + g.sn + ' · 판매 ' + g.ln + '</option>';
    }).join('');
    function draw(i) {
      var g = D.groups[i];
      var soldPrices = g.sold.map(function (s) { return s.price; });
      var strip = soldPrices.slice(0, 46).map(function (p) { return '<span>' + MAN(p) + '</span>'; }).join('');
      var liveRows = g.live.slice(0, 40).map(function (x) {
        var cls = VERDICT_CLS[x.verdict] || 'n';
        var vsG = (g.smed && x.price) ? Math.round((x.price / g.smed - 1) * 100) : null;
        var col = vsG == null ? '#8b97ab' : (vsG < 0 ? '#37d39b' : '#ff7b6b');
        var href = btHref(x.id);
        return '<tr class="lr"' + (href ? ' data-href="' + href + '"' : '') + '><td class="num">' + WON(x.price) + '</td>' +
          '<td class="dv" style="color:' + col + '">' + PCT(vsG) + '</td>' +
          '<td class="mt"><a class="mtl"' + (href ? ' href="' + href + '"' : '') +
          ' target="_blank" rel="noopener noreferrer">' +
          '<span class="vd ' + cls + '" style="font-size:8px;padding:2px 4px">' + (VERDICT_TXT[x.verdict] || x.verdict) + '</span>' +
          '<span class="tt">' + esc(x.title) + '</span>' +
          (href ? '<i class="go" aria-hidden="true">↗</i>' : '') + '</a></td></tr>';
      }).join('');
      var soldRows = g.sold.slice().sort(function (a, b) { return b.price - a.price; }).slice(0, 24).map(function (x) {
        var href = btHref(x.id);
        return '<tr class="lr"' + (href ? ' data-href="' + href + '"' : '') + '><td class="num">' + WON(x.price) + '</td>' +
          '<td class="dv" style="color:#8b97ab;font-weight:600">' + esc(x.job) + '</td>' +
          '<td class="mt"><a class="mtl"' + (href ? ' href="' + href + '"' : '') +
          ' target="_blank" rel="noopener noreferrer"><span class="tt">' + esc(x.title) + '</span>' +
          (href ? '<i class="go" aria-hidden="true">↗</i>' : '') + '</a></td></tr>';
      }).join('');
      $('#group-body').innerHTML =
        '<div class="resell-intro" style="border-color:#2a3345;background:linear-gradient(160deg,#151a24,#0f1219)">' +
        '<h2 style="color:#dfe6f2;background:none;-webkit-text-fill-color:#dfe6f2">' + g.g + ' · ' + g.gr + '</h2>' +
        '<p style="color:#9aa7bb">' + (GRADE_LABEL[g.gr] || g.lb) + ' · 이 등급만 모아 본 표입니다. 판매가능 매물의 Δ는 <b style="color:#e8c37a">같은 그룹 거래완료 중앙값</b> 대비입니다.</p>' +
        '<div class="kpi3"><div><span>거래완료 표본</span><b>' + g.sn + '건</b></div>' +
        '<div><span>거래완료 중앙값</span><b>' + WON(g.smed) + '</b></div>' +
        '<div><span>시세 P25~P75</span><b style="font-size:10.5px">' + MAN(g.s25) + '~' + MAN(g.s75) + '</b></div></div></div>' +
        '<div class="sec"><h3>거래완료 가격 분포 <small>' + MAN(g.smin) + '~' + MAN(g.smax) + '원</small></h3><div class="strip">' + strip + '</div></div>' +
        '<div class="sec"><h3>판매가능 vs 시세 <small>' + g.ln + '건' + (g.ln > 40 ? ' 중 상위 40건' : '') + '</small></h3><table class="tbl">' +
        '<tr><th style="width:86px">가격</th><th style="width:52px;text-align:right">Δ시세</th><th>매물 · 판정</th></tr>' + liveRows + '</table>' +
        '<p class="note">Δ는 이 그룹 전체 거래완료 중앙값 대비 참고값입니다. 판정 칩(꿀매/보류 등)은 거래형태·계정유형·계열·레벨까지 맞춘 체결가로만 낸 값입니다.</p></div>' +
        '<div class="sec"><h3>거래완료 상위 <small>체결가</small></h3><table class="tbl">' +
        '<tr><th style="width:86px">체결가</th><th style="width:52px;text-align:right">직업</th><th>매물</th></tr>' + soldRows + '</table></div>';
    }
    sel.addEventListener('change', function () { draw(+this.value); });
    $('#group-body').addEventListener('click', function (e) {
      if (e.target.closest('a, summary, select, button')) return;
      var tr = e.target.closest('tr.lr[data-href]');
      if (!tr) return;
      window.open(tr.getAttribute('data-href'), '_blank', 'noopener,noreferrer');
    });
    draw(0);
  })();

  /* ═══════════ TAB 3 : 리셀 ═══════════ */
  (function resell() {
    var byId = {};
    LS.forEach(function (x) { byId[x.i] = x; });
    var list = D.resell.map(function (r) { return { x: byId[r.id], r: r }; })
      .filter(function (o) { return o.x; })
      .sort(function (a, b) { return b.r.roi - a.r.roi; });

    $('#r-n').textContent = list.length + '건';
    $('#r-max').textContent = list.length ? WON(Math.max.apply(null, list.map(function (o) { return o.r.profit; }))) : '—';
    $('#r-comp').textContent = list.length ? Math.min.apply(null, list.map(function (o) { return o.r.n; })) + '건+' : '5건 기준';

    $('#resell-list').innerHTML = list.length ? list.map(function (o) {
      var x = o.x, r = o.r;
      var comps = (r.comps || []).slice(0, 8).map(function (c) {
        var href = btHref(c.id);
        var inner = '<b>' + WON(c.price) + '</b><span>Lv' + (c.level || '—') + ' · ' + esc(c.title) + '</span>' +
          (href ? '<i class="go" aria-hidden="true">↗</i>' : '');
        return '<li>' + (href ? '<a class="cl" href="' + href + '" target="_blank" rel="noopener noreferrer">' + inner + '</a>' : inner) + '</li>';
      }).join('');
      return '<article class="rc">' +
        '<div class="h"><span class="srv ' + (x.g === '신섭' ? 'new' : 'old') + '">' + x.g + '</span>' +
        '<span class="meta">' + esc(x.sb) + ' · <b>' + esc(x.j) + '</b>' + (x.lv ? ' · Lv' + x.lv : '') + '</span>' +
        '<span class="roi">+' + Math.round(r.roi) + '%</span></div>' +
        '<p class="title"><a href="' + BT + x.i + '" target="_blank" rel="noopener noreferrer">' + esc(x.t) + '</a></p>' +
        chipsHTML(x.pc) +
        '<div class="fin"><div><span>매입가</span><b>' + WON(x.p) + '</b></div>' +
        '<div><span>기준가 P25×0.95</span><b>' + WON(r.base) + '</b></div>' +
        '<div><span>수수료</span><b>' + WON(r.fee) + '</b></div>' +
        '<div><span>순마진</span><b style="color:#ff9c62">' + WON(r.profit) + '</b></div></div>' +
        '<div class="bar-l" style="margin-top:7px"><span>체결 ' + r.n + '건 · P25 ' + MAN(r.p25) + ' · P75 ' + MAN(r.p75) + '</span><span>편차 ' + r.sp + '</span></div>' +
        '<details class="ev"><summary>비교한 거래완료 보기</summary><ul>' + comps + '</ul></details>' +
        '<a class="btn-open" href="' + BT + x.i + '" target="_blank" rel="noopener noreferrer"><span>바로템 원문 열기</span><i class="go" aria-hidden="true">↗</i></a>' +
        '</article>';
    }).join('') :
      '<div class="empty"><b style="color:#e9edf5;font-size:13px">v6 확정 기준을 통과하는 리셀 후보가 없습니다 (0건).</b><br>' +
      '리셀은 <b>A 티어(거래형태·계정유형 둘 다 표기)</b> + 체결 5건 + 편차 1.5 이하 + P25×0.95 기준 순마진 15%·10만원을 모두 넘어야 합니다. ' +
      '이번 3,821건에는 A 티어 체결 표본이 38건뿐이라 조건을 채운 매물이 없습니다.<br>' +
      'v5 참고 판정은 매물 시세 탭 카드에 <b>참고(오차 ~48%)</b>로 병기해 두었습니다 — 확정이 아니라 눈금으로만 보세요.</div>';

    var near = D.near || [];
    $('#second-list').innerHTML = near.length ? near.map(function (n) {
      return '<a class="nrow" href="' + btHref(n.id) + '" target="_blank" rel="noopener noreferrer">' +
        '<div class="nl1"><span class="srv ' + ((n.g || '신섭') === '신섭' ? 'new' : 'old') + '">' + (n.g || '') + '</span>' +
        '<span class="nt">' + esc(n.title) + '</span>' +
        '<span class="np">' + WON(n.price) + '</span>' +
        '<span class="np" style="color:#37d39b">' + PCT(n.vs) + '</span></div>' +
        '<div class="nwhy">✕ ' + esc((n.why || []).join(' · ')) + '</div></a>';
    }).join('') : '<div class="empty">후보 없음</div>';
  })();

  /* ═══════════ TAB 4 : 인사이트 ═══════════ */
  (function insight() {
    var s = D.stat, total = s.live_raw + s.sold_raw;
    $('#i-total').textContent = total.toLocaleString('ko-KR');
    $('#i-live').textContent = s.live_raw;
    $('#i-sold').textContent = s.sold_raw;

    var judgedPct = Math.round(s.judged / s.live_n * 100);
    var hiPct = Math.round(s.high_conf / s.live_n * 100);
    var lvPct = Math.round(s.level_known / s.live_n * 100);
    var fmPct = Math.round(s.form_known / s.live_n * 100);
    var acPct = Math.round(s.acct_known / s.live_n * 100);
    $('#i-kpis').innerHTML =
      '<div><span>판정 가능</span><b>' + judgedPct + '%</b><i>' + s.judged + ' / ' + s.live_n + '건</i></div>' +
      '<div><span>신뢰 높음(편차 ≤1.5)</span><b>' + hiPct + '%</b><i>' + s.high_conf + '건</i></div>' +
      '<div><span>보류</span><b>' + Math.round(s.hold / s.live_n * 100) + '%</b><i>' + s.hold + '건</i></div>' +
      '<div><span>제목에 레벨 표기</span><b>' + lvPct + '%</b><i>' + s.level_known + '건</i></div>' +
      '<div><span>거래형태(몸만/통) 표기</span><b>' + fmPct + '%</b><i>' + s.form_known + '건</i></div>' +
      '<div><span>계정유형(선물/구글) 표기</span><b>' + acPct + '%</b><i>' + s.acct_known + '건</i></div>';

    var rows = ['<tr><th>가격대</th><th style="text-align:right">매물</th><th style="text-align:right">판정률</th><th style="text-align:right">신뢰높음</th><th style="text-align:right">꿀매</th><th style="text-align:right">고평가</th></tr>'];
    (s.bands || []).forEach(function (b) {
      rows.push('<tr><td><b>' + b.label + '</b></td>' +
        '<td class="num">' + b.n + '</td>' +
        '<td class="num">' + Math.round(b.judged / b.n * 100) + '%</td>' +
        '<td class="num" style="color:' + (b.high / b.n < 0.1 ? '#ff7b6b' : '#37d39b') + '">' + Math.round(b.high / b.n * 100) + '%</td>' +
        '<td class="num" style="color:#37d39b">' + b.sweet + '</td>' +
        '<td class="num" style="color:#ff7b6b">' + b.over + '</td></tr>');
    });
    $('#i-bands').innerHTML = rows.join('');

    $('#i-iqr').textContent = s.disp_med_iqr;
    $('#i-body').textContent = s.body_pct;
    $('#i-nolv').textContent = Math.round((s.live_n - s.level_known) / s.live_n * 100);
    $('#i-notform').textContent = Math.round((s.live_n - s.form_known) / s.live_n * 100);
    $('#i-notac').textContent = Math.round((s.live_n - s.acct_known) / s.live_n * 100);

    var h = s.hold_why || {};
    $('#i-hold').innerHTML =
      '<p><span class="hl">결론: 제목에 정보가 없어서 판정하지 못하는 매물이 대부분입니다.</span></p>' +
      '<p>· 판매가능 <b>' + s.live_n + '건</b> 중 판정 <b>' + s.judged + '건(' + judgedPct + '%)</b>, 보류 <b>' + s.hold + '건</b>. ' +
      '보류 사유는 <b>레벨 미상 ' + h.level + '건</b>, <b>같은 조건 체결 5건 미만 ' + h.sample + '건</b>, <b>편차 2.0 초과 ' + h.spread + '건</b>입니다.</p>' +
      '<p>· 하드 키 5개(서버군·계열·거래형태·계정유형·등급)에 신스만 등급의 <b>신스 1개/2개 이상</b> 구분과 레벨 ±3까지 더하고, v6에서 거래형태·계정유형 표기 여부로 A/B/C 티어를 나눕니다. A티어가 판매 ' + (D.meta.tiers.A||0) + '건뿐이라 ' + s.live_n.toLocaleString('ko-KR') + '건으로도 한 칸에 5건이 차지 않습니다. ' +
      '표본을 억지로 늘려 판정하지 않는 것이 이번 개편의 핵심입니다.</p>' +
      '<p>· 리셀은 더 엄격합니다. 거래형태·계정유형이 둘 다 적힌 매물이 <b>' + s.both_known + '건</b>뿐이라, 지금은 기준을 통과하는 후보가 <b>' + s.resell + '건</b>입니다.</p>';

    var bd = function (lab) { var r = (s.bands || []).filter(function (x) { return x.label === lab; })[0]; return r || { n: 0, judged: 0, high: 0, sweet: 0, over: 0 }; };
    var lo1 = bd('10~50만'), lo2 = bd('50~200만'), hi1 = bd('200~1,000만'), hi2 = bd('1,000만+');
    var loN = lo1.n + lo2.n, loJ = lo1.judged + lo2.judged, hiN = hi1.n + hi2.n, hiJ = hi1.judged + hi2.judged;
    $('#i-verdict').innerHTML =
      '<p><span class="hl">결론: 판정이 안 되는 지금은, 고가 매물일수록 확인권 값어치가 큽니다.</span></p>' +
      '<p>· <b>10~200만원</b> ' + loN + '건 중 v6 판정은 <b>' + loJ + '건</b>입니다. 이번에는 이 구간도 확정 판정이 서지 않았으니, 카드의 <b>참고(오차 ~48%)</b> 눈금으로 방향만 보세요.</p>' +
      '<p>· 반면 <b>200만원 이상</b> ' + hiN + '건 중 v6 판정은 <b>' + hiJ + '건</b>입니다. 고가 계정은 같은 등급·레벨이라도 <b>몸만/통·비각 포함·각인·스킬 실물·유일 개수</b>에서 가격이 갈리는데, 제목에 그 정보가 빠져 있거나 TJ·도전으로만 적혀 있습니다.</p>' +
      '<p>· 따라서 <code>물품시세확인권</code>은 <b>200만원 이상 매물을 볼 때만</b> 본전을 넘기기 쉽습니다. 200만원짜리에서 10%만 잘못 판단해도 20만원 차이입니다. 다만 확인권 단가가 그보다 비싸면 이득이 없으니, 단가를 확인한 뒤 결정하세요.</p>' +
      '<p style="color:#8b97ab">※ 확인권 단가는 이번 수집에서 확인하지 못했습니다(로그인 후 유료서비스 화면에서 확인 필요).</p>';

    (function tiers() {
      var m = D.meta, t = m.tiers || {}, bt = m.backtest || {}, s = D.stat;
      var pctTxt = function (a) { return a ? (a[1] * 100).toFixed(1) + '%' : '측정 불가'; };
      var nTxt = function (a) { return a ? a[0] + '건' : '0건'; };
      $('#i-tiers').innerHTML =
        '<table class="tbl"><tr><th style="width:40px">티어</th><th>정의</th><th style="text-align:right">판매</th>' +
        '<th style="text-align:right">백테스트 표본</th><th style="text-align:right">오차율</th><th>판정</th></tr>' +
        '<tr><td><b>A</b></td><td>거래형태+계정유형 둘 다 표기</td><td class="num">' + (t.A || 0) + '</td>' +
        '<td class="num">' + nTxt(bt.A) + '</td><td class="num">' + pctTxt(bt.A) + '</td><td>꿀매·적정·고평가</td></tr>' +
        '<tr><td><b>B</b></td><td>둘 중 하나만 표기</td><td class="num">' + (t.B || 0) + '</td>' +
        '<td class="num">' + nTxt(bt.B) + '</td><td class="num">' + pctTxt(bt.B) + '</td><td>참고만(게이트 통과 시)</td></tr>' +
        '<tr><td><b>C</b></td><td>둘 다 미표기</td><td class="num">' + (t.C || 0) + '</td>' +
        '<td class="num">' + nTxt(bt.C) + '</td><td class="num">' + pctTxt(bt.C) + '</td><td>보류</td></tr></table>' +
        '<p class="note"><b>이번 결과: v6 확정 판정 ' + (s.judged || 0) + '건 · 꿀매 ' + s.sweet + ' · 리셀 ' + s.resell + '건.</b> ' +
        'B 티어 오차율이 52.5%로 기준(25% 이하)을 넘어 참고 판정도 꺼져 있고, A 티어는 체결 5건을 채운 매물이 없습니다. ' +
        '표본 3,821건으로는 제목에 거래형태·계정유형을 <b>둘 다</b> 적은 매물이 판매 3.4%(82건)뿐이라 하드 키 한 칸에 5건이 차지 않습니다.</p>' +
        '<p class="note">그래서 카드에는 v6 티어 칩과 함께 <b>v5 참고 판정(오차 ~48%)</b>을 병기했습니다. 참고는 “시세 흐름을 보는 눈금”이고, ' +
        '<b>꿀매·리셀 확정은 v6 기준만</b> 인정합니다. 체결 데이터를 매일 id로 누적하면 A/B 표본이 차면서 확정 판정이 열립니다.</p>';
    })();
  })();
})();
