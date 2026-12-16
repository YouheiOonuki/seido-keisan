// ===========================
// 地震保険料控除の計算（/seido-keisan/nenmatsu/jishin/。yorozu-plans Q-2048・D1701）— 画面の制御
// 計算は ../../lib/hoken.js の calc（控除額は lib/nenmatsu.js・lib/juminzei.js の jishinKojo、値は lib/tax2026.js・lib/juminzei-values.js の jishin）。
// 画面は値も式も持たない。入れた額は保存しない・送らない。開いた時は欄の既定の値（地震保険料 42,000円。国税庁の申告書の記載例の額）の結果を出す。
// ===========================
(function () {
  'use strict';

  var H = window.Hoken;
  var TAX = window.TaxValues;
  var $ = function (id) { return document.getElementById(id); };
  var DASH = '—';

  function yen(n) { return n.toLocaleString('ja-JP') + '円'; }
  function setText(id, t) { var e = $(id); if (e.textContent !== t) e.textContent = t; }
  // 欄の横の読みは、計算に渡した値（lib/hoken.js の normalizeInput で整数にし、上限で止めた後の r.input）から作る（Q-2057）
  function yomi(n) {
    if (!(n >= 10000)) return '';
    var m = Math.floor(n / 10000), r = n % 10000;
    return m.toLocaleString('ja-JP') + '万' + (r ? r.toLocaleString('ja-JP') : '') + '円';
  }

  function render() {
    var raw = { jishin: $('jishin').value, kyucho: $('kyucho').value };
    var r = H.calc(raw);
    setText('jishin-yomi', yomi(r.input.jishin));
    setText('kyucho-yomi', yomi(r.input.kyucho));
    setText('st-kyucho', r.input.kyucho ? yen(r.input.kyucho) : 'なし');
    setText('r-lead', '所得税（' + r.year + '）');
    setText('h-shotoku', '所得税（' + r.year + '）');
    setText('h-jumin', '住民税（' + r.nendo + '）');
    if (r.empty) {
      ['r-big', 's-jishin', 'j-jishin'].forEach(function (id) { setText(id, DASH); });
      setText('r-detail', '');
      return;
    }
    setText('r-big', yen(r.shotoku.jishin));
    setText('r-detail', '住民税（' + r.nendo + '） ' + yen(r.jumin.jishin));
    setText('s-jishin', yen(r.shotoku.jishin));
    setText('j-jishin', yen(r.jumin.jishin));
    window.yzUsed?.();
  }

  $('form').addEventListener('input', render);
  $('form').addEventListener('change', render);

  // 確認日: 申告書の欄と記載例を確かめた日（lib/hoken.js の CHECKED）。12 か月たったら注意の色
  (function () {
    var c = H.CHECKED.split('-');
    setText('asof-date', Number(c[0]) + '年' + Number(c[1]) + '月' + Number(c[2]) + '日');
    var now = new Date();
    if ((now.getFullYear() - c[0]) * 12 + (now.getMonth() + 1 - c[1]) >= TAX.STALE_MONTHS) $('asof').classList.add('is-stale');
  })();

  render();
})();
