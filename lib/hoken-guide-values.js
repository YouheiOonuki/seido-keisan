// ===========================
// 生命保険料控除・地震保険料控除の使い方の頁（nenmatsu/hoken/guide.html・nenmatsu/jishin/guide.html）が挙げる出典と、
// 出典ごとの確かめた日（yorozu-plans Q-2184・D1870・D1880）
// 計算の値は lib/hoken.js・lib/tax2026.js・lib/juminzei-values.js が持つ。ここは出典の一覧と確かめた日だけを持つ。
// checked の無い出典は、頁の最終確認日（lib/hoken.js の CHECKED）に確かめた物。
// checked の在る出典は、その日に原文を読んで頁の字を確かめた記録がある物（yorozu-plans の BUILDLOG・commit）:
//   No.2030 … 2026-11-05（kaitei の行の確認日。seido-keisan 1a1abab）。同じ URL は頁をまたいでも同じ出典として、11-05・11-12・12-15 のうち
//             いちばん古い日を 1 つだけここに持つ（yorozu-plans D1888）。2030 を挙げる頁の値のファイルは、この TA2030 を使う
// 平成18年法律第7号の附則は、地方税法と同じ URL（地方税法の XML に改正法の附則として入っている）で、同じ出典として
// 確かめた日を 1 つにする（2 つの日のうち古い方 = 頁の最終確認日。D1880）
// 頁の出典の一覧と日付の突き合わせは tests/guide-source-date.test.js（guide-source-date.values.json の rows）
// ===========================
(function (root) {
  'use strict';

  var EGOV = 'https://laws.e-gov.go.jp/law/';
  var NTA = 'https://www.nta.go.jp/';
  var TA = NTA + 'taxes/shiraberu/taxanswer/shotoku/';

  var TA2030 = { key: 'ta2030', label: '国税庁 タックスアンサー No.2030 還付申告', url: TA + '2030.htm', checked: '2026-12-26' };

  var SOURCES = [
    { key: 'shotoku', label: '所得税法（76条 生命保険料控除・77条 地震保険料控除）', url: EGOV + '340AC0000000033' },
    { key: 'chiho', label: '地方税法（34条・314条の2 住民税の生命保険料控除・地震保険料控除）', url: EGOV + '325AC0000000226' },
    { key: 'h18', label: '地方税法等の一部を改正する法律（平成18年法律第7号）附則第11条第5項第2号・附則第5条第5項第2号（旧長期損害保険料）', url: EGOV + '325AC0000000226' },
    { key: 'nencho', label: '国税庁「令和8年分 年末調整のしかた」24〜26ページ', url: NTA + 'publication/pamph/gensen/nencho2026/pdf/107.pdf' },
    { key: 'kisairei', label: '国税庁「令和8年分 給与所得者の保険料控除申告書の記載例」', url: NTA + 'publication/pamph/gensen/nencho2026/pdf/307.pdf' },
    TA2030,
  ];

  var V = { SOURCES: SOURCES, TA2030: TA2030 };

  if (typeof module !== 'undefined' && module.exports) module.exports = V;
  else root.HokenGuideValues = V;
})(this);
