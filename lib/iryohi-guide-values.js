// ===========================
// 医療費控除の使い方の頁（iryohi/guide.html）が挙げる出典と、出典ごとの確かめた日（yorozu-plans Q-2229・D1870・D1888）
// 計算の値と 2030 のほかの出典は lib/iryohi-values.js が持つ（2026-11-12 に確かめた物）。
//   No.2030 … lib/hoken-guide-values.js の TA2030 を使う（頁をまたいで 1 つ。D1888）
// CHECKED は頁の最終確認日 = この頁の出典のうち、いちばん古い確かめた日。
// 頁とテストだけが使う（画面の script は読まない）。突き合わせは tests/guide-source-date.test.js・tests/guide-date.test.js
// ===========================
'use strict';

const I = require('./iryohi-values.js');
const { TA2030 } = require('./hoken-guide-values.js');

const SOURCES = [...I.SOURCES, TA2030];

module.exports = {
  CHECKED: [I.CHECKED, TA2030.checked].sort()[0],
  SOURCES,
};
