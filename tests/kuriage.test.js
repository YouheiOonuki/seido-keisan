// 年金の繰上げ・繰下げのテスト: node --test tests/*.test.js
// 期待値は日本年金機構の早見表（繰上げ減額率 2 種・繰下げ増額率）、在職老齢年金の計算例、
// 国民年金法施行令 4条の5・12条から手で計算した（出典は lib/kuriage-values.js の SOURCES）
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const C = require('../lib/kuriage.js');
const V = require('../lib/kuriage-values.js');

// 機構の早見表（請求時の年齢 X歳0〜11か月の率、%）
const KURIAGE_NEW = {
  60: [24.0, 23.6, 23.2, 22.8, 22.4, 22.0, 21.6, 21.2, 20.8, 20.4, 20.0, 19.6],
  61: [19.2, 18.8, 18.4, 18.0, 17.6, 17.2, 16.8, 16.4, 16.0, 15.6, 15.2, 14.8],
  62: [14.4, 14.0, 13.6, 13.2, 12.8, 12.4, 12.0, 11.6, 11.2, 10.8, 10.4, 10.0],
  63: [9.6, 9.2, 8.8, 8.4, 8.0, 7.6, 7.2, 6.8, 6.4, 6.0, 5.6, 5.2],
  64: [4.8, 4.4, 4.0, 3.6, 3.2, 2.8, 2.4, 2.0, 1.6, 1.2, 0.8, 0.4],
};
const KURIAGE_OLD = {
  60: [30.0, 29.5, 29.0, 28.5, 28.0, 27.5, 27.0, 26.5, 26.0, 25.5, 25.0, 24.5],
  61: [24.0, 23.5, 23.0, 22.5, 22.0, 21.5, 21.0, 20.5, 20.0, 19.5, 19.0, 18.5],
  62: [18.0, 17.5, 17.0, 16.5, 16.0, 15.5, 15.0, 14.5, 14.0, 13.5, 13.0, 12.5],
  63: [12.0, 11.5, 11.0, 10.5, 10.0, 9.5, 9.0, 8.5, 8.0, 7.5, 7.0, 6.5],
  64: [6.0, 5.5, 5.0, 4.5, 4.0, 3.5, 3.0, 2.5, 2.0, 1.5, 1.0, 0.5],
};
const KURISAGE = {
  66: [8.4, 9.1, 9.8, 10.5, 11.2, 11.9, 12.6, 13.3, 14.0, 14.7, 15.4, 16.1],
  67: [16.8, 17.5, 18.2, 18.9, 19.6, 20.3, 21.0, 21.7, 22.4, 23.1, 23.8, 24.5],
  68: [25.2, 25.9, 26.6, 27.3, 28.0, 28.7, 29.4, 30.1, 30.8, 31.5, 32.2, 32.9],
  69: [33.6, 34.3, 35.0, 35.7, 36.4, 37.1, 37.8, 38.5, 39.2, 39.9, 40.6, 41.3],
  70: [42.0, 42.7, 43.4, 44.1, 44.8, 45.5, 46.2, 46.9, 47.6, 48.3, 49.0, 49.7],
  71: [50.4, 51.1, 51.8, 52.5, 53.2, 53.9, 54.6, 55.3, 56.0, 56.7, 57.4, 58.1],
  72: [58.8, 59.5, 60.2, 60.9, 61.6, 62.3, 63.0, 63.7, 64.4, 65.1, 65.8, 66.5],
  73: [67.2, 67.9, 68.6, 69.3, 70.0, 70.7, 71.4, 72.1, 72.8, 73.5, 74.2, 74.9],
  74: [75.6, 76.3, 77.0, 77.7, 78.4, 79.1, 79.8, 80.5, 81.2, 81.9, 82.6, 83.3],
  75: [84.0],
};
const pct = (birth, age, mon) => C.calc({ birth, kiso: 1000000, age, mon }).pct1;

