// 医療費控除の計算のテスト: node --test tests/*.test.js
// 期待値は所得税法 73条・89条、租税特別措置法 41条の17、国税庁の明細書の計算欄・タックスアンサー・記載例から写した
// （出典は lib/iryohi-values.js の SOURCES）
const test = require('node:test');
const assert = require('node:assert/strict');
const I = require('../lib/iryohi.js');
const V = require('../lib/iryohi-values.js');
const TAX = require('../lib/tax2026.js');
const N = require('../lib/nenmatsu.js');

// --- 国税庁「医療費控除を受ける方の記載例」（令和2年分）: 給与 7,140,000円、源泉徴収票の所得控除の合計 3,269,196円、
//     医療費 500,000円・補てん 200,000円 → 控除 200,000円、所得税 92,800円 ＋ 復興 1,948円 ＝ 94,748円、源泉 110,300円 → 還付 15,552円
test('国税庁の記載例（給与 714万円・医療費 50万円・補てん 20万円）を 1 円まで再現する', () => {
  const r = I.calc({ hiyo: 500000, hoten: 200000, mode: 'kyuyo', income: 7140000, kojo: 3269196 });
  assert.equal(r.ready, true);
  assert.equal(r.shotoku, 5326000);                 // 記載例の給与所得 5,326,000円（7,140,000 × 90% − 1,100,000。令和8年分の表でも同じ）
  assert.equal(r.iryohi.c, 300000);
  assert.equal(r.iryohi.e, 266300);                 // 明細書の E（5,326,000 × 0.05）
  assert.equal(r.iryohi.f, 100000);
  assert.equal(r.kojo, 200000);
  assert.equal(r.tax.before.total, 110300);         // 記載例の源泉徴収税額（年末調整の年税額）
  assert.equal(r.tax.after.taxable, 1856000);
  assert.equal(r.tax.after.kijun, 92800);
  assert.equal(r.tax.after.fukko, 1948);
  assert.equal(r.tax.after.total, 94748);
  assert.equal(r.tax.refund, 15552);
  assert.equal(r.jumin, 20000);
  assert.equal(r.total, 35552);
});

test('所得の金額で入れても記載例と同じ（前後とも確定申告の計算）', () => {
  const r = I.calc({ hiyo: 500000, hoten: 200000, mode: 'shotoku', shotoku: 5326000, kojo: 3269196 });
  assert.equal(r.kojo, 200000);
  // 前: 2,056,000 × 10% − 97,500 = 108,100、＋ 2,270 = 110,370（100円未満を切り捨てない）
  assert.equal(r.tax.before.total, 110370);
  assert.equal(r.tax.refund, 110370 - 94748);
});

// --- 10万円と 5% の境目（総所得金額等 200万円） ---
test('総所得金額等 200万円の境目: 200万円未満は 5%、以上は 10万円', () => {
  assert.equal(I.iryohiKojo(300000, 0, 1999999).f, 99999);
  assert.equal(I.iryohiKojo(300000, 0, 2000000).f, 100000);
  assert.equal(I.iryohiKojo(300000, 0, 2000001).f, 100000);
  assert.equal(I.iryohiKojo(300000, 0, 10000000).f, 100000);
  assert.equal(I.iryohiKojo(300000, 0, 1000000).f, 50000);
  assert.equal(I.iryohiKojo(300000, 0, 1000019).e, 50000);   // 5% は 1 円未満切り捨て（明細書の計算欄）
  assert.equal(I.iryohiKojo(60000, 0, 1000000).kojo, 10000); // 10万円以下でも控除が出る
});

test('給与だけなら 令和8年分で収入 297万2千円未満が 5% の側（給与所得 1,997,600円 → 2,000,400円）', () => {
  assert.equal(I.kyuyoShotoku(2971999).value, 1997600);
  assert.equal(I.kyuyoShotoku(2972000).value, 2000400);
  assert.equal(I.calc({ hiyo: 150000, mode: 'kyuyo', income: 2971999, kojo: 0 }).iryohi.f, 99880);
  assert.equal(I.calc({ hiyo: 150000, mode: 'kyuyo', income: 2972000, kojo: 0 }).iryohi.f, 100000);
});

// --- 上限 200万円 ---
test('医療費控除の上限 200万円', () => {
  assert.deepEqual([I.iryohiKojo(2100000, 0, 5000000).kojo, I.iryohiKojo(2100000, 0, 5000000).capped], [2000000, false]);
  assert.deepEqual([I.iryohiKojo(2100001, 0, 5000000).kojo, I.iryohiKojo(2100001, 0, 5000000).capped], [2000000, true]);
  assert.equal(I.iryohiKojo(9000000, 1000000, 5000000).kojo, 2000000);
  assert.equal(I.iryohiKojo(2100000, 1, 5000000).kojo, 1999999);
});

