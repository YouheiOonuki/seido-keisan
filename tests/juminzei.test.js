// 住民税の計算・非課税判定のテスト: node --test tests/*.test.js
// 期待値は地方税法・同施行令・同施行規則（e-Gov 法令検索の原文）、総務省の資料、
// 市区町村の公式の計算例（横浜市・名古屋市 令和8年度）から写した。出典は lib/juminzei-values.js の SOURCES
const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('../lib/juminzei.js');
const JV = require('../lib/juminzei-values.js');

const R9 = 2027, R8 = 2026;
const chosei = (r) => (r.steps.find((x) => x.key === 'shotokuChosei') || { amount: 0 }).amount;
const AUTO = { chosei: 'auto' };   // 画面と同じ呼び方

// --- 市区町村の公式の計算例を再現する ---

test('広島市「個人市民税・県民税の計算例（給与収入850万円超）」を再現する（所得金額調整控除）', () => {
  // 指定都市。県民税の均等割は 1,500 円（ひろしまの森づくり県民税を含む）なので、税率・均等割を自分で入れる形にする
  const r = J.calc({
    income: 9000000, shakai: 900000, seimei: { oldIppan: 240000 }, jishin: { jishin: 20000 },
    spouse: { has: true, amount: 0 }, relatives: [{ age: '16-18' }, { age: '19-22' }],
    city: { shitei: true, custom: true, prefRate: 2, cityRate: 8, prefKinto: 1500, cityKinto: 3000 },
  }, R8, AUTO);
  assert.equal(r.kyuyoShotoku, 7050000);
  assert.equal(chosei(r), 50000);
  assert.equal(r.goukei, 7000000);
  assert.equal(r.kojo, 2485000);
  assert.equal(r.diffSum, 330000);
  assert.equal(r.taxable, 4515000);
  assert.deepEqual([r.cityRaw, r.prefRaw, r.choseiCity, r.choseiPref], [361200, 90300, 2000, 500]);
  assert.deepEqual([r.cityWari, r.prefWari], [359200, 89800]);
  assert.equal(r.total, 454500);
});

test('横浜市「令和８年度市民税・県民税・森林環境税の計算（例）」を再現する', () => {
  // 給与 550 万円、社会保険料 394,800 円、一般生命保険料（新）9 万円、地震保険料 2 万円、
  // 配偶者（無収入）、子 17 歳・13 歳。指定都市。神奈川県の県民税 2.025%、均等割 市 3,900 円・県 1,300 円
  const r = J.calc({
    income: 5500000, shakai: 394800, seimei: { newIppan: 90000 }, jishin: { jishin: 20000 },
    spouse: { has: true, amount: 0 }, relatives: [{ age: '16-18' }, { age: 'u16' }],
    city: { shitei: true, custom: true, prefRate: '2.025', cityRate: '8', prefKinto: 1300, cityKinto: 3900 },
  }, R8);
  assert.equal(r.kyuyoShotoku, 3960000);
  assert.equal(r.seimei.total, 28000);
  assert.equal(r.jishin, 10000);
  assert.equal(r.haigusha.amount, 330000);
  assert.equal(r.relatives.fuyo, 330000);
  assert.equal(r.kojo, 1522800);
  assert.equal(r.taxable, 2437000);
  assert.equal(r.cityRaw, 194960);
  assert.equal(r.prefRaw, 49349);            // 49,349.25 → 1 円未満切り捨て
  assert.equal(r.diffSum, 150000);           // 基礎 5 万＋配偶者 5 万＋一般扶養 5 万
  assert.equal(r.choseiBase, 50000);         // 15 万 − 43.7 万 < 5 万 → 5 万
  assert.equal(r.choseiCity, 2000);
  assert.equal(r.choseiPref, 500);
  assert.equal(r.cityWari, 192900);
  assert.equal(r.prefWari, 48800);
  assert.equal(r.wari, 241700);
  assert.equal(r.prefKinto + r.cityKinto, 5200);
  assert.equal(r.shinrin, 1000);
  assert.equal(r.total, 247900);
});

test('名古屋市「市民税・県民税の計算例（令和8年度）」を再現する', () => {
  // 給与 5,505,000 円、社会保険料 825,600 円、旧契約の一般生命保険料 8 万円、妻（所得なし）、子 19 歳・16 歳・12 歳。
  // 名古屋市は市民税 7.7%（減税後）・均等割 2,800 円、愛知県の県民税 2%・均等割 1,500 円
  const r = J.calc({
    income: 5505000, shakai: 825600, seimei: { oldIppan: 80000 },
    spouse: { has: true, amount: 0 }, relatives: [{ age: '19-22' }, { age: '16-18' }, { age: 'u16' }],
    city: { shitei: true, custom: true, prefRate: '2', cityRate: '7.7', prefKinto: 1500, cityKinto: 2800 },
  }, R8);
  assert.equal(r.kyuyoShotoku, 3963200);
  assert.equal(r.seimei.total, 35000);
  assert.equal(r.relatives.fuyo, 780000);
  assert.equal(r.kojo, 2400600);
  assert.equal(r.taxable, 1562000);
  assert.equal(r.cityRaw, 120274);
  assert.equal(r.prefRaw, 31240);
  assert.equal(r.diffSum, 330000);           // 配偶者 5 万＋特定扶養 18 万＋一般扶養 5 万＋基礎 5 万
  assert.equal(r.choseiCity, 13200);
  assert.equal(r.choseiPref, 3300);
  assert.equal(r.city, 109800);              // 所得割＋均等割（100 円未満切り捨て）
  assert.equal(r.pref, 29400);
  assert.equal(r.total, 140200);             // 森林環境税 1,000 円を含む
});

// --- 非課税の基準（総務省の図・改正の概要の例） ---

test('均等割の非課税（単身・給与だけ）: 総務省の例 1級地 110万円・2級地 106.5万円・3級地 103万円（令和8年度）、1級地 119万円（令和9年度）', () => {
  assert.equal(J.incomeLine(J.kintowariLimit(0, 1, R8), R8), 1100000);
  assert.equal(J.incomeLine(J.kintowariLimit(0, 2, R8), R8), 1065000);
  assert.equal(J.incomeLine(J.kintowariLimit(0, 3, R8), R8), 1030000);
  assert.equal(J.incomeLine(J.kintowariLimit(0, 1, R9), R9), 1190000);
  assert.equal(J.incomeLine(J.kintowariLimit(0, 2, R9), R9), 1155000);
  assert.equal(J.incomeLine(J.kintowariLimit(0, 3, R9), R9), 1120000);
});

test('均等割の非課税限度額: 35万円×率×(人数+1)+10万円（扶養ありは+21万円×率）', () => {
  // [人数, 1 級地, 2 級地, 3 級地]
  const cases = [
    [0, 450000, 415000, 380000],
    [1, 1010000, 919000, 828000],     // 70+10+21 / 63+10+18.9 / 56+10+16.8
    [3, 1710000, 1549000, 1388000],
    [4, 2060000, 1864000, 1668000],
  ];
  for (const [n, a, b, c] of cases) {
    assert.equal(J.kintowariLimit(n, 1, R9), a, `${n} 人・1 級地`);
    assert.equal(J.kintowariLimit(n, 2, R9), b, `${n} 人・2 級地`);
    assert.equal(J.kintowariLimit(n, 3, R9), c, `${n} 人・3 級地`);
  }
});