test('日本年金機構の繰上げ減額率早見表（昭和37年4月2日以降生まれ 0.4%）を全60か月で再現する', () => {
  for (const [age, row] of Object.entries(KURIAGE_NEW)) row.forEach((v, m) => assert.equal(pct('1966-05-10', +age, m), -v, age + '歳' + m + 'か月'));
});

test('日本年金機構の繰上げ減額率早見表（昭和37年4月1日以前生まれ 0.5%）を全60か月で再現する', () => {
  for (const [age, row] of Object.entries(KURIAGE_OLD)) row.forEach((v, m) => assert.equal(pct('1962-04-01', +age, m), -v, age + '歳' + m + 'か月'));
  // 境目: 1962-04-02 生まれは 0.4%
  assert.equal(C.kuriageRate('1962-04-02'), 0.004);
  assert.equal(C.kuriageRate('1962-04-01'), 0.005);
});

test('日本年金機構の繰下げ増額率早見表（66歳0か月 8.4% 〜 75歳 84.0%）を再現する', () => {
  for (const [age, row] of Object.entries(KURISAGE)) row.forEach((v, m) => assert.equal(pct('1960-06-15', +age, m), v, age + '歳' + m + 'か月'));
  // 昭和27年4月1日以前生まれは70歳（42%）まで
  assert.equal(C.kurisageMax('1952-04-01'), 60);
  assert.equal(C.kurisageMax('1952-04-02'), 120);
  const r = C.calc({ birth: '1952-04-01', kiso: 1000000, age: 72 });
  assert.equal(r.pct1, 42);
  assert.ok(r.msgs.includes('max'));
});

test('65歳1か月〜65歳11か月は繰下げの申出ができない（66歳から）', () => {
  const r = C.calc({ birth: '1966-05-10', kiso: 800000, age: 65, mon: 6 });
  assert.equal(r.k1, 0);
  assert.ok(r.msgs.includes('gap'));
});

test('年金額と端数（1円未満は四捨五入。国民年金法17条）', () => {
  // 老齢基礎年金 847,300円（例）を70歳まで繰下げ → 847,300 × 1.42 ＝ 1,203,166円
  const r = C.calc({ birth: '1966-05-10', kiso: 847300, kosei: 1200000, age: 70 });
  assert.equal(r.kiso, 1203166);
  assert.equal(r.kosei, 1704000);
  assert.equal(r.total, 2907166);
  // 60歳で繰上げ: × 0.76
  assert.equal(C.calc({ birth: '1970-01-20', kiso: 847301, age: 60 }).kiso, Math.round(847301 * 0.76));
});

test('損益分岐の年齢（額によらない。0.4%・0.7%）', () => {
  const be = (age, birth) => { const r = C.calc({ birth: birth || '1970-01-20', kiso: 800000, kosei: 1000000, age }); return r.breakEven.age.y + '歳' + r.breakEven.age.m + 'か月'; };
  // 繰上げ 60歳: 0.76 ×（t＋60）＝ t → t ＝ 190（80歳10か月）
  assert.equal(be(60), '80歳10か月');
  assert.equal(be(62), '82歳10か月');   // 0.856 ×（t＋36）＝ t → t ＝ 214 ちょうど
  assert.equal(be(64), '84歳10か月');
  // 繰下げ 70歳: 1.42 ×（t−60）＝ t → t ＝ 202.9 → 203（81歳11か月）
  assert.equal(be(66), '77歳11か月');
  assert.equal(be(68), '79歳11か月');
  assert.equal(be(70), '81歳11か月');
  assert.equal(be(75), '86歳11か月');
  // 0.5%の人の60歳（1.7 ではなく 0.7 倍）: 0.7 ×（t＋60）＝ t → t ＝ 140（76歳8か月）
  assert.equal(C.calc({ birth: '1962-04-01', kiso: 800000, age: 60 }).breakEven.t, 140);
  // 65歳から受け取るときは損益分岐がない
  assert.equal(C.calc({ birth: '1970-01-20', kiso: 800000, age: 65 }).breakEven, undefined);
});

