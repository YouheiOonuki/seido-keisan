// ===========================
// 源泉徴収票の見方と手取り — 画面の制御
// 計算は ../lib/gensen.js（純粋関数。控除・上限の式は nenmatsu.js・juminzei.js）。ここは入力・表示・保存だけ
// ===========================
(function () {
  'use strict';

  var G = window.Gensen;
  var TAX = window.TaxValues;
  var V3 = window.ScreenV3;

  // キーは必ず "seido-keisan_" で始める（全ツールが同じオリジンで localStorage を共有）
  var KEY = 'seido-keisan_gensen_draft';
  var store = {
    get: function (fallback) {
      try { var v = localStorage.getItem(KEY); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
    },
    set: function (value) { try { localStorage.setItem(KEY, JSON.stringify(value)); } catch (e) { /* 保存できなくても続ける */ } },
  };

  var $ = function (id) { return document.getElementById(id); };
  var page = document.querySelector('main');
  var saved = store.get(null) || {};
  if (blank(saved)) saved = {};
  var state = G.normalizeInput(saved);
  var setBar = window.ScreenParts.fixbar({ waitForUser: true });

  // --- 開いた時の例（SCREEN 1.1「v3 の頁」、D2024・D2036）: 保存に無い必須の欄は例の値を入れて開く。保存に在る欄は人が触った値 ---
  // ex は人が触っていない例の欄。画面に印を出し、端末には保存しない
  // 値は国税庁の源泉徴収票の記載例 2 の 3 つの欄（① 支払金額・④ 源泉徴収税額・⑤ 社会保険料等の金額）
  var EXAMPLE = { shiharai: 5870000, gensen: 82500, shakai: 836110 };
  var ex = {};
  Object.keys(EXAMPLE).forEach(function (k) { if (saved[k] === undefined) { ex[k] = true; state[k] = EXAMPLE[k]; } });
  function draftOf(s) {
    var d = G.normalizeInput(s);
    Object.keys(ex).forEach(function (k) { delete d[k]; });
    return d;
  }
  function blank(d) { return JSON.stringify(G.normalizeInput(d)) === JSON.stringify(G.normalizeInput({})); }

  var COUNT_KEYS = { tokutei: 1, rojin: 1, rojinDokyo: 1, other: 1, u16: 1, tokushin: 1, shogaiTokubetsu: 1, shogaiDokyo: 1, shogaiIppan: 1 };

  function yen(n) { return Math.round(n).toLocaleString('ja-JP') + '円'; }
  function yomi(n) {
    n = Number(n) || 0;
    if (n < 10000) return n ? n.toLocaleString('ja-JP') + '円' : '';
    var m = Math.floor(n / 10000), r = n % 10000;
    return m.toLocaleString('ja-JP') + '万' + (r ? r.toLocaleString('ja-JP') : '') + '円';
  }

  function fields() { return page.querySelectorAll('[data-k]'); }
  function fillForm() {
    fields().forEach(function (el) {
      var v = state[el.dataset.k];
      if (el.type === 'checkbox') el.checked = !!v;
      else if (COUNT_KEYS[el.dataset.k]) el.value = v ? String(v) : '';
      else el.value = v === undefined || v === null ? '' : String(v);
    });
    updateYomi();
  }
  function updateYomi() {
    page.querySelectorAll('output.yomi').forEach(function (o) {
      var input = $(o.getAttribute('for'));
      o.textContent = input && input.value ? '（' + yomi(Number(input.value)) + '）' : '';
    });
  }

  function row(tb, label, value, cls) {
    var tr = document.createElement('tr');
    if (cls) tr.className = cls;
    var th = document.createElement('th'); th.scope = 'row'; th.textContent = label;
    var td = document.createElement('td'); td.textContent = value;
    tr.appendChild(th); tr.appendChild(td); tb.appendChild(tr);
  }
  // 次の 1 文（SCREEN 1.1、D2023）: 年収と手取りの差
  function nextLine(r) { return r.nenshu > r.tedori ? ['税と社会保険料で、', '年 ', yen(r.nenshu - r.tedori), ' 引かれている。'] : null; }

  function render() {
    var r = G.calc(state), d = r.input;
    var exs = Object.keys(ex), all = exs.length === Object.keys(EXAMPLE).length;
    Object.keys(EXAMPLE).forEach(function (k) { V3.example(k, !!ex[k]); });
    updateSummaries(d);
    var tb = $('steps').tBodies[0];
    tb.textContent = '';
    var fu = $('furusato');
    $('check-wrap').hidden = true;
    $('rows').hidden = r.empty;
    $('steps-box').hidden = r.empty;
    var next = r.empty ? null : nextLine(r);
    $('next').hidden = !next;
    ['next-if', 'next-pre', 'next-yen', 'next-post'].forEach(function (id, i) { $(id).textContent = next ? next[i] : ''; });
    if (r.empty) {
      $('r-cond').textContent = '';
      $('r-lead').textContent = '支払金額を入れると計算します';
      V3.num('r-big', '—', '円');
      fu.textContent = '—'; fu.classList.add('is-note');
      setBar('');
      return;
    }
    // 面の 1 行: 写した欄と、数字が何の額か。例のままの欄が在れば頭に「例:」「一部は例:」（D2036）
    $('r-cond').textContent = (all ? '例:\u00a0' : exs.length ? '一部は例:\u00a0' : '') +
      [['shiharai', '年収'], ['gensen', '源泉徴収'], ['shakai', '社会保険料']].filter(function (x) { return d[x[0]] > 0; }).map(function (x) { return x[1] + yomi(d[x[0]]); }).join('・') +
      V3.others(d, G.normalizeInput({}), [['juminMonth']], function (x) { return G.calc(x).tedori; }) + 'なら、';
    $('r-lead').textContent = '1年の手取り' + (r.juminYear === null ? '（住民税を引く前）' : '');
    V3.num('r-big', Math.round(r.tedori).toLocaleString('ja-JP'), '円');
    $('result-main').classList.toggle('is-xl', $('r-big').textContent.length > 12);   // 10 億円以上は字を縮める（style.css）
    $('dt-tax').textContent = d.mitei ? '所得税（④。確定申告で精算）' : '所得税（④）';
    $('g-tax').textContent = d.gensen === null ? '—' : yen(d.gensen);
    $('g-shakai').textContent = d.shakai === null ? '—' : yen(d.shakai);
    $('g-jumin').textContent = r.juminYear === null ? '入れていない' : yen(r.juminYear);
    $('g-rate').textContent = r.nenshu ? Math.round(r.tedori / r.nenshu * 1000) / 10 + '%' : '—';

    row(tb, '年収（額面）＝ ① 支払金額', yen(r.nenshu));
    row(tb, d.mitei ? '④ 源泉徴収税額（確定申告で精算）' : '④ 所得税（1年。復興特別所得税を含む）', d.gensen === null ? '—' : yen(d.gensen));
    row(tb, '⑤ 社会保険料等', d.shakai === null ? '—' : yen(d.shakai));
    row(tb, '住民税（月額 × 12）', r.juminYear === null ? '入れていない' : yen(r.juminYear), r.juminYear === null ? 'is-sub' : '');
    row(tb, '手取りの目安', yen(r.tedori), 'is-key');
    if (r.taxable !== null) {
      row(tb, '課税される所得（② − ③）', yen(r.taxable), 'is-sub');
      row(tb, '所得税の税率', r.rate + '%', 'is-sub');
    }

    if (r.furusato) {
      fu.textContent = r.furusato.year + '中の寄附で ' + yen(r.furusato.limit) + ' まで（' + r.furusato.nendo + 'の住民税で計算した目安）';
      fu.classList.remove('is-note');
    } else {
      fu.textContent = r.check.message || '—';
      fu.classList.add('is-note');
    }
    if (r.check.rows.length) {
      var cb = $('check').tBodies[0];
      cb.textContent = '';
      r.check.rows.forEach(function (x) {
        var tr = document.createElement('tr');
        var th = document.createElement('th'); th.scope = 'row'; th.textContent = x.label;
        var a = document.createElement('td'); a.textContent = yen(x.hyo);
        var b = document.createElement('td'); b.textContent = yen(x.calc) + (x.hyo === x.calc ? '（一致）' : '');
        tr.appendChild(th); tr.appendChild(a); tr.appendChild(b); cb.appendChild(tr);
      });
      $('check-wrap').hidden = false;
    }

    setBar((r.juminYear === null ? '住民税前 ' : '1年の手取り ') + yen(r.tedori));
    window.yzUsed?.();
  }

  // --- 「くわしく入れる」の summary に今の状態を出す（SCREEN.md 1.1 の 4） ---
  var UCHI = Object.keys(G.normalizeInput({})).filter(function (k) { return ['shiharai', 'kyuyoGo', 'kojoGoukei', 'gensen', 'shakai', 'juminMonth', 'mitei', 'blank'].indexOf(k) < 0; });
  function updateSummaries(d) {
    var zero = G.normalizeInput({}), setText = window.ScreenParts.setText;
    setText('sum-jumin', d.juminMonth === null ? '入力なし' : yen(d.juminMonth));
    setText('sum-ue', [d.kyuyoGo !== null || d.kojoGoukei !== null ? '入力あり' : '', d.mitei ? '年末調整をしていない' : ''].filter(Boolean).join('・') || '入力なし');
    setText('sum-uchiwake', d.blank ? 'どれも空欄' : UCHI.some(function (k) { return d[k] !== zero[k]; }) ? '入力あり' : '入力なし');
  }

  var saveTimer = null;
  function onInput(e) {
    var el = e.target;
    if (!el.dataset || !el.dataset.k) return;
    delete ex[el.dataset.k];
    state[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value;
    state = G.normalizeInput(state);
    updateYomi();
    render();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { store.set(draftOf(state)); }, 300);
  }
  page.addEventListener('input', onInput);
  page.addEventListener('change', onInput);

  // --- ファイルへの書き出し・読み込み（D31） ---
  function fileMsg(t) { $('file-msg').textContent = t; }
  $('export').addEventListener('click', function () {
    var blob = new Blob([JSON.stringify(G.toExportFile(state), null, 2)], { type: 'application/json' });
    var a = document.createElement('a'), dt = new Date();
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    a.download = G.TOOL_ID + '-backup-' + dt.getFullYear() + pad(dt.getMonth() + 1) + pad(dt.getDate()) + '.json';
    a.href = URL.createObjectURL(blob);
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    fileMsg('書き出しました（' + a.download + '）。');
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
      var res = G.fromExportFile(obj);
      if (!res.ok) { fileMsg(res.message); return; }
      if (!blank(draftOf(state)) && !window.confirm('今の入力内容を、ファイルの内容で置き換えます。よろしいですか？')) { fileMsg('読み込みをやめました。'); return; }
      state = res.data;
      ex = {};
      fillForm();
      render();
      store.set(draftOf(state));
      fileMsg('読み込みました（' + f.name + '）。');
    };
    reader.onerror = function () { fileMsg('ファイルを読み込めませんでした。'); };
    reader.readAsText(f);
  });

  // --- 制度の確認日（一定期間たったら注意） ---
  (function () {
    var c = G.CHECKED.split('-');
    $('asof-date').textContent = c[0] + '年' + (+c[1]) + '月' + (+c[2]) + '日';
    var now = new Date();
    if ((now.getFullYear() - c[0]) * 12 + (now.getMonth() + 1 - c[1]) >= TAX.STALE_MONTHS) {
      $('asof').classList.add('is-stale');
      $('asof').appendChild(document.createTextNode('。確認日から時間がたっています。最新の制度は国税庁の案内をご確認ください'));
    }
  })();

  fillForm();
  render();
  document.documentElement.classList.remove('js-loading');
})();