test('所得割の非課税限度額: 35万円×(人数+1)+10万円（扶養ありは+32万円）。級地で変わらない', () => {
  assert.equal(J.shotokuwariLimit(0, R9), 450000);
  assert.equal(J.shotokuwariLimit(1, R9), 1120000);
  assert.equal(J.shotokuwariLimit(3, R9), 1820000);
  const base = { income: 1560000, spouse: { has: true, amount: 0 } };   // 給与所得 82 万円（令和9年度）
  for (const k of [1, 2, 3]) assert.equal(J.calc({ ...base, city: { kyuchi: k } }, R9).shotokuLimit, 1120000);
});

test('非課税の判定: 単身の境界（令和9年度 1級地）', () => {
  const at = (income, kyuchi = 1) => J.calc({ income, city: { kyuchi } }, R9);
  let r = at(1190000);                        // 給与所得 45 万円
  assert.equal(r.goukei, 450000);
  assert.ok(r.kintoHikazei && r.shotokuHikazei);
  assert.equal(r.total, 0);
  r = at(1191000);                            // 45.1 万円 → 課税
  assert.ok(!r.kintoHikazei && !r.shotokuHikazei);
  assert.ok(r.total > 0);
  // 2 級地: 均等割は 41.5 万円まで非課税
  r = at(1155000, 2);
  assert.ok(r.kintoHikazei);
  r = at(1156000, 2);                         // 41.6 万円: 均等割は課税、所得割は 45 万円以下なので非課税
  assert.ok(!r.kintoHikazei && r.shotokuHikazei);
  assert.equal(r.wari, 0);
  assert.equal(r.total, 5000);                // 均等割 4,000 円＋森林環境税 1,000 円
  assert.equal(r.installments.futsu.count, 1);   // 均等割だけなら 6 月に 1 回
});

test('非課税の判定: 家族の人数（16歳未満も数える。特定親族は数えない）', () => {
  // 配偶者（無収入）と 16 歳未満の子 2 人 → 3 人。所得割 182 万円、均等割 171 万円（1 級地）
  const fam = { spouse: { has: true, amount: 0 }, relatives: [{ age: 'u16' }, { age: 'u16' }] };
  let r = J.calc({ ...fam, income: 2600000 }, R9);   // 給与所得 1,740,000
  assert.equal(r.count, 3);
  assert.equal(r.kintoLimit, 1710000);
  assert.equal(r.shotokuLimit, 1820000);
  assert.ok(!r.kintoHikazei);
  assert.ok(r.shotokuHikazei);
  r = J.calc({ ...fam, income: 2550000 }, R9);       // 1,705,000 → 均等割も非課税
  assert.ok(r.kintoHikazei && r.shotokuHikazei);
  // 3 級地では均等割 138.8 万円
  r = J.calc({ ...fam, income: 2200000, city: { kyuchi: 3 } }, R9);   // 給与所得 1,460,000
  assert.equal(r.kintoLimit, 1388000);
  assert.ok(!r.kintoHikazei && r.shotokuHikazei);
  // 特定親族（19〜22 歳で所得 62 万円超）は人数に入らない
  r = J.calc({ income: 1500000, relatives: [{ age: '19-22', amount: 1500000 }] }, R9);
  assert.equal(r.count, 0);
  assert.equal(r.relatives.tokutei, 450000);
});

test('非課税の判定: 障害者・未成年者・寡婦・ひとり親は合計所得金額 135万円以下なら非課税', () => {
  // 令和9年度: 給与所得 135 万円 = 収入 2,050,000 円（〜219.1 万円未満は 収入 − 74 万円）
  const f = (self, income) => J.calc({ income, self }, R9);
  for (const self of [{ shogai: 'ippan' }, { minor: true }, { kafu: 'kafu' }, { kafu: 'hitorioya' }]) {
    assert.equal(f(self, 2090000).total, 0, JSON.stringify(self));
    assert.ok(f(self, 2091000).total > 0, JSON.stringify(self));
  }
  assert.equal(f({ seikatsuhogo: true }, 5000000).total, 0);
});

test('所得割の非課税限度額のすぐ上は、所得から所得割を引いた額が限度額を下回らないよう減らす（附則3条の3）', () => {
  // 配偶者（無収入）: 限度額 112 万円。給与所得 113 万円（収入 187 万円）
  const r = J.calc({ income: 1870000, spouse: { has: true, amount: 0 } }, R9);
  assert.equal(r.goukei, 1130000);
  assert.equal(r.taxable, 370000);           // 113 万 − 基礎 43 万 − 配偶者 33 万
  // 調整控除前 37,000 → 調整控除（10 万と 37 万の少ないほう × 5%）5,000 → 32,000
  assert.equal(r.prefAfterChosei + r.cityAfterChosei, 32000);
  // 113 万 − 3.2 万 = 109.8 万 < 112 万 → 2.2 万円減らして 1 万円
  assert.equal(Math.round(r.genKei), 22000);
  assert.equal(r.wari, 10000);
});

// --- 税率・調整控除・端数 ---

test('標準の税率: 道府県民税 4%・市町村民税 6%、指定都市は 2%・8%', () => {
  const b = { income: 6000000, shakai: 900000 };
  const a = J.calc(b, R9), s = J.calc({ ...b, city: { shitei: true } }, R9);
  assert.equal(a.taxable, s.taxable);
  assert.equal(a.prefRaw, a.taxable * 4 / 100);
  assert.equal(a.cityRaw, a.taxable * 6 / 100);
  assert.equal(s.prefRaw, s.taxable * 2 / 100);
  assert.equal(s.cityRaw, s.taxable * 8 / 100);
  // 調整控除の割合: 2%・3%（指定都市は 1%・4%）
  assert.equal(a.choseiPref, a.choseiBase * 2 / 100);
  assert.equal(a.choseiCity, a.choseiBase * 3 / 100);
  assert.equal(s.choseiPref, s.choseiBase * 1 / 100);
  assert.equal(s.choseiCity, s.choseiBase * 4 / 100);
  // 合計はどちらも同じ
  assert.equal(a.prefWari + a.cityWari, s.prefWari + s.cityWari);
});

test('調整控除: 合計課税所得金額 200万円以下は「人的控除の差」と「課税所得」の少ないほう', () => {
  // 単身（差 5 万円）で課税所得 3 万円 → 3 万円 × 5%
  let r = J.calc({ income: 1220000 }, R9);   // 給与所得 48 万 − 基礎 43 万 = 5 万
  assert.equal(r.taxable, 50000);
  assert.equal(r.choseiBase, 50000);
  r = J.calc({ income: 1210000 }, R9);        // 47 万 − 43 万 = 4 万
  assert.equal(r.choseiBase, 40000);
  // ちょうど 200 万円
  r = J.calc({ income: 3595999, shakai: 0, relatives: [{ age: '23-69' }] }, R9);
  const t = r.taxable;
  assert.ok(t <= 2000000);
  assert.equal(r.choseiBase, Math.min(r.diffSum, t));
});