test('累計の表: 70歳に達した月までは繰下げの累計は 0、65歳からは60か月分', () => {
  const r = C.calc({ birth: '1970-01-20', kiso: 1200000, age: 70 });
  const at70 = r.totals.find(x => x.age === 70);
  assert.equal(at70.opt, 0);
  assert.equal(at70.base, 1200000 / 12 * 60);   // 65歳に達した月の翌月分から、70歳に達した月の分まで 60 か月
  assert.equal(r.totals.find(x => x.age === 100).opt, Math.round(1200000 * 1.42 / 12 * 360));
});

test('在職老齢年金（令和8年度 65万円）: 機構の例と、繰下げの増額が平均支給率で減ること', () => {
  // 機構の例: 基本月額10万円・総報酬月額相当額46万円 → 改正後は全額支給（改正前の51万円なら 2.5万円停止）
  assert.equal(C.zairoStop(1200000, 460000), 0);
  assert.equal((100000 + 460000 - V.zairo.prevBase) / 2, 25000);
  // 基本月額10万円・賃金60万円 → (10 + 60 − 65) ÷ 2 ＝ 2.5万円停止 → 支給率 0.75
  assert.equal(C.zairoStop(1200000, 600000), 25000);
  const r = C.calc({ birth: '1966-05-10', kiso: 847300, kosei: 1200000, age: 70, wage: 600000, workTo: 70 });
  assert.equal(r.avg, 0.75);
  // 厚生年金の加算 ＝ 1,200,000 × 42% × 0.75 ＝ 378,000
  assert.equal(r.kosei, 1578000);
  // 70歳まで働いて68歳で申出（36か月すべて在職）も 0.75、66歳まで働いて70歳で申出なら（12 × 0.75 ＋ 48）÷ 60 ＝ 0.95
  assert.equal(C.calc({ birth: '1966-05-10', kosei: 1200000, age: 70, wage: 600000, workTo: 66 }).avg, 0.95);
  // 全額停止なら増額は 0
  assert.equal(C.calc({ birth: '1966-05-10', kosei: 1200000, age: 70, wage: 900000, workTo: 75 }).kosei, 1200000);
  // 繰上げと在職は一緒に計算しない
  assert.ok(C.calc({ birth: '1970-01-20', kosei: 1200000, age: 62, wage: 600000 }).msgs.includes('workEarly'));
});

test('在職老齢年金の基準額は制度の改定カレンダーと同じ（65万円・2026年4月）', () => {
  const K = require('../lib/kaitei-values.js');
  const it = K.ITEMS.find(i => i.id === '2026-04-zairo');
  assert.equal(it.date.slice(0, 7), V.zairo.from);
  assert.match(it.title, /65万円/);
  assert.match(it.what, /51万円から65万円/);
  assert.ok(it.tools.some(t => t.key === 'kuriage'));
});

test('基礎と厚生を別の年齢で繰下げる／繰上げは同時', () => {
  let r = C.calc({ birth: '1966-05-10', kiso: 800000, kosei: 1000000, age: 70, sep: true, kAge: 65 });
  assert.equal(r.pct1, 42);
  assert.equal(r.pct2, 0);
  assert.equal(r.kosei, 1000000);
  r = C.calc({ birth: '1966-05-10', kiso: 800000, kosei: 1000000, age: 65, sep: true, kAge: 68 });
  assert.equal(r.kiso, 800000);
  assert.equal(r.kosei, 1252000);
  r = C.calc({ birth: '1970-01-20', kiso: 800000, kosei: 1000000, age: 62, sep: true, kAge: 70 });
  assert.equal(r.pct2, -14.4);
  assert.ok(r.msgs.includes('together'));
});

