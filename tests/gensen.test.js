// 源泉徴収票の見方と手取りのテスト: node --test tests/*.test.js
// 記載例の再現は acceptance.test.js（ACCEPTANCE 2.7）。ここは内訳の写し方・出さない条件・保存
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const G = require('../lib/gensen.js');
const J = require('../lib/juminzei.js');
const JV = require('../lib/juminzei-values.js');

const KISAI2 = { shiharai: 5870000, kyuyoGo: 4254400, kojoGoukei: 2636110, gensen: 82500, shakai: 836110, spouseKojo: 380000, spouseShotoku: 0, other: 1 };

test('手取りは住民税の月額 × 12 も引く', () => {
  const r = G.calc(Object.assign({ juminMonth: 15000 }, KISAI2));
  assert.equal(r.juminYear, 180000);
  assert.equal(r.tedori, 5870000 - 82500 - 836110 - 180000);
});

test('課税される所得は ② − ③ の 1,000 円未満切り捨て、税率は速算表から', () => {
  const r = G.calc(KISAI2);
  assert.equal(r.taxable, 1618000);
  assert.equal(r.rate, 5);
});

test('上限の目安は住民税の計算（令和9年度）と同じ値', () => {
  const r = G.calc(KISAI2);
  const ci = G.toCalcInput(G.normalizeInput(KISAI2));
  assert.equal(r.furusato.limit, J.calc(ci, JV.CURRENT).furusato.limit);
  assert.equal(r.furusato.limit, 56255);
  assert.equal(r.furusato.year, '令和8年');   // 令和9年度の住民税から引かれるのは令和8年中の寄附
});

test('内訳が空なら上限の目安を出さず「票の内訳を入れると出ます。」', () => {
  const r = G.calc({ shiharai: 5870000, kyuyoGo: 4254400, kojoGoukei: 2636110, gensen: 82500, shakai: 836110 });
  assert.equal(r.furusato, null);
  assert.equal(r.check.message, '票の内訳を入れると出ます。');
});

test('「内訳の欄はどれも空欄」なら、空のまま突き合わせる', () => {
  const r = G.calc({ shiharai: 5000000, kyuyoGo: 3560000, kojoGoukei: 1790000, gensen: 90300, shakai: 750000, blank: true });
  assert.equal(r.check.status, 'ok');
  assert.ok(r.furusato.limit > 0);
});

test('票と合わなければ出さず、どの欄が合わないかを返す', () => {
  const r = G.calc(Object.assign({}, KISAI2, { other: 0 }));
  assert.equal(r.check.status, 'mismatch');
  assert.equal(r.furusato, null);
  const row = r.check.rows.find((x) => x.label === '所得控除の額の合計額');
  assert.equal(row.hyo, 2636110);
  assert.notEqual(row.calc, 2636110);
});

test('合わないとき（Q-2338）: 去年の票・②・③・④ のどれが合わないかを言う', () => {
  const B = { shiharai: 4200000, kyuyoGo: 2920000, kojoGoukei: 1650000, gensen: 64800, shakai: 610000, blank: true };
  const msg = (o) => { const r = G.calc(Object.assign({}, B, o)); assert.equal(r.check.status, 'mismatch'); assert.equal(r.furusato, null); return r.check.message; };
  assert.equal(G.calc(B).check.status, 'ok');
  // 令和8年分の計算とは ③④ が合わず、令和7年分の票としては 1 円まで合う
  assert.match(msg({ kojoGoukei: 1490000, gensen: 73000 }), /^③・④ が、令和8年分の計算と合わず、令和7年分の計算と合います。票の年を.*令和8年分の票で出ます。$/);
  assert.match(msg({ kyuyoGo: 2930000 }), /^② が、① からの計算（2,920,000円）と合いません。/);
  assert.ok(!msg({ kyuyoGo: 2930000 }).includes('所得金額調整控除額'));
  assert.match(G.calc({ shiharai: 9620000, kyuyoGo: 7558000, kojoGoukei: 1, gensen: 1, shakai: 1, blank: true }).check.message, /所得金額調整控除額の入れ忘れ/);
  assert.match(msg({ kojoGoukei: 1560000 }), /^③ が、.* 90,000円 少なく.*④ は計算と合うので、③ の写し違い/);
  assert.match(msg({ kojoGoukei: 2030000, gensen: 45400 }), /^③ が、.* 380,000円 多く.*④ は ③ と合うので、⑤ の写し違いか、内訳の入れ忘れ/);
  assert.match(msg({ kojoGoukei: 1660000, gensen: 99900 }), /④ も合いません。③・④・⑤/);
  assert.match(msg({ gensen: 64000 }), /^④ が、計算より 800円 少なく.*③ は合っている.*入れ忘れ/);
  assert.match(msg({ gensen: 68400 }), /^④ が、計算より 3,600円 多く/);
});

test('画面（Q-2338）: 票が無い人の折りたたみが在り、期限・届出書・住民税の計算へ行ける', () => {
  const page = fs.readFileSync(path.join(__dirname, '..', 'gensen/index.html'), 'utf8');
  const i = page.indexOf('id="d-nashi"');
  assert.ok(i > page.indexOf('</section>'), '1 画面目の後ろ（v3 の頁）');
  const box = page.slice(i, page.indexOf('</details>', i));
  for (const s of ['翌年1月31日', '1か月以内', '源泉徴収票不交付の届出書', 'hotei/23100017.htm', 'href="../juminzei/"']) assert.ok(box.includes(s), s);
});

