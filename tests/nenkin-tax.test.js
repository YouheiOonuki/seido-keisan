// 年金から所得税・住民税を引いた額と損益分岐のテスト（Q-2346）: node --test tests/*.test.js
// 期待値は国税庁 No.1600・No.1199・No.2260、総務省「個人住民税」から手で計算した
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../lib/nenkin-tax.js');
const V = require('../lib/nenkin-tax-values.js');
const C = require('../lib/kuriage.js');
const TAX = require('../lib/tax2026.js');
const J = require('../lib/juminzei.js');
const JV = require('../lib/juminzei-values.js');

const A = { birth: '1962-05-10', kiso: 800000, kosei: 1200000, age: 70 };
const run = (a, k) => { const r = C.calc({ ...A, ...a }); return { r, t: T.calc(r, k) }; };

test('公的年金等に係る雑所得: 国税庁 No.1600 の例（350万円 → 235万円）と、速算表の段の境', () => {
  assert.equal(T.zatsu(3500000, true), 2350000);
  for (const [p, over, under] of [[600000, 0, 0], [600001, 0, 1], [1100000, 0, 500000], [1100001, 1, 500001], [1299999, 199999, 699999], [1300000, 200000, 700000],
    [3299999, 2199999, 2199999], [3300000, 2200000, 2200000], [4100000, 2800000, 2800000], [7700000, 5860000, 5860000], [10000000, 8045000, 8045000]]) {
    assert.equal(T.zatsu(p, true), over, p + ' 65歳以上'); assert.equal(T.zatsu(p, false), under, p + ' 65歳未満');
  }
});
test('1年の税: 手計算（令和8年分の所得税・令和9年度の住民税）', () => {
  // 200万: 雑所得 90万 → 所得税 0（基礎控除 104万）、住民税 (90−43)万×10% − 調整控除 2,500 ＋ 5,000
  assert.deepEqual(T.year(2000000, true, 1), { income: 2000000, zatsu: 900000, shotokuzei: 0, juminzei: 49500, net: 1950500 });
  // 284万: 雑所得 174万 → (174−104)万×5%×1.021 ＝ 35,735 → 35,700、住民税 131,000 − 2,500 ＋ 5,000
  assert.deepEqual(T.year(2840000, true, 1), { income: 2840000, zatsu: 1740000, shotokuzei: 35700, juminzei: 133500, net: 2670800 });
  // 368万: 雑所得 248.5万 → 144.5万×5%×1.021 ＝ 73,767 → 73,700、住民税 205,500 − 2,500 ＋ 5,000（課税 200万円超も差は 5万円）
  assert.deepEqual(T.year(3680000, true, 1), { income: 3680000, zatsu: 2485000, shotokuzei: 73700, juminzei: 208000, net: 3398300 });
  // 65歳未満の 152万: 雑所得 86.5万
  assert.equal(T.year(1520000, false, 1).net, 1474000);
});
test('住民税がかかり始める境目: 1級地 155万・2級地 151.5万・3級地 148万（35万×率＋10万＋110万）', () => {
  assert.deepEqual([1, 2, 3].map(T.juminLine), [1550000, 1515000, 1480000]);
  // 境目を 1 円超えると均等割と森林環境税。所得割は 45万円以下でかからない
  assert.equal(T.year(1550001, true, 1).juminzei, 5000);
  assert.equal(T.year(1500000, true, 3).juminzei, 5000);
});
test('税を引いた後の損益分岐: 200万 → 284万（70歳から）は 83歳7か月、額面は 81歳11か月', () => {
  const { r, t } = run({});
  assert.deepEqual(r.breakEven.age, { y: 81, m: 11 });
  // 1,950,500×5 ÷ (2,670,800 − 1,950,500) ＝ 13.54年 ＝ 162.5 → 163か月。60 ＋ 163 ＝ 223
  assert.equal(t.breakEven.t, 223);
  assert.deepEqual(t.breakEven.age, { y: 83, m: 7 });
  assert.deepEqual(t.cross, []);          // 65歳からでも住民税がかかる
});
test('65歳からなら住民税がかからず、70歳からだとかかる人: 級地ごとの境目。級地で当たり外れが変わる', () => {
  const { t } = run({ kosei: 400000 });   // 120万 → 170.4万
  assert.deepEqual(t.cross, [{ kyuchi: 1, line: 1550000 }, { kyuchi: 2, line: 1515000 }, { kyuchi: 3, line: 1480000 }]);
  assert.equal(t.sel.juminzei, 19800);    // 雑所得 60.4万 → 課税 17.4万 ×10% ＝ 県 5,960・市 8,940（調整控除の後）→ 100円未満切り捨て 5,900＋8,900、＋5,000
  assert.deepEqual(run({ kosei: 400000 }, 2).t.cross.map(x => x.kyuchi), [2]);
  assert.deepEqual(run({ kosei: 700000, age: 66 }).t.cross.map(x => x.kyuchi), [1, 2]);   // 150万は 3級地だけもうかかっている
  // 加給年金が付く間は 65歳からでもかかる
  assert.equal(run({ kosei: 400000, spouse: '1967-05-10' }).t.crossKakyu, true);
  assert.equal(run({ kosei: 10000, age: 75, spouse: '1967-05-10' }).t.crossKakyu, false);
});
test('加給年金も税のかかる年金に入れる。賃金を入れた人には出さない。65歳からは損益分岐なし', () => {
  const t = run({ spouse: '1967-05-10' }).t;
  // 65〜70歳: 242.37万 → 雑所得 132.37万、所得税 283,000×5%×1.021 ＝ 14,447 → 14,400、住民税 89,300 − 2,500 ＋ 5,000 → 91,700（切り捨て後）
  const k = T.year(2423700, true, 1);
  assert.deepEqual([k.shotokuzei, k.net], [14400, 2423700 - 14400 - k.juminzei]);
  assert.equal(t.breakEven.t, 60 + Math.ceil(k.net * 5 / (2670800 - 1950500) * 12));
  assert.equal(run({ wage: 300000 }).t, null);
  assert.equal(run({ age: 65 }).t.breakEven, null);
});
test('繰上げ: 65歳に達する年の 1 月から 65歳以上の控除。60歳からは 82歳2か月で追いつかれる', () => {
  const { t } = run({ age: 60 });
  // 1962-05-10 生まれは 2027年5月に65歳。2022年6月〜2026年12月の 55か月は年 1,474,000円、2027年1月からは 1,520,000円
  assert.equal(t.early.net, 1474000);
  const lead = 1474000 / 12 * 55 + 1520000 / 12 * 5;                       // 65歳に達した月まで
  assert.equal(t.breakEven.t, Math.ceil(lead / ((1950500 - 1520000) / 12)));
  assert.equal(run({ age: 64, mon: 11 }).t.early, null);                    // 2027年4月分から
});
test('乱数 2,000 回: 税は住民税の計算（lib/juminzei.js）と所得が同じ給与の人の税と同じ・引いた後の額は 0〜額面・額面の答えは変わらない', () => {
  let seed = 2346; const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  for (let i = 0; i < 2000; i++) {
    const p = rnd(9000000), over = !!rnd(2), k = 1 + rnd(3), y = T.year(p, over, k);
    assert.ok(y.net >= 0 && y.net <= p);
    assert.equal(y.net + y.shotokuzei + y.juminzei, p);
    if (i % 10) continue;
    // 同じ所得になる給与の収入を探し、住民税の計算の年税額と比べる
    const nd = JV.CURRENT, inc = J.incomeLine(y.zatsu, nd);
    if (inc > 0 && J.kyuyoShotoku(inc, nd).value === y.zatsu) assert.equal(J.calc({ income: inc, city: { kyuchi: k } }, nd).total, y.juminzei, p);
  }
  for (let i = 0; i < 300; i++) {
    const a = { birth: (1953 + rnd(20)) + '-0' + (1 + rnd(9)) + '-1' + rnd(10), kiso: rnd(900000), kosei: 1 + rnd(2500000), age: 60 + rnd(16) };
    const r = C.calc(a), s = JSON.stringify(r); T.calc(r); assert.equal(JSON.stringify(r), s);
  }
});
test('画面の前提の年は、所得税と住民税の値の今の年', () => {
  assert.equal(TAX.years[TAX.CURRENT].label, '令和8年分');
  assert.equal(JV.nendo[JV.CURRENT].label, '令和9年度');
  for (const s of V.SOURCES) assert.match(s.checked, /^\d{4}-\d{2}-\d{2}$/);
});