test('65歳に達する月・受け取り始める月（誕生日の前日で数える）', () => {
  // 4月1日生まれは3月31日に65歳に達する
  assert.equal(C.indexYm(C.reachIndex('1966-04-01', 65)), '2031-03');
  assert.equal(C.indexYm(C.reachIndex('1966-04-02', 65)), '2031-04');
  // 2月29日生まれ: 平年は2月28日
  assert.equal(C.indexYm(C.reachIndex('1964-02-29', 65)), '2029-02');
  const r = C.calc({ birth: '1966-05-10', kiso: 800000, age: 70 });
  assert.equal(r.requestYm, '2036-05');
  assert.equal(r.startYm, '2036-06');
  // 過ぎた月を選ぶと注意
  assert.ok(C.calc({ birth: '1966-05-10', kiso: 800000, age: 60 }, '2026-09').msgs.includes('past'));
  assert.ok(!C.calc({ birth: '1966-05-10', kiso: 800000, age: 61 }, '2026-09').msgs.includes('past'));
});

test('特別支給の老齢厚生年金（厚生年金保険法 附則8条の2）', () => {
  assert.equal(C.tokubetsuAge('1966-04-01', 'female'), 64);
  assert.equal(C.tokubetsuAge('1966-04-02', 'female'), null);
  assert.equal(C.tokubetsuAge('1964-04-01', 'female'), 63);
  assert.equal(C.tokubetsuAge('1961-04-01', 'male'), 64);
  assert.equal(C.tokubetsuAge('1961-04-02', 'male'), null);
  assert.ok(C.calc({ birth: '1965-01-10', kosei: 500000, age: 62 }).msgs.includes('tokubetsu'));
});

test('入力の正規化とファイル', () => {
  const d = C.normalizeInput({ birth: '1966-02-30', kiso: '-5', age: 99, mon: 20 });
  assert.equal(d.birth, '');
  assert.equal(d.kiso, 0);
  assert.equal(d.age, 75);
  assert.equal(d.mon, 11);
  assert.equal(C.normalizeInput({}).age, 65);
  assert.equal(C.calc({ kiso: 1 }).ready, false);
  const f = C.toExportFile({ birth: '1966-05-10', kiso: 800000 });
  assert.equal(f.tool, 'seido-keisan-kuriage');
  assert.deepEqual(C.fromExportFile(JSON.parse(JSON.stringify(f))).data, C.normalizeInput({ birth: '1966-05-10', kiso: 800000 }));
  assert.equal(C.fromExportFile({ tool: 'seido-keisan-kuriage', version: 2 }).ok, false);
});

