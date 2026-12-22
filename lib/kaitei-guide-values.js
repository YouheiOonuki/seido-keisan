// ===========================
// 制度の改定カレンダーの頁（kaitei/index.html）の「確定申告はいつから？」の節が挙げる出典と、出典ごとの確かめた日（yorozu-plans Q-2229・D1870・D1888）
// 一覧の出典は lib/kaitei-values.js（配られる生成物）が持つ。
//   暮らしの税情報 … 2026-11-05（この節を書いた日。seido-keisan 1a1abab）
//   No.2030 … lib/hoken-guide-values.js の TA2030 を使う（頁をまたいで 1 つ。D1888）
// CHECKED は頁の最終確認日 = この頁の出典のうち、いちばん古い確かめた日。tools/build-kaitei.mjs が頁の頭に書き込む（手で直さない）。
// 書き出しとテストだけが使う（画面の script は読まず、確認日の注意は頁の頭の日付から数える）。突き合わせは tests/guide-source-date.test.js・tests/guide-date.test.js
// ===========================
'use strict';

const K = require('./kaitei-values.js');
const { TA2030 } = require('./hoken-guide-values.js');

const SOURCES = [
  { key: 'kurashi06', label: '国税庁「暮らしの税情報（令和8年度版）申告と納税」', url: 'https://www.nta.go.jp/publication/pamph/koho/kurashi/html/06_1.htm', checked: '2026-11-05' },
  TA2030,
];

module.exports = {
  CHECKED: [K.CHECKED, ...[...K.SOURCES, ...SOURCES].map((s) => s.checked)].filter(Boolean).sort()[0],
  SOURCES,
};