test('調整控除: 合計課税所得金額 200万円超は「差 −（課税所得 − 200万円）」、5万円が下限', () => {
  // 配偶者＋特定扶養 2 人: 差 = 5+5+18+18 = 46 万円
  const fam = { spouse: { has: true, amount: 0 }, relatives: [{ age: '19-22' }, { age: '19-22' }] };
  let r = J.calc({ ...fam, income: 6400000, shakai: 900000 }, R9);
  assert.equal(r.diffSum, 460000);
  assert.ok(r.taxable > 2000000);
  assert.equal(r.choseiBase, Math.max(460000 - (r.taxable - 2000000), 50000));
  assert.ok(r.choseiBase > 50000);
  r = J.calc({ ...fam, income: 9000000, shakai: 1200000 }, R9);
  assert.equal(r.choseiBase, 50000);          // 下限
  // 合計所得金額 2,500 万円超は調整控除なし
  r = J.calc({ income: 27000001 }, R9);
  assert.ok(r.goukei > 25000000);
  assert.equal(r.choseiPref + r.choseiCity, 0);
});

test('人的控除の差: 障害者・寡婦・ひとり親（母 5万円・父 1万円）・勤労学生・老人・同居老親', () => {
  const d = (x) => J.calc({ income: 3000000, ...x }, R9).diffSum;
  assert.equal(d({}), 50000);
  assert.equal(d({ self: { shogai: 'ippan' } }), 60000);
  assert.equal(d({ self: { shogai: 'tokubetsu' } }), 150000);
  assert.equal(d({ self: { kafu: 'kafu' }, relatives: [{ age: 'u16' }] }), 60000);
  assert.equal(d({ self: { kafu: 'hitorioya', parent: 'mother' }, relatives: [{ age: 'u16' }] }), 100000);
  assert.equal(d({ self: { kafu: 'hitorioya', parent: 'father' }, relatives: [{ age: 'u16' }] }), 60000);
  assert.equal(d({ relatives: [{ age: '70' }] }), 150000);
  assert.equal(d({ relatives: [{ age: '70dokyo' }] }), 180000);
  assert.equal(d({ relatives: [{ age: 'u16', shogai: 'dokyo' }] }), 270000);
  assert.equal(d({ spouse: { has: true, over70: true } }), 150000);
  assert.equal(J.calc({ income: 1500000, self: { kinro: true } }, R9).diffSum, 60000);
});

test('端数: 課税所得は 1,000円未満、所得割は 100円未満を切り捨て', () => {
  const r = J.calc({ income: 3333333, shakai: 123456 }, R9);
  assert.equal(r.taxable % 1000, 0);
  assert.equal(r.prefWari % 100, 0);
  assert.equal(r.cityWari % 100, 0);
  assert.equal(r.taxable, Math.floor((r.goukei - r.kojo) / 1000) * 1000);
});

test('均等割と森林環境税: 1,000円＋3,000円＋1,000円（標準）', () => {
  const r = J.calc({ income: 3000000 }, R9);
  assert.equal(r.prefKinto, 1000);
  assert.equal(r.cityKinto, 3000);
  assert.equal(r.shinrin, 1000);
});

// --- 所得控除（住民税の額） ---

test('基礎控除 43万円（2,400万円以下）・29万円・15万円・0', () => {
  const k = (income) => J.calc({ income }, R9).kiso;
  assert.equal(k(5000000), 430000);
  assert.equal(k(24000000 + 1950000), 430000);
  assert.equal(k(24000001 + 1950000), 290000);
  assert.equal(k(24500000 + 1950000), 290000);
  assert.equal(k(24500001 + 1950000), 150000);
  assert.equal(k(25000000 + 1950000), 150000);
  assert.equal(k(25000001 + 1950000), 0);
});

test('生命保険料控除（住民税の式）: 境界と上限', () => {
  const s = (p) => J.seimeiKojo(p, R9);
  assert.equal(s({ newIppan: 12000 }).total, 12000);
  assert.equal(s({ newIppan: 32000 }).total, 22000);
  assert.equal(s({ newIppan: 56000 }).total, 28000);
  assert.equal(s({ newIppan: 56001 }).total, 28000);
  assert.equal(s({ oldIppan: 15000 }).total, 15000);
  assert.equal(s({ oldIppan: 40000 }).total, 27500);
  assert.equal(s({ oldIppan: 70000 }).total, 35000);
  assert.equal(s({ oldIppan: 70001 }).total, 35000);
  assert.equal(s({ newIppan: 30000, oldIppan: 30000 }).ippan, 28000);   // 合計は 2 万 8 千円まで
  assert.equal(s({ newIppan: 100000, oldIppan: 100000 }).ippan, 35000);  // 旧だけのほうが多い
  assert.equal(s({ newIppan: 100000, oldIppan: 100000, kaigo: 100000, newNenkin: 100000, oldNenkin: 100000 }).total, 70000);
  assert.equal(s({ newIppan: 12001 }).total, 12001);   // 12,001 × 1/2 + 6,000 = 12,000.5 → 切り上げ
});

test('地震保険料控除（住民税の式）', () => {
  const j = (p) => J.jishinKojo(p, R9);
  assert.equal(j({ jishin: 20000 }), 10000);
  assert.equal(j({ jishin: 50000 }), 25000);
  assert.equal(j({ jishin: 80000 }), 25000);
  assert.equal(j({ oldLong: 5000 }), 5000);
  assert.equal(j({ oldLong: 15000 }), 10000);
  assert.equal(j({ oldLong: 20000 }), 10000);
  assert.equal(j({ jishin: 40000, oldLong: 15000 }), 25000);
});

