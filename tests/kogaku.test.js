// 高額療養費の計算のテスト: node --test tests/*.test.js
// 期待値は厚生労働省の計算例（参考資料 1ページ・平成30年8月からのリーフレット 3・6ページ）、協会けんぽの表、
// 健康保険法施行令 41・42 条（令和8年8月1日施行版・令和9年8月1日施行版・その前の版）から手で計算した
// （出典は lib/kogaku-values.js の SOURCES）
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const C = require('../lib/kogaku.js');
const V = require('../lib/kogaku-values.js');

const one = (period, cat, cost, extra) => C.calc(Object.assign({ period, cat, rows: [{ cost, age: 'u70', place: 'in', rate: 0.3 }] }, extra || {}));

test('厚生労働省の計算例（令和8年8月から: 70歳未満・年収約370万〜約510万円）', () => {
  // 85,800円＋（1,000,000円−286,000円）×1%＝92,940円、200万円 102,940円、300万円 112,940円
  assert.equal(one('r8', 'u', 1000000).limit, 92940);
  assert.equal(one('r8', 'u', 2000000).limit, 102940);
  assert.equal(one('r8', 'u', 3000000).limit, 112940);
  const r = one('r8', 'u', 1000000);
  assert.equal(r.paid, 300000);
  assert.equal(r.refund, 207060);
  assert.equal(r.self, 92940);
});

test('厚生労働省の計算例（令和8年7月まで: 80,100円＋（100万円−267,000円）×1%＝87,430円、高額療養費 212,570円）', () => {
  const r = one('r7', 'u', 1000000);
  assert.equal(r.limit, 87430);
  assert.equal(r.refund, 212570);
});

test('厚生労働省の世帯合算の例（75歳以上・一般、〜令和8年7月: 49,000＋8,000＋4,000＝61,000円 → 3,400円）', () => {
  const r = C.calc({ period: 'r7', cat: 'e', plan: 'kouki', rows: [
    { who: 'self', place: 'in', cost: 490000, rate: 0.1 },
    { who: 'f1', place: 'out', cost: 80000, rate: 0.1 },
    { who: 'f1', place: 'out', cost: 40000, rate: 0.1 },
  ] });
  assert.equal(r.paid, 61000);
  assert.equal(r.refund, 3400);
  assert.equal(r.self, 57600);
});

test('1%の額の端数: 50銭以上は切り上げ、50銭未満は切り捨て（施行令42条）', () => {
  assert.equal(C.onePercent(50), 1);
  assert.equal(C.onePercent(49), 0);
  assert.equal(one('r8', 'u', 286050).limit, 85801);
  assert.equal(one('r8', 'u', 286049).limit, 85800);
  // 医療費が境目より少なければ 1% の額は 0
  assert.equal(one('r8', 'a', 500000).limit, 270300);
});

test('施行令42条1項の額（70歳未満）: 3つの表の全区分', () => {
  const cases = [
    // [期間, 区分, 医療費, 上限, 多数回]
    ['r7', 'a', 1000000, 252600 + 1580, 140100], ['r7', 'i', 1000000, 167400 + 4420, 93000], ['r7', 'u', 1000000, 87430, 44400],
    ['r7', 'e', 1000000, 57600, 44400], ['r7', 'o', 1000000, 35400, 24600],
    ['r8', 'a', 1000000, 270300 + 990, 140100], ['r8', 'i', 1000000, 179100 + 4030, 93000], ['r8', 'u', 1000000, 92940, 44400],
    ['r8', 'e', 1000000, 61500, 44400], ['r8', 'o', 1000000, 36900, 24600],
    ['r9', 'a1', 2000000, 342000 + 8600, 140100], ['r9', 'a2', 2000000, 303000 + 9900, 140100], ['r9', 'a3', 2000000, 270300 + 10990, 140100],
    ['r9', 'i1', 1000000, 209400 + 3020, 93000], ['r9', 'i2', 1000000, 194400 + 3520, 93000], ['r9', 'i3', 1000000, 179100 + 4030, 93000],
    ['r9', 'u1', 1000000, 110400 + 6320, 44400], ['r9', 'u2', 1000000, 98100 + 6730, 44400], ['r9', 'u3', 1000000, 92940, 44400],
    ['r9', 'e1', 1000000, 69600, 44400], ['r9', 'e2', 1000000, 65400, 44400], ['r9', 'e3', 1000000, 61500, 34500], ['r9', 'o', 1000000, 36900, 24600],
  ];
  for (const [p, c, cost, lim, many] of cases) {
    assert.equal(one(p, c, cost).limit, lim, p + ' ' + c);
    assert.equal(one(p, c, cost, { many: true }).limit, many, p + ' ' + c + ' 多数回');
  }
});

