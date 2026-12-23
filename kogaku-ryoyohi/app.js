// ===========================
// 高額療養費 — 画面の制御
// 計算は ../lib/kogaku.js（純粋関数）、制度の値は ../lib/kogaku-values.js にだけ置く
// 入力の 1 行目（本人・1か所目）は上の必須の欄、2 行目からは「世帯合算」の一覧
// ===========================
(function () {
  'use strict';

  var C = window.Kogaku;
  var V = window.KogakuValues;
  var S = window.ScreenParts;

  // --- ブラウザへの保存（README「ツールを追加するとき」12）。キーは必ず "seido-keisan_" で始める ---
  var KEY_PREFIX = 'seido-keisan_';
  var DRAFT = 'kogaku_draft';
  var store = {
    get: function (name, fallback) {
      try { var v = localStorage.getItem(KEY_PREFIX + name); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
    },
    set: function (name, value) { try { localStorage.setItem(KEY_PREFIX + name, JSON.stringify(value)); } catch (e) { /* 続ける */ } },
    remove: function (name) { try { localStorage.removeItem(KEY_PREFIX + name); } catch (e) { /* 続ける */ } },
  };

  var $ = function (id) { return document.getElementById(id); };
  var page = document.querySelector('main');
  var now = new Date();
  var todayYm = now.getFullYear() + '-' + (now.getMonth() < 9 ? '0' : '') + (now.getMonth() + 1);
  var saved = store.get(DRAFT, null) || {};
  if (blank(saved)) saved = {};
  var state = C.normalizeInput(saved);
  var V3 = window.ScreenV3;
  var setBar = S.fixbar({ waitForUser: true });

  // --- 開いた時の例（SCREEN 1.1「v3 の頁」、D2024・D2036）: 保存に無い必須の欄は例の値を入れて開く。保存に在る欄は人が触った値 ---
  // ex は人が触っていない例の欄（ageplan: 年齢と保険、cat: 所得区分、paid0: 窓口で払った額と 10 割の医療費）。画面に印を出し、端末には保存しない
  // 70 歳未満・年収約 370 万〜約 770 万円の区分（2027 年 8 月診療分からは、その中ほどの区分）・窓口で 30 万円（3 割・入院）
  var EXAMPLE = { paid0: 300000 };
  function exampleCat() { return C.catById(period(), 'u') ? 'u' : 'u2'; }
  var ex = {}, row0 = (saved.rows || [])[0] || {};
  if (saved.plan === undefined && row0.age === undefined) ex.ageplan = true;
  if (saved.cat === undefined) { ex.cat = true; state.cat = exampleCat(); }
  if (row0.cost === undefined && row0.paid === undefined) { ex.paid0 = true; state.rows[0].paid = EXAMPLE.paid0; }
  function draftOf(s) {
    var d = C.normalizeInput(s);
    if (ex.ageplan) { delete d.plan; delete d.rows[0].age; }
    if (ex.cat) delete d.cat;
    if (ex.paid0) { delete d.rows[0].paid; delete d.rows[0].cost; }
    return d;
  }
  function blank(d) { return JSON.stringify(C.normalizeInput(d)) === JSON.stringify(C.normalizeInput({})); }
  var WHO_LABEL = { self: '本人', f1: '家族1', f2: '家族2', f3: '家族3', f4: '家族4' };

  function yen(n) { return Math.round(n).toLocaleString('ja-JP') + '円'; }
  function yomi(n) {
    n = Number(n) || 0;
    if (n < 10000) return n ? n.toLocaleString('ja-JP') + '円' : '';
    var m = Math.floor(n / 10000), r = n % 10000;
    return m.toLocaleString('ja-JP') + '万' + (r ? r.toLocaleString('ja-JP') : '') + '円';
  }
  function period() { return state.period ? C.periodById(state.period) : C.periodFor(todayYm); }
  function ageplan() { return state.plan === 'kouki' ? 'kouki' : state.rows[0].age; }
  function cat() { return C.catById(period(), state.cat); }
  // 窓口の割合の既定: 70歳未満 3割、70〜74歳 2割、75歳以上 1割。70歳以上でも現役並み（外来の上限なし）は3割
  function defRate(age) {
    var c = cat();
    if (age === 'o70' && c && (c.gairai === null || c.gairai === undefined)) return 0.3;
    return C.defaultRate(age, state.plan);
  }
  function formula(l, many) {
    if (many && l.many !== null) return yen(l.many) + '（多数回該当）';
    return l.thr ? yen(l.base) + '＋（医療費−' + yen(l.thr) + '）×1%' : yen(l.base);
  }

  // --- 選択肢 ---
  V.PERIODS.forEach(function (p) {
    var o = document.createElement('option'); o.value = p.id; o.textContent = p.label.replace('診療分', '') + (p.id === C.periodFor(todayYm).id ? ' 今月' : ''); $('period').appendChild(o);
  });
  // 「約370万〜約770万円」の 2 つ目の「約」と、区分の名と重なる語を落とす
  function shortName(t) { return t.replace(/(約[^〜]+〜)約/, '$1').replace('・70歳以上）', '）'); }
  // 選択肢: 幅 320 の箱に収まる形。「ウ 年収約370万〜770万円」「現役Ⅱ 約770万〜1,160万円」（70歳以上の年収の字は、面の条件の行に出る）
  function optName(c, o70) {
    var m = /（(.*)）/.exec(shortName(c.name)), range = m ? m[1] : shortName(c.name);
    if (!o70) return m ? c.name.split('（')[0] + ' ' + range : range;
    return c.o70name.indexOf('現役並み') === 0 ? c.o70name.replace('並み', '') + ' ' + range.replace('年収', '') : c.o70name + ' ' + range;
  }
  function fillCats() {
    var sel = $('cat'), p = period(), ap = ageplan();
    sel.textContent = '';
    var o0 = document.createElement('option'); o0.value = ''; o0.textContent = '選んでください'; sel.appendChild(o0);
    p.cats.forEach(function (c) {
      if (ap === 'u70' && c.o70only) return;
      var o = document.createElement('option'); o.value = c.id;
      o.textContent = optName(c, ap !== 'u70');   // 標準報酬月額などの範囲は、選んだ後に欄の下と「区分の表」に出る
      sel.appendChild(o);
    });
    if (!C.catById(p, state.cat) || (ap === 'u70' && C.catById(p, state.cat).o70only)) state.cat = '';
    sel.value = state.cat;
  }

  // --- 世帯合算の行 ---
  function rowHtml(i) {
    var li = document.createElement('li');
    li.className = 'row';
    li.dataset.i = String(i);
    var kouki = state.plan === 'kouki';
    li.innerHTML =
      '<div class="row-grid">' +
      '<label>だれ<select data-r="who">' + ['self', 'f1', 'f2', 'f3', 'f4'].map(function (w) { return '<option value="' + w + '">' + WHO_LABEL[w] + '</option>'; }).join('') + '</select></label>' +
      (kouki ? '' : '<label>年齢<select data-r="age"><option value="u70">70歳未満</option><option value="o70">70〜74歳</option></select></label>') +
      '<label>入院・外来<select data-r="place"><option value="in">入院</option><option value="out">外来・薬局</option></select></label>' +
      '<label>割合<select data-r="rate"><option value="0.3">3割</option><option value="0.2">2割</option><option value="0.1">1割</option></select></label>' +
      '<label class="wide">医療費（10割）<span class="money"><input type="number" data-r="cost" inputmode="numeric" min="0" step="1" placeholder="例：100000"><span class="unit">円</span></span></label>' +
      '</div>' +
      '<button type="button" class="btn del" aria-label="この行を削除">削除</button>';
    var r = state.rows[i];
    li.querySelectorAll('[data-r]').forEach(function (el) { var v = r[el.dataset.r]; el.value = el.dataset.r === 'cost' ? (v ? String(v) : '') : String(v); });
    return li;
  }
  function renderRows() {
    var ol = $('rows');
    ol.textContent = '';
    for (var i = 1; i < state.rows.length; i++) ol.appendChild(rowHtml(i));
    $('add-row').disabled = state.rows.length >= C.MAX_ROWS;
  }
  $('add-row').addEventListener('click', function () {
    var age = ageplan() === 'u70' ? 'u70' : 'o70';
    state.rows.push(C.normalizeRow({ who: 'f1', age: age, place: 'out', rate: defRate(age) }, state.plan, state.rows.length));
    renderRows();
    var inputs = $('rows').querySelectorAll('input[data-r=cost]');
    if (inputs.length) inputs[inputs.length - 1].focus();
    update(true);
  });
  $('rows').addEventListener('click', function (e) {
    if (!e.target.classList.contains('del')) return;
    var i = +e.target.closest('li').dataset.i;
    state.rows.splice(i, 1);
    renderRows();
    update(true);
  });
  function onRowInput(e) {
    var el = e.target, li = el.closest('li.row');
    if (!li || !el.dataset.r) return;
    var r = state.rows[+li.dataset.i];
    var k = el.dataset.r;
    r[k] = k === 'rate' ? Number(el.value) : k === 'cost' ? Number(el.value) || 0 : el.value;
    if (k === 'age') { r.rate = defRate(r.age); li.querySelector('[data-r=rate]').value = String(r.rate); }
    update();
  }
  $('rows').addEventListener('input', onRowInput);
  $('rows').addEventListener('change', onRowInput);

  // --- 上の欄 ---
  function fillForm() {
    $('ageplan').value = ageplan();
    $('period').value = period().id;
    fillCats();
    var r0 = state.rows[0];
    $('cost0').value = r0.cost ? String(r0.cost) : '';
    $('paid0').value = r0.paid ? String(r0.paid) : '';
    page.querySelectorAll('input[name=place0]').forEach(function (el) { el.checked = el.value === r0.place; });
    $('rate0').value = String(r0.rate);
    $('many').checked = state.many;
    $('yearPaid').value = state.yearPaid ? String(state.yearPaid) : '';
    renderRows();
    money();
  }
  // 窓口で払った額と 10 割の医療費（Q-2197）: 入れた方（paid が在れば窓口の額）から決め、もう片方の欄に割合で換えた額を入れる
  function money() {
    var r0 = state.rows[0];
    if (r0.paid) {
      r0.cost = C.costFromPaid(r0.paid, r0.rate);
      $('cost0').value = String(r0.cost);
    } else {
      $('paid0').value = r0.cost ? String(C.selfPay(r0)) : '';
    }
    updateYomi();
  }
  function updateYomi() {
    page.querySelectorAll('output.yomi').forEach(function (o) {
      var input = $(o.getAttribute('for'));
      o.textContent = input && input.value ? '（' + yomi(Number(input.value)) + '）' : '';
    });
  }
  $('ageplan').addEventListener('change', function () {
    var v = this.value;
    delete ex.ageplan;
    state.plan = v === 'kouki' ? 'kouki' : 'kenpo';
    state.rows[0].age = v === 'u70' ? 'u70' : 'o70';
    if (state.plan === 'kouki') state.rows.forEach(function (r) { r.age = 'o70'; });
    fillCats();
    state.rows.forEach(function (r) { r.rate = defRate(r.age); });
    $('rate0').value = String(state.rows[0].rate);
    renderRows();
    money();
    update();
  });
  $('period').addEventListener('change', function () { state.period = this.value; if (ex.cat) state.cat = exampleCat(); fillCats(); update(); });
  $('cat').addEventListener('change', function () {
    state.cat = this.value;
    delete ex.cat;
    state.rows.forEach(function (r) { r.rate = defRate(r.age); });
    $('rate0').value = String(state.rows[0].rate);
    renderRows();
    money();
    update();
  });
  $('cost0').addEventListener('input', function () { delete ex.paid0; delete state.rows[0].paid; state.rows[0].cost = Number($('cost0').value) || 0; money(); update(); });
  $('paid0').addEventListener('input', function () {
    var v = Number($('paid0').value) || 0;
    delete ex.paid0;
    if (v > 0) state.rows[0].paid = Math.floor(v); else { delete state.rows[0].paid; state.rows[0].cost = 0; $('cost0').value = ''; }
    money();
    update();
  });
  page.querySelectorAll('input[name=place0]').forEach(function (el) { el.addEventListener('change', function () { state.rows[0].place = this.value; update(); }); });
  $('rate0').addEventListener('change', function () { state.rows[0].rate = Number($('rate0').value); money(); update(); });
  $('many').addEventListener('change', function () { state.many = this.checked; update(); });
  $('yearPaid').addEventListener('input', function () { state.yearPaid = Number(this.value) || 0; updateYomi(); update(); });

  function tr(tb, cells) {
    var row = document.createElement('tr');
    cells.forEach(function (c, i) { var e = document.createElement(i === 0 ? 'th' : 'td'); if (i === 0) e.scope = 'row'; e.textContent = c; row.appendChild(e); });
    tb.appendChild(row);
  }

  // 表の升: 語と数の途中で折らない。行（lines）の中は、式の記号と「〜」の後などの語の切れ目でだけ折る
  function cell(e, lines) {
    lines.forEach(function (t) {
      var p = document.createElement('div');
      t.replace(/[〜＋−で ](?=.)/g, '$&\n').replace(/（|×1%|以上$|以下$|非課税|上限なし|約(?=\d)/g, '\n$&').split('\n').forEach(function (w) {
        if (!w) return;
        var s = document.createElement('span'); s.textContent = w; p.appendChild(s);
        if (/ $/.test(w)) p.appendChild(document.createTextNode(' '));
      });
      e.appendChild(p);
    });
  }
  function catRow(tb, cells) {
    var row = document.createElement('tr');
    cells.forEach(function (c, i) { var e = document.createElement(i === 0 ? 'th' : 'td'); if (i === 0) e.scope = 'row'; cell(e, c); row.appendChild(e); });
    tb.appendChild(row);
  }
  // 区分の表（選んでいる診療月の表）: 区分の目安と、上限額
  function renderTable() {
    var p = period(), tb = $('cat-table').tBodies[0], cap = $('cap-table').tBodies[0];
    tb.textContent = cap.textContent = '';
    p.cats.forEach(function (c) {
      var m = /^(.*?)（(.*)）$/.exec(shortName(c.name)), name = m ? [m[1], m[2]] : [c.name];
      catRow(tb, [name, [c.kenpo], [c.kokuho], [c.kouki]]);
      catRow(cap, [name, c.o70only ? ['—'] : [formula(c.u70)].concat(c.u70.many ? '多数回 ' + yen(c.u70.many) : []),
        [c.o70name, formula(c.o70), c.gairai ? '外来 ' + yen(c.gairai) : '外来の上限なし']]);
    });
    $('table-note').textContent = p.label + 'の表。年収は目安で、区分は加入先の保険者が決めます。';
  }

  // 区分の名: 「ウ（年収約370万〜約770万円）」は年収の範囲だけ。年収の無い区分（住民税非課税）はその語
  function catText(c) { var m = /（(年収[^）]*)）/.exec(c.name); return m ? m[1] : c.name.replace(/^オ（(.*)）$/, '$1').split('（')[0]; }
  var AGE_LABEL = { u70: '70歳未満', o70: '70〜74歳', kouki: '75歳以上' };
  // 条件の 1 行に名前の出ない欄のまとまり（ScreenV3.others）: 診療月、窓口の割合、入院か外来か
  var MORE = [['period'], ['rows.0.rate'], ['rows.0.place']];
  function untouched(d) { return { period: null, rows: [{ rate: defRate(d.rows[0].age), place: 'in' }] }; }
  function render() {
    var r = C.calc(state, todayYm);
    var d = r.input, p = r.period, c = r.cat;
    var keys = ['ageplan', 'cat', 'paid0'], exs = keys.filter(function (k) { return ex[k]; }), all = exs.length === keys.length;
    keys.forEach(function (k) { V3.example(k, !!ex[k]); });
    V3.example('cost0', !!ex.paid0);
    var msgs = $('r-msgs');
    msgs.textContent = '';
    function msg(t) { var li = document.createElement('li'); li.textContent = t; msgs.appendChild(li); }
    document.querySelectorAll('[data-need=cat]').forEach(function (el) { el.classList.toggle('is-missing', !c); });
    document.querySelectorAll('[data-need=cost]').forEach(function (el) { el.classList.toggle('is-missing', !d.rows[0].cost); });
    var extra = d.rows.length - 1;
    $('s-rows').textContent = extra ? extra + '件' : 'なし';
    $('s-when').textContent = p.label.replace(/〜.*/, '〜') + (d.many ? '・多数回該当' : '');
    $('s-year').textContent = d.yearPaid ? yen(d.yearPaid) : '入力なし';
    $('cat-hint').textContent = !c ? '健保は標準報酬月額、国保は世帯の所得で決まる。' : c.kenpo.indexOf('住民税非課税') === 0 ? '世帯の全員が住民税非課税などの人。'
      : ageplan() === 'u70' ? '健保は標準報酬月額 ' + c.kenpo + '、国保は世帯の所得 ' + c.kokuho + '。' : '国保・後期は課税所得 ' + c.kouki + '、健保は標準報酬月額 ' + c.kenpo + '。';
    $('steps-box').hidden = !r.ready;
    $('face-rows').hidden = !r.ready;
    renderTable();
    drawZu(r, state);
    $('year-note').textContent = c && c.year ? p.label + 'の' + (c.o70name && ageplan() !== 'u70' ? c.o70name : c.name) + 'の年間上限は' + yen(c.year) + '。8月〜翌年7月の自己負担が超えた分は申請で戻ります（申請は2027年8月から）。' : '年間上限は2026年8月診療分からです。';

    // 窓口の額が上限の式で出うる額の時は、もう 1 つの読み方を出す（Q-2197・D1868 案 B）。
    // 上限まで払っていた時の 10 割が線（lib の TWO_MAX_COST）を超える額では、割合どおりの答えだけを出す（Q-2333）
    var alt = r.ready ? C.capReading(state, todayYm) : null;
    $('r-two').hidden = !alt;
    $('r-second').hidden = !alt;
    // 70歳以上の外来は個人ごとの上限が先に効く（Q-2333）。外来だけで、世帯の上限で戻る分が無い時は、世帯の式の行を出さない
    var gairai = r.ready && r.hasGairai;
    var onlyGairai = gairai && r.rows.every(function (x) { return x.age === 'o70' && x.place === 'out'; }) && r.steps[r.steps.length - 1].refund === 0;
    $('dt-gairai').hidden = $('t-gairai').hidden = !gairai;
    $('row-formula').hidden = onlyGairai;
    // 次の 1 文は、戻る額が在る時だけ
    var next = r.ready && r.refund > 0;
    $('next').hidden = $('mynahoken').hidden = !next;
    ['あとから\u00a0', next ? yen(r.refund) : '', '戻る。'].forEach(function (t, i) { $(['next-pre', 'next-yen', 'next-post'][i]).textContent = next ? t : ''; });
    $('r-detail').hidden = !r.ready || next;
    $('r-detail').textContent = r.ready && !next ? '上限に届かないので、戻る額はありません。' : '';
    if (!r.ready) {
      $('r-cond').textContent = '';
      $('r-lead').textContent = !c ? '所得区分を選ぶと計算します' : '窓口で払った額を入れると計算します';
      V3.num('r-big', '—', '円');
      $('year-result').textContent = '';
      $('steps').textContent = '';
      setBar('');
      return;
    }

    // 面: 使った条件と、数字が何の額か。例のままの欄が在れば頭に「例:」「一部は例:」（D2036）
    var r0 = d.rows[0];
    $('r-cond').textContent = (all ? '例:\u00a0' : exs.length ? '一部は例:\u00a0' : '') + [AGE_LABEL[ageplan()], catText(c),
      '窓口で' + yomi(r.paid) + (r.rows.length > 1 ? '（' + r.rows.length + 'か所の合計）' : ''), d.many ? '多数回該当' : ''].filter(Boolean).join('・') + V3.others(d, untouched(d), MORE, function (x) { return C.calc(x, todayYm).self; }) + 'なら、';
    $('r-lead').textContent = 'この月の自己負担';
    V3.num('r-big', Math.round(r.self).toLocaleString('ja-JP'), '円');
    if (alt) {
      $('r-second').textContent = '窓口で限度額まで支払っていた場合は\u00a0' + yen(alt.self) + '。';
      $('r-two-a').textContent = yen(r.refund);
      $('r-two-a-self').textContent = yen(r.self);
      $('r-two-a-cost').textContent = yen(r0.cost);
      $('r-two-b').textContent = yen(alt.refund);
      $('r-two-b-self').textContent = yen(alt.self);
      $('r-two-b-cost').textContent = yen(alt.cost);
    }
    $('t-paid').textContent = yen(r.paid);
    $('t-refund').textContent = yen(r.refund);
    var outer = d.plan === 'kouki' || !d.rows.some(function (x) { return x.age === 'u70' && x.cost; }) ? c.o70 : c.u70;
    $('t-formula').textContent = formula(outer, d.many) + (r.limit !== null ? ' ＝ ' + yen(r.limit) : '');
    if (gairai) $('t-gairai').textContent = yen(c.gairai) + '（' + c.o70name + '）';
    $('dt-year').hidden = $('t-year').hidden = !r.year;
    if (r.year) $('t-year').textContent = yen(r.year.cap);
    var yearGairai = r.year && ageplan() !== 'u70' ? r.year.gairaiYear : 0;
    $('t-year-gairai').hidden = !yearGairai;
    $('t-year-gairai').textContent = yearGairai ? '70歳以上の外来は' + yen(yearGairai) : '';
    $('year-result').textContent = r.year && d.yearPaid ? (r.year.over > 0 ? '年間上限を' + yen(r.year.over) + '超えています。超えた分は申請で戻ります。' : '年間上限まで あと' + yen(r.year.cap - d.yearPaid) + 'です。') : '';

    if (r.msgs.indexOf('o1u70') >= 0) msg('「所得が一定以下」は70歳以上の区分です。70歳未満の人は住民税非課税の額で計算しました。');
    if (r.smallU70) msg('70歳未満で1か所21,000円未満の分（' + r.smallU70 + '件）は合算していません（その分は窓口の負担のまま）。');
    if (d.many && ageplan() !== 'u70' && c.o70.many === null) msg('この区分には多数回該当の額がありません。');
    if (r.year && r.year.cap200) msg('年収約200万円以下（健保の標準報酬月額15万円以下）と確認できた人は、年間上限41万円を2027年8月以降に償還払い。');
    if (period().id !== C.periodFor(todayYm).id) msg('今月とは別の診療月の表（' + p.label + '）で計算しています。');
    if (d.plan === 'kouki' && d.rows.some(function (x) { return x.rate === 0.3; }) && c.gairai) msg('75歳以上で3割は現役並みの区分です。所得区分を確かめてください。');

    // 途中の計算
    var box = $('steps');
    box.textContent = '';
    var t = document.createElement('table'); t.className = 'steps tbl steps-wide-th';
    var tb = document.createElement('tbody');
    r.rows.forEach(function (x) { tr(tb, [WHO_LABEL[x.who] + '・' + (x.age === 'u70' ? '70歳未満' : '70歳以上') + '・' + (x.place === 'in' ? '入院' : '外来'), yen(x.cost) + ' × ' + Math.round(x.rate * 10) + '割 ＝ ' + yen(x.pay)]); });
    r.steps.forEach(function (s) {
      if (s.kind === 'gairai') tr(tb, ['① 70歳以上の外来（' + WHO_LABEL[s.who] + '）', yen(s.paid) + ' → 上限 ' + yen(s.limit) + '、戻る ' + yen(s.refund)]);
      if (s.kind === 'o70') tr(tb, ['② 70歳以上の世帯', yen(s.paid) + ' → 上限 ' + yen(s.limit) + '、戻る ' + yen(s.refund)]);
      if (s.kind === 'u70') tr(tb, ['③ 世帯全体（70歳未満は21,000円以上の分）', yen(s.paid) + ' → 上限 ' + yen(s.limit) + '、戻る ' + yen(s.refund)]);
    });
    tr(tb, ['高額療養費の合計', yen(r.refund)]);
    t.appendChild(tb); box.appendChild(t);

    setBar('自己負担 ' + yen(r.self));
    if (!all) window.yzUsed?.();
  }

  // --- 医療費と払う額の図（Q-480）: 窓口の負担（破線）と自己負担（実線）。印を左右に引く・← → で、1か月の医療費の欄を変える ---
  // 線の点は chart.js が calc を呼んだ値。範囲は欄の min・max（属性から取る）と、calc が結果を出せる額
  var KC = window.KogakuChart;
  var SVG = 'http://www.w3.org/2000/svg';
  var W = 400, H = 230, PL = 52, PR = 10, PT = 14, PB = 22;
  var zu = null;        // 直近の { f: 枠, x, y }（引くときに使う）
  var slow = false;     // 1 回の計算と描き直しが 50 ms を超えたら、引いている間は計算せず、指を離した時だけ計算する
  var drag = null;
  var held = 0;         // 引いている間と、印にフォーカスがある間は横の端を保つ（Q-489）。0 は保たない
  function el(name, attrs, text) {
    var e = document.createElementNS(SVG, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function man(v) { return v ? (v / 10000).toLocaleString('ja-JP') + '万' : '0'; }
  function drawZu(r, src) {
    var box = $('kzu-box'), btn = $('kzu-mark'), old = $('kzu').querySelector('svg');
    var show = KC.shows(r);
    box.hidden = $('d-zu').hidden = !show;
    if (!show) { if (old) old.remove(); zu = null; return; }
    var f = KC.frame(C, src, todayYm, r, held);
    var x = function (v) { return PL + (W - PL - PR) * v / f.xMax; };
    var y = function (v) { return PT + (H - PT - PB) * (1 - v / f.yMax); };
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', class: 'zu', 'aria-label': '1か月の医療費と、窓口の負担・自己負担' });
    for (var v = 0; v <= f.yMax + 0.5; v += f.yStep) {
      svg.appendChild(el('line', { x1: PL, x2: W - PR, y1: y(v), y2: y(v), class: 'zu-grid' }));
      svg.appendChild(el('text', { x: PL - 4, y: y(v) + 4, class: 'zu-tick zu-tick-y' }, man(v)));
    }
    for (var c = 0; c <= f.xMax + 0.5; c += f.xStep) {
      svg.appendChild(el('text', { x: x(c), y: H - 6, class: 'zu-tick' + (c + f.xStep > f.xMax + 0.5 ? ' zu-tick-end' : '') }, man(c)));
    }
    function path(k) { return f.line.map(function (p, i) { return (i ? 'L' : 'M') + x(p.cost).toFixed(1) + ' ' + y(p[k]).toFixed(1); }).join(''); }
    svg.appendChild(el('path', { d: path('paid'), class: 'zu-base' }));
    svg.appendChild(el('path', { d: path('self'), class: 'zu-opt' }));
    // 線の端の名前
    var end = f.line[f.line.length - 1], mid = f.line[Math.round((f.line.length - 1) * 0.75)];   // 破線は右上がりなので、名前は 3/4 の所の線の左上に
    svg.appendChild(el('text', { x: x(mid.cost) - 4, y: y(mid.paid) - 6, class: 'zu-name' }, '窓口の負担'));
    svg.appendChild(el('text', { x: W - PR, y: y(end.self) - 6, class: 'zu-name zu-name-opt' }, '自己負担'));
    // 今の医療費の所: 2 本の間（戻る額）
    var cx = x(r.input.rows[0].cost), yp = y(r.paid), ys = y(r.self);
    svg.appendChild(el('line', { x1: cx, x2: cx, y1: PT, y2: H - PB, class: 'zu-pick' }));
    if (r.refund > 0) {
      svg.appendChild(el('line', { x1: cx, x2: cx, y1: yp, y2: ys, class: 'zu-gap' }));
      var right = cx < W * 0.6;
      svg.appendChild(el('text', { x: cx + (right ? 6 : -6), y: (yp + ys) / 2 + 4, class: 'zu-gap-label' + (right ? '' : ' zu-gap-label-l') }, '戻る額 ' + yen(r.refund)));
    }
    if (old) $('kzu').replaceChild(svg, old); else $('kzu').insertBefore(svg, btn);
    zu = { f: f };
    btn.style.left = (cx / W * 100) + '%';
    btn.style.top = (ys / H * 100) + '%';
    btn.setAttribute('aria-label', '1か月の医療費 ' + yen(r.input.rows[0].cost));
  }
  function setCost(v) {
    $('cost0').value = String(v);
    delete ex.paid0;
    delete state.rows[0].paid;
    state.rows[0].cost = v;
    money();
  }
  function runNow(force) {
    var t0 = performance.now();
    update(force);
    slow = performance.now() - t0 > 50;
  }
  function tryCost(v, compute) {
    var ci = $('cost0');
    if (v === state.rows[0].cost || !KC.allowed(C, state, todayYm, v, ci.min, ci.max)) return false;   // 結果が出ない額へは動かない
    setCost(v);
    if (compute) runNow();
    return true;
  }
  var markBtn = $('kzu-mark');
  markBtn.addEventListener('keydown', function (e) {
    var d = KC.keyStep(e.key, e.shiftKey);
    if (!d || !zu) return;
    e.preventDefault();
    var prev = held, v = state.rows[0].cost + d;
    held = KC.growEnd(held || zu.f.xMax, v);   // 端に着いた次の → だけ、端を 2 倍にして描き直す
    if (!tryCost(v, true)) held = prev;
  });
  markBtn.addEventListener('focus', function () { if (zu) held = zu.f.xMax; });
  markBtn.addEventListener('blur', function () {
    if (drag) return;
    held = 0;
    if (zu) drawZu(C.calc(state, todayYm), state);   // 横の端を今の医療費に合わせて描き直す（開き直した時と同じ端）
  });
  markBtn.addEventListener('pointerdown', function (e) {
    if (e.button !== 0 || !zu) return;
    e.preventDefault();
    this.focus();
    this.setPointerCapture(e.pointerId);
    var rect = $('kzu').querySelector('svg').getBoundingClientRect();
    drag = { id: e.pointerId, f: zu.f, left: rect.left + rect.width * PL / W, width: rect.width * (W - PL - PR) / W, moved: false };
  });
  markBtn.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var v = KC.costAtRatio((e.clientX - drag.left) / drag.width, drag.f);
    if (tryCost(v, !slow)) {
      drag.moved = true;
      if (slow) markBtn.style.left = ((PL + (W - PL - PR) * v / drag.f.xMax) / W * 100) + '%';   // 計算は指を離した時。印だけ指の下に付いてくる
    }
  });
  function markUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var moved = drag.moved;
    drag = null;
    if (moved) { held = 0; runNow(true); }   // 横の端を今の医療費に合わせて描き直す
    held = zu && document.activeElement === markBtn ? zu.f.xMax : 0;   // フォーカスが残る間は、描き直した端を保つ
  }
  markBtn.addEventListener('pointerup', markUp);
  markBtn.addEventListener('pointercancel', markUp);

  var saveTimer = null, lastSig = '';
  function update(force) {
    var sig = JSON.stringify([C.normalizeInput(state), ex]);
    if (sig === lastSig && !force) return;
    lastSig = sig;
    render();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { store.set(DRAFT, draftOf(state)); }, 300);
  }

  function renderNow() { lastSig = JSON.stringify([C.normalizeInput(state), ex]); render(); }

  // --- ファイルへの書き出し・読み込み（D31） ---
  function hasInput() { return !blank(draftOf(state)); }
  function fileMsg(t) { $('file-msg').textContent = t; }
  $('export').addEventListener('click', function () {
    var data = C.toExportFile(state);
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    a.download = C.TOOL_ID + '-backup-' + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '.json';
    a.href = URL.createObjectURL(blob);
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    fileMsg('書き出しました（' + a.download + '）。医療費が入っているので、取り扱いにご注意ください。');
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
      var res = C.fromExportFile(obj);
      if (!res.ok) { fileMsg(res.message); return; }
      if (hasInput() && !window.confirm('今の入力内容を、ファイルの内容で置き換えます。よろしいですか？')) { fileMsg('読み込みをやめました。'); return; }
      state = res.data;
      ex = {};
      fillForm();
      update(true);
      fileMsg('読み込みました（' + f.name + '）。');
    };
    reader.onerror = function () { fileMsg('ファイルを読み込めませんでした。'); };
    reader.readAsText(f);
  });
  // 保存を消すのは全ツール共通の「保存したデータをすべて削除」ボタン（../reset-storage.js）

  // --- 確認日（一定期間たったら注意） ---
  (function () {
    var c = V.CHECKED.split('-');
    $('asof-date').textContent = c[0] + '年' + (+c[1]) + '月' + (+c[2]) + '日';
    var months = (now.getFullYear() - c[0]) * 12 + (now.getMonth() + 1 - c[1]);
    if (months >= V.STALE_MONTHS) {
      $('asof').classList.add('is-stale');
      $('asof').appendChild(document.createTextNode('。確認日から時間がたっています。最新の上限額は加入先の案内をご確認ください'));
    }
    if (todayYm >= '2027-08') $('asof').firstChild.textContent = '2027年8月診療分からの上限額・確認日 ';
  })();

  fillForm();
  renderNow();
  document.documentElement.classList.remove('js-loading');
})();
