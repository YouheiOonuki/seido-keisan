// ===========================
// 脱退一時金の計算（Japan pension refund calculator）— 画面の制御。日本語ページと英語ページで共用
// 言語は <html lang> で選び、変わる文言は ../lib/pension-refund-text.js（TEXT）から取る
// 計算は ../lib/pension-refund.js（純粋関数）、制度の値は ../lib/dattai-values.js にだけ置く
// ===========================
(function () {
  'use strict';

  var P = window.PensionRefund;
  var V = window.DattaiValues;
  var LANG = document.documentElement.lang === 'ja' ? 'ja' : 'en';
  var T = window.PensionRefundText[LANG];
  var S = window.ScreenParts;

  // --- ブラウザへの保存（README「ツールを追加するとき」12）。日英で同じキー（同じ入力） ---
  var KEY_PREFIX = 'seido-keisan_';
  var DRAFT = 'dattai_draft';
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
  // 保存するのは入力そのもの（途中の文字も残す）。計算の前に normalizeInput を通す
  var state = store.get(DRAFT, {});
  if (!state || typeof state !== 'object') state = {};

  // --- 開いた時の例（日本語の頁だけ。SCREEN 1.1「v3 の頁」、D2024・D2036）: 保存に無い厚生年金の 3 つの欄は例の値を入れて開く。保存に在る欄は人が触った値 ---
  // ex は人が触っていない例の欄。画面に印を出し、端末には保存しない。国民年金だけを入れた人（保存も、その場で入れた時も）には、厚生年金の例を出さない
  // 最終月は開いた日の前の月（固定の日付にしない）
  var V3 = window.ScreenV3;
  var EXAMPLE = { 'ep.months': 36, 'ep.last': '', 'ep.salary': 200000 };
  var ex = {};
  if (LANG === 'ja') {
    (function () {
      var t = new Date(), y = t.getFullYear(), m = t.getMonth();   // m は 0 始まりなので、そのまま前の月の番号
      if (m === 0) { y -= 1; m = 12; }
      EXAMPLE['ep.last'] = y + '-' + (m < 10 ? '0' : '') + m;
    })();
    if (blank(state)) state = {};
    if (!npOnly()) Object.keys(EXAMPLE).forEach(function (k) { if (getPath(state, k) === undefined) { ex[k] = true; setPath(state, k, EXAMPLE[k]); } });
  }
  function npOnly() {
    var d = P.normalizeInput(draftOf(state));
    return d.ep.months === null && !d.ep.last && d.ep.salary === null && d.ep.avg === null && (d.np.months !== null || !!d.np.last);
  }
  function dropExample() { Object.keys(ex).forEach(function (k) { setPath(state, k, undefined); delete ex[k]; }); }
  function draftOf(s) {
    var d = JSON.parse(JSON.stringify(s));
    Object.keys(ex).forEach(function (k) { setPath(d, k, undefined); });
    return d;
  }
  function blank(d) { return JSON.stringify(P.normalizeInput(d)) === JSON.stringify(P.normalizeInput({})); }

  function getPath(obj, path) { return path.split('.').reduce(function (o, k) { return o ? o[k] : undefined; }, obj); }
  function setPath(obj, path, v) {
    var ks = path.split('.'), o = obj;
    for (var i = 0; i < ks.length - 1; i++) { if (!o[ks[i]] || typeof o[ks[i]] !== 'object') o[ks[i]] = {}; o = o[ks[i]]; }
    o[ks[ks.length - 1]] = v;
  }

  // 出身国の選択肢（値の表から。名前は言語ごと）
  (function () {
    var sel = $('country');
    V.kyotei.slice().sort(function (a, b) { return (LANG === 'ja' ? a[2] : a[1]).localeCompare(LANG === 'ja' ? b[2] : b[1], LANG); })
      .forEach(function (k) {
        var o = document.createElement('option');
        o.value = k[0]; o.textContent = LANG === 'ja' ? k[2] : k[1];
        sel.appendChild(o);
      });
  })();

  function fields() { return page.querySelectorAll('[data-k]'); }
  function fillForm() {
    var d = P.normalizeInput(state);
    fields().forEach(function (el) {
      var v = getPath(state, el.dataset.k);
      if (el.type === 'checkbox') el.checked = el.dataset.k === 'refund' ? d.refund : !!v;
      else el.value = v === undefined || v === null ? '' : String(v);
    });
    updateUi();
  }
  function readField(el) {
    setPath(state, el.dataset.k, el.type === 'checkbox' ? el.checked : el.value);
    delete ex[el.dataset.k];
    if (Object.keys(ex).length && npOnly()) { dropExample(); fillForm(); }
  }

  function setState(id, text) { S.setText(id, text); }
  function updateUi() {
    var d = P.normalizeInput(state);
    var sel = $('country');
    setState('st-bonus', T.sumBonus(d));
    setState('st-exempt', T.sumExempt(d));
    setState('st-check', T.sumCheck(d));
    setState('st-country', T.sumCountry(d, d.country ? S.optText(sel) : ''));
    setState('st-tax', T.sumTax(d));
    $('other-row').hidden = !d.refund;
  }

  // --- 結果の表示 ---
  var setBar = S.fixbar(LANG === 'ja' ? { waitForUser: true } : undefined);
  function li(list, text, cls) { var e = document.createElement('li'); e.textContent = text; if (cls) e.className = cls; list.appendChild(e); }
  function row(tb, label, amount, cls) {
    var tr = document.createElement('tr');
    if (cls) tr.className = cls;
    var th = document.createElement('th'); th.scope = 'row'; th.textContent = label;
    var td = document.createElement('td'); td.textContent = amount;
    tr.appendChild(th); tr.appendChild(td); tb.appendChild(tr);
  }

  function render() {
    var r = P.calc(state);
    var d = r.input;
    // 必須が空の欄を薄く強調（エラー文は出さない）
    page.querySelectorAll('[data-need]').forEach(function (el) {
      var need = el.dataset.need.split(' ');
      el.classList.toggle('is-missing', need.some(function (n) { return r.missing.indexOf(n) >= 0; }));
    });

    var ep = r.ep, np = r.np;
    var epOk = ep.status === 'ok' && !r.blocked.length, npOk = np.status === 'ok' && !r.blocked.length;
    var showNums = r.ready && r.payable;
    var late = isLate(r);   // 請求の期限を過ぎた人には、額を面に出さない
    if (LANG === 'en') {
      S.setText('r-lead', late ? T.leadLate(r.deadline.to) : T.leadPaid);
      S.setText('r-big', late ? T.late : showNums ? T.yen(r.total) : '—');
      S.setText('r-detail', late ? T.detailLate : !r.ready ? (r.missing.indexOf('any') >= 0 ? T.need : T.needMore)
        : r.payable ? T.detail(epOk ? ep.net : null, npOk ? np.amount : null) : T.none);
    }

    // 還付の目安
    var refund = '', refundNote = '';
    if (showNums && epOk && !late) {
      if (!d.refund) refund = T.refundOff;
      else if (d.otherRetirement) refund = T.refundOther;
      else if (r.tax) {
        refund = r.tax.range ? T.refundRange(r.tax.refundMin, r.tax.refundMax) : T.refundOne(r.tax.refundMin);
        refundNote = r.tax.cases.length > 1 ? T.refundNoteRange(r.tax.cases[0].years, r.tax.cases[1].years) : T.refundNote(r.tax.cases[0].years);
      }
    }
    S.setText('r-refund', LANG === 'ja' && r.tax ? '' : refund);   // 日本語の頁は、出せる時の額を面の次の 1 文に出す
    S.setText('r-refund-note', refundNote);

    // 判定と注意
    var msgs = $('r-msgs');
    msgs.textContent = '';
    if (r.ready) {
      if (r.blocked.indexOf('japanese') >= 0) li(msgs, T.blockJapanese, 'warn');
      if (r.blocked.indexOf('disability') >= 0) li(msgs, T.blockDisability, 'warn');
      if (r.blocked.indexOf('qualify') >= 0) li(msgs, T.blockQualify(r.qualifyMonths), 'warn');
      if (ep.status === 'short') li(msgs, T.epShort(ep.months), 'warn');
      if (ep.status === 'outOfScope') li(msgs, T.epScope, 'warn');
      if (np.status === 'short') li(msgs, T.npShort(np.months), 'warn');
      if (np.status === 'outOfScope') li(msgs, T.npScope, 'warn');
      if (np.status === 'notPublished') li(msgs, T.npNotPublished(np.fy), 'warn');
      var onFace = LANG === 'ja' && !late;   // 日本語の頁は、面に出す
      if (epOk && ep.overCap && !onFace) li(msgs, T.overCap(T.epName, ep.cap, ep.months), 'warn');
      if (npOk && np.overCap && !onFace) li(msgs, T.overCap(T.npName, np.cap, np.months), 'warn');
      if (epOk && ep.newGradeTable) li(msgs, T.newGrades);
    }
    if (LANG === 'ja') drawFace(r, showNums, epOk, npOk, late);
    if (r.kyotei) li(msgs, r.kyotei.totalize ? T.kyoteiYes(r.kyotei[LANG]) : T.kyoteiNo(r.kyotei[LANG]), r.kyotei.totalize ? 'warn' : '');

    // まとめの表（英語の頁）
    if (LANG === 'en') {
      S.setText('s-ep', epOk && showNums ? T.yen(ep.amount) : '—');
      S.setText('s-tax', epOk && showNums ? '− ' + T.yen(ep.withheld) : '—');
      S.setText('s-np', npOk && showNums ? T.yen(np.amount) : '—');
      S.setText('s-total', showNums ? T.yen(r.total) : '—');
    }

    // 出国の前から税が戻るまで。税の 2 つ（納税管理人・還付の申告）は、源泉徴収のない国民年金だけの人には出さない
    var o = P.schedule(d.left);
    S.setText('r-agent', o ? T.agent(o.left, o.left < today()).replace(/([年月])(?=\d)/g, '$1\u2060') : '');   // 日付は途中で折らない
    S.setText('r-deadline', r.deadline ? T.deadline(r.deadline.from, r.deadline.to) + (late ? (LANG === 'en' ? ' ' : '') + T.deadlineLate : '') : '');
    S.setText('r-pay', o && !late ? T.pay(o.left, o.payYm) : '');
    var tax = !r.ready || r.payable && epOk;
    $('o-agent').hidden = $('o-tax').hidden = $('r-notice').hidden = !tax;
    $('o-pay').hidden = r.ready && !r.payable;

    // 内訳と途中の計算
    var tb = $('steps').tBodies[0];
    tb.textContent = '';
    var st = T.steps;
    if (showNums && epOk) {
      row(tb, st.epMonths(ep.months, ep.last), ep.months + st.unitMonths);
      if (ep.avgSource === 'salary') {
        row(tb, st.grade(d.ep.salary), T.yen(ep.grade));
        if (ep.bonusCount) row(tb, st.bonus(ep.bonusStd, ep.bonusCount), T.yen(ep.bonusTotal));
      }
      row(tb, st.avg(ep.avgSource), T.yen(ep.avg));
      row(tb, st.rate(ep.n, ep.cap, ep.rate), String(ep.rate));
      row(tb, st.epAmount, T.yen(ep.amount), 'total');
      row(tb, st.withheld, '− ' + T.yen(ep.withheld));
      row(tb, st.epNet, T.yen(ep.net), 'total');
      if (r.tax) {
        r.tax.cases.forEach(function (c) { row(tb, st.taxCase(c.years, c.kojo), T.yen(c.total)); });
        row(tb, st.refund, r.tax.range ? T.yen(r.tax.refundMin) + '–' + T.yen(r.tax.refundMax) : T.yen(r.tax.refundMin), 'total');
      }
    }
    if (showNums && npOk) {
      row(tb, st.npMonths(np.last), String(np.months) + st.unitMonths);
      row(tb, st.npAmount(np.fy, np.n, np.cap), T.yen(np.amount), 'total');
    }
    $('steps-box').hidden = !tb.rows.length;

    setBar(late ? T.late : showNums ? T.bar(r.total) : '');
    if (LANG === 'en' || Object.keys(ex).length < Object.keys(EXAMPLE).length) window.yzUsed?.();
  }

  // --- 面（日本語の頁）: 使った条件と、振り込まれる額。次の 1 文は、還付の目安が出せる時だけ ---
  function man(n) { var m = Math.floor(n / 10000), r = n % 10000; return (m ? m.toLocaleString('ja-JP') + '万' : '') + (r ? r.toLocaleString('ja-JP') : m ? '' : '0') + '円'; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today() {
    var t = new Date();
    return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate());
  }
  // 請求の期限（日本を出た日から 2 年）を過ぎたか。日本を出た後まで厚生年金に入っていた人は、やめた日から 2 年なので、最終月の翌月 1 日から数えて残っていれば過ぎた扱いにしない
  function isLate(r) {
    if (!r.deadline || r.blocked.length || r.ready && !r.payable) return false;
    var now = today();
    if (now <= r.deadline.to) return false;
    var last = r.input.ep.months && !ex['ep.last'] ? r.input.ep.last : null;
    if (!last || last < r.deadline.from.slice(0, 7)) return true;
    var y = +last.slice(0, 4), m = +last.slice(5) + 1;
    if (m > 12) { y += 1; m = 1; }
    return now > P.addYears(y + '-' + pad(m) + '-01', V.deadlineYears);
  }
  // 条件の 1 行に名前の出ない欄のまとまり（ScreenV3.others）: 賞与、国民年金を最後に納めた月、一部免除、請求できるかの確認
  var MORE = [['ep.bonus', 'ep.bonusCount'], ['np.last'], ['np.q1', 'np.half', 'np.q3'], ['japanese', 'disability']];
  function drawFace(r, showNums, epOk, npOk, late) {
    var d = r.input, ep = r.ep, np = r.np;
    var byAvg = d.ep.avg !== null;   // 平均標準報酬額を入れた人は、月給を計算に使わない
    var keys = Object.keys(EXAMPLE), used = !d.ep.months ? ['ep.months'] : keys.filter(function (k) { return !(byAvg && k === 'ep.salary'); }), exs = used.filter(function (k) { return ex[k]; });
    [['ep.months', 'ep-months'], ['ep.last', 'ep-last'], ['ep.salary', 'ep-salary']].forEach(function (k) { V3.example(k[1], !!ex[k[0]]); });
    var first = $('r-msgs').firstElementChild, why = '';
    if (r.ready && !r.payable && first) { why = first.textContent; $('r-msgs').removeChild(first); }   // 出ない訳は、面に 1 つ
    if (late) why = T.detailLate;
    else if (showNums) why = [epOk && ep.overCap ? T.overCap(T.epName, ep.cap, ep.months) : '', npOk && np.overCap ? T.overCap(T.npName, np.cap, np.months) : ''].join('');
    $('r-detail').textContent = why;
    $('r-detail').hidden = !why;
    $('r-cond').textContent = late ? T.date(r.deadline.from) + 'に日本を出たなら、' : !r.ready ? '' : (exs.length === used.length && exs.length ? '例:\u00a0' : exs.length ? '一部は例:\u00a0' : '') + [
      d.ep.months ? '厚生年金' + d.ep.months + 'か月' + (d.ep.last ? '（' + T.month(d.ep.last) + 'まで）' : '') + '・' + (byAvg ? '平均標準報酬額' + man(d.ep.avg) : '月給' + man(d.ep.salary || 0)) : '',
      np.months ? '国民年金' + np.months + 'か月' : ''].filter(Boolean).join('・') +
      V3.others(d, P.normalizeInput({}), MORE, function (x) { var y = P.calc(x); return y.ready && y.payable ? y.total : null; }) + 'なら、';
    var miss = { any: '厚生年金か国民年金の月数', 'ep.last': '厚生年金の最後の月', 'ep.salary': '平均の月給', 'np.last': '国民年金を最後に納めた月' };
    $('r-lead').textContent = late ? T.leadLate(r.deadline.to) : !r.ready ? miss[r.missing[0]] + 'を入力すると計算します' : r.payable ? T.leadPaid : '脱退一時金は';
    V3.num('r-big', late ? '過ぎています' : !r.ready ? '—' : r.payable ? Math.round(r.total).toLocaleString('ja-JP') : 'なし', '円');
    var t = showNums && !late && epOk && r.tax && r.tax.refundMin > 0 ? r.tax : null;
    $('next').hidden = !t;
    $('next-pre').textContent = !t ? '' : t.range || t.refundMin < ep.withheld ? '引かれた所得税のうち\u00a0' : '引かれた所得税\u00a0';
    $('next-yen').textContent = t ? (t.range ? Math.round(t.refundMin).toLocaleString('ja-JP') + '〜' : '') + T.yen(t.refundMax) : '';
    $('next-post').textContent = t ? 'は、' : '';
    $('next-end').textContent = t ? '手続きをすると戻る。' : '';
    function show(id, text) { $('dt-' + id).hidden = $('s-' + id).hidden = !text; $('s-' + id).textContent = text || ''; }
    show('ep', epOk && showNums ? T.yen(ep.amount) : '');
    show('tax', epOk && showNums ? '−' + T.yen(ep.withheld) : '');
    show('np', npOk && showNums ? T.yen(np.amount) : '');
    show('refund', showNums && r.tax ? (r.tax.range ? Math.round(r.tax.refundMin).toLocaleString('ja-JP') + '〜' : '') + T.yen(r.tax.refundMax) : '');
    $('rows').hidden = !showNums || late;
  }

  // 中身が同じなら描き直さない。保存は 300ms まとめる
  var saveTimer = null, lastSig = '';
  function update() {
    var sig = JSON.stringify(P.normalizeInput(state)) + JSON.stringify(state) + JSON.stringify(ex);
    if (sig === lastSig) return;
    lastSig = sig;
    render();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { store.set(DRAFT, draftOf(state)); }, 300);
  }

  page.addEventListener('input', function (e) {
    if (!e.target.dataset || !e.target.dataset.k) return;
    readField(e.target); updateUi(); update();
  });
  page.addEventListener('change', function (e) {
    if (!e.target.dataset || !e.target.dataset.k) return;
    readField(e.target); updateUi(); update();
  });

  // --- ファイルへの書き出し・読み込み（D31） ---
  function fileMsg(t) { $('file-msg').textContent = t; }

  $('export').addEventListener('click', function () {
    var data = P.toExportFile(state);
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    var dt = new Date();
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    a.download = P.TOOL_ID + '-backup-' + dt.getFullYear() + pad(dt.getMonth() + 1) + pad(dt.getDate()) + '.json';
    a.href = URL.createObjectURL(blob);
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    fileMsg(T.exported(a.download));
  });
  $('import').addEventListener('click', function () { $('import-file').click(); });
  $('import-file').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > 1024 * 1024) { fileMsg(T.tooBig); return; }
    var reader = new FileReader();
    reader.onload = function () {
      var obj;
      try { obj = JSON.parse(String(reader.result)); } catch (err) { fileMsg(T.notJson); return; }
      var res = P.fromExportFile(obj);
      if (!res.ok) { fileMsg(T[res.code]); return; }
      if (!blank(draftOf(state)) && !window.confirm(T.confirmReplace)) { fileMsg(T.cancelled); return; }
      state = res.data;
      ex = {};
      fillForm();
      update();
      fileMsg(T.loaded(f.name));
    };
    reader.onerror = function () { fileMsg(T.readError); };
    reader.readAsText(f);
  });
  // 保存を消すのは全ツール共通の「保存したデータをすべて削除」ボタン（../reset-storage.js）

  // --- 制度の確認日: 12 か月たつか、国民年金の表に無い年度（新年度の 4 月）に入ったら注意 ---
  (function () {
    var c = V.CHECKED.split('-');
    $('asof-date').textContent = T.asof(V.CHECKED);
    var now = new Date();
    var months = (now.getFullYear() - c[0]) * 12 + (now.getMonth() + 1 - c[1]);
    var fyNow = now.getMonth() + 1 >= 4 ? now.getFullYear() : now.getFullYear() - 1;
    if (months >= V.STALE_MONTHS || !V.kokunen[fyNow]) {
      $('asof').classList.add('is-stale');
      $('asof').appendChild(document.createTextNode(T.stale));
    }
  })();

  fillForm();
  render();
  document.documentElement.classList.remove('js-loading');
})();