test('値の表と画面（広告なし D118）', () => {
  assert.match(V.CHECKED, /^\d{4}-\d{2}-\d{2}$/);
  for (const s of V.SOURCES) assert.match(s.url, /^https:\/\//);
  for (const f of ['index.html', 'guide.html']) {
    const h = fs.readFileSync(path.join(__dirname, '..', 'nenkin-kuriage', f), 'utf8');
    assert.ok(!/adsbygoogle\.js/.test(h), f + ' に広告のスクリプトがない');
    assert.ok(/google-adsense-account/.test(h), f + ' に所有確認の meta');
    // 声を外へ送る道具の頭に「入力は端末の外に出ません」を置かない（Q-1252・D1096）
    assert.ok(!h.includes('このページは広告なし・登録なし・入力は端末の外に出ません。'), f + ' に頭の定型文が無い');
    assert.ok(!/class="noad"/.test(h), f + ' に noad の段落が無い');
  }
  {
    const h = fs.readFileSync(path.join(__dirname, '..', 'nenkin-kuriage', 'index.html'), 'utf8');
    assert.ok(h.includes('<button type="button" class="btn voice-btn">音声で入力</button>') && h.includes('<p>音声はサーバーで文字にします。保存しません。</p>'), '声のボタンに、送り先と保存しない事');
    const y = require('../lib/kuriage-values.js').mangaku.monthly * 12;
    assert.ok(h.includes(`満額は<span class="v3-nb">年${y.toLocaleString('ja-JP')}円（令和8年度）</span>`), '満額は年額');
  }
});

test('使い方ページの表（増減と損益分岐）が計算と同じ', () => {
  const h = fs.readFileSync(path.join(__dirname, '..', 'nenkin-kuriage', 'guide.html'), 'utf8');
  const rows = [...h.matchAll(/<tr><th scope="row">(\d+)歳<\/th><td>([^<]+)<\/td><td>([^<]+)<\/td><\/tr>/g)];
  assert.equal(rows.length, 8);
  for (const [, age, pctText, beText] of rows) {
    const r = C.calc({ birth: '1970-01-20', kiso: 800000, kosei: 1000000, age: +age });
    assert.equal(pctText.replace('−', '-').replace('＋', ''), String(r.pct1) + '%', age);
    assert.equal(beText, r.breakEven.age.y + '歳' + r.breakEven.age.m + 'か月', age);
  }
});

// --- 受け取る額の累計の図（Q-407）: 図の点 ＝ lib の cumulativeTo の値、表の年齢では 図の数 ＝ 表の数 ---
const KC = require('../nenkin-kuriage/chart.js');
const ZU_CASES = [
  ['60歳から（繰上げ）', { birth: '1966-05-10', kiso: 800000, kosei: 1000000, age: 60 }],
  ['65歳から', { birth: '1966-05-10', kiso: 800000, kosei: 1000000, age: 65 }],
  ['75歳から（繰下げ）', { birth: '1966-05-10', kiso: 800000, kosei: 1000000, age: 75 }],
  ['生年月日の境（1962-04-01 は 0.5%）・62歳3か月から', { birth: '1962-04-01', kiso: 780000, kosei: 0, age: 62, mon: 3 }],
  ['生年月日の境（1962-04-02 は 0.4%）・62歳3か月から', { birth: '1962-04-02', kiso: 780000, kosei: 0, age: 62, mon: 3 }],
  ['働きながら 70歳から（在職の分は calc のとおり累計に入る）', { birth: '1966-05-10', kiso: 800000, kosei: 2400000, age: 70, wage: 600000, workTo: 70 }],
  ['基礎は65歳・厚生は72歳から', { birth: '1966-05-10', kiso: 800000, kosei: 1500000, age: 65, sep: true, kAge: 72 }],
];

test('図の点は、60〜100歳の全月で lib の cumulativeTo の値と同じ（60・65・75歳から、生年月日の境、在職、別々）', () => {
  // 図は足し方を持たない（月の額を読まず、lib の cumulativeTo を呼ぶだけ。Q-414）
  assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '..', 'nenkin-kuriage', 'chart.js'), 'utf8').replace(/\/\/.*$/gm, ''), /\.month\(|\+=/);
  for (const [name, inp] of ZU_CASES) {
    const r = C.calc(inp);
    const s = KC.series(C, r);
    assert.equal(s.opt.length, 481, name);
    const d = Math.min(r.k1, r.k2) < 0 ? { ...r.input, wage: 0 } : r.input;
    const opt = C.plan(d, r.k1, r.k2), base = C.plan(d, 0, 0);
    const fromT = Math.min(r.k1, r.k2, 0) + 1;
    for (let i = 0; i < 481; i++) {
      const t = s.t0 + i;
      assert.equal(s.opt[i], C.cumulativeTo(opt, fromT, t), name + ' t=' + t);
      assert.equal(s.base[i], C.cumulativeTo(base, fromT, t), name + ' t=' + t);
    }
  }
});

test('表の年齢では、図の数 ＝ 表の数（totals の全行）', () => {
  for (const [name, inp] of ZU_CASES) {
    const r = C.calc(inp);
    const s = KC.series(C, r);
    for (const row of r.totals) assert.deepEqual(KC.at(s, row.age), row, name + ' ' + row.age + '歳');
  }
});