test('70歳以上: 外来（個人ごと）→ 世帯の順（令和8年8月から）', () => {
  // 一般: 外来 22,000円。1人で外来 30,000円 → 8,000円戻る
  let r = C.calc({ period: 'r8', cat: 'e', rows: [{ age: 'o70', place: 'out', cost: 150000, rate: 0.2 }] });
  assert.equal(r.paid, 30000);
  assert.equal(r.refund, 8000);
  assert.equal(r.self, 22000);
  // 一般: 入院 100,000円（医療費50万・2割）＋ 外来 30,000円 → 外来 22,000 に、世帯 61,500 に
  r = C.calc({ period: 'r8', cat: 'e', rows: [
    { who: 'self', age: 'o70', place: 'in', cost: 500000, rate: 0.2 },
    { who: 'self', age: 'o70', place: 'out', cost: 150000, rate: 0.2 },
  ] });
  assert.equal(r.paid, 130000);
  assert.equal(r.self, 61500);
  assert.equal(r.refund, 68500);
  // 低所得Ⅱ: 外来 11,000円、世帯 25,700円（多数回 24,600円）。低所得Ⅰ: 世帯 15,700円
  r = C.calc({ period: 'r8', cat: 'o', rows: [{ age: 'o70', place: 'in', cost: 300000, rate: 0.2 }] });
  assert.equal(r.self, 25700);
  r = C.calc({ period: 'r8', cat: 'o', many: true, rows: [{ age: 'o70', place: 'in', cost: 300000, rate: 0.2 }] });
  assert.equal(r.self, 24600);
  r = C.calc({ period: 'r8', cat: 'o1', rows: [{ age: 'o70', place: 'in', cost: 300000, rate: 0.2 }] });
  assert.equal(r.self, 15700);
  r = C.calc({ period: 'r8', cat: 'o1', rows: [{ age: 'o70', place: 'out', cost: 60000, rate: 0.2 }] });
  assert.equal(r.self, 8000);
  // 現役並み（ウ）は外来の上限なし、世帯は 70歳未満と同じ式
  r = C.calc({ period: 'r8', cat: 'u', rows: [{ age: 'o70', place: 'out', cost: 1000000, rate: 0.3 }] });
  assert.equal(r.hasGairai, false);
  assert.equal(r.self, 92940);
  // 〜令和8年7月: 一般の外来 18,000円・世帯 57,600円、低所得Ⅱ 24,600円（多数回なし）、低所得Ⅰ 15,000円
  r = C.calc({ period: 'r7', cat: 'e', rows: [{ age: 'o70', place: 'out', cost: 150000, rate: 0.2 }] });
  assert.equal(r.self, 18000);
  r = C.calc({ period: 'r7', cat: 'o', many: true, rows: [{ age: 'o70', place: 'in', cost: 300000, rate: 0.2 }] });
  assert.equal(r.self, 24600);
  r = C.calc({ period: 'r7', cat: 'o1', rows: [{ age: 'o70', place: 'in', cost: 300000, rate: 0.2 }] });
  assert.equal(r.self, 15000);
  // 令和9年8月から: 一般（標準報酬月額16万〜26万円）の外来 28,000円、〜15万円 22,000円、非課税 13,000円
  r = C.calc({ period: 'r9', cat: 'e1', rows: [{ age: 'o70', place: 'out', cost: 200000, rate: 0.2 }] });
  assert.equal(r.self, 28000);
  r = C.calc({ period: 'r9', cat: 'e3', rows: [{ age: 'o70', place: 'out', cost: 200000, rate: 0.2 }] });
  assert.equal(r.self, 22000);
  r = C.calc({ period: 'r9', cat: 'o', rows: [{ age: 'o70', place: 'out', cost: 200000, rate: 0.2 }] });
  assert.equal(r.self, 13000);
});