// --- セルフメディケーション税制 ---
test('令和9年分から増える対象は、支払った日の境と一緒に書く。計算は令和8年分のまま（Q-2664）', () => {
  const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'iryohi/index.html'), 'utf8');
  const p = /<p id="self-r9">([\s\S]*?)<\/p>/.exec(html)[1];
  for (const s of ['令和9年分から', '新型コロナの検査キット', '排卵日予測検査薬', '薬局製造販売医薬品', '2027年1月1日以後に支払った分から', '令和8年中に支払った分は対象外', '0000124853.html']) assert.ok(p.includes(s), s);
  const V = require('../lib/iryohi-values.js');
  assert.deepEqual([V.year, V.label, V.self], [2026, '令和8年分', { floor: 12000, cap: 88000 }]);
});
test('セルフメディケーション税制: 1万2千円を超える部分、8万8千円まで', () => {
  assert.equal(V.self.floor, 12000);
  assert.equal(V.self.cap, 88000);
  assert.equal(I.selfKojo(12000, 0).kojo, 0);
  assert.equal(I.selfKojo(12001, 0).kojo, 1);
  assert.equal(I.selfKojo(100000, 0).kojo, 88000);
  assert.equal(I.selfKojo(100000, 0).capped, false);
  assert.equal(I.selfKojo(100001, 0).kojo, 88000);
  assert.equal(I.selfKojo(100001, 0).capped, true);
  assert.equal(I.selfKojo(50000, 10000).kojo, 28000);   // 補てん額を引いてから
  assert.equal(I.selfKojo(5000, 9000).kojo, 0);
});

test('どちらか有利なほう（併用しない）', () => {
  const base = { mode: 'shotoku', shotoku: 3000000, kojo: 1500000 };
  // 医療費 12万円 → 通常 2万円、対象医薬品 5万円 → セルフ 3.8万円 → セルフ
  let r = I.calc({ ...base, hiyo: 120000, self: { use: true, torikumi: true, amount: 50000 } });
  assert.equal(r.iryohi.kojo, 20000);
  assert.equal(r.self.kojo, 38000);
  assert.equal(r.best, 'self');
  assert.equal(r.kojo, 38000);
  // 取組（健康診断など）がなければセルフは使えない
  r = I.calc({ ...base, hiyo: 120000, self: { use: true, torikumi: false, amount: 50000 } });
  assert.equal(r.best, 'iryohi');
  assert.equal(r.kojo, 20000);
  // 医療費 25万円 → 通常 15万円 > セルフ 8.8万円
  r = I.calc({ ...base, hiyo: 250000, self: { use: true, torikumi: true, amount: 200000 } });
  assert.equal(r.best, 'iryohi');
  assert.equal(r.kojo, 150000);
  // 同じ額なら通常の医療費控除のまま
  r = I.calc({ ...base, hiyo: 138000, self: { use: true, torikumi: true, amount: 50000 } });
  assert.equal(r.iryohi.kojo, 38000);
  assert.equal(r.best, 'iryohi');
  // 医療費を入れずにセルフだけでも計算する
  r = I.calc({ ...base, self: { use: true, torikumi: true, amount: 30000 } });
  assert.equal(r.ready, true);
  assert.equal(r.best, 'self');
  assert.equal(r.kojo, 18000);
  // どちらも 0 なら none
  r = I.calc({ ...base, hiyo: 90000 });
  assert.equal(r.best, 'none');
  assert.equal(r.total, 0);
});

// --- 所得税の速算表と税率の境目 ---
test('速算表: 1,805 万円までは年末調整の表と同じ、4,000 万円超は 45%', () => {
  for (const [upTo, pct, minus] of TAX.years[2026].sokusan) {
    const b = I.bracket(upTo);
    assert.deepEqual([b.pct, b.minus], [pct, minus], `${upTo}`);
  }
  const cases = [[1950000, 5], [1951000, 10], [3300000, 10], [3301000, 20], [6950000, 20], [6951000, 23],
    [9000000, 23], [9001000, 33], [18000000, 33], [18001000, 40], [40000000, 40], [40001000, 45]];
  for (const [t, pct] of cases) assert.equal(I.bracket(t).pct, pct, `${t}`);
  assert.equal(I.shinkokuTax(7000000).kijun, 974000);      // タックスアンサー No.2260 の具体例
  assert.equal(I.shinkokuTax(50000000).kijun, 50000000 * 45 / 100 - 4796000);
  // 税率の境目の両側で速算表がつながっている（195万円: 5% でも 10% − 97,500 でも 97,500円）
  assert.equal(I.shinkokuTax(1950000).kijun, 97500);
  assert.equal(I.shinkokuTax(1951000).kijun, 97600);
});

