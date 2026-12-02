'use strict';
// 型 A: <main> の最初の段落は答えの文、前の最初の段落はその後ろ（下ごしらえは同じフォルダの answer-first.js。正本は youheioonuki.github.io の tools/common/answer-first.js）。
// 足した回: yorozu-plans D976・Q-1191
const { answerFirst } = require('./answer-first.js');

const PAGES = [
  ['nenmatsu/guide.html',
    '年末調整で戻る額は、1年間の給与から計算し直した所得税（年調年税額）と、毎月の給与から引かれた源泉徴収税額の合計との差です。年調年税額は、算出所得税額から住宅借入金等特別控除額を引き、102.1% を掛けた額（100円未満切り捨て）です。',
    '<a href="./">▶ 年末調整の計算（令和8年分）を使う</a>'],
  ['shobyo/guide.html',
    '傷病手当金の1日あたりの額は、支給開始日の属する月以前の直近の継続した12か月の標準報酬月額の平均 ÷ 30（10円未満四捨五入）× 2/3（1円未満四捨五入）です。仕事に就けなくなった日から連続した3日が待期で、4日目から支給されます。',
    '<a href="./">▶ 傷病手当金の計算を使う</a>'],
];

answerFirst(PAGES);
