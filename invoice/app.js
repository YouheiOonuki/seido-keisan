// ===========================
// 2割特例の終了後の消費税（3割特例・簡易課税・本則課税の比較）— 画面の制御
// 計算は ../lib/invoice.js（純粋関数）、制度の値は ../lib/invoice-values.js にだけ置く
// ===========================
(function () {
  'use strict';

  var I = window.Invoice;
  var V = window.InvoiceValues;
  var S = window.ScreenParts;

  // --- ブラウザへの保存（README「ツールを追加するとき」12） ---
  // キーは必ず "seido-keisan_" で始める。全ツールが同じオリジンで localStorage を共有しているため
  var KEY_PREFIX = 'seido-keisan_';
  var DRAFT = 'invoice_draft';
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
  var page = document.querySelector('main');
  var saved = store.get(DRAFT, null) || {};
  if (blank(saved)) saved = {};
  var state = I.normalizeInput(saved);
  var V3 = window.ScreenV3;
  var setBar = S.fixbar({ waitForUser: true });

  // --- 開いた時の例（SCREEN 1.1「v3 の頁」、D2024・D2036）: 保存に無い必須の欄は例の値を入れて開く。保存に在る欄は人が触った値 ---
  // ex は人が触っていない例の欄。画面に印を出し、端末には保存しない
  var EXAMPLE = { uriage: 7700000, kubun: 5, shiire: 3300000 };
  var ex = {};
  Object.keys(EXAMPLE).forEach(function (k) { if (saved[k] === undefined) { ex[k] = true; state[k] = EXAMPLE[k]; } });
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
  function jpDate(iso) { var p = iso.split('-'); return (+p[0]) + '年' + (+p[1]) + '月' + (+p[2]) + '日'; }
  // 納付税額の表示（マイナスは還付）
  function amt(total) { return total < 0 ? '還付 ' + yen(-total) : yen(total); }
  function shortName(x) { return x.name.replace(/（.*/, ''); }

  function fields() { return page.querySelectorAll('[data-k]'); }
  function fillForm() {
    fields().forEach(function (el) {
      var v = state[el.dataset.k];
      el.value = v === undefined || v === null ? '' : String(v);
    });
    updateYomi();
    updateUi();
  }
  function readField(el) { state[el.dataset.k] = el.value; delete ex[el.dataset.k]; }
  function updateYomi() {
    page.querySelectorAll('output.yomi').forEach(function (o) {
      var input = $(o.getAttribute('for'));
      o.textContent = input && input.value ? '（' + yomi(Number(input.value)) + '）' : '';
    });
  }
  function updateUi() {
    var d = I.normalizeInput(state);
    // 飲食料品: 税率が年の途中で変わる年（2027年・2029年）だけ、1〜3月の割合を出す
    var rates = I.shokuSegments(d.year);
    $('shokuQ1-row').hidden = rates.length !== 2;
    $('shokuQ1-hint').textContent = rates[0].pct + '%の期間。空欄は' + I.SHOKU_Q1_DEFAULT + '%（12か月のうち3か月）。';
    var shoku = [d.shokuUri ? '売上 ' + yen(d.shokuUri) : '', d.shokuShi || d.shokuNoinv ? '仕入れ ' + yen((d.shokuShi || 0) + (d.shokuNoinv || 0)) : ''].filter(Boolean);
    S.setText('st-shoku', shoku.length ? shoku.join('・') : 'なし');
    var segs = I.keikaSegments(d.year);
    $('late-row').hidden = segs.length !== 2;
    $('noinv-hint').textContent = segs.length === 2
      ? '免税事業者などから。1〜9月は70%、10〜12月は50%だけ控除。'
      : '免税事業者などから。本則課税で' + (segs[0] ? segs[0].pct : 0) + '%だけ控除。';
    S.setText('st-henkan', d.henkan ? yen(d.henkan) : 'なし');
  }

  // --- 結果の表示 ---
  // 条件の 1 行に名前の出ない欄のまとまり（ScreenV3.others）: インボイスのない仕入れ、2年前の売上、飲食料品の仕入れ、返品・値引き
  var MORE = [['noinv', 'noinvLate'], ['kijun'], ['shokuShi', 'shokuNoinv', 'shokuQ1'], ['henkan']];
  function render() {
    var r = I.calc(state), d = r.input;
    var keys = Object.keys(EXAMPLE), exs = keys.filter(function (k) { return ex[k]; }), all = exs.length === keys.length;
    keys.forEach(function (k) { V3.example(k, !!ex[k]); });
    var msgs = $('r-msgs');
    msgs.textContent = '';
    function msg(t) { var li = document.createElement('li'); li.textContent = t; msgs.appendChild(li); }
    function nextText(pre, b, post) { $('next').hidden = !b; $('next-pre').textContent = pre; $('next-yen').textContent = b; $('next-post').textContent = post; }

    ['rows', 'hikaku', 'todoke', 'steps-box'].forEach(function (id) { $(id).hidden = !r.ready; });
    if (!r.ready) {
      $('r-cond').textContent = '';
      $('r-lead').textContent = '課税売上を入力すると計算します';
      V3.num('r-big', '—', '円');
      $('r-detail').hidden = true;
      nextText('', '', '');
      setBar('');
      return;
    }

    var m = r.methods, best = r.best ? m[r.best] : null;
    $('name-kani').textContent = m.kani.name.replace('（', '\u200b（').replace(' ', '\u00a0');   // 括弧の前でだけ折る
    $('s-niwari').hidden = $('dt-niwari').hidden = $('row-niwari').hidden = !m.niwari.eligible10;
    ['sanwari', 'kani', 'honsoku', 'niwari'].forEach(function (k) {
      var x = m[k], off = !x.available && !x.reference;
      var noShiire = k === 'honsoku' && !x.shiireEntered;
      $('t-' + k).textContent = $('s-' + k).textContent = off ? '使えない' : noShiire ? '仕入れが未入力' : amt(x.r.total);
      var diff = best && !off && !noShiire ? x.r.total - best.r.total : null;
      $('d-' + k).textContent = diff === null ? '' : diff === 0 ? 'いちばん少ない' : (diff > 0 ? '+' : '−') + yen(Math.abs(diff));
      if ($('why-' + k)) $('why-' + k).textContent = off ? x.why.replace(/[がは]/g, '$&\u200b') : '';
      $('row-' + k).classList.toggle('is-best', k === r.best || r.ties.indexOf(k) >= 0);
      $('row-' + k).classList.toggle('is-off', off);
    });

    // 面: 使った条件と、いちばん少ない額と、その方式。還付の時は額を正の数で出し、何の額かを替える
    var refund = !!best && best.r.total < 0;
    $('rows').hidden = !best;
    $('r-cond').textContent = !best ? '' : (all ? '例:\u00a0' : exs.length ? '一部は例:\u00a0' : '') + [
      d.uriage ? '売上' + yomi(d.uriage) : '', d.shokuUri ? '飲食料品の売上' + yomi(d.shokuUri) : '', d.shiire ? '仕入れ' + yomi(d.shiire) : ''].filter(Boolean).join('・') +
      V3.others(d, I.normalizeInput({}), MORE, function (x) { var y = I.calc(x); return y.ready && y.best ? [y.best, y.methods[y.best].r.total] : null; }) + 'なら、';
    $('r-lead').textContent = !best ? '仕入れ・経費を入力すると計算します' : refund ? '還付される額' : (r.best === 'honsoku' ? '' : '第' + d.kubun + '種で、') + 'いちばん少ない納付税額';
    V3.num('r-big', best ? Math.abs(best.r.total).toLocaleString('ja-JP') : '—', '円');
    $('result-main').classList.toggle('is-xl', $('r-big').textContent.length > 12);   // 10 億円以上は字を縮める（style.css）
    $('r-detail').hidden = !best;
    if (best) $('r-detail').textContent = [best].concat(r.ties.map(function (k) { return m[k]; })).map(shortName).join('・') + '（' + r.yearLabel + '）';
    var up = m.niwari.eligible10 && best ? best.r.total - m.niwari.r.total : null;
    nextText('2割特例のときより、', up > 0 ? '年\u00a0' + yen(up) : '', '増える。');

    if (up !== null && up <= 0) msg('同じ売上なら、2割特例（令和8年分まで）と比べて増えません。');
    if (!m.honsoku.shiireEntered) msg('本則課税は、仕入れ・経費を入力すると比べます。');
    if (m.honsoku.r.refund) msg('本則課税では仕入れの税額が売上の税額より多く、還付になります。簡易課税・3割特例では還付はありません。');

    // 簡易課税の届出の期限
    var dl = I.kaniDeadline(d.year);
    $('t-tokurei').textContent = jpDate(dl.tokurei) + 'まで';
    $('t-normal').textContent = jpDate(dl.normal) + 'まで';
    var yame = d.shokuUri ? I.shokuYameDeadline(d.year) : null;
    $('r-deadline').textContent = r.yearLabel + 'から簡易課税にする時に提出するのは「消費税簡易課税制度選択届出書」。簡易課税は2年間続けます。' + (yame
      ? '飲食料品を売る人は、' + r.yearLabel + 'に限り2年たたなくてもやめられ、「消費税簡易課税制度選択不適用届出書」を' + jpDate(yame) + 'までに出します。' : '');

    // 途中の計算（方式ごと）
    var box = $('steps');
    box.textContent = '';
    ['sanwari', 'kani', 'honsoku', 'niwari'].forEach(function (k) {
      var x = m[k];
      if ((!x.available && !x.reference) || (k === 'niwari' && !x.eligible10)) return;
      var h = document.createElement('h3'); h.textContent = x.name; box.appendChild(h);
      var t = document.createElement('table'); t.className = 'steps';
      var tb = document.createElement('tbody');
      x.steps.forEach(function (s) {
        var tr = document.createElement('tr');
        if (s.cls) tr.className = s.cls;
        var th = document.createElement('th'); th.scope = 'row'; th.textContent = s.label;
        if (s.rule) { var rule = document.createElement('span'); rule.className = 'rule'; rule.textContent = s.rule; th.appendChild(rule); }
        var td = document.createElement('td'); td.textContent = yen(s.amount);
        tr.appendChild(th); tr.appendChild(td); tb.appendChild(tr);
      });
      t.appendChild(tb); box.appendChild(t);
    });

    setBar(best ? shortName(best) + ' ' + amt(best.r.total) : '');
    if (!all) window.yzUsed?.();
  }

  // 中身が同じなら描き直さない。保存は 300ms まとめる
  var saveTimer = null, lastSig = '';
  function update() {
    var sig = JSON.stringify([I.normalizeInput(state), ex]);
    if (sig === lastSig) return;
    lastSig = sig;
    render();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { store.set(DRAFT, draftOf(state)); }, 300);
  }

  page.addEventListener('input', function (e) {
    if (!e.target.dataset || !e.target.dataset.k) return;
    readField(e.target); updateYomi(); updateUi(); update();
  });
  page.addEventListener('change', function (e) {
    if (!e.target.dataset || !e.target.dataset.k) return;
    readField(e.target); updateUi(); update();
  });

  // --- ファイルへの書き出し・読み込み（D31） ---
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
    fileMsg('書き出しました（' + a.download + '）。売上が入っているので、取り扱いにご注意ください。');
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
      if (!blank(draftOf(state)) && !window.confirm('今の入力内容を、ファイルの内容で置き換えます。よろしいですか？')) { fileMsg('読み込みをやめました。'); return; }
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

  // --- 制度の確認日（一定期間たったら注意） ---
  (function () {
    var c = V.CHECKED.split('-');
    $('asof-date').textContent = c[0] + '年' + (+c[1]) + '月' + (+c[2]) + '日';
    if ($('about-checked')) $('about-checked').textContent = $('asof-date').textContent;   // 「この道具について」の確認日も同じ値（HTML の値は控え）
    var now = new Date();
    var months = (now.getFullYear() - c[0]) * 12 + (now.getMonth() + 1 - c[1]);
    if (months >= V.STALE_MONTHS) {
      $('asof').classList.add('is-stale');
      $('asof').appendChild(document.createTextNode('。確認日から時間がたっています。最新の制度は国税庁の案内をご確認ください'));
    }
  })();

  fillForm();
  if ($('st-shoku').textContent !== 'なし') $('d-shoku').open = true;   // 保存した飲食料品の入力があれば開いておく
  render();
  document.documentElement.classList.remove('js-loading');
})();