test('102.1%: 復興特別所得税は基準所得税額 × 2.1%（1円未満切り捨て）、年末調整は 100円未満切り捨て', () => {
  assert.equal(I.shinkokuTax(1856000).fukko, 1948);         // 92,800 × 2.1% = 1,948.8
  assert.equal(I.shinkokuTax(1856999).taxable, 1856000);    // 課税所得は 1,000円未満切り捨て
  assert.equal(I.nenchoTax(2056000).total, 110300);         // 108,100 × 102.1% = 110,370.1 → 110,300
  // 年末調整の計算（lib/nenmatsu.js）と同じ年税額になる
  const n = N.calc({ income: 5000000, shakai: 700000, withheld: 0 }, 2026);
  const r = I.calc({ hiyo: 0, mode: 'kyuyo', income: 5000000, kojo: n.kojo });
  assert.equal(r.tax.before.total, n.nenzei);
});

test('戻る所得税: 税率の中なら 控除額 × 税率 × 102.1%、境目をまたぐと前後の差', () => {
  // 課税所得 500万円（20%）から 10万円引く → 100,000 × 20% = 20,000、× 102.1% = 20,420
  let r = I.calc({ mode: 'shotoku', shotoku: 6000000, kojo: 1000000, hiyo: 200000 });
  assert.equal(r.kojo, 100000);
  assert.equal(r.tax.sameBracket, true);
  assert.equal(r.tax.refund, 20420);
  // 課税所得 200万円（10%）から 20万円引く → 5万円分は 10%、15万円分は 5%
  //   前 2,000,000×10%−97,500 = 102,500 ＋ 2,152 = 104,652、後 1,800,000×5% = 90,000 ＋ 1,890 = 91,890 → 12,762
  r = I.calc({ mode: 'shotoku', shotoku: 3000000, kojo: 1000000, hiyo: 300000 });
  assert.equal(r.kojo, 200000);
  assert.equal(r.tax.sameBracket, false);
  assert.equal(r.tax.before.total, 104652);
  assert.equal(r.tax.after.total, 91890);
  assert.equal(r.tax.refund, 12762);
});

test('税率を自分で選ぶ: 控除額 × 税率 × 102.1%', () => {
  const r = I.calc({ mode: 'shotoku', shotoku: 5000000, hiyo: 200000, rateMode: 'manual', rate: 10 });
  assert.equal(r.ready, true);                              // 所得控除の合計がなくても出る
  assert.equal(r.tax.refund, 10210);
  assert.equal(I.calc({ mode: 'shotoku', shotoku: 5000000, hiyo: 200000, rateMode: 'manual', rate: 33 }).tax.refund, 33693);
  assert.equal(I.normalizeInput({ rate: 7 }).rate, 10);     // 表にない税率は 10%
});

test('住民税の減額: 控除額 × 10%、含めないこともできる', () => {
  const on = I.calc({ mode: 'shotoku', shotoku: 4000000, kojo: 1500000, hiyo: 250000 });
  assert.equal(on.jumin, 15000);
  assert.equal(on.total, on.tax.refund + 15000);
  const off = I.calc({ mode: 'shotoku', shotoku: 4000000, kojo: 1500000, hiyo: 250000, jumin: false });
  assert.equal(off.jumin, null);
  assert.equal(off.total, off.tax.refund);
});

test('所得控除の合計がわからないとき: 社会保険料 ＋ 基礎控除（令和8年分）で見積もる', () => {
  const r = I.calc({ mode: 'kyuyo', income: 5000000, shakai: 700000, hiyo: 300000 });
  assert.equal(r.shotoku, 3560000);
  assert.equal(r.kojoTotal, 700000 + 1040000);              // 合計所得 489万円以下の基礎控除 104万円
  assert.equal(r.kojoEstimated, true);
  // 入れた所得控除の合計のほうを優先する
  assert.equal(I.calc({ mode: 'kyuyo', income: 5000000, shakai: 700000, kojo: 2000000, hiyo: 300000 }).kojoTotal, 2000000);
});