test('配偶者控除・配偶者特別控除（住民税の額）', () => {
  const h = (s, honnin = 5000000) => J.haigushaKojo(honnin, { has: true, incomeType: 'shotoku', amount: s }, R9);
  assert.equal(h(620000).amount, 330000);
  assert.equal(h(620000).kind, 'haigusha');
  assert.equal(h(620001).kind, 'tokubetsu');
  assert.equal(h(620001).amount, 330000);
  assert.equal(h(1000000).amount, 330000);
  assert.equal(h(1000001).amount, 310000);
  assert.equal(h(1050000).amount, 310000);
  assert.equal(h(1050001).amount, 260000);
  assert.equal(h(1100001).amount, 210000);
  assert.equal(h(1150001).amount, 160000);
  assert.equal(h(1200001).amount, 110000);
  assert.equal(h(1250001).amount, 60000);
  assert.equal(h(1300000).amount, 60000);
  assert.equal(h(1300001).amount, 30000);
  assert.equal(h(1330000).amount, 30000);
  assert.equal(h(1330001).amount, 0);
  // 本人 900 万超 950 万以下は 3 分の 2、950 万超は 3 分の 1（1 万円未満切り上げ）
  assert.equal(h(1000001, 9200000).amount, 210000);
  assert.equal(h(1000001, 9700000).amount, 110000);
  assert.equal(h(1050001, 9200000).amount, 180000);
  assert.equal(h(1050001, 9700000).amount, 90000);
  assert.equal(h(0, 9200000).amount, 220000);
  assert.equal(h(0, 9700000).amount, 110000);
  assert.equal(h(0, 10000001).amount, 0);
  // 令和8年度は 58 万円が境目
  const h8 = (s) => J.haigushaKojo(5000000, { has: true, incomeType: 'shotoku', amount: s }, R8);
  assert.equal(h8(580000).kind, 'haigusha');
  assert.equal(h8(580001).kind, 'tokubetsu');
});

test('扶養控除・特定親族特別控除（住民税の額）と所得要件 62万円（令和9年度）・58万円（令和8年度）', () => {
  const rel = (list, n) => J.relativesKojo(list, n);
  assert.equal(rel([{ age: '16-18', incomeType: 'shotoku', amount: 620000 }], R9).fuyo, 330000);
  assert.equal(rel([{ age: '16-18', incomeType: 'shotoku', amount: 620001 }], R9).fuyo, 0);
  assert.equal(rel([{ age: '16-18', incomeType: 'shotoku', amount: 580001 }], R8).fuyo, 0);
  assert.equal(rel([{ age: '19-22' }], R9).fuyo, 450000);
  assert.equal(rel([{ age: '70' }], R9).fuyo, 380000);
  assert.equal(rel([{ age: '70dokyo' }], R9).fuyo, 450000);
  assert.equal(rel([{ age: 'u16' }], R9).fuyo, 0);
  // 給与だけの子: 令和9年度は収入 136 万円まで扶養親族
  assert.equal(rel([{ age: '16-18', amount: 1360000 }], R9).count, 1);
  assert.equal(rel([{ age: '16-18', amount: 1361000 }], R9).count, 0);
  assert.equal(rel([{ age: '16-18', amount: 1230000 }], R8).count, 1);
  assert.equal(rel([{ age: '16-18', amount: 1231000 }], R8).count, 0);
  // 特定親族特別控除
  const t = J.tokuteiShinzokuAmount;
  assert.equal(t(950000), 450000);
  assert.equal(t(950001), 410000);
  assert.equal(t(1000000), 410000);
  assert.equal(t(1000001), 310000);
  assert.equal(t(1050001), 210000);
  assert.equal(t(1100001), 110000);
  assert.equal(t(1150000), 110000);
  assert.equal(t(1150001), 60000);
  assert.equal(t(1200001), 30000);
  assert.equal(t(1230000), 30000);
  assert.equal(t(1230001), 0);
});

test('障害者・寡婦・ひとり親・勤労学生の控除（住民税の額）と勤労学生の所得要件', () => {
  const k = (x, n = R9) => J.calc({ income: 1500000, ...x }, n).steps;
  const amt = (steps, key) => steps.find((s) => s.key === key).amount;
  assert.equal(amt(k({ self: { shogai: 'ippan' } }), 'shogai'), 260000);
  assert.equal(amt(k({ self: { shogai: 'tokubetsu' } }), 'shogai'), 300000);
  assert.equal(amt(k({ relatives: [{ age: 'u16', shogai: 'dokyo' }] }), 'shogai'), 530000);
  assert.equal(amt(k({ self: { kafu: 'kafu' } }), 'kafu'), 260000);
  assert.equal(amt(k({ self: { kafu: 'hitorioya' } }), 'kafu'), 300000);
  assert.equal(amt(k({ self: { kinro: true } }), 'kinro'), 260000);
  // 勤労学生: 令和9年度 89 万円以下（収入 163 万円）、令和8年度 85 万円以下（収入 150 万円）
  assert.equal(amt(J.calc({ income: 1630000, self: { kinro: true } }, R9).steps, 'kinro'), 260000);
  assert.equal(amt(J.calc({ income: 1631000, self: { kinro: true } }, R9).steps, 'kinro'), 0);
  assert.equal(amt(J.calc({ income: 1500000, self: { kinro: true } }, R8).steps, 'kinro'), 260000);
  assert.equal(amt(J.calc({ income: 1501000, self: { kinro: true } }, R8).steps, 'kinro'), 0);
});

// --- 納め方 ---

test('特別徴収: 12分の1を100円未満切り捨て、端数は6月。普通徴収: 4回で1,000円未満は6月', () => {
  let i = J.installments(172500, false);
  assert.deepEqual(i.tokubetsu, { first: 15200, rest: 14300 });
  assert.equal(i.tokubetsu.first + i.tokubetsu.rest * 11, 172500);
  assert.deepEqual(i.futsu, { first: 43500, rest: 43000, count: 4 });
  i = J.installments(1200, false);
  assert.equal(i.tokubetsu.first + i.tokubetsu.rest * 11, 1200);
  assert.equal(i.tokubetsu.rest, 100);
  i = J.installments(5000, true);
  assert.deepEqual(i.futsu, { first: 5000, rest: 0, count: 1 });
});

// --- 住宅ローン控除 ---

test('住宅借入金等特別税額控除: 所得税から引ききれない額を 2:3 で、上限 5%・9万7,500円', () => {
  // 年収 300 万・単身、住宅ローン控除 20 万円（令和4〜7年入居）
  const r = J.calc({ income: 3000000, shakai: 450000, jutaku: { amount: 200000, year: 'r4_r7' } }, R9);
  const left = r.jutaku.left;
  assert.ok(left > 0);
  // 上限: 所得税の課税総所得金額等＋（所得税の基礎控除 104 万 − 48 万）の 5%、9 万 7,500 円まで
  assert.ok(r.jutaku.pref + r.jutaku.city <= 97500);
  assert.ok(r.jutaku.pref <= r.prefAfterChosei && r.jutaku.city <= r.cityAfterChosei);
  // 令和8年以後に入居なら基礎控除の調整なし → 上限は小さいか同じ
  const r8 = J.calc({ income: 3000000, shakai: 450000, jutaku: { amount: 200000, year: 'r8' } }, R9);
  assert.ok(r8.jutaku.cap <= r.jutaku.cap);
});

test('住宅借入金等特別税額控除: 上限の円の額（5% は 97,500円、特定取得 7% は 136,500円）', () => {
  const big = { income: 9000000, shakai: 1000000, jutaku: { amount: 900000, year: 'h28_r3' } };
  let r = J.calc(big, R9);
  assert.equal(r.jutaku.cap, 97500);
  assert.equal(r.jutaku.pref, 39000);
  assert.equal(r.jutaku.city, 58500);
  r = J.calc({ ...big, jutaku: { ...big.jutaku, tokutei: true } }, R9);
  assert.equal(r.jutaku.cap, 136500);
  assert.equal(r.jutaku.pref, 54600);
  assert.equal(r.jutaku.city, 81900);
  r = J.calc({ ...big, city: { shitei: true } }, R9);
  assert.equal(r.jutaku.pref, 19500);
  assert.equal(r.jutaku.city, 78000);
});

