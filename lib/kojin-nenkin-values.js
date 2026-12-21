// ===========================
// 個人年金保険料控除の使い方の頁（nenmatsu/kojin-nenkin/guide.html）が挙げる出典と、出典ごとの確かめた日（yorozu-plans Q-2184・D1870）
// 計算の値は lib/tax2026.js・lib/juminzei-values.js が持つ。ここは出典の一覧と確かめた日だけを持つ。
// checked の無い出典は、頁の最終確認日（lib/hoken.js の CHECKED）に確かめた物。
// checked の在る出典は、その日に原文を読んで頁の字を書いた・確かめた記録がある物（yorozu-plans の BUILDLOG・commit。D1880）:
//   No.1141 … 2026-12-17 夜間の Q-2117（seido-keisan 00ad715。要件 (イ)(ロ)(ハ) の字に沿って頁を書いた）
//   No.2030 … lib/hoken-guide-values.js の TA2030 を使う（頁をまたいで 1 つ。D1888）
// No.1140 は 12-17 に開いた記録が「外れ」の字だけなので、頁の最終確認日の出典
// 頁の出典の一覧と日付の突き合わせは tests/guide-source-date.test.js（guide-source-date.values.json の rows）
// ===========================
(function (root) {
  'use strict';

  var EGOV = 'https://laws.e-gov.go.jp/law/';
  var NTA = 'https://www.nta.go.jp/';
  var TA = NTA + 'taxes/shiraberu/taxanswer/shotoku/';
  var H = typeof module !== 'undefined' && module.exports ? require('./hoken-guide-values.js') : root.HokenGuideValues;

  var SOURCES = [
    { key: 'shotoku', label: '所得税法（76条 生命保険料控除）', url: EGOV + '340AC0000000033' },
    { key: 'chiho', label: '地方税法（34条・314条の2第1項5号 住民税の生命保険料控除）', url: EGOV + '325AC0000000226' },
    { key: 'nencho', label: '国税庁「令和8年分 年末調整のしかた」24〜26ページ', url: NTA + 'publication/pamph/gensen/nencho2026/pdf/107.pdf' },
    { key: 'kisairei', label: '国税庁「令和8年分 給与所得者の保険料控除申告書の記載例」', url: NTA + 'publication/pamph/gensen/nencho2026/pdf/307.pdf' },
    { key: 'ta1140', label: '国税庁 タックスアンサー No.1140 生命保険料控除', url: TA + '1140.htm' },
    { key: 'ta1141', label: '国税庁 タックスアンサー No.1141 生命保険料控除の対象となる保険契約等', url: TA + '1141.htm', checked: '2026-12-17' },
    H.TA2030,
  ];

  var V = { SOURCES: SOURCES };

  if (typeof module !== 'undefined' && module.exports) module.exports = V;
  else root.KojinNenkinValues = V;
})(this);
