// 制度の計算の入口: これからの改定（data/kaitei.json の、今日より後の 3 件）。読めなければリンクだけが残る
(function () {
  'use strict';
  Array.prototype.forEach.call(document.querySelectorAll('[data-day]'), function (e) { e.textContent = new Date().getDate(); });

  // 例の源泉徴収票: つまみに触れた時に計算の部品（hyo.js と lib）を読む
  var hy = document.querySelector('.hy'), range = hy.querySelector('input'), asked = false;
  function load(src) { return new Promise(function (ok, ng) { var s = document.createElement('script'); s.src = src; s.async = false; s.onload = ok; s.onerror = ng; document.head.append(s); }); }
  function ready() {
    if (asked) return; asked = true;
    load('./hyo.js').then(function () { return Promise.all(window.Hyo.LIBS.map(function (n) { return load('./lib/' + n + '.js'); })); }).then(function () { ready.ok = true; draw(); }, function () { asked = false; });
  }
  function draw() {
    hy.querySelector('[data-man]').textContent = range.value; range.setAttribute('aria-valuetext', range.value + '万円');
    if (!ready.ok) { ready(); return; }
    var v = window.Hyo.values(range.value * 10000);
    Array.prototype.forEach.call(hy.querySelectorAll('[data-v]'), function (e) { e.textContent = v[e.dataset.v].toLocaleString('en-US'); });
  }
  ['pointerdown', 'focus'].forEach(function (t) { range.addEventListener(t, ready); });
  range.addEventListener('input', draw);
  if (+range.value !== +range.defaultValue) draw();   // 戻るで、つまみだけが動いた所から始まる時

  var ul = document.querySelector('#kaitei .yt-urows');
  fetch('./data/kaitei.json').then(function (r) { return r.json(); }).then(function (j) {
    var today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
    j.items.filter(function (x) { return x.date > today; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }).slice(0, 3).forEach(function (x) {
      var li = document.createElement('li'), t = document.createElement('time'), a = document.createElement('a');
      t.dateTime = t.textContent = x.date; a.href = String(x.url).replace('https://yorozu-craft.com/', '../'); a.textContent = x.title;
      li.append(t, ' ', a); ul.append(li);
    });
  }).catch(function () {});
})();
