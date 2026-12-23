// 制度の改定カレンダーの画面の制御: 次に変わる日、施行済みの行を後ろに畳む、分類の絞り込み、.ics の保存、確認日の注意
// 一覧そのものは HTML に書き出してある（tools/build-kaitei.mjs）。ここでは表示を変えるだけ。何も保存しない
(function () {
  'use strict';
  var V = window.KaiteiValues, K = window.Kaitei;
  if (!V || !K) return;

  var today = K.todayJst();
  var items = Array.prototype.slice.call(document.querySelectorAll('.kt-item'));
  var current = 'all';

  // 今日変わること（施行日の当日）か、次に変わる日。その日の全部の題
  var head = K.nextHead(today);
  if (head) {
    var lead = document.createElement('p'); lead.textContent = head.text;
    var ul = document.createElement('ul');
    head.items.forEach(function (it) {
      var li = document.createElement('li'); li.className = 'link-row';
      var a = document.createElement('a'); a.href = '#i-' + it.id; a.textContent = it.title;
      li.appendChild(a); ul.appendChild(li);
    });
    var nextEl = document.getElementById('next');
    nextEl.appendChild(lead); nextEl.appendChild(ul);
  }

  // 施行済みの行（施行日の翌日から。当日の行は開いたまま残す）を、一覧の後ろの折りたたみに移す。
  // 年と月の見出しは、これからの行が残る側が id を持つ（#y…・#m… の行き先）。全部が施行済みなら見出しごと移る
  var past = document.createElement('details'); past.className = 'card opt kt-past';
  var pastSum = document.createElement('summary'); past.appendChild(pastSum);
  function isPast(li) { return K.isPast(li.getAttribute('data-date'), today); }
  function all(el, sel) { return Array.prototype.slice.call(el.querySelectorAll(sel)); }
  var years = all(document, '.kt-year');
  var lastYear = years[years.length - 1];
  if (items.some(isPast)) lastYear.parentNode.insertBefore(past, lastYear.nextSibling);
  years.forEach(function (sec) {
    var lis = all(sec, '.kt-item');
    if (lis.every(isPast)) { past.appendChild(sec); return; }
    if (!lis.some(isPast)) return;
    var h2 = sec.querySelector('h2');
    var box = sec.cloneNode(false), boxH = h2.cloneNode(true);
    boxH.id = h2.id + '-past'; box.setAttribute('aria-labelledby', boxH.id);
    box.appendChild(boxH);
    all(sec, '.kt-list').forEach(function (ol) {
      var h3 = ol.previousElementSibling, ms = all(ol, '.kt-item');
      if (ms.every(isPast)) { box.appendChild(h3); box.appendChild(ol); return; }
      if (!ms.some(isPast)) return;
      var h = h3.cloneNode(true), l = ol.cloneNode(false);
      h.removeAttribute('id');
      ms.filter(isPast).forEach(function (li) { l.appendChild(li); });
      box.appendChild(h); box.appendChild(l);
    });
    past.appendChild(box);
  });
  // 頁の中の位置（#i-…・#m…・#y…）が畳んだ中なら開き、行を移した後の場所へ送る
  function goHash() {
    var el = document.getElementById(location.hash.slice(1));
    if (!el || !el.closest('.kt-year')) return;
    if (past.contains(el)) past.open = true;
    el.scrollIntoView();
  }
  window.addEventListener('hashchange', goHash);

  // 確認日の注意（頭に出している最終確認日から数える）
  if (K.monthsSince(document.getElementById('checked').getAttribute('datetime'), today) >= V.STALE_MONTHS) document.getElementById('stale').hidden = false;

  // 絞り込み
  var chips = document.getElementById('chips');
  var shown = document.getElementById('shown');
  function apply() {
    var n = 0;
    items.forEach(function (li) {
      var on = current === 'all' || li.getAttribute('data-cat') === current;
      li.hidden = !on; if (on) n++;
    });
    // 行がすべて隠れた月の見出しと年の枠も隠す
    document.querySelectorAll('.kt-list').forEach(function (ol) {
      var any = ol.querySelector('.kt-item:not([hidden])');
      ol.hidden = !any; ol.previousElementSibling.hidden = !any;
    });
    document.querySelectorAll('.kt-year').forEach(function (sec) { sec.hidden = !sec.querySelector('.kt-item:not([hidden])'); });
    document.querySelectorAll('.kt-simple li').forEach(function (li) { li.hidden = !(current === 'all' || li.getAttribute('data-cat') === current); });
    // 大綱の案が 1 つも残らない分類では、節と入口のリンクも隠す
    var draft = document.getElementById('taiko');
    draft.hidden = !draft.querySelector('li:not([hidden])');
    document.getElementById('draft-link').hidden = draft.hidden;
    var pastN = past.querySelectorAll('.kt-item:not([hidden])').length;
    past.hidden = !pastN;
    pastSum.textContent = '施行済み（' + pastN + ' 件）';
    shown.textContent = String(n);
    Array.prototype.forEach.call(chips.querySelectorAll('.kt-chip'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-cat') === current)); });
  }
  chips.hidden = false;
  apply();
  chips.addEventListener('click', function (e) {
    var b = e.target.closest('.kt-chip'); if (!b) return;
    current = b.getAttribute('data-cat'); apply();
  });

  // .ics の保存（この端末の中で作るだけ）
  function save(text, name) {
    var blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  var icsAll = document.getElementById('ics-all');
  icsAll.hidden = false;
  icsAll.addEventListener('click', function () {
    var list = current === 'all' ? V.ITEMS : K.filterCats(V.ITEMS, [current]);
    save(K.buildIcs(K.inRange(list, V.RANGE)), 'seido-kaitei' + (current === 'all' ? '' : '-' + current) + '.ics');
  });
  document.querySelectorAll('.kt-add').forEach(function (b) {
    b.hidden = false;
    b.addEventListener('click', function () {
      var it = K.byId(b.getAttribute('data-id'));
      if (it) save(K.buildIcs([it]), 'seido-kaitei-' + it.id + '.ics');
    });
  });

  document.documentElement.classList.remove('js-loading');
  goHash();
})();