test('70歳未満の世帯合算は1つの病院等で21,000円以上の分だけ（施行令41条1項）', () => {
  // 本人 入院 60,000円（医療費20万）＋ 家族 外来 21,000円（7万）＋ 家族 別の外来 20,999円は合算しない
  const r = C.calc({ period: 'r8', cat: 'e', rows: [
    { who: 'self', cost: 200000, rate: 0.3, place: 'in' },
    { who: 'f1', cost: 70000, rate: 0.3, place: 'out' },
    { who: 'f1', cost: 69997, rate: 0.3, place: 'out' },
  ] });
  assert.equal(r.rows[2].pay, 20999);
  assert.equal(r.smallU70, 1);
  // 合算は 60,000 ＋ 21,000 ＝ 81,000 → 61,500 を超えた 19,500 が戻る
  assert.equal(r.refund, 19500);
  assert.equal(r.self, 61500 + 20999);
});

test('70歳以上と70歳未満がいる世帯（健保・国保）: 70歳以上の残りと70歳未満の21,000円以上を合算', () => {
  // 令和8年8月・区分エ（一般）: 70歳以上の親 入院 70,000円（医療費35万・2割）→ 61,500、子 入院 30,000円（10万・3割）
  const r = C.calc({ period: 'r8', cat: 'e', rows: [
    { who: 'f1', age: 'o70', place: 'in', cost: 350000, rate: 0.2 },
    { who: 'self', age: 'u70', place: 'in', cost: 100000, rate: 0.3 },
  ] });
  // 70歳以上の世帯: 70,000 → 61,500（8,500 戻る）。全体: 61,500 ＋ 30,000 ＝ 91,500 → 61,500（30,000 戻る）
  assert.equal(r.refund, 8500 + 30000);
  assert.equal(r.self, 61500);
});

test('診療月で表を選ぶ（2026-07 まで・2026-08〜2027-07・2027-08 から）', () => {
  assert.equal(C.periodFor('2026-07').id, 'r7');
  assert.equal(C.periodFor('2026-08').id, 'r8');
  assert.equal(C.periodFor('2027-07').id, 'r8');
  assert.equal(C.periodFor('2027-08').id, 'r9');
  assert.equal(C.periodFor('2030-01').id, 'r9');
  // 期間を選ばなければ今月の表
  assert.equal(C.calc({ cat: 'u', rows: [{ cost: 1000000 }] }, '2026-09').period.id, 'r8');
});

test('年間上限（令和8年8月から。8月〜翌7月）', () => {
  const r = C.calc({ period: 'r8', cat: 'u', yearPaid: 600000, rows: [{ cost: 1000000 }] });
  assert.equal(r.year.cap, 530000);
  assert.equal(r.year.over, 70000);
  assert.equal(C.calc({ period: 'r8', cat: 'a', rows: [{ cost: 1 }] }).year.cap, 1680000);
  assert.equal(C.calc({ period: 'r8', cat: 'i', rows: [{ cost: 1 }] }).year.cap, 1110000);
  assert.equal(C.calc({ period: 'r8', cat: 'o', rows: [{ cost: 1 }] }).year.cap, 290000);
  assert.equal(C.calc({ period: 'r8', cat: 'o1', rows: [{ cost: 1 }] }).year.cap, 180000);
  assert.equal(C.calc({ period: 'r8', cat: 'e', rows: [{ cost: 1 }] }).year.cap200, 410000);
  assert.equal(C.calc({ period: 'r9', cat: 'e3', rows: [{ cost: 1 }] }).year.cap, 410000);
  // 令和8年7月までは年間上限がない
  assert.equal(C.calc({ period: 'r7', cat: 'u', rows: [{ cost: 1 }] }).year, undefined);
});

test('入力の正規化とファイル', () => {
  const d = C.normalizeInput({ plan: 'kouki', rows: [{ age: 'u70', rate: 0.3, cost: '1000' }, { rate: 5 }] });
  assert.equal(d.rows[0].age, 'o70');          // 後期は全員 70歳以上
  assert.equal(d.rows[1].rate, 0.1);           // 知らない割合は既定（後期 1割）
  assert.equal(d.rows[0].who, 'self');
  assert.equal(C.normalizeInput({}).rows.length, 1);
  assert.equal(C.normalizeInput({ rows: new Array(30).fill({}) }).rows.length, C.MAX_ROWS);
  const f = C.toExportFile({ cat: 'u', rows: [{ cost: 5 }] });
  assert.equal(f.tool, 'seido-keisan-kogaku');
  assert.deepEqual(C.fromExportFile(JSON.parse(JSON.stringify(f))).data, C.normalizeInput({ cat: 'u', rows: [{ cost: 5 }] }));
  assert.equal(C.fromExportFile({ tool: 'x' }).ok, false);
  // 区分が無い・医療費が無いときは結果を出さない
  assert.equal(C.calc({ cat: 'zz', rows: [{ cost: 100 }] }).ready, false);
  assert.equal(C.calc({ cat: 'u' }).ready, false);
});