test('0・空欄・マイナス・課税所得なし', () => {
  // 必須が空なら結果なし
  let r = I.calc({});
  assert.equal(r.ready, false);
  assert.deepEqual(r.missing.sort(), ['hiyo', 'income', 'kojo']);
  r = I.calc({ hiyo: 300000, mode: 'shotoku' });
  assert.deepEqual(r.missing.sort(), ['kojo', 'shotoku']);
  // マイナス・文字は 0／空欄
  const d = I.normalizeInput({ hiyo: -5, hoten: 'abc', income: '1,000,000円', kojo: '' });
  assert.deepEqual([d.hiyo, d.hoten, d.income, d.kojo], [0, null, 1000000, null]);
  // 補てんが医療費より多い → 差引 0
  assert.equal(I.iryohiKojo(100000, 300000, 5000000).kojo, 0);
  // 所得 0 → 5% は 0、医療費の全額（補てん後）が控除
  assert.equal(I.iryohiKojo(30000, 0, 0).kojo, 30000);
  // 課税所得がない → 所得税は戻らない
  r = I.calc({ mode: 'kyuyo', income: 1500000, kojo: 1500000, hiyo: 300000 });
  assert.equal(r.tax.before.total, 0);
  assert.equal(r.tax.refund, 0);
  assert.equal(r.noTax, true);
  // 医療費 0 円
  r = I.calc({ mode: 'kyuyo', income: 5000000, kojo: 1800000, hiyo: 0 });
  assert.equal(r.ready, true);
  assert.equal(r.kojo, 0);
  assert.equal(r.total, 0);
  // 給与の収入 2,000万円超は 収入 − 195万円
  assert.equal(I.kyuyoShotoku(25000000).value, 23050000);
});

test('ファイルの書き出し・読み込み（D31）', () => {
  const data = { hiyo: 300000, hoten: 10000, mode: 'kyuyo', income: 5000000, kojo: 1800000, self: { use: true, torikumi: true, amount: 40000 }, jumin: false };
  const file = I.toExportFile(data, new Date('2026-09-24T00:00:00Z'));
  assert.equal(file.tool, 'seido-keisan-iryohi');
  assert.equal(file.version, 1);
  assert.equal(file.exportedAt, '2026-09-24T00:00:00.000Z');
  const back = I.fromExportFile(JSON.parse(JSON.stringify(file)));
  assert.equal(back.ok, true);
  assert.deepEqual(back.data, I.normalizeInput(data));
  assert.equal(I.fromExportFile({ tool: 'seido-keisan-nenmatsu', version: 1, data: {} }).ok, false);
  assert.equal(I.fromExportFile({ tool: 'seido-keisan-iryohi', version: 2, data: {} }).ok, false);
  assert.equal(I.fromExportFile(null).ok, false);
  assert.equal(I.fromExportFile({ tool: 'seido-keisan-iryohi', version: 1, data: { hiyo: -1, mode: 'x' } }).data.mode, 'kyuyo');
});