// --- ふるさと納税の上限の目安 ---

test('ふるさと納税の上限の目安: 所得割（調整控除後）× 20% ÷ 特例控除の割合 ＋ 2,000円', () => {
  const r = J.calc({ income: 5000000, shakai: 720000 }, R9);
  const f = r.furusato;
  assert.ok(f);
  const expect = Math.floor(Math.min(r.prefAfterChosei * 0.2 / (f.ratio / 100 * 2 / 5), r.cityAfterChosei * 0.2 / (f.ratio / 100 * 3 / 5))) + 2000;
  assert.equal(f.limit, expect);
  // 割合の表（復興特別所得税を含む）
  assert.deepEqual(JV.nendo[R9].furusato.table.map((x) => x[1]), [84.895, 79.79, 69.58, 66.517, 56.307, 49.16, 44.055]);
  // 非課税の人には出さない
  assert.equal(J.calc({ income: 1000000 }, R9).furusato, null);
  // 令和8年度（比較）には出さない
  assert.equal(J.calc({ income: 5000000 }, R8).furusato, null);
});

// --- 年度の違い ---

test('令和9年度と令和8年度: 給与所得（最低 74万円／65万円）と非課税ライン', () => {
  assert.equal(J.kyuyoShotoku(1500000, R9).value, 760000);
  assert.equal(J.kyuyoShotoku(1500000, R8).value, 850000);
  const a = J.calc({ income: 1150000 }, R9), b = J.calc({ income: 1150000 }, R8);
  assert.equal(a.total, 0);
  assert.ok(b.total > 0);
});

