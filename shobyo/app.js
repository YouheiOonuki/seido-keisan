// ===========================
// 傷病手当金の計算 — 画面の制御
// 計算は ../lib/shobyo.js（純粋関数。1 日あたりの額は ikukyu.js の teateDaily）。ここは入力・表示・保存だけ
// ===========================
(function () {
  'use strict';

  var S = window.Shobyo;

  // キーは必ず "seido-keisan_" で始める（全ツールが同じオリジンで localStorage を共有）
  var KEY = 'seido-keisan_shobyo_draft';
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
  var state = S.normalizeInput(saved);
  var V3 = window.ScreenV3;
  var setBar = window.ScreenParts.fixbar({ waitForUser: true });

  function today() {
    var d = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function yen(n) { return Math.round(n).toLocaleString('ja-JP') + '円'; }
  function yomi(n) {
    n = Number(n) || 0;
    if (n < 10000) return n ? n.toLocaleString('ja-JP') + '円' : '';
    var m = Math.floor(n / 10000), r = n % 10000;
    return m.toLocaleString('ja-JP') + '万' + (r ? r.toLocaleString('ja-JP') : '') + '円';
  }
  // 面の条件の行は、今年の日付なら年を略す（short）
  function jpDate(s, short) { return (short && s.slice(0, 4) === today().slice(0, 4) ? '' : (+s.slice(0, 4)) + '年') + (+s.slice(5, 7)) + '月' + (+s.slice(8, 10)) + '日'; }

  // --- 開いた時の例（SCREEN 1.1「v3 の頁」、D2024・D2036）: 保存に無い必須の欄は例の値を入れて開く。保存に在る欄は人が触った値 ---
  // ex は人が触っていない例の欄。画面に印を出し、端末には保存しない
  // 休みは、支給がちょうど 30 日分になる長さ（待期 3 日 ＋ 30 日）で、開いた日まで。片方の日だけ触った時は、もう片方の例を同じ長さで合わせる
  var EXAMPLE = { hyojun: 300000, from: '', to: '' };
  var EXAMPLE_DAYS = S.TAIKI + S.MONTH_DAYS;
  var ex = {};
  Object.keys(EXAMPLE).forEach(function (k) { if (saved[k] === undefined) ex[k] = true; });
  if (ex.hyojun) state.hyojun = EXAMPLE.hyojun;
  exampleDates();
  function shift(s, n) { return new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10); }
  function exampleDates() {
    if (ex.to) state.to = !ex.from && state.from ? shift(state.from, EXAMPLE_DAYS - 1) : today();
    if (ex.from) state.from = shift(state.to || today(), 1 - EXAMPLE_DAYS);
  }
  function draftOf(s) {
    var d = S.normalizeInput(s);
    Object.keys(ex).forEach(function (k) { delete d[k]; });
    return d;
  }
  function blank(d) { return JSON.stringify(S.normalizeInput(d)) === JSON.stringify(S.normalizeInput({})); }

  function fillForm() {
    page.querySelectorAll('[data-k]').forEach(function (el) {
      var v = state[el.dataset.k];
      el.value = v === undefined || v === null ? '' : String(v);
    });
    buildMonths();
    updateYomi();
  }
  function updateYomi() {
    page.querySelectorAll('output.yomi').forEach(function (o) {
      var input = $(o.getAttribute('for'));
      o.textContent = input && input.value ? '（' + yomi(Number(input.value)) + '）' : '';
    });
  }

  // 月ごとの欄（古い月から）。0 番が支給開始日の月
  var monthsKey = '';
  function buildMonths() {
    var r = S.calc(state, today());
    var key = r.months.map(function (m) { return m.label; }).join();
    if (key === monthsKey) return;
    monthsKey = key;
    var box = $('by-month');
    box.textContent = '';
    r.months.forEach(function (m, j) {
      var i = r.months.length - 1 - j;
      var f = document.createElement('div');
      var lab = document.createElement('label'); lab.htmlFor = 'm' + i; lab.textContent = m.label;
      var inp = document.createElement('input');
      inp.type = 'number'; inp.id = 'm' + i; inp.dataset.m = String(i); inp.inputMode = 'numeric'; inp.min = '0'; inp.step = '1';
      inp.placeholder = state.hyojun === null ? '' : String(state.hyojun);
      inp.value = state.byMonth[i] === null ? '' : String(state.byMonth[i]);
      f.appendChild(lab); f.appendChild(inp); box.appendChild(f);
    });
  }

  function row(tb, label, value, cls) {
    var tr = document.createElement('tr');
    if (cls) tr.className = cls;
    var th = document.createElement('th'); th.scope = 'row'; th.textContent = label;
    var td = document.createElement('td'); td.textContent = value;
    tr.appendChild(th); tr.appendChild(td); tb.appendChild(tr);
  }
  function show(id, text) { $('dt-' + id).hidden = $('s-' + id).hidden = !text; $('s-' + id).textContent = text || ''; }
  function render() {
    var r = S.calc(state, today()), d = r.input;
    var keys = Object.keys(EXAMPLE), exs = keys.filter(function (k) { return ex[k]; }), all = exs.length === keys.length;
    keys.forEach(function (k) { V3.example(k, !!ex[k]); });
    $('sum-months').textContent = r.under12 ? d.months + 'か月' : '12か月以上';
    $('sum-by').textContent = d.byMonth.some(function (v) { return v !== null; }) ? '入力あり' : 'なし';
    $('sum-kyuyo').textContent = d.kyuyo === null ? 'なし' : '1日 ' + yen(d.kyuyo);
    var tb = $('steps').tBodies[0];
    tb.textContent = '';
    row(tb, r.startAssumed ? '支給開始日（休み始めた日が空なので今日）' : '支給開始日（待期3日の次の日）', jpDate(r.start), 'is-sub');
    $('rows').hidden = r.empty;
    var next = !r.empty && r.perDay > 0 && r.paidDays !== 0;
    $('next').hidden = !next;
    ['1日あたり\u00a0', next ? yen(r.perDay) : '', '。'].forEach(function (t, i) { $(['next-pre', 'next-yen', 'next-post'][i]).textContent = next ? t : ''; });
    if (r.empty) {
      $('r-cond').textContent = '';
      $('r-lead').textContent = '標準報酬月額を入れると計算します';
      V3.num('r-big', '—', '円');
      $('r-detail').hidden = true;
      setBar('');
      return;
    }
    var hy = r.months.map(function (m) { return m.hyojun; });
    var same = hy.every(function (v) { return v === hy[0]; });
    row(tb, (same ? '標準報酬月額' : '標準報酬月額の平均（' + r.months.length + 'か月）') + (ex.hyojun ? '（例の金額）' : ''), yen(r.avg));
    row(tb, '÷30（10円未満四捨五入）', yen(r.per30));
    if (r.under12) row(tb, '全被保険者の平均 ' + yen(r.cap) + ' ÷30', yen(r.capPer30), 'is-sub');
    row(tb, '1日あたり（× 2/3）', yen(r.daily), 'is-key');
    if (d.kyuyo !== null) row(tb, '給与との差額（1日あたり）', yen(r.perDay));
    if (r.days !== null) {
      row(tb, '休んだ日数', r.days + '日', 'is-sub');
      row(tb, '待期', Math.min(S.TAIKI, r.days) + '日', 'is-sub');
      row(tb, '支給される日数', r.paidDays + '日');
      row(tb, '支給額', yen(r.total), 'is-key');
    }
    row(tb, S.MONTH_DAYS + '日分', yen(r.month));
    if (r.end) row(tb, '休み続けた時の最後の日（支給開始から1年6か月）', jpDate(r.end));

    // 面: 使った条件と、数字が何の額か。例のままの欄が在れば頭に「例:」「一部は例:」（D2036）。日付が足りない時は 30 日分の額
    // graded: 入れた額が等級の額でなく、等級に直した額で計算している
    var graded = same && d.hyojun !== null && d.hyojun !== r.avg && d.byMonth.every(function (v) { return v === null; });
    var full = r.total !== null, period = full ? jpDate(d.from, true) + '〜' + jpDate(d.to, true) + 'の休み' : d.from ? jpDate(d.from, true) + 'からの休み' : '';
    $('r-cond').textContent = (all ? '例:\u00a0' : exs.length ? '一部は例:\u00a0' : '') + [period, '標準報酬月額' + (same ? '' : 'の平均') + yomi(Math.round(r.avg)) + (graded ? '（等級）' : '')].filter(Boolean).join('・') +
      V3.others(d, S.normalizeInput({}), [['months'], ['kyuyo']], function (x) { var y = S.calc(x, today()); return y.total !== null ? y.total : y.month; }) + 'なら、';
    $('r-lead').textContent = full ? '傷病手当金、合計' : '傷病手当金、' + S.MONTH_DAYS + '日分';
    V3.num('r-big', (full ? r.total : r.month).toLocaleString('ja-JP'), '円');
    var detail = !full && d.from && d.to ? '休んだ最後の日が、休み始めた日より前です。' : full && r.paidDays === 0 ? '待期の3日のうちなので、支給はありません。'
      : d.kyuyo === null ? '' : r.perDay === 0 ? '給与が1日あたりの額以上なので、支給はありません。' : '休んだ日の給与を引いた差額。';
    $('r-detail').textContent = detail;
    $('r-detail').hidden = !detail;
    show('start', d.from ? jpDate(r.start) : '');
    show('days', full ? r.paidDays + '日' : '');
    show('month', full && r.month !== r.total ? yen(r.month) : '');   // 大きい数字と同じ額は並べない
    show('end', r.end ? jpDate(r.end) : '');
    $('rows').hidden = !full && !d.from;
    setBar('傷病手当金 ' + yen(full ? r.total : r.month) + (full ? '' : '（' + S.MONTH_DAYS + '日分）'));
    if (!all) window.yzUsed?.();
  }

  var saveTimer = null;
  function onInput(e) {
    var el = e.target;
    if (el.dataset && el.dataset.k) {
      state[el.dataset.k] = el.value;
      delete ex[el.dataset.k];
    }
    else if (el.dataset && el.dataset.m) state.byMonth[+el.dataset.m] = el.value;
    else return;
    state = S.normalizeInput(state);
    if (ex.from || ex.to) {
      exampleDates();
      ['from', 'to'].forEach(function (k) { if (ex[k]) $(k).value = state[k]; });
    }
    updateYomi();
    buildMonths();
    if (el.id === 'hyojun') page.querySelectorAll('[data-m]').forEach(function (m) { m.placeholder = el.value; });
    render();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { store.set(draftOf(state)); }, 300);
  }
  page.addEventListener('input', onInput);
  page.addEventListener('change', onInput);

  // --- ファイルへの書き出し・読み込み（D31） ---
  function fileMsg(t) { $('file-msg').textContent = t; }
  $('export').addEventListener('click', function () {
    var blob = new Blob([JSON.stringify(S.toExportFile(state), null, 2)], { type: 'application/json' });
    var a = document.createElement('a'), dt = new Date();
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    a.download = S.TOOL_ID + '-backup-' + dt.getFullYear() + pad(dt.getMonth() + 1) + pad(dt.getDate()) + '.json';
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
      var res = S.fromExportFile(obj);
      if (!res.ok) { fileMsg(res.message); return; }
      if (!blank(draftOf(state)) && !window.confirm('今の入力内容を、ファイルの内容で置き換えます。よろしいですか？')) { fileMsg('読み込みをやめました。'); return; }
      state = res.data;
      ex = {};
      monthsKey = '';
      fillForm();
      render();
      store.set(state);
      fileMsg('読み込みました（' + f.name + '）。');
    };
    reader.onerror = function () { fileMsg('ファイルを読み込めませんでした。'); };
    reader.readAsText(f);
  });

  // --- 制度の確認日（一定期間たったら注意） ---
  (function () {
    var c = S.CHECKED.split('-');
    $('asof-date').textContent = c[0] + '年' + (+c[1]) + '月' + (+c[2]) + '日';
    var now = new Date();
    if ((now.getFullYear() - c[0]) * 12 + (now.getMonth() + 1 - c[1]) >= S.STALE_MONTHS) {
      $('asof').classList.add('is-stale');
      $('asof').appendChild(document.createTextNode('。確認日から時間がたっています。最新の制度は協会けんぽの案内をご確認ください'));
    }
  })();

  fillForm();
  render();
  document.documentElement.classList.remove('js-loading');
})();
