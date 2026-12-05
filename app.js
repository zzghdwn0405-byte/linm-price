(function () {
  var D = window.__LINM__;
  if (!D) { document.body.innerHTML = '<p style="padding:24px;color:#8b97ab">데이터를 불러오지 못했습니다 (data.js).</p>'; return; }

  /* ── helpers ─────────────────────────────── */
  var WON = function (n) { return n == null ? '—' : n.toLocaleString('ko-KR') + '원'; };
  var MAN = function (n) {
    if (n == null) return '—';
    if (n >= 100000000) return (n / 100000000).toFixed(1).replace(/\.0$/, '') + '억';
    if (n >= 10000) return Math.round(n / 10000).toLocaleString('ko-KR') + '만';
    return n.toLocaleString('ko-KR');
  };
  var PCT = function (v) { return (v == null) ? '—' : (v > 0 ? '+' : '') + Math.round(v) + '%'; };
  var GRADE_ORDER = { '신화': 0, '신화스킬': 1, '전설': 2, '준전설': 3, '스타터': 4 };
  var GRADE_LABEL = { '신화': '신화 변신·인형·성물', '신화스킬': '신화 스킬', '전설': '전설 다수', '준전설': '전설 소수', '스타터': '영웅·스타터' };
  var VERDICT_CLS = { '꿀매': 'g', '적정': 'f', '고평가': 'b', '표본부족': 'n', '편차큼': 'n' };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  // 바로템 매물 원문 — PC·모바일 모두 www.barotem.com/product/view/{id} 로 열림(m.barotem.com 없음, 2026-12-05 확인)
  var BT = 'https://www.barotem.com/product/view/';
  var btHref = function (id) { return id ? BT + encodeURIComponent(String(id)) : null; };

  /* ── header time ─────────────────────────── */
  var t = D.meta.collected_at; // 2026-12-05T21:10:00+09:00
  var dt = t.slice(0, 16).replace('T', ' ');
  $('#upd').textContent = dt;
  $('#upd-sub').textContent = '표본 ' + (D.stat.live_raw + D.stat.sold_raw).toLocaleString('ko-KR') +
    '건 · 판매가능 ' + D.stat.live_raw + ' / 거래완료 ' + D.stat.sold_raw;
  $('#foot-time').textContent = dt + ' KST';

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
  $('#tab-resell-n').textContent = Object.keys(D.resell).length + '건';

  // 등급 표
  (function gradeTable() {
    var rows = ['<div class="grow th"><span>등급</span><span style="text-align:right;color:#7fa5ff">신섭 중앙값</span><span style="text-align:right;color:#4fd1a5">구섭 중앙값</span></div>'];
    var best = null;
    Object.keys(D.grade_summary).forEach(function (g) {
      var d = D.grade_summary[g], a = d['신섭'], b = d['구섭'];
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
        ' · ' + MAN(best.a) + '원 vs ' + MAN(best.b) + '원';
    }
    $$('#grade-table .grow[data-grade]').forEach(function (el) {
      el.addEventListener('click', function () {
        setChip('#f-grade', el.dataset.grade);
        renderList();
        document.querySelector('#list').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  })();

  // 필터 UI
  var state = { group: '전체', server: '전체', job: '전체', grade: '전체', q: '', sort: 'sweet', shown: 30 };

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
  var GRADES = ['전체', '신화', '신화스킬', '전설', '준전설', '스타터'];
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

  var REG = function (s) {
    var m = /(\d+)월\s*(\d+)일\s*(\d+):(\d+)/.exec(s || '');
    return m ? (+m[1]) * 1000000 + (+m[2]) * 10000 + (+m[3]) * 100 + (+m[4]) : 0;
  };
  var VC = { '꿀매': 0, '적정': 1, '고평가': 2, '편차큼': 3, '표본부족': 4 };

  function filtered() {
    var q = state.q.toLowerCase();
    var arr = LS.filter(function (x) {
      if (state.group !== '전체' && x.g !== state.group) return false;
      if (state.server !== '전체' && x.sb !== state.server) return false;
      if (state.job !== '전체' && x.j !== state.job) return false;
      if (state.grade !== '전체' && x.gr !== state.grade) return false;
      if (q && x.t.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var s = state.sort;
    arr.sort(function (a, b) {
      if (s === 'sweet') {
        var d = VC[a.v] - VC[b.v]; if (d) return d;
        return (a.vs == null ? 999 : a.vs) - (b.vs == null ? 999 : b.vs);
      }
      if (s === 'new') return REG(b.rg) - REG(a.rg);
      if (s === 'low') return a.p - b.p;
      if (s === 'high') return b.p - a.p;
      return (a.vs == null ? 999 : a.vs) - (b.vs == null ? 999 : b.vs);
    });
    return arr;
  }

  function card(x) {
    var vc = VERDICT_CLS[x.v] || 'n';
    var vtxt = (x.v === '표본부족' || x.v === '편차큼') ? x.v : x.v + ' ' + PCT(x.vs);
    var conf = x.c === '높음' ? '<span class="conf 높음">신뢰높음</span>' : (x.c === '보통' ? '<span class="conf 보통">신뢰보통</span>' : '');
    var plus = (x.pl || []).slice(0, 6).map(function (p) { return '<span class="p ' + p[1] + '">' + esc(p[0]) + '</span>'; }).join('');
    var bar = '';
    if (x.a && x.b && x.b > x.a) {
      var pos = Math.min(Math.max((x.p - x.a) / (x.b - x.a), 0), 1) * 100;
      // clamp into 0..100 for display of the dot
      pos = Math.max(2, Math.min(98, pos));
      bar = '<div class="bar"><span class="band" style="left:0;right:0"></span><span class="dot" style="left:' + pos.toFixed(1) + '%"></span></div>' +
        '<div class="bar-l"><span>P25 ' + MAN(x.a) + '</span><span>중앙 ' + MAN(x.m) + '</span><span>P75 ' + MAN(x.b) + '</span></div>';
    }
    var cmp = x.m ? '유사 <b>' + x.n + '건</b> 중앙 <b>' + WON(x.m) + '</b>' : '비교 표본 없음';
    return '<a class="card v-' + x.v + '" href="' + btHref(x.i) + '" target="_blank" rel="noopener noreferrer">' +
      '<div class="c-top"><span class="srv ' + (x.g === '신섭' ? 'new' : 'old') + '">' + x.g + '</span>' +
      '<span class="meta">' + esc(x.sb) + ' · <b>' + esc(x.j) + '</b>' + (x.lv ? ' · Lv' + x.lv : '') + '</span>' +
      '<span class="vd ' + vc + '">' + vtxt + '</span>' + conf + '</div>' +
      '<p class="title">' + esc(x.t) + '</p>' +
      (plus ? '<div class="plus">' + plus + '</div>' : '') +
      '<div class="price-row"><b>' + WON(x.p) + '</b><span class="cmp">' + cmp + '</span></div>' +
      bar + '</a>';
  }

  function renderList() {
    var arr = filtered();
    $('#list-count').textContent = arr.length.toLocaleString('ko-KR');
    $('#list-judged').textContent = arr.filter(function (x) { return x.v !== '표본부족' && x.v !== '편차큼'; }).length.toLocaleString('ko-KR');
    var slice = arr.slice(0, state.shown);
    $('#list').innerHTML = slice.length ? slice.map(card).join('') :
      '<div class="empty">조건에 맞는 매물이 없습니다. 필터를 풀어 보세요.</div>';
    $('#more').hidden = arr.length <= state.shown;
    $('#more').textContent = '더 보기 (' + Math.max(0, arr.length - state.shown) + '건)';
  }
  $('#more').addEventListener('click', function () { state.shown += 30; renderList(); });
  renderList();

  /* ═══════════ TAB 2 : 스펙 그룹 ═══════════ */
  (function groups() {
    var sel = $('#g-select');
    sel.innerHTML = D.groups.map(function (g, i) {
      return '<option value="' + i + '">' + g.g + ' · ' + g.gr + ' (' + GRADE_LABEL[g.gr] + ') — 거래완료 ' + g.sn + ' · 판매 ' + g.ln + '</option>';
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
          '<span class="vd ' + cls + '" style="font-size:8px;padding:2px 4px">' + x.verdict + '</span>' +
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
        '<p style="color:#9aa7bb">' + GRADE_LABEL[g.gr] + ' · 이 그룹만 모아 본 표입니다. 판매가능 매물의 Δ는 <b style="color:#e8c37a">같은 그룹 거래완료 중앙값</b> 대비입니다.</p>' +
        '<div class="kpi3"><div><span>거래완료 표본</span><b>' + g.sn + '건</b></div>' +
        '<div><span>거래완료 중앙값</span><b>' + WON(g.smed) + '</b></div>' +
        '<div><span>시세 P25~P75</span><b style="font-size:10.5px">' + MAN(g.s25) + '~' + MAN(g.s75) + '</b></div></div></div>' +
        '<div class="sec"><h3>거래완료 가격 분포 <small>' + MAN(g.smin) + '~' + MAN(g.smax) + '원</small></h3><div class="strip">' + strip + '</div></div>' +
        '<div class="sec"><h3>판매가능 vs 시세 <small>' + g.ln + '건 중 상위 40건</small></h3><table class="tbl">' +
        '<tr><th style="width:86px">가격</th><th style="width:52px;text-align:right">Δ시세</th><th>매물 · 판정</th></tr>' + liveRows + '</table></div>' +
        '<div class="sec"><h3>거래완료 상위 <small>체결가</small></h3><table class="tbl">' +
        '<tr><th style="width:86px">체결가</th><th style="width:52px;text-align:right">직업</th><th>매물</th></tr>' + soldRows + '</table></div>';
    }
    sel.addEventListener('change', function () { draw(+this.value); });
    // 행의 빈 칸(가격·Δ·직업)을 눌러도 원문이 열리도록 — 제목 칸 <a>와 겹치면 <a>가 처리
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
    var ids = Object.keys(D.resell);
    var list = ids.map(function (id) { return { x: byId[id], r: D.resell[id] }; })
      .filter(function (o) { return o.x; })
      .sort(function (a, b) { return b.r.roi - a.r.roi; });

    $('#r-n').textContent = list.length + '건';
    $('#r-max').textContent = list.length ? WON(Math.max.apply(null, list.map(function (o) { return o.r.pf; }))) : '—';
    if (list.length) {
      var nmi = Math.min.apply(null, list.map(function (o) { return o.r.n; }));
      var nma = Math.max.apply(null, list.map(function (o) { return o.r.n; }));
      $('#r-comp').textContent = (nmi === nma ? nmi : nmi + '~' + nma) + '건';
    }

    $('#resell-list').innerHTML = list.length ? list.map(function (o) {
      var x = o.x, r = o.r;
      var comps = (r.comps || []).slice(0, 8).map(function (c) {
        var href = btHref(c.id);
        var inner = '<b>' + WON(c.price) + '</b><span>Lv' + (c.level || '—') + ' · ' + esc(c.title) + '</span>' +
          (href ? '<i class="go" aria-hidden="true">↗</i>' : '');
        return '<li>' + (href
          ? '<a class="cl" href="' + href + '" target="_blank" rel="noopener noreferrer">' + inner + '</a>'
          : inner) + '</li>';
      }).join('');
      return '<article class="rc">' +
        '<div class="h"><span class="srv ' + (x.g === '신섭' ? 'new' : 'old') + '">' + x.g + '</span>' +
        '<span class="meta">' + esc(x.sb) + ' · <b>' + esc(x.j) + '</b>' + (x.lv ? ' · Lv' + x.lv : '') + '</span>' +
        '<span class="roi">+' + Math.round(r.roi) + '%</span></div>' +
        '<p class="title"><a href="' + BT + x.i + '" target="_blank" rel="noopener noreferrer">' + esc(x.t) + '</a></p>' +
        '<div class="fin"><div><span>매입가</span><b>' + WON(x.p) + '</b></div>' +
        '<div><span>예상 적정가</span><b>' + WON(r.ex) + '</b></div>' +
        '<div><span>수수료</span><b>' + WON(r.fee) + '</b></div>' +
        '<div><span>예상 차익</span><b style="color:#ff9c62">' + WON(r.pf) + '</b></div></div>' +
        '<div class="bar-l" style="margin-top:7px"><span>표본 ' + r.n + '건 · P25 ' + MAN(r.q25) + ' · 중앙 ' + MAN(r.ex) + ' · P75 ' + MAN(r.q75) + '</span><span>신뢰 ' + r.conf + '</span></div>' +
        '<details class="ev"><summary>비교한 거래완료 보기</summary><ul>' + comps + '</ul></details>' +
        '<a class="btn-open" href="' + BT + x.i + '" target="_blank" rel="noopener noreferrer"><span>바로템 원문 열기</span><i class="go" aria-hidden="true">↗</i></a>' +
        '</article>';
    }).join('') : '<div class="empty">지금은 리셀 기준을 넘는 매물이 없습니다. 표본이 쌓이면 다시 계산됩니다.</div>';

    var second = LS.filter(function (x) { return x.v === '꿀매' && !D.resell[x.i] && x.n >= 6 && x.m && x.p >= 100000; })
      .sort(function (a, b) { return (a.vs || 0) - (b.vs || 0); }).slice(0, 8);
    $('#second-list').innerHTML = second.length ? second.map(function (x) {
      return '<a class="grow2" href="' + btHref(x.i) + '" target="_blank" rel="noopener noreferrer">' +
        '<span class="srv ' + (x.g === '신섭' ? 'new' : 'old') + '">' + x.g + '</span>' +
        '<span class="t2">' + esc(x.j) + ' · ' + esc(x.t) + '</span>' +
        '<span class="p2">' + WON(x.p) + '</span><span class="p2" style="color:#37d39b;width:52px;text-align:right">' + PCT(x.vs) + '</span></a>';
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
    $('#i-kpis').innerHTML =
      '<div><span>시세 비교에 쓴 판매가능</span><b>' + s.live_n + '</b><i>/ ' + s.live_raw + '</i></div>' +
      '<div><span>판정 가능(표본·편차 충족)</span><b>' + judgedPct + '%</b><i>' + s.judged + '건</i></div>' +
      '<div><span>신뢰 ' + "'높음'" + '</span><b>' + hiPct + '%</b><i>' + s.high_conf + '건</i></div>' +
      '<div><span>제목에 레벨 표기</span><b>' + lvPct + '%</b><i>' + s.level_known + '건</i></div>';

    var rows = ['<tr><th>가격대</th><th style="text-align:right">매물</th><th style="text-align:right">판정률</th><th style="text-align:right">신뢰높음</th><th style="text-align:right">꿀매</th><th style="text-align:right">고평가</th></tr>'];
    (s.bands || []).forEach(function (b) {
      rows.push('<tr><td><b>' + b.label + '</b></td>' +
        '<td class="num">' + b.n + '</td>' +
        '<td class="num">' + Math.round(b.judged / b.n * 100) + '%</td>' +
        '<td class="num" style="color:' + (b.high / b.n < 0.2 ? '#ff7b6b' : '#37d39b') + '">' + Math.round(b.high / b.n * 100) + '%</td>' +
        '<td class="num" style="color:#37d39b">' + b.sweet + '</td>' +
        '<td class="num" style="color:#ff7b6b">' + b.over + '</td></tr>');
    });
    $('#i-bands').innerHTML = rows.join('');

    $('#i-iqr').textContent = s.disp_med_iqr;
    $('#i-body').textContent = s.body_pct;
    $('#i-nolv').textContent = Math.round((s.live_n - s.level_known) / s.live_n * 100);

    var hi = (s.bands || []).filter(function (b) { return b.label === '1,000만+' || b.label === '200~1,000만'; });
    var hiN = hi.reduce(function (a, b) { return a + b.n; }, 0);
    var hiH = hi.reduce(function (a, b) { return a + b.high; }, 0);
    var lo = (s.bands || []).filter(function (b) { return b.label === '~10만' || b.label === '10~50만'; });
    var loN = lo.reduce(function (a, b) { return a + b.n; }, 0);
    var loJ = lo.reduce(function (a, b) { return a + b.judged; }, 0);

    $('#i-verdict').innerHTML =
      '<p><span class="hl">결론: 50만원 이하 매물은 제목만으로 충분, 200만원 이상은 상세 확인이 필요합니다.</span></p>' +
      '<p>· <b>10~50만원 구간</b>은 매물 ' + loN + '건 중 ' + Math.round(loJ / Math.max(loN, 1) * 100) + '%를 판정할 수 있었고, 같은 스펙 표본이 8건 이상 모여 오차도 작습니다. 이 구간은 결제 없이 제목·가격만으로 "싸다/비싸다"를 가려도 크게 틀리지 않습니다.</p>' +
      '<p>· 반면 <b>200만원 이상</b>은 ' + hiN + '건 중 신뢰 ' + "'높음'" + '이 <b>' + hiH + '건(' + Math.round(hiH / Math.max(hiN, 1) * 100) + '%)</b>뿐입니다. 고가 계정은 같은 등급·레벨이라도 <b>몸만/통·비각 포함·각인·스킬 실물</b>에서 가격이 갈리는데, 제목에는 그 정보가 ' + (100 - Math.round(s.body_pct)) + '% 매물에서 빠져 있습니다.</p>' +
      '<p>· 따라서 <code>물품시세확인권</code>은 <b>200만원 이상 매물을 살 때만</b> 값어치가 있습니다. 200만원짜리에서 10%만 잘못 판단해도 20만원 차이이므로, 확인권 가격(사이트 유료서비스 안내에서 확인)이 그보다 싸면 충분히 본전입니다. 반대로 50만원 이하에서는 확인권을 사도 얻는 정보 대비 이득이 작습니다.</p>' +
      '<p style="color:#8b97ab">※ 확인권 단가는 이번 수집에서 확인하지 못했습니다(로그인 후 유료서비스 화면에서 확인 필요). 위 판단은 확인권 가격이 1만~5만원대라는 전제가 아니라, <b>절약 가능한 오판 금액</b>과 비교한 기준입니다.</p>';
  })();
})();