test('値の表: 出典と確認日', () => {
  assert.match(JV.CHECKED, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(JV.SOURCES.length >= 8);
  for (const s of JV.SOURCES) assert.match(s.url, /^https:\/\//);
  assert.equal(JV.nendo[R9].fuyoLimit, 620000);
  assert.equal(JV.nendo[R8].fuyoLimit, 580000);
  assert.equal(JV.nendo[R9].hitorioya, 300000);
});

// --- 入力の正規化・ファイル ---

test('入力の正規化: おかしな値を直す', () => {
  const d = J.normalizeInput({ income: '-5', shakai: '1,000', city: { kyuchi: 9, prefRate: 'abc', shitei: true }, relatives: [{ age: 'x' }], self: { parent: 'x' } });
  assert.equal(d.income, 0);
  assert.equal(d.shakai, 1000);
  assert.equal(d.city.kyuchi, 1);
  assert.equal(d.city.prefRate, 2);   // 指定都市の標準
  assert.equal(J.normalizeInput({}).city.prefRate, 4);
  assert.equal(J.normalizeInput({}).city.cityRate, 6);
  assert.equal(d.relatives[0].age, '23-69');
  assert.equal(d.self.parent, 'mother');
});

test('ファイルへの書き出し・読み込み（D31）', () => {
  const data = { income: 5000000, spouse: { has: true, amount: 1000000 }, relatives: [{ age: 'u16' }], city: { shitei: true, kyuchi: 2 } };
  const file = J.toExportFile(data, new Date('2026-09-24T00:00:00Z'));
  assert.equal(file.tool, 'seido-keisan-juminzei');
  assert.equal(file.version, 1);
  assert.equal(file.exportedAt, '2026-09-24T00:00:00.000Z');
  const back = J.fromExportFile(JSON.parse(JSON.stringify(file)));
  assert.ok(back.ok);
  assert.deepEqual(back.data, J.normalizeInput(data));
  assert.equal(J.fromExportFile({ tool: 'seido-keisan-nenmatsu', version: 1, data: {} }).ok, false);
  assert.equal(J.fromExportFile({ tool: 'seido-keisan-juminzei', version: 99, data: {} }).ok, false);
  assert.equal(J.fromExportFile(null).ok, false);
});

test('年末調整の計算の入力を写す', () => {
  const nen = { income: 4000000, withheld: 80000, shakai: 600000, spouse: { has: true, amount: 500000 }, relatives: [{ age: '19-22' }], self: { kinro: false, kafu: 'none', shogai: 'none' }, jutaku: 120000 };
  const d = J.fromNenmatsu(nen, { city: { shitei: true, kyuchi: 2 } });
  assert.equal(d.income, 4000000);
  assert.equal(d.shakai, 600000);
  assert.equal(d.relatives[0].age, '19-22');
  assert.equal(d.jutaku.amount, 120000);
  assert.equal(d.city.shitei, true);
  assert.equal(d.city.kyuchi, 2);
});

test('使い方ページの「給与だけの人の目安」の表と一致する（令和9年度）', () => {
  const rows = [
    [0, [1190000, 1155000, 1120000], 1190000],
    [1, [1750000, 1659000, 1568000], 1860000],
    [2, [2100000, 1974000, 1848000], 2215999],
    [3, [2559999, 2327999, 2128000], 2715999],
  ];
  for (const [n, kin, sho] of rows) {
    assert.deepEqual([1, 2, 3].map((k) => J.incomeLine(J.kintowariLimit(n, k, R9), R9)), kin, `${n} 人・均等割`);
    assert.equal(J.incomeLine(J.shotokuwariLimit(n, R9), R9), sho, `${n} 人・所得割`);
  }
});

// --- 給与の収入と住民税の図（Q-509）: 線の点 ＝ calc の年税額（画面の #r-big の数）。縦の線 ＝ incomeLine の額 ---
const fs = require('node:fs');
const path = require('node:path');
const JC = require('../juminzei/chart.js');
const zuInputs = () => {
  const out = [];
  for (const nendo of [R9, R8]) for (const sp of [false, true]) for (const k of [0, 2]) {
    out.push({ name: `${nendo} 配偶者${sp ? 'あり' : 'なし'} 扶養${k}`, nendo, s: { income: 0, shakai: 0, spouse: { has: sp, amount: 0 }, relatives: Array.from({ length: k }, () => ({ age: '16-18' })) } });
  }
  return out;
};
const ZU_INCOMES = [100000, 1000000, 1100000, 1190000, 1200000, 2100000, 2560000, 3000000, 5000000, 8500000, 12000000, 20000000, 30000000];

test('図（Q-509）: 印の所の線の高さ ＝ 年税額（年度 2 つ × 配偶者の有無 × 扶養 0・2 人の 8 通り）、縦の線 ＝ incomeLine の額', () => {
  let n = 0;
  for (const { name, nendo, s } of zuInputs()) for (const inc of ZU_INCOMES) {
    const st = Object.assign({}, s, { income: inc });
    const r = J.calc(J.normalizeInput(st), nendo, AUTO);
    assert.ok(JC.shows(J.normalizeInput(st)), name);
    const f = JC.frame(J, st, nendo, r);
    const pt = f.line.find((p) => p.income === inc);
    assert.ok(pt, `${name} ${inc} の点が線にある`);
    assert.equal(pt.total, r.total, `${name} ${inc}`);
    assert.equal(f.hikazei, r.kintoLine, name);
    assert.equal(f.hikazei, J.incomeLine(r.kintoLimit, nendo), name);
    assert.ok(f.xMax >= inc * 2, `${name} 横の端は今の収入の 2 倍以上`);
    if (f.hikazei > 0) {
      assert.ok(f.xMax >= f.hikazei, `${name} 横の端は縦の線より先`);
      assert.equal(f.line.find((p) => p.income === f.hikazei).total, 0, `${name} 縦の線の所は 0`);
      assert.ok(f.line.find((p) => p.income === f.hikazei + 1).total > 0, `${name} 縦の線の 1 円先は 0 より大きい`);
    }
    for (const p of f.line) assert.equal(p.total, J.calc(J.normalizeInput(Object.assign({}, st, { income: p.income })), nendo, AUTO).total);
    n++;
  }
  assert.equal(n, 8 * ZU_INCOMES.length);
});

test('図を出さない（Q-509）: 給与の収入が空・0。生活保護で非課税のときは縦の線を引かない', () => {
  assert.equal(JC.shows(J.normalizeInput({})), false);
  assert.equal(JC.shows(J.normalizeInput({ income: '' })), false);
  assert.equal(JC.shows(J.normalizeInput({ income: 0, self: { seikatsuhogo: true } })), false);
  assert.equal(JC.shows(J.normalizeInput({ income: 100000 })), true);
  const r = J.calc(J.normalizeInput({ income: 3000000, self: { seikatsuhogo: true } }), R9);
  assert.equal(JC.hikazeiLine(r), -1);
});

test('図の印（Q-509）: ← → で 10 万円・Shift で 100 万円、引くと 10 万円きざみ、0 円と lib の上限の外へは動かない', () => {
  assert.equal(JC.keyStep('ArrowRight', false), 100000);
  assert.equal(JC.keyStep('ArrowLeft', false), -100000);
  assert.equal(JC.keyStep('ArrowRight', true), 1000000);
  assert.equal(JC.keyStep('ArrowLeft', true), -1000000);
  assert.equal(JC.keyStep('Enter', false), 0);
  const f = { xMax: 6000000 };
  assert.equal(JC.incomeAtRatio(0.5, f), 3000000);
  assert.equal(JC.incomeAtRatio(0.123456, f), 700000);
  assert.equal(JC.incomeAtRatio(-1, f), 0);
  assert.equal(JC.incomeAtRatio(2, f), 6000000);
  assert.equal(JC.allowed(J, 0, '0', ''), false, '0 円は図が消える');
  assert.equal(JC.allowed(J, -100000, '0', ''), false);
  assert.equal(JC.allowed(J, 100000, '0', ''), true);
  assert.equal(JC.allowed(J, 100000, '200000', ''), false, 'min より下');
  assert.equal(JC.allowed(J, 100000000, '0', ''), true, 'lib の上限ちょうど');
  assert.equal(JC.allowed(J, 100100000, '0', ''), false, 'lib が丸める額');
});

test('図の印（Q-509）: → を 5 回押す間、目盛りは同じで印は同じ幅ずつ右へ。端に着いた次の → で端が 2 倍。フォーカスを外すと開き直した時の端', () => {
  const st = { income: 3000000 };
  let held = JC.frame(J, st, R9, J.calc(J.normalizeInput(st), R9)).xMax;
  const first = held, ats = [st.income / held];
  for (let i = 0; i < 5; i++) {
    const v = st.income + JC.keyStep('ArrowRight', false);
    held = JC.growEnd(held, v); st.income = v;
    const f = JC.frame(J, st, R9, J.calc(J.normalizeInput(st), R9), held);
    assert.equal(f.xMax, first); assert.equal(f.xStep, JC.frame(J, { income: 3000000 }, R9, J.calc(J.normalizeInput({ income: 3000000 }), R9)).xStep);
    ats.push(st.income / f.xMax);
  }
  for (let i = 1; i < ats.length; i++) assert.ok(Math.abs(ats[i] - ats[i - 1] - (ats[1] - ats[0])) < 1e-12);
  assert.equal(JC.growEnd(first, first), first);
  assert.equal(JC.growEnd(first, first + 100000), first * 2);
  const fresh = JC.frame(J, st, R9, J.calc(J.normalizeInput(st), R9), 0);
  assert.equal(fresh.xMax, JC.frame(J, st, R9, J.calc(J.normalizeInput(st), R9)).xMax);
  const app = fs.readFileSync(path.join(__dirname, '..', 'juminzei', 'app.js'), 'utf8');
  assert.match(app, /JC\.frame\(J, src, CUR, r, held\)/);
  assert.match(app, /markBtn\.addEventListener\('focus', function \(\) \{ if \(zu\) held = zu\.f\.xMax; \}\)/);
  assert.match(app, /markBtn\.addEventListener\('blur'[\s\S]{0,80}held = 0;/);
});

test('図は税の式を持たない（calc を呼ぶだけ）。chart.js は juminzei.js の後・app.js の前。図は紙に出さない', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'juminzei', 'chart.js'), 'utf8').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(src, /kyuyoShotoku|kintowariLimit|shotokuwariLimit|hikazei\.|mulRate|JuminzeiValues|0\.0[0-9]/);
  const html = fs.readFileSync(path.join(__dirname, '..', 'juminzei', 'index.html'), 'utf8');
  const i = html.indexOf('<script src="./chart.js"></script>');
  assert.ok(i > html.indexOf('../lib/juminzei.js') && i < html.indexOf('./app.js'));
  assert.match(html, /<button type="button" class="jzu-mark" id="jzu-mark">/);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'juminzei', 'juminzei.css'), 'utf8'), /@media print \{ #jzu-box \{ display: none; \} \}/);
});

