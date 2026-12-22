'use strict';
// 高校無償化: 学校の授業料の集め方 3 つのそれぞれで、春に払う額と後で戻る額が自分の額で出る（yorozu-plans Q-2322）。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const K = require('../lib/koko.js');
const V = require('../lib/koko-values.js');

const spring = (input) => K.spring(K.calc(input));
const base = { setchi: 'shiritsu', type: 'zen', fee: 600000 };
const pickRow = (x) => [x.key, x.now, x.pay, x.back];

test('私立の全日制・授業料 60 万: 待つ 0 円／引いて集める 142,800 円／全額 600,000 円で 457,200 円が戻る', () => {
  const s = spring(base);
  assert.deepEqual(s.rows.map(pickRow), [['matsu', 0, 142800, 0], ['hiku', 142800, 0, 0], ['zengaku', 600000, 0, 457200]]);
  assert.equal(s.aid, null);
});

test('入学金 25 万・施設費 20 万を入れると、春の額に足す。半年ごと・毎月の学校の額も', () => {
  const s = spring({ ...base, nyugaku: 250000, shisetsu: 200000 });
  assert.deepEqual(s.rows.map(x => x.now), [450000, 592800, 1050000]);
  assert.deepEqual(s.rows.map(x => x.half), [350000, 421400, 650000]);
  assert.equal(s.rows[2].month, 250000 + Math.ceil(800000 / 12));
});

test('都府県の分は、どの形でも後の額（東京都 43,800 円・神奈川県 22,800 円・埼玉県は施設費等と入学金も）', () => {
  assert.deepEqual(spring({ ...base, pref: '東京都' }).aid, { key: 'tokyo', name: '東京都', amount: 43800 });
  assert.equal(spring({ ...base, pref: '神奈川県' }).aid.amount, 22800);
  assert.equal(spring({ ...base, pref: '埼玉県', saitamaKubun: 'k1', shisetsu: 200000, nyugaku: 250000 }).aid.amount, 423000);
  assert.equal(spring({ ...base, pref: '愛知県', nyugaku: 250000 }).aid.amount, 200000);
  assert.equal(spring({ ...base, pref: '千葉県' }).aid, null);
});

test('大阪府の推進校は相殺の 1 行で、春は入学金だけ。推進校でなければ 3 つの形', () => {
  const s = spring({ ...base, pref: '大阪府', nyugaku: 200000, shisetsu: 100000 });
  assert.deepEqual(s.rows.map(pickRow), [['sousai', 200000, 0, 0]]);
  assert.equal(spring({ ...base, pref: '大阪府', osakaSuishin: false }).rows.length, 3);
});

test('答えが無い時・国の支援が 0 の時・新制度の対象外の生徒には出さない', () => {
  assert.equal(spring({ setchi: 'shiritsu', type: 'zen' }), null);
  assert.equal(spring({ ...base, fee: 0 }), null);
  assert.equal(spring({ ...base, status: 'gai', gai: { kubun: 'c' } }), null);
});

test('乱数: どの行も 春 ＋ 後で払う − 戻る − 都府県の分 ＝ 1年目の自己負担。calc の答えは spring を呼んでも変わらない', () => {
  let seed = 2322;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 2147483648 * n); };
  const of = (a) => a[rnd(a.length)];
  let shown = 0;
  for (let i = 0; i < 20000; i++) {
    const input = {
      setchi: of(['shiritsu', 'shiritsu', 'koritsu', 'kokuritsu']), type: of(K.TYPES), feeMode: of(['year', 'year', 'unit']),
      fee: rnd(1200000), unitFee: rnd(30000), units: rnd(40), pref: of(['', '千葉県', ...Object.keys(V.PREF_KEY)]),
      osakaSuishin: !!rnd(2), kanagawaIn: !!rnd(2), saitamaIn: !!rnd(2), saitamaKubun: of(['none', 'k2', 'k1', 'hogo']), hyogoHikazei: !!rnd(2),
      shisetsu: of([null, rnd(400000)]), nyugaku: of([null, rnd(400000)]), years: of([3, 4]),
    };
    const r = K.calc(input), before = JSON.stringify(r), s = K.spring(r);
    assert.equal(JSON.stringify(r), before);
    if (!s) continue;
    shown++;
    const own = r.first.selfFee + r.first.selfShisetsu + r.nyugaku - r.nyugakuAid;
    for (const x of s.rows) {
      assert.equal(x.now + x.pay - x.back - (s.aid ? s.aid.amount : 0), own, JSON.stringify(input));
      assert.ok(x.month <= x.half && x.half <= x.now && x.now >= 0 && x.pay >= 0 && x.back >= 0);
    }
  }
  assert.ok(shown > 10000, String(shown));
});

test('3 つの形の出典は SOURCES に在り、画面は lib の spring と V.ATSUME で描く。戻る月は国の決まりが無いと言い切る', () => {
  const keys = new Set(V.SOURCES.map(s => s.key));
  Object.values(V.ATSUME).forEach(a => a.src.forEach(s => assert.ok(keys.has(s), s)));
  assert.match(V.SOURCES.find(s => s.key === 'youryo').where, /差し引いて請求/);
  assert.match(V.PAY.kuni.text, /戻る月は、国の決まりが無く、学校ごとに違います/);
  const html = fs.readFileSync(path.join(__dirname, '..', 'koko-mushoka', 'index.html'), 'utf8');
  const app = fs.readFileSync(path.join(__dirname, '..', 'koko-mushoka', 'app.js'), 'utf8');
  assert.ok(html.indexOf('id="sum"') < html.indexOf('id="haru"') && html.indexOf('id="haru"') < html.indexOf('id="r-pay"'));
  assert.match(app, /K\.spring\(r\)/);
  assert.match(app, /V\.ATSUME_ASK/);
});