test('値と出典: 確認日と主な値', () => {
  assert.match(V.CHECKED, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(V.iryohi, { floor: 100000, pct: 5, cap: 2000000 });
  assert.equal(V.year, 2026);
  assert.ok(V.SOURCES.length >= 8);
  for (const s of V.SOURCES) assert.match(s.url, /^https:\/\/(laws\.e-gov\.go\.jp|www\.nta\.go\.jp)\//);
});

// Q-2190: 住民税の減額は、医療費控除の前の所得割を超えない（地方税法 314条の2・314条の3、所得割は課税総所得金額から）
test('住民税の減額: 給与 120 万・所得控除の合計 95 万・医療費 30 万は、所得割 1,500 円まで（控除額 × 10% の 27,700 円ではない）', () => {
  const r = I.calc({ hiyo: 300000, income: 1200000, kojo: 950000 });
  assert.equal(r.kojo, 277000);
  assert.equal(r.juminWari.before.wari, 1500);
  assert.equal(r.juminWari.after.wari, 0);
  assert.equal(r.jumin, 1500);
  const J = require('../lib/juminzei.js');
  assert.equal(J.calc({ income: 1200000 }, 2027).steps.find((x) => x.key === 'wari').amount, 1500, '住民税の計算の所得割と同じ');
});
test('住民税の減額: 所得割が非課税の人（総所得金額等 45 万以下）は 0 円で、「減りません」と読める', () => {
  const r = I.calc({ hiyo: 300000, income: 800000, kojo: 950000 });
  assert.equal(r.juminWari.before.hikazei, true);
  assert.equal(r.jumin, 0);
  assert.match(r.steps.find((x) => x.key === 'jumin').rule, /住民税は減りません/);
});
test('住民税の減額: 給与 450 万・所得控除の合計 170 万・医療費 25 万（補てん 5 万）は 10,000 円のまま（開いた時の例 15,072 円）', () => {
  const r = I.calc({ hiyo: 250000, hoten: 50000, income: 4500000, kojo: 1700000 });
  assert.equal(r.jumin, 10000);
  assert.equal(r.total, 15072);
});

// --- Q-2212: 同一生計配偶者と扶養親族の人数 ---
test('Q-2212: 給与 180 万＋配偶者（1 人）は住民税の所得割が非課税で、減額 0・「住民税は減りません」', () => {
  const r = I.calc({ income: 1800000, kojo: 1490000, hiyo: 300000, ninzu: 1 });
  assert.equal(r.jumin, 0);
  assert.equal(r.juminWari.before.hikazei || r.juminWari.before.wari === 0, true);
  assert.match(r.steps.find((s) => s.key === 'jumin').rule, /住民税は減りません/);
  assert.equal(r.ninzuMatters, true);
  assert.ok(I.calc({ income: 1800000, kojo: 1490000, hiyo: 300000 }).jumin > 0, '0 人なら減額が出る（欄が答えを変える）');
});
test('Q-2212: 給与 160 万＋配偶者は減額 0', () => {
  assert.equal(I.calc({ income: 1600000, kojo: 1390000, hiyo: 300000, ninzu: 1 }).jumin, 0);
});
test('Q-2212: 住民税の頁と同じ人で「前の所得割 − 後の所得割」が一致する（配偶者 1・扶養 2 など）', () => {
  const J = require('../lib/juminzei.js'), JV = require('../lib/juminzei-values.js');
  for (const [inc, sp, kids] of [[1800000, true, 0], [1600000, true, 0], [1500000, true, 0], [2200000, true, 2], [3000000, true, 0]]) {
    const sh = Math.round(inc * 0.15), n = (sp ? 1 : 0) + kids;
    const rel = Array.from({ length: kids }, () => ({ age: '16-18', amount: 0 }));
    const j0 = J.calc(J.normalizeInput({ income: inc, shakai: sh, spouse: { has: sp, amount: 0 }, relatives: rel }), JV.CURRENT);
    // 住民税の所得控除を合わせるため、所得税の控除の合計は「住民税の控除 + 基礎控除の差 + 人的控除の差（5 万 × 人数）」で置く
    const r0 = I.calc({ income: inc, hiyo: 300000, ninzu: n, kojo: 0 });
    assert.equal(typeof j0.kojo, 'number');
    const kojo = j0.kojo + (require('../lib/nenmatsu.js').kisoKojo(r0.shotoku, 2026) - J.kisoKojo(r0.shotoku, JV.CURRENT));
    const r = I.calc({ income: inc, hiyo: 300000, ninzu: n, kojo });
    const j1 = J.calc(J.normalizeInput({ income: inc, shakai: sh + r.kojo, spouse: { has: sp, amount: 0 }, relatives: rel }), JV.CURRENT);
    assert.equal(r.jumin, j0.wari - j1.wari, inc + ' ' + n + '人');
  }
});
test('Q-2212: 人数の欄は、人数で答えが変わる所得の人にだけ出る（450 万の例・80 万・600 万は出ない）', () => {
  assert.equal(I.calc({ hiyo: 250000, hoten: 50000, income: 4500000, kojo: 1700000 }).ninzuMatters, false);
  assert.equal(I.calc({ hiyo: 250000, hoten: 50000, income: 4500000, kojo: 1700000 }).total, 15072);
  assert.equal(I.calc({ income: 800000, hiyo: 300000 }).ninzuMatters, false);
  assert.equal(I.calc({ income: 6000000, hiyo: 300000 }).ninzuMatters, false);
  assert.equal(I.calc({ income: 2000000, hiyo: 300000 }).ninzuMatters, true);
});
test('Q-2212: 人数は 0〜5 に丸め、無い時は 0 人で今の答えのまま', () => {
  assert.equal(I.normalizeInput({}).ninzu, 0);
  assert.equal(I.normalizeInput({ ninzu: '9' }).ninzu, I.NINZU_MAX);
  assert.equal(I.normalizeInput({ ninzu: -1 }).ninzu, 0);
  assert.equal(I.calc({ income: 1200000, kojo: 950000, hiyo: 300000 }).jumin, 1500);
});

// --- Q-2214: 本人が障害者・未成年者・寡婦・ひとり親（地方税法 24条の5・295条 1項2号: 前年の合計所得金額 135 万円以下は住民税を課さない） ---
test('Q-2214: 寡婦・給与 205 万（合計所得 131 万）は住民税の減額 0・「住民税は減りません」', () => {
  const r = I.calc({ income: 2050000, hiyo: 300000, honnin: 'kafu' });
  assert.equal(r.shotoku, 1310000);
  assert.equal(r.jumin, 0);
  assert.match(r.steps.find((s) => s.key === 'jumin').rule, /住民税は減りません/);
  assert.match(r.steps.find((s) => s.key === 'jwari0').rule, /寡婦/);
  assert.equal(r.honninMatters, true);
  assert.ok(I.calc({ income: 2050000, hiyo: 300000 }).jumin > 0, '当たらないなら減額が出る（欄が答えを変える）');
  for (const h of ['shogai', 'minor', 'hitorioya']) assert.equal(I.calc({ income: 2050000, hiyo: 300000, honnin: h }).jumin, 0, h);
});
test('Q-2214: 線を 1 万円超える人（合計所得 136 万）は今の答えのまま・欄は出ない', () => {
  const base = I.calc({ income: 2100000, hiyo: 300000 });
  assert.equal(base.shotoku, 1360000);
  assert.equal(I.calc({ income: 2100000, hiyo: 300000, honnin: 'kafu' }).jumin, base.jumin);
  assert.ok(base.jumin > 0);
  assert.equal(base.honninMatters, false);
});
test('Q-2214: 住民税の頁と同じ人で「前の所得割 − 後の所得割」が一致する（寡婦・障害者・未成年者・ひとり親）', () => {
  const J = require('../lib/juminzei.js'), JV = require('../lib/juminzei-values.js');
  const selves = { kafu: { kafu: 'kafu' }, shogai: { shogai: 'ippan' }, minor: { minor: true }, hitorioya: { kafu: 'hitorioya' } };
  // 線の上（210 万）のひとり親は、住民税の頁の調整控除（ひとり親の人的控除の差）をこの道具が持たないため合わない。線の下だけを 4 つで見る
  for (const inc of [2050000, 2100000]) {
    for (const [h, self] of Object.entries(selves)) {
      if (inc > 2050000 && h === 'hitorioya') continue;
      const sh = Math.round(inc * 0.15);
      const j0 = J.calc(J.normalizeInput({ income: inc, shakai: sh, self }), JV.CURRENT);
      const r0 = I.calc({ income: inc, hiyo: 300000, honnin: h, kojo: 0 });
      // 所得税の控除の合計は「住民税の控除 + 基礎控除の差 + 寡婦控除の差（寡婦のとき）」（Q-2221）
      const kafuGap = h === 'kafu' ? require('../lib/tax2026.js').years[2026].kafu - JV.nendo[JV.CURRENT].kafu : 0;
      const kojo = j0.kojo + (require('../lib/nenmatsu.js').kisoKojo(r0.shotoku, 2026) - J.kisoKojo(r0.shotoku, JV.CURRENT)) + kafuGap;
      const r = I.calc({ income: inc, hiyo: 300000, honnin: h, kojo });
      const j1 = J.calc(J.normalizeInput({ income: inc, shakai: sh + r.kojo, self }), JV.CURRENT);
      assert.equal(r.jumin, j0.wari - j1.wari, inc + ' ' + h);
      if (inc === 2050000) assert.equal(j0.wari, 0, '住民税の頁でも非課税 ' + h);
    }
  }
});

// --- Q-2221: 寡婦は、所得税と住民税の寡婦控除の差（27万・26万）と、調整控除の人的控除の差（1万）を持つ（D1886） ---
test('Q-2221: 寡婦・給与 120〜600 万・医療費 30 万で、住民税の頁との減額のずれが 0', () => {
  const J = require('../lib/juminzei.js'), JV = require('../lib/juminzei-values.js');
  const kafuGap = require('../lib/tax2026.js').years[2026].kafu - JV.nendo[JV.CURRENT].kafu;
  assert.equal(kafuGap, 10000);
  let seen = 0;
  for (let inc = 1200000; inc <= 6000000; inc += 100000) {
    const sh = Math.round(inc * 0.15), self = { kafu: 'kafu' };
    const j0 = J.calc(J.normalizeInput({ income: inc, shakai: sh, self }), JV.CURRENT);
    const r0 = I.calc({ income: inc, hiyo: 300000, honnin: 'kafu', kojo: 0 });
    const kojo = j0.kojo + (require('../lib/nenmatsu.js').kisoKojo(r0.shotoku, 2026) - J.kisoKojo(r0.shotoku, JV.CURRENT)) + kafuGap;
    const r = I.calc({ income: inc, hiyo: 300000, honnin: 'kafu', kojo });
    const j1 = J.calc(J.normalizeInput({ income: inc, shakai: sh + r.kojo, self }), JV.CURRENT);
    assert.equal(r.jumin, j0.wari - j1.wari, String(inc));
    if (r.jumin > 0) seen++;
  }
  assert.ok(seen > 20, '減額の出る所得を走査している');
});
test('Q-2221: 寡婦の欄を選ばない人と、所得控除を入れない見積もりの答えは今のまま', () => {
  assert.equal(I.calc({ income: 1200000, kojo: 950000, hiyo: 300000 }).jumin, 1500);
  assert.equal(I.calc({ hiyo: 250000, hoten: 50000, income: 4500000, kojo: 1700000 }).total, 15072);
  const r = I.calc({ income: 3000000, hiyo: 300000, honnin: 'kafu', kojo: 1200000 });
  assert.match(r.steps.find((s) => s.key === 'jkojo').rule, /寡婦控除の差 10,000円/);
});
test('Q-2214: 本人の区分の欄は、開いた時点と 450 万の例では出ず、例の答えは 15,072 円のまま', () => {
  assert.ok(!I.calc({}).honninMatters);
  const ex = I.calc({ hiyo: 250000, hoten: 50000, income: 4500000, kojo: 1700000 });
  assert.equal(ex.honninMatters, false);
  assert.equal(ex.total, 15072);
  assert.equal(I.calc({ income: 800000, hiyo: 300000 }).honninMatters, false);
});
test('Q-2214: 本人の区分は知らない値・無い時は「当たらない」で今の答えのまま', () => {
  assert.equal(I.normalizeInput({}).honnin, 'none');
  assert.equal(I.normalizeInput({ honnin: 'x' }).honnin, 'none');
  assert.equal(I.calc({ income: 1200000, kojo: 950000, hiyo: 300000 }).jumin, 1500);
});

// 375 幅で最初の入力欄が 1 画面目の下の端（y 748／812）にあった（yorozu-plans Q-2187）。声の箱（ボタンと 4 行の例・断り）を必須の欄の後ろへ
test('画面: 最初の入力（医療費）は声の箱より前、声の箱は「くわしく」の後ろ（フォームの中）', () => {
  const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'iryohi', 'index.html'), 'utf8');
  const at = s => { const i = html.indexOf(s); assert.ok(i >= 0, s); return i; };
  assert.ok(at('id="hiyo"') < at('<div class="voice-box"'));
  assert.ok(at('<div class="voice-box"') < at('</form>'));
  assert.ok(at('id="opts"') < at('<div class="voice-box"'));
});

