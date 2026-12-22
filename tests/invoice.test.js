// 2割特例の後の消費税の比較のテスト: node --test tests/*.test.js
// 期待値は国税庁「２割特例用 確定申告の手引き」の設例、インボイスQ&A 問117-3・問130、令和8年度税制改正特集、
// 消費税法・国税通則法・地方税法の端数処理から手で計算した（出典は lib/invoice-values.js の SOURCES）
const test = require('node:test');
const assert = require('node:assert/strict');
const I = require('../lib/invoice.js');
const V = require('../lib/invoice-values.js');

// --- 国税庁「２割特例用 確定申告の手引き」の設例（国税太郎。システムサービス業、4〜12月の課税売上 6,609,330円（税込）、
//     売上の値引き 192,900円）: 税抜 6,008,481円 → 課税標準額 6,008,000円 → 消費税額 468,624円、返還等の税額 13,678円、
//     基礎 454,946円 × 80% ＝ 特別控除税額 363,956円、差引税額 90,900円
test('国税庁の2割特例の設例（国税太郎）を 1 円まで再現する', () => {
  const r = I.calc({ uriage: 6609330, henkan: 192900 });
  assert.equal(r.base.zeinuki, 6008481);
  assert.equal(r.base.hyojun, 6008000);
  assert.equal(r.base.uriageTax, 468624);
  assert.equal(r.base.henkanTax, 13678);
  assert.equal(r.base.base, 454946);
  const n = r.methods.niwari;
  assert.equal(n.kojo, 363956);
  assert.equal(n.r.diff, 90990);
  assert.equal(n.r.koku, 90900);
  // 地方消費税 90,900 × 22/78 ＝ 25,638.4… → 100円未満切り捨て 25,600
  assert.equal(n.r.chiho, 25600);
  assert.equal(n.r.total, 116500);
});

// --- 税込 880万円（税抜 800万円）・第5種・インボイスあり仕入 110万円・なし 55万円（令和9年分）
test('令和9年分: 3割特例・簡易課税・本則課税・2割特例の比較（サービス業）', () => {
  const r = I.calc({ year: 2027, uriage: 8800000, kubun: 5, shiire: 1100000, noinv: 550000 });
  assert.equal(r.ready, true);
  assert.equal(r.base.uriageTax, 624000);                 // 8,000,000 × 7.8%
  const m = r.methods;
  assert.deepEqual([m.sanwari.kojo, m.sanwari.r.koku, m.sanwari.r.chiho, m.sanwari.r.total], [436800, 187200, 52800, 240000]);
  assert.deepEqual([m.kani.kojo, m.kani.r.koku, m.kani.r.chiho, m.kani.r.total], [312000, 312000, 88000, 400000]);
  // 本則: 1,100,000 × 7.8/110 ＝ 78,000、550,000 × 7.8/110 × 70% ＝ 27,300（令和8年10月〜令和10年9月は 70%）
  assert.equal(m.honsoku.kojo, 105300);
  assert.deepEqual([m.honsoku.r.koku, m.honsoku.r.chiho, m.honsoku.r.total], [518700, 146300, 665000]);
  assert.deepEqual(m.honsoku.noinvPct, [70]);
  assert.deepEqual([m.niwari.kojo, m.niwari.r.total], [499200, 160000]);
  assert.equal(r.best, 'sanwari');
  assert.equal(m.sanwari.available, true);
  assert.equal(m.niwari.available, false);                // 2割特例は令和8年分まで（参考として出すだけ）
});

