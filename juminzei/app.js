// ===========================
// 住民税の計算・非課税判定（令和9年度）— 画面の制御
// 計算は ../lib/juminzei.js（純粋関数）、制度の値は ../lib/juminzei-values.js にだけ置く
// ===========================
(function () {
  'use strict';

  var J = window.Juminzei;
  var JV = window.JuminzeiValues;
  var CUR = JV.CURRENT, PREV = JV.PREVIOUS;

  // --- ブラウザへの保存（README「ツールを追加するとき」12） ---
  // キーは必ず "seido-keisan_" で始める。全ツールが同じオリジンで localStorage を共有しているため
  var KEY_PREFIX = 'seido-keisan_';
  var DRAFT = 'juminzei_draft';
  var NENMATSU_DRAFT = 'nenmatsu_draft';
  var store = {
    get: function (name, fallback) {
      try {
        var v = localStorage.getItem(KEY_PREFIX + name);
        return v === null ? fallback : JSON.parse(v);
      } catch (e) { return fallback; }   // 保存できない環境（プライベートモードなど）でも動くように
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
  if (blank(saved) && !kyuchiChosen(saved) && !zeroOf(saved)) saved = {};
  var state = J.normalizeInput(saved);
  // 級地を選んでいない間（欄は「選んでいない」、保存では city.kyuchi が ''）は、均等割の非課税の境目を級地ごとに 3 通り並べる（yorozu-plans Q-2186）。
  // 計算そのものは lib の既定（1 級地）のまま。選んだ印は保存と書き出しの city.chosen（Q-2192）。
  // 印の無い前の形は、欄の既定だった 1 級地は「選んでいない」、2・3 級地は本人が選んだものとして読む
  function kyuchiChosen(raw) {
    var c = raw && raw.city;
    if (!c || c.kyuchi === '' || c.kyuchi === undefined) return false;
    if (c.chosen !== undefined) return !!c.chosen;
    return Number(c.kyuchi) === 2 || Number(c.kyuchi) === 3;
  }
  var kyuchiSet = kyuchiChosen(saved);
  // 配偶者の収入の欄に 0 と入れたか（空と分ける。yorozu-plans D1957）。保存と書き出しでは spouse.zero。印の無い保存は、空として読む
  function zeroOf(raw) { return !!(raw && raw.spouse && raw.spouse.zero === true); }
  var spouseZero = zeroOf(saved);
  function withMarks(o) {
    if (kyuchiSet) o.city.chosen = true; else o.city.kyuchi = '';
    if (spouseZero && o.spouse.amount === 0) o.spouse.zero = true;
    return o;
  }
  function saveData() { return withMarks(draftOf(state)); }

  // --- 開いた時の例（SCREEN 1.1「v3 の頁」、D2024・D2036）: 保存に無い必須の欄は例の値を入れて開く。保存に在る欄は人が触った値 ---
  // ex は人が触っていない例の欄。画面に印を出し、端末には保存しない
  // 値は入力欄の placeholder の例と同じ
  var EXAMPLE = { income: 3000000, shakai: 450000 };
  var ex = {};
  Object.keys(EXAMPLE).forEach(function (k) { if (saved[k] === undefined) { ex[k] = true; state[k] = EXAMPLE[k]; } });
  function draftOf(s) {
    var d = J.normalizeInput(s);
    Object.keys(ex).forEach(function (k) { delete d[k]; });
    return d;
  }
  function blank(d) { return JSON.stringify(J.normalizeInput(d)) === JSON.stringify(J.normalizeInput({})); }
  function viewInput() { return J.normalizeInput(state); }

  // 画面の計算はすべてこれで呼ぶ（所得金額調整控除を、家族か問いの答えで当たるときに入れる）
  function calc(d, nendo) { return J.calc(d, nendo, { chosei: 'auto' }); }

  function yen(n) { return Math.round(n).toLocaleString('ja-JP') + '円'; }
  function yomi(n) {
    n = Number(n) || 0;
    if (n < 10000) return n ? n.toLocaleString('ja-JP') + '円' : '';
    var m = Math.floor(n / 10000), r = n % 10000;
    return m.toLocaleString('ja-JP') + '万' + (r ? r.toLocaleString('ja-JP') : '') + '円';
  }

  // data-k="seimei.newIppan" のような入力欄と state を結ぶ
  function getPath(obj, path) { return path.split('.').reduce(function (o, k) { return o ? o[k] : undefined; }, obj); }
  function setPath(obj, path, v) {
    var ks = path.split('.'), o = obj;
    for (var i = 0; i < ks.length - 1; i++) o = o[ks[i]];
    o[ks[ks.length - 1]] = v;
  }

  // 税率・均等割の欄は、自分で直していないときは標準の値を見せる
  function syncCityFields() {
    var c = state.city;
    if (!c.custom) {
      var d = J.normalizeInput({ city: { shitei: c.shitei } }).city;
      c.prefRate = d.prefRate; c.cityRate = d.cityRate; c.prefKinto = d.prefKinto; c.cityKinto = d.cityKinto;
    }
  }

  function fillForm() {
    syncCityFields();
    form.querySelectorAll('[data-k]').forEach(function (el) {
      var v = getPath(state, el.dataset.k);
      if (el.type === 'checkbox') el.checked = !!v;
      else if (el.type === 'number') el.value = (v || v === 0) && (v !== 0 || el.dataset.k.indexOf('city.') === 0) ? String(v) : '';
      else if (el.dataset.k === 'city.kyuchi') el.value = kyuchiSet ? String(v) : '';
      else el.value = String(v);
    });
    if (spouseZero && !(Number(state.spouse.amount) > 0)) $('sp-amount').value = '0';
    renderRels();
    updateYomi();
    updateUi();
  }

  function readField(el) {
    var v = el.type === 'checkbox' ? el.checked : el.value;
    if (el.dataset.k === 'city.kyuchi') kyuchiSet = v !== '';
    if (el.dataset.k === 'spouse.amount') spouseZero = v !== '' && Number(v) === 0;
    setPath(state, el.dataset.k, v);
    delete ex[el.dataset.k];
  }

  function updateYomi() {
    form.querySelectorAll('output.yomi').forEach(function (o) {
      var input = $(o.getAttribute('for'));
      o.textContent = input && input.value ? '（' + yomi(Number(input.value)) + '）' : '';
    });
  }

  function updateUi() {
    $('opt-spouse').hidden = !state.spouse.has;
    $('sp-amount-label').textContent = state.spouse.incomeType === 'shotoku' ? '配偶者の令和8年の合計所得金額' : '配偶者の令和8年の給与の収入金額';
    $('parent-block').hidden = state.self.kafu !== 'hitorioya';
    var y = state.jutaku.year;
    $('jutaku-tokutei').disabled = !(y === 'h26_27' || y === 'h28_r3');
    ['c-prefRate', 'c-cityRate', 'c-prefKinto', 'c-cityKinto'].forEach(function (id) { $(id).disabled = !state.city.custom; });
    if (state.city.custom) $('custom-block').open = true;
  }

  // --- 扶養親族・特定親族の行（年末調整の計算と同じ形） ---
  var AGE_OPTIONS = [['u16', '16歳未満'], ['16-18', '16〜18歳'], ['19-22', '19〜22歳'], ['23-69', '23〜69歳'], ['70', '70歳以上'], ['70dokyo', '70歳以上（同居老親等）']];
  var SHOGAI_OPTIONS = [['none', 'なし'], ['ippan', '障害者'], ['tokubetsu', '特別障害者（同居していない）'], ['dokyo', '同居特別障害者']];
  var TYPE_OPTIONS = [['kyuyo', '給与の収入金額'], ['shotoku', '合計所得金額']];

  function select(options, value, label, cls) {
    var wrap = document.createElement('label');
    wrap.className = 'mini';
    wrap.appendChild(document.createTextNode(label));
    var s = document.createElement('select');
    if (cls) s.dataset.f = cls;
    options.forEach(function (o) {
      var op = document.createElement('option');
      op.value = o[0]; op.textContent = o[1];
      if (o[0] === value) op.selected = true;
      s.appendChild(op);
    });
    wrap.appendChild(s);
    return wrap;
  }

  function renderRels() {
    var box = $('rels');
    box.textContent = '';
    state.relatives.forEach(function (p, i) {
      var row = document.createElement('div');
      row.className = 'rel';
      row.dataset.i = i;
      var head = document.createElement('div');
      head.className = 'rel-head';
      var title = document.createElement('span');
      title.textContent = (i + 1) + '人目';
      var del = document.createElement('button');
      del.type = 'button'; del.className = 'icon-btn'; del.dataset.del = i;
      del.textContent = '削除';
      del.setAttribute('aria-label', (i + 1) + '人目を削除');
      head.appendChild(title); head.appendChild(del);
      row.appendChild(head);

      var body = document.createElement('div');
      body.className = 'rel-body';
      body.appendChild(select(AGE_OPTIONS, p.age, '年齢', 'age'));
      body.appendChild(select(TYPE_OPTIONS, p.incomeType, '収入の入れ方', 'incomeType'));
      var amt = document.createElement('label');
      amt.className = 'mini';
      amt.appendChild(document.createTextNode(p.incomeType === 'shotoku' ? '合計所得金額（円）' : '令和8年の給与の収入（円）'));
      var inp = document.createElement('input');
      inp.type = 'number'; inp.inputMode = 'numeric'; inp.min = '0'; inp.step = '1'; inp.placeholder = '0';
      inp.dataset.f = 'amount';
      inp.value = p.amount ? String(p.amount) : '';
      amt.appendChild(inp);
      body.appendChild(amt);
      body.appendChild(select(SHOGAI_OPTIONS, p.shogai, '障害', 'shogai'));
      row.appendChild(body);

      var note = document.createElement('p');
      note.className = 'rel-note';
      note.dataset.note = i;
      row.appendChild(note);
      box.appendChild(row);
    });
  }

  $('rels').addEventListener('input', onRelChange);
  $('rels').addEventListener('change', onRelChange);
  function onRelChange(e) {
    var row = e.target.closest('.rel');
    if (!row || !e.target.dataset.f) return;
    var p = state.relatives[Number(row.dataset.i)];
    p[e.target.dataset.f] = e.target.value;
    if (e.target.dataset.f === 'incomeType' && e.type === 'change') {
      state = J.normalizeInput(state);
      renderRels();
      var again = $('rels').querySelectorAll('.rel')[Number(row.dataset.i)];
      if (again) again.querySelector('[data-f="incomeType"]').focus();
    }
    update();
  }
  $('rels').addEventListener('click', function (e) {
    var i = e.target.dataset.del;
    if (i === undefined) return;
    state.relatives.splice(Number(i), 1);
    renderRels();
    update();
    $('add-rel').focus();
  });
  $('add-rel').addEventListener('click', function () {
    state.relatives.push({ age: 'u16', incomeType: 'kyuyo', amount: 0, shogai: 'none' });
    renderRels();
    update();
    var rows = $('rels').querySelectorAll('.rel');
    rows[rows.length - 1].querySelector('select').focus();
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
  function li(list, name, text) {
    var l = document.createElement('li');
    var b = document.createElement('span');
    b.className = 'pay-name';
    b.textContent = name;
    l.appendChild(b);
    l.appendChild(document.createTextNode(text));
    list.appendChild(l);
  }
  function judge(id, hikazei, why, has) {
    var box = $(id);
    box.classList.toggle('is-hikazei', has && hikazei);
    box.querySelector('.judge-tag').textContent = has ? (hikazei ? '非課税' : '課税') : '—';
    box.querySelector('.judge-why').textContent = has ? why : '';
  }

  // 級地を選んでいない間の 3 通り: 同じ入力で級地だけ替えて lib で計算する（境目の額も lib の kintoLimit・kintoLine。値は lib/juminzei-values.js）
  function byKyuchi(d) {
    return [1, 2, 3].map(function (k) {
      var x = JSON.parse(JSON.stringify(d));
      x.city.kyuchi = k;
      return calc(x, CUR);
    });
  }
  function drawSplit(rs) {
    var tb = $('kyuchi-split').tBodies[0], sel = $('city-kyuchi');
    tb.textContent = '';
    rs.forEach(function (x, i) {
      var label = sel.options && sel.options[i + 1] ? sel.options[i + 1].textContent : (i + 1) + '級地';
      row(tb, [label, x.kintoLine < 0 ? 'なし' : yen(x.kintoLine) + '\u200b以下', yen(x.total)]);
    });
  }

  // 配偶者の収入を入れた時（0 円も。欄が空の間は出さない）だけ: 2 人とも住民税がかからないかと、そうである本人の給与の上限（lib の futari）。級地を選んでいない間は 3 通り
  function drawSetai(d) {
    var list = !d || !(d.spouse.amount > 0 || spouseZero) ? [] : (kyuchiSet ? [d.city.kyuchi] : [1, 2, 3]).map(function (k) {
      var x = JSON.parse(JSON.stringify(d));
      x.city.kyuchi = k;
      var f = J.futari(x, CUR, { chosei: 'auto' });
      return f && { kyuchi: k, f: f, tag: f.both ? '2人とも非課税' : f.own ? '配偶者が課税' : f.spouse ? '本人が課税' : '2人とも課税' };
    }).filter(Boolean);
    $('setai').hidden = !list.length;
    if (!list.length) return;
    var tb = $('setai-table').tBodies[0];
    tb.textContent = '';
    list.forEach(function (o) {
      row(tb, [o.kyuchi + '級地', o.f.own ? '非課税' : '課税', o.f.spouse ? '非課税' : '課税', o.f.line < 0 ? 'なし' : yen(o.f.line) + '以下']);
    });
    var same = list.every(function (o) { return o.tag === list[0].tag; });
    $('setai-tag').textContent = same ? list[0].tag : list.some(function (o) { return o.f.both; }) ? '級地による' : '2人とも非課税にはならない';
    $('setai').classList.toggle('is-hikazei', same && list[0].f.both);
    var n = list[0].f.count;
    $('setai-note').textContent = n ? '扶養親族 ' + n + '人は、本人の扶養として数えた場合' : '';

    // 扶養親族を夫婦で分けると 2 人とも非課税になる時だけ 1 行。級地が 3 通りの間は、いちばん多くの級地で当たる分け方（同じなら本人の給与の上限が高いほう）
    var best = null;
    for (var k = 1; k <= n; k++) {
      var hit = list.map(function (o) { var p = o.f.splits.filter(function (x) { return x.toSpouse === k; })[0]; return p && { kyuchi: o.kyuchi, line: p.line }; }).filter(Boolean);
      if (!hit.length) continue;
      var line = Math.min.apply(null, hit.map(function (h) { return h.line; }));
      if (!best || hit.length > best.hit.length || (hit.length === best.hit.length && line > best.line)) best = { k: k, hit: hit, line: line };
    }
    var where = best && best.hit.length < list.length ? best.hit.map(function (h) { return h.kyuchi + '級地'; }).join('・') + 'では、' : '';
    $('setai-split').hidden = !best;
    $('setai-split').textContent = best ? where + '扶養親族を本人 ' + (n - best.k) + '人・配偶者 ' + best.k + '人に分けると、2人とも非課税（本人の給与 ' + yen(best.line) + '以下の間）' : '';
  }

  // 次の 1 文（SCREEN 1.1、D2023）: 非課税の境目まで給与で 30 万円以内ならその差。それより遠く iDeCo の欄が空なら、入れて同じ関数で計算し直した差。どちらでもなければ null
  // 級地を選んでいない間の境目は、3 つのうちいちばん低い額（どの級地でも、そこまで減れば住民税がかからない）
  function nextLine(d, rs) {
    if (!d.income || rs.every(function (x) { return x.total === 0; })) return null;
    var line = Math.min.apply(null, rs.map(JC.hikazeiLine));
    if (line >= 0 && d.income > line && d.income - line <= 300000) return ['給与があと ', '', yen(d.income - line), ' 少ないと、住民税がかからない。'];
    if (d.shokibo > 0) return null;
    var more = J.normalizeInput(d);
    more.shokibo = 120000;
    var diff = rs[0].total - calc(more, CUR).total;
    return diff > 0 ? ['iDeCo を年12万円かけると、', '年 ', yen(diff), ' 減る。'] : null;
  }

  // 条件の 1 行に名前の出ない欄のまとまり（ScreenV3.others）と、面の数字。級地を選んでいない間（city.chosen が偽）の面は、3 通りの額の幅
  var MORE = [['spouse.incomeType', 'spouse.amount', 'spouse.over70', 'spouse.shogai'], ['city.shitei', 'city.kyuchi', 'city.chosen'], ['shokibo'], ['seimei', 'jishin'], ['relatives'], ['self'], ['jutaku'], ['city.custom'], ['chosei', 'choseiFamily']];
  function marked(d, chosen) { return Object.assign({}, d, { city: Object.assign({}, d.city, { chosen: chosen, kyuchi: chosen ? d.city.kyuchi : 1 }) }); }
  function faceOf(d) {
    var v = (d.city.chosen ? [calc(d, CUR)] : byKyuchi(d)).map(function (x) { return x.total; });
    return [Math.min.apply(null, v), Math.max.apply(null, v)];
  }
  function render() {
    var d = J.normalizeInput(state);
    var r = calc(d, CUR);
    var p = calc(d, PREV);
    var exs = Object.keys(ex), all = exs.length === Object.keys(EXAMPLE).length;
    Object.keys(EXAMPLE).forEach(function (k) { window.ScreenV3.example(k, !!ex[k]); });
    var y = r.y;
    var msgs = [];
    var has = d.income > 0 || d.self.seikatsuhogo;

    var split = has && !kyuchiSet ? byKyuchi(d) : null;
    var totals = split ? split.map(function (x) { return x.total; }) : [];
    var lo = Math.min.apply(null, totals), hi = Math.max.apply(null, totals);
    $('kyuchi-split').hidden = !split;
    if (split) drawSplit(split);

    // 面の 1 行: 入れた条件と、数字が何の額か。例のままの欄が在れば頭に「例:」「一部は例:」（D2036）
    $('r-cond').textContent = !d.income ? '' : (all ? '例:\u00a0' : exs.length ? '一部は例:\u00a0' : '') +
      ['給与' + yomi(d.income), d.shakai ? '社会保険料' + yomi(d.shakai) : '', d.spouse.has ? '配偶者あり' : ''].filter(Boolean).join('・') +
      window.ScreenV3.others(marked(d, kyuchiSet), marked(J.normalizeInput({}), false), MORE, faceOf) + 'なら、';
    var big = '—', detail = '', mixed0 = !!split && lo !== hi;
    if (!has) $('r-lead').textContent = '給与の収入を入れると計算します';
    else {
      $('r-lead').textContent = y.label + 'の住民税、年に';
      if (mixed0) { big = yen(lo) + '〜' + yen(hi); detail = '住んでいる市区町村の級地で変わる。'; }
      else if (r.total === 0) { big = '非課税（0円）'; if (r.special) detail = r.special + 'ため。'; }
      else big = Math.round(r.total).toLocaleString('ja-JP');
    }
    window.ScreenV3.num('r-big', big, '円');
    $('r-detail').textContent = detail;
    $('r-detail').hidden = !detail;
    var next = has ? nextLine(d, split || [r]) : null;
    $('next').hidden = !next;
    ['next-if', 'next-pre', 'next-yen', 'next-post'].forEach(function (id, i) { $(id).textContent = next ? next[i] : ''; });
    // 内訳の 4 行。級地で変わる額は「〜」
    $('rows').hidden = !has;
    var range = function (get) {
      var v = (split || [r]).map(get), a = Math.min.apply(null, v), b = Math.max.apply(null, v);
      return a === b ? yen(a) : yen(a) + '〜' + yen(b);
    };
    $('z-wari').textContent = range(function (x) { return x.wari; });
    $('z-kinto').textContent = range(function (x) { return x.prefKinto + x.cityKinto; });
    $('z-shinrin').textContent = range(function (x) { return x.shinrin; });
    $('z-month').textContent = range(function (x) { return x.total > 0 ? x.installments.tokubetsu.rest : 0; });
    if (d.income > 20000000) msgs.push('給与2,000万円超は年末調整の対象外で、確定申告の内容によって税額が変わります。');
    if (r.jutaku.note && d.jutaku.amount > 0 && r.jutaku.pref + r.jutaku.city === 0 && r.jutaku.left === 0) msgs.push('住宅ローン控除は所得税から全額引ききれる見込みのため、住民税からは引かれません。');
    if (d.city.custom) msgs.push('税率・均等割は、入力した値（' + d.city.prefRate + '%・' + d.city.cityRate + '%・' + d.city.prefKinto + '円・' + d.city.cityKinto + '円）で計算しています。');

    var box = $('msgs');
    box.textContent = '';
    msgs.forEach(function (m) { var p0 = document.createElement('p'); p0.textContent = m; box.appendChild(p0); });
    box.hidden = msgs.length === 0;

    // 所得金額調整控除の問い: 給与が 850 万円を超え、入れた家族だけでは当たるか分からないときだけ出す
    $('chosei-field').hidden = !(d.income > window.TaxValues.years[y.taxYear].chosei.from && !r.choseiMaybe);

    updateNext(!!ex.income, d, r);

    // 「くわしく入れる」の summary に今の状態を出す（SCREEN.md 1.1 の 4）
    updateSummaries(J.normalizeInput(state));
    // 固定バーの文言は結果の大きな数字に名前を付けたもの
    setBar(!has ? '' : '住民税' + (r.total === 0 && !mixed0 ? ' ' : '（年額） ') + big + (/[\d,]$/.test(big) ? '円' : ''));
    drawZu(r, d, state);

    // 均等割・所得割の判定
    if (split) {
      var kh = split.map(function (x) { return x.kintoHikazei; });
      var mixed = kh.indexOf(true) >= 0 && kh.indexOf(false) >= 0;
      judge('j-kinto', kh[0], '', has);
      if (mixed) $('j-kinto').querySelector('.judge-tag').textContent = '級地による';
      $('j-kinto').classList.toggle('is-hikazei', !mixed && kh[0]);
    } else judge('j-kinto', r.kintoHikazei, r.reasons.kinto, has);
    judge('j-shotoku', r.shotokuHikazei, r.reasons.shotoku, has);
    drawSetai(has ? d : null);
    var who = r.count ? '同一生計配偶者・扶養親族 ' + r.count + '人（16歳未満を含む）の場合' : '配偶者・扶養親族がいない場合';
    var ln = function (v) { return v < 0 ? 'なし' : yen(v); };
    $('line-note').textContent = !has ? ''
      : split ? who + '、所得割が非課税になる合計所得金額は ' + yen(r.shotokuLimit) + '以下（給与だけなら収入 ' + ln(r.shotokuLine) + '以下）です。均等割の基準は市区町村の条例で決まるので、お住まいの案内でも確かめてください。'
      : who + '、非課税になる合計所得金額は 均等割 ' + yen(r.kintoLimit) + '以下（給与だけなら収入 ' + ln(r.kintoLine) + '以下。' + d.city.kyuchi + '級地の基準）、所得割 ' + yen(r.shotokuLimit) + '以下（収入 ' + ln(r.shotokuLine) + '以下）です。均等割の基準は市区町村の条例で決まるので、お住まいの案内でも確かめてください。';

    // 内訳
    var bt = $('breakdown').tBodies[0];
    bt.textContent = '';
    row(bt, ['道府県民税', yen(r.prefWari), yen(r.prefKinto), yen(r.pref)]);
    row(bt, ['市町村民税', yen(r.cityWari), yen(r.cityKinto), yen(r.city)]);
    row(bt, ['森林環境税（国税）', '—', yen(r.shinrin), yen(r.shinrin)]);
    var tr = row(bt, ['合計', yen(r.wari), yen(r.prefKinto + r.cityKinto + r.shinrin), yen(r.total)]);
    tr.querySelectorAll('td, th').forEach(function (c) { c.style.fontWeight = '700'; });

    // 納める時期
    var pay = $('pay');
    pay.textContent = '';
    if (has && r.total > 0) {
      var t = r.installments.tokubetsu, f = r.installments.futsu;
      li(pay, '会社員など（給与から引かれる特別徴収）',
        y.payFrom + 'から' + y.payTo + 'までの12回。6月は ' + yen(t.first) + '、7月から翌年5月は毎月 ' + yen(t.rest) + '（年税額の12分の1。100円未満の端数は6月に寄せます）');
      li(pay, '自分で納める場合（普通徴収）',
        f.count === 1 ? '均等割だけなので、6月に1回 ' + yen(f.first)
          : '6月・8月・10月・翌年1月の4回。6月は ' + yen(f.first) + '、ほかは各 ' + yen(f.rest) + '（1,000円未満の端数は6月に寄せます。納期は市区町村の条例で決まります）');
    } else {
      li(pay, '—', has ? '非課税のため、納める住民税はありません。' : '給与の収入金額を入れると出します。');
    }

    // ふるさと納税
    var fu = $('furusato');
    if (r.furusato) {
      var lim = Math.floor(r.furusato.limit / 1000) * 1000;
      fu.textContent = y.furusatoYear + '中の寄附で、自己負担2,000円で済む寄附額の上限の目安は 約' + yen(lim) + '（' + yen(r.furusato.limit) + '）です。計算：' + r.furusato.rule + '。総務省のふるさと納税ポータルの計算式によります。確定申告でもワンストップ特例でも、控除の合計は同じです。医療費控除など、このツールで入れていない控除があると上限は下がります。';
    } else {
      fu.textContent = has ? '所得割がかからないため、ふるさと納税の住民税からの控除（特例分）はありません。' : '給与の収入金額を入れると出します。';
    }

    // 途中の計算
    var tb = $('steps').tBodies[0];
    tb.textContent = '';
    r.steps.forEach(function (s) {
      var th = document.createElement('span');
      th.textContent = s.label;
      var rule = document.createElement('span');
      rule.className = 'rule';
      rule.textContent = ex[s.key] ? s.rule.replace('入力した金額', '例の金額') : s.rule.replace(/収入 − (\d+)万円/, '収入\u00a0−\u00a0$1万円');   // 式の途中で折らない
      var frag = document.createDocumentFragment();
      frag.appendChild(th); frag.appendChild(rule);
      var cls = s.sub ? 'sub' : (s.key === 'total' || s.key === 'kojo' || s.key === 'taxable') ? 'total' : '';
      row(tb, [frag, yen(s.amount)], cls);
    });

    // 親族ごとの判定
    var list = $('rel-list');
    list.textContent = '';
    r.relatives.lines.forEach(function (l, i) {
      var li0 = document.createElement('li');
      var parts = [l.label + '：所得 ' + yen(l.shotoku) + '・' + l.note];
      if (l.fuyo) parts.push('扶養控除 ' + yen(l.fuyo));
      if (l.tokutei) parts.push('特定親族特別控除 ' + yen(l.tokutei));
      if (l.shogai) parts.push('障害者控除 ' + yen(l.shogai));
      li0.textContent = parts.join('・');
      list.appendChild(li0);
      var note = document.querySelector('[data-note="' + i + '"]');
      if (note) note.textContent = '→ ' + l.note + (l.fuyo ? '（扶養控除 ' + yen(l.fuyo) + '）' : '') + (l.tokutei ? '（特定親族特別控除 ' + yen(l.tokutei) + '）' : '');
    });
    $('rel-detail').hidden = r.relatives.lines.length === 0;

    // 令和8年度との比較
    var cb = $('cmp').tBodies[0];
    cb.textContent = '';
    if (has) {
      var diffCell = function (a, b) { var v = a - b; return v === 0 ? '0円' : (v > 0 ? '+' : '−') + yen(Math.abs(v)); };
      var ch = function (x) { return (x.steps.filter(function (s) { return s.key === 'shotokuChosei'; })[0] || { amount: 0 }).amount; };
      var hk = function (x) { return x.total === 0 ? '非課税' : x.wari === 0 ? '均等割のみ' : '課税'; };
      [
        ['給与所得', r.kyuyoShotoku, p.kyuyoShotoku],
        ch(r) || ch(p) ? ['所得金額調整控除', ch(r), ch(p)] : null,
        ['所得控除の合計', r.kojo, p.kojo],
        ['課税総所得金額', r.taxable, p.taxable],
        ['所得割', r.wari, p.wari],
        ['均等割＋森林環境税', r.prefKinto + r.cityKinto + r.shinrin, p.prefKinto + p.cityKinto + p.shinrin],
        ['年税額', r.total, p.total],
      ].filter(Boolean).forEach(function (c) { row(cb, [c[0], yen(c[1]), yen(c[2]), diffCell(c[1], c[2])], c[0] === '年税額' ? 'total' : ''); });
      cb.lastChild.querySelectorAll('td, th').forEach(function (c) { c.style.fontWeight = '700'; });
      row(cb, ['判定', hk(r), hk(p), '']);
      var cap = document.createElement('tr');
      var td = document.createElement('td');
      td.colSpan = 4; td.style.textAlign = 'left'; td.style.whiteSpace = 'normal';
      var saved = p.total - r.total;
      td.textContent = saved > 0 ? '令和9年度の改正で、年税額が ' + yen(saved) + ' 少なくなります。' : saved < 0 ? '令和9年度の制度のほうが年税額が ' + yen(-saved) + ' 多くなります。' : 'この入力では、年税額は令和8年度の制度と同じです。';
      cap.appendChild(td);
      cb.appendChild(cap);
    } else {
      var tr2 = document.createElement('tr');
      var td2 = document.createElement('td');
      td2.colSpan = 4; td2.style.textAlign = 'left';
      td2.textContent = '給与の収入金額を入れると比べます。';
      tr2.appendChild(td2); cb.appendChild(tr2);
    }
    window.yzUsed?.();
  }

  // --- 給与の収入と住民税の図（Q-509）: 線は収入だけを変えて calc を呼んだ年税額。印を左右に引く・← → で、給与の収入の欄を変える ---
  // 線の点は chart.js が calc を呼んだ値。範囲は欄の min（属性から取る）と、lib が丸めない額
  var JC = window.JuminzeiChart;
  var SVG = 'http://www.w3.org/2000/svg';
  var W = 400, H = 230, PL = 52, PR = 10, PT = 14, PB = 22;
  var zu = null;        // 直近の { f: 枠 }（引くときに使う）
  var slow = false;     // 1 回の計算と描き直しが 50 ms を超えたら、引いている間は計算せず、指を離した時だけ計算する
  var drag = null;
  var held = 0;         // 引いている間と、印にフォーカスがある間は横の端を保つ（Q-489 と同じ線）。0 は保たない
  function el(name, attrs, text) {
    var e = document.createElementNS(SVG, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function man(v) { return v ? (v / 10000).toLocaleString('ja-JP') + '万' : '0'; }
  function drawZu(r, d, src) {
    var box = $('jzu-box'), btn = $('jzu-mark'), old = $('jzu').querySelector('svg');
    var show = JC.shows(d);
    box.hidden = !show;
    if (!show) { if (old) old.remove(); zu = null; return; }
    var f = JC.frame(J, src, CUR, r, held);
    var x = function (v) { return PL + (W - PL - PR) * v / f.xMax; };
    var y = function (v) { return PT + (H - PT - PB) * (1 - v / f.yMax); };
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', class: 'zu', 'aria-label': '給与の収入と住民税（年額）' });
    var yu = f.yMax >= 10000;   // 縦は 1 万円から上なら「万」で、下なら円の数字で
    for (var v = 0; v <= f.yMax + 0.5; v += f.yStep) {
      svg.appendChild(el('line', { x1: PL, x2: W - PR, y1: y(v), y2: y(v), class: 'zu-grid' }));
      svg.appendChild(el('text', { x: PL - 4, y: y(v) + 4, class: 'zu-tick zu-tick-y' }, yu ? man(v) : v.toLocaleString('ja-JP')));
    }
    for (var c = 0; c <= f.xMax + 0.5; c += f.xStep) {
      svg.appendChild(el('text', { x: x(c), y: H - 6, class: 'zu-tick' + (c + f.xStep > f.xMax + 0.5 ? ' zu-tick-end' : '') }, man(c)));
    }
    var band = kyuchiSet ? null : byKyuchi(d).map(JC.hikazeiLine).filter(function (v) { return v > 0; });
    if (band && band.length) {
      // 級地を選んでいない間は、3 つの級地の境目の幅を帯で示す（表の 3 通りと同じ。1 つの級地の線は引かない。Q-2192）
      var b0 = Math.min.apply(null, band), b1 = Math.max.apply(null, band);
      svg.appendChild(el('path', { d: f.line.map(function (p, i) { return (i ? 'L' : 'M') + x(p.income).toFixed(1) + ' ' + y(p.total).toFixed(1); }).join(''), class: 'zu-opt' }));
      if (b0 <= f.xMax) {
        svg.appendChild(el('rect', { x: x(b0), y: PT, width: Math.max(2, x(Math.min(b1, f.xMax)) - x(b0)), height: H - PB - PT, class: 'jzu-band' }));
        svg.appendChild(el('text', { x: x(b0) - 4, y: PT + 26, class: 'jzu-line-name jzu-band-name' }, '非課税（級地で違う）'));
      }
    } else if (f.hikazei > 0 && f.hikazei <= f.xMax) {
      var hx = x(f.hikazei);
      svg.appendChild(el('line', { x1: hx, x2: hx, y1: PT, y2: H - PB, class: 'jzu-line' }));
      svg.appendChild(el('text', { x: hx + 4, y: PT + 12, class: 'jzu-line-name' }, '非課税'));
    }
    if (!(band && band.length)) svg.appendChild(el('path', { d: f.line.map(function (p, i) { return (i ? 'L' : 'M') + x(p.income).toFixed(1) + ' ' + y(p.total).toFixed(1); }).join(''), class: 'zu-opt' }));
    var cx = x(d.income), cy = y(r.total);
    svg.appendChild(el('line', { x1: cx, x2: cx, y1: PT, y2: H - PB, class: 'zu-pick' }));
    if (old) $('jzu').replaceChild(svg, old); else $('jzu').insertBefore(svg, btn);
    zu = { f: f };
    btn.style.left = (cx / W * 100) + '%';
    btn.style.top = (cy / H * 100) + '%';
    btn.setAttribute('aria-label', '給与の収入 ' + yen(d.income));
  }
  function setIncome(v) {
    $('income').value = String(v);
    state.income = v;
    delete ex.income;
    updateYomi();
  }
  function runNow() {
    var t0 = performance.now();
    update();
    slow = performance.now() - t0 > 50;
  }
  function tryIncome(v, compute) {
    var fi = $('income');
    if (v === viewInput().income || !JC.allowed(J, v, fi.min, fi.max)) return false;   // 0 円と lib の上限の外へは動かない
    setIncome(v);
    if (compute) runNow();
    return true;
  }
  var markBtn = $('jzu-mark');
  markBtn.addEventListener('keydown', function (e) {
    var step = JC.keyStep(e.key, e.shiftKey);
    if (!step || !zu) return;
    e.preventDefault();
    var prev = held, v = viewInput().income + step;
    held = JC.growEnd(held || zu.f.xMax, v);   // 端に着いた次の → だけ、端を 2 倍にして描き直す
    if (!tryIncome(v, true)) held = prev;
  });
  markBtn.addEventListener('focus', function () { if (zu) held = zu.f.xMax; });
  markBtn.addEventListener('blur', function () {
    if (drag) return;
    held = 0;
    var d = viewInput();
    if (zu) drawZu(calc(d, CUR), d, state);   // 横の端を今の収入に合わせて描き直す（開き直した時と同じ端）
  });
  markBtn.addEventListener('pointerdown', function (e) {
    if (e.button !== 0 || !zu) return;
    e.preventDefault();
    this.focus();
    this.setPointerCapture(e.pointerId);
    var rect = $('jzu').querySelector('svg').getBoundingClientRect();
    drag = { id: e.pointerId, f: zu.f, left: rect.left + rect.width * PL / W, width: rect.width * (W - PL - PR) / W, moved: false };
  });
  markBtn.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var v = JC.incomeAtRatio((e.clientX - drag.left) / drag.width, drag.f);
    if (tryIncome(v, !slow)) {
      drag.moved = true;
      if (slow) markBtn.style.left = ((PL + (W - PL - PR) * v / drag.f.xMax) / W * 100) + '%';   // 計算は指を離した時。印だけ指の下に付いてくる
    }
  });
  function markUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var moved = drag.moved;
    drag = null;
    if (moved) { held = 0; lastSig = ''; runNow(); }   // 横の端を今の収入に合わせて描き直す
    held = zu && document.activeElement === markBtn ? zu.f.xMax : 0;   // フォーカスが残る間は、描き直した端を保つ
  }
  markBtn.addEventListener('pointerup', markUp);
  markBtn.addEventListener('pointercancel', markUp);

  // --- 答えの下の送り（yorozu-plans Q-2321） ---
  // 給与が、配偶者（特別）控除の対象になる額（合計所得金額 133 万円以下）までの人には、同じ給与のまま社会保険の加入判定と、配偶者の側の控除（年末調整の計算）へ。
  // それより多い人・給与が例のままの間・寡婦とひとり親（配偶者がいない）には、本人の所得税の 1 行。導線は 1 画面に 2 つまで（youheioonuki.github.io の README 21）。
  // 給与の額は URL に入れない。行き先が、この画面の保存（seido-keisan_juminzei_draft）を読む（#juminzei は、ここから来た印だけ）
  function updateNext(isEx, d, r) {
    var part = !isEx && d.income > 0 && r.goukei <= r.y.haigushaTokubetsuMax;
    var spouse = part && d.self.kafu === 'none';
    $('to-shaho').hidden = !part;
    $('to-haigusha').hidden = !spouse;
    $('to-nenmatsu').hidden = spouse;
  }
  // 保存は入力の 300 ms 後なので、押した時に今の入力を先に保存しておく
  ['to-shaho', 'to-haigusha'].forEach(function (id) {
    ['click', 'auxclick'].forEach(function (type) {
      $(id).addEventListener(type, function () { store.set(DRAFT, saveData()); });
    });
  });

  // --- 「くわしく入れる」の summary（入力の状態。控除が付くかどうかは結果の「途中の計算」で見る） ---
  var setText = window.ScreenParts.setText, optText = window.ScreenParts.optText;
  function updateSummaries(d) {
    var hoken = ['newIppan', 'oldIppan', 'kaigo', 'newNenkin', 'oldNenkin'].some(function (k) { return d.seimei[k] > 0; }) ||
      d.jishin.jishin > 0 || d.jishin.oldLong > 0;
    setText('sum-shokibo', d.shokibo > 0 ? yen(d.shokibo) : '入力なし');
    setText('sum-hoken', hoken ? '入力あり' : '入力なし');
    setText('sum-spouse', d.spouse.amount > 0 ? (d.spouse.incomeType === 'shotoku' ? '所得 ' : '給与 ') + yomi(d.spouse.amount) : spouseZero ? '0円' : '収入は未入力');
    setText('sum-kyuchi', (d.city.shitei ? '指定都市・' : '') + (kyuchiSet ? d.city.kyuchi + '級地' : '級地を選んでいない'));
    setText('sum-rel', d.relatives.length ? d.relatives.length + ' 人を入力' : '0 人');
    var self = [];
    if (d.self.shogai !== 'none') self.push(optText($('self-shogai')));
    if (d.self.kafu !== 'none') self.push(optText($('self-kafu')));
    if (d.self.kinro) self.push('勤労学生');
    if (d.self.minor) self.push('未成年者');
    if (d.self.seikatsuhogo) self.push('生活保護');
    setText('sum-self', self.length ? self.join('・') + 'を選択' : 'なし');
    setText('sum-jutaku', d.jutaku.amount > 0 ? yen(d.jutaku.amount) : 'なし');
    setText('sum-city', d.city.custom ? '入力した値で計算' : '標準の値');
  }

  // --- 固定バー（SCREEN.md 1.1・D59）: 結果が出たあと、結果の数字が画面の外にあるときだけ上端に出す（../lib/screen-parts.js） ---
  var setBar = window.ScreenParts.fixbar({ waitForUser: true });

  // 入力欄から離れたときの change でも呼ばれるので、中身が同じなら描き直さない
  var saveTimer = null, lastSig = '';
  function update() {
    var sig = JSON.stringify([J.normalizeInput(state), ex]) + kyuchiSet + spouseZero;
    if (sig === lastSig) return;
    lastSig = sig;
    render();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { store.set(DRAFT, saveData()); }, 300);
  }
  function renderNow() {
    lastSig = JSON.stringify([J.normalizeInput(state), ex]) + kyuchiSet + spouseZero;
    render();
  }

  form.addEventListener('input', function (e) {
    if (!e.target.dataset.k) return;
    readField(e.target);
    updateYomi();
    updateUi();
    update();
  });
  form.addEventListener('change', function (e) {
    if (!e.target.dataset.k) return;
    readField(e.target);
    if (e.target.id === 'sp-has' && e.target.checked) $('opt-spouse').open = true;
    if (e.target.id === 'city-shitei' || e.target.id === 'city-custom') {
      state = J.normalizeInput(state);
      fillForm();
    }
    updateUi();
    update();
  });
  $('city-reset').addEventListener('click', function () {
    state.city.custom = false;
    state = J.normalizeInput(state);
    fillForm();
    update();
  });

  // --- 年末調整の計算の入力を使う ---
  $('from-nenmatsu').addEventListener('click', function () {
    var nen = store.get(NENMATSU_DRAFT, null);
    if (!nen || !nen.income) { $('nenmatsu-msg').textContent = 'この端末には、年末調整の計算の入力が保存されていません。'; return; }
    if (hasInput() && !window.confirm('今の入力内容を、年末調整の計算の入力で置き換えます（市区町村の設定はそのまま）。よろしいですか？')) return;
    // 年末調整の側で例のままの社会保険料は、保存に無い。その時は、この画面の今の社会保険料を残す
    var keep = nen.shakai === undefined ? state.shakai : null;
    state = J.fromNenmatsu(nen, state);
    delete ex.income;
    if (keep === null) delete ex.shakai; else state.shakai = keep;
    spouseZero = false;
    fillForm();
    update();
    $('nenmatsu-msg').textContent = '年末調整の計算の入力を読み込みました（給与の収入 ' + yomi(state.income) + '）。';
  });

  // --- ファイルへの書き出し・読み込み（D31） ---
  function hasInput() {
    return !blank(draftOf(state));
  }
  function fileMsg(t) { $('file-msg').textContent = t; }

  $('export').addEventListener('click', function () {
    var data = J.toExportFile(state);
    withMarks(data.data);
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    var dt = new Date();
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    a.download = J.TOOL_ID + '-backup-' + dt.getFullYear() + pad(dt.getMonth() + 1) + pad(dt.getDate()) + '.json';
    a.href = URL.createObjectURL(blob);
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    fileMsg('書き出しました（' + a.download + '）。年収や家族の情報が入っているので、取り扱いにご注意ください。');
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
      var res = J.fromExportFile(obj);
      if (!res.ok) { fileMsg(res.message); return; }
      if (hasInput() && !window.confirm('今の入力内容を、ファイルの内容で置き換えます。よろしいですか？')) { fileMsg('読み込みをやめました。'); return; }
      state = res.data;
      ex = {};
      kyuchiSet = kyuchiChosen(obj.data);
      spouseZero = zeroOf(obj.data);
      fillForm();
      update();
      fileMsg('読み込みました（' + f.name + '）。');
    };
    reader.onerror = function () { fileMsg('ファイルを読み込めませんでした。'); };
    reader.readAsText(f);
  });

  // 保存を消すのは全ツール共通の「保存したデータをすべて削除」ボタン（../reset-storage.js）

  // --- 制度の確認日（一定期間たったら注意） ---
  (function () {
    var c = JV.CHECKED.split('-');
    $('asof-date').textContent = c[0] + '年' + (+c[1]) + '月' + (+c[2]) + '日';
    if ($('about-checked')) $('about-checked').textContent = $('asof-date').textContent;   // 「この道具について」の確認日も同じ値（HTML の値は控え）
    var now = new Date();
    var months = (now.getFullYear() - c[0]) * 12 + (now.getMonth() + 1 - c[1]);
    if (months >= JV.STALE_MONTHS) {
      $('asof').classList.add('is-stale');
      $('asof').appendChild(document.createTextNode('。確認日から1年以上たっています。制度が変わっていないか、お住まいの市区町村の最新の案内をご確認ください'));
    }
  })();

  fillForm();
  renderNow();
  document.documentElement.classList.remove('js-loading');
})();