test('値の表の形と出典', () => {
  assert.match(V.CHECKED, /^\d{4}-\d{2}-\d{2}$/);
  const keys = new Set(V.SOURCES.map(s => s.key));
  for (const p of V.PERIODS) {
    for (const k of p.src) assert.ok(keys.has(k), p.id + ' ' + k);
    const ids = new Set();
    for (const c of p.cats) {
      assert.ok(!ids.has(c.id)); ids.add(c.id);
      for (const l of [c.u70, c.o70]) assert.ok(l.base > 0 && (l.many === null || l.many < l.base), p.id + ' ' + c.id);
      // 1%の境目 ＝ 定額 ÷ 0.3（例 85,800 ÷ 0.3 ＝ 286,000）
      for (const l of [c.u70, c.o70]) if (l.thr) assert.equal(l.thr, Math.round(l.base / 0.3), p.id + ' ' + c.id);
    }
  }
  // 画面の区分の選択肢は index.html に書かず app.js が作る（表と画面がずれない）
  const html = fs.readFileSync(path.join(__dirname, '..', 'kogaku-ryoyohi', 'index.html'), 'utf8');
  assert.ok(!/<option value="u">/.test(html));
  // 広告なし（D118）: 広告のスクリプトを読まない
  for (const f of ['index.html', 'guide.html']) {
    const h = fs.readFileSync(path.join(__dirname, '..', 'kogaku-ryoyohi', f), 'utf8');
    assert.ok(!/adsbygoogle\.js/.test(h), f + ' に広告のスクリプトがない');
    assert.ok(/google-adsense-account/.test(h), f + ' に所有確認の meta');
    // 声を外へ送る道具の頭に「入力は端末の外に出ません」を置かない（Q-1252・D1096）
    assert.ok(!h.includes('このページは広告なし・登録なし・入力は端末の外に出ません。'), f + ' に頭の定型文が無い');
    assert.ok(!/class="noad"/.test(h), f + ' に noad の段落が無い');
  }
  {
    const h = fs.readFileSync(path.join(__dirname, '..', 'kogaku-ryoyohi', 'index.html'), 'utf8');
    assert.ok(h.includes('声の入力はサーバー（Cloudflare の AI）で文字にします。保存しません。ほかの入力は端末の外に出ません。'), '声の箱の下の字');
  }
});

test('使い方ページの上限額の表が値の表（2026年8月から）と同じ', () => {
  const h = fs.readFileSync(path.join(__dirname, '..', 'kogaku-ryoyohi', 'guide.html'), 'utf8');
  const p = C.periodById('r8');
  const fmt = n => n.toLocaleString('ja-JP') + '円';
  for (const c of p.cats.filter(c => !c.o70only)) {
    const s = c.u70.thr ? fmt(c.u70.base) + '＋（医療費−' + fmt(c.u70.thr) + '）×1%〈' + fmt(c.u70.many) + '〉' : fmt(c.u70.base) + '〈' + fmt(c.u70.many) + '〉';
    assert.ok(h.includes(s), c.id + ' ' + s);
    assert.ok(h.includes(c.year / 10000 + '万円'), c.id + ' 年間');
  }
  const e = C.catById(p, 'e'), o = C.catById(p, 'o'), o1 = C.catById(p, 'o1');
  assert.ok(h.includes('<td>' + fmt(e.gairai) + '（年' + fmt(e.gairaiYear) + '）</td><td>' + fmt(e.o70.base) + '〈' + fmt(e.o70.many) + '〉</td>'));
  assert.ok(h.includes('<td>' + fmt(o.gairai) + '（年' + fmt(o.gairaiYear) + '）</td><td>' + fmt(o.o70.base) + '〈' + fmt(o.o70.many) + '〉</td>'));
  assert.ok(h.includes('<td>' + fmt(o1.gairai) + '</td><td>' + fmt(o1.o70.base) + '</td>'));
});

