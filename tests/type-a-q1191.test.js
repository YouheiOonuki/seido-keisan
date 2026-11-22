'use strict';
// 型 A（yorozu-plans D976・Q-1191）: <main> の最初の段落は答えの文。今の最初の段落（「▶ …」のリンク）は字を変えずにその後ろ。
// title・description・h1 は変えない（このテストは見ない。字は行のまま）
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const firstP = html => {
  const main = html.slice(html.indexOf('<main'));
  return { main, text: main.match(/<p\b[^>]*>([\s\S]*?)<\/p>/)[1] };
};

const PAGES = [
  ['nenmatsu/guide.html',
    '年末調整で戻る額は、1年間の給与から計算し直した所得税（年調年税額）と、毎月の給与から引かれた源泉徴収税額の合計との差です。年調年税額は、課税給与所得金額（1,000円未満切り捨て）から速算表で算出所得税額を出し、住宅借入金等特別控除額を引いて 102.1% を掛けた額（100円未満切り捨て）です。',
    '<a href="./">▶ 年末調整の計算（令和8年分）を使う</a>'],
  ['shobyo/guide.html',
    '傷病手当金の1日あたりの額は、支給開始日の属する月以前の直近の継続した12か月の標準報酬月額の平均 ÷ 30（10円未満四捨五入）× 2/3（1円未満四捨五入）です。仕事に就けなくなった日から連続した3日が待期で、4日目から支給されます。',
    '<a href="./">▶ 傷病手当金の計算を使う</a>'],
];

for (const [file, answer, link] of PAGES) {
  test(`型 A: ${file} の最初の段落は答えの文、リンクの段落はその後ろ`, () => {
    const { main, text } = firstP(read(file));
    assert.equal(text, answer);
    assert.ok(main.indexOf(link) > main.indexOf(answer));
  });
}