// --- 問117-3: 小売業（第2種 80%）は簡易課税のほうが 3割特例より少ない。第3種（70%）は同じ
test('小売業（第2種）は簡易課税が少なく、第3種は3割特例と同じ', () => {
  const r2 = I.calc({ uriage: 8800000, kubun: 2 });
  assert.equal(r2.methods.kani.r.total, 160000);
  assert.equal(r2.best, 'kani');
  const r3 = I.calc({ uriage: 8800000, kubun: 3 });
  assert.equal(r3.methods.kani.r.total, r3.methods.sanwari.r.total);
  assert.equal(r3.ties.length, 1);
  const r6 = I.calc({ uriage: 8800000, kubun: 6 });
  assert.equal(r6.methods.kani.r.total, 480000);          // 624,000 × 60% ＝ 374,400 ＋ 105,600
  assert.equal(r6.best, 'sanwari');
});

test('みなし仕入率は 90・80・70・60・50・40%', () => {
  assert.deepEqual(V.kubun.map((k) => k.rate), [90, 80, 70, 60, 50, 40]);
});

// --- 本則課税は仕入れを入れたときだけ「いちばん少ない」の候補にする
test('仕入れが空なら本則課税を比べない', () => {
  const r = I.calc({ uriage: 1100000, kubun: 1 });
  assert.equal(r.methods.honsoku.shiireEntered, false);
  assert.equal(r.best, 'kani');
});

// --- 令和10年分: インボイスのない仕入れは 1〜9 月が 70%、10〜12 月が 50%
test('令和10年分はインボイスのない仕入れの割合が 10 月で変わる', () => {
  assert.deepEqual(I.keikaSegments(2027), [{ from: '2027-01-01', to: '2027-12-31', pct: 70 }]);
  assert.deepEqual(I.keikaSegments(2028), [{ from: '2028-01-01', to: '2028-09-30', pct: 70 }, { from: '2028-10-01', to: '2028-12-31', pct: 50 }]);
  assert.deepEqual(I.keikaSegments(2029), [{ from: '2029-01-01', to: '2029-12-31', pct: 50 }]);
  assert.deepEqual(I.keikaSegments(2026), [{ from: '2026-01-01', to: '2026-09-30', pct: 80 }, { from: '2026-10-01', to: '2026-12-31', pct: 70 }]);
  assert.deepEqual(I.keikaSegments(2032), []);
  const r = I.calc({ year: 2028, uriage: 8800000, noinv: 1100000, noinvLate: 330000 });
  // 770,000 × 7.8/110 × 70% ＝ 38,220、330,000 × 7.8/110 × 50% ＝ 11,700
  assert.equal(r.methods.honsoku.kojo, 38220 + 11700);
  assert.deepEqual(r.methods.honsoku.noinvPct, [70, 50]);
  // 10〜12 月分が全体より多く入っても全体を超えない
  assert.equal(I.calc({ year: 2028, uriage: 8800000, noinv: 110000, noinvLate: 999999 }).methods.honsoku.kojo, 3900);
  // 令和11年分は 1 年を通して 50%
  assert.equal(I.calc({ year: 2029, uriage: 8800000, noinv: 1100000 }).methods.honsoku.kojo, 39000);
});

// --- 使えるかの判定
test('3割特例は令和10年分まで・2年前の課税売上高1,000万円以下、簡易課税は5,000万円以下', () => {
  assert.equal(I.calc({ year: 2028, uriage: 1100000 }).methods.sanwari.available, true);
  assert.equal(I.calc({ year: 2029, uriage: 1100000 }).methods.sanwari.available, false);
  assert.equal(I.calc({ year: 2027, uriage: 1100000, kijun: 'le50m' }).methods.sanwari.available, false);
  assert.equal(I.calc({ year: 2027, uriage: 1100000, kijun: 'le50m' }).methods.kani.available, true);
  const g = I.calc({ year: 2027, uriage: 1100000, kijun: 'gt50m', shiire: 0 });
  assert.equal(g.methods.kani.available, false);
  assert.equal(g.best, 'honsoku');
  assert.equal(I.calc({ year: 2029, uriage: 8800000, kubun: 5 }).best, 'kani');
});

