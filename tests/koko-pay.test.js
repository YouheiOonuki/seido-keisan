'use strict';
// 高校無償化: 答えの所で、国と都府県の支援が誰に・いつ払われるか（入学の時にいったん払う額が在るのか）が読める（yorozu-plans Q-2207）。
// 字は lib/koko-values.js の PAY だけが持つ（出典は SOURCES。2026-12-21 に原文で確かめた）
const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('../lib/koko.js');
const V = require('../lib/koko-values.js');

const lines = (input) => K.payLines(K.calc(input));
const base = { setchi: 'shiritsu', type: 'zen', fee: 600000 };

test('国の支援が出る答えには、学校が受け取って授業料から引く・先に払って後で戻る学校が在る、の 1 行', () => {
  const l = lines(base);
  assert.deepEqual(l, [V.PAY.kuni.text]);
  assert.match(l[0], /学校が受け取って授業料から引きます/);
  assert.match(l[0], /先に全額払い、後で差額が戻ります/);
});

test('答えが出ていない時と、国の支援が 0 の時は出さない', () => {
  assert.deepEqual(lines({ setchi: 'shiritsu', type: 'zen' }), []);
  assert.deepEqual(lines({ ...base, status: 'gai', gai: { kubun: 'a', zaiko: false } }), []);
});

test('東京都: 払った授業料の分が申請者の口座に、都内 10・12・3 月／都外 12・3 月', () => {
  const l = lines({ ...base, pref: '東京都' });
  assert.equal(l.length, 2);
  assert.match(l[1], /申請者の口座に振り込まれます/);
  assert.match(l[1], /都内の学校が10・12・3月、都外の学校が12・3月/);
  // 上乗せが 0（授業料が国の上限以下）の時と、新制度の対象外の生徒の時は出さない
  assert.deepEqual(lines({ ...base, fee: 400000, pref: '東京都' }), [V.PAY.kuni.text]);
  assert.equal(lines({ ...base, pref: '東京都', status: 'gai', gai: { kubun: 'c' } }).some(t => /東京都/.test(t)), false);
});

test('大阪府の推進校は相殺で授業料の負担なし。推進校でなければ出さない', () => {
  assert.match(lines({ ...base, pref: '大阪府' })[1], /相殺するので、授業料と施設整備費等は保護者の負担がありません/);
  assert.equal(lines({ ...base, pref: '大阪府', osakaSuishin: false }).length, 1);
});

test('神奈川県・埼玉県・愛知県・兵庫県は、支援が額に入る時だけ', () => {
  assert.match(lines({ ...base, pref: '神奈川県' })[1], /学校が授業料を軽減します/);
  assert.equal(lines({ ...base, pref: '神奈川県', kanagawaIn: false }).length, 1);
  assert.equal(lines({ ...base, pref: '埼玉県' }).length, 1);   // それ以外の区分は国だけ
  assert.match(lines({ ...base, pref: '埼玉県', saitamaKubun: 'k2' })[1], /後で返すか、まだ払っていない授業料等に充てます/);
  assert.match(lines({ ...base, pref: '愛知県' })[1], /入学後に学校から申請の案内/);
  assert.equal(lines({ ...base, pref: '兵庫県' }).length, 1);   // 入学金支援の条件に当たらない
  assert.match(lines({ ...base, pref: '兵庫県', hyogoHikazei: true })[1], /7〜9月ごろに申請し、学校を通じて支給/);
  assert.equal(lines({ ...base, pref: '千葉県' }).length, 1);   // 上乗せを持たない県は国だけ
});

test('PAY の出典のキーは SOURCES に在り、確かめた字が where に在る', () => {
  const keys = new Set(V.SOURCES.map(s => s.key));
  for (const [k, p] of Object.entries(V.PAY)) {
    assert.ok(p.src.length > 0, k);
    p.src.forEach(s => assert.ok(keys.has(s), k + ' → ' + s));
  }
  const where = (key) => V.SOURCES.filter(s => s.key === key).map(s => s.where).join(' ');
  assert.match(where('qa'), /先に授業料を全額徴収し、後から差額を還付/);
  assert.match(where('tokyoFaq'), /保護者の口座に振り込み/);
  assert.match(where('saitamaPdf'), /還付.*相殺/);
  assert.match(where('kanagawa'), /在学する学校が授業料の軽減を行います/);
  assert.match(where('hyogoPdf'), /7月〜9月頃（入学後）/);
  assert.match(where('aichi'), /申請手続きは、入学後に学校からお知らせします/);
});

test('画面: 答えの表の下に #r-pay が在り、app.js が lib の payLines で描く', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const html = fs.readFileSync(path.join(__dirname, '..', 'koko-mushoka', 'index.html'), 'utf8');
  const app = fs.readFileSync(path.join(__dirname, '..', 'koko-mushoka', 'app.js'), 'utf8');
  assert.ok(html.indexOf('id="sum"') < html.indexOf('id="r-pay"') && html.indexOf('id="r-pay"') < html.indexOf('id="r-note"'));
  assert.match(app, /K\.payLines\(r\)/);
});
