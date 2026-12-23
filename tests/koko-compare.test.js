'use strict';
// 高校無償化: 2 校を並べて比べる（yorozu-plans Q-2188）。
// 比べの表の行は、学校ごとに lib の calc を単独で呼んだ値と一致する。1 校の時は表を出さない。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ScreenV3 = require('../screen-v3.js');
const K = require('../lib/koko.js');
const V = require('../lib/koko-values.js');

const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

// 企画書 21 の頭の場面: 私立の全日制・授業料 60 万・東京都・入学金 25 万・施設費 年 20 万 → 国立の高専・授業料 234,600 に替える
const A = { setchi: 'shiritsu', type: 'zen', fee: 600000, pref: '東京都', nyugaku: 250000, shisetsu: 200000 };
const B = Object.assign({}, A, { setchi: 'kokuritsu', type: 'kosen', fee: 234600 });

test('比べの行: 私立 60 万・東京都と国立高専 234,600 の年額・合計が、lib を単独で呼んだ値と一致する', () => {
  const rows = K.compare([A, B]);
  assert.equal(rows.length, 2);
  [A, B].forEach((x, i) => {
    const r = K.calc(x);
    assert.equal(rows[i].perYear, r.first.selfFee);
    assert.equal(rows[i].total, r.total);
  });
  assert.equal(rows[0].perYear, 99000);
  assert.equal(rows[0].total, 1147000);
  assert.equal(rows[1].perYear, 0);
  assert.equal(rows[1].total, 850000);
  assert.equal(rows[0].label, '私立・高校（全日制）');
  assert.equal(rows[1].label, '国立・高専（1〜3年）');
});

test('比べの行: 1 校だけなら空（表を出さない）、3 校までで切る', () => {
  assert.deepEqual(K.compare([A]), []);
  assert.deepEqual(K.compare([]), []);
  assert.equal(K.compare([A, B, A, B]).length, K.COMPARE_MAX);
  assert.equal(K.COMPARE_MAX, 3);
});

// --- 画面: app.js を最小の替え玉の DOM の上で走らせる ---
function el() {
  const e = {
    textContent: '', hidden: false, disabled: false, value: '', dataset: {}, className: '', children: [], listeners: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    appendChild(c) { e.children.push(c); return c; },
    addEventListener(t, fn) { (e.listeners[t] = e.listeners[t] || []).push(fn); },
    click() { (e.listeners.click || []).forEach(fn => fn({ target: e })); },
    querySelector() { return e._q || (e._q = el()); },
    querySelectorAll() { return []; },
    setAttribute() {}, getAttribute() { return null; },
  };
  e.tBodies = [{ rows: e.children, get textContent() { return ''; }, set textContent(v) { e.children.length = 0; }, appendChild: c => e.children.push(c) }];
  return e;
}
function openPage(saved) {
  const els = {};
  const doc = {
    getElementById: id => els[id] || (els[id] = el()),
    querySelector: () => doc.getElementById('__main'),
    querySelectorAll: () => [],
    createElement: () => el(),
    createTextNode: () => el(),
    documentElement: { classList: { add() {}, remove() {} } },
  };
  const store = {};
  Object.keys(saved || {}).forEach(k => { store['seido-keisan_' + k] = JSON.stringify(saved[k]); });
  const sb = {
    document: doc, console,
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } },
    setTimeout: () => 0, clearTimeout: () => {},
  };
  sb.window = sb;
  vm.createContext(sb);
  ['lib/koko-values.js', 'lib/koko.js'].forEach(f => vm.runInContext(read(f), sb, { filename: f }));
  sb.ScreenParts = { fixbar() { return () => {}; } };
  sb.ScreenV3 = { others: ScreenV3.others, num(id, t) { doc.getElementById(id).textContent = t; }, example() {}, sync() {} };
  vm.runInContext(read('koko-mushoka/app.js'), sb, { filename: 'app.js' });
  const $ = id => doc.getElementById(id);
  // 表の行の字（[学校, 1年, 卒業まで]）
  const table = () => $('cmp').tBodies[0].rows.map(tr => tr.children.map(c => c.textContent));
  return { $, store, table };
}
const yen = n => Math.round(n).toLocaleString('ja-JP') + '円';

test('画面: 1 校だけの時は比べの表が出ない', () => {
  const p = openPage({ koko_draft: A });
  assert.equal(p.$('r-big').textContent, '99,000');
  assert.equal(p.$('cmp-box').hidden, true);
  assert.equal(p.table().length, 0);
  assert.equal(p.$('cmp-add').disabled, false);
});

test('画面: 1 校目を残して 2 校目を入れると、2 校の 1 年と卒業までが並ぶ', () => {
  const p = openPage({ koko_draft: B, koko_draft_compare: [A] });
  assert.equal(p.$('cmp-box').hidden, false);
  const t = p.table();
  assert.equal(t.length, 2);
  assert.deepEqual(t[0].slice(1), [yen(K.calc(A).first.selfFee), yen(K.calc(A).total) + '（3年）']);
  assert.deepEqual(t[1].slice(1), [yen(K.calc(B).first.selfFee), yen(K.calc(B).total) + '（3年）']);
  assert.deepEqual(t.map(r => r[1]), ['99,000円', '0円']);
  assert.deepEqual(t.map(r => r[2]), ['1,147,000円（3年）', '850,000円（3年）']);
  assert.match(t[0][0], /^1校目 私立・高校（全日制）/);
  assert.match(t[1][0], /^2校目 国立・高専（1〜3年）/);
});

test('画面: 「この学校を残して」を押すと残り、「残した学校を外す」で 1 校に戻る', () => {
  const p = openPage({ koko_draft: A });
  p.$('cmp-add').click();
  assert.equal(JSON.parse(p.store['seido-keisan_koko_draft_compare']).length, 1);
  assert.equal(p.$('cmp-box').hidden, false);
  assert.equal(p.table().length, 2);
  p.$('cmp-add').click();
  assert.equal(p.table().length, 3);
  assert.equal(p.$('cmp-add').disabled, true, '3 校まで');
  p.$('cmp-clear').click();
  assert.equal(p.$('cmp-box').hidden, true);
  assert.equal('seido-keisan_koko_draft_compare' in p.store, false);
});

test('答えの下の令和9年度の 1 文は、値のファイルの概算要求の出典を指す', () => {
  const h = read('koko-mushoka/index.html');
  const src = V.SOURCES.find(s => s.key === 'gaisan');
  const m = h.match(/<a id="r-nendo-src" href="([^"]+)"/);
  assert.ok(m);
  assert.equal(m[1], src.url);
  assert.match(src.where, /11万8800円（公立）・45万7200円（私立）/);
  assert.deepEqual(V.GAISAN, { koritsu: 118800, shiritsu: 457200 });
  // 額は値のファイルから出す（HTML に書かない）
  assert.doesNotMatch(h.match(/<p class="small" id="r-nendo">.*?<\/p>/)[0], /118,800|457,200/);
  const p = openPage({});
  assert.equal(p.$('r-nendo-koritsu').textContent, '118,800円');
  assert.equal(p.$('r-nendo-shiritsu').textContent, '457,200円');
});
