// 制度の計算の入口: これからの改定（data/kaitei.json の、今日より後の 3 件）。読めなければリンクだけが残る
(function () {
  'use strict';
  var day = document.querySelector('[data-day]'); if (day) day.textContent = new Date().getDate();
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