test('図の .zu-* は kuriage.css の 1 か所だけ（住民税は kuriage.css を先に読み、juminzei.css に写さない。途中の計算の表の幅は class で名指し。Q-561）', () => {
  const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const html = read('juminzei/index.html');
  const k = html.indexOf('<link rel="stylesheet" href="../nenkin-kuriage/kuriage.css">');
  assert.ok(k > 0 && k < html.indexOf('<link rel="stylesheet" href="./juminzei.css">'));
  assert.doesNotMatch(read('juminzei/juminzei.css'), /^\.zu[\s.{-]/m);
  const css = read('nenkin-kuriage/kuriage.css');
  assert.doesNotMatch(css, /^#steps/m);
  assert.match(css, /^\.steps-wide-th th \{/m);
  for (const f of ['nenkin-kuriage/app.js', 'kogaku-ryoyohi/app.js']) assert.match(read(f), /t\.className = 'steps tbl steps-wide-th';/, f);
});

// 型 A（yorozu-plans D885・Q-1101）: <main> の最初の段落は title の問いに答える 1 文（「計算」の語が入る）。断り（制度の年度・確認日）は字を変えずにその後ろ
test('住民税の画面: 最初の段落は答えの文、断りはその後ろ', () => {
  const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'juminzei', 'index.html'), 'utf8');
  const main = html.slice(html.indexOf('<main'));
  const first = main.match(/<p[^>]*>([\s\S]*?)<\/p>/)[1];
  assert.strictEqual(first, '令和8年の給与の収入と社会保険料を入れると、令和9年度の住民税の年額と6月からの毎月の目安を計算し、非課税になるかを判定します。');
  assert.ok(main.indexOf(first) < main.indexOf('<p class="badge" id="asof">令和9年度の制度（地方税法・総務省の資料）で計算・確認日'));
});

// --- 所得金額調整控除（租税特別措置法 41 条の 3 の 11、地方税法 32 条 2 項・313 条 2 項。2026-12-22 に原文で確認。yorozu-plans Q-2288） ---
const N = require('../lib/nenmatsu.js');

test('所得金額調整控除: 897 万円・1,000 万円の住民税の額（Q-2288 の行の値）', () => {
  const at = (income, opt) => J.calc({ income, shakai: 1386102, relatives: [{ age: 'u16' }] }, R9, opt).total;
  assert.equal(at(8970000), 522700); assert.equal(at(8970000, AUTO), 518000);
  assert.equal(at(10000000), 625700); assert.equal(at(10000000, AUTO), 610700);
});

test('所得金額調整控除の額: 850 万円ちょうど・1 円超え・1,000 万円・超。年末調整の額と同じ', () => {
  for (const [income, want] of [[8500000, 0], [8500001, 1], [8765432, 26544], [8970000, 47000], [10000000, 150000], [10000001, 150000], [30000000, 150000]]) {
    for (const nendo of [R9, R8]) {
      const r = J.calc({ income, relatives: [{ age: 'u16' }] }, nendo, AUTO);
      assert.equal(chosei(r), want, `${nendo} ${income}`);
      assert.equal(r.goukei, r.kyuyoShotoku - want);
    }
  }
});

test('所得金額調整控除に当たる人: 年末調整（lib/nenmatsu.js）と同じ判定、当たらない人は入れない計算と全部同じ', () => {
  const T = 'tokubetsu';
  const cases = [
    [true, { relatives: [{ age: 'u16' }] }], [true, { relatives: [{ age: '16-18' }] }], [true, { relatives: [{ age: '19-22' }] }],
    [true, { self: { shogai: T } }], [true, { spouse: { has: true, incomeType: 'shotoku', amount: 620000, shogai: T } }],
    [true, { relatives: [{ age: '70dokyo', shogai: 'dokyo' }] }],
    [false, {}], [false, { relatives: [{ age: '23-69' }, { age: '70' }] }], [false, { relatives: [{ age: '19-22', incomeType: 'shotoku', amount: 620001 }] }],
    [false, { self: { shogai: 'ippan' } }], [false, { spouse: { has: false, shogai: T } }],
    [false, { spouse: { has: true, incomeType: 'shotoku', amount: 620001, shogai: T } }],
  ];
  for (const [hit, o] of cases) {
    const d = { income: 9500000, shakai: 1300000, ...o }, m = JSON.stringify(o);
    const r = J.calc(d, R9, AUTO), n = N.calc(d, 2026, AUTO);
    assert.equal(chosei(r), hit ? 100000 : 0, m);
    assert.equal(r.choseiMaybe, hit, m);
    assert.equal(r.goukei, n.goukei, m);
    if (!hit) assert.deepEqual(r, J.calc(d, R9), m);
  }
  // 親族の所得の線は年で違う（令和9年度 62 万円、令和8年度 58 万円）
  const k = { income: 9500000, relatives: [{ age: '19-22', incomeType: 'shotoku', amount: 600000 }] };
  assert.equal(chosei(J.calc(k, R9, AUTO)), 100000);
  assert.equal(chosei(J.calc(k, R8, AUTO)), 0);
});

test('所得金額調整控除の問い: 答えで入る・850 万円以下では入らない・年末調整の入力と書き出しで残る', () => {
  const d = { income: 10000000, shakai: 1386102, choseiFamily: true };
  const r = J.calc(d, R9, AUTO);
  assert.equal(chosei(r), 150000);
  assert.equal(r.choseiMaybe, false);
  assert.equal(chosei(J.calc({ ...d, income: 8500000 }, R9, AUTO)), 0);
  assert.deepEqual(J.calc(d, R9), J.calc({ ...d, choseiFamily: false }, R9));   // 指定が無い呼び方では入れない
  assert.equal(J.fromNenmatsu({ choseiFamily: true }, {}).choseiFamily, true);
  assert.equal(J.fromExportFile(J.toExportFile({ choseiFamily: true })).data.choseiFamily, true);
  assert.equal(J.normalizeInput({ choseiFamily: 'x' }).choseiFamily, false);
});

test('住民税の画面と使い方に「計算に入れていない」の字が無い・問いが 1 つ在る', () => {
  const fs = require('node:fs'), path = require('node:path');
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'juminzei', f), 'utf8');
  for (const f of ['index.html', 'guide.html', 'app.js']) assert.doesNotMatch(read(f), /計算に入れていない|所得金額調整控除、医療費控除/, f);
  assert.equal(read('index.html').split('data-k="choseiFamily"').length - 1, 1);
  assert.match(read('index.html'), /id="chosei-field" hidden/);
  assert.doesNotMatch(read('app.js').replace('return J.calc(d, nendo,', ''), /J\.calc\(/, '画面の計算は 1 つの呼び方だけ');
});

// --- 本人と配偶者の 2 人とも非課税か（yorozu-plans Q-2320） ---
// 配偶者を「本人」にした入力で calc を呼んだ答えと比べる（扶養親族は本人が取るので、配偶者の側には渡さない）
function spouseSide(d) {
  const own = J.calc(d, JV.CURRENT, { chosei: 'auto' });
  return J.calc({ income: d.spouse.amount, city: d.city, self: { shogai: d.spouse.shogai === 'none' ? 'none' : 'ippan' },
    spouse: { has: true, incomeType: 'shotoku', amount: own.goukei } }, JV.CURRENT);
}
const F = (o) => J.futari({ city: { kyuchi: 1 }, ...o }, JV.CURRENT);
const kyuyo = (amount, more) => ({ has: true, incomeType: 'kyuyo', amount, ...more });

