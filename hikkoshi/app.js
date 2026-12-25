// ===========================
// 引越しの手続きの一覧（/seido-keisan/hikkoshi/）— 画面の制御
// 並びと期限は ../lib/hikkoshi.js、項目の文・日数・出典は ../lib/hikkoshi-values.js、窓口の休みは ../lib/holidays-values.js、保存は ../lib/box.js（区画 hikkoshi）。
// 保存するのは引越しの日・引越し先・当てはまるもの・済んだ印だけ（自由な文字は無い）。サーバーには何も送らない
// ===========================
(function () {
  'use strict';

  var H = window.Hikkoshi, V = window.HikkoshiValues, B = window.Box, V3 = window.ScreenV3;
  var $ = function (id) { return document.getElementById(id); };
  var setBar = window.ScreenParts.fixbar({ waitForUser: true });

  function todayJst() {
    var d = new Date(Date.now() + 9 * 3600000);
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  }
  var TODAY = todayJst();
  var WHEN = { before: '引越しの前', after: '引越しの後' };

  // --- 箱から読む（壊れていても空の入力で始める。元の値は保存し直すまで消さない） ---
  var store = null;
  try { store = window.localStorage; } catch (e) { store = null; }
  var loaded = H.fromBox(B.load(store).box, TODAY);
  var state = loaded.state, year = loaded.year;

  // --- 開いた時の例（SCREEN 1.1「v3 の頁」、D2024）: 引越しの日が保存に無い間は、開いた日の 14 日後で一覧を出す。
  // ex は、人が日付を触っていない印。例の日付は端末にもファイルにも書かない（当てはまるもの・済んだ印だけを触った時も）
  var EXAMPLE_DAYS = 14;
  function exampleDate() { return new Date(Date.parse(TODAY + 'T00:00:00Z') + EXAMPLE_DAYS * 864e5).toISOString().slice(0, 10); }
  var ex = !state.moveDate, touched = false;
  if (ex) state.moveDate = exampleDate();
  function own() { return ex ? Object.assign({}, state, { moveDate: '' }) : state; }

  function save() {
    if (!store) return;
    var r = H.toBox(B.load(store).box, own(), year, TODAY);
    year = r.year;
    B.save(store, r.box);
  }

  // --- 入力欄を作る ---
  V.KINDS.forEach(function (k) {
    var o = document.createElement('option'); o.value = k.id; o.textContent = k.label;
    $('kind').appendChild(o);
  });
  V.HAS.forEach(function (h) {
    var l = document.createElement('label'); l.className = 'inline';
    var i = document.createElement('input'); i.type = 'checkbox'; i.value = h.id; i.dataset.has = '1';
    var t = document.createElement('span'); put(t, h.label);
    l.appendChild(i); l.appendChild(t);
    $('has').appendChild(l);
  });
  function fillForm() {
    $('move-date').value = state.moveDate;
    $('kind').value = state.kind;
    document.querySelectorAll('[data-has]').forEach(function (el) { el.checked = !!state.has[el.value]; });
  }

  function onField(e) {
    var el = e.target;
    if (el.id === 'move-date') { state.moveDate = el.value; ex = false; }
    else if (el.dataset.kind) state.kind = el.value;
    else if (el.dataset.has) state.has[el.value] = el.checked;
    else if (el.dataset.done) {
      var i = state.done.indexOf(el.value);
      if (el.checked && i < 0) state.done.push(el.value);
      if (!el.checked && i >= 0) state.done.splice(i, 1);
    } else return;
    touched = true;
    state = H.normalize(state);
    render();
    save();
  }
  document.addEventListener('change', onField);
  $('move-date').addEventListener('input', onField);

  function basisText(basis) {
    return basis.map(function (x) { var s = V.SOURCES[x[0]]; return (s.short || s.label) + (x[1] ? ' ' + x[1] : ''); }).join('・');
  }

  // 面の日付。今日から 1 年より離れた日だけ年を付ける
  function md(s) { return (s < (+TODAY.slice(0, 4) + 1) + TODAY.slice(4) && s > (+TODAY.slice(0, 4) - 1) + TODAY.slice(4) ? '' : +s.slice(0, 4) + '年') + (+s.slice(5, 7)) + '月' + (+s.slice(8, 10)) + '日'; }

  // 番号・日数・日付の途中で折らずに書く
  function put(el, text) {
    text.split(/(第\d号|\d+月\d+日（.）|\d+(?:日|か月|年間?)(?:以内)?)/).forEach(function (t, i) {
      if (!t) return;
      if (i % 2) { var s = document.createElement('span'); s.className = 'nb'; s.textContent = t; el.appendChild(s); }
      else el.appendChild(document.createTextNode(t));
    });
  }
  // 開いている「くわしく」。一覧を描き直しても閉じない
  var opened = {};

  // 窓口に行く手続き。面には数と、窓口ごとの件数・いちばん早い期限。名前と、代わりの人・オンラインの別は下の節に
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function drawDesks(b) {
    var face = $('desks'), box = $('desk-list'), none = !b.visits;
    face.hidden = $('desk-card').hidden = none;
    face.textContent = box.textContent = '';
    if (none) return;
    var head = el('p', 'desk-all', '窓口に行く手続き ');
    head.appendChild(el('b', '', b.visits + '件'));
    face.appendChild(head);
    b.desks.forEach(function (k) {
      var when = k.first ? k.first.text.replace(/まで$/, '') + (k.first.overdue ? ' 過ぎた' : /以内$/.test(k.first.text) ? '' : 'まで') : k.items[0].when;
      var p = el('p', 'desk-row');
      p.appendChild(el('span', '', k.label + ' ' + k.items.length + '件'));
      p.appendChild(el('span', 'nb', when));
      face.appendChild(p);

      var names = function (list) { return list.map(function (x) { return x.name; }).join('・'); };
      box.appendChild(el('h3', 'h-group', k.label + ' ' + k.items.length + '件'));
      var dl = el('dl', 'desk-more');
      var row = function (t, v) { if (!v) return; dl.appendChild(el('dt', '', t)); var dd = el('dd'); put(dd, v); dl.appendChild(dd); };
      row('手続き', k.items.map(function (x) { return x.name + (x.when ? '（' + x.when + '）' : ''); }).join('・'));
      if (k.first) row('いちばん早い期限', when + '（' + names(k.first.items) + '）');
      row('代理人も可', names(k.items.filter(function (x) { return x.proxy; })));
      row('オンラインも可', k.items.filter(function (x) { return x.net === 'some'; }).map(function (x) { return x.name + '（市区町村による）'; }).concat(k.online.map(function (x) { return x.name + '（' + x.text + '）'; })).join('・'));
      box.appendChild(dl);
    });
  }

  function render() {
    var b = H.build(state, TODAY);
    // 答えの面: 使った条件・残りの件数・いちばん近い期限
    V3.example('move-date', ex);
    var kind = V.KINDS.filter(function (k) { return k.id === state.kind; })[0].label;
    $('r-cond').textContent = (ex ? '例:\u00a0' : '') + (state.moveDate ? md(state.moveDate) + '・' : '') + kind + 'の引越し' +
      V3.others(state, H.normalize({}), [['has']], function (x) { return H.build(x, TODAY).left; });
    $('r-lead').textContent = '残りの手続き';
    V3.num('r-big', String(b.left), '件');
    var next = b.left ? b.next : null;
    $('next').hidden = !next;
    ['いちばん近い期限は、', next ? md(next.go) : '', next ? (/目安/.test(next.deadlineText) ? '（目安）' : '') + 'の' + next.name + '。' : ''].forEach(function (t, i) { $(['next-pre', 'next-yen', 'next-post'][i]).textContent = next ? t : ''; });
    // 期限を過ぎて、まだ印の無い手続きの数
    var over = b.groups.reduce(function (n, g) { return n + g.items.filter(function (it) { return it.overdue; }).length; }, 0);
    $('r-detail').textContent = over ? '期限を過ぎた手続きが ' + over + '件ある。' : next ? '' : !b.left ? '並んだ手続きは、どれも済みました。' : state.moveDate ? '日付の出る期限は過ぎたか、済んでいます。' : '引越しの日を入力すると、期限が日付で出ます。';
    $('r-detail').hidden = !!next && !over;
    drawDesks(b);
    setBar('残りの手続き ' + b.left + '件');
    var on = V.HAS.filter(function (h) { return state.has[h.id]; }).length;
    $('has-state').textContent = V.HAS.length + '項目のうち' + on;

    // 一覧
    var list = $('list');
    list.textContent = '';
    b.groups.forEach(function (g) {
      var h = document.createElement('h3'); h.className = 'h-group'; h.textContent = WHEN[g.when];
      var ol = document.createElement('ol'); ol.className = 'steps-list';
      g.items.forEach(function (it) {
        var li = document.createElement('li');
        li.className = 'step' + (it.done ? ' is-done' : '') + (it.overdue ? ' is-overdue' : '');
        var lab = document.createElement('label'); lab.className = 'step-head';
        var cb = document.createElement('input'); cb.type = 'checkbox'; cb.value = it.id; cb.dataset.done = '1'; cb.checked = it.done;
        var nm = document.createElement('span');
        var n = document.createElement('span'); n.className = 'step-name'; n.textContent = it.name;
        var due = document.createElement('span'); due.className = 'step-due';
        if (/\d/.test(it.deadlineText)) due.className += ' is-date';   // 日付か日数の在る期限は大きく
        var bd = document.createElement('b'); bd.textContent = it.deadlineText;
        due.appendChild(bd);
        if (it.overdue) { var st = document.createElement('span'); st.className = 'step-over'; st.textContent = '過ぎた'; due.appendChild(st); }
        if (it.holidayNote) due.appendChild(document.createTextNode(' ' + it.holidayNote));   // 期限が窓口の休みに当たるとき
        nm.appendChild(n); nm.appendChild(due);
        lab.appendChild(cb); lab.appendChild(nm);
        var body = document.createElement('div'); body.className = 'step-body';
        // 見せるのは説明の 1 文目まで。続き・窓口に行かずに・代わりの人・要るもの・窓口・根拠は「くわしく」に
        var cut = it.text.indexOf('。') + 1, p = document.createElement('p');
        put(p, it.text.slice(0, cut));
        var more = document.createElement('details'); more.className = 'step-more'; more.dataset.of = it.id; more.open = !!opened[it.id];
        more.addEventListener('toggle', function () { if (!printing) opened[it.id] = more.open; });
        var sm = document.createElement('summary'); sm.textContent = 'くわしく';
        var of = document.createElement('span'); of.className = 'visually-hidden'; of.textContent = '（' + it.name + '）';
        sm.appendChild(of); more.appendChild(sm);
        if (it.text.slice(cut)) { var rest = document.createElement('p'); put(rest, it.text.slice(cut)); more.appendChild(rest); }
        var meta = document.createElement('p'); meta.className = 'step-meta';
        put(meta, '窓口: ' + it.where + (it.basis.length ? '。根拠: ' + basisText(it.basis) : ''));
        body.appendChild(p);
        if (it.late) {
          var late = document.createElement('p'); late.className = 'step-late'; late.textContent = it.late;
          body.appendChild(late);
        }
        if (it.how.length) {
          var dl = document.createElement('dl'); dl.className = 'step-how';
          it.how.forEach(function (x) {
            var dt = document.createElement('dt'); dt.textContent = x.label;
            var dd = document.createElement('dd'); put(dd, x.text);
            dl.appendChild(dt); dl.appendChild(dd);
          });
          more.appendChild(dl);
        }
        more.appendChild(meta);
        body.appendChild(more);
        li.appendChild(lab); li.appendChild(body);
        ol.appendChild(li);
      });
      list.appendChild(h); list.appendChild(ol);
    });
    $('print-note').textContent = (state.moveDate ? '引越しの日 ' + H.ja(state.moveDate) + (ex ? '（例）' : '') + '・' : '') + H.ja(TODAY) + ' に yorozu-craft.com/seido-keisan/hikkoshi/ で作成。期限と要否は、それぞれの窓口が決めます。';
    if (!ex || touched) window.yzUsed?.();
  }

  // 紙では「くわしく」を全部開く
  var printing = false;
  window.addEventListener?.('beforeprint', function () { printing = true; document.querySelectorAll('.step-more').forEach(function (d) { d.open = true; }); });
  window.addEventListener?.('afterprint', function () { document.querySelectorAll('.step-more').forEach(function (d) { d.open = !!opened[d.dataset.of]; }); setTimeout(function () { printing = false; }, 0); });
  $('print').addEventListener('click', function () { window.print(); });

  // --- ファイルへの書き出し・読み込み（箱ごと。D31） ---
  function fileMsg(t) { $('file-msg').textContent = t; }
  function download(name, blob) {
    var a = document.createElement('a');
    a.download = name;
    a.href = URL.createObjectURL(blob);
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  $('export').addEventListener('click', function () {
    var cur = H.toBox(B.load(store).box, own(), year, TODAY).box;
    var name = B.exportFileName();
    download(name, new Blob([JSON.stringify(B.toExportFile(cur), null, 2)], { type: 'application/json' }));
    fileMsg('書き出しました（' + name + '）。同じ保存データを使うほかのツール（医療費控除の明細書など）の入力も含まれます。');
  });
  $('import').addEventListener('click', function () { $('import-file').click(); });
  $('import-file').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > 4 * 1024 * 1024) { fileMsg('ファイルが大きすぎます（この画面で書き出したファイルを選んでください）。'); return; }
    var reader = new FileReader();
    reader.onload = function () {
      var obj;
      try { obj = JSON.parse(String(reader.result)); } catch (err) { fileMsg('ファイルを読み込めませんでした（JSON の形式ではありません）。'); return; }
      var res = B.fromExportFile(obj);
      if (!res.ok) { fileMsg(res.message); return; }
      if (!window.confirm('今の入力内容を、ファイルの内容で置き換えます。よろしいですか？')) { fileMsg('読み込みをやめました。'); return; }
      if (store) B.save(store, res.data);
      var l = H.fromBox(res.data, TODAY);
      state = l.state; year = l.year;
      ex = false;
      fillForm(); render();
      fileMsg('読み込みました（' + f.name + '）。');
    };
    reader.onerror = function () { fileMsg('ファイルを読み込めませんでした。'); };
    reader.readAsText(f);
  });
  // 保存を消すのは全ツール共通の「保存したデータをすべて削除」ボタン（../reset-storage.js）。箱ごと消える（医療費控除の明細書と同じ）

  // --- 確認日（一定期間たったら注意） ---
  (function () {
    var c = V.CHECKED.split('-');
    $('asof-date').textContent = c[0] + '年' + (+c[1]) + '月' + (+c[2]) + '日';
    var now = new Date();
    if ((now.getFullYear() - c[0]) * 12 + (now.getMonth() + 1 - c[1]) >= V.STALE_MONTHS) {
      $('asof').classList.add('is-stale');
      $('asof').appendChild(document.createTextNode('。確認日から時間がたっています。最新の手続きは市区町村の案内をご確認ください'));
    }
  })();

  fillForm();
  render();
  document.documentElement.classList.remove('js-loading');
})();
