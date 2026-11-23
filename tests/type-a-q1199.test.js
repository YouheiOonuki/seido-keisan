'use strict';
// 型 A（yorozu-plans D992・Q-1199）: <main> の最初の段落は答えの文。今の最初の段落（「▶ …」のリンク）は字を変えずにその後ろ。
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
  ["dattai-ichiji/guide.html",
    "脱退一時金は、国民年金と厚生年金を別々に判定し、それぞれ 6 月以上が必要です。国民年金は最後に納めた月の年度の表の額、厚生年金は平均標準報酬額 × 支給率（6 月の 0.5 〜 60 月の 5.5）です。厚生年金の脱退一時金は 20.42% が源泉徴収され、退職所得の選択課税の申告で、還付を受けられる場合があります。",
    "▶ 脱退一時金の計算を使う"],
  ["iryohi/guide.html",
    "医療費控除額は、（医療費 − 補てん額）− 10万円（総所得金額等200万円未満は5%）で、最高200万円です。戻る所得税は、控除を入れる前と後の税額の差で、住民税は控除額 × 10% が目安です。",
    "▶ 医療費控除の計算（令和8年分）を使う"],
  ["yobosesshu/guide.html",
    "予防接種の「生後2か月に達した日」は、2か月後の同じ日の前日です。5月10日生まれなら7月9日です。同じ日が無い月は、その月の末日です（厚生労働省の事務連絡 平成26年3月11日）。「1歳に至るまで」は、1歳の誕生日の前日まで受けられます。",
    "▶ 生年月日から予防接種の日付の一覧を出す"],
];

for (const [file, answer, link] of PAGES) {
  test(`型 A: ${file} の最初の段落は答えの文、リンクの段落はその後ろ`, () => {
    const { main, text } = firstP(read(file));
    assert.equal(text, answer);
    assert.ok(main.indexOf(link) > main.indexOf(answer));
    assert.equal(main.split(answer).length - 1, 1);
  });
}
