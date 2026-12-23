// ===========================
// 育休・産休の給付金の計算 — 画面の制御
// 計算は ../lib/ikukyu.js（純粋関数）、制度の値は ../lib/ikukyu-values.js にだけ置く
// ===========================
(function () {
  'use strict';

  var I = window.Ikukyu;
  var IV = window.IkukyuValues;
  var IJ = window.IkukyuJumin;

  // --- ブラウザへの保存（README「ツールを追加するとき」12） ---
  // キーは必ず "seido-keisan_" で始める。全ツールが同じオリジンで localStorage を共有しているため
  var KEY_PREFIX = 'seido-keisan_';
  var DRAFT = 'ikukyu_draft';
  var store = {
    get: function (name, fallback) {
      try {
        var v = localStorage.getItem(KEY_PREFIX + name);
        return v === null ? fallback : JSON.parse(v);
      } catch (e) { return fallback; }
    },
    set: function (name, value) {
      try { localStorage.setItem(KEY_PREFIX + name, JSON.stringify(value)); } catch (e) { /* 保存できなくても続ける */ }
    },
    remove: function (name) {
      try { localStorage.removeItem(KEY_PREFIX + name); } catch (e) { /* 続ける */ }
    },
  };

  var $ = function (id) { return document.getElementById(id); };
  var form = $('form');
  var saved = store.get(DRAFT, null) || {};
  if (blank(saved)) saved = {};
  var state = I.normalizeInput(saved);
  var V3 = window.ScreenV3;
  var setBar = window.ScreenParts.fixbar({ waitForUser: true });

  // --- 開いた時の例（SCREEN 1.1「v3 の頁」、D2024・D2036）: 保存に無い必須の欄は例の値を入れて開く。保存に在る欄は人が触った値 ---
  // ex は人が触っていない例の欄。画面に印を出し、端末には保存しない。予定日は固定の日付にしない。開いた日の EXAMPLE_DAYS 日後
  var EXAMPLE_DAYS = 90;
  var EXAMPLE = (function () {
    var t = new Date();
    return { role: 'mother', salary: 300000, dueDate: I.fmt(Math.round(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 864e5) + EXAMPLE_DAYS) };
  })();
  var ex = {};
  Object.keys(EXAMPLE).forEach(function (k) { if (saved[k] === undefined) { ex[k] = true; state[k] = EXAMPLE[k]; } });
  if (saved.hyojun) dropSalary();
  // 標準報酬月額を入れた人の答えに、例の月給を混ぜない
  function dropSalary() { if (ex.salary) { delete ex.salary; state.salary = null; } }
  function draftOf(s) {
    var d = I.normalizeInput(s);
    Object.keys(ex).forEach(function (k) { delete d[k]; });
    return d;
  }
  function blank(d) { return JSON.stringify(I.normalizeInput(d)) === JSON.stringify(I.normalizeInput({})); }

  function yen(n) { return Math.round(n).toLocaleString('ja-JP') + '円'; }
  function yomi(n) {
    n = Number(n) || 0;
    if (n < 10000) return n ? n.toLocaleString('ja-JP') + '円' : '';
    var m = Math.floor(n / 10000), r = n % 10000;
    return m.toLocaleString('ja-JP') + '万' + (r ? r.toLocaleString('ja-JP') : '') + '円';
  }
  function jp(n) { return I.jp(n); }
  function md(n) { var s = I.fmt(n).split('-'); return (+s[1]) + '/' + (+s[2]); }

  function getPath(obj, path) { return path.split('.').reduce(function (o, k) { return o ? o[k] : undefined; }, obj); }
  function setPath(obj, path, v) {
    var ks = path.split('.'), o = obj;
    for (var i = 0; i < ks.length - 1; i++) o = o[ks[i]];
    o[ks[ks.length - 1]] = v;
  }

  function fillForm() {
    form.querySelectorAll('[data-k]').forEach(function (el) {
      var v = getPath(state, el.dataset.k);
      if (el.type === 'checkbox') el.checked = !!v;
      else if (el.type === 'number') el.value = v ? String(v) : (el.dataset.k === 'customRate' ? String(v) : '');
      else el.value = v === undefined || v === null ? '' : String(v);
    });
    updateYomi();
    updateUi();
  }
  function readField(el) {
    setPath(state, el.dataset.k, el.type === 'checkbox' ? el.checked : el.value);
    delete ex[el.dataset.k];
    if (el.dataset.k === 'hyojun' && el.value && ex.salary) { dropSalary(); $('salary').value = ''; }
  }
  function updateYomi() {
    form.querySelectorAll('output.yomi').forEach(function (o) {
      var input = $(o.getAttribute('for'));
      o.textContent = input && input.value ? '（' + yomi(Number(input.value)) + '）' : '';
    });
  }
  function updateUi() {
    var mother = state.role === 'mother';
    document.querySelectorAll('.mother-only').forEach(function (el) { el.hidden = !mother; });
    document.querySelectorAll('.father-only').forEach(function (el) { el.hidden = mother; });
    $('papa-block').hidden = !state.papa.use;
    $('custom-rate-block').hidden = state.pref !== 'custom';
    $('jitan-block').hidden = !state.jitan.use;
    // 育休の期間の既定値を案内に出す
    var due = I.parseDate(state.dueDate), birth = I.parseDate(state.birthDate);
    var b = birth === null ? due : birth;
    if (b !== null) {
      $('leaveEnd-hint').textContent = '空なら子が1歳になる前日（' + jp(I.firstBirthday(b) - 1) + '）まで。保育所に入れないときなどは、1歳6か月（' + jp(I.reachDay(b, 18)) + '）、2歳（' + jp(I.reachDay(b, 24)) + '）まで延ばせます。';
      $('leaveStart-hint').textContent = state.papa.use ? '空なら産後パパ育休の翌日から。' : '空なら生まれた日（' + jp(b) + '）から。';
    }
  }

  // --- 休む間の住民税（../lib/ikukyu-jumin.js） ---
  var HOW = { kyuyo: '給与から', matome: '最後の給与からまとめて', jibun: '自分で' };
  function juminLine(p) {
    if (p.stop === null) return '住民税は、休む間も給与から引かれます（1か月 約' + yen(p.monthly) + '）';
    var parts = [];
    ['matome', 'jibun'].forEach(function (how) {
      var ps = p.pays.filter(function (x) { return x.how === how && x.mi <= p.end; });
      if (!ps.length) return;
      var sum = ps.reduce(function (n, x) { return n + x.amount; }, 0), a = I.monthLabel(ps[0].mi), b = I.monthLabel(ps[ps.length - 1].mi);
      parts.push(HOW[how] + ' 約' + yen(sum) + '（' + (ps.length > 1 ? a + '〜' + b + 'の' + ps.length + '回' : a) + '）');
    });
    return parts.length ? '休業中に払う住民税の目安: ' + parts.join('、') : '休業中に払う住民税はない見込みです';
  }
  function juminHow(p) {
    if (p.stop === null) return '';
    var m = p.stop % 12 + 1;
    return ' 住民税は、' + m + '月に休みに入ると、' + (m >= 6 ? '翌月の分から自分で納めます。勤め先に頼むと、最後の給与からまとめて引けます。'
      : m === 5 ? '6月から自分で納めます。'
        : p.pays.some(function (x) { return x.how === 'matome'; }) ? '5月分までを最後の給与からまとめて引き、6月から自分で納めます。5月分までも自分で納める市区町村もあります。'
          : '5月分までの残りも、6月からの分も自分で納めます。');
  }
  // 住民税の計算へ行く時に、見立てた年収と社会保険料を持って行く。行き先に自分で入れた給与が在れば書き換えない。給与が例のままの間は持って行かない
  var carry = null;
  ['click', 'auxclick'].forEach(function (type) {
    $('to-juminzei').addEventListener(type, function () {
      var had = store.get('juminzei_draft', null) || {};
      if (carry && !had.income) store.set('juminzei_draft', Object.assign({}, had, { income: carry.income, shakai: had.shakai || carry.shakai }));
    });
  });

  // --- 結果の表示 ---
  function row(tbody, cells, cls) {
    var tr = document.createElement('tr');
    if (cls) tr.className = cls;
    cells.forEach(function (c, i) {
      var cell = document.createElement(i === 0 ? 'th' : 'td');
      if (i === 0) cell.scope = 'row';
      if (c && c.nodeType) cell.appendChild(c); else cell.textContent = c;
      tr.appendChild(cell);
    });
    tbody.appendChild(tr);
    return tr;
  }
  function benefit(list, name, amount, lines, src) {
    var li = document.createElement('li');
    var head = document.createElement('p');
    head.className = 'b-head';
    var n = document.createElement('span'); n.textContent = name;
    var a = document.createElement('strong'); a.textContent = amount;
    head.appendChild(n); head.appendChild(a);
    li.appendChild(head);
    lines.forEach(function (t) { var p = document.createElement('p'); p.className = 'b-rule'; p.textContent = t; li.appendChild(p); });
    var s = document.createElement('p'); s.className = 'b-src';
    s.textContent = '根拠: ' + src + '（確認日 ' + checkedJp + '）';
    li.appendChild(s);
    list.appendChild(li);
  }
  function judge(id, ok, why, has) {
    var box = $(id);
    box.classList.toggle('is-hikazei', has && ok);
    box.querySelector('.judge-tag').textContent = has ? (ok ? '満たす' : '満たさない') : '—';
    box.querySelector('.judge-why').textContent = has ? why : '';
  }
  function clearTable(id) { var tb = $(id).tBodies[0]; tb.textContent = ''; return tb; }

  var checkedJp = (function () { var c = IV.CHECKED.split('-'); return c[0] + '年' + (+c[1]) + '月' + (+c[2]) + '日'; })();

  // 次の 1 文: 月ごとの表の「受け取り」が空の月の数。1 つも無ければ、いちばん少ない月（同じ額の月が並ぶ時は出さない）
  function nextLine(months) {
    var got = months.map(function (m) { return m.receiptTotal; });
    if (!got.some(Boolean)) return null;
    var none = got.filter(function (v) { return !v; }).length;
    if (none) return ['給付の入金が無い月が、', none + 'か月', 'ある。'];
    var min = Math.min.apply(null, got), at = got.indexOf(min);
    return at === got.lastIndexOf(min) ? ['いちばん少ない月は、' + (months[at].mi % 12 + 1) + '月の\u00a0', yen(min), '。'] : null;
  }

  // 条件の 1 行に名前の出ない欄のまとまり（ScreenV3.others）: 出産、育休の予定、配偶者の状況。給与の欄と育休の最後の日は、名前の出ている物を render が除く
  var MORE = [['babies', 'sanka'], ['papa', 'leaveStart'], ['spouse']];
  function render() {
    var r = I.calc(state, { extend: true }), d = r.input;
    var keys = Object.keys(EXAMPLE), exs = keys.filter(function (k) { return ex[k]; }), all = exs.length === keys.length;
    keys.forEach(function (k) { V3.example(k, !!ex[k]); });
    // 「くわしく入れる」の summary に今の状態を出す（SCREEN.md 1.1 の 4）
    updateSummaries(I.normalizeInput(state));
    setBar(r.ok ? '受け取る合計 ' + yen(r.totalWithIchiji) : '');
    var box = $('msgs');
    box.textContent = '';
    var list = $('benefits');
    list.textContent = '';
    ['net', 'sched', 'periods', 'steps'].forEach(clearTable);
    $('notes').textContent = ''; $('stage-note').hidden = true;
    $('rows').hidden = !r.ok;
    var next = r.ok ? nextLine(r.months) : null;
    $('next').hidden = !next;
    ['next-pre', 'next-yen', 'next-post'].forEach(function (id, i) { $(id).textContent = next ? next[i] : ''; });
    $('exempt').textContent = ''; $('net-note').textContent = ''; $('jumin-how').textContent = '';
    $('jumin-line').textContent = '休業中も住民税はかかります';
    carry = null;
    $('jitan-result').hidden = true;

    if (!r.ok) {
      $('r-cond').textContent = '';
      $('r-lead').textContent = (r.need === 'due' ? '出産予定日' : '毎月の給与') + 'を入れると計算します';
      V3.num('r-big', '—', '円');
      box.hidden = true;
      judge('j-days', false, '', false); judge('j-spouse', false, '', false);
      $('period-detail').hidden = true;
      drawBars(r);
      return;
    }
    $('period-detail').hidden = !(r.leave && r.leave.periods.length);
    var jm = IJ.plan(r);   // 休む間の住民税（年額・払う月と額）
    var perMonth = d.juminzei || jm.monthly;
    if (!ex.salary) carry = { income: jm.income, shakai: jm.shakai };
    $('jumin-line').textContent = juminLine(jm);
    $('jumin-how').textContent = juminHow(jm);

    // 入力の直しは面に。前提の注は「給付ごとの額と計算」の後ろ、1歳を過ぎた育休の条件は育休の終了日の欄の下
    var put = function (at, m) { var p = document.createElement('p'); p.textContent = m; at.appendChild(p); };
    r.messages.forEach(function (m) { put(box, m); });
    box.hidden = r.messages.length === 0;
    r.notes.forEach(function (m) {
      if (/^1歳を過ぎた/.test(m)) { $('stage-note').textContent = m; $('stage-note').hidden = false; } else put($('notes'), m);
    });

    // 面: 使った条件と、数字が何の額か。例のままの欄が在れば頭に「例:」「一部は例:」（D2036）
    var pay = d.salary ? '月給' + yomi(d.salary) : d.hyojun ? '標準報酬月額' + yomi(d.hyojun) : '6か月の給与' + yomi(d.wage6);
    $('r-cond').textContent = (all ? '例:\u00a0' : exs.length ? '一部は例:\u00a0' : '') + [r.mother ? '出産する本人' : '配偶者が出産', pay,
      (r.born ? '生まれた日' : '予定日') + jp(r.birth), d.leaveEnd && r.leave ? '育休' + jp(r.leave.end) + 'まで' : ''].filter(Boolean).join('・') +
      V3.others(d, I.normalizeInput({}), [d.salary ? ['hyojun', 'wage6', 'under12'] : d.hyojun ? ['wage6', 'under12'] : ['under12']].concat(MORE, r.leave ? [] : [['leaveEnd']]), function (x) { var y = I.calc(x, { extend: true }); return y.ok ? y.totalWithIchiji : null; }) + 'なら、';
    $('r-lead').textContent = '休んでいる間に受け取る合計';
    V3.num('r-big', Math.round(r.totalWithIchiji).toLocaleString('ja-JP'), '円');
    // 内訳: 出産する本人は出産手当金、配偶者が出産する人は産後パパ育休の給付が 1 行目
    var own = r.teate ? ['出産手当金', r.teate.total] : r.papa ? ['出生時育児休業給付金', r.papa.amount] : null;
    [['own', own], ['ichiji', ['出産育児一時金', r.ichiji.total]], ['leave', r.leave ? ['育児休業給付金', r.leave.total] : null],
      ['shien', r.shien.ok ? ['出生後休業支援給付金', r.shien.amount] : null]].forEach(function (x) {
      $('dt-' + x[0]).hidden = $('s-' + x[0]).hidden = !x[1];
      if (x[1]) { $('dt-' + x[0]).textContent = x[1][0]; $('s-' + x[0]).textContent = yen(x[1][1]); }
    });

    // 給付ごと
    if (r.teate) {
      var tp = r.teate.period;
      benefit(list, '出産手当金（健康保険）', yen(r.teate.total), [
        '1日あたり: ' + r.teate.daily.rule,
        '期間: ' + jp(tp.start) + '〜' + jp(tp.end) + '（' + tp.days + '日。出産日は産前に入り、予定日より遅れた日数' + (tp.late ? '（' + tp.late + '日）' : '') + 'も支給）。' + yen(r.teate.daily.daily) + ' × ' + tp.days + '日',
        r.born ? '' : '予定日に生まれたとして計算しています。予定日より早く生まれると産前の日数が減り、遅れると増えます。',
      ].filter(Boolean), '健康保険法102条・99条2項、協会けんぽ「出産手当金」');
    }
    benefit(list, r.mother ? '出産育児一時金（健康保険）' : '出産育児一時金（配偶者の健康保険、または家族出産育児一時金）', yen(r.ichiji.total), [
      '1児につき ' + yen(r.ichiji.per) + (r.ichiji.babies > 1 ? ' × ' + r.ichiji.babies + '人' : '') + '（' + (d.sanka ? '産科医療補償制度の加入機関で在胎週数22週以降の出産' : '産科医療補償制度に入っていない機関、または22週未満の出産') + '）',
      '直接支払制度を使うと、健康保険から病院へ直接支払われます。出産費用が一時金より少なければ、差額を申請して受け取れます。',
    ], '健康保険法101条・同施行令36条、協会けんぽ「出産育児一時金」');
    if (r.papa) {
      benefit(list, '出生時育児休業給付金（産後パパ育休）', yen(r.papa.amount), [
        jp(r.papa.start) + '〜' + jp(r.papa.end) + '（' + r.papa.days + '日。給付は28日まで）',
        '休業開始時賃金日額 ' + yen(r.wage.daily) + ' × ' + r.papa.paidDays + '日 × 67%',
      ], '雇用保険法61条の8、厚生労働省リーフレット（2026年8月1日改訂版）');
    }
    if (r.leave) {
      var pd = r.leave.periods;
      benefit(list, '育児休業給付金（雇用保険）', yen(r.leave.total), [
        jp(r.leave.start) + '〜' + jp(r.leave.payEnd) + '、支給単位期間 ' + pd.length + '回分（1回はほぼ1か月）',
        '1か月（30日）あたり: ' + yen(r.wage.daily) + ' × 30日 × 67% ＝ ' + yen(r.leave.monthlyHigh) + '（180日目まで）、× 50% ＝ ' + yen(r.leave.monthlyLow) + '（181日目から）',
        '休業開始時賃金日額 ＝ 休業前6か月の給与 ' + yen(r.wage6) + ' ÷ 180。上限 ' + yen(IV.koyo.dailyMax) + '・下限 ' + yen(IV.koyo.dailyMin) + '（' + jp(I.parseDate(IV.koyo.validTo)) + 'までの額）',
      ].filter(Boolean), '雇用保険法61条の7・17条、厚生労働省リーフレット・支給限度額の案内（令和8年8月1日から）');
    }
    benefit(list, '出生後休業支援給付金（13%の上乗せ）', r.shien.ok ? yen(r.shien.amount) : '対象外', r.shien.ok ? [
      '休業開始時賃金日額 ' + yen(r.wage.daily) + ' × ' + r.shien.days + '日（28日まで） × 13%',
      '67%と合わせて80%。給付は非課税で社会保険料も免除されるため、その期間は手取りでほぼ10割に相当します（賃金日額の上限を超える人は10割に届きません）。',
    ] : [r.shien.daysOk ? r.shien.whySpouse : r.shien.whyDays], '雇用保険法61条の10、厚生労働省リーフレット 13〜16ページ');

    // 出生後休業支援給付金の要件
    judge('j-days', r.shien.daysOk, r.shien.whyDays, true);
    judge('j-spouse', r.shien.spouseOk, r.shien.whySpouse, true);

    // 手取り
    var nt = clearTable('net');
    if (r.leave) {
      if (r.tedori.before) row(nt, ['休業前の手取り（入力）', yen(r.tedori.before)]);
      row(nt, ['育児休業給付金（67%の期間・30日分）', yen(r.leave.monthlyHigh)]);
      if (r.shien.ok) row(nt, ['＋ 出生後休業支援給付金（13%。28日分まで）', '+' + yen(r.shien.amount)]);
      row(nt, ['社会保険料（免除）・所得税（非課税）', '0円']);
      row(nt, ['住民税（' + (d.juminzei ? '入力' : '年 約' + yen(jm.yearly) + ' ÷ 12') + '）', '−' + yen(perMonth)]);
      var tr = row(nt, ['休業中の手取りの目安（67%の期間）', yen(r.leave.monthlyHigh - perMonth)], 'total');
      tr.querySelectorAll('td, th').forEach(function (c) { c.style.fontWeight = '700'; });
      row(nt, ['休業中の手取りの目安（50%の期間）', yen(r.leave.monthlyLow - perMonth)]);
      $('net-note').textContent = (r.tedori.before ? '67%の期間の手取りは、休業前の手取りの約' + Math.round((r.leave.monthlyHigh - perMonth) / r.tedori.before * 1000) / 10 + '%です。' : '休業前の手取りを入れると、割合を出します。') +
        '休業中は給与が出ないので雇用保険料もかかりません。';
    }

    // 社会保険料の免除
    if (r.exempt.length) {
      var p0 = r.exempt[0].premium;
      $('exempt').textContent = r.exempt[0].label + '〜' + r.exempt[r.exempt.length - 1].label + ' の ' + r.exempt.length + 'か月、健康保険・厚生年金の保険料（本人分）が免除される見込みです。合計 約' + yen(r.exemptTotal) +
        '（1か月 約' + yen(p0.total) + '：健康保険 ' + yen(p0.kenpo) + (p0.shien ? '・子ども・子育て支援金 ' + yen(p0.shien) : '') + '・厚生年金 ' + yen(p0.kounen) + '。標準報酬月額 ' + yen(r.hyojun) + '・健康保険料率 ' + p0.rate + '%' + (p0.kaigo ? '＋介護 ' + p0.kaigo + '%' : '') + '）。' +
        '免除になるのは、休業を始めた月から、休業が終わる日の翌日がある月の前の月まで（月末に休んでいる月）と、同じ月の中で14日以上育休を取った月です。免除の間も、年金の記録は保険料を納めたものとして扱われます。賞与の保険料は、1か月を超える育休のときだけ免除されます。';
    } else {
      $('exempt').textContent = '入力した期間では、保険料が免除になる月はありません（月末に休んでいないか、同じ月の中の育休が14日未満です）。';
    }

    // 月ごとの表
    var sb = clearTable('sched');
    r.months.forEach(function (m) {
      var rc = m.receipts.map(function (p) { return p.name + ' ' + yen(p.amount); }).join('、');
      var jt = jm.pays.filter(function (p) { return p.mi === m.mi; }).map(function (p) { return HOW[p.how] + ' ' + yen(p.amount); }).join('、');
      var tr = row(sb, [m.label, m.state, m.exempt ? '免除' : '約' + yen(m.premium), jt || '—', rc || '—'], m.receipts.length ? 'has-pay' : '');
      ['社会保険料', '住民税', '受け取り'].forEach(function (l, i) {
        var c = tr.cells[i + 2];
        c.dataset.l = l;
        if (c.textContent === '—') c.className = 'is-none';
      });
    });
    drawBars(r);
    if (ex.dueDate) $('izu-mark').hidden = true;   // 予定日が例の間は育休の終わりの印を引かせない（引くと入力の欄に入るため）

    // 支給単位期間
    var pb = clearTable('periods');
    if (r.leave) r.leave.periods.forEach(function (p) {
      var rate = p.d50 === 0 ? '67%' : p.d67 === 0 ? '50%' : '67%（' + p.d67 + '日）・50%（' + p.d50 + '日）';
      row(pb, [String(p.no), md(p.start) + '〜' + md(p.end), p.days + '日', rate, yen(p.amount)]);
    });

    // 時短
    if (r.jitan) {
      $('jitan-result').hidden = false;
      var jt = r.jitan;
      $('jitan-text').textContent = (jt.amount
        ? '時短勤務の給与 ' + yen(jt.salary) + ' に対して、育児時短就業給付金は 毎月 約' + yen(jt.amount) + '（' + jt.rule + '）。給与と合わせて ' + yen(jt.salary + jt.amount) + '（給与は額面、給付は非課税）。'
        : jt.reason) +
        ' 時短前の賃金月額は ' + yen(jt.base) + '（休業開始時賃金日額 × 30）。子が2歳になる前の月まで、月ごとに支給されます。' +
        (r.leave ? ' 比べると、育休を続けた場合の給付（50%の期間）は 毎月 ' + yen(r.leave.monthlyLow) + ' です（1歳以降の育休の延長は、保育所に入れないときなどに限られます）。' : '');
    }

    // 途中の計算
    var st = clearTable('steps');
    r.steps.forEach(function (s) {
      var th = document.createElement('span'); th.textContent = s.label;
      var rule = document.createElement('span'); rule.className = 'rule'; rule.textContent = s.rule;
      var frag = document.createDocumentFragment(); frag.appendChild(th); frag.appendChild(rule);
      row(st, [frag, s.amount === null ? s.days + '日' : yen(s.amount)]);
    });
    if (!all) window.yzUsed?.();
  }

  // --- 「くわしく入れる」の summary（入力の状態） ---
  var setText = window.ScreenParts.setText, optText = window.ScreenParts.optText;
  function updateSummaries(d) {
    var mother = d.role === 'mother';
    setText('sum-kyuyo', d.hyojun || d.wage6 || (mother && d.under12) ? '入力あり' : '入力なし');
    var birth = [optText($('babies'))];
    if (d.birthDate) birth.push('生まれた日 ' + jp(I.parseDate(d.birthDate)));
    if (!d.sanka) birth.push('産科医療補償制度に入っていない');
    setText('sum-birth', birth.join('・'));
    setText('sum-leave', d.leaveEnd || (!mother && (d.leaveStart || d.papa.use)) ? '入力あり' : '入力なし');
    setText('sum-spouse', { leave14: '14日以上の育休', noLeave: '育休なし・14日未満', notEmployee: '会社員ではない', none: 'いない' }[d.spouse]);
    var net = [d.pref === 'custom' ? '健康保険組合など（' + d.customRate + '%）' : optText($('pref'))];
    if (d.over40) net.push('40歳以上');
    if (d.juminzei || d.nenshu || d.tedori) net.push('住民税・手取りの入力あり');
    setText('sum-net', net.join('・'));
    setText('sum-jitan', d.jitan.use ? (d.jitan.salary ? yen(d.jitan.salary) : 'あり') : 'なし');
  }

  // --- 月ごとの受け取りの棒（Q-481）: 棒は calc の months の receiptTotal、免除の月は棒の下に印。育休の終わりの月の印を左右に引く・← → で、#leaveEnd を 1 か月ずつ変える ---
  // 範囲は欄の min・max（属性から取る）と、calc が通る日（育休の始まりより後・2歳まで）。欄が空なら計算が使っている日の所に印を出し、動かした時にはじめて欄に入れる
  var IC = window.IkukyuChart;
  var SVG = 'http://www.w3.org/2000/svg';
  var W = 400, H = 220, PL = 44, PR = 8, PT = 12, PB = 48;
  var zu = null;        // 直近の { r, n, first }（引くときに使う）
  var slow = false;     // 1 回の計算と描き直しが 50 ms を超えたら、引いている間は計算せず、指を離した時だけ計算する
  var drag = null;
  function el(name, attrs, text) {
    var e = document.createElementNS(SVG, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function niceStep(max) {
    var raw = max / 4, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
  }
  function man(v) { return v ? (v / 10000).toLocaleString('ja-JP') + '万' : '0'; }
  function drawBars(r) {
    var box = $('izu-box'), btn = $('izu-mark'), old = $('izu').querySelector('svg');
    var show = IC.shows(r);
    box.hidden = !show;
    if (!show) { if (old) old.remove(); zu = null; return; }
    var bs = IC.bars(r), n = bs.length;
    var top = Math.max.apply(null, bs.map(function (b) { return b.total; }).concat([1]));
    var step = niceStep(top), ymax = Math.ceil(top / step) * step;
    var cw = (W - PL - PR) / n, yb = H - PB;
    var cx = function (i) { return PL + cw * (i + 0.5); };
    var y = function (v) { return PT + (yb - PT) * (1 - v / ymax); };
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', class: 'izu-svg', 'aria-label': '月ごとの受け取りの目安' });
    for (var v = 0; v <= ymax + 0.5; v += step) {
      svg.appendChild(el('line', { x1: PL, x2: W - PR, y1: y(v), y2: y(v), class: 'izu-grid' }));
      svg.appendChild(el('text', { x: PL - 4, y: y(v) + 4, class: 'izu-tick izu-tick-y' }, man(v)));
    }
    var every = Math.ceil(n / 12), anyEx = false;
    var jan = bs.findIndex(function (b) { return b.mi % 12 === 0; });   // 年の字は 1 月の所に。初めの月にも置くが、すぐ後に 1 月が来るときは重なるので置かない
    bs.forEach(function (b, i) {
      if (b.total > 0) svg.appendChild(el('rect', { x: cx(i) - cw * 0.35, y: y(b.total), width: cw * 0.7, height: yb - y(b.total), class: 'izu-bar' }));
      if (b.exempt) { anyEx = true; svg.appendChild(el('path', { d: 'M' + cx(i) + ' ' + (yb + 4) + 'l5 8h-10z', class: 'izu-ex' })); }
      var m = b.mi % 12 + 1;
      if (i % every === 0) svg.appendChild(el('text', { x: cx(i), y: yb + 28, class: 'izu-tick' }, m + '月'));
      if (m === 1 || (i === 0 && (jan < 0 || jan >= 3))) svg.appendChild(el('text', { x: cx(i) - cw / 2, y: yb + 42, class: 'izu-tick izu-year' }, Math.floor(b.mi / 12) + '年'));
    });
    if (anyEx) svg.appendChild(el('text', { x: PL - 4, y: yb + 13, class: 'izu-tick izu-tick-y' }, '免除'));
    // 育休の終わりの月の印
    var end = IC.endDay(r), at = end === null ? -1 : IC.miOf(I, end) - bs[0].mi;
    var on = at >= 0 && at < n;
    if (on) svg.appendChild(el('line', { x1: cx(at), x2: cx(at), y1: PT, y2: yb, class: 'izu-pick' }));
    if (old) $('izu').replaceChild(svg, old); else $('izu').insertBefore(svg, btn);
    zu = { r: r, n: n, first: bs[0].mi };
    btn.hidden = !on;
    if (!on) return;
    btn.style.left = (cx(at) / W * 100) + '%';
    btn.style.top = (yb / H * 100) + '%';
    btn.dataset.side = cx(at) > W * 0.75 ? 'r' : cx(at) < W * 0.25 ? 'l' : 'c';
    $('izu-mark-day').textContent = md(end);
    btn.setAttribute('aria-label', '育休の終了日 ' + jp(end));
  }
  function setEnd(day, compute) {
    var le = $('leaveEnd');
    le.value = I.fmt(day);
    readField(le); updateUi();
    if (compute) runNow();
  }
  function runNow() {
    var t0 = performance.now();
    update();
    slow = performance.now() - t0 > 50;
  }
  var markBtn = $('izu-mark');
  markBtn.addEventListener('keydown', function (e) {
    var k = IC.keyStep(e.key);
    if (!k || !zu) return;
    e.preventDefault();
    var le = $('leaveEnd'), cur = IC.endDay(zu.r);
    var next = IC.stepTo(I, state, cur, k, zu.r, le.min, le.max);
    if (next !== cur) setEnd(next, true);   // 通らない月の手前では動かない（欄にも入れない）
  });
  markBtn.addEventListener('pointerdown', function (e) {
    if (e.button !== 0 || !zu) return;
    e.preventDefault();
    this.focus();
    this.setPointerCapture(e.pointerId);
    var rect = $('izu').querySelector('svg').getBoundingClientRect();
    drag = { id: e.pointerId, r: zu.r, n: zu.n, first: zu.first, from: IC.endDay(zu.r), left: rect.left + rect.width * PL / W, width: rect.width * (W - PL - PR) / W, day: IC.endDay(zu.r), moved: false };
  });
  markBtn.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var i = Math.max(0, Math.min(drag.n - 1, Math.floor((e.clientX - drag.left) / drag.width * drag.n)));
    var k = drag.first + i - IC.miOf(I, drag.from);
    var le = $('leaveEnd');
    var day = k ? IC.stepTo(I, state, drag.from, k, drag.r, le.min, le.max) : drag.from;
    if (day === drag.day) return;
    drag.day = day; drag.moved = true;
    setEnd(day, !slow);
  });
  function markUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var moved = drag.moved;
    drag = null;
    if (slow && moved) runNow();
  }
  markBtn.addEventListener('pointerup', markUp);
  markBtn.addEventListener('pointercancel', markUp);

  // 中身が同じなら描き直さない
  var saveTimer = null, lastSig = '';
  function update() {
    var sig = JSON.stringify([I.normalizeInput(state), ex]);
    if (sig === lastSig) return;
    lastSig = sig;
    render();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { store.set(DRAFT, draftOf(state)); }, 300);
  }
  function renderNow() { lastSig = JSON.stringify([I.normalizeInput(state), ex]); render(); }

  form.addEventListener('input', function (e) {
    if (!e.target.dataset.k) return;
    readField(e.target); updateYomi(); updateUi(); update();
  });
  form.addEventListener('change', function (e) {
    if (!e.target.dataset.k) return;
    readField(e.target); updateUi(); update();
  });

  // --- ファイルへの書き出し・読み込み（D31） ---
  function hasInput() { return !blank(draftOf(state)); }
  function fileMsg(t) { $('file-msg').textContent = t; }

  $('export').addEventListener('click', function () {
    var data = I.toExportFile(state);
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    var dt = new Date();
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    a.download = I.TOOL_ID + '-backup-' + dt.getFullYear() + pad(dt.getMonth() + 1) + pad(dt.getDate()) + '.json';
    a.href = URL.createObjectURL(blob);
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    fileMsg('書き出しました（' + a.download + '）。給与や出産予定日が入っているので、取り扱いにご注意ください。');
  });
  $('import').addEventListener('click', function () { $('import-file').click(); });
  $('import-file').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > 1024 * 1024) { fileMsg('ファイルが大きすぎます（このツールで書き出したファイルを選んでください）。'); return; }
    var reader = new FileReader();
    reader.onload = function () {
      var obj;
      try { obj = JSON.parse(String(reader.result)); } catch (err) { fileMsg('ファイルを読み込めませんでした（JSON の形式ではありません）。'); return; }
      var res = I.fromExportFile(obj);
      if (!res.ok) { fileMsg(res.message); return; }
      if (hasInput() && !window.confirm('今の入力内容を、ファイルの内容で置き換えます。よろしいですか？')) { fileMsg('読み込みをやめました。'); return; }
      state = res.data;
      ex = {};
      fillForm();
      update();
      fileMsg('読み込みました（' + f.name + '）。');
    };
    reader.onerror = function () { fileMsg('ファイルを読み込めませんでした。'); };
    reader.readAsText(f);
  });
  // 保存を消すのは全ツール共通の「保存したデータをすべて削除」ボタン（../reset-storage.js）

  // --- 制度の確認日（一定期間たったら・上限額の改定日を過ぎたら注意） ---
  (function () {
    var c = IV.CHECKED.split('-');
    $('asof-date').textContent = checkedJp;
    if ($('about-checked')) $('about-checked').textContent = checkedJp;   // 「この道具について」の確認日も同じ値（HTML の値は控え）
    var now = new Date();
    var months = (now.getFullYear() - c[0]) * 12 + (now.getMonth() + 1 - c[1]);
    var today = now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2);
    if (months >= IV.STALE_MONTHS || today > IV.koyo.validTo) {
      $('asof').classList.add('is-stale');
      $('asof').appendChild(document.createTextNode('。確認日から時間がたっています（育児休業給付の上限額は毎年8月1日に改定されます）。最新の額は厚生労働省・ハローワークの案内をご確認ください'));
    }
  })();

  fillForm();
  renderNow();
  document.documentElement.classList.remove('js-loading');
})();