// --- 医療費と払う額の図（Q-480）: 線の点 ＝ calc の値。印の所の実線の高さ ＝ 結果の自己負担 ---
const KC = require('../kogaku-ryoyohi/chart.js');
const ZU_COSTS = [10000, 50000, 120000, 200000, 286000, 300000, 597000, 901000, 1000000, 1140000, 2500000, 5000000];
const zuInputs = () => {
  const out = [];
  for (const p of V.PERIODS) for (const c of p.cats) for (const ap of ['u70', 'o70', 'kouki']) {
    if (ap === 'u70' && c.o70only) continue;
    for (const many of [false, true]) for (const place of ['in', 'out']) {
      const age = ap === 'u70' ? 'u70' : 'o70', plan = ap === 'kouki' ? 'kouki' : 'kenpo';
      const rate = age === 'o70' && c.gairai === null ? 0.3 : C.defaultRate(age, plan);
      out.push({ name: [p.id, c.id, ap, many ? '多数回' : '', place].join(' '), s: { period: p.id, cat: c.id, plan, many, rows: [{ cost: 0, age, place, rate }] } });
    }
  }
  return out;
};

test('図: 印の所の実線の高さ ＝ 結果の自己負担、破線 ＝ 窓口の負担（区分の全部 × 70歳未満・以上・75歳以上 × 多数回 × 入院・外来）', () => {
  let n = 0;
  for (const { name, s } of zuInputs()) for (const cost of ZU_COSTS) {
    const st = JSON.parse(JSON.stringify(s)); st.rows[0].cost = cost;
    const r = C.calc(st, '2026-11');
    assert.ok(KC.shows(r), name);
    const f = KC.frame(C, st, '2026-11', r);
    const pt = f.line.find(p => p.cost === cost);
    assert.ok(pt, name + ' ' + cost + ' の点が線にある');
    assert.equal(pt.self, r.self, name + ' ' + cost);
    assert.equal(pt.paid, r.paid, name + ' ' + cost);
    assert.equal(pt.refund, r.refund, name + ' ' + cost);
    assert.ok(f.xMax >= cost * 2, name + ' 横の端は今の医療費の 2 倍以上');
    for (const b of KC.bends(C, st, '2026-11', r)) assert.ok(f.xMax >= b, name + ' 横の端は線が折れる所より先');
    // 線のどの点も calc と同じ（窓口の負担 ≧ 自己負担）
    for (const p of f.line) assert.ok(p.paid >= p.self && p.self >= 0, name + ' ' + p.cost);
    n++;
  }
  assert.ok(n > 1500, '組の数 ' + n);
});

test('図: 戻る額が出はじめる所は、その 1 円前で戻る額 0・その所で 0 より大きい', () => {
  for (const { name, s } of zuInputs()) {
    const st = JSON.parse(JSON.stringify(s)); st.rows[0].cost = 1000000;
    const r = C.calc(st, '2026-11');
    const b = KC.bends(C, st, '2026-11', r)[0];
    if (!(KC.at(C, st, '2026-11', 1e9).refund > 0)) continue;
    assert.ok(KC.at(C, st, '2026-11', b).refund > 0, name);
    assert.equal(KC.at(C, st, '2026-11', b - 1).refund, 0, name);
  }
});

test('図を出さない: 医療費が空、所得区分が空、世帯合算の行が 2 つ以上', () => {
  assert.equal(KC.shows(C.calc({ cat: 'u', rows: [{ cost: 0 }] }, '2026-11')), false);
  assert.equal(KC.shows(C.calc({ cat: '', rows: [{ cost: 100000 }] }, '2026-11')), false);
  assert.equal(KC.shows(C.calc({ cat: 'u', rows: [{ cost: 100000 }, { who: 'f1', cost: 50000 }] }, '2026-11')), false);
  assert.equal(KC.shows(C.calc({ cat: 'u', rows: [{ cost: 100000 }, { who: 'f1', cost: 0 }] }, '2026-11')), false);
  assert.equal(KC.shows(C.calc({ cat: 'u', rows: [{ cost: 100000 }] }, '2026-11')), true);
});