test('つまみの既定: 逆転する年齢（か月があれば次の歳）、逆転なし・65歳からは表のいちばん上の年齢', () => {
  const late = C.calc(ZU_CASES[2][1]);   // 75歳から: 逆転は 86歳11か月
  assert.equal(late.breakEven.age.y, 86);
  assert.equal(KC.defaultAge(late), 87);
  assert.equal(KC.defaultAge(C.calc(ZU_CASES[1][1])), V.TOTAL_AGES[0]);
  // 逆転なし: 厚生だけ 75歳から・働いて全部止まる → 100歳までに追いつかない
  const never = C.calc({ birth: '1966-05-10', kiso: 0, kosei: 2400000, age: 75, wage: 2000000, workTo: 75 });
  assert.ok(never.breakEven.never);
  assert.equal(KC.defaultAge(never), V.TOTAL_AGES[0]);
  // 逆転なしの線は 100 歳まで交わらない（図の数で）
  const s = KC.series(C, never);
  assert.ok(s.opt[480] <= s.base[480]);
});

test('つまみの 1 行: 動かした年齢までの 2 本の累計と差を、表と同じ書き方で', () => {
  const r = C.calc({ birth: '1966-05-10', kiso: 800000, kosei: 1000000, age: 70 });
  const s = KC.series(C, r);
  // 70歳から: 年額 1,800,000 × 1.42 ＝ 2,556,000。80歳に達した月の分まで 10 年 ＝ 25,560,000、65歳からは 15 年 ＝ 27,000,000
  assert.equal(KC.line(KC.at(s, 80)), '80歳まで　この受け取り方 2,556万円・65歳から 2,700万円・差 −144万円');
  assert.equal(KC.line(KC.at(s, 60)), '60歳まで　この受け取り方 0万円・65歳から 0万円・差 ＋0万円');
  const row = r.totals.find((x) => x.age === 90);
  assert.equal(KC.line(KC.at(s, 90)), '90歳まで　この受け取り方 ' + KC.man(row.opt) + '・65歳から ' + KC.man(row.base) + '・差 ＋' + KC.man(row.diff));
});

test('年金の額が空のときは calc が ready にならない（図を出さない）・画面に「得」「損」「おすすめ」の語を足していない', () => {
  assert.equal(C.calc({ birth: '1966-05-10' }).ready, false);
  const app = fs.readFileSync(path.join(__dirname, '..', 'nenkin-kuriage', 'app.js'), 'utf8');
  assert.match(app, /\$\('zu-box'\)\.hidden = !r\.ready/);
  const chart = fs.readFileSync(path.join(__dirname, '..', 'nenkin-kuriage', 'chart.js'), 'utf8');
  for (const w of ['得', '損', 'おすすめ']) assert.ok(!chart.includes("'" + w) && !/[^益]損|お得|得す|おすすめ/.test(chart.replace(/\/\/.*$/gm, '')), w);
  const html = fs.readFileSync(path.join(__dirname, '..', 'nenkin-kuriage', 'index.html'), 'utf8');
  assert.ok(html.indexOf('./chart.js') > html.indexOf('../lib/kuriage.js') && html.indexOf('./chart.js') < html.indexOf('./app.js'));
  // つまみは保存しない（data-k を持たない）
  assert.match(html, /<input type="range" id="zu-pick" min="60" max="100" step="1"/);
  assert.doesNotMatch(html, /id="zu-pick"[^>]*data-k/);
});