// --- 本則課税で仕入れの税額が売上の税額より多い → 還付の目安
test('本則課税の還付（控除しきれない税額）', () => {
  const r = I.calc({ uriage: 1100000, shiire: 3300000 });
  const h = r.methods.honsoku.r;
  assert.equal(h.refund, true);
  assert.equal(h.koku, 78000 - 234000);
  assert.equal(h.chiho, -44000);
  assert.equal(h.total, -200000);
  assert.equal(r.best, 'honsoku');
});

// --- 端数: 課税標準額は 1,000 円未満、差引税額と地方消費税は 100 円未満を切り捨て
test('端数の切り捨て', () => {
  const r = I.calc({ uriage: 1234567, kubun: 5 });
  assert.equal(r.base.zeinuki, 1122333);                  // 1,234,567 × 100/110 ＝ 1,122,333.6
  assert.equal(r.base.hyojun, 1122000);
  assert.equal(r.base.uriageTax, 87516);                  // 1,122,000 × 7.8%
  assert.equal(r.methods.kani.kojo, 43758);
  assert.equal(r.methods.kani.r.koku, 43700);             // 43,758 → 43,700
  assert.equal(r.methods.kani.r.chiho, 12300);            // 43,700 × 22/78 ＝ 12,325.6 → 12,300
  assert.equal(I.tax78of110(1000), 70);                   // 70.9 → 70
});

// --- 簡易課税の届出の期限（2割特例・3割特例の翌年分は、その年分の確定申告期限まで）
test('確定申告期限: 3月31日が土日なら翌平日（国税庁のリーフレットは令和11年分を令和12年4月1日と明記）', () => {
  for (const y of Object.keys(V.years)) {
    const k = V.years[y].kigen;
    const d = new Date(k + 'T00:00:00Z');
    assert.ok([1, 2, 3, 4, 5].includes(d.getUTCDay()), y + ' の期限 ' + k + ' が平日');
    const m31 = new Date((Number(y) + 1) + '-03-31T00:00:00Z');
    if ([1, 2, 3, 4, 5].includes(m31.getUTCDay())) assert.equal(k, (Number(y) + 1) + '-03-31');
    else assert.ok(k > (Number(y) + 1) + '-03-31' && k <= (Number(y) + 1) + '-04-02');
  }
  assert.equal(V.years[2029].kigen, '2030-04-01');
  assert.deepEqual(I.kaniDeadline(2027), { tokurei: '2028-03-31', normal: '2026-12-31' });
});

test('経過措置の割合（問130）: 80 → 70 → 50 → 30%', () => {
  assert.deepEqual(V.keika.map((k) => [k.from, k.to, k.pct]), [
    ['2023-10-01', '2026-09-30', 80], ['2026-10-01', '2028-09-30', 70], ['2028-10-01', '2030-09-30', 50], ['2030-10-01', '2031-09-30', 30],
  ]);
});

// --- 入力の正規化とファイル
test('入力の正規化: 空欄は null、範囲外は既定値', () => {
  const d = I.normalizeInput({ uriage: '1,100,000円', year: 2030, kubun: 9, kijun: 'x', shiire: '' });
  assert.equal(d.uriage, 1100000);
  assert.equal(d.year, 2027);
  assert.equal(d.kubun, 5);
  assert.equal(d.kijun, 'le10m');
  assert.equal(d.shiire, null);
  assert.equal(I.calc({}).ready, false);
  assert.deepEqual(I.calc({}).missing, ['uriage']);
});

test('ファイルの書き出し・読み込み', () => {
  const f = I.toExportFile({ uriage: 5500000, kubun: 2 }, new Date('2026-09-25T00:00:00Z'));
  assert.equal(f.tool, 'seido-keisan-invoice');
  assert.equal(f.version, 1);
  const back = I.fromExportFile(JSON.parse(JSON.stringify(f)));
  assert.equal(back.ok, true);
  assert.equal(back.data.uriage, 5500000);
  assert.equal(I.fromExportFile({ tool: 'seido-keisan-iryohi', version: 1, data: {} }).ok, false);
  assert.equal(I.fromExportFile({ tool: 'seido-keisan-invoice', version: 2, data: {} }).ok, false);
});

