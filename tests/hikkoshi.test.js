// 引越しの手続きの一覧（/seido-keisan/hikkoshi/。K233、Q-108）のテスト: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const H = require('../lib/hikkoshi.js');
const V = require('../lib/hikkoshi-values.js');
const MV = require('../lib/moving-checklist-values.js');
const B = require('../lib/box.js');
const HV = require('../lib/holidays-values.js');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ids = (b) => b.groups.flatMap((g) => g.items.map((i) => i.id));
const item = (b, id) => b.groups.flatMap((g) => g.items).find((i) => i.id === id);
function fakeStorage(init) {
  const m = new Map(Object.entries(init || {}));
  return { _m: m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

// ---------- 期限の計算 ----------
test('期限: 14 日と 90 日は英語版と同じ値を読む（値を写さない）。15 日・1 年は条文どおり', () => {
  assert.equal(V.DAYS.notice, MV.DAYS.notice);
  assert.equal(V.DAYS.cardPresent, MV.DAYS.cardPresent);
  assert.equal(V.DAYS.notice, 14);
  assert.equal(V.DAYS.cardPresent, 90);
  assert.equal(V.DAYS.jidou, 15);
  assert.equal(V.DAYS.car, 15);
  assert.equal(V.DAYS.postYears, 1);
});

test('期限: 「〜した日から 14 日以内」は初日を数えない（民法 140 条）。月・年をまたぐ、うるう年', () => {
  const b = H.build({ moveDate: '2026-11-05' }, '2026-11-05');
  assert.equal(item(b, 'tennyu').due, '2026-11-19');
  assert.equal(item(b, 'tennyu').deadlineText, '11月19日（木）まで');
  assert.equal(item(b, 'kokuho').due, '2026-11-19');
  assert.equal(item(b, 'nenkin').due, '2026-11-19');
  assert.equal(item(b, 'jidou').due, '2026-11-20');
  assert.equal(item(b, 'car').due, '2026-11-20');
  assert.equal(item(b, 'shako').due, '2026-11-20');
  assert.equal(item(H.build({ moveDate: '2026-12-25' }), 'tennyu').due, '2027-01-08');
  assert.equal(item(H.build({ moveDate: '2028-02-20' }), 'tennyu').due, '2028-03-05');   // 2028 年は 2 月 29 日がある
  assert.equal(item(H.build({ moveDate: '2027-02-20' }), 'tennyu').due, '2027-03-08');   // 14 日目の 03-06 は土曜で、次の開いている日に延びる（Q-2196）
});

test('期限: 日数でないものは原文の言い方（あらかじめ・速やかに・同時に）。期限の無いものは日付を出さない', () => {
  const b = H.build({ moveDate: '2026-11-05' }, '2026-11-01');
  assert.equal(item(b, 'tenshutsu').due, '');
  assert.match(item(b, 'tenshutsu').deadlineText, /11月5日（木）より前に（あらかじめ）/);
  assert.equal(item(b, 'menkyo').deadlineText, '速やかに');
  assert.equal(item(b, 'cardIn').deadlineText, '転入届と同時に');
  for (const id of ['lifeline', 'bank']) {
    assert.equal(item(b, id).due, '', id);
    assert.doesNotMatch(item(b, id).deadlineText, /\d+日/, id);
  }
  // 引越しの日が無いときは日数だけ
  assert.equal(item(H.build({}), 'tennyu').deadlineText, '引越しから14日以内');
  assert.equal(item(H.build({}), 'tenshutsu').deadlineText, '引越しの前に（あらかじめ）');
});

test('期限: 今日が期限を過ぎていて印が無ければ「過ぎています」、印があれば出さない。次の期限は今日以後で一番早いもの', () => {
  const b = H.build({ moveDate: '2026-11-05' }, '2026-11-20');
  assert.equal(item(b, 'tennyu').overdue, true);
  assert.equal(item(b, 'car').overdue, false);           // 11-20 は当日
  assert.equal(b.next.id, 'jidou');                      // 11-20 の 3 つのうち一覧の先
  const b2 = H.build({ moveDate: '2026-11-05', done: ['tennyu'] }, '2026-11-20');
  assert.equal(item(b2, 'tennyu').overdue, false);
  const b3 = H.build({ moveDate: '2026-11-05' }, '2026-11-01');
  assert.equal(b3.next.due, '2026-11-19');
  assert.equal(H.build({ moveDate: '2026-11-05' }, '2026-12-31').next, null);
});

// ---------- 窓口の休み（yorozu-plans QUEUE Q-2196、D1867）と郵便の目安（Q-2206） ----------
test('休み: 2027-03-27（土）にほかの市区町村へ → 転入届・国保は 4月12日（月）まで延び、延びない児童手当・車庫は 4月9日（金）までに', () => {
  const b = H.build({ moveDate: '2027-03-27', kind: 'other' }, '2027-03-27');
  const t = item(b, 'tennyu');
  assert.equal(t.due, '2027-04-12');
  assert.equal(t.deadlineText, '4月12日（月）まで');
  assert.match(t.holidayNote, /4月10日（土）は窓口の休みなので、次の開いている日まで延びます（地方自治法4条の2第4項）/);
  assert.equal(item(b, 'kokuho').deadlineText, '4月12日（月）まで');
  assert.equal(item(b, 'car').deadlineText, '4月12日（月）まで');          // 4/11（日）→ 行政機関休日法 2条
  for (const id of ['jidou', 'shako']) {
    assert.equal(item(b, id).due, '2027-04-11', id);                       // 期限の日は動かさない
    assert.equal(item(b, id).deadlineText, '4月9日（金）まで', id);
    assert.match(item(b, id).holidayNote, /休みの前の開いている日までに/, id);
  }
  assert.equal(item(b, 'nenkin').deadlineText, '4月9日（金）まで');
  assert.equal(b.next.id, 'nenkin');                                       // 4/9 の 3 つ（年金・児童手当・車庫）のうち一覧の先
  assert.equal(b.next.go, '2027-04-09');
  // 休みに当たらなければ 1 文は出さない
  assert.equal(item(H.build({ moveDate: '2026-11-05' }), 'tennyu').holidayNote, '');
});

test('休み: 祝日・振替休日・年末年始を飛ばす（表と式）', () => {
  // 2027-03-08 + 14 = 03-22（月・振替休日）→ 23 日
  assert.equal(item(H.build({ moveDate: '2027-03-08' }), 'tennyu').due, '2027-03-23');
  assert.equal(item(H.build({ moveDate: '2027-03-08' }), 'jidou').go, '2027-03-23');   // 15 日 → 03-23（火）は開いている
  // 2026-12-17 + 14 = 12-31 → 年末年始と土日を越えて 2027-01-04（月）
  assert.equal(item(H.build({ moveDate: '2026-12-17' }), 'tennyu').due, '2027-01-04');
  assert.equal(item(H.build({ moveDate: '2026-12-17' }), 'nenkin').go, '2026-12-28');
  assert.equal(H.isClosed('2027-01-03'), true);
  assert.equal(H.isClosed('2026-12-28'), false);
  assert.equal(H.isClosed('2028-01-04'), null);
});

test('休み: 祝日の表の年の外に当たる期限は延ばさず、日付も動かさない', () => {
  assert.deepEqual(HV.YEARS, { from: 2025, to: 2027 });
  assert.equal(Object.keys(HV.HOLIDAYS).length, 54);
  assert.ok(Object.keys(HV.HOLIDAYS).every((d) => +d.slice(0, 4) >= HV.YEARS.from && +d.slice(0, 4) <= HV.YEARS.to));
  // 2028-03-25（土）+ 14 = 04-08（土）: 表の外なので延ばさない
  const b = H.build({ moveDate: '2028-03-25' }, '2028-03-25');
  assert.equal(item(b, 'tennyu').due, '2028-04-08');
  assert.equal(item(b, 'tennyu').deadlineText, '4月8日（土）まで');
  assert.match(item(b, 'tennyu').holidayNote, /休みの前の開いている日までに/);
  // 平日でも祝日は分からない
  assert.match(item(H.build({ moveDate: '2028-03-27' }), 'tennyu').holidayNote, /^祝日なら、その前の開いている日までに/);
  // 表の中から延ばす先が表の外に出るときも延ばさない（2027-12-17 + 14 = 12-31）
  assert.equal(item(H.build({ moveDate: '2027-12-17' }), 'tennyu').due, '2027-12-31');
  // 郵便の目安も、さかのぼる日が表の外なら出さない
  assert.equal(item(H.build({ moveDate: '2025-01-08' }), 'yubin').due, '');
  assert.equal(item(H.build({ moveDate: '2028-03-25' }), 'yubin').deadlineText, '引越しの前に');
});

test('郵便: 引越しの日（休みならその前の営業日）から 7 営業日さかのぼった日を目安に出す。営業日は土日・祝を除く', () => {
  assert.equal(V.DAYS.postBizDays, 7);
  // 2027-03-27（土）→ 03-26（金）から 7 営業日前。03-22（振替休日）を飛ばして 03-16（火）
  const y = item(H.build({ moveDate: '2027-03-27' }), 'yubin');
  assert.equal(y.due, '2027-03-16');
  assert.equal(y.deadlineText, '3月16日（火）までに（目安）');
  assert.equal(H.bizBefore('2027-03-29', 7), '2027-03-17');
  assert.equal(item(H.build({}), 'yubin').deadlineText, '引越しの前に');
  assert.equal(V.SOURCES.yubin.url, 'https://www.post.japanpost.jp/service/receive/relocation/');
});

// ---------- 項目の出し分けと順 ----------
test('ほかの市区町村へ: 転出届 → 転入届 → カード → 国保 → 年金 → 児童手当 → 車 → 車庫 → 免許 → 銀行の順。同じ市区町村の中は転居届', () => {
  const b = H.build({ kind: 'other' });
  assert.deepEqual(b.groups.map((g) => g.when), ['before', 'after']);
  assert.deepEqual(ids(b), ['tenshutsu', 'yubin', 'lifeline', 'tennyu', 'cardIn', 'kokuho', 'nenkin', 'jidou', 'car', 'shako', 'menkyo', 'bank']);
  const s = H.build({ kind: 'same' });
  assert.deepEqual(ids(s), ['yubin', 'lifeline', 'tenkyo', 'cardSame', 'kokuhoSame', 'nenkin', 'car', 'shako', 'menkyo', 'bank']);
  assert.equal(item(s, 'tenkyo').due, '');
});

test('当てはまるものを外すと、その行だけが消える。既定は全部入り', () => {
  const all = H.build({});
  assert.equal(all.count, 12);
  const none = H.build({ has: { card: false, kokuho: false, nenkin: false, jidou: false, menkyo: false, car: false } });
  assert.deepEqual(ids(none), ['tenshutsu', 'yubin', 'lifeline', 'tennyu', 'bank']);
  assert.ok(!ids(H.build({ has: { car: false } })).includes('shako'));
  assert.ok(ids(H.build({ has: { car: false } })).includes('menkyo'));
});

test('残りの数は印の数だけ減る。知らない id・重複は落とす', () => {
  const b = H.build({ done: ['tennyu', 'tennyu', 'nai', 'yubin'] });
  assert.equal(b.left, b.count - 2);
  assert.deepEqual(b.input.done, ['yubin', 'tennyu']);
  // 種類を変えて行が消えた印は数えない
  assert.equal(H.build({ kind: 'same', done: ['tennyu'] }).left, H.build({ kind: 'same' }).count);
});

test('入力の形: 壊れた日付・知らない種類は既定に戻す', () => {
  assert.equal(H.normalize({ moveDate: '2026-02-30' }).moveDate, '');
  assert.equal(H.normalize({ moveDate: '20261105' }).moveDate, '');
  assert.equal(H.normalize({ kind: 'abroad' }).kind, 'other');
  assert.deepEqual(H.normalize(null).has, { card: true, kokuho: true, nenkin: true, jidou: true, menkyo: true, car: true });
  assert.deepEqual(H.normalize('x').done, []);
});

// ---------- 保存（箱の区画 hikkoshi） ----------
test('保存: 引越しの日の年の区画 hikkoshi に入り、開き直すと同じ入力と印が出る', () => {
  const st = fakeStorage();
  const s = { moveDate: '2027-03-28', kind: 'same', has: { car: false }, done: ['tenkyo'] };
  B.save(st, H.toBox(B.load(st).box, s, '2026', '2026-11-05').box);
  const raw = JSON.parse(st._m.get('seido-keisan_box'));
  assert.ok(raw.years['2027'].hikkoshi);
  assert.equal(raw.years['2026'], undefined);
  const l = H.fromBox(B.load(st).box, '2026-11-05');
  assert.equal(l.year, '2027');
  assert.deepEqual(l.state, H.normalize(s));
});

test('保存: 引越しの日の年を変えたら前の年の区画を外す。同じ箱のほかの区画（明細書）は消さない', () => {
  const st = fakeStorage({ 'seido-keisan_box': JSON.stringify({ version: 1, years: { 2026: { meisai: { rows: [{ amount: 1000 }] }, hikkoshi: { moveDate: '2026-12-01' } } } }) });
  const r = H.toBox(B.load(st).box, { moveDate: '2027-01-10' }, '2026', '2026-11-05');
  B.save(st, r.box);
  const raw = JSON.parse(st._m.get('seido-keisan_box'));
  assert.equal(raw.years['2026'].hikkoshi, undefined);
  assert.equal(raw.years['2026'].meisai.rows[0].amount, 1000);
  assert.equal(raw.years['2027'].hikkoshi.moveDate, '2027-01-10');
});

test('保存の壊れ: 読めない値・形の違う区画でも止まらず空の入力で始める。localStorage が使えなくても動く', () => {
  for (const v of ['{', 'null', '[]', '"x"', JSON.stringify({ version: 1, years: { 2026: { hikkoshi: 'x' } } }),
    JSON.stringify({ version: 1, years: { 2026: { hikkoshi: { moveDate: 5, kind: 9, has: [1], done: 'tennyu' } } } })]) {
    const l = H.fromBox(B.load(fakeStorage({ 'seido-keisan_box': v })).box, '2026-11-05');
    assert.equal(l.state.moveDate, '', v);
    assert.equal(l.state.kind, 'other', v);
    assert.deepEqual(l.state.done, [], v);
  }
  assert.equal(H.fromBox(B.load(null).box, '2026-11-05').year, '2026');
  const full = { getItem: () => null, setItem: () => { throw new Error('QuotaExceeded'); } };
  assert.equal(B.save(full, H.toBox(B.empty(), {}, '', '2026-11-05').box), false);
});

test('保存: 箱の区画は形と大きさだけを保つ（長い id・多すぎる印・自由な文字を入れない）', () => {
  const n = B.normalize({ version: 1, years: { 2026: { hikkoshi: { moveDate: '2026-11-05', kind: 'same', has: { car: 1, '<b>': true }, done: Array.from({ length: 80 }, (_, i) => 'a' + i).concat(['x'.repeat(40), 'メモ']), memo: '氏名' } } } });
  const h = n.years['2026'].hikkoshi;
  assert.deepEqual(Object.keys(h), ['moveDate', 'kind', 'has', 'done']);
  assert.deepEqual(h.has, { car: true });
  assert.equal(h.done.length, 50);
  assert.ok(!h.done.includes('メモ'));
});

// ---------- 窓口に行かずに・代わりの人・要るもの（yorozu-plans QUEUE Q-2340、D1962） ----------
test('行ごとの 3 つ: 国の原文で確かめた物だけ出す。電気ガス水道・銀行・同じ市区町村のカードは持たない', () => {
  const how = (b, id) => Object.fromEntries(item(b, id).how.map((x) => [x.label, x.text]));
  const b = H.build({ kind: 'other' }), s = H.build({ kind: 'same' });
  assert.match(how(b, 'tenshutsu')['窓口に行かない方法'], /マイナポータルから出せます/);
  assert.match(how(b, 'tennyu')['窓口に行かない方法'], /オンラインでは出せません/);
  assert.match(how(b, 'tennyu')['代理人'], /同じ世帯の人は委任状なしで。ほかの人は委任状。/);
  assert.match(how(b, 'tennyu')['必要なもの'], /転出証明書.*マイナンバーカード.*暗証番号/);
  assert.match(how(s, 'tenkyo')['窓口に行かない方法'], /オンラインでは出せません/);
  assert.match(how(b, 'cardIn')['必要なもの'], /暗証番号/);
  assert.match(how(b, 'shako')['窓口に行かない方法'], /e-Gov電子申請/);
  assert.deepEqual(how(b, 'jidou'), { '窓口に行かない方法': '市区町村によっては、マイナポータルから出せます。' });   // できる市区町村が在る事だけ
  for (const id of ['lifeline', 'bank']) assert.deepEqual(item(b, id).how, [], id);
  assert.deepEqual(item(s, 'cardSame').how, []);
  assert.equal(how(b, 'kokuho')['代理人'], undefined);   // 市区町村で違うので書かない
  assert.equal(how(b, 'menkyo')['代理人'], undefined);
  for (const it of V.ITEMS) for (const k of Object.keys(it.how || {})) assert.ok(V.HOW.some((h) => h[0] === k), it.id + ' ' + k);
});

test('期限を過ぎた行だけに、過ぎても届け出る事が出る。過料は住民基本台帳法の届出（転入届・転居届）だけ', () => {
  const late = H.build({ moveDate: '2026-12-01' }, '2026-12-22');
  assert.equal(item(late, 'tennyu').late, '過ぎても届け出ます。正当な理由なく届け出ないと、5万円以下の過料の対象です（住民基本台帳法52条2項）。');
  assert.equal(item(late, 'cardIn').late, '転入届が引越しから14日を過ぎると、カードは使えなくなります（番号法施行令14条2号）。');
  for (const id of ['kokuho', 'nenkin', 'car', 'shako']) { assert.match(item(late, id).late, /過ぎても/, id); assert.doesNotMatch(item(late, id).late, /過料/, id); }
  assert.match(item(H.build({ moveDate: '2026-12-01', kind: 'same' }, '2026-12-22'), 'tenkyo').late, /52条2項/);
  // 転入届が済んでいれば、転入届にもカードにも出さない
  const done = H.build({ moveDate: '2026-12-01', done: ['tennyu'] }, '2026-12-22');
  assert.equal(item(done, 'tennyu').late, '');
  assert.equal(item(done, 'cardIn').late, '');
  // 転入届の期限が休みで延びる時は、カードの 14 日も先に出す（施行令14条に、休みで延びる定めが無い）
  const nobiru = H.build({ moveDate: '2027-03-28' }, '2026-12-22');
  assert.match(item(nobiru, 'cardIn').late, /14日を過ぎると/);
  assert.equal(item(nobiru, 'tennyu').late, '');
  assert.equal(item(H.build({ moveDate: '2027-03-28', done: ['tennyu'] }, '2026-12-22'), 'cardIn').late, '');
  const before = H.build({ moveDate: '2027-03-29' }, '2026-12-22');
  assert.ok(before.groups.flatMap((g) => g.items).every((i) => i.late === ''));
});

// ---------- 窓口ごとのまとまり（yorozu-plans QUEUE Q-2421） ----------
const desks = (b) => b.desks.map((k) => [k.label, k.items.map((x) => x.name), k.first && k.first.text, k.first && k.first.items.map((x) => x.name)]);
test('窓口: 2027-03-28 にほかの市区町村へ → 新しい市区町村の 4 件と警察署の 1 件。いちばん早いのは、休みで延びないカードの 4月9日（金）', () => {
  const b = H.build({ moveDate: '2027-03-28' }, '2026-12-23');
  assert.equal(b.visits, 5);
  assert.deepEqual(desks(b), [
    ['新しい市区町村', ['転入届', 'マイナンバーカード', '国民健康保険', '児童手当'], '4月9日（金）まで', ['マイナンバーカード']],
    ['警察署', ['運転免許証'], null, null]]);
  assert.deepEqual(b.desks[0].items.filter((x) => x.proxy).map((x) => x.name), ['転入届', 'マイナンバーカード']);
  assert.deepEqual(b.desks[0].items.filter((x) => x.net === 'some').map((x) => x.name), ['児童手当']);
  assert.deepEqual(b.desks[1].online.map((x) => [x.name, x.text]), [['車庫', '4月12日（月）まで']]);
  // 印を 3 つ: 転入届が済めばカードの 14 日は消え、行くものの無い警察署は出ない
  const c = H.build({ moveDate: '2027-03-28', done: ['tennyu', 'kokuho', 'menkyo'] }, '2026-12-23');
  assert.equal(c.visits, 2);
  assert.deepEqual(desks(c), [['新しい市区町村', ['マイナンバーカード', '児童手当'], '4月12日（月）まで', ['児童手当']]]);
  assert.deepEqual(H.build({ moveDate: '2027-03-28', done: ['tennyu', 'cardIn', 'kokuho', 'jidou', 'menkyo'] }, '2026-12-23').desks, []);
});

test('窓口: 休みに当たらない日・同じ市区町村・日付なし・過ぎた後', () => {
  assert.deepEqual(desks(H.build({ moveDate: '2027-01-06' }, '2026-12-23'))[0].slice(2), ['1月20日（水）まで', ['転入届', 'マイナンバーカード', '国民健康保険']]);
  const s = H.build({ moveDate: '2027-03-28', kind: 'same' }, '2026-12-23');
  assert.deepEqual(desks(s)[0], ['市区町村', ['転居届', 'マイナンバーカード', '国民健康保険'], '4月12日（月）まで', ['転居届', 'マイナンバーカード', '国民健康保険']]);
  assert.deepEqual(desks(H.build({}, '2026-12-23'))[0].slice(2), ['引越しから14日以内', ['転入届', 'マイナンバーカード', '国民健康保険']]);
  const late = H.build({ moveDate: '2026-12-01' }, '2026-12-23');
  assert.deepEqual([late.desks[0].first.go, late.desks[0].first.overdue], ['2026-12-15', true]);
  assert.equal(H.build({ moveDate: '2026-12-09' }, '2026-12-23').desks[0].first.overdue, false, '14 日目は当日');
  // いちばん近い期限にも、カードの日が入る（ほかのどれよりも早い時だけ）
  const n = H.build({ moveDate: '2027-03-28', has: { nenkin: false }, done: ['yubin'] }, '2027-03-28').next;
  assert.deepEqual([n.id, n.go], ['cardIn', '2027-04-09']);
  // 祝日の表の年の外では、日を動かさない
  assert.equal(H.build({ moveDate: '2028-03-25' }, '2028-03-25').desks[0].first.go, '2028-04-08');
});

test('窓口: 行く・行かないの区別が、行ごとの「窓口に行かずに」の字と合う', () => {
  for (const it of V.ITEMS.filter((x) => x.desk)) {
    assert.ok(it.short && V.DESKS.some((k) => k.id === it.desk), it.id);
    const net = (it.how && it.how.net) || '';
    if (it.net === 'some') assert.match(net, /市区町村によっては/, it.id);
    else if (it.net === 'yes') assert.match(net, /で出せます/, it.id);
    else assert.ok(!net || /出せません|マイナ免許証だけの人は/.test(net), it.id);
  }
  // どこでも窓口に行かずに出せるもの・各社に伝えるものは入らない
  for (const id of ['tenshutsu', 'yubin', 'car', 'lifeline', 'bank']) assert.equal(V.ITEMS.find((x) => x.id === id).desk, undefined, id);
});

// ---------- 出典と画面の突き合わせ ----------
test('どの項目にも窓口があり、期限の無い 3 つ（郵便・電気ガス水道・銀行）以外は出典がある。出典は使い方ページに全部載る', () => {
  const guide = read('hikkoshi/guide.html');
  for (const it of V.ITEMS) {
    assert.ok(it.where, it.id);
    if (!['lifeline', 'bank'].includes(it.id)) assert.ok(it.basis.length, it.id);
    for (const [k] of it.basis) assert.ok(V.SOURCES[k], it.id + ' ' + k);
    assert.ok(!/\{\w+\}/.test(H.fill(it.text)), it.id);
  }
  for (const [k, s] of Object.entries(V.SOURCES)) assert.ok(guide.includes(s.url), k + ' ' + s.url);
  assert.match(V.CHECKED, /^\d{4}-\d{2}-\d{2}$/);
});

test('画面: 読む script が全部あり、どこにも送信しない。自由な文字の欄が無い。「全部」と言わない（A6）', () => {
  const html = read('hikkoshi/index.html');
  for (const m of html.matchAll(/<script src="(\.[^"]+)"/g)) assert.ok(fs.existsSync(path.join(ROOT, 'hikkoshi', m[1])), m[1]);
  assert.doesNotMatch(html, /type="text"|<textarea/);
  for (const f of ['hikkoshi/app.js', 'lib/hikkoshi.js', 'lib/hikkoshi-values.js']) {
    const src = read(f).replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(src, /\bfetch\s*\(|sendBeacon|XMLHttpRequest|WebSocket|geolocation/, f);
    assert.doesNotMatch(src, /全部|すべての手続き/, f);
  }
  for (const f of ['hikkoshi/index.html', 'hikkoshi/guide.html']) assert.doesNotMatch(read(f).replace(/<!--[\s\S]*?-->/g, ''), /全部|すべての手続き|全ての手続き/, f);
  assert.match(html, /この一覧は目安です。/);
  assert.match(html, /ほかにも手続きがある場合があります。/);
  assert.match(read('index.html'), /href="\.\/hikkoshi\/"/);                 // 制度の計算機の一覧から 1 リンク
  assert.match(read('sitemap.xml'), /seido-keisan\/hikkoshi\/<\/loc>/);
  assert.match(read('sitemap.xml'), /seido-keisan\/hikkoshi\/guide\.html<\/loc>/);
});

test('一覧の外に出す 1 文: 児童手当・国民年金・マイナンバーカードは、出典の条件より言い過ぎない（Q-2401）', () => {
  const b = H.build({ moveDate: '2026-11-05' }), first = (id) => item(b, id).text.split('。')[0];
  assert.equal(first('jidou'), '新しい市区町村で請求し直します（15日を過ぎると、受け取れる月が遅れることがあります）');
  assert.equal(first('nenkin'), '原則として、届け出が必要なのは、マイナンバーと基礎年金番号が結びついていない人です');
  assert.equal(first('cardIn'), '転入届から90日たってもカードを出さないと、カードは使えなくなります');
});

// 使い方の「転出届はいつから・いつまで」（yorozu-plans QUEUE Q-2134、D1783）: 今在る値（24条の「あらかじめ」と 22条の 14日）だけで、オンラインの期間の字は無い
test('使い方: 転出届はいつから・いつまでの段は、24条のあらかじめと転入届の14日だけ', () => {
  const g = read('hikkoshi/guide.html');
  const m = g.match(/<article class="card content" id="tenshutsu">([\s\S]*?)<\/article>/);
  assert.ok(m, '段が無い');
  assert.match(m[1], /<h2>転出届はいつから・いつまで<\/h2>/);
  assert.match(m[1], /「あらかじめ」/);
  assert.match(m[1], /24条/);
  assert.ok(m[1].includes(MV.DAYS.notice + '日以内'), '転入届の日数が値のファイルと違う');
  assert.doesNotMatch(m[1], /日前から/);
});

// 同じ段の取消の期限と署名用電子証明書の失効（yorozu-plans QUEUE Q-2143、D1807）: デジタル庁 FAQ Q16・Q17 の字から外れない
test('使い方: 転出届の段に、取消は転出予定日の前日までと、予定日に署名用電子証明書が失効の 2 つ', () => {
  const g = read('hikkoshi/guide.html');
  const m = g.match(/<article class="card content" id="tenshutsu">([\s\S]*?)<\/article>/);
  assert.ok(m, '段が無い');
  assert.match(m[1], /転出予定日の前日まで、マイナポータルから取り消せます/);
  assert.match(m[1], /転出予定日にマイナンバーカードの署名用電子証明書が失効します/);
  assert.equal((m[1].match(/<h[23]>/g) || []).length, 1, '見出しを足さない');
  assert.match(g, /href="https:\/\/www\.digital\.go\.jp\/policies\/moving_onestop_service\/faq-01"/);
});