// --- 加給年金（Q-2342）: 配偶者の生年月日を入れた人だけ。額は日本年金機構「加給年金額と振替加算」（令和8年4月から） ---
const KK = { birth: '1962-05-10', kiso: 800000, kosei: 1200000, age: 70, spouse: '1967-05-10' };
test('加給年金: 5歳下の配偶者・70歳から → 待つ60か月分 2,118,500円を受け取れず、追いつくのは84歳6か月。基礎だけ70歳なら全部受け取れて81歳11か月', () => {
  const r = C.calc(KK);
  assert.equal(r.total, 2840000);
  assert.equal(r.kakyu.year, 423700);        // 243,800 ＋ 179,900
  assert.equal(r.kakyu.months, 60);          // 2027年6月分〜2032年5月分
  assert.equal(r.kakyu.untilYm, '2032-05');
  assert.equal(r.kakyu.lost, 2118500);       // 423,700 × 5年
  // （200万 × 5年 ＋ 2,118,500）÷ 月 70,000円の差 ＝ 173.1 → 174か月。60 ＋ 174 ＝ 234か月 ＝ 84歳6か月
  assert.deepEqual(r.breakEven.age, { y: 84, m: 6 });
  const [sel, kiso, base] = r.kakyu.rows;
  assert.deepEqual([sel.key, sel.total, sel.lost, sel.breakEven.t], ['sel', 2840000, 2118500, 234]);
  // 基礎だけ: 80万 × 5年 ÷ 月 28,000円の差 ＝ 142.9 → 143か月 → 81歳11か月
  assert.deepEqual([kiso.key, kiso.total, kiso.lost, kiso.breakEven.age], ['kiso', 2336000, 0, { y: 81, m: 11 }]);
  assert.deepEqual([base.key, base.total, base.lost, base.breakEven], ['base', 2000000, 0, null]);
});
test('加給年金: 配偶者が65歳に達した月の分まで。待つ月より短ければその月数だけ、長ければ待った月数だけ受け取れない', () => {
  assert.equal(C.calc({ ...KK, spouse: '1965-05-10' }).kakyu.lost, 423700 * 3);
  const ten = C.calc({ ...KK, spouse: '1972-05-10' }).kakyu;
  assert.deepEqual([ten.months, ten.lostMonths, ten.lost, ten.sum], [120, 60, 2118500, 4237000]);
  // 1日生まれは前の月に65歳に達する（5月1日 → 4月）
  assert.equal(C.calc({ ...KK, spouse: '1967-05-01' }).kakyu.months, 59);
  // 年上・同じ月は受け取る月がない
  for (const s of ['1960-01-01', '1962-05-10', '1962-05-31']) assert.equal(C.calc({ ...KK, spouse: s }).kakyu.months, 0, s);
  // 欄の上限より後の日は読まない
  assert.equal(C.normalizeInput({ ...KK, spouse: '2010-12-31' }).spouse, '2010-12-31');
  for (const s of ['2011-01-01', '2099-01-01']) assert.equal(C.normalizeInput({ ...KK, spouse: s }).spouse, undefined, s);
});
test('加給年金: 65歳に達した日が 2028年4月1日より前（1963年4月1日以前生まれ）は今の額、後は見直し後の額（令和7年法律第74号附則12条4項）', () => {
  const y = birth => { const k = C.kakyu(C.normalizeInput({ birth, kosei: 1, spouse: '1990-01-01' })); return [k.year, k.revised]; };
  assert.deepEqual(y('1963-04-01'), [423700, false]);   // 65歳に達するのは 2028年3月31日
  assert.deepEqual(y('1963-04-02'), [367200, true]);    // 2028年4月1日
  assert.deepEqual(y('1943-04-02'), [423700, false]);
  assert.deepEqual(y('1943-04-01'), [387700, false]);
  assert.deepEqual(y('1942-04-01'), [351800, false]);
  assert.deepEqual(y('1941-04-01'), [315700, false]);
  assert.deepEqual(y('1940-04-01'), [279800, false]);
});
test('加給年金: 繰上げは65歳から付くので比べ方は変わらない。在職で厚生年金が全部止まる月は加給年金も止まる', () => {
  const early = C.calc({ ...KK, age: 62 });
  assert.equal(early.kakyu.lost, 0);
  assert.deepEqual(early.breakEven, C.calc({ ...KK, age: 62, spouse: '' }).breakEven);
  // 基本月額 10万・賃金 90万 → 止まる額 (10＋90−65)÷2 ＝ 17.5万 ＞ 10万 で全部停止。67歳まで働く 23か月（1〜23か月目）は 65歳からでも付かない
  const w = C.calc({ ...KK, wage: 900000, workTo: 67 }).kakyu;
  assert.deepEqual([w.lostMonths, w.lost], [37, Math.round(423700 * 37 / 12)]);
  // 一部だけ止まる人（賃金 60万 → 2.5万円停止）は加給年金は全部付く
  assert.equal(C.calc({ ...KK, wage: 600000, workTo: 67 }).kakyu.lostMonths, 60);
});
test('加給年金: 配偶者の生年月日が無ければ、受け取りも結果も足さない（乱数 300 回）。入れた人の差は、受け取れない額の分だけ', () => {
  let seed = 2342; const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  for (let i = 0; i < 300; i++) {
    const a = { birth: (1945 + rnd(35)) + '-0' + (1 + rnd(9)) + '-1' + rnd(10), kiso: rnd(900000), kosei: 1 + rnd(2500000), age: 60 + rnd(16), mon: rnd(12), sep: !!rnd(2), kAge: 65 + rnd(11), kMon: rnd(12), wage: rnd(2) ? rnd(1000000) : 0, workTo: 66 + rnd(15) };
    const n = C.calc(a), s = C.calc({ ...a, spouse: (1950 + rnd(50)) + '-06-15' });
    assert.equal('kakyu' in n, false);
    assert.deepEqual([s.total, s.kiso, s.kosei, s.baseTotal, s.avg, s.stop], [n.total, n.kiso, n.kosei, n.baseTotal, n.avg, n.stop]);
    s.totals.forEach((t, j) => { if (t.age >= 100 && s.kakyu.months <= 420) assert.ok(Math.abs((n.totals[j].diff - t.diff) - s.kakyu.lost) <= 3, JSON.stringify(a)); });
  }
});
test('加給年金: 画面は、配偶者の欄が空の間は加給年金の枠を出さない（index.html の既定も hidden）', () => {
  const h = fs.readFileSync(path.join(__dirname, '..', 'nenkin-kuriage', 'index.html'), 'utf8');
  assert.match(h, /<div id="kakyu-box" hidden>/);
  assert.match(h, /<input type="date" id="spouse" data-k="spouse"/);
});