// --- Q-2187: 同じ医療費を 2 人それぞれの名前で申告した時を比べる（calc を 2 回） ---
const FUTARI = { hiyo: 250000, hoten: 50000, income: 4500000, kojo: 1700000 };
test('Q-2187: 1 人目 給与 450 万・控除 170 万 → 15,072 円、2 人目 給与 180 万・控除 104 万 → 15,800 円（手計算）で、2 人目が 728 円多い', () => {
  const c = I.calcFutari({ ...FUTARI, p2: { income: 1800000, kojo: 1040000 } });
  assert.deepEqual([c.first.tax.refund, c.first.jumin, c.first.total], [5072, 10000, 15072]);
  // 総所得 180万 − 74万 = 106万、足切り 5% = 53,000、控除 20万 − 53,000 = 147,000
  assert.deepEqual([c.second.shotoku, c.second.iryohi.f, c.second.kojo], [1060000, 53000, 147000]);
  // 所得税 106万 − 104万 = 2万 × 5% × 102.1% = 1,021 → 100円未満切り捨て 1,000、後は 0
  assert.equal(c.second.tax.refund, 1000);
  // 住民税 所得控除 104万 −（104万 − 43万）= 43万。市 6% と県 4% を別々に 100円未満切り捨て、調整控除は市 1,500・県 1,000
  //   前 630,000: 36,300 ＋ 24,200 = 60,500、後 483,000: 27,480 → 27,400、18,320 → 18,300 で 45,700。差 14,800
  const wari = (t) => Math.floor((t * 0.06 - 1500) / 100) * 100 + Math.floor((t * 0.04 - 1000) / 100) * 100;
  assert.deepEqual([wari(630000), wari(483000)], [60500, 45700]);
  assert.equal(c.second.jumin, 14800);
  assert.deepEqual([c.two, c.best, c.diff, c.second.total], [true, 2, 728, 15800]);
});
test('Q-2187: 2 人目の所得控除が 130 万なら 14,800 円（所得税 0）で、1 人目が 272 円多い', () => {
  const c = I.calcFutari({ ...FUTARI, p2: { income: 1800000, kojo: 1300000 } });
  assert.deepEqual([c.second.tax.refund, c.second.jumin, c.second.total], [0, 14800, 14800]);
  assert.deepEqual([c.two, c.best, c.diff], [true, 1, 272]);
});
test('Q-2187: 2 人の答えは、1 人ずつ calc に入れた答えと同じ（人数・本人の区分・セルフメディケーション税制も）', () => {
  const self = { use: true, torikumi: true, amount: 90000 };
  for (const p2 of [{ income: 1800000, kojo: 1300000, ninzu: 1 }, { income: 2050000, kojo: 1400000, honnin: 'kafu' }, { income: 7000000, kojo: 2500000 }]) {
    const c = I.calcFutari({ ...FUTARI, self, p2 });
    assert.equal(c.first.total, I.calc({ ...FUTARI, self }).total);
    assert.equal(c.second.total, I.calc({ hiyo: 250000, hoten: 50000, self: { ...self, torikumi: false }, ...p2 }).total);
  }
  assert.equal(I.calcFutari({ ...FUTARI, p2: { income: 1800000, kojo: 1300000, ninzu: 1 } }).second.jumin, 0);
});
test('Q-2187: 同じ額は best 0、片方が 0 円ならもう片方、両方 0 円は同じ額', () => {
  let c = I.calcFutari({ ...FUTARI, p2: { income: 4500000, kojo: 1700000 } });
  assert.deepEqual([c.two, c.best, c.diff], [true, 0, 0]);
  c = I.calcFutari({ ...FUTARI, p2: { income: 1000000, kojo: 1040000 } });
  assert.deepEqual([c.two, c.best, c.second.total, c.diff], [true, 1, 0, 15072]);
  c = I.calcFutari({ ...FUTARI, income: 1000000, kojo: 1040000, p2: { income: 4500000, kojo: 1700000 } });
  assert.deepEqual([c.first.total, c.best, c.diff], [0, 2, 15072]);
  c = I.calcFutari({ ...FUTARI, hiyo: 60000, p2: { income: 4000000, kojo: 1500000 } });
  assert.deepEqual([c.first.total, c.second.total, c.two, c.best], [0, 0, true, 0]);
});
test('Q-2187: 2 人目が空・片方だけの時は比べず、1 人目の答えは今のまま。1 人目の税率の手入れは 2 人目に掛からない', () => {
  for (const p2 of [undefined, {}, { income: 1800000 }, { kojo: 1300000 }]) {
    const c = I.calcFutari({ ...FUTARI, p2 });
    assert.equal(c.two, false);
    assert.equal(c.best, 0);
    assert.deepEqual(c.first.steps, I.calc(FUTARI).steps);
  }
  const m = I.calcFutari({ ...FUTARI, rateMode: 'manual', rate: 20, p2: { income: 1800000, kojo: 1300000 } });
  assert.equal(m.first.tax.manual, true);
  assert.equal(m.second.tax.manual, false);
});
test('Q-2187: 前の保存（2 人目が無い）は空の 2 人目になり、書き出し・読み込みは 2 人目も持つ', () => {
  assert.deepEqual(I.normalizeInput(FUTARI).p2, { income: null, kojo: null, ninzu: 0, honnin: 'none', torikumi: false });
  assert.deepEqual(I.normalizeInput({ p2: 'x' }).p2, { income: null, kojo: null, ninzu: 0, honnin: 'none', torikumi: false });
  assert.deepEqual(I.normalizeInput({ p2: { income: -1, kojo: 'abc', ninzu: 9, honnin: '<b>' } }).p2, { income: 0, kojo: null, ninzu: I.NINZU_MAX, honnin: 'none', torikumi: false });
  const data = { ...FUTARI, p2: { income: 1800000, kojo: 1300000, ninzu: 1, honnin: 'kafu', torikumi: true } };
  const back = I.fromExportFile(JSON.parse(JSON.stringify(I.toExportFile(data))));
  assert.deepEqual(back.data.p2, data.p2);
});
test('Q-2187: 健康診断などの取組は申告する本人の要件（No.1129）。受けた人だけセルフメディケーション税制が使え、多い側が入れ替わる', () => {
  // 医療費 12 万・対象医薬品 10 万。1 人目 給与 450 万・控除 170 万、2 人目 給与 400 万・控除 150 万: 通常は 2 人とも 12万 − 10万 = 2 万、セルフは 8.8 万（上限）
  const at = (t1, t2) => I.calcFutari({ hiyo: 120000, income: 4500000, kojo: 1700000, self: { use: true, torikumi: t1, amount: 100000 }, p2: { income: 4000000, kojo: 1500000, torikumi: t2 } });
  const see = (c) => [c.first.best, c.second.best, c.first.kojo, c.second.kojo];
  const none = at(false, false), one = at(true, false), two = at(false, true), both = at(true, true);
  assert.deepEqual(see(none), ['iryohi', 'iryohi', 20000, 20000]);
  assert.deepEqual(see(one), ['self', 'iryohi', 88000, 20000]);
  assert.deepEqual(see(two), ['iryohi', 'self', 20000, 88000]);
  assert.deepEqual(see(both), ['self', 'self', 88000, 88000]);
  assert.deepEqual([one.best, two.best], [1, 2]);
  // 1 人目: 146万 − 8.8万 = 137.2万 × 5% = 68,600 ＋ 1,440 = 70,040、74,500 − 70,040 = 4,460
  assert.deepEqual([one.first.tax.refund, both.first.total, two.second.total], [4460, one.first.total, both.second.total]);
  // 無い時は 1 人目の欄と同じ「受けていない」
  assert.equal(at(true, undefined).second.selfOk, false);
});
test('固定バーは見出しの後ろ・本文の前。読み込み時は無い（v3 の頁）', () => {
  const read = (f) => require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'iryohi', f), 'utf8');
  const html = read('index.html');
  assert.match(html, /<\/header>\s*(?:<!--[^]*?-->\s*)?<div class="fixed-bar v3-pin" id="fixbar" role="status" hidden>/);
  assert.match(read('app.js'), /ScreenParts\.fixbar\(\{ waitForUser: true \}\)/);
});