test('図の印: ← → で 1 万円・Shift で 10 万円、引くと 1 万円きざみ、結果の出ない額と欄の min・max の外へは動かない', () => {
  assert.equal(KC.keyStep('ArrowRight', false), 10000);
  assert.equal(KC.keyStep('ArrowLeft', false), -10000);
  assert.equal(KC.keyStep('ArrowRight', true), 100000);
  assert.equal(KC.keyStep('ArrowLeft', true), -100000);
  assert.equal(KC.keyStep('ArrowUp', false), 0);
  const f = { xMax: 2000000 };
  assert.equal(KC.costAtRatio(0.5, f), 1000000);
  assert.equal(KC.costAtRatio(0.123456, f), 250000);
  assert.equal(KC.costAtRatio(-1, f), 0);
  assert.equal(KC.costAtRatio(2, f), 2000000);
  const st = { cat: 'u', rows: [{ cost: 5000 }] };
  assert.equal(KC.allowed(C, st, '2026-11', 0, '0', ''), false, '0 円は結果が出ない');
  assert.equal(KC.allowed(C, st, '2026-11', -5000, '0', ''), false);
  assert.equal(KC.allowed(C, st, '2026-11', 10000, '0', ''), true);
  assert.equal(KC.allowed(C, st, '2026-11', 10000, '20000', ''), false, 'min より下');
  assert.equal(KC.allowed(C, st, '2026-11', 90000000, '0', '80000000'), false, 'max より上');
  assert.equal(KC.allowed(C, { cat: '', rows: [{ cost: 5000 }] }, '2026-11', 10000, '0', ''), false, '区分が空');
});

// --- Q-489: 印にフォーカスがある間は横の端を保つ。端に着いた次の → だけ端を 2 倍に。フォーカスが外れたら開き直した時の端 ---
const keyRun = (cost0, presses) => {
  const st = { cat: 'u', plan: 'kenpo', rows: [{ cost: cost0, age: 'u70', place: 'in', rate: 0.3 }] };
  let held = KC.frame(C, st, '2026-11', C.calc(st, '2026-11')).xMax;   // フォーカスした時の端
  const out = [];
  for (let i = 0; i <= presses; i++) {
    if (i) { const v = st.rows[0].cost + KC.keyStep('ArrowRight', false); held = KC.growEnd(held, v); st.rows[0].cost = v; }
    const f = KC.frame(C, st, '2026-11', C.calc(st, '2026-11'), held);
    const ticks = []; for (let c = 0; c <= f.xMax + 0.5; c += f.xStep) ticks.push(c);
    out.push({ cost: st.rows[0].cost, xMax: f.xMax, ticks: ticks.join(' '), at: st.rows[0].cost / f.xMax, st: JSON.parse(JSON.stringify(st)) });
  }
  return out;
};

test('図の印（Q-489）: → を 5 回押す間、目盛りの字の並びは同じで、印は毎回同じ幅だけ右へ（端に着かない値で）', () => {
  for (const cost0 of [100000, 300000, 1000000]) {
    const run = keyRun(cost0, 5);
    assert.ok(run[5].cost < run[0].xMax, cost0 + ' 端に着かない');
    for (const x of run) assert.equal(x.ticks, run[0].ticks, cost0 + ' → ' + x.cost);
    const d = run[1].at - run[0].at;
    assert.ok(d > 0);
    for (let i = 1; i < run.length; i++) assert.ok(Math.abs(run[i].at - run[i - 1].at - d) < 1e-9, cost0 + ' ' + i + ' 回目');
  }
});

test('図の印（Q-489）: 端に着いた次の → で、端の値が 2 倍になる（その時だけ描き直す）', () => {
  const first = keyRun(300000, 0)[0];
  const n = (first.xMax - 300000) / 10000;
  const run = keyRun(300000, n + 2);
  assert.equal(run[n].cost, first.xMax, '端に着いた');
  assert.equal(run[n].xMax, first.xMax);
  assert.equal(run[n + 1].xMax, first.xMax * 2, '次の → で 2 倍');
  assert.equal(run[n + 2].xMax, first.xMax * 2, 'その後は保つ');
  assert.equal(KC.growEnd(600000, 590000), 600000);
  assert.equal(KC.growEnd(600000, 600000), 600000);
  assert.equal(KC.growEnd(600000, 610000), 1200000);
  assert.equal(KC.growEnd(600000, 1300000), 2400000, 'Shift で大きく超えても、届くまで 2 倍ずつ');
});