test('2 人とも非課税か: 手で計算した例', () => {
  // 給与 115 万 → 所得 41 万。互いに同一生計配偶者（62 万以下）で 1 人ずつ。限度額 35×2+10+21 = 101 万
  assert.deepEqual(F({ income: 1150000, spouse: kyuyo(1150000) }), { own: true, spouse: true, both: true, line: 1750000, count: 0, splits: [] });
  // 配偶者 130 万 → 所得 56 万。本人の所得が 62 万（給与 136 万）を超えると、配偶者の限度額は 101 万 → 45 万に下がって課税
  assert.deepEqual(F({ income: 1150000, spouse: kyuyo(1300000) }), { own: true, spouse: true, both: true, line: 1360000, count: 0, splits: [] });
  assert.deepEqual(F({ income: 1360001, spouse: kyuyo(1300000) }), { own: true, spouse: false, both: false, line: 1360000, count: 0, splits: [] });
  // 配偶者 300 万 → どうしても課税
  assert.deepEqual(F({ income: 1150000, spouse: kyuyo(3000000) }), { own: true, spouse: false, both: false, line: -1, count: 0, splits: [] });
  // 子 2 人を本人が取る: 限度額 35×4+10+21 = 171 万（給与 2,559,999 円）
  const kids = [{ age: 'u16' }, { age: 'u16' }];
  assert.deepEqual(F({ income: 2500000, spouse: kyuyo(1000000), relatives: kids }), { own: true, spouse: true, both: true, line: 2559999, count: 2, splits: [] });
  assert.equal(F({ income: 2560000, spouse: kyuyo(1000000), relatives: kids }).both, false);
  // 3 級地: 28×2+10+16.8 = 82.8 万（1,568,000 円）
  assert.equal(F({ income: 1150000, spouse: kyuyo(1000000), city: { kyuchi: 3 } }).line, 1568000);
  // 出さない時
  assert.equal(F({ income: 1150000 }), null);
  assert.equal(F({ income: 1150000, spouse: kyuyo(0) }).both, true);   // 0 円の配偶者（空の欄と分けるのは画面）
  assert.equal(F({ income: 1150000, spouse: kyuyo(1000000), self: { seikatsuhogo: true } }), null);
});

test('2 人とも非課税か: 配偶者を本人にして calc を呼んだ答えと同じで、上限のすぐ下と上で入れ替わる（乱数 3,000 件）', () => {
  let seed = 2320; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 2147483648 * n); };
  const pickOne = (a) => a[rnd(a.length)];
  let both = 0, bySpouse = 0;
  for (let i = 0; i < 3000; i++) {
    const d = { income: 500000 + rnd(3000000), city: { kyuchi: 1 + rnd(3), shitei: rnd(2) === 1 },
      spouse: kyuyo(1 + rnd(2500000), { shogai: pickOne(['none', 'none', 'none', 'ippan', 'tokubetsu', 'dokyo']), over70: rnd(4) === 0 }),
      self: { shogai: pickOne(['none', 'none', 'none', 'ippan']), minor: rnd(20) === 0 },
      relatives: Array.from({ length: rnd(4) }, () => ({ age: pickOne(['u16', '16-18', '19-22', '70']), amount: pickOne([0, 0, 1300000, 1500000]) })) };
    const f = F(d);
    assert.equal(f.own, J.calc(d, JV.CURRENT).total === 0, JSON.stringify(d));
    assert.equal(f.spouse, spouseSide(d).total === 0, JSON.stringify(d));
    const at = (income) => J.calc({ ...d, income }, JV.CURRENT).total === 0 && spouseSide({ ...d, income }).total === 0;
    if (f.line < 0) assert.equal(at(1), false, JSON.stringify(d));
    else { assert.ok(at(f.line), JSON.stringify(d)); assert.ok(!at(f.line + 1), JSON.stringify(d)); if (f.line === 1360000) bySpouse++; }
    assert.equal(f.both, d.income <= f.line);
    if (f.both) both++;
  }
  assert.ok(both > 300 && bySpouse > 100, both + ' ' + bySpouse);
});

test('2 人とも非課税か: 合計所得金額で入れても、同じ所得の給与で入れた時と同じ', () => {
  for (let s = 10000; s <= 1500000; s += 10000) {
    const pay = J.incomeLine(s, JV.CURRENT);
    if (J.kyuyoShotoku(pay, JV.CURRENT).value !== s) continue;
    assert.deepEqual(F({ income: 1150000, spouse: { has: true, incomeType: 'shotoku', amount: s } }), F({ income: 1150000, spouse: kyuyo(pay) }));
  }
});

test('扶養親族を夫婦で分ける: 全部の分け方を calc で試した答えと同じ。変わらない家は空（乱数 1,500 件）', () => {
  // 本人 200 万・配偶者 130 万・子 2 人: 1 人ずつなら 本人 132 万 ≤ 35×3+10+21、配偶者 56 万 ≤ 35×2+10+21
  const kid = { age: 'u16' };
  assert.deepEqual(F({ income: 2000000, spouse: kyuyo(1300000), relatives: [kid, kid] }).splits.map((x) => x.toSpouse), [1]);
  let seed = 1957; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 2147483648 * n); };
  const pickOne = (a) => a[rnd(a.length)];
  // 2 人に分けた親族で、それぞれを本人にして calc を呼ぶ
  const both = (d, mine, theirs, income) => {
    const own = J.calc({ ...d, income, relatives: mine }, JV.CURRENT);
    return own.total === 0 && J.calc({ income: d.spouse.amount, city: d.city, relatives: theirs, self: { shogai: d.spouse.shogai === 'none' ? 'none' : 'ippan' },
      spouse: { has: true, incomeType: 'shotoku', amount: own.goukei } }, JV.CURRENT).total === 0;
  };
  let changed = 0, plain = 0;
  for (let i = 0; i < 1500; i++) {
    const d = { income: 1000000 + rnd(2500000), city: { kyuchi: 1 + rnd(3) }, spouse: kyuyo(rnd(2600000), { shogai: pickOne(['none', 'none', 'none', 'ippan', 'dokyo']) }),
      self: { shogai: pickOne(['none', 'none', 'none', 'tokubetsu']) },
      relatives: Array.from({ length: rnd(5) }, () => ({ age: pickOne(['u16', '16-18', '19-22', '23-69', '70', '70dokyo']), amount: pickOne([0, 0, 0, 1300000, 1500000]), shogai: pickOne(['none', 'none', 'ippan', 'dokyo']) })) };
    const f = F(d), rel = d.relatives, seen = new Set();
    for (let m = 1; m < 1 << rel.length; m++) {
      const theirs = rel.filter((_, j) => m >> j & 1), mine = rel.filter((_, j) => !(m >> j & 1));
      const k = J.relativesKojo(theirs, JV.CURRENT).count;
      const ok = !f.both && k > 0 && both(d, mine, theirs, d.income), hit = f.splits.find((x) => x.toSpouse === k);
      assert.equal(!!hit, ok, JSON.stringify(d));
      if (!hit) continue;
      if (!seen.has(k)) { assert.ok(both(d, mine, theirs, hit.line)); assert.ok(!both(d, mine, theirs, hit.line + 1)); }
      seen.add(k);
    }
    assert.equal(f.splits.length, seen.size);
    if (seen.size) changed++; else plain++;
  }
  assert.ok(changed > 50 && plain > 500, changed + ' ' + plain);
});