test('請求の月が過ぎている年金: 基礎と厚生を分け、過ぎた側の名前と月を出す', () => {
  const past = (inp, today) => KC.pastOf(C, C.calc(inp, today), today).map((x) => x.name + ' ' + x.ym);
  const D = { birth: '1959-06-15', kiso: 800000, kosei: 1200000 };
  assert.deepEqual(past(Object.assign({ age: 70, sep: true, kAge: 65 }, D), '2026-12'), ['老齢厚生年金 2024-06']);
  assert.deepEqual(past(Object.assign({ age: 65, sep: true, kAge: 70 }, D), '2026-12'), ['老齢基礎年金 2024-06']);
  assert.deepEqual(past(Object.assign({ age: 66, sep: true, kAge: 67 }, D), '2026-12'), ['老齢基礎年金 2025-06', '老齢厚生年金 2026-06']);
  assert.deepEqual(past(Object.assign({ age: 70 }, D), '2026-12'), []);
  assert.deepEqual(past(Object.assign({ age: 65 }, D), '2026-12'), []);   // 65歳からは今までどおり出さない
  assert.deepEqual(past({ birth: '1959-06-15', kiso: 800000, age: 70, sep: true, kAge: 65 }, '2026-12'), []);   // 額の無い年金は数えない
});

test('「繰上げは、さかのぼって請求できません。」は、繰上げ（65歳前）の時だけ', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'nenkin-kuriage', 'app.js'), 'utf8');
  assert.match(app, /m === 'past' && Math\.min\(r\.k1, r\.k2\) >= 0/);
});