test('図の印（Q-489）: フォーカスを外した後の端 ＝ 同じ入力で開き直した時の端。app.js は focus・blur で端を保つ・戻す', () => {
  for (const cost0 of [300000, 590000]) {
    const run = keyRun(cost0, 5), last = run[run.length - 1];
    const fresh = KC.frame(C, last.st, '2026-11', C.calc(last.st, '2026-11'));
    const after = KC.frame(C, last.st, '2026-11', C.calc(last.st, '2026-11'), 0);   // blur で held = 0
    assert.equal(after.xMax, fresh.xMax);
    assert.deepEqual(after.line, fresh.line);
  }
  const app = fs.readFileSync(path.join(__dirname, '..', 'kogaku-ryoyohi', 'app.js'), 'utf8');
  assert.match(app, /KC\.frame\(C, src, todayYm, r, held\)/);   // src は例の間は例の値、入れた後は state（Q-2193）
  assert.match(app, /markBtn\.addEventListener\('focus', function \(\) \{ if \(zu\) held = zu\.f\.xMax; \}\)/);
  assert.match(app, /markBtn\.addEventListener\('blur'[\s\S]{0,80}held = 0;/);
  assert.match(app, /held = KC\.growEnd\(held \|\| zu\.f\.xMax, v\)/);
});

test('図は上限の式を持たない（calc を呼ぶだけ）。chart.js は kogaku.js の後・app.js の前に読む', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'kogaku-ryoyohi', 'chart.js'), 'utf8').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(src, /limitOf|limitFor|onePercent|selfPay|\.base\b|GASSAN_MIN|0\.01|\/ ?100\b/);
  const html = fs.readFileSync(path.join(__dirname, '..', 'kogaku-ryoyohi', 'index.html'), 'utf8');
  const i = html.indexOf('<script src="./chart.js"></script>');
  assert.ok(i > html.indexOf('../lib/kogaku.js') && i < html.indexOf('./app.js'));
  assert.match(html, /<button type="button" class="kzu-mark" id="kzu-mark">/);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'kogaku-ryoyohi', 'kogaku.css'), 'utf8'), /@media print \{ #kzu-box \{ display: none; \} \}/);
});

// --- 窓口で払った額から入れる（yorozu-plans Q-2197）。一部負担金 ＝ かかった医療費 × 割合（協会けんぽ「療養の給付」）なので、割合で割り戻す ---
test('窓口の額から: 区分ウ・入院・窓口 300,000 円・3割 → 医療費 100 万と同じ答え（自己負担 92,940 円・戻る 207,060 円）', () => {
  const byPaid = C.calc({ period: 'r8', cat: 'u', rows: [{ paid: 300000, age: 'u70', place: 'in', rate: 0.3 }] });
  const byCost = one('r8', 'u', 1000000);
  assert.equal(byPaid.input.rows[0].cost, 1000000);
  assert.equal(byPaid.paid, 300000);
  assert.equal(byPaid.self, 92940);
  assert.equal(byPaid.refund, 207060);
  assert.equal(byPaid.self, byCost.self);
  assert.equal(byPaid.refund, byCost.refund);
});
test('窓口の額から: 2割・1割でも割り戻す。75 歳以上・一般・窓口 30,000 円・1割 → 医療費 30 万、戻りは 0', () => {
  assert.equal(C.costFromPaid(200000, 0.2), 1000000);
  const r = C.calc({ period: 'r8', plan: 'kouki', cat: 'e', rows: [{ paid: 30000, place: 'in', rate: 0.1 }] });
  assert.equal(r.input.rows[0].cost, 300000);
  assert.equal(r.paid, 30000);
  assert.equal(r.refund, 0);
});
test('窓口の額から: 割り戻した医療費に割合を掛けると、入れた額に戻る（端数のある額も）', () => {
  for (const rate of V.RATES) {
    for (const paid of [1, 7, 10, 123456, 92940, 299999, 300001, 1234567]) {
      const cost = C.costFromPaid(paid, rate);
      assert.equal(C.selfPay({ cost, rate }), paid, paid + ' ' + rate);
    }
  }
});
test('窓口の額から: paid が無い・0 の行は今の 10 割の道のまま。書き出し・読み込みで paid が残る', () => {
  assert.equal(C.normalizeRow({ cost: 500000, paid: 0, rate: 0.3 }, 'kenpo', 0).cost, 500000);
  assert.equal('paid' in C.normalizeRow({ cost: 500000, rate: 0.3 }, 'kenpo', 0), false);
  const back = C.fromExportFile(JSON.parse(JSON.stringify(C.toExportFile({ cat: 'u', rows: [{ paid: 300000, rate: 0.3 }] }))));
  assert.equal(back.data.rows[0].paid, 300000);
  assert.equal(back.data.rows[0].cost, 1000000);
});
test('図の線は 10 割の医療費で引く（窓口の額から入れていても、線の点の医療費は動く）', () => {
  const st = { period: 'r8', cat: 'u', rows: [{ paid: 300000, age: 'u70', place: 'in', rate: 0.3 }] };
  const a = KC.at(C, st, '2026-12', 500000);
  assert.equal(a.paid, 150000);
});

