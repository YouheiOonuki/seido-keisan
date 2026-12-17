// ===========================
// 個人年金保険料控除の計算（/seido-keisan/nenmatsu/kojin-nenkin/。yorozu-plans Q-2117）— 画面の制御
// 計算は ../../lib/hoken.js の calc（新契約は d・旧契約は e。控除額は lib/nenmatsu.js・lib/juminzei.js の seimeiKojo の nenkin、値は lib/tax2026.js・lib/juminzei-values.js の seimei）。
// 画面は値も式も持たない。入れた額は保存しない・送らない。開いた時は欄が空で、結果は —。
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
    var raw = { d: $('shin').value, e: $('kyu').value };
    var r = H.calc(raw);
    setText('shin-yomi', yomi(r.input.d));
    setText('kyu-yomi', yomi(r.input.e));
    setText('r-lead', '所得税（' + r.year + '）');
    setText('h-shotoku', '所得税（' + r.year + '）');
    setText('h-jumin', '住民税（' + r.nendo + '）');
    if (r.input.d === null && r.input.e === null) {
      ['r-big', 's-nenkin', 'j-nenkin'].forEach(function (id) { setText(id, DASH); });
      setText('r-detail', '');
      return;
    }
    setText('r-big', yen(r.shotoku.nenkin));
    setText('r-detail', '住民税（' + r.nendo + '） ' + yen(r.jumin.nenkin));
    setText('s-nenkin', yen(r.shotoku.nenkin));
    setText('j-nenkin', yen(r.jumin.nenkin));
    window.yzUsed?.();
  }

  $('form').addEventListener('input', render);
  $('form').addEventListener('change', render);

  // 確認日: 申告書の欄を確かめた日（lib/hoken.js の CHECKED）。12 か月たったら注意の色
  (function () {
    var c = H.CHECKED.split('-');
    setText('asof-date', Number(c[0]) + '年' + Number(c[1]) + '月' + Number(c[2]) + '日');
    var now = new Date();
    if ((now.getFullYear() - c[0]) * 12 + (now.getMonth() + 1 - c[1]) >= TAX.STALE_MONTHS) $('asof').classList.add('is-stale');
  })();

  render();
})();
