'use strict';
// 高校無償化: 国の支援金の申請の月と、遅れた時に受け取れなくなる額が、自分の額で出る（yorozu-plans Q-2323）。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const K = require('../lib/koko.js');
const V = require('../lib/koko-values.js');

const shinsei = (input) => K.shinsei(K.calc(input));
const base = { setchi: 'shiritsu', type: 'zen', fee: 600000 };

test('私立の全日制・授業料 60 万: 1 か月ごとに 38,100 円（支給限度額の月額）', () => {
  const s = shinsei(base);
  assert.equal(s.perMonth, V.MONTHLY.shiritsu.zen);
  assert.deepEqual(s.rows, [{ month: 4, get: 457200, lost: 0 }, { month: 5, get: 419100, lost: 38100 }, { month: 6, get: 381000, lost: 76200 }]);
});

test('授業料が上限より安ければ、授業料の月額。公立は 9,900 円', () => {
  assert.equal(shinsei({ ...base, fee: 360000 }).perMonth, 30000);
  assert.equal(shinsei({ setchi: 'koritsu', type: 'zen', fee: 118800 }).perMonth, 9900);
});

test('答えが無い時・国の支援が 0 の時・新制度の対象外の生徒には出さない', () => {
  assert.equal(shinsei({ setchi: 'shiritsu', type: 'zen' }), null);
  assert.equal(shinsei({ ...base, fee: 0 }), null);
  assert.equal(shinsei({ ...base, status: 'gai', gai: { kubun: 'c' } }), null);
});

test('申請した月の 1 文: 新制度の対象外で国の支援が 0 でない人には残り、2 つの表は出ない。対象の人には表だけ、0 円の人には何も出ない', () => {
  const T = '支給は申請した月の分からです。';
  let on = 0, zero = 0;
  for (const setchi of ['shiritsu', 'koritsu', 'kokuritsu']) for (const type of K.TYPES) for (const kubun of ['a', 'b', 'c']) for (const zaiko of [true, false]) for (const ryugaku of [true, false]) for (const pref of ['', '東京都', '千葉県']) {
    const r = K.calc({ setchi, type, fee: 600000, pref, status: 'gai', gai: { kubun, zaiko, ryugaku } });
    if (!r.ready) continue;
    const l = K.payLines(r);
    assert.equal(K.spring(r), null);
    assert.equal(K.shinsei(r), null);
    if (r.first.kuni.amount > 0) { on++; assert.ok(l[0].endsWith(T)); assert.equal(l.join('').split(T).length, 2); }
    else { zero++; assert.equal(l.join('').includes(T), false); }
  }
  assert.ok(on > 0 && zero > 0);
  const shin = K.calc(base);
  assert.equal(K.payLines(shin).join('').includes(T), false);
  assert.ok(K.shinsei(shin));
});

test('どの授業料でも、受け取れる額 ＋ 受け取れなくなる額 ＝ 1年目の国の支援で、calc の答えは変わらない', () => {
  for (let fee = 1; fee < 700000; fee += 137) for (const setchi of ['shiritsu', 'koritsu', 'kokuritsu']) for (const type of K.TYPES) {
    const r = K.calc({ setchi, type, fee }), before = JSON.stringify(r), s = K.shinsei(r);
    if (!s) continue;
    s.rows.forEach(x => assert.equal(x.get + x.lost, r.first.kuni.amount));
    assert.ok(s.rows.every(x => x.get >= 0 && x.lost >= 0));
    assert.equal(JSON.stringify(r), before);
  }
});

test('出典は SOURCES に在り、画面は lib の shinsei と V.SHINSEI で描く。申請した月の字は答えの所に 2 度出さない', () => {
  const keys = new Set(V.SOURCES.map(s => s.key));
  V.SHINSEI.src.forEach(s => assert.ok(keys.has(s), s));
  assert.match(V.SOURCES.find(s => s.key === 'youryo').where, /4月に入学した者が5月に申請すると4月分は支給されない/);
  assert.match(V.SOURCES.find(s => s.key === 'tetsuzuki').where, /新入生は4月/);
  assert.doesNotMatch(V.PAY.kuni.text, /申請した月/);
  const html = fs.readFileSync(path.join(__dirname, '..', 'koko-mushoka', 'index.html'), 'utf8');
  const app = fs.readFileSync(path.join(__dirname, '..', 'koko-mushoka', 'app.js'), 'utf8');
  assert.ok(html.indexOf('id="haru"') < html.indexOf('id="shinsei"') && html.indexOf('id="shinsei"') < html.indexOf('id="r-pay"'));
  assert.match(app, /K\.shinsei\(r\)/);
  assert.match(app, /V\.SHINSEI\.first/);
});
