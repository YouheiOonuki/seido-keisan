// ===========================
// 脱退一時金の計算の使い方ページ（日英）: 確認日・国民年金の表の年度・出典の一覧を ../lib/dattai-values.js から入れる
// 値を 2 か所に持たない（GLOBAL 3.2）。HTML の中の同じ文字は、スクリプトが動かないときの表示
// ===========================
(function () {
  'use strict';
  var V = window.DattaiValues;
  var LANG = document.documentElement.lang === 'ja' ? 'ja' : 'en';
  var T = window.PensionRefundText[LANG];
  var fy = Math.max.apply(null, Object.keys(V.kokunen).map(Number));
  var vals = { checked: T.date(V.CHECKED), fy: String(fy), fy1: String(fy + 1) };
  document.querySelectorAll('[data-v]').forEach(function (el) {
    var v = vals[el.getAttribute('data-v')];
    if (v !== undefined && el.textContent !== v) el.textContent = v;
  });
  var list = document.getElementById('sources');
  if (list) {
    list.textContent = '';
    V.SOURCES.forEach(function (s) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = LANG === 'en' && s.urlEn ? s.urlEn : s.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.textContent = LANG === 'ja' ? s.label : s.en + (s.checked ? ' (checked ' + T.date(s.checked) + ')' : '');
      li.appendChild(a);
      if (LANG === 'ja') li.appendChild(document.createTextNode('（' + s.where + '）'));
      else li.className = 'link-row';   // リンクだけの行（style.css の 44px の規則。Q-560）
      if (LANG === 'ja' && s.checked) {   // 頁の確認日より新しい日に確かめた出典は、その行に日付
        var t = document.createElement('time');
        t.dateTime = s.checked; t.textContent = T.date(s.checked);
        li.appendChild(document.createTextNode('確認日 ')); li.appendChild(t);
      }
      list.appendChild(li);
    });
  }
})();
