// ===========================
// 医療費控除の計算（令和8年分）— 画面の制御
// 計算は ../lib/iryohi.js（純粋関数）、制度の値は ../lib/iryohi-values.js にだけ置く
// ===========================
(function () {
  'use strict';

  var I = window.Iryohi;
  var V = window.IryohiValues;

  // --- ブラウザへの保存（README「ツールを追加するとき」12） ---
  // キーは必ず "seido-keisan_" で始める。全ツールが同じオリジンで localStorage を共有しているため
  var KEY_PREFIX = 'seido-keisan_';
  var DRAFT = 'iryohi_draft';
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
  var page = document.querySelector('main');
  var saved = store.get(DRAFT, null) || {};
  if (blank(saved)) saved = {};
  var state = I.normalizeInput(saved);
  var V3 = window.ScreenV3;
  var setBar = window.ScreenParts.fixbar({ waitForUser: true });


  // --- 開いた時の例（SCREEN 1.1「v3 の頁」、D2024・D2036）: 保存に無い必須の欄は例の値を入れて開く。保存に在る欄は人が触った値 ---
  // ex は人が触っていない例の欄。画面に印を出し、端末には保存しない
  // 値は入力欄の placeholder の例と同じ。所得控除の合計は「くわしく」の中の欄だが、答えに要るので例を持つ。総所得金額等の例は、その入れ方を選んだ時だけ使う
  var EXAMPLE = { hiyo: 300000, income: 5000000, shotoku: 3500000, kojo: 1800000 };
  var ex = {};
  Object.keys(EXAMPLE).forEach(function (k) { if (saved[k] === undefined) { ex[k] = true; state[k] = EXAMPLE[k]; } });
  if (I.normalizeInput(saved).shakai !== null) dropKojo();   // 社会保険料から見積もる人には、所得控除の例を使わない
  // 何も入れていない人には、2 人目にも例を入れて、どちらの名前で申告すると多いかから開く（D2053）。医療費・所得・控除か 2 人目の欄を触ったら外して、その人の値だけの答えにする
  var EXAMPLE2 = { 'p2.income': 1800000, 'p2.kojo': 1300000 };
  if (blank(saved)) Object.keys(EXAMPLE2).forEach(function (k) { ex[k] = true; setPath(state, k, EXAMPLE2[k]); });
  function id2(k) { return k.replace('.', '-'); }
  function dropSecond() {
    Object.keys(EXAMPLE2).forEach(function (k) { if (ex[k]) { delete ex[k]; setPath(state, k, null); $(id2(k)).value = ''; } });
  }
  function dropKojo() { if (ex.kojo) { delete ex.kojo; state.kojo = null; } }
  function draftOf(s) {
    var d = I.normalizeInput(s);
    Object.keys(ex).forEach(function (k) { if (EXAMPLE2[k]) setPath(d, k, null); else delete d[k]; });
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

  function yomi0(n) { return yomi(n) || '0円'; }

  function getPath(obj, path) { return path.split('.').reduce(function (o, k) { return o ? o[k] : undefined; }, obj); }
  function setPath(obj, path, v) {
    var ks = path.split('.'), o = obj;
    for (var i = 0; i < ks.length - 1; i++) o = o[ks[i]];
    o[ks[ks.length - 1]] = v;
  }

  // 入力欄はフォームの外（結果の後ろの details）にもあるので、main 全体から探す
  function fields() { return page.querySelectorAll('[data-k]'); }
  function fillForm() {
    fields().forEach(function (el) {
      var v = getPath(state, el.dataset.k);
      if (el.type === 'checkbox') el.checked = !!v;
      else if (el.type === 'radio') el.checked = String(v) === el.value;
      else el.value = v === undefined || v === null ? '' : String(v);
    });
    updateYomi();
    updateUi();
  }
  function readField(el) {
    if (el.type === 'radio' && !el.checked) return;
    var v = el.type === 'checkbox' ? el.checked : el.value;
    if (/^(hiyo|hoten|income|shotoku|ninzu|honnin|kojo|shakai|p2\..+)$/.test(el.dataset.k)) dropSecond();
    setPath(state, el.dataset.k, v);
    delete ex[el.dataset.k];
    if (el.dataset.k === 'shakai' && el.value !== '' && ex.kojo) { dropKojo(); $('kojo').value = ''; }
  }
  function updateYomi() {
    page.querySelectorAll('output.yomi').forEach(function (o) {
      var input = $(o.getAttribute('for'));
      o.textContent = input && input.value ? '（' + yomi(Number(input.value)) + '）' : '';
    });
  }
  function setState(id, text) { $(id).querySelector('.state').textContent = text; }
  function updateUi() {
    var d = I.normalizeInput(state);
    var kyuyo = d.mode === 'kyuyo';
    document.querySelectorAll('.mode-kyuyo').forEach(function (el) { el.hidden = !kyuyo; });
    document.querySelectorAll('.mode-shotoku').forEach(function (el) { el.hidden = kyuyo; });
    $('kojo-hint').textContent = kyuyo ? '源泉徴収票の同じ名前の欄。' : '医療費控除を入れる前の合計。';
    $('self-block').hidden = !d.self.use;
    var both = I.calcFutari(state);
    $('ninzu-field').hidden = !both.first.ninzuMatters;
    $('honnin-field').hidden = !both.first.honninMatters;
    $('p2-ninzu-field').hidden = !both.second.ninzuMatters;
    $('p2-honnin-field').hidden = !both.second.honninMatters;
    $('p2-torikumi-field').hidden = !(d.self.use && d.self.amount !== null);
    $('rate-block').hidden = d.rateMode !== 'manual';
    // details の summary に今の状態を出す（SCREEN 1.1 の 4）
    setState('d-futari', d.p2.income !== null ? (ex['p2.income'] ? '例 ' : '') + '給与 ' + yomi0(d.p2.income) : d.p2.kojo !== null ? '給与が未入力' : '入力なし');
    setState('d-self', !d.self.use ? '入力なし' : d.self.amount === null ? '購入額が未入力' : '購入額 ' + yen(d.self.amount) + (d.self.torikumi ? '' : '（取組なし）'));
    setState('d-kojo', d.kojo !== null ? (ex.kojo ? '例 ' : '') + yomi0(d.kojo) : d.shakai !== null ? '社会保険料 ' + yomi0(d.shakai) + 'で見積もる' : '入力なし');
    setState('d-mode', kyuyo ? '給与だけ' : '所得の金額');
    setState('d-rate', d.rateMode === 'manual' ? d.rate + '%（自分で選んだ）' : '課税所得から自動');
    setState('d-jumin', d.jumin ? '含める' : '含めない');
  }

  // --- 結果の表示 ---
  function notesOf(r) {
    if (!r.ready) return '';
    var note = [];
    if (r.self && r.selfOk && r.self.kojo > 0 && r.iryohi.kojo > 0) {
      var diff = Math.abs(r.self.kojo - r.iryohi.kojo);
      note.push(r.best === 'self' ? 'セルフメディケーション税制のほうが控除が ' + yen(diff) + ' 多くなります（併用はできません）。'
        : diff === 0 ? 'どちらを選んでも控除額は同じです（併用はできません）。' : '通常の医療費控除のほうが控除が ' + yen(diff) + ' 多くなります（併用はできません）。');
    }
    if (r.self && !r.selfOk) note.push('セルフメディケーション税制は、健康診断・予防接種などを受けた人だけが使えます。');
    if (r.noTax) note.push('課税所得がないので所得税は戻りません。');
    if (r.kojoEstimated) note.push('所得控除の合計は見積もりです（社会保険料＋基礎控除）。');
    return note.join(' ');
  }
  // 2 人の表（申告する人ごとの控除額・戻る額）
  function renderFutari(both, jumin) {
    var people = [both.first, both.second];
    var tb = $('futari-table').tBodies[0];
    tb.textContent = '';
    var row = function (label, get, cls) {
      var tr = document.createElement('tr');
      var th = document.createElement('th'); th.scope = 'row'; th.textContent = label; tr.appendChild(th);
      people.forEach(function (p, i) {
        var td = document.createElement('td'); td.textContent = get(p);
        if (cls && both.best === i + 1) td.className = cls;
        tr.appendChild(td);
      });
      tb.appendChild(tr);
    };
    row('医療費控除額', function (p) { return yen(p.iryohi.kojo); });
    if (both.first.self) row('セルフメディケーション税制の控除額', function (p) { return p.selfOk ? yen(p.self.kojo) : '使えない'; });
    row('戻る所得税', function (p) { return yen(p.tax.refund); });
    if (jumin) row('住民税の減額（令和9年度）', function (p) { return yen(p.jumin); });
    row('合計', function (p) { return yen(p.total); }, 'is-best');
  }
  // 例のままの欄の額は「例の金額」と言う（途中の計算）。steps の key → 欄
  var STEP_FIELD = { income: 'income', shotoku: 'shotoku', a: 'hiyo', kojoTotal: 'kojo' };
  function stepRows(tb, r, second) {
    r.steps.forEach(function (s) {
      var tr = document.createElement('tr');
      if (s.cls) tr.className = s.cls;
      var th = document.createElement('th'); th.scope = 'row'; th.textContent = s.label;
      var rule = document.createElement('span'); rule.className = 'rule'; rule.textContent = ex[(second && s.key !== 'a' ? 'p2.' : '') + STEP_FIELD[s.key]] ? s.rule.replace('入力した金額', '例の金額') : s.rule; th.appendChild(rule);
      var td = document.createElement('td'); td.textContent = yen(s.amount);
      tr.appendChild(th); tr.appendChild(td); tb.appendChild(tr);
    });
  }
  // 次の 1 文（SCREEN 1.1、D2023）: 控除が 0 円なら、始まるまでの額。それ以外は、医療費を 1 万円増やして同じ関数で計算し直した差。出せない時・差が 0 円の時は null
  function nextLine(d, both) {
    if (!both.first.ready || d.hiyo === null) return null;
    var pick = function (b) { return b.two && both.best === 2 ? b.second : b.first; };
    var r = pick(both), more = I.normalizeInput(d);
    if (r.best === 'none') {
      var need = r.iryohi.f + (d.hoten || 0) - d.hiyo;
      if (need > 0) return ['', '医療費があと ', yen(need), ' 多いと、控除が始まる。'];
    }
    more.hiyo += 10000;
    var diff = pick(I.calcFutari(more)).total - r.total;
    return diff > 0 ? ['医療費があと1万円多いと、', '', yen(diff), ' 多く戻る。'] : null;
  }
  // 条件の 1 行に名前の出ない欄のまとまり（ScreenV3.others）。所得控除の合計は、2 人の時だけ名前が出ない。例のままの欄は、入れた値に数えない
  function more(d, two) {
    var base = I.normalizeInput({});
    if (ex.kojo) base.kojo = d.kojo;
    if (ex['p2.kojo']) base.p2.kojo = d.p2.kojo;
    return V3.others(d, base, [two ? ['kojo', 'shakai'] : ['shakai'], ['ninzu'], ['honnin'], ['p2.kojo', 'p2.ninzu', 'p2.honnin', 'p2.torikumi'], ['self'], ['rateMode', 'rate'], ['jumin']], function (x) {
      var b = I.calcFutari(x), r = b.two && b.best === 2 ? b.second : b.first;
      return r.ready ? r.total : null;
    });
  }
  function render() {
    var both = I.calcFutari(state);
    var d = both.first.input;
    // 2 人とも答えが出たら、大きい数字は多く戻る側（同じ額なら 1 人目）。それまでは 1 人の画面のまま
    var r = both.two && both.best === 2 ? both.second : both.first;
    // 使っている欄のうち、例のままの物
    var use = ['hiyo', d.mode === 'kyuyo' ? 'income' : 'shotoku', 'kojo'].concat(both.two ? Object.keys(EXAMPLE2) : []), exs = use.filter(function (k) { return ex[k]; }), all = exs.length === use.length;
    Object.keys(EXAMPLE).concat(Object.keys(EXAMPLE2)).forEach(function (k) { V3.example(id2(k), !!ex[k]); });
    // 必須が空の欄を薄く強調（エラー文は出さない）
    document.querySelectorAll('[data-need]').forEach(function (el) {
      el.classList.toggle('is-missing', both.first.missing.indexOf(el.dataset.need) >= 0);
    });
    var p2on = d.p2.income !== null || d.p2.kojo !== null;
    document.querySelectorAll('[data-need2]').forEach(function (el) {
      el.classList.toggle('is-missing', p2on && both.second.missing.indexOf(el.dataset.need2) >= 0);
    });
    $('futari').hidden = !both.two;
    if (both.two) renderFutari(both, d.jumin);
    $('rows').hidden = !r.ready;
    $('steps-box').hidden = !r.ready;
    ['dt-self', 's-self'].forEach(function (id) { $(id).hidden = !(r.ready && r.self); });
    ['dt-jumin', 's-jumin'].forEach(function (id) { $(id).hidden = !d.jumin; });
    if (r.ready) {
      $('s-iryohi').textContent = yen(r.iryohi.kojo);
      if (r.self) $('s-self').textContent = yen(r.self.kojo) + (r.selfOk ? '' : '（使えない）');
      $('s-tax').textContent = yen(r.tax.refund);
      $('s-jumin').textContent = r.jumin !== null ? yen(r.jumin) : '—';
    }

    // 面の 1 行: 使った条件と、数字が何の額か。例のままの欄が在れば頭に「例:」「一部は例:」（D2036）
    var inc = d.mode === 'kyuyo' ? '給与' + yomi0(d.income) : '所得' + yomi0(d.shotoku);
    $('r-cond').textContent = !r.ready ? '' : (all ? '例:\u00a0' : exs.length ? '一部は例:\u00a0' : '') +
      [d.hiyo ? '医療費' + yomi(d.hiyo) + (d.hoten ? '（補てん' + yomi(d.hoten) + '）' : '') : '', inc + (both.two ? 'と' + (d.mode === 'kyuyo' ? '' : '給与') + yomi0(d.p2.income) : ''),
        !both.two && d.kojo ? '所得控除' + yomi(d.kojo) : ''].filter(Boolean).join('・') + more(d, both.two) + 'なら、';
    var NAME = { hiyo: '医療費の合計', income: '給与の収入', shotoku: '総所得金額等', kojo: '所得控除の合計' };
    $('r-lead').textContent = r.ready ? '戻る税金の目安' : NAME[both.first.missing[0]] + 'を入れると計算します';
    V3.num('r-big', r.ready ? Math.round(r.total).toLocaleString('ja-JP') : '—', '円');
    // 2 人とも答えが出た時: どちらの名前だと、いくら多いか、もう 1 人の額（D2034）
    $('r-second').hidden = !both.two;
    var second = !both.two ? [] : !both.best ? ['1人目と2人目の、どちらの名前で申告しても同じ額。']
      : [both.best + '人目の名前なら\u00a0', yen(both.diff), ' 多い。', (3 - both.best) + '人目なら\u00a0' + yen((both.best === 1 ? both.second : both.first).total) + '。'];
    ['second-pre', 'second-yen', 'second-post', 'second-other'].forEach(function (id, i) { $(id).textContent = second[i] || ''; });
    var detail = !r.ready ? '' : r.best === 'none' ? '医療費控除はありません。' : r.best === 'self' ? 'セルフメディケーション税制のほうで計算。' : '';
    $('r-detail').textContent = detail;
    $('r-detail').hidden = !detail;
    var next = nextLine(d, both);
    $('next').hidden = !next;
    ['next-if', 'next-pre', 'next-yen', 'next-post'].forEach(function (id, i) { $(id).textContent = next ? next[i] : ''; });
    $('r-note').textContent = both.two
      ? [both.first, both.second].map(function (x, i) { var t = notesOf(x); return t && (i + 1) + '人目: ' + t; }).filter(Boolean).join(' ')
      : notesOf(r);

    var tb = $('steps').tBodies[0];
    tb.textContent = '';
    if (!both.two) stepRows(tb, r);
    else [both.first, both.second].forEach(function (x, i) {
      var tr = document.createElement('tr'), th = document.createElement('th');
      th.scope = 'colgroup'; th.colSpan = 2; th.textContent = (i + 1) + '人目';
      tr.appendChild(th); tb.appendChild(tr);
      stepRows(tb, x, i === 1);
    });
    setBar(r.ready ? '戻る税金の目安 ' + yen(r.total) + (both.two && both.best ? '（' + both.best + '人目）' : '') : '');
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
  function renderNow() { lastSig = JSON.stringify([I.normalizeInput(state), ex]); render(); }

  page.addEventListener('input', function (e) {
    if (!e.target.dataset || !e.target.dataset.k) return;
    readField(e.target); updateYomi(); updateUi(); update();
  });
  page.addEventListener('change', function (e) {
    if (!e.target.dataset || !e.target.dataset.k) return;
    readField(e.target); updateUi(); update();
  });

  // --- ファイルへの書き出し・読み込み（D31） ---
  function hasInput() { return !blank(draftOf(state)); }
  function fileMsg(t) { $('file-msg').textContent = t; }

  $('export').addEventListener('click', function () {
    var data = I.toExportFile(state), hidden = data.data.mode === 'kyuyo' ? 'shotoku' : 'income';
    if (ex[hidden]) data.data[hidden] = null;   // 出していない入れ方の例は書き出さない
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    var dt = new Date();
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    a.download = I.TOOL_ID + '-backup-' + dt.getFullYear() + pad(dt.getMonth() + 1) + pad(dt.getDate()) + '.json';
    a.href = URL.createObjectURL(blob);
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    fileMsg('書き出しました（' + a.download + '）。医療費や収入が入っているので、取り扱いにご注意ください。');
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

  // --- 制度の確認日（一定期間たったら注意） ---
  (function () {
    var c = V.CHECKED.split('-');
    $('asof-date').textContent = c[0] + '年' + (+c[1]) + '月' + (+c[2]) + '日';
    var now = new Date();
    var months = (now.getFullYear() - c[0]) * 12 + (now.getMonth() + 1 - c[1]);
    if (months >= V.STALE_MONTHS) {
      $('asof').classList.add('is-stale');
      $('asof').appendChild(document.createTextNode('。確認日から時間がたっています。最新の制度は国税庁の案内をご確認ください'));
    }
  })();

  fillForm();
  renderNow();
  document.documentElement.classList.remove('js-loading');
})();
