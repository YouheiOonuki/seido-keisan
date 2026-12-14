// 退職金の税金の使い方ページ（/seido-keisan/taishoku/guide.html。Q-959、yorozu-plans 企画書 114 の 9 章）の決まり
// (1) 例の数と FAQ の数が、lib/taishoku.js の結果と同じ（字を直さずに lib の数を確かめる）
// (2) FAQ の JSON-LD と本文の #faq が同じ字
// (3) 控除・率・端数の字が、値の表（lib/taishoku-values.js）と同じ
// (4) sitemap に画面と使い方ページを足し、入口に画面への行を足す（D1676）
// (5) 入口（root の index.html）に退職金の画面・使い方ページを足していない（D855）
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const T = require('../lib/taishoku.js');
const V = require('../lib/taishoku-values.js');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const guide = read('taishoku/guide.html');
const yen = (n) => n.toLocaleString('en-US') + '円';
const text = (h) => h.replace(/<[^>]+>/g, '');

test('例（勤続 30 年・2,500万円）の数が lib の結果と同じ', () => {
  const r = T.calc({ amount: 25000000, years: 30, months: 0 }).now;
  assert.equal(r.kojo, 15000000);
  assert.equal(r.kazei, 5000000);
  assert.equal(r.gensen, 584522);
  assert.equal(r.jumin.total, 500000);
  assert.equal(r.tedori, 23915478);
  const ex = guide.match(/<p>手取りと税金の目安が出ます。例: [^<]*<\/p>/g);
  assert.equal(ex && ex.length, 1, '例の段落は 1 つ');
  for (const s of ['勤続 30 年', '2,500万円', '1,500万円', yen(r.kazei), yen(r.tedori)]) assert.ok(ex[0].includes(s), s);
  const faq = guide.match(/<dd>退職金から退職所得控除額[^<]*<\/dd>/)[0];
  assert.ok(faq.includes(yen(r.gensen)) && faq.includes(yen(r.jumin.total)));
});

test('申告書なしの例（800万円 → 1,633,600円）と国税庁の例 2 つが lib の結果と同じ', () => {
  assert.equal(T.calc({ amount: 8000000, years: 10, months: 2 }).now.noShinkoku, 1633600);
  assert.equal(T.calc({ amount: 8000000, years: 10, months: 2 }).now.gensen, 91890);
  assert.equal(T.calc({ amount: 23000000, years: 29, months: 2 }).now.gensen, 380322);
  for (const s of ['1,633,600円', '91,890円', '380,322円']) assert.ok(guide.includes(s), s);
  assert.equal(T.years(1, 3), 2);
  assert.ok(guide.includes('勤続 1 年 3 か月は 2 年です'));
});

test('FAQ の JSON-LD と #faq が同じ字', () => {
  const ld = JSON.parse(guide.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const qa = ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]);
  const dl = guide.match(/<dl class="faq">([\s\S]*?)<\/dl>/)[1];
  const dts = [...dl.matchAll(/<dt>([\s\S]*?)<\/dt>/g)].map((m) => text(m[1]));
  const dds = [...dl.matchAll(/<dd>([\s\S]*?)<\/dd>/g)].map((m) => text(m[1]));
  assert.equal(qa.length, 5);
  assert.deepEqual(qa, dts.map((q, i) => [q, dds[i]]));
});

test('控除・率・端数の字が値の表と同じ', () => {
  const k = V.kojo;
  assert.deepEqual([k.perYear, k.min, k.pivot, k.base, k.perYearOver, k.shogai], [400000, 800000, 20, 8000000, 700000, 1000000]);
  assert.ok(guide.includes('40万円 × 勤続年数') && guide.includes('80万円') && guide.includes('800万円 ＋ 70万円 ×（勤続年数 − 20 年）') && guide.includes('100万円を加えます'));
  assert.equal(V.short.years, 5);
  assert.equal(V.short.limit, 3000000);
  assert.equal(V.short.half, 1500000);
  assert.ok(guide.includes('勤続 5 年以下') && guide.includes('300万円') && guide.includes('150万円'));
  assert.equal(V.gensen, 1021);
  assert.equal(V.noShinkoku, 2042);
  assert.ok(guide.includes('102.1%') && guide.includes('20.42%'));
  assert.deepEqual([V.jumin.shi, V.jumin.ken, V.jumin.unit, V.jumin.taxUnit], [6, 4, 1000, 100]);
  assert.ok(guide.includes('6%（市町村民税）と 4%（道府県民税）') && guide.includes('100円未満'));
  assert.ok(guide.includes('最終確認日 <time datetime="' + V.CHECKED + '">'));
});

test('出典の URL は値の表の SOURCES と同じ（No.2260 を足して 4 つ）', () => {
  const urls = V.SOURCES.map((s) => s.url);
  assert.equal(urls.length, 3);
  for (const u of urls) assert.ok(guide.includes('href="' + u + '"'), u);
  assert.ok(guide.includes('href="https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/2260.htm"'));
});

test('sitemap に画面と使い方ページ、入口に画面への行が 1 つ（D1676）', () => {
  const sm = read('sitemap.xml');
  const B = 'https://yorozu-craft.com/seido-keisan/taishoku/';
  assert.ok(sm.includes('<loc>' + B + 'guide.html</loc>'));
  assert.ok(sm.includes('<loc>' + B + '</loc>'));
  assert.equal((read('index.html').match(/href="\.\/taishoku\/"/g) || []).length, 1);
});

test('使い方ページから画面へ行ける。広告の script は他の使い方ページと同じ型', () => {
  assert.ok(guide.includes('href="./"'));
  assert.ok(guide.includes('<link rel="canonical" href="https://yorozu-craft.com/seido-keisan/taishoku/guide.html">'));
  assert.doesNotMatch(guide, /localStorage|fetch\(|XMLHttpRequest|sendBeacon/);
});

test('申告書の語の説明は「申告書と確定申告」の最初の文に 1 回だけ。FAQ には足さない（Q-2059）', () => {
  const NOTE = '退職所得の受給に関する申告書（退職の時に勤め先へ出す紙）';
  const shinkoku = guide.slice(guide.indexOf('id="shinkoku"'), guide.indexOf('id="basis"'));
  const faq = guide.slice(guide.indexOf('id="faq"'));
  assert.ok(text(shinkoku).includes(NOTE));
  assert.equal(guide.split('（退職の時に勤め先へ出す紙）').length - 1, 1);
  assert.ok(!faq.includes('（退職の時に勤め先へ出す紙）'));
});