test('年末調整をしていない票・特定親族 2 人以上・障害者が多すぎるときは出さない', () => {
  assert.equal(G.calc(Object.assign({ mitei: true }, KISAI2)).check.status, 'need');
  assert.equal(G.calc(Object.assign({ tokushin: 2, tokushinKojo: 1020000 }, KISAI2)).check.status, 'error');
  assert.equal(G.calc(Object.assign({ shogaiIppan: 5 }, KISAI2)).check.status, 'error');
});

test('地震保険料: 控除額から旧長期損害保険料の分を引いて戻す（44,800 − 14,800 → 30,000）', () => {
  const ci = G.toCalcInput(G.normalizeInput({ shiharai: 1, jishinKojo: 44800, oldLong: 19600 }));
  assert.deepEqual(ci.jishin, { jishin: 30000, oldLong: 19600 });
});

test('住民税の計算に所得金額調整控除を入れると、合計所得が 11 万 2 千円下がる（記載例 1 の給与）', () => {
  const a = J.calc({ income: 9620000 }, JV.CURRENT), b = J.calc({ income: 9620000, chosei: true }, JV.CURRENT);
  assert.equal(a.goukei - b.goukei, 112000);
});

test('入力の正規化と書き出し・読み込み', () => {
  const d = G.normalizeInput({ shiharai: '5,870,000', rojin: 1, rojinDokyo: 3, self: 'x', other: -1 });
  assert.equal(d.shiharai, 5870000);
  assert.equal(d.rojinDokyo, 1);
  assert.equal(d.self, 'none');
  assert.equal(d.other, 0);
  const back = G.fromExportFile(JSON.parse(JSON.stringify(G.toExportFile(KISAI2, new Date('2026-11-03T00:00:00Z')))));
  assert.equal(back.ok, true);
  assert.deepEqual(back.data, G.normalizeInput(KISAI2));
  assert.equal(G.fromExportFile({ tool: 'seido-keisan-shobyo', version: 1, data: {} }).ok, false);
});

test('画面と使い方: 図（SVG に title）・FAQ の「いつもらえる」・行き来のリンク・審査中は画面に広告の script なし', () => {
  const root = path.join(__dirname, '..');
  const page = fs.readFileSync(path.join(root, 'gensen/index.html'), 'utf8');
  const guide = fs.readFileSync(path.join(root, 'gensen/guide.html'), 'utf8');
  assert.match(page, /<svg class="hyo"[^>]*role="img"[^>]*aria-labelledby="zu-t">\s*<title id="zu-t">/);
  assert.ok(guide.includes('いつもらえますか'));
  assert.ok(guide.includes('翌年1月31日'));
  assert.ok(page.includes('href="./guide.html'));
  assert.ok(fs.readFileSync(path.join(root, 'index.html'), 'utf8').includes('href="./gensen/"'));
  assert.ok(!/pagead2/.test(page));
  // 給与所得の表は require では読めても、画面では script で読まないと計算が落ちる（2026-11-03 に一度落とした）
  assert.ok(page.indexOf('../lib/kyuyo-table-2026.js') < page.indexOf('../lib/tax2026.js'));
});

test('税率は所得税の速算表の 7 段（年末調整の表に無い 1,805 万円超も。給与 2,000 万円を超える票）', () => {
  const rate = (kyuyoGo, kojoGoukei) => G.calc({ shiharai: 22000000, kyuyoGo, kojoGoukei }).rate;
  assert.equal(rate(20050000, 1500000), 40);
  assert.equal(rate(18050000, 0), 40);
  assert.equal(rate(18051000, 0), 40);
  assert.equal(rate(39999000, 0), 40);
  assert.equal(rate(40000000, 0), 45);
  const r = G.calc({ shiharai: 22000000, kyuyoGo: 20050000, kojoGoukei: 1500000, gensen: 4000000, shakai: 1500000, juminMonth: 100000, blank: true });
  assert.equal(r.tedori, 22000000 - 4000000 - 1500000 - 1200000);
  assert.equal(r.check.status, 'error');   // 上限の目安は出さない（年末調整の対象外）
  // 画面では script で読まないと計算が落ちる
  const page = fs.readFileSync(path.join(__dirname, '..', 'gensen/index.html'), 'utf8');
  const at = page.indexOf('<script src="../lib/sokusan.js">');
  assert.ok(at > 0 && at < page.indexOf('<script src="../lib/gensen.js">'));
});

test('「その他」の扶養が 16〜18 歳（新生命保険料の控除が 6 万円まで）の票も合う。票は年齢を分けない', () => {
  const T = { shiharai: 6000000, kyuyoGo: 4360000, kojoGoukei: 2380000, gensen: 102600, shakai: 900000, other: 1, newIppan: 120000 };
  const r = G.calc(T);
  assert.equal(r.check.status, 'ok');
  assert.ok(r.check.rows.every((x) => x.hyo === x.calc));
  const jumin = (age) => J.calc(Object.assign(G.toCalcInput(G.normalizeInput(T)), { relatives: [{ age, incomeType: 'shotoku', amount: 0, shogai: 'none' }] }), JV.CURRENT).furusato.limit;
  assert.equal(r.furusato.limit, jumin('16-18'));
  // 23 歳以上の票は今までどおり。どちらでも合わない票の文は、23 歳以上の計算と比べる
  const old = G.calc(Object.assign({}, T, { kojoGoukei: 2360000, gensen: 104600 }));
  assert.equal(old.check.status, 'ok');
  assert.equal(old.furusato.limit, jumin('23-69'));
  const ng = G.calc(Object.assign({}, T, { kojoGoukei: 2400000 }));
  assert.equal(ng.check.status, 'mismatch');
  assert.equal(ng.check.rows[1].calc, 2360000);
  // 扶養が居ない票は、計算し直さない
  assert.equal(G.calc(Object.assign({}, T, { other: 0, kojoGoukei: 2000000 })).check.status, 'mismatch');
});