// --- 上限まで払っていた時の読み方（yorozu-plans Q-2197・D1868 案 B）。窓口の額が上限の式で出うる額の時は答えを 2 つ ---
test('2 つの答え: 区分ウ・入院・窓口 92,940 円・3割 → 割合どおりなら 10 割 309,800 円で 6,902 円戻る／上限まで払っていた時は 0 円・10 割 100 万円', () => {
  const raw = { period: 'r8', cat: 'u', rows: [{ paid: 92940, age: 'u70', place: 'in', rate: 0.3 }] };
  const main = C.calc(raw);
  assert.equal(main.input.rows[0].cost, 309800);
  assert.equal(main.refund, 6902);
  const alt = C.capReading(raw);
  assert.equal(alt.cost, 1000000);
  assert.equal(alt.refund, 0);
  assert.equal(alt.self, 92940);
  assert.equal(one('r8', 'u', 1000000).self, 92940);
});
test('2 つ並べるのは、上限まで払っていた時の 10 割が 1,000 万円以下の時だけ（D1877）: 区分ウ・3割は 182,940 円まで two、30 万は two でない', () => {
  const r = (paid) => C.capReading({ period: 'r8', cat: 'u', rows: [{ paid, age: 'u70', place: 'in', rate: 0.3 }] });
  assert.equal(C.TWO_MAX_COST, 10000000);
  assert.equal(r(92940).two, true);
  assert.equal(r(182940).cost, 10000000);
  assert.equal(r(182940).two, true);
  assert.equal(r(182941).two, false);
  const big = r(300000);
  assert.equal(big.two, false);
  assert.equal(big.refund, 0);
  assert.ok(big.cost > 10000000);
  assert.equal(C.calc({ period: 'r8', cat: 'u', rows: [{ paid: 300000, age: 'u70', place: 'in', rate: 0.3 }] }).refund, 207060);
});
test('2 つの答え: 上限の式で出ない額・戻る額が無い時・10 割から入れた時・2 か所以上の時は 1 つ（null）', () => {
  const r = (paid, cat, extra) => C.capReading(Object.assign({ period: 'r8', cat, rows: [{ paid, age: 'u70', place: 'in', rate: 0.3 }] }, extra));
  assert.equal(r(100000, 'e'), null);          // エは定額 61,500 円。100,000 円は上限で出ない
  assert.equal(r(61500, 'e'), null);           // 上限ちょうどは割合どおりでも戻りが 0
  assert.equal(r(85800, 'u'), null);           // ウの base ちょうどは割合どおりでも戻りが 0
  assert.equal(r(92940, 'u', { many: true }), null);   // 多数回該当は定額 44,400 円
  assert.equal(C.capReading({ period: 'r8', cat: 'u', rows: [{ cost: 309800, age: 'u70', place: 'in', rate: 0.3 }] }), null);
  assert.equal(C.capReading({ period: 'r8', cat: 'u', rows: [{ paid: 92940, age: 'u70', place: 'in', rate: 0.3 }, { who: 'f1', age: 'u70', place: 'in', cost: 100000, rate: 0.3 }] }), null);
});
test('2 つの答え: 70〜74 歳・2割でも、上限まで払っていた時の 10 割は割合どおりなら上限以上を払う額', () => {
  const alt = C.capReading({ period: 'r8', cat: 'u', rows: [{ paid: 88000, age: 'o70', place: 'in', rate: 0.2 }] });
  assert.equal(alt.cost, 506000);
  assert.ok(C.selfPay({ cost: alt.cost, rate: 0.2 }) >= 88000);
});