test('確認日と出典', () => {
  assert.match(V.CHECKED, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(V.SOURCES.length >= 10);
  V.SOURCES.forEach((s) => assert.match(s.url, /^https:\/\//));
});

// ===== 飲食料品（8%。2027年4月〜2029年3月は 1%。令和8年法律第102号 2条・4条・7条。Q-2295） =====
// --- 国税庁のリーフレット「飲食料品に係る２年間の消費税率引下げについて」5 の計算例:
//     飲食料品の小売（第2種）2,000万円（税20万円）＋ 雑貨などの小売（第2種）300万円（税30万円）→ 控除 20＋24 ＝ 44万円、納付税額 6万円
test('国税庁のリーフレットの計算例（簡易課税、1%の売上と雑貨）: 納付税額 60,000円', () => {
  const r = I.calc({ year: 2028, uriage: 3300000, shokuUri: 20200000, kubun: 2 });
  assert.equal(r.base.uriageTax + r.base.uriageTax * 22 / 78, 500000);   // 売上税額 50万円
  const k = r.methods.kani;
  assert.equal(k.kojo + k.kojo * 22 / 78, 440000);                       // 仕入税額 44万円
  assert.equal(k.r.total, 60000);
});

// --- 同 Q&A 問3-7: 1%の売上を除いた 1,000万円（税100万円）に 80% → 控除は 1%の税額 25万円 ＋ 80万円
test('国税庁の Q&A 問3-7 の例: 1%の売上 2,500万円を除いた 1,000万円に、みなし仕入率 80%', () => {
  const k = I.calc({ year: 2028, uriage: 11000000, shokuUri: 25250000, kubun: 2, kijun: 'le50m' }).methods.kani;
  assert.equal(k.kojo + k.kojo * 22 / 78, 250000 + 800000);
  assert.equal(k.r.total, 200000);
});

test('売上がすべて1%の飲食料品なら、3割特例も簡易課税も納付は 0 円（法 4条・7条）', () => {
  for (const kubun of [1, 2, 3, 4, 5, 6]) {
    const r = I.calc({ year: 2028, shokuUri: 5050000, kubun });
    assert.equal(r.ready, true, '10%の売上が空でも計算する');
    assert.equal(r.methods.sanwari.r.total, 0);
    assert.equal(r.methods.kani.r.total, 0);
  }
});

// --- 手計算 1（飲食店・本則課税・令和10年分）: 店内 税抜500万円、食材 税抜150万円（1%）
//     390,000 − 1,515,000 × 0.78/101 ＝ 11,700 → 378,300、地方 378,300 × 22/78 ＝ 106,700 → 485,000。8% のままの令和8年までなら 380,000
test('手計算: 食材を仕入れる飲食店の本則課税', () => {
  const m = I.calc({ year: 2028, uriage: 5500000, kubun: 4, shokuShi: 1515000 }).methods;
  assert.equal(m.honsoku.shiireEntered, true);
  assert.equal(m.honsoku.kojo, 11700);
  assert.deepEqual([m.honsoku.r.koku, m.honsoku.r.chiho, m.honsoku.r.total], [378300, 106700, 485000]);
  assert.equal(m.sanwari.r.total, 150000);   // 390,000 × 30% ＝ 117,000 ＋ 33,000
});

// --- 手計算 2（食品の小売・令和9年分・1〜3月は 8%）: 売上 540万円、仕入れ インボイスあり 324万円・なし 54万円、割合は空欄（25%）
//     売上: 135万 → 1,250,000 × 6.24% ＝ 78,000、405万 → 4,009,000 × 0.78% ＝ 31,270
//     仕入れ: 81万 × 6.24/108 ＝ 46,800、243万 × 0.78/101 ＝ 18,766、135,000 × 6.24/108 × 70% ＝ 5,460、405,000 × 0.78/101 × 70% ＝ 2,189
test('手計算: 令和9年分の食品の小売、3つの方式', () => {
  const x = { year: 2027, shokuUri: 5400000, shokuShi: 3240000, shokuNoinv: 540000, kubun: 2 };
  const r = I.calc(x), m = r.methods;
  assert.deepEqual([r.base.hyojun, r.base.uriageTax], [5259000, 109270]);
  assert.deepEqual([m.sanwari.kojo, m.sanwari.r.koku, m.sanwari.r.chiho, m.sanwari.r.total], [54600 + 31270, 23400, 6600, 30000]);
  assert.deepEqual([m.kani.kojo, m.kani.r.koku, m.kani.r.total], [62400 + 31270, 15600, 20000]);
  assert.equal(m.honsoku.kojo, 46800 + 18766 + 5460 + 2189);
  assert.deepEqual([m.honsoku.r.koku, m.honsoku.r.chiho, m.honsoku.r.total], [36000, 10100, 46100]);
  assert.equal(r.best, 'kani');
  // 参考の2割特例は令和8年分の税率（1年を通して 8%）: 540万 → 5,000,000 × 6.24% ＝ 312,000 の 20% ＝ 62,400 ＋ 17,600
  assert.equal(m.niwari.r.total, 80000);
  // 空欄は 25% と同じ
  assert.equal(JSON.stringify(I.calc({ ...x, shokuQ1: 25 }).methods), JSON.stringify(m));
});

// --- 手計算 3（令和10年分・本則・10%と混ざる・インボイスなしは 10〜12月が 50%）: 10% の売上 220万円、食品の売上 303万円、
//     食品の仕入れ インボイスなし 101万円 → 757,500 × 0.78/101 × 70% ＝ 4,095、252,500 × 0.78/101 × 50% ＝ 975、10%の仕入れ 330万円 ＝ 234,000
//     売上税額 156,000 ＋ 23,400 ＝ 179,400 − 239,070 ＝ −59,670（還付）、地方 16,830
test('手計算: 令和10年分のインボイスのない食品の仕入れと、還付', () => {
  const m = I.calc({ year: 2028, uriage: 2200000, shokuUri: 3030000, shokuNoinv: 1010000, shiire: 3300000, kubun: 2 }).methods;
  assert.equal(m.honsoku.kojo, 234000 + 4095 + 975);
  assert.equal(m.honsoku.r.refund, true);
  assert.deepEqual([m.honsoku.r.koku, m.honsoku.r.chiho, m.honsoku.r.total], [-59670, -16830, -76500]);
});

test('飲食料品の税率の区切り: 令和9年は4月から1%、令和10年は1年を通して1%、令和11年は4月から8%。割合は年の頭の3か月に掛かる', () => {
  const seg = (y) => I.shokuSegments(y).map((s) => [s.from, s.to, s.pct]);
  assert.deepEqual(seg(2026), [['2026-01-01', '2026-12-31', 8]]);
  assert.deepEqual(seg(2027), [['2027-01-01', '2027-03-31', 8], ['2027-04-01', '2027-12-31', 1]]);
  assert.deepEqual(seg(2028), [['2028-01-01', '2028-12-31', 1]]);
  assert.deepEqual(seg(2029), [['2029-01-01', '2029-03-31', 1], ['2029-04-01', '2029-12-31', 8]]);
  // 割合 100%: 令和9年分は全部 8%、令和11年分は全部 1%
  const total = (year, shokuQ1) => I.calc({ year, shokuUri: 5400000, kubun: 2, shokuQ1 }).methods.kani.r.total;
  assert.equal(total(2027, 100), 80000);
  assert.equal(total(2027, 0), 0);
  assert.equal(total(2029, 100), 0);
  assert.equal(total(2029, 0), 80000);
  assert.equal(I.calc({ year: 2029, shokuUri: 5400000 }).methods.sanwari.available, false);
  // 税率と施行日は改定カレンダーの行と同じ
  const K = require('../lib/kaitei-values.js');
  assert.equal(K.ITEMS.find((i) => i.id === '2027-04-shokuhin').date, V.shokuRates[1].from);
});

test('飲食料品を入れない人は、入力の形も答えも変わらない。入れた値は書き出し・読み込みで戻る', () => {
  assert.deepEqual(Object.keys(I.normalizeInput({ uriage: 1 })), ['year', 'uriage', 'kubun', 'shiire', 'noinv', 'noinvLate', 'kijun', 'henkan']);
  const x = { uriage: 5500000, shiire: 1100000 };
  assert.equal(JSON.stringify(I.calc({ ...x, shokuUri: '', shokuShi: null, shokuNoinv: '', shokuQ1: '' })), JSON.stringify(I.calc(x)));
  const d = I.normalizeInput({ shokuUri: '1,000,000円', shokuShi: 500000, shokuNoinv: '0', shokuQ1: '33.33%' });
  assert.deepEqual([d.shokuUri, d.shokuShi, d.shokuNoinv, d.shokuQ1], [1000000, 500000, 0, 33.3]);
  assert.equal(I.normalizeInput({ shokuQ1: 250 }).shokuQ1, 100);
  assert.equal(I.normalizeInput({ shokuQ1: 'x' }).shokuQ1, undefined);
  assert.deepEqual(I.fromExportFile(JSON.parse(JSON.stringify(I.toExportFile(d)))).data, d);
});

test('途中の計算の行: 控除する税額は、本則課税の仕入れの行の合計と合う', () => {
  for (const year of [2027, 2028, 2029]) {
    const r = I.calc({ year, uriage: 3000000, shiire: 700000, noinv: 300000, noinvLate: 50000, shokuUri: 4000000, shokuShi: 1234567, shokuNoinv: 765432, shokuQ1: 31.5 });
    const h = r.methods.honsoku;
    assert.equal(h.steps.filter((s) => /仕入れの税額/.test(s.label)).reduce((a, s) => a + s.amount, 0), h.kojo, String(year));
    assert.equal(h.steps.filter((s) => /売上税額（国/.test(s.label)).reduce((a, s) => a + s.amount, 0), r.base.uriageTax, String(year));
  }
});

test('簡易課税をやめる届出の特例（法 3条3項）は、2027-04-01 の属する令和9年分だけ', () => {
  assert.equal(I.shokuYameDeadline(2027), '2027-12-31');
  assert.equal(I.shokuYameDeadline(2028), null);
  assert.equal(I.shokuYameDeadline(2029), null);
});

test('画面と使い方の字: 飲食料品を扱う形になっている', () => {
  const fs = require('node:fs'), path = require('node:path');
  const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
  const html = read('invoice/index.html'), guide = read('invoice/guide.html');
  for (const k of ['shokuUri', 'shokuShi', 'shokuNoinv', 'shokuQ1']) assert.match(html, new RegExp(`id="${k}" data-k="${k}"`));
  assert.match(html, /<details class="v3-opt" id="d-shoku">/, '食品を扱わない人には閉じている');
  for (const t of [html, guide]) assert.ok(!/<li>飲食料品（8%|飲食料品・新聞の取引|この計算では扱わない|標準税率10%の取引/.test(t));
  for (const key of ['hikisageLeaflet', 'hikisageQa', 'hikisageYoshiki', 'hikisageLaw']) assert.ok(guide.includes(V.SOURCES.find((s) => s.key === key).url), key);
  const ld = JSON.parse(guide.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  for (const q of ld.mainEntity) assert.ok(guide.includes(`<dt>${q.name}</dt>\n        <dd>${q.acceptedAnswer.text}</dd>`), q.name);
});
