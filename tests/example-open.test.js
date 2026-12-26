'use strict';
// 書類の棚の計算 3 枚（住民税・保険料控除・年末調整）を、例の値と結果を出した状態で開く（yorozu-plans Q-1223・D1060）。
// 原点 第 1 回の 6 枚（育休・医療費控除・脱退一時金・インボイス・高校無償化・支援金）も、例の答えで開く（Q-2185。個人年金は tests/kojin-nenkin.test.js）。
// 入力が何も無い（保存した入力も無い）間だけ、入力欄の placeholder の例と同じ値で lib が計算した結果を出す。
// 画面の app.js を、DOM の代わりに何でも受ける替え玉の上で走らせて、結果の欄の字と例の 1 行を確かめる。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ScreenV3 = require('../screen-v3.js');

const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

// 何を呼ばれても受ける要素。textContent・hidden・value などは書いた値を覚える
function makeDoc() {
  const els = {};
  function makeEl() {
    const data = { textContent: '', hidden: false, value: '', dataset: {}, cells: Array.from({ length: 5 }, () => ({ dataset: {}, textContent: '', className: '' })), className: '', style: {}, listeners: {},
      classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } } };
    const self = new Proxy(function () {}, {
      get(t, p) {
        if (p in data) return data[p];
        if (p === 'tBodies') return [makeEl()];
        if (p === 'lastChild' || p === 'caption' || p === 'parentNode') return makeEl();
        if (p === 'tHead') return { rows: [makeEl()] };
        if (p === 'querySelectorAll') return () => [];
        if (p === 'addEventListener') return (type, fn) => { (data.listeners[type] = data.listeners[type] || []).push(fn); };
        if (p === 'fire') return (type, ev) => (data.listeners[type] || []).forEach(fn => fn.call(self, ev));
        if (p === Symbol.toPrimitive) return () => '';
        return () => makeEl();
      },
      set(t, p, v) { data[p] = v; return true; },
    });
    return self;
  }
  const doc = {
    getElementById(id) { return els[id] || (els[id] = makeEl()); },
    querySelector() { return this.getElementById('__main'); },
    querySelectorAll() { return []; },
    createElement() { return makeEl(); },
    createElementNS() { return makeEl(); },
    createTextNode() { return makeEl(); },
    createDocumentFragment() { return makeEl(); },
    documentElement: { classList: { add() {}, remove() {} } },
    activeElement: null,
  };
  return doc;
}

// 開いた時の画面を作る。saved は localStorage に入っている保存（キー → 値）
function openPage(libs, appFile, saved, opt, hash) {
  const doc = makeDoc();
  if (typeof opt === 'function') opt(doc);
  else if (opt) doc.documentElement.lang = opt;
  const store = {};
  Object.keys(saved || {}).forEach(k => { store['seido-keisan_' + k] = JSON.stringify(saved[k]); });
  const bar = { text: null };
  const sb = {
    document: doc,
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } },
    location: { hash: hash || '' },
    performance: { now: () => 0 },
    setTimeout: (f, ms) => { if (ms === 300 && (opt === 'save' || opt === 'ja')) f(); return 0; }, clearTimeout: () => {},
    console,
  };
  sb.window = sb;
  vm.createContext(sb);
  libs.forEach(f => vm.runInContext(read(f), sb, { filename: f }));
  sb.ScreenParts = { setText(id, t) { doc.getElementById(id).textContent = t; }, optText() { return ''; }, fixbar() { return t => { bar.text = t; }; } };
  const marks = {};
  sb.ScreenV3 = { others: ScreenV3.others, num(id, t) { doc.getElementById(id).textContent = t; }, word(id, t) { doc.getElementById(id).textContent = t; }, example(id, on) { marks[id] = on; }, sync() {} };
  vm.runInContext(read(appFile), sb, { filename: appFile });
  const $ = id => doc.getElementById(id);
  return { sb, $, bar, store, marks };
}

const JUMIN = ['lib/kyuyo-table-2026.js', 'lib/kyuyo-table-2025.js', 'lib/tax2026.js', 'lib/nenmatsu.js', 'lib/juminzei-values.js', 'lib/juminzei.js', 'juminzei/chart.js'];
const HOKEN = ['lib/tax2026.js', 'lib/nenmatsu.js', 'lib/juminzei-values.js', 'lib/juminzei.js', 'lib/hoken.js'];
const NENMATSU = ['lib/kyuyo-table-2026.js', 'lib/kyuyo-table-2025.js', 'lib/tax2026.js', 'lib/nenmatsu.js'];
const yen = n => Math.round(n).toLocaleString('ja-JP') + '円';
const num = n => Math.round(n).toLocaleString('ja-JP');
// v3 の頁の面: 条件の 1 行と何の額か・大きい数字・次の 1 文（無ければ null）
const face = p => p.$('r-cond').textContent + p.$('r-lead').textContent;
const secondLine = p => ['second-pre', 'second-yen', 'second-post', 'second-other'].map(id => p.$(id).textContent).join('');   // 医療費控除の 2 人の比べ
const nextLine = p => (p.$('next').hidden ? null : ['next-if', 'next-pre', 'next-yen', 'next-post'].map(id => p.$(id).textContent).join(''));
const put = (p, k, value, type) => { const t = { dataset: { k }, type: type || 'number', value, checked: value, id: k, closest: () => null }; p.$('form').fire('input', { target: t }); p.$('__main').fire('input', { target: t }); };
const draft = (p, name) => { const v = p.store['seido-keisan_' + name + '_draft']; return v === undefined ? undefined : JSON.parse(v); };

test('住民税: 開いた時、lib に例の値を渡した年額と内訳が出て、条件の 1 行の頭と 2 つの欄に「例」が付く。端末には保存しない', () => {
  const p = openPage(JUMIN, 'juminzei/app.js', {}, 'save');
  const J = p.sb.Juminzei;
  const r = J.calc(J.normalizeInput({ income: 3000000, shakai: 450000 }), p.sb.JuminzeiValues.CURRENT);
  assert.equal(r.total, 116500);
  assert.equal(face(p), '例:\u00a0給与300万円・社会保険料45万円なら、令和9年度の住民税、年に');
  assert.equal(p.$('r-big').textContent, num(r.total));
  assert.deepEqual(['z-wari', 'z-kinto', 'z-shinrin', 'z-month'].map(id => p.$(id).textContent), [r.wari, r.prefKinto + r.cityKinto, r.shinrin, r.installments.tokubetsu.rest].map(yen));
  assert.deepEqual(p.marks, { income: true, shakai: true });
  assert.equal(p.bar.text, '住民税（年額） 116,500円');
  assert.equal(draft(p, 'juminzei'), undefined);
});

test('住民税: 1 つ直すと、その印だけ消え、触っていない値は保存しない。次に開いても例のまま。空にすると答えは出ない', () => {
  const p = openPage(JUMIN, 'juminzei/app.js', {}, 'save');
  put(p, 'income', '4000000');
  const J = p.sb.Juminzei;
  assert.equal(p.$('r-big').textContent, num(J.calc(J.normalizeInput({ income: 4000000, shakai: 450000 }), p.sb.JuminzeiValues.CURRENT).total));
  assert.equal(face(p), '一部は例:\u00a0給与400万円・社会保険料45万円なら、令和9年度の住民税、年に');
  assert.deepEqual(p.marks, { income: false, shakai: true });
  const saved = draft(p, 'juminzei');
  assert.equal(saved.income, 4000000);
  assert.ok(!('shakai' in saved));
  const q = openPage(JUMIN, 'juminzei/app.js', { juminzei_draft: saved });
  assert.deepEqual([q.marks, face(q), q.$('r-big').textContent], [p.marks, face(p), p.$('r-big').textContent]);
  put(p, 'income', '');
  assert.deepEqual([face(p), p.$('r-big').textContent, nextLine(p), p.bar.text], ['給与の収入を入れると計算します', '—', null, '']);
});

test('住民税: 前の形の保存（全部の欄が在る）は、例と同じ値も 0 も触った値として読む。全部が空の保存は、例で開く', () => {
  const J = require('../lib/juminzei.js'), none = { income: false, shakai: false };
  const old = o => J.normalizeInput(o);
  let p = openPage(JUMIN, 'juminzei/app.js', { juminzei_draft: old({ income: 6000000, shakai: 800000 }) });
  assert.deepEqual(p.marks, none);
  assert.equal(face(p), '給与600万円・社会保険料80万円なら、令和9年度の住民税、年に');
  p = openPage(JUMIN, 'juminzei/app.js', { juminzei_draft: old({ income: 3000000, shakai: 0 }) }, 'save');
  assert.deepEqual(p.marks, none);
  assert.equal(face(p), '給与300万円なら、令和9年度の住民税、年に');
  put(p, 'shokibo', '1000');
  assert.deepEqual([draft(p, 'juminzei').income, draft(p, 'juminzei').shakai], [3000000, 0]);
  assert.deepEqual(openPage(JUMIN, 'juminzei/app.js', { juminzei_draft: old({}) }).marks, { income: true, shakai: true });
  // 金額が空でも、級地を選んだ保存は残す
  assert.deepEqual(openPage(JUMIN, 'juminzei/app.js', { juminzei_draft: { ...old({ city: { kyuchi: 2 } }), } }).marks, none);
});

test('住民税の次の 1 文: 境目まで 30 万円以内は「あと N円 少ないと」、それより遠く iDeCo が空なら差、どちらでもなければ置かない', () => {
  const J = require('../lib/juminzei.js'), CUR = require('../lib/juminzei-values.js').CURRENT;
  const total = o => J.calc(J.normalizeInput(o), CUR).total;
  const k = (kyuchi, o) => ({ shakai: 0, city: { kyuchi, chosen: true }, ...o });
  const at = o => nextLine(openPage(JUMIN, 'juminzei/app.js', { juminzei_draft: o }));
  assert.equal(at(k(1, { income: 1250000 })), '給与があと 60,000円 少ないと、住民税がかからない。');
  assert.equal(total(k(1, { income: 1190000 })), 0);
  assert.ok(total(k(1, { income: 1250000 })) > 0);
  assert.equal(at(k(1, { income: 1490000 })), '給与があと 300,000円 少ないと、住民税がかからない。');
  const far = k(1, { income: 1490001 + 1000000 });
  assert.equal(at(far), `iDeCo を年12万円かけると、年 ${yen(total(far) - total({ ...far, shokibo: 120000 }))} 減る。`);
  assert.equal(at({ ...far, shokibo: 1000 }), null);
  assert.equal(at(k(1, { income: 1000000 })), null, '非課税の人');
  // 級地を選んでいない間は、どの級地でもかからない額（3 級地の 112 万）まで
  assert.equal(at({ income: 1250000, shakai: 0 }), '給与があと 130,000円 少ないと、住民税がかからない。');
  assert.deepEqual([1, 2, 3].map(kyuchi => total(k(kyuchi, { income: 1120000 }))), [0, 0, 0]);
  // 配偶者を付けると境目も動く
  const sp = k(1, { income: 1900000, spouse: { has: true } });
  const m = /あと ([\d,]+)円/.exec(at(sp));
  assert.equal(total({ ...sp, income: 1900000 - Number(m[1].replace(/,/g, '')) }), 0);
});

test('住民税: 配偶者がいるは 1 画面目の欄。入れると条件の行に「配偶者あり」が付き、収入などの折りたたみが出る', () => {
  const p = openPage(JUMIN, 'juminzei/app.js');
  assert.equal(p.$('opt-spouse').hidden, true);
  const t = { dataset: { k: 'spouse.has' }, type: 'checkbox', checked: true, id: 'sp-has' };
  p.$('form').fire('input', { target: t }); p.$('form').fire('change', { target: t });
  assert.equal(p.$('opt-spouse').hidden, false);
  assert.equal(p.$('opt-spouse').open, true);
  assert.equal(face(p), '例:\u00a0給与300万円・社会保険料45万円・配偶者ありなら、令和9年度の住民税、年に');
});

test('住民税: 年末調整の入力を使う。年末調整の側で例のままの社会保険料は持って来ず、この画面の値を残す', () => {
  const click = (nen, own) => { const p = openPage(JUMIN, 'juminzei/app.js', { nenmatsu_draft: nen, ...(own ? { juminzei_draft: own } : {}) }, 'save'); p.sb.confirm = () => true; p.$('from-nenmatsu').fire('click', {}); return p; };
  let p = click({ income: 6000000, withheld: 150000, shakai: 900000 });
  assert.deepEqual(p.marks, { income: false, shakai: false });
  assert.deepEqual([draft(p, 'juminzei').income, draft(p, 'juminzei').shakai], [6000000, 900000]);
  p = click({ income: 6000000 });
  assert.deepEqual(p.marks, { income: false, shakai: true });
  assert.equal(face(p), '一部は例:\u00a0給与600万円・社会保険料45万円なら、令和9年度の住民税、年に');
  assert.ok(!('shakai' in draft(p, 'juminzei')));
  p = click({ income: 6000000 }, { income: 4000000, shakai: 610000 });
  assert.deepEqual([p.marks, draft(p, 'juminzei').shakai], [{ income: false, shakai: false }, 610000]);
  // 年末調整も例のまま（給与の保存が無い）なら、何も替えない
  p = click({ shakai: 900000 });
  assert.deepEqual(p.marks, { income: true, shakai: true });
  assert.equal(draft(p, 'juminzei'), undefined);
});

test('例のままの給与は、住民税 → 年末調整・社会保険へ渡らない（保存に入らない）', () => {
  const p = openPage(JUMIN, 'juminzei/app.js');
  put(p, 'shakai', '500000');
  p.$('to-haigusha').fire('click', {});
  assert.ok(!('income' in draft(p, 'juminzei')));
  const q = openPage(NENMATSU, 'nenmatsu/app.js', { juminzei_draft: draft(p, 'juminzei') }, undefined, '#juminzei');
  assert.equal(q.$('r-haigusha').hidden, true);
});

test('住民税の「途中の計算」: 触っていない欄は「例の金額」', () => {
  const rules = saved => { const made = []; openPage(JUMIN, 'juminzei/app.js', saved, doc => { const make = doc.createElement; doc.createElement = () => { const e = make(); made.push(e); return e; }; });
    return made.filter(e => e.className === 'rule' && /^例の金額/.test(e.textContent)).length; };
  assert.deepEqual([rules(), rules({ juminzei_draft: { income: 3000000 } }), rules({ juminzei_draft: { income: 3000000, shakai: 450000 } })], [2, 1, 0]);
});

test('保険料控除: 開いた時、lib に例の値（A 新保険料 80,000 円）を渡した控除額が出て、例の 1 行が付く', () => {
  const p = openPage(HOKEN, 'nenmatsu/hoken/app.js');
  const H = p.sb.Hoken;
  const r = H.calc(H.normalizeInput({ a: 80000 }));
  assert.equal(r.empty, false);
  assert.ok(r.shotoku.total > 0);
  assert.equal(p.$('r-big').textContent, yen(r.shotoku.total));
  assert.equal(p.$('s-seimei').textContent, yen(r.shotoku.seimei));
  assert.equal(p.$('j-seimei').textContent, yen(r.jumin.seimei));
  assert.equal(p.$('r-example').hidden, false);
  assert.equal(p.$('r-example').textContent, '例: A 新保険料 8 万円の場合');
  assert.equal(p.$('topbar').hidden, true);
});

test('保険料控除: 入力が 1 つ入ると例の 1 行が消え、入れた値の結果になる', () => {
  const p = openPage(HOKEN, 'nenmatsu/hoken/app.js');
  const H = p.sb.Hoken;
  p.$('__main').fire('input', { target: { dataset: { k: 'a' }, type: 'number', value: '30000' } });
  const r = H.calc(H.normalizeInput({ a: 30000 }));
  assert.equal(p.$('r-example').hidden, true);
  assert.equal(p.$('r-big').textContent, yen(r.shotoku.total));
  p.$('__main').fire('input', { target: { dataset: { k: 'a' }, type: 'number', value: '' } });
  assert.equal(p.$('r-example').hidden, true);
  assert.equal(p.$('r-big').textContent, '—');
});

test('保険料控除: 保存した入力がある時は、例を出さない', () => {
  const p = openPage(HOKEN, 'nenmatsu/hoken/app.js', { hoken_draft: { a: 50000 } });
  const H = p.sb.Hoken;
  const r = H.calc(H.normalizeInput({ a: 50000 }));
  assert.equal(p.$('r-example').hidden, true);
  assert.equal(p.$('r-big').textContent, yen(r.shotoku.total));
});

// 年末調整（v3 の頁）: 例の値を必須の 3 つの欄に入れて開く（yorozu-plans SCREEN 1.1「v3 の頁」）
const answer = p => [p.$('r-cond').textContent + p.$('r-lead').textContent, p.$('r-big').textContent];
test('年末調整: 開いた時、必須の 3 つに例の値が入り、lib に同じ値を渡した答えが出る。保存は触るまで書かない', () => {
  const p = openPage(NENMATSU, 'nenmatsu/app.js');
  const N = p.sb.Nenmatsu, T = p.sb.TaxValues;
  const r = N.calc(N.normalizeInput({ income: 5000000, withheld: 120000, shakai: 720000 }), T.CURRENT);
  assert.equal(r.diff, 28200);
  assert.deepEqual(answer(p), ['例:\u00a0給与500万円・源泉徴収12万円・社会保険料72万円なら、戻る見込み', '28,200']);
  assert.deepEqual(['r-withheld', 'r-nenzei', 'r-kojo'].map(k => p.$(k).textContent), [yen(120000), yen(r.nenzei), yen(r.kojo)]);
  assert.equal(p.bar.text, '戻る見込み 28,200円');
  assert.equal(p.store['seido-keisan_nenmatsu_draft'], undefined);
});

test('年末調整: 1 つ替えると、残りの欄は画面に見えている値のままで計算する。空にすると答えは出ない', () => {
  const p = openPage(NENMATSU, 'nenmatsu/app.js');
  const put = v => p.$('form').fire('input', { target: { dataset: { k: 'income' }, type: 'number', value: v, id: 'income', closest: () => null } });
  put('3000000');
  const N = p.sb.Nenmatsu, T = p.sb.TaxValues;
  const r = N.calc(N.normalizeInput({ income: 3000000, withheld: 120000, shakai: 720000 }), T.CURRENT);
  assert.equal(p.$('r-big').textContent, Math.abs(r.diff).toLocaleString('ja-JP'));
  put('');
  assert.deepEqual(answer(p), ['給与の収入を入れると計算します', '—']);
  assert.equal(p.bar.text, '');
});

test('年末調整: 保存した入力がある時は、例の値を入れない', () => {
  const p = openPage(NENMATSU, 'nenmatsu/app.js', { nenmatsu_draft: { income: 3000000, withheld: 0, shakai: 0 } });
  const N = p.sb.Nenmatsu, T = p.sb.TaxValues;
  assert.deepEqual(answer(p), ['給与300万円なら、年調年税額（1年間の所得税と復興特別所得税）', N.calc(N.normalizeInput({ income: 3000000 }), T.CURRENT).nenzei.toLocaleString('ja-JP')]);
});

test('年末調整: 足りない・ちょうど・対象外の字', () => {
  const at = d => { const p = openPage(NENMATSU, 'nenmatsu/app.js', { nenmatsu_draft: d }); return [p.$('r-lead').textContent, p.$('r-big').textContent, p.$('r-detail').textContent, p.bar.text]; };
  assert.deepEqual(at({ income: 5000000, withheld: 90000, shakai: 720000 }), ['足りない見込み', '1,800', '12月の給与などから差し引かれます。', '足りない見込み 1,800円']);
  assert.deepEqual(at({ income: 5000000, withheld: 91800, shakai: 720000 }), ['年末調整で', '過不足なし', '', '過不足なし']);
  assert.deepEqual(at({ income: 25000000, withheld: 1, shakai: 1 }), ['このツールでは計算できません', '対象外', '', '']);
});

test('年末調整（v3 の頁）: 面と必須の 3 つは 1 つの section の直の子で、間に何も無い。皮は style.css の後。頭の探す窓が在る', () => {
  const html = read('nenmatsu/index.html');
  assert.match(html, /<html lang="ja" data-field="shinkoku">/);
  assert.ok(html.indexOf('../skin-v3.css') > html.indexOf('../style.css'));
  const first = html.match(/<section class="v3-first"[\s\S]*?<\/section>/)[0];
  assert.match(first, /<\/h1>\s*<div class="v3-out"[\s\S]*<\/div><\/div>\s*<\/div>\s*<fieldset class="v3-in"/);
  assert.deepEqual([...first.matchAll(/<input type="number" id="([a-z]+)"/g)].map(m => m[1]), ['income', 'withheld', 'shakai']);
  assert.match(html, /<div class="yt-search" role="search" data-base="\/" data-lazy>/);
  assert.ok(!html.includes('▸'));
});

test('3 枚とも、入力欄の placeholder の例は今のまま。保険料控除は例の 1 行の入れ物がある（v3 の頁は面の 1 行が言う）', () => {
  const ph = { 'juminzei/index.html': ['例：3000000', '例：450000'], 'nenmatsu/hoken/index.html': ['例：80000'], 'nenmatsu/index.html': ['例：5000000', '例：120000', '例：720000'] };
  Object.keys(ph).forEach(f => {
    const html = read(f);
    ph[f].forEach(s => assert.ok(html.includes(`placeholder="${s}"`), f + ' ' + s));
    if (f === 'nenmatsu/hoken/index.html') assert.match(html, /<div class="result-head"><h2 id="h-result">[^<]+<\/h2><p class="example-line" id="r-example" hidden><\/p><\/div>/, f);
  });
});

test('v3 の頁: 面と必須の欄は 1 つの section の直の子で、間に何も無い。皮は style.css の後、頁の css の前。1 画面目の欄と例の値は行のとおり', () => {
  const pages = {
    juminzei: ['jumin', ['income', 'shakai', 'sp-has', 'chosei']], iryohi: ['shinkoku', ['hiyo', 'hoten', 'income', 'shotoku', 'ninzu', 'honnin']],
    gensen: ['shinkoku', ['shiharai', 'gensen', 'shakai']], shienkin: ['jumin', ['kind', 'amount']],
    ikukyu: ['kyufu', ['role', 'salary', 'dueDate']],
    'nenkin-kuriage': ['kyufu', ['birth', 'kiso', 'kosei', 'age', 'mon']], 'dattai-ichiji': ['kyufu', ['ep-months', 'ep-last', 'ep-salary', 'np-months', 'np-last', 'left']],
    'koko-mushoka': ['kyufu', ['setchi', 'fee', 'pref', 'type', 'feeMode', 'unitFee', 'units']], invoice: ['shinkoku', ['uriage', 'kubun', 'shiire', 'noinv', 'noinv-late', 'year', 'kijun']],
    shobyo: ['kyufu', ['from', 'to', 'hyojun']], 'kogaku-ryoyohi': ['kyufu', ['ageplan', 'cat', 'paid0', 'rate0', 'cost0']],
    hikkoshi: ['kigen', ['move-date', 'kind']], yobosesshu: ['kigen', ['birth']],
  };
  Object.keys(pages).forEach(d => {
    const html = read(d + '/index.html'), js = read(d + '/app.js');
    assert.ok(html.includes(`<html lang="ja" data-field="${pages[d][0]}">`), d);
    const css = ['../style.css', '../skin-v3.css', `./${d === 'nenkin-kuriage' ? 'kuriage' : d.split('-')[0]}.css`].map(s => html.indexOf(`href="${s}"`));
    assert.ok(css[0] > 0 && css[0] < css[1] && css[1] < css[2], d);
    const first = html.match(/<section class="v3-first"[\s\S]*?<\/section>/)[0];
    assert.match(first, /<\/h1>\s*<div class="v3-out"[\s\S]*<\/div><\/div>\s*<\/div>\s*<fieldset class="v3-in"/, d);
    const inputs = first.slice(first.indexOf('<fieldset class="v3-in"'));
    assert.deepEqual([...inputs.matchAll(/<(?:input|select)\b[^>]*? id="([^"]+)"/g)].map(m => m[1]), pages[d][1], d);
    assert.equal(first.match(/class="v3-num"/g).length, 1, d);
    assert.ok((first.match(/<dt/g) || []).length <= 4, d);
    assert.match(html, /<div class="yt-search" role="search" data-base="\/" data-lazy>/, d);
    assert.ok(html.indexOf('../screen-v3.js') < html.indexOf('src="./app.js"') && html.includes('../lib/screen-parts.js'), d);
    // 例の値は placeholder の例と同じ
    const ex = pages[d][0] === 'kigen' ? {} : d === 'ikukyu' ? { salary: +js.match(/salary: (\d+), dueDate/)[1] } : new Function('return ' + js.match(/var EXAMPLE = (\{[^}]*\});/)[1])();
    Object.keys(ex).filter(k => typeof ex[k] === 'number' && !['kubun', 'age'].includes(k)).forEach(k => assert.ok(new RegExp(`id="${k.replace('.', '-')}"[^>]*placeholder="例：${ex[k]}"`).test(html), d + ' ' + k));
  });
});

// --- 住民税: 級地を選んでいない間は、均等割の非課税の境目を級地ごとに 3 通り並べる（yorozu-plans Q-2186） ---
const kyuchiOptions = doc => {
  const html = read('juminzei/index.html');
  const sel = html.match(/<select id="city-kyuchi"[^>]*>([\s\S]*?)<\/select>/)[1];
  doc.getElementById('city-kyuchi').options = [...sel.matchAll(/<option value="([^"]*)">([^<]*)<\/option>/g)].map(m => ({ value: m[1], textContent: m[2] }));
};
const byK = income => [1, 2, 3].map(k => {
  const J = require('../lib/juminzei.js'), JV = require('../lib/juminzei-values.js');
  return J.calc(J.normalizeInput({ income, city: { kyuchi: k } }), JV.CURRENT);
});

test('住民税: 級地ごとの均等割の非課税限度額は、値のファイル（基本額 × 級地の率 ＋ 加算）から 45 万・41.5 万・38 万', () => {
  const JV = require('../lib/juminzei-values.js');
  const h = JV.nendo[JV.CURRENT].hikazei;
  assert.deepEqual([1, 2, 3].map(k => Math.round(h.kintowari.base * h.kyuchi[k]) + h.kintowari.add), [450000, 415000, 380000]);
  const rs = byK(1150000);
  assert.deepEqual(rs.map(r => r.kintoLimit), [450000, 415000, 380000]);
  assert.deepEqual(rs.map(r => r.kintoLine), [1190000, 1155000, 1120000]);
  assert.deepEqual(rs.map(r => r.total), [0, 0, 5000]);
});

test('住民税: 級地の欄の先頭は「選んでいない」で、その後に 1〜3 級地', () => {
  const html = read('juminzei/index.html');
  const sel = html.match(/<select id="city-kyuchi"[^>]*>([\s\S]*?)<\/select>/)[1];
  assert.deepEqual([...sel.matchAll(/<option value="([^"]*)">/g)].map(m => m[1]), ['', '1', '2', '3']);
  assert.match(sel, /<option value="">選んでいない<\/option>/);
  assert.match(html, /<table class="cmp kyuchi-split" id="kyuchi-split" hidden>/);
});

test('住民税: 給与 115 万・級地を選んでいない時、答えは級地ごとの幅（0円〜5,000円）で、3 通りの表が出る（均等割の「級地による」と欄の表示は撮りで見る）', () => {
  const p = openPage(JUMIN, 'juminzei/app.js', { juminzei_draft: { income: 1150000, shakai: 0, city: { kyuchi: '' } } }, kyuchiOptions);
  const rs = byK(1150000);
  assert.deepEqual(p.marks, { income: false, shakai: false });
  assert.equal(p.$('kyuchi-split').hidden, false);
  assert.equal(p.$('r-big').textContent, yen(Math.min(...rs.map(r => r.total))) + '〜' + yen(Math.max(...rs.map(r => r.total))));
  assert.equal(p.$('r-big').textContent, '0円〜5,000円');
  assert.equal(p.bar.text, '住民税（年額） 0円〜5,000円');
});

test('住民税: 級地を選んだ後は今のまま（3 級地は 5,000 円・表は出さない）。「選んでいない」に戻すと 3 通りに戻る', () => {
  const p = openPage(JUMIN, 'juminzei/app.js', { juminzei_draft: { income: 1150000, shakai: 0, city: { kyuchi: '' } } }, kyuchiOptions);
  p.$('form').fire('change', { target: { dataset: { k: 'city.kyuchi' }, type: 'select-one', value: '3', id: 'city-kyuchi' } });
  assert.equal(p.$('kyuchi-split').hidden, true);
  assert.equal(p.$('r-big').textContent, num(byK(1150000)[2].total));
  p.$('form').fire('change', { target: { dataset: { k: 'city.kyuchi' }, type: 'select-one', value: '1', id: 'city-kyuchi' } });
  assert.equal(p.$('kyuchi-split').hidden, true);
  assert.equal(p.$('r-big').textContent, '非課税（0円）');
  p.$('form').fire('change', { target: { dataset: { k: 'city.kyuchi' }, type: 'select-one', value: '', id: 'city-kyuchi' } });
  assert.equal(p.$('kyuchi-split').hidden, false);
  assert.equal(p.$('r-big').textContent, '0円〜5,000円');
});

test('住民税: 選んだ印の無い前の保存で 1 級地（欄の既定だった値）は「選んでいない」として読み、3 通りの表を出す（Q-2192）', () => {
  const p = openPage(JUMIN, 'juminzei/app.js', { juminzei_draft: { income: 1150000, shakai: 0, city: { kyuchi: 1 } } }, kyuchiOptions);
  assert.equal(p.$('kyuchi-split').hidden, false);
  assert.equal(p.$('r-big').textContent, '0円〜5,000円');
});

test('住民税: 選んだ印のある保存は、1 級地でも選んだまま（Q-2192）', () => {
  const p = openPage(JUMIN, 'juminzei/app.js', { juminzei_draft: { income: 1150000, shakai: 0, city: { kyuchi: 1, chosen: true } } }, kyuchiOptions);
  assert.equal(p.$('kyuchi-split').hidden, true);
  assert.equal(p.$('r-big').textContent, '非課税（0円）');
});

test('住民税: 選んだ印の無い前の保存で 2・3 級地は、本人が選んだものとして今のまま（欄の既定は 1 級地だった）', () => {
  const p = openPage(JUMIN, 'juminzei/app.js', { juminzei_draft: { income: 1150000, shakai: 0, city: { kyuchi: 3 } } }, kyuchiOptions);
  assert.equal(p.$('kyuchi-split').hidden, true);
  assert.equal(p.$('r-big').textContent, '5,000');
});

// --- 原点 第 1 回の 6 枚（Q-2185）: 例の答えは、同じ値を lib に渡した答えと同じ。保存した入力がある時は例を出さない ---
const fire = (p, target) => {
  const t = Object.assign({ type: 'number', id: target.dataset.k }, target);
  p.$('form').fire('input', { target: t });
  p.$('__main').fire('input', { target: t });
};
const pad2 = n => (n < 10 ? '0' : '') + n;

const IKUKYU = ['lib/kyuyo-table-2026.js', 'lib/kyuyo-table-2025.js', 'lib/tax2026.js', 'lib/nenmatsu.js', 'lib/juminzei-values.js', 'lib/juminzei.js', 'lib/take-home-values.js', 'lib/ikukyu-values.js', 'lib/ikukyu.js', 'lib/ikukyu-jumin.js', 'ikukyu/chart.js'];
test('育休: 開いた時、出産する本人・月給 30 万円・予定日は開いた日の 90 日後の答えが出て、条件の 1 行の頭と 3 つの欄に「例」が付く。端末には保存しない', () => {
  const p = openPage(IKUKYU, 'ikukyu/app.js', {}, 'save');
  const I = p.sb.Ikukyu, t = new Date();
  const due = I.fmt(Math.round(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 864e5) + 90);
  const r = I.calc({ role: 'mother', salary: 300000, dueDate: due });
  assert.equal(r.teate.total, 653366);
  assert.ok(I.parseDate(due) > Math.round(Date.now() / 864e5), '予定日は開いた日より先');
  assert.equal(face(p), '例:\u00a0出産する本人・月給30万円・予定日' + I.jp(I.parseDate(due)) + 'なら、休んでいる間に受け取る合計');
  assert.equal(p.$('r-big').textContent, num(r.totalWithIchiji));
  assert.deepEqual(['own', 'ichiji', 'leave', 'shien'].map(k => p.$('s-' + k).textContent), [r.teate.total, r.ichiji.total, r.leave.total, r.shien.amount].map(yen));
  assert.equal(p.$('dt-own').textContent, '出産手当金');
  assert.deepEqual(p.marks, { role: true, salary: true, dueDate: true });
  assert.equal(p.bar.text, '受け取る合計 ' + yen(r.totalWithIchiji));
  assert.equal(draft(p, 'ikukyu'), undefined);
});
test('育休: 1 つ直すと、その印だけ消え、触っていない値は保存しない。次に開いても例のまま。空にすると答えは出ない', () => {
  const p = openPage(IKUKYU, 'ikukyu/app.js', {}, 'save');
  put(p, 'salary', '420000');
  assert.deepEqual(p.marks, { role: true, salary: false, dueDate: true });
  assert.match(face(p), /^一部は例:\u00a0出産する本人・月給42万円・/);
  const saved = draft(p, 'ikukyu');
  assert.equal(saved.salary, 420000);
  assert.ok(!('dueDate' in saved) && !('role' in saved));
  const q = openPage(IKUKYU, 'ikukyu/app.js', { ikukyu_draft: saved });
  assert.deepEqual([q.marks, face(q), q.$('r-big').textContent], [p.marks, face(p), p.$('r-big').textContent]);
  put(p, 'dueDate', '', 'date');
  assert.deepEqual([face(p), p.$('r-big').textContent, p.bar.text], ['出産予定日を入れると計算します', '—', '']);
});
test('育休の次の 1 文: 月ごとの表の「受け取り」が空の月の数。無ければいちばん少ない月', () => {
  const at = o => { const p = openPage(IKUKYU, 'ikukyu/app.js', { ikukyu_draft: o }); return [nextLine(p), p.sb.Ikukyu.calc(o, { extend: true }).months]; };
  const count = ms => ms.filter(m => m.receipts.length === 0).length;   // 表は receipts が在る月にだけ「受け取り」を書く
  let [line, ms] = at({ salary: 300000, dueDate: '2027-03-23' });
  assert.deepEqual([line, count(ms)], ['給付の入金が無い月が、8か月ある。', 8]);
  [line, ms] = at({ role: 'father', salary: 300000, dueDate: '2027-04-10', leaveEnd: '2027-06-10' });
  assert.deepEqual([line, count(ms)], ['給付の入金が無い月が、2か月ある。', 2]);
  assert.equal(nextLine(openPage(IKUKYU, 'ikukyu/app.js', { ikukyu_draft: { salary: null, dueDate: '2027-04-10' } })), null);
  // 受け取りの無い月が無い時の枝は、calc の月ごとの行を置き換えて見る
  const alone = rows => {
    const src = read('ikukyu/app.js').match(/  function nextLine\(months\) \{[\s\S]*?\n  \}\n/)[0];
    return new Function('yen', src + 'return nextLine;')(yen)(rows.map((v, i) => ({ mi: 2027 * 12 + i, receiptTotal: v })));
  };
  assert.equal(alone([500000, 0, 402000, 0]).join(''), '給付の入金が無い月が、2か月ある。');
  assert.equal(alone([500000, 402000]).join(''), 'いちばん少ない月は、2月の\u00a0402,000円。');
  assert.equal(alone([402000, 402000]), null);
  assert.equal(alone([0, 0]), null);
});
test('育休: 標準報酬月額を入れたら、例の月給は外れる（混ぜて計算しない）', () => {
  const p = openPage(IKUKYU, 'ikukyu/app.js', {}, 'save');
  put(p, 'hyojun', '500000');
  assert.equal(p.marks.salary, false);
  assert.match(face(p), /標準報酬月額50万円/);
  assert.equal(draft(p, 'ikukyu').salary || null, null);
  assert.equal(openPage(IKUKYU, 'ikukyu/app.js', { ikukyu_draft: { hyojun: 500000 } }).marks.salary, false);
});
test('育休: 前の形の保存（全部の欄が在る）は触った値。全部が空の保存は、例で開く。配偶者が出産する人の内訳は産後パパ育休の給付から', () => {
  const I = openPage(IKUKYU, 'ikukyu/app.js').sb.Ikukyu;
  let p = openPage(IKUKYU, 'ikukyu/app.js', { ikukyu_draft: I.normalizeInput({ salary: 250000, dueDate: '2027-05-01' }) });
  assert.deepEqual(p.marks, { role: false, salary: false, dueDate: false });
  assert.equal(p.$('r-big').textContent, num(I.calc({ salary: 250000, dueDate: '2027-05-01' }).totalWithIchiji));
  assert.match(face(p), /^出産する本人・月給25万円・予定日2027年5月1日なら、/);
  assert.deepEqual(openPage(IKUKYU, 'ikukyu/app.js', { ikukyu_draft: I.normalizeInput({}) }).marks, { role: true, salary: true, dueDate: true });
  const st = { role: 'father', salary: 300000, dueDate: '2027-04-10' };
  p = openPage(IKUKYU, 'ikukyu/app.js', { ikukyu_draft: st });
  const r = I.calc(st);
  assert.match(face(p), /^配偶者が出産・/);
  assert.equal(p.$('dt-own').hidden, !r.papa);
  if (r.papa) assert.deepEqual([p.$('dt-own').textContent, p.$('s-own').textContent], ['出生時育児休業給付金', yen(r.papa.amount)]);
});

test('育休: 休業中に払う住民税が、開いた時から 1 行で出る。住民税の計算へ、見立てた年収を持って行く（例の間・行き先に入力がある時は書かない。Q-2324）', () => {
  const st = { salary: 300000, dueDate: '2027-04-10' };
  const keep = (o) => { const p = openPage(IKUKYU, 'ikukyu/app.js', o); p.saved = () => JSON.parse(p.sb.localStorage.getItem('seido-keisan_juminzei_draft')); return p; };
  let p = keep({});
  assert.match(p.$('jumin-line').textContent, /^休業中に払う住民税の目安: .*約[\d,]+円/);
  p.$('to-juminzei').fire('click', {});
  assert.equal(p.saved(), null, '例の年収は持って行かない');
  p = keep({ ikukyu_draft: st });
  assert.equal(p.$('jumin-line').textContent, '休業中に払う住民税の目安: 最後の給与からまとめて 約37,500円（2027年2月）、自分で 約150,500円（2027年6月〜2028年1月の4回）');
  assert.match(p.$('jumin-how').textContent, /^ 住民税は、2月に休みに入ると、5月分までを最後の給与から/);
  p.$('to-juminzei').fire('click', {});
  assert.deepEqual(p.saved(), { income: 3600000, shakai: 528840 });
  p = keep({ ikukyu_draft: st, juminzei_draft: { income: 1200000 } });
  p.$('to-juminzei').fire('click', {});
  assert.deepEqual(p.saved(), { income: 1200000 });
});

const IRYOHI = ['lib/kyuyo-table-2026.js', 'lib/tax2026.js', 'lib/nenmatsu.js', 'lib/juminzei-values.js', 'lib/juminzei.js', 'lib/iryohi-values.js', 'lib/iryohi.js'];
const IRYO_ONE = { hiyo: 250000, hoten: 50000, income: 4500000, kojo: 1700000 };
test('医療費控除: 開いた時、2 人の例の答え（どちらの名前で申告すると多いかと差の額）が出て、条件の 1 行の頭と欄に「例」が付く。端末には保存しない（D2053）', () => {
  const p = openPage(IRYOHI, 'iryohi/app.js', {}, 'save');
  const b = p.sb.Iryohi.calcFutari({ hiyo: 300000, income: 5000000, kojo: 1800000, p2: { income: 1800000, kojo: 1300000 } });
  // 手計算。1 人目: 控除 200,000。課税所得 1,760,000 → 1,560,000 で所得税 89,800 − 79,638 ＝ 10,162、住民税 234,500 − 214,500 ＝ 20,000
  // 2 人目: 控除 300,000 − 53,000 ＝ 247,000。課税所得は 0 で所得税は戻らず、住民税 34,500 − 9,700 ＝ 24,800
  assert.deepEqual([b.first.total, b.second.total, b.best, b.diff], [10162 + 20000, 24800, 1, 30162 - 24800]);
  assert.equal(face(p), '例:\u00a0医療費30万円・給与500万円と180万円なら、戻る税金の目安');
  assert.equal(p.$('r-big').textContent, '30,162');
  assert.equal(secondLine(p), '1人目の名前なら\u00a05,362円 多い。2人目なら\u00a024,800円。');
  assert.deepEqual(['s-iryohi', 's-tax', 's-jumin'].map(id => p.$(id).textContent), [b.first.iryohi.kojo, b.first.tax.refund, b.first.jumin].map(yen));
  assert.deepEqual(['s-self', 's-jumin', 'futari', 'r-second', 'r-detail'].map(id => p.$(id).hidden), [true, false, false, false, true]);
  assert.deepEqual(p.marks, { hiyo: true, income: true, shotoku: true, kojo: true, 'p2-income': true, 'p2-kojo': true });
  assert.equal(p.bar.text, '戻る税金の目安 30,162円（1人目）');
  assert.equal(draft(p, 'iryohi'), undefined);
});
test('医療費控除: 必須の欄・所得控除・2 人目の欄を 1 つでも触ると、2 人目の例は外れて 1 人の答えになる。ほかの切り替えでは外れない（D2053）', () => {
  for (const [k, v] of [['hiyo', '300000'], ['hoten', '10000'], ['income', '5000000'], ['kojo', '1800000'], ['p2.income', '2000000']]) {
    const p = openPage(IRYOHI, 'iryohi/app.js', {}, 'save');
    put(p, k, v);
    assert.deepEqual([p.$('futari').hidden, p.$('r-second').hidden, p.marks['p2-income'], p.marks['p2-kojo'], p.$('p2-kojo').value], [true, true, false, false, ''], k);
    assert.equal(draft(p, 'iryohi').p2.kojo, null, k);
    assert.equal(openPage(IRYOHI, 'iryohi/app.js', { iryohi_draft: draft(p, 'iryohi') }).$('r-big').textContent, p.$('r-big').textContent, k);
  }
  const p = openPage(IRYOHI, 'iryohi/app.js', {}, 'save');
  fire(p, { dataset: { k: 'jumin' }, type: 'checkbox', checked: false, value: 'on' });
  assert.equal(p.$('futari').hidden, false);
  assert.deepEqual([draft(p, 'iryohi').p2.income, draft(p, 'iryohi').p2.kojo], [null, null], '例は保存しない');
  // 2 人目を自分で入れると、2 人の答え
  const q = openPage(IRYOHI, 'iryohi/app.js', { iryohi_draft: IRYO_ONE }, 'save');
  put(q, 'p2.income', '1800000'); put(q, 'p2.kojo', '1040000');
  assert.equal(q.$('futari').hidden, false);
  assert.equal(draft(q, 'iryohi').p2.income, 1800000);
});
test('医療費控除・高額療養費: 声の箱は「くわしく」の畳みの後ろ', () => {
  ['iryohi', 'kogaku-ryoyohi'].forEach(d => { const h = read(d + '/index.html'), v = h.indexOf('class="voice-box"'); assert.ok(h.indexOf('id="opts"') < v && v < h.indexOf('class="v3-opts v3-sec"'), d); });
});
test('医療費控除: 1 つ直すと、その印だけ消え、触っていない値は保存しない。社会保険料から見積もる時は、所得控除の例を外す', () => {
  const p = openPage(IRYOHI, 'iryohi/app.js', {}, 'save');
  put(p, 'hiyo', '420000');
  assert.equal(face(p), '一部は例:\u00a0医療費42万円・給与500万円・所得控除180万円なら、戻る税金の目安');
  const saved = draft(p, 'iryohi');
  assert.equal(saved.hiyo, 420000);
  assert.deepEqual(['income', 'shotoku', 'kojo'].filter(k => k in saved), []);
  const q = openPage(IRYOHI, 'iryohi/app.js', { iryohi_draft: saved });
  assert.deepEqual([q.marks, q.$('r-big').textContent], [p.marks, p.$('r-big').textContent]);
  put(p, 'income', '5000000');
  put(p, 'shakai', '700000');
  assert.equal(p.marks.kojo, false);
  assert.equal(p.$('kojo').value, '');
  assert.equal(p.$('r-big').textContent, num(p.sb.Iryohi.calc({ hiyo: 420000, income: 5000000, shakai: 700000 }).total));
  assert.equal(face(p), '医療費42万円・給与500万円・ほか\u00a01\u00a0項目なら、戻る税金の目安');
  // 開き直しても、見積もりのまま（例の所得控除は戻らない）
  assert.equal(openPage(IRYOHI, 'iryohi/app.js', { iryohi_draft: draft(p, 'iryohi') }).$('r-big').textContent, p.$('r-big').textContent);
});
test('医療費控除: 所得の金額で入れる形は、総所得金額等の例で開く。書き出すファイルに、出していない欄の例は入れない', () => {
  const p = openPage(IRYOHI, 'iryohi/app.js', { iryohi_draft: { mode: 'shotoku' } });
  assert.equal(face(p), '例:\u00a0医療費30万円・所得350万円・所得控除180万円なら、戻る税金の目安');
  assert.match(read('iryohi/app.js'), /if \(ex\[hidden\]\) data\.data\[hidden\] = null;/);
});
test('医療費控除の次の 1 文: 控除が 0 円なら始まるまでの額、ほかは 1 万円増やした差。差が 0 円なら置かない', () => {
  const at = o => nextLine(openPage(IRYOHI, 'iryohi/app.js', { iryohi_draft: { ...IRYO_ONE, ...o } }));
  const I = require('../lib/iryohi.js'), t = o => I.calc({ ...IRYO_ONE, ...o }).total;
  assert.equal(at({}), `医療費があと1万円多いと、${yen(t({ hiyo: 260000 }) - t({}))} 多く戻る。`);
  assert.equal(at({ hiyo: 120000 }), '医療費があと 30,000円 多いと、控除が始まる。');
  assert.equal(I.calc({ ...IRYO_ONE, hiyo: 150000 }).best, 'none');
  assert.notEqual(I.calc({ ...IRYO_ONE, hiyo: 151000 }).best, 'none');
  assert.equal(at({ hiyo: 3000000, hoten: 0 }), null, '最高 200 万円に届いた後');
  assert.equal(at({ income: null }), null);
});
test('医療費控除: 前の形の保存（全部の欄が在る）は触った値。空の欄に例を入れない。全部が空の保存は、例で開く', () => {
  const I = require('../lib/iryohi.js');
  const old = I.normalizeInput({ hiyo: 400000, income: 6000000 });
  const none = { hiyo: false, income: false, shotoku: false, kojo: false, 'p2-income': false, 'p2-kojo': false };
  let p = openPage(IRYOHI, 'iryohi/app.js', { iryohi_draft: old });
  assert.deepEqual(p.marks, none);
  assert.deepEqual([face(p), p.$('r-big').textContent, p.bar.text], ['所得控除の合計を入れると計算します', '—', '']);
  p = openPage(IRYOHI, 'iryohi/app.js', { iryohi_draft: { ...old, kojo: 2000000 } });
  assert.equal(p.$('r-big').textContent, num(I.calc({ hiyo: 400000, income: 6000000, kojo: 2000000 }).total));
  assert.deepEqual(openPage(IRYOHI, 'iryohi/app.js', { iryohi_draft: I.normalizeInput({}) }).marks, { hiyo: true, income: true, shotoku: true, kojo: true, 'p2-income': true, 'p2-kojo': true });
});
test('医療費控除: 2 人目（Q-2187）は、2 人とも答えが出た時だけ並び、多い側が大きい数字と固定バーに出て、もう 1 人の額が下の 1 行（D2034）。前の保存だけなら 1 人の画面', () => {
  let p = openPage(IRYOHI, 'iryohi/app.js', { iryohi_draft: IRYO_ONE });
  assert.equal(p.$('futari').hidden, true);
  assert.equal(p.$('p2-ninzu-field').hidden, true);
  assert.equal(p.$('p2-honnin-field').hidden, true);
  assert.equal(face(p), '医療費25万円（補てん5万円）・給与450万円・所得控除170万円なら、戻る税金の目安');
  assert.equal(p.bar.text, '戻る税金の目安 15,072円');
  fire(p, { dataset: { k: 'p2.income' }, value: '1800000' });
  assert.equal(p.$('futari').hidden, true, '2 人目の所得控除が空の間は 1 人の画面');
  assert.equal(p.$('p2-ninzu-field').hidden, false);
  assert.equal(p.$('p2-honnin-field').hidden, false);
  assert.equal(p.$('r-big').textContent, '15,072');
  fire(p, { dataset: { k: 'p2.kojo' }, value: '1040000' });
  assert.equal(p.$('futari').hidden, false);
  assert.equal(face(p), '医療費25万円（補てん5万円）・給与450万円と180万円・ほか\u00a02\u00a0項目なら、戻る税金の目安');
  assert.equal(secondLine(p), '2人目の名前なら\u00a0728円 多い。1人目なら\u00a015,072円。');
  assert.equal(p.$('r-big').textContent, '15,800');
  assert.equal(p.bar.text, '戻る税金の目安 15,800円（2人目）');
  const I = p.sb.Iryohi, two = { ...IRYO_ONE, p2: { income: 1800000, kojo: 1040000 } };
  assert.equal(nextLine(p), `医療費があと1万円多いと、${yen(I.calcFutari({ ...two, hiyo: 260000 }).second.total - 15800)} 多く戻る。`);
  p = openPage(IRYOHI, 'iryohi/app.js', { iryohi_draft: { ...IRYO_ONE, p2: { income: 4500000, kojo: 1700000 } } });
  assert.equal(secondLine(p), '1人目と2人目の、どちらの名前で申告しても同じ額。');
  assert.equal(p.bar.text, '戻る税金の目安 15,072円');
});

const DATTAI = ['lib/sokusan.js', 'lib/dattai-values.js', 'lib/pension-refund.js', 'lib/pension-refund-text.js'];
// 開いた日の前の月（YYYY-MM）
const lastMonth = () => { const t = new Date(), m = t.getMonth(); return m ? t.getFullYear() + '-' + pad2(m) : t.getFullYear() - 1 + '-12'; };
const ymJa = s => { const [y, m] = s.split('-'); return y + '年' + +m + '月'; };
const openDattai = saved => openPage(DATTAI, 'dattai-ichiji/app.js', saved ? { dattai_draft: saved } : {}, 'ja');
const dattaiNext = p => (p.$('next').hidden ? null : ['next-pre', 'next-yen', 'next-post', 'next-end'].map(id => p.$(id).textContent).join(''));
test('脱退一時金: 開いた時、厚生年金 36 か月・月給 20 万円（最終月は開いた日の前の月）の答えが出て、3 つの欄に「例」が付く。端末には保存しない', () => {
  const p = openDattai();
  const r = p.sb.PensionRefund.calc({ ep: { months: 36, salary: 200000, last: lastMonth() } });
  assert.deepEqual([r.ep.amount, r.ep.withheld, r.total], [660000, 134772, 525228]);
  assert.equal(face(p), `例:\u00a0厚生年金36か月（${ymJa(lastMonth())}まで）・月給20万円なら、脱退一時金の目安（振り込まれる額）`);
  assert.equal(p.$('r-big').textContent, num(r.total));
  assert.equal(dattaiNext(p), '引かれた所得税\u00a0134,772円は、手続きをすると戻る。');
  assert.deepEqual(['s-ep', 's-tax', 's-np', 's-refund'].map(id => p.$(id).hidden ? null : p.$(id).textContent), ['660,000円', '−134,772円', null, '134,772円']);
  assert.equal(p.bar.text, '受け取る額 525,228円');
  assert.deepEqual(p.marks, { 'ep-months': true, 'ep-last': true, 'ep-salary': true });
  assert.equal(draft(p, 'dattai'), undefined);
});
test('脱退一時金: 1 つ直すとその印だけ消え、触っていない値は保存しない。次に開いても例のまま。空にすると答えは出ない', () => {
  const p = openDattai();
  put(p, 'ep.months', '48');
  assert.deepEqual(p.marks, { 'ep-months': false, 'ep-last': true, 'ep-salary': true });
  assert.match(face(p), /^一部は例:\u00a0厚生年金48か月/);
  const saved = draft(p, 'dattai');
  assert.deepEqual(saved.ep, { months: '48' });
  const q = openDattai(saved);
  assert.deepEqual([q.marks, face(q), q.$('r-big').textContent], [p.marks, face(p), p.$('r-big').textContent]);
  put(p, 'ep.months', '');
  assert.deepEqual([face(p), p.$('r-big').textContent, dattaiNext(p), p.bar.text], ['厚生年金か国民年金の月数を入力すると計算します', '—', null, '']);
});
test('脱退一時金: 保存した入力は触った値。全部が空の保存は例で開く。国民年金だけの人に厚生年金の例は出さない', () => {
  const none = { 'ep-months': false, 'ep-last': false, 'ep-salary': false };
  const saved = { ep: { months: '48', salary: '250000', last: '2026-10' } };
  let p = openDattai(saved);
  assert.deepEqual(p.marks, none);
  assert.equal(p.$('r-big').textContent, num(p.sb.PensionRefund.calc(saved).total));
  assert.equal(openDattai({ ep: { months: '', last: '', salary: '' }, refund: true }).marks['ep-months'], true);
  const np = { np: { months: '12', last: '2026-05' } };
  p = openDattai(np);
  assert.deepEqual(p.marks, none);
  assert.equal(face(p), '国民年金12か月・ほか\u00a01\u00a0項目なら、脱退一時金の目安（振り込まれる額）');
  assert.equal(p.$('r-big').textContent, num(p.sb.PensionRefund.calc(np).total));
  // 開いた例の画面で国民年金を入れた時も同じ
  p = openDattai();
  put(p, 'np.months', '12'); put(p, 'np.last', '2026-05');
  assert.deepEqual(p.marks, none);
  assert.equal(p.$('r-big').textContent, num(p.sb.PensionRefund.calc(np).total));
});
test('脱退一時金の次の 1 文: 還付が勤続年数で分かれる時は幅、目安を出さない時・還付が 0 円の時は置かない。請求できない人は「なし」', () => {
  const ep = { months: '60', salary: '220000', last: '2027-02' };
  const at = o => openDattai({ ep, ...o });
  assert.equal(dattaiNext(at({ refund: false })), null);
  assert.equal(dattaiNext(at({ otherRetirement: true })), null);
  const P = require('../lib/pension-refund.js');
  let range = null;
  for (let m = 6; m <= 60 && !range; m++) for (const salary of ['200000', '400000', '650000']) { const o = { ep: { months: String(m), salary, last: '2027-02' } }, r = P.calc(o); if (r.tax && r.tax.range) { range = o; break; } }
  if (range) assert.match(dattaiNext(openDattai(range)), /^引かれた所得税のうち\u00a0[\d,]+〜[\d,]+円は、手続きをすると戻る。$/);
  const p = at({ japanese: true });
  assert.deepEqual([p.$('r-lead').textContent, p.$('r-big').textContent, dattaiNext(p), p.bar.text], ['脱退一時金は', 'なし', null, '']);
});

test('脱退一時金: 順の日付は転出の日から出る。国民年金だけの人に税の 2 つは出さない。請求できない人に振り込みは出さない', () => {
  const ep = { ep: { months: '60', salary: '220000', last: '2027-02' }, left: '2027-03-20' };
  let p = openPage(DATTAI, 'dattai-ichiji/app.js', { dattai_draft: ep }, 'ja');
  assert.equal(p.$('r-big').textContent, '962,918');
  assert.equal(p.$('r-pay').textContent, '2027年3月20日に受け付けられると2027年7月ごろです。');
  assert.deepEqual(['o-agent', 'o-pay', 'o-tax'].map(i => p.$(i).hidden), [false, false, false]);
  p = openPage(DATTAI, 'dattai-ichiji/app.js', { dattai_draft: { np: { months: '12', last: '2026-05' }, left: '2027-03-20' } }, 'ja');
  assert.deepEqual(['o-agent', 'o-pay', 'r-notice', 'o-tax'].map(i => p.$(i).hidden), [true, false, true, true]);
  p = openPage(DATTAI, 'dattai-ichiji/app.js', { dattai_draft: { ...ep, japanese: true } }, 'ja');
  assert.deepEqual(['o-agent', 'o-pay', 'o-tax'].map(i => p.$(i).hidden), [true, true, true]);
});

test('脱退一時金: 請求の期限を過ぎた人には、日本語でも英語でも額を主役にしない。日本を出た後まで厚生年金に入っていた人は、やめた月から数える', () => {
  const late = { ep: { months: '36', salary: '200000', last: '2020-12' }, left: '2021-01-10' };
  let p = openDattai(late);
  assert.equal(face(p) + p.$('r-big').textContent, '2021年1月10日に日本を出たなら、請求の期限（2023年1月10日）を過ぎています');
  assert.deepEqual([dattaiNext(p), p.$('rows').hidden, p.bar.text, p.$('r-pay').textContent], [null, true, '請求の期限を過ぎています', '']);
  assert.match(p.$('r-deadline').textContent, /2023年1月10日です。過ぎています。$/);
  assert.equal(p.$('o-tax').hidden, false, '税の還付の申告は残す');
  assert.equal(p.$('r-agent').textContent.replace(/\u2060/g, ''), '日本を出た日は2021年1月10日です。');
  p = openPage(DATTAI, 'dattai-ichiji/app.js', { dattai_draft: late }, 'en');
  assert.deepEqual([p.$('r-lead').textContent, p.$('r-big').textContent, p.$('r-refund').textContent, p.bar.text], ['The two years to claim ended on January 10, 2023.', 'Past deadline', '', 'Claim deadline has passed']);
  const y = new Date().getFullYear() - 1;
  assert.equal(openDattai({ ...late, ep: { ...late.ep, last: y + '-06' } }).$('rows').hidden, false);
  assert.equal(openDattai({ ...late, japanese: true }).$('r-big').textContent, 'なし');
  assert.equal(openDattai({ left: '2021-01-10' }).$('r-big').textContent, '過ぎています', '最終月が例のままなら、日本を出た日だけで決める');
});
test('脱退一時金: 60 か月で打ち切りになる時は、面に書く。下の注意には重ねない', () => {
  const p = openDattai({ ep: { months: '72', salary: '200000', last: '2027-02' } });
  assert.equal(p.$('r-detail').textContent, '厚生年金の支給は60か月分まで。72か月すべてが年金の加入期間でなくなります。');
  assert.equal(p.$('r-detail').hidden, false);
});

// --- 脱退一時金の英語の頁（v3。yorozu-plans Q-2449） ---
const openPension = saved => openPage(DATTAI, 'dattai-ichiji/app.js', saved ? { dattai_draft: saved } : {}, 'en');
const enYen = n => '¥' + Math.round(n).toLocaleString('en-US');
const enCond = p => p.$('r-cond').textContent.replace(/\u00a0/g, ' ');
const ymEn = s => new Date(s + '-01T00:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
test('Japan pension refund: 開いた時、日本語の頁と同じ例の答えが英語で出て、3 つの欄に英語の印が付く', () => {
  const p = openPension(), r = p.sb.PensionRefund.calc({ ep: { months: 36, salary: 200000, last: lastMonth() } });
  assert.equal(enCond(p), `Example: 36 months of Employees’ Pension (to ${ymEn(lastMonth())}), ¥200,000 a month`);
  assert.equal(p.$('r-lead').textContent, 'Estimated pension refund paid to you');
  assert.equal(p.$('r-big').textContent, num(r.total));
  assert.equal(dattaiNext(p), `Filing a tax return can get back ${enYen(r.tax.refundMin)} in withheld tax.`);
  assert.deepEqual(['s-ep', 's-tax', 's-np', 's-refund'].map(id => p.$(id).hidden ? null : p.$(id).textContent), [enYen(r.ep.amount), '−' + enYen(r.ep.withheld), null, enYen(r.tax.refundMin)]);
  assert.equal(p.bar.text, 'You receive ' + enYen(r.total));
  assert.deepEqual(p.marks, { 'ep-months': true, 'ep-last': true, 'ep-salary': true });
  assert.deepEqual(['ep-months', 'ep-last', 'ep-salary'].map(i => p.$(i + '-ex').textContent), ['example', 'example', 'example']);
});
test('Japan pension refund: どの入力でも、大きい数字は日本語の頁と同じで計算とも一致。面に日本語の字が出ない', () => {
  const ep = { months: '48', salary: '280000', last: '2026-09' }, np = { months: '12', last: '2026-05' };
  const cases = [{ ep }, { np }, { ep, np }, { ep: { ...ep, bonus: '400000', bonusCount: '8' } }, { ep: { months: '72', avg: '450000', last: '2026-03' } }, { ep, np: { ...np, q1: '4' } }, { ep, refund: false }, { ep, japanese: true }, { ep: { ...ep, months: '4' } }, { ep: { ...ep, months: '' } }, { ep, left: '2021-01-10' }];
  cases.forEach(c => {
    const e = openPension(c), j = openDattai(c), r = e.sb.PensionRefund.calc(c);
    if (r.ready && r.payable) assert.deepEqual([e.$('r-big').textContent, j.$('r-big').textContent], [num(r.total), num(r.total)]);
    else assert.doesNotMatch(e.$('r-big').textContent, /\d/);
    assert.deepEqual(['next', 'rows', 'r-detail', 'o-tax', 'o-pay'].map(i => e.$(i).hidden), ['next', 'rows', 'r-detail', 'o-tax', 'o-pay'].map(i => j.$(i).hidden));
    ['r-cond', 'r-lead', 'r-big', ...(r.ready && !r.payable ? [] : ['r-detail']), 'next-pre', 'next-yen', 'next-post', 'next-end', 's-refund', 'r-refund', 'r-refund-note'].forEach(i => assert.doesNotMatch(e.$(i).textContent, /[ぁ-んァ-ヶ一-龠〜円・]/, i));
  });
  assert.match(enCond(openPension(cases[3])), /, 1 more entry$/);
  assert.equal(dattaiNext(openPension(cases[4])), 'Filing a tax return can get back ¥493,297–¥503,507 of the withheld tax.');
  assert.equal(openPension(cases[7]).$('r-big').textContent, 'None');   // 訳の 1 文は注意の一覧から移すので、替え玉の画面では見られない
  assert.equal(openPension(cases[9]).$('r-lead').textContent, 'Enter the months for either pension to see your refund');
});
test('Japan pension refund: 請求の期限を過ぎた人の面に、額・次の 1 文・内訳を出さない', () => {
  const p = openPension({ ep: { months: '36', salary: '200000', last: '2020-12' }, left: '2021-01-10' });
  assert.equal(p.$('r-cond').textContent, 'Left Japan on January 10, 2021');
  assert.equal(p.$('r-big').textContent, 'Past deadline');
  assert.deepEqual([dattaiNext(p), p.$('rows').hidden, p.$('r-pay').textContent], [null, true, '']);
  assert.doesNotMatch(['r-cond', 'r-lead', 'r-big', 'r-detail'].map(i => p.$(i).textContent).join(' ') + p.bar.text, /¥/);
  assert.equal(p.$('r-detail').textContent, 'If you claimed by then, “Calculation steps” below shows the amounts.');
  assert.match(p.$('r-deadline').textContent, /January 10, 2023\. That date has passed\.$/);
});
test('Japan pension refund: 日本語の頁と同じ v3 の骨組み。面 → 入力の間に何も無く、欄の並びも同じ。画面が触る id が全部ある', () => {
  const en = read('en/pension-refund/index.html'), ja = read('dattai-ichiji/index.html');
  assert.ok(en.includes('<html lang="en" data-field="kyufu">'));
  const css = ['../../style.css', '../../skin-v3.css', '../../dattai-ichiji/dattai.css'].map(s => en.indexOf(`href="${s}"`));
  assert.ok(css[0] > 0 && css[0] < css[1] && css[1] < css[2]);
  assert.ok(en.indexOf('screen-parts.js') < en.indexOf('screen-v3.js') && en.indexOf('screen-v3.js') < en.indexOf('dattai-ichiji/app.js'));
  assert.match(en, /<\/h1>\s*<div class="v3-out"[\s\S]*<\/div><\/div>\s*<\/div>\s*<fieldset class="v3-in"/);
  const keys = h => [...h.matchAll(/data-k="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(keys(en), keys(ja));
  assert.equal(en.match(/class="v3-num"/g).length, 1);
  assert.doesNotMatch(en, /app-header|app-main|app-footer|class="card/);
  for (const m of read('dattai-ichiji/app.js').matchAll(/(?:setText|setState|\$|num)\('([a-z0-9-]*[a-z0-9])'/g)) assert.ok(en.includes(` id="${m[1]}"`), m[1]);
  assert.ok(en.includes('id="ep-months" data-k="ep.months" inputmode="numeric" min="0" max="600" step="1" placeholder="e.g. 36"') && en.includes('placeholder="e.g. 200000"'));
  assert.match(en, /This is an estimate[\s\S]*If the two differ, the Japanese version prevails\./);
});

// 請求の期限の日付（yorozu-plans Q-2597）
const claimBy = p => (p.$('next').hidden || p.$('next-by').hidden ? null : ['by-pre', 'by-date', 'by-post'].map(id => p.$(id).textContent).join('').replace(/\u00a0/g, ' ').trim());
const isoIn = days => { const t = new Date(Date.now() + days * 864e5); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
test('脱退一時金・pension refund: 期限の中の人の次の 1 文に、請求の期限の日付が出る。税が戻らない人にも出る', () => {
  const ep = { months: '36', salary: '200000', last: '2027-02' }, left = '2027-03-20';
  assert.equal(claimBy(openDattai({ ep, left })), '請求は 2029年3月20日 まで。');
  assert.equal(claimBy(openPension({ ep, left })), 'Claim by March 20, 2029.');
  assert.match(dattaiNext(openPension({ ep, left })), /^Filing a tax return can get back ¥/);
  for (const c of [{ np: { months: '12', last: '2026-05' }, left }, { ep, left, refund: false }]) {
    const p = openPension(c);
    assert.equal(claimBy(p), 'Claim by March 20, 2029.');
    assert.equal(dattaiNext(p), '');
  }
  assert.equal(claimBy(openPension({ left })), 'Claim by March 20, 2029.', '例のままの人も、入れた日から');
});
test('脱退一時金: 日付を入れていない・請求できない・期限を過ぎた人には、期限の 1 文を出さない', () => {
  const ep = { months: '36', salary: '200000', last: '2020-12' };
  for (const c of [undefined, { ep }, { ep, left: '2027-03-20', japanese: true }, { ep: { ...ep, months: '4' }, left: '2027-03-20' }, { ep, left: '2021-01-10' }]) assert.equal(claimBy(openPension(c)), null, JSON.stringify(c));
});
test('脱退一時金: 期限の日付と、期限切れの判定は同じ境目（当日は中、翌日から過ぎ）', () => {
  const ep = { months: '36', salary: '200000', last: '2020-12' };
  for (const [d, late] of [[0, false], [-1, true], [1, false]]) {
    const to = isoIn(d);
    if (to.endsWith('02-29')) continue;
    const p = openPension({ ep, left: (+to.slice(0, 4) - 2) + to.slice(4) });
    assert.equal(p.$('r-big').textContent === 'Past deadline', late, to);
    assert.equal(claimBy(p) === null, late, to);
  }
});
test('脱退一時金: 日本を出た後まで厚生年金に入っていた人は、面も順の日付も、最終月の翌月 1 日から 2 年', () => {
  const p = openPension({ ep: { months: '36', salary: '200000', last: '2027-08' }, left: '2027-03-20' });
  assert.equal(claimBy(p), 'Claim by September 1, 2029.');
  assert.equal(p.$('r-deadline').textContent, 'Two years from September 1, 2027 is September 1, 2029.');
  const late = openPension({ ep: { months: '36', salary: '200000', last: '2021-08' }, left: '2021-03-20' });
  assert.deepEqual([late.$('r-cond').textContent, late.$('r-lead').textContent], ['Left Japan on March 20, 2021', 'The two years to claim ended on September 1, 2023.']);
});

const INVOICE = ['lib/invoice-values.js', 'lib/invoice.js'];
const openInv = saved => openPage(INVOICE, 'invoice/app.js', saved ? { invoice_draft: saved } : {}, 'save');
test('インボイス: 開いた時、課税売上 770 万・第 5 種・仕入れ 330 万の 3 方式の答えが出て、3 つの欄に「例」が付く。端末には保存しない', () => {
  const p = openInv();
  const m = p.sb.Invoice.calc({ uriage: 7700000, kubun: 5, shiire: 3300000 }).methods;
  assert.deepEqual([m.sanwari.r.total, m.kani.r.total, m.honsoku.r.total, m.niwari.r.total], [210000, 350000, 400000, 140000]);
  assert.equal(face(p), '例:\u00a0売上770万円・仕入れ330万円なら、第5種で、いちばん少ない納付税額');
  assert.deepEqual([p.$('r-big').textContent, p.$('r-detail').textContent], ['210,000', '3割特例（令和9年分）']);
  assert.equal(nextLine(p).replace(/\s/g, ' '), '2割特例のときより、年 70,000円増える。');
  assert.deepEqual(['t-sanwari', 't-kani', 't-honsoku'].map(id => p.$(id).textContent), [210000, 350000, 400000].map(yen));
  assert.equal(p.bar.text, '3割特例 210,000円');
  assert.deepEqual(p.marks, { uriage: true, kubun: true, shiire: true });
  assert.equal(draft(p, 'invoice'), undefined);
});
test('インボイス: 業種で決まらない答え（本則課税・還付）には、業種の番号を出さない', () => {
  const lead = (shiire) => { const p = openInv(); put(p, 'shiire', shiire); return [p.$('r-detail').textContent, p.$('r-lead').textContent]; };
  assert.deepEqual(lead('6000000'), ['本則課税（令和9年分）', 'いちばん少ない納付税額']);
  assert.deepEqual(lead('9900000'), ['本則課税（令和9年分）', '還付される額']);
});
test('インボイス: 1 つ直すとその印だけ消え、触っていない値は保存しない。次に開いても例のまま。空にすると答えは出ない', () => {
  const p = openInv();
  put(p, 'shiire', '1000000');
  const m = p.sb.Invoice.calc({ uriage: 7700000, kubun: 5, shiire: 1000000 }).methods;
  assert.equal(p.$('t-honsoku').textContent, yen(m.honsoku.r.total));
  assert.deepEqual(p.marks, { uriage: true, kubun: true, shiire: false });
  const saved = draft(p, 'invoice');
  assert.equal(saved.shiire, 1000000);
  assert.ok(!('uriage' in saved) && !('kubun' in saved));
  const q = openInv(saved);
  assert.deepEqual([q.marks, face(q), q.$('r-big').textContent], [p.marks, face(p), p.$('r-big').textContent]);
  put(p, 'uriage', '');
  assert.deepEqual([face(p), p.$('r-big').textContent, nextLine(p), p.bar.text], ['課税売上を入力すると計算します', '—', null, '']);
});
test('インボイス: 前の形の保存（全部の欄が在る）は触った値。全部が空の保存は例で開く。同じ額の方式は並べる', () => {
  const I = require('../lib/invoice.js');
  let p = openInv(I.normalizeInput({ uriage: 5500000, kubun: 5 }));
  assert.deepEqual(p.marks, { uriage: false, kubun: false, shiire: false });
  assert.equal(p.$('t-kani').textContent, yen(I.calc({ uriage: 5500000, kubun: 5 }).methods.kani.r.total));
  assert.deepEqual(openInv(I.normalizeInput({})).marks, { uriage: true, kubun: true, shiire: true });
  p = openInv({ kubun: 3 });
  assert.match(p.$('r-detail').textContent, /^3割特例・簡易課税/);
});

const KOKO = ['lib/koko-values.js', 'lib/koko.js'];
const openKoko = saved => openPage(KOKO, 'koko-mushoka/app.js', saved ? { koko_draft: saved } : {}, 'save');
const kokoNext = p => (p.$('next').hidden ? null : ['next-pre', 'next-yen', 'next-post', 'next-back'].map(id => p.$(id).textContent).join(''));
test('高校無償化: 開いた時、私立の全日制・授業料 60 万円（都道府県は選ばない）の答えが出て、3 つの欄に「例」が付く。端末には保存しない', () => {
  const p = openKoko();
  const r = p.sb.Koko.calc({ setchi: 'shiritsu', type: 'zen', fee: 600000 });
  assert.deepEqual([r.first.kuni.amount, r.first.selfFee, r.total], [457200, 142800, 428400]);
  assert.equal(face(p), '例:\u00a0私立の高校・授業料60万円なら、授業料の自己負担、年に');
  assert.equal(p.$('r-big').textContent, '142,800');
  assert.deepEqual(['s-fee', 's-kuni', 's-total'].map(id => p.$(id).textContent), ['600,000円', '−457,200円', '428,400円']);
  assert.equal(p.$('s-pref').hidden, true);
  assert.equal(kokoNext(p), '授業料を春にまとめて払う学校なら、多くて\u00a0600,000円（入学金は別）。');
  assert.equal(p.bar.text, '自己負担 年 142,800円');
  assert.deepEqual(p.marks, { setchi: true, type: true, fee: true });
  assert.equal(draft(p, 'koko'), undefined);
  assert.equal(p.$('cmp-add').disabled, true, '例の学校は残せない');
});
test('高校無償化: 1 つ直すとその印だけ消え、触っていない値は保存しない。次に開いても例のまま。空にすると答えは出ない', () => {
  const p = openKoko();
  put(p, 'pref', '東京都', 'select-one'); put(p, 'fee', '480000');
  assert.deepEqual(p.marks, { setchi: true, type: true, fee: false });
  assert.equal(face(p), '一部は例:\u00a0私立の高校・授業料48万円・東京都なら、授業料の自己負担、年に');
  const saved = draft(p, 'koko');
  assert.deepEqual([saved.fee, saved.pref], [480000, '東京都']);
  assert.ok(!('setchi' in saved) && !('type' in saved));
  assert.equal(p.$('cmp-add').disabled, false);
  const q = openKoko(saved);
  assert.deepEqual([q.marks, face(q), q.$('r-big').textContent], [p.marks, face(p), p.$('r-big').textContent]);
  put(p, 'fee', '');
  assert.deepEqual([face(p), p.$('r-big').textContent, kokoNext(p), p.bar.text], ['授業料を入力すると計算します', '—', null, '']);
});
test('高校無償化: 前の形の保存（全部の欄が在る）は触った値。全部が空の保存は例で開く。単位制は授業料の例を使わない', () => {
  const K = require('../lib/koko.js');
  let p = openKoko(K.normalizeInput({ fee: 700000 }));
  assert.deepEqual(p.marks, { setchi: false, type: false, fee: false });
  assert.equal(p.$('r-big').textContent, num(K.calc({ fee: 700000 }).first.selfFee));
  assert.deepEqual(openKoko(K.normalizeInput({})).marks, { setchi: true, type: true, fee: true });
  p = openKoko({ type: 'tsu', feeMode: 'unit', unitFee: 12000, units: 25, setchi: 'shiritsu' });
  assert.equal(face(p), '私立の高校（通信制）・1単位12,000円×25単位なら、授業料の自己負担、年に');
});
test('高校無償化の次の 1 文: 春に用意する額は、lib の spring の集め方のうちいちばん多い額。入学金が未入力なら別と書く。1 通りなら「多くて」を付けない', () => {
  const K = require('../lib/koko.js');
  const o = { setchi: 'shiritsu', type: 'zen', fee: 600000, pref: '東京都', nyugaku: 250000, shisetsu: 200000 };
  const nows = K.spring(K.calc(o)).rows.map(x => x.now);
  assert.deepEqual([Math.min(...nows), Math.max(...nows)], [450000, 1050000]);
  assert.equal(kokoNext(openKoko(o)), '入学の春に用意する額は、多くて\u00a01,050,000円。うち501,000円は後で戻る。');
  const back = x => openKoko({ ...o, shisetsu: 120000, fee: 480000, ...x }).$('next-back').textContent;
  assert.equal(back({}), 'うち480,000円は後で戻る。');
  assert.equal(back({ pref: '千葉県' }), 'うち457,200円は後で戻る。');
  assert.equal(back({ pref: '神奈川県' }), 'うち480,000円は後で戻る（神奈川県の22,800円は、先に授業料などから引く学校もある）。');
  assert.equal(back({ pref: '埼玉県', saitamaKubun: 'k1' }), 'うち800,200円は後で戻る（埼玉県の343,000円は、先に授業料などから引く学校もある）。');
  assert.equal(back({ pref: '愛知県' }), 'うち457,200円は後で戻る。愛知県の200,000円は、受け取り方を学校に聞く。');
  assert.equal(back({ pref: '兵庫県', hyogoHikazei: true }), 'うち507,200円は後で戻る。');
  assert.doesNotMatch(back({ pref: '大阪府' }), /戻る/);
  assert.equal(kokoNext(openKoko({ ...o, pref: '大阪府' })), '入学の春に用意する額は、250,000円。大阪府内の就学支援推進校なら、施設費などは払わない。府外の推進校は、払い方を学校に聞く。');
  assert.equal(kokoNext(openKoko({ ...o, shisetsu: undefined, pref: '大阪府' })), '入学の春に用意する額は、250,000円。', '施設費が無ければ、理由は出さない');
  assert.doesNotMatch(kokoNext(openKoko({ ...o, pref: '大阪府', osakaSuishin: false })), /払わない/);
  assert.equal(kokoNext(openKoko({ ...o, nyugaku: undefined, pref: '大阪府', osakaSuishin: true })), null, '春に払う額が 0 円なら置かない');
  assert.equal(kokoNext(openKoko({ ...o, status: 'gai' })), null, '新制度の対象外の生徒は、集め方の額を出していない');
});

test('高校無償化: 公立・国立を選ぶと、授業料の例は支給限度額（月額 × 12）。私立に戻すと元の例。入れた授業料は変えない', () => {
  const V = require('../lib/koko-values.js');
  const p = openKoko();
  put(p, 'setchi', 'koritsu', 'select-one');
  assert.equal(face(p), '一部は例:\u00a0公立の高校・授業料11万8,800円なら、授業料の自己負担、年に');
  assert.deepEqual([p.$('r-big').textContent, p.$('fee').value, p.marks.fee], ['0', String(V.MONTHLY.koritsu.zen * 12), true]);
  assert.ok(!('fee' in draft(p, 'koko')));
  put(p, 'type', 'tei', 'select-one');
  assert.equal(p.$('fee').value, String(V.MONTHLY.koritsu.tei * 12));
  put(p, 'setchi', 'shiritsu', 'select-one');
  assert.equal(p.$('fee').value, '600000');
  assert.equal(face(openKoko({ setchi: 'koritsu' })), '一部は例:\u00a0公立の高校・授業料11万8,800円なら、授業料の自己負担、年に');
  put(p, 'fee', '480000'); put(p, 'setchi', 'koritsu', 'select-one');
  assert.match(face(p), /授業料48万円/);
});

const SHIENKIN = ['lib/ikukyu-values.js', 'lib/shienkin-values.js', 'lib/shienkin.js'];
test('支援金: 開いた時、会社員・月給 30 万円の毎月の額が出て、条件の 1 行の頭と 2 つの欄に「例」が付く。1 つ直すとその印だけ消える', () => {
  const p = openPage(SHIENKIN, 'shienkin/app.js', {}, 'save');
  const C = p.sb.Shienkin;
  const r = C.calc({ amount: 300000 });
  assert.equal(C.yenAuto(r.selfSen), '345円');
  assert.equal(face(p), '例:\u00a0会社員・公務員で、月給30万円なら、毎月引かれる額（本人負担）');
  assert.equal(p.$('r-big').textContent, '345');
  assert.equal(nextLine(p), '1年では 4,140円。');
  assert.doesNotMatch(p.$('ref2028').textContent, /あなたの毎月/);
  assert.equal(p.bar.text, '毎月 345円');
  assert.deepEqual(p.marks, { kind: true, amount: true });
  assert.equal(draft(p, 'shienkin'), undefined);
  put(p, 'amount', '200000');
  assert.equal(face(p), '一部は例:\u00a0会社員・公務員で、月給20万円なら、毎月引かれる額（本人負担）');
  assert.equal(p.$('r-big').textContent, C.yenAuto(C.calc({ amount: 200000 }).selfSen).replace('円', ''));
  assert.match(p.$('ref2028').textContent, /あなたの毎月/);
  assert.deepEqual(p.marks, { kind: true, amount: false });
  assert.ok(!('kind' in draft(p, 'shienkin')));
  assert.equal(draft(p, 'shienkin').amount, 200000);
  put(p, 'amount', '');
  assert.deepEqual([face(p), p.$('r-big').textContent, nextLine(p)], ['月給を入れると計算します', '—', null]);
});
test('支援金: 国保は「市町村が決定」、後期高齢者医療は「広域連合が決定」（全角 8 字まで。D2033）。国の試算の表を出し、次の 1 文と内訳は出さない', () => {
  [['kokuho', '国民健康保険の支援金は', '市町村が決定'], ['kouki', '後期高齢者医療の支援金は', '広域連合が決定']].forEach(([kind, lead, big]) => {
    const p = openPage(SHIENKIN, 'shienkin/app.js', { shienkin_draft: { kind } });
    assert.deepEqual([face(p), p.$('r-big').textContent, nextLine(p)], [lead, big, null]);
    assert.ok(big.length <= 8);
    assert.deepEqual(['municipal', 'rows', 'steps-box'].map(id => p.$(id).hidden), [false, true, true]);
  });
});
test('支援金: 画面の額は整数の円（98,000円、150万円・賞与600万円。D1935）', () => {
  const at = draft => { const p = openPage(SHIENKIN, 'shienkin/app.js', { shienkin_draft: draft }); return id => p.$(id).textContent; };
  let t = at({ amount: 98000 });
  assert.deepEqual(['r-big', 'next-yen', 't-bonus', 't-2026'].map(t), ['113', '1,356円', 'なし', '904円']);
  t = at({ amount: 1500000, bonus: 6000000 });
  assert.deepEqual(['r-big', 'next-yen', 't-bonus', 't-2026'].map(t), ['1,598', '25,765円', '6,589円', '19,373円']);
});
test('支援金: 会社が払う分と任意継続の額は「約」と整数の円（Q-2319。D1954）', () => {
  const at = draft => { const p = openPage(SHIENKIN, 'shienkin/app.js', { shienkin_draft: draft }); return { t: id => p.$(id).textContent, bar: p.bar.text }; };
  let p = at({ mode: 'hyojun', amount: 142000 });
  assert.deepEqual(['r-big', 'next-yen', 't-employer'].map(p.t), ['163', '1,956円', '約163円']);
  p = at({ amount: 98000 });
  assert.equal(p.t('t-employer'), '約113円');
  assert.match(p.t('ref2028'), /この率なら、あなたの毎月は 約196円です（決まった率ではありません）。$/);   // Q-2331
  p = at({ kind: 'ninkei', mode: 'hyojun', amount: 142000 });
  assert.deepEqual(['r-big', 'r-lead', 'next-yen', 't-2026'].map(p.t), ['約326', '毎月払う額（全額を本人負担）', '約3,912円', '約2,934円']);
  assert.equal(p.bar, '毎月 約326円');
});
test('支援金: 前の形の保存（全部の欄が在る）は触った値。全部が空の保存は、例で開く', () => {
  const C = require('../lib/shienkin.js');
  const p = openPage(SHIENKIN, 'shienkin/app.js', { shienkin_draft: C.normalizeInput({ amount: 500000 }) });
  assert.deepEqual(p.marks, { kind: false, amount: false });
  assert.equal(face(p), '会社員・公務員で、月給50万円なら、毎月引かれる額（本人負担）');
  assert.equal(p.$('r-big').textContent, C.yenAuto(C.calc({ amount: 500000 }).selfSen).replace('円', ''));
  assert.deepEqual(openPage(SHIENKIN, 'shienkin/app.js', { shienkin_draft: C.normalizeInput({}) }).marks, { kind: true, amount: true });
});

test('個人年金の頁（v3）は、例の 1 行の入れ物が答えの面の条件の行にある', () => {
  assert.match(read('nenmatsu/kojin-nenkin/index.html'), /<p class="v3-lead"><span class="v3-cond" id="r-example" hidden><\/span><span id="r-lead">/);
});

// --- 原点 第 2 回の 5 枚（Q-2193）: 例の答えは、同じ値を lib に渡した答えと同じ。保存した入力がある時は例を出さない ---
const KURIAGE = ['lib/kuriage-values.js', 'lib/kuriage.js', 'lib/tax2026.js', 'lib/nenmatsu.js', 'lib/sokusan.js', 'lib/juminzei-values.js', 'lib/juminzei.js', 'lib/nenkin-tax-values.js', 'lib/nenkin-tax.js', 'nenkin-kuriage/chart.js'];
const KOGAKU = ['lib/kogaku-values.js', 'lib/kogaku.js', 'kogaku-ryoyohi/chart.js'];
const YOBO = ['lib/yobosesshu-values.js', 'lib/yobosesshu.js'];
const GENSEN = ['lib/kyuyo-table-2026.js', 'lib/kyuyo-table-2025.js', 'lib/tax2026.js', 'lib/nenmatsu.js', 'lib/juminzei-values.js', 'lib/juminzei.js', 'lib/gensen.js'];
const SHOBYO = ['lib/ikukyu-values.js', 'lib/ikukyu.js', 'lib/shobyo.js'];
const ymNow = () => { const t = new Date(); return t.getFullYear() + '-' + pad2(t.getMonth() + 1); };

const openKuriage = saved => openPage(KURIAGE, 'nenkin-kuriage/app.js', saved ? { kuriage_draft: saved } : {}, 'save');
const birth63 = () => { const t = new Date(); return (t.getFullYear() - 63) + '-' + pad2(t.getMonth() + 1) + '-15'; };
const birthJa = () => { const t = new Date(); return (t.getFullYear() - 63) + '年' + (t.getMonth() + 1) + '月生まれ'; };
test('繰上げ繰下げ: 開いた時、基礎 80 万・厚生 40 万・70 歳からの答え（年 1,704,000 円）が出て、欄に「例」が付く。生年月日は開いた日の 63 年前。端末には保存しない', () => {
  const p = openKuriage();
  const r = p.sb.Kuriage.calc({ birth: birth63(), kiso: 800000, kosei: 400000, age: 70 }, ymNow());
  assert.equal(r.total, 1704000);
  assert.equal(face(p), `例:\u00a0${birthJa()}・基礎80万円・厚生40万円なら、70歳から受け取る年金、年に`);
  assert.equal(p.$('r-big').textContent, '1,704,000');
  assert.equal(nextLine(p), '65歳から受け取る場合を、81歳11か月で追い越す。');
  assert.equal(p.bar.text, '70歳から 年 1,704,000円');
  assert.deepEqual([p.marks.birth, p.marks.kiso, p.marks.kosei], [true, true, true]);
  assert.equal(draft(p, 'kuriage'), undefined);
});
test('繰上げ繰下げ: 1 つ直すとその印だけ消え、触っていない値は保存しない。次に開いても例のまま。空にすると答えは出ない', () => {
  const p = openKuriage();
  put(p, 'kiso', '700000');
  assert.deepEqual([p.marks.birth, p.marks.kiso, p.marks.kosei], [true, false, true]);
  assert.match(face(p), /^一部は例:\u00a0/);
  const saved = draft(p, 'kuriage');
  assert.equal(Number(saved.kiso), 700000);
  assert.ok(!('birth' in saved) && !('kosei' in saved) && !('age' in saved));
  const q = openKuriage(saved);
  assert.deepEqual([q.marks, face(q), q.$('r-big').textContent], [p.marks, face(p), p.$('r-big').textContent]);
  put(p, 'birth', '');
  assert.deepEqual([face(p), p.$('r-big').textContent, nextLine(p), p.bar.text], ['生年月日を入力すると計算します', '—', null, '']);
});
test('繰上げ繰下げ: 前の形の保存（全部の欄が在る）は触った値。全部が空の保存は例で開く', () => {
  const C = require('../lib/kuriage.js');
  const p = openKuriage(C.normalizeInput({ birth: '1964-04-02', kiso: 780000, kosei: 1200000, age: 65 }));
  assert.deepEqual([p.marks.birth, p.marks.kiso, p.marks.kosei], [false, false, false]);
  assert.equal(p.$('r-big').textContent, '1,980,000');
  assert.equal(nextLine(p), null, '65 歳から受け取る時は、比べの 1 文を置かない');
  assert.equal(openKuriage(C.normalizeInput({})).marks.birth, true);
});
test('繰上げ繰下げの次の 1 文: 繰上げは追い越される側の文', () => {
  const at = (age, birth) => nextLine(openKuriage({ birth: birth || new Date().getFullYear() - 60 + '-06-15', kiso: 800000, kosei: 400000, age }));
  assert.match(at(60, '1964-04-02'), /^この年齢で請求する月は、2024年4月。もう過ぎています。$/);
  assert.match(at(62), /^65歳から受け取る場合に、\d+歳(\d+か月)?で追い越される。$/);
  assert.match(at(68), /^65歳から受け取る場合を、\d+歳(\d+か月)?で追い越す。$/);
});

const R8 = { kogaku_draft: { cat: 'u', period: 'r8' } };
const enter = (p, id, value, type) => { p.$(id).value = value; p.$(id).fire(type || 'input', {}); };
test('高額療養費: 開いた時、70 歳未満・年収約 370 万〜約 770 万円・窓口 30 万円の答え（自己負担 92,940 円・戻る 207,060 円）が出て、条件の 1 行の頭と欄に「例」が付く。端末には保存しない', () => {
  const p = openPage(KOGAKU, 'kogaku-ryoyohi/app.js', {}, 'save');
  const K = p.sb.Kogaku;
  const r = K.calc({ cat: 'u', rows: [{ age: 'u70', place: 'in', cost: 1000000 }] }, '2026-12');
  assert.deepEqual([r.self, r.refund], [92940, 207060]);
  const cat = K.periodFor(ymNow()).cats.some((c) => c.id === 'u') ? 'u' : 'u2';
  const now = K.calc({ cat, rows: [{ age: 'u70', place: 'in', cost: 1000000 }] }, ymNow());
  assert.equal(p.$('r-big').textContent, num(now.self));
  assert.match(face(p), /^例:\u00a070歳未満・年収約[^・]+・窓口で30万円なら、この月の自己負担$/);
  assert.equal(nextLine(p), 'あとから\u00a0' + yen(now.refund) + '戻る。');
  assert.deepEqual(p.marks, { ageplan: true, cat: true, paid0: true, cost0: true });
  assert.equal(p.bar.text, '自己負担 ' + yen(now.self));
  assert.equal(draft(p, 'kogaku'), undefined);
});
test('高額療養費: 年齢と保険・所得区分の選択肢は、幅 320 の箱（字 16px で 13.9 字分）に収まる。「約」は残す', () => {
  const src = read('kogaku-ryoyohi/app.js');
  const opt = new Function(src.match(/  function shortName[\s\S]*?(?=  function fillCats)/)[0] + 'return optName;')();
  const width = t => [...t].reduce((a, c) => a + (/[0-9]/.test(c) ? 0.58 : /[ ,]/.test(c) ? 0.28 : 1), 0);
  const V = require('../lib/kogaku-values.js'), list = [...read('kogaku-ryoyohi/index.html').match(/<select id="ageplan">.*?<\/select>/)[0].matchAll(/<option[^>]*>([^<]+)/g)].map(m => m[1]);
  V.PERIODS.forEach(p => p.cats.forEach(c => { if (!c.o70only) list.push(opt(c, false)); list.push(opt(c, true)); }));
  assert.equal(list[0], '70歳未満（健保・国保）');
  ['ウ 年収約370万〜770万円', '現役Ⅱ 約770万〜1,160万円', 'エ 年収〜約370万円', '低所得Ⅰ 所得が一定以下', '年収約1,410万〜1,650万円'].forEach(t => assert.ok(list.includes(t), t));
  list.forEach(t => assert.ok(width(t) <= 13.9, t + ' ' + width(t).toFixed(1)));
});
test('高額療養費: 区分の表は「区分の目安」と「上限額」の 2 つ。声の入力とマイナ保険証の 1 文は、欄と畳みの間に置かない', () => {
  const h = read('kogaku-ryoyohi/index.html');
  const n = id => (h.match(new RegExp('<table[^>]*id="' + id + '">[\\s\\S]*?</thead>'))[0].match(/<th scope="col"/g) || []).length;
  assert.deepEqual([n('cat-table'), n('cap-table')], [4, 3]);
  assert.ok(h.indexOf('id="opts"') < h.indexOf('class="voice-box"') && h.indexOf('class="v3-end"') < h.indexOf('id="mynahoken"'));
});
test('高額療養費: 1 つ直すと、その印だけ消え、触っていない値は保存しない。次に開いても例のまま', () => {
  const p = openPage(KOGAKU, 'kogaku-ryoyohi/app.js', {}, 'save');
  enter(p, 'paid0', '450000');
  assert.deepEqual(p.marks, { ageplan: true, cat: true, paid0: false, cost0: false });
  assert.match(face(p), /^一部は例:.*窓口で45万円なら、/);
  let saved = draft(p, 'kogaku');
  assert.equal(saved.rows[0].paid, 450000);
  assert.ok(!('cat' in saved) && !('plan' in saved) && !('age' in saved.rows[0]));
  let q = openPage(KOGAKU, 'kogaku-ryoyohi/app.js', { kogaku_draft: saved });
  assert.deepEqual([q.marks, face(q), q.$('r-big').textContent], [p.marks, face(p), p.$('r-big').textContent]);
  q = openPage(KOGAKU, 'kogaku-ryoyohi/app.js', {}, 'save');
  enter(q, 'cat', 'e', 'change');
  saved = draft(q, 'kogaku');
  assert.equal(saved.cat, 'e');
  assert.ok(!('paid' in saved.rows[0]) && !('cost' in saved.rows[0]));
  assert.deepEqual(q.marks, { ageplan: true, cat: false, paid0: true, cost0: true });
});
test('高額療養費: 前の形の保存（全部の欄が在る）は触った値で、空の欄に例を入れない。全部が空の保存は、例で開く', () => {
  const K = require('../lib/kogaku.js');
  const p = openPage(KOGAKU, 'kogaku-ryoyohi/app.js', { kogaku_draft: K.normalizeInput({ cat: 'u' }) });
  assert.deepEqual(p.marks, { ageplan: false, cat: false, paid0: false, cost0: false });
  assert.deepEqual([face(p), p.$('r-big').textContent, nextLine(p)], ['窓口で払った額を入れると計算します', '—', null]);
  assert.equal(openPage(KOGAKU, 'kogaku-ryoyohi/app.js', { kogaku_draft: K.normalizeInput({}) }).marks.cat, true);
});

test('高額療養費: 窓口で払った額 300,000 円・3割を入れると、10 割の欄に 1,000,000 円が入る。割合を 2 割にすると 10 割の欄が替わる。10 割を入れると窓口の欄が替わる。大きい数字はどちらから入れても自己負担（Q-2197）', () => {
  const p = openPage(KOGAKU, 'kogaku-ryoyohi/app.js', R8);
  enter(p, 'paid0', '300000');
  assert.equal(p.$('cost0').value, '1000000');
  assert.equal(p.$('r-big').textContent, '92,940');
  assert.equal(p.$('t-paid').textContent, '300,000円');
  assert.equal(p.$('t-refund').textContent, '207,060円');
  enter(p, 'rate0', '0.2', 'change');
  assert.equal(p.$('cost0').value, '1500000');
  assert.equal(p.$('t-paid').textContent, '300,000円');
  enter(p, 'cost0', '1000000');
  assert.equal(p.$('paid0').value, '200000');
  assert.equal(p.$('r-big').textContent, '92,940');
  enter(p, 'paid0', '');
  assert.equal(p.$('cost0').value, '');
  assert.equal(p.$('r-big').textContent, '—');
});

test('高額療養費: 区分ウ・窓口 92,940 円・3割を入れると、面に割合どおりの答え、下の 1 行と表に上限まで払っていた時の答え。10 割から入れると 1 つ（Q-2197・D1868）', () => {
  const p = openPage(KOGAKU, 'kogaku-ryoyohi/app.js', R8);
  enter(p, 'paid0', '92940');
  assert.equal(p.$('r-two').hidden, false);
  assert.equal(p.$('r-big').textContent, '86,038');
  assert.equal(nextLine(p), 'あとから\u00a06,902円戻る。');
  assert.deepEqual([p.$('r-second').hidden, p.$('r-second').textContent], [false, '窓口で限度額まで支払っていた場合は\u00a092,940円。']);
  assert.deepEqual(['r-two-a-self', 'r-two-a', 'r-two-a-cost', 'r-two-b-self', 'r-two-b', 'r-two-b-cost'].map(id => p.$(id).textContent),
    ['86,038円', '6,902円', '309,800円', '92,940円', '0円', '1,000,000円']);
  enter(p, 'cost0', '1000000');
  assert.deepEqual([p.$('r-two').hidden, p.$('r-second').hidden, p.$('r-big').textContent], [true, true, '92,940']);
});

test('高額療養費: 上限まで払っていた時の 10 割が 1,000 万円を超える額は答えが 1 つ。182,940 円までは 2 つ、182,941 円からは 1 つ（Q-2197・D1877・Q-2333）', () => {
  const p = openPage(KOGAKU, 'kogaku-ryoyohi/app.js', R8);
  enter(p, 'paid0', '300000');
  assert.equal(p.$('r-two').hidden, true);
  enter(p, 'paid0', '182940');
  assert.equal(p.$('r-two').hidden, false);
  assert.deepEqual([p.$('r-two-b-self').textContent, p.$('r-two-b-cost').textContent], ['182,940円', '10,000,000円']);
  enter(p, 'paid0', '182941');
  assert.equal(p.$('r-two').hidden, true);
  assert.doesNotMatch(read('kogaku-ryoyohi/index.html') + read('kogaku-ryoyohi/app.js'), /r-cap/);
});

test('英語の高額療養費: 70歳以上の外来は、外来の上限の額と名前が表に出る（75歳以上・一般・1割・医療費 300,000 円 → 22,000 円。Q-2665）', () => {
  const open = o => openPage(['lib/kogaku-values.js', 'lib/kogaku.js', 'lib/high-cost-medical.js'], 'en/high-cost-medical/app.js',
    { highcost_draft: { ageplan: 'kouki', period: 'r8', cat: 'e', place: 'out', rate: 0.1, cost: 300000, ...o } });
  const rows = p => [p.$('row-gairai').hidden, p.$('row-formula').hidden];
  let p = open({});
  assert.deepEqual(['r-big', 't-paid', 't-refund', 't-gairai'].map(id => p.$(id).textContent), ['¥22,000', '¥30,000', '¥8,000', '¥22,000 (General)']);
  assert.deepEqual(rows(p), [false, true], '効いていない世帯の式は出さない');
  // 額は値ファイルから（ほかの診療月・区分でも同じ）
  for (const [period, cat] of [['r7', 'e'], ['r9', 'e1'], ['r9', 'o']]) {
    p = open({ period, cat });
    const c = p.sb.Kogaku.catById(p.sb.Kogaku.periodById(period), cat);
    assert.equal(p.$('t-gairai').textContent, '¥' + c.gairai.toLocaleString('en-US') + ' (' + p.sb.HighCostMedical.o70En(c.o70name) + ')');
  }
  // 上限に届かない外来も同じ行
  assert.deepEqual(rows(open({ cost: 100000 })), [false, true]);
  // 入院・現役並み（外来の上限なし）・70歳未満の外来・入力前は、上限額の式だけ
  for (const o of [{ place: 'in' }, { cat: 'u', rate: 0.3 }, { ageplan: 'u70', rate: 0.3 }, { cost: 0 }]) assert.deepEqual(rows(open(o)), [true, false], JSON.stringify(o));
});

test('高額療養費: 70歳以上の外来は、外来の上限の額と名前が内訳に出る（75歳以上・一般・1割・窓口 30,000 円 → 22,000 円。Q-2333）', () => {
  const kouki = rows => ({ kogaku_draft: { plan: 'kouki', period: 'r8', cat: 'e', rows } });
  const out = { age: 'o70', place: 'out', rate: 0.1 };
  let p = openPage(KOGAKU, 'kogaku-ryoyohi/app.js', kouki([{ ...out, paid: 30000 }]));
  assert.deepEqual([p.$('r-big').textContent, nextLine(p)], ['22,000', 'あとから\u00a08,000円戻る。']);
  assert.match(face(p), /^75歳以上・年収[^・]+・窓口で3万円・ほか\u00a01\u00a0項目なら、/);
  assert.equal(p.$('dt-gairai').hidden, false);
  assert.equal(p.$('t-gairai').textContent, '22,000円（一般）');
  assert.equal(p.$('row-formula').hidden, true, '効いていない世帯の式は出さない');
  // 上限に届かない外来も同じ行
  p = openPage(KOGAKU, 'kogaku-ryoyohi/app.js', kouki([{ ...out, paid: 10000 }]));
  assert.equal(p.$('t-gairai').textContent, '22,000円（一般）');
  assert.equal(p.$('row-formula').hidden, true);
  // 外来の後に世帯の上限も効く時（22,000 × 3 人 ＝ 66,000 円 → 61,500 円）は両方
  p = openPage(KOGAKU, 'kogaku-ryoyohi/app.js', kouki(['self', 'f1', 'f2'].map(who => ({ ...out, who, cost: 300000 }))));
  assert.equal(p.$('dt-gairai').hidden, false);
  assert.equal(p.$('row-formula').hidden, false);
  assert.equal(p.$('t-formula').textContent, '61,500円 ＝ 61,500円');
  assert.match(face(p), /（3か所の合計）なら、/);
  // 入院・現役並み（外来の上限なし）・70歳未満の外来は、上限額の式だけ
  [
    { plan: 'kouki', period: 'r8', cat: 'e', rows: [{ ...out, place: 'in', cost: 1000000 }] },
    { plan: 'kouki', period: 'r8', cat: 'u', rows: [{ ...out, rate: 0.3, cost: 1000000 }] },
    { period: 'r8', cat: 'e', rows: [{ age: 'u70', place: 'out', rate: 0.3, cost: 1000000 }] },
  ].forEach(d => {
    p = openPage(KOGAKU, 'kogaku-ryoyohi/app.js', { kogaku_draft: d });
    assert.equal(p.$('dt-gairai').hidden, true);
    assert.equal(p.$('row-formula').hidden, false);
  });
});

test('高額療養費の次の 1 文: 戻る額が在る時だけ「あとから N円 戻る。」。上限に届かない額は、自己負担が窓口の額のままで、その旨の 1 行', () => {
  const p = openPage(KOGAKU, 'kogaku-ryoyohi/app.js', R8);
  enter(p, 'paid0', '60000');
  assert.deepEqual([p.$('r-big').textContent, nextLine(p), p.$('r-detail').hidden, p.$('r-detail').textContent, p.bar.text],
    ['60,000', null, false, '上限に届かないので、戻る額はありません。', '自己負担 60,000円']);
  enter(p, 'cost0', '1000000');
  assert.deepEqual([p.$('r-big').textContent, nextLine(p), p.$('r-detail').hidden, p.bar.text], ['92,940', 'あとから\u00a0207,060円戻る。', true, '自己負担 92,940円']);
});

test('予防接種: 開いた時、開いた日の 2 か月前の生年月日が欄に入っていて、面に、いま標準の時期の数とその回が出る。触ると印が消え、空にすると答えは出ない', () => {
  const p = openPage(YOBO, 'yobosesshu/app.js');
  const birth = p.$('birth').value;
  assert.match(birth, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(p.marks, { birth: true });
  assert.equal(face(p), '例:\u00a0' + p.sb.Yobosesshu.ja(birth) + '生まれなら、いま標準の時期のワクチン');
  assert.equal(p.$('r-big').textContent, '4');
  assert.equal(nextLine(p), 'B型肝炎・ロタ・5種混合・小児肺炎球菌の1回目。');
  assert.equal(p.bar.text, 'いま標準の時期のワクチン 4つ');
  assert.equal(p.$('given').hidden, true, '例の子には受けた日の欄を出さない');
  p.$('birth').value = '2026-01-10';
  p.$('birth').fire('input', {});
  assert.deepEqual(p.marks, { birth: false });
  assert.ok(face(p).startsWith('2026年1月10日生まれなら、'));
  assert.equal(p.$('given').hidden, false);
  p.$('birth').value = '';
  p.$('birth').fire('input', {});
  assert.deepEqual([face(p), p.$('r-big').textContent, nextLine(p), p.bar.text], ['生年月日を入力すると日付が出ます', '—', null, '']);
});

// 引越し（Q-2401）: 例は開いた日の 14 日後。日付は box の区画 hikkoshi に、触った時だけ書く
const HIKKOSHI = ['lib/box.js', 'lib/moving-checklist-values.js', 'lib/moving-checklist.js', 'lib/holidays-values.js', 'lib/hikkoshi-values.js', 'lib/hikkoshi.js'];
const openHikkoshi = state => {
  let change;
  const saved = state ? { box: { version: 1, years: { 2026: { hikkoshi: state } } } } : {};
  const p = openPage(HIKKOSHI, 'hikkoshi/app.js', saved, doc => { doc.addEventListener = (t, fn) => { change = fn; }; });
  p.set = t => change({ target: Object.assign({ dataset: {} }, t) });
  p.saved = () => { const b = p.store['seido-keisan_box']; return b && Object.values(JSON.parse(b).years)[0].hikkoshi; };
  p.today = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
  return p;
};
test('引越し: 開いた時、14 日後の引越しの残りの件数といちばん近い期限が出て、日付の欄に「例」が付く。端末には保存しない', () => {
  const p = openHikkoshi(), H = p.sb.Hikkoshi;
  const move = new Date(Date.parse(p.today) + 14 * 864e5).toISOString().slice(0, 10);
  const b = H.build({ moveDate: move }, p.today);
  assert.equal(p.$('move-date').value, move);
  assert.deepEqual(p.marks, { 'move-date': true });
  assert.match(face(p), /^例:\u00a0\d+月\d+日・ほかの市区町村への引越し残りの手続き$/);
  assert.equal(p.$('r-big').textContent, String(b.left));
  assert.equal(nextLine(p), 'いちばん近い期限は、' + (+b.next.go.slice(5, 7)) + '月' + (+b.next.go.slice(8)) + '日' + (b.next.id === 'yubin' ? '（目安）' : '') + 'の' + b.next.name + '。');
  assert.equal(p.bar.text, '残りの手続き ' + b.left + '件');
  assert.equal(p.saved(), undefined);
});
test('引越し: 済んだ印だけを付けた時は、例の日付を保存しない。日付を触ると印が消えて保存する。空にすると期限の 1 文は出ない', () => {
  const p = openHikkoshi(), n = +p.$('r-big').textContent;
  p.set({ value: 'tennyu', checked: true, dataset: { done: '1' } });
  assert.equal(+p.$('r-big').textContent, n - 1);
  assert.deepEqual([p.saved().moveDate, p.saved().done], ['', ['tennyu']]);
  assert.deepEqual(p.marks, { 'move-date': true });
  const q = openHikkoshi(p.saved());
  assert.deepEqual([q.marks, face(q), q.$('r-big').textContent], [p.marks, face(p), p.$('r-big').textContent]);
  p.set({ id: 'move-date', value: p.today });
  assert.deepEqual([p.marks, p.saved().moveDate], [{ 'move-date': false }, p.today]);
  assert.ok(!face(p).startsWith('例'));
  p.set({ id: 'move-date', value: '' });
  assert.deepEqual([face(p), nextLine(p), p.$('r-detail').textContent], ['ほかの市区町村への引越し残りの手続き', null, '引越しの日を入力すると、期限が日付で出ます。']);
});
test('引越し: 保存に日付が在る人には、例の印を付けない。1 年より離れた日には年が付く', () => {
  const p = openHikkoshi({ moveDate: '2024-03-01', kind: 'same', has: {}, done: [] });
  assert.deepEqual(p.marks, { 'move-date': false });
  assert.equal(face(p), '2024年3月1日・同じ市区町村の中での引越し残りの手続き');
  assert.deepEqual([nextLine(p), p.$('r-detail').textContent], [null, '期限を過ぎた手続きが 6件ある。']);
});
test('答えが額でない頁（Q-2401）: 語・日付は全角 5 字の幅まで数字と同じ大きさ。全角 8 字まで', () => {
  const { wordLen } = require('../screen-v3.js');
  assert.deepEqual(['加入の対象', '決まらない', '対象外', '予定なし', '12月23日', '標準の時期へ'].map(wordLen), ['w', 'w', 'w', 'w', 'w', 't']);
  assert.match(read('skin-v3.css'), /html \.v3-out \.v3-num\[data-len="w"\]/);
  assert.match(read('hikkoshi/app.js'), /state = l\.state; year = l\.year;\n\s*ex = false;/, 'ファイルから読んだ値は例にしない');
});

test('源泉徴収票: 開いた時、国税庁の記載例 2（支払金額 5,870,000・④ 82,500・⑤ 836,110）の手取り 4,951,390 円が出て、条件の 1 行の頭と 3 つの欄に「例」が付く', () => {
  const p = openPage(GENSEN, 'gensen/app.js', {}, 'save');
  const r = p.sb.Gensen.calc({ shiharai: 5870000, gensen: 82500, shakai: 836110 });
  assert.equal(r.tedori, 4951390);
  assert.equal(face(p), '例:\u00a0年収587万円・源泉徴収8万2,500円・社会保険料83万6,110円なら、1年の手取り（住民税を引く前）');
  assert.equal(p.$('r-big').textContent, '4,951,390');
  assert.equal(nextLine(p), '税と社会保険料で、年 918,610円 引かれている。');
  assert.deepEqual(['g-tax', 'g-shakai', 'g-jumin', 'g-rate'].map(id => p.$(id).textContent), ['82,500円', '836,110円', '入れていない', '84.4%']);
  assert.deepEqual(p.marks, { shiharai: true, gensen: true, shakai: true });
  assert.equal(p.bar.text, '住民税前 4,951,390円');
  assert.equal(draft(p, 'gensen'), undefined);
});
test('源泉徴収票: 1 つ直すと、その印だけ消え、触っていない値は保存しない。住民税の月額を入れると、引いた額になる', () => {
  const p = openPage(GENSEN, 'gensen/app.js', {}, 'save');
  put(p, 'shiharai', '4000000');
  assert.deepEqual(p.marks, { shiharai: false, gensen: true, shakai: true });
  assert.equal(face(p), '一部は例:\u00a0年収400万円・源泉徴収8万2,500円・社会保険料83万6,110円なら、1年の手取り（住民税を引く前）');
  const saved = draft(p, 'gensen');
  assert.equal(saved.shiharai, 4000000);
  assert.ok(!('gensen' in saved) && !('shakai' in saved));
  put(p, 'juminMonth', '20000');
  assert.equal(p.$('r-big').textContent, num(4000000 - 82500 - 836110 - 240000));
  assert.match(face(p), /なら、1年の手取り$/);
  assert.equal(p.$('g-jumin').textContent, '240,000円');
  put(p, 'shiharai', '');
  assert.deepEqual([face(p), p.$('r-big').textContent, nextLine(p), p.bar.text], ['支払金額を入れると計算します', '—', null, '']);
});
test('源泉徴収票: 前の形の保存（全部の欄が在る）は触った値で、空の欄に例を入れない。引かれた額が 0 円なら次の 1 文は無い。全部が空の保存は、例で開く', () => {
  const G = require('../lib/gensen.js'), none = { shiharai: false, gensen: false, shakai: false };
  const p = openPage(GENSEN, 'gensen/app.js', { gensen_draft: G.normalizeInput({ shiharai: 4000000 }) });
  assert.deepEqual(p.marks, none);
  assert.deepEqual([face(p), p.$('r-big').textContent, nextLine(p)], ['年収400万円なら、1年の手取り（住民税を引く前）', '4,000,000', null]);
  assert.deepEqual(openPage(GENSEN, 'gensen/app.js', { gensen_draft: G.normalizeInput({}) }).marks, { shiharai: true, gensen: true, shakai: true });
});
test('v3 の頁: ファイルから読んだ値は、例として扱わない', () => {
  ['juminzei', 'iryohi', 'gensen', 'shienkin', 'ikukyu', 'shobyo', 'kogaku-ryoyohi', 'nenkin-kuriage', 'dattai-ichiji', 'koko-mushoka', 'invoice'].forEach(d => assert.match(read(d + '/app.js'), /state = res\.data;\r?\n\s*ex = \{\};/, d));
});

const dayStr = n => { const t = new Date(); t.setDate(t.getDate() + n); return t.getFullYear() + '-' + pad2(t.getMonth() + 1) + '-' + pad2(t.getDate()); };
test('傷病手当金: 開いた時、標準報酬月額 30 万・開いた日までの 33 日の休み（支給 30 日）の答えが出て、条件の 1 行の頭と 3 つの欄に「例」が付く。端末には保存しない', () => {
  const p = openPage(SHOBYO, 'shobyo/app.js', {}, 'save');
  const r = p.sb.Shobyo.calc({ hyojun: 300000, from: dayStr(-32), to: dayStr(0) }, dayStr(0));
  assert.deepEqual([r.daily, r.paidDays, r.total], [6667, 30, 200010]);
  assert.equal(p.$('r-big').textContent, num(r.total));
  assert.match(face(p), /^例:\u00a0.+〜\d+月\d+日の休み・標準報酬月額30万円なら、傷病手当金、合計$/);
  assert.equal(nextLine(p), '1日あたり\u00a06,667円。');
  assert.deepEqual([p.$('s-days').textContent, p.$('s-month').hidden], ['30日', true]);   // 大きい数字と同じ 30 日分は出さない
  assert.deepEqual(p.marks, { hyojun: true, from: true, to: true });
  assert.equal(p.bar.text, '傷病手当金 200,010円');
  assert.equal(draft(p, 'shobyo'), undefined);
});
test('傷病手当金: 1 つ直すと、その印だけ消え、触っていない値は保存しない。片方の日だけ触った時は、もう片方の例が同じ長さで付いてくる', () => {
  const p = openPage(SHOBYO, 'shobyo/app.js', {}, 'save');
  put(p, 'from', '2025-12-10', 'date');
  assert.deepEqual(p.marks, { hyojun: true, from: false, to: true });
  assert.match(face(p), /^一部は例:\u00a0.*12月10日〜.*1月11日の休み/);
  assert.equal(p.$('r-big').textContent, '200,010');
  const saved = draft(p, 'shobyo');
  assert.equal(saved.from, '2025-12-10');
  assert.ok(!('to' in saved) && !('hyojun' in saved));
  const q = openPage(SHOBYO, 'shobyo/app.js', { shobyo_draft: saved });
  assert.deepEqual([q.marks, face(q), q.$('r-big').textContent], [p.marks, face(p), p.$('r-big').textContent]);
  put(p, 'hyojun', '');
  assert.deepEqual([face(p), p.$('r-big').textContent, nextLine(p), p.bar.text], ['標準報酬月額を入れると計算します', '—', null, '']);
});
const oldShobyo = o => ({ shobyo_draft: require('../lib/shobyo.js').normalizeInput(o) });
test('傷病手当金: 前の形の保存（全部の欄が在る）は触った値で、空の日付に例を入れない。全部が空の保存は、例で開く', () => {
  assert.deepEqual(openPage(SHOBYO, 'shobyo/app.js', oldShobyo({ hyojun: 200000 })).marks, { hyojun: false, from: false, to: false });
  assert.deepEqual(openPage(SHOBYO, 'shobyo/app.js', oldShobyo({})).marks, { hyojun: true, from: true, to: true });
});
test('傷病手当金（Q-2198）: 最後の日が空の間は、30 日分の額と休み続けた時の最後の日が出る（36 万・6 か月・2026-05-01 → 213,390 円・2027 年 11 月 3 日）', () => {
  const p = openPage(SHOBYO, 'shobyo/app.js', oldShobyo({ hyojun: 360000, months: 6, from: '2026-05-01' }));
  assert.equal(p.$('r-lead').textContent, '傷病手当金、30日分');
  assert.equal(p.$('r-big').textContent, '213,390');
  assert.equal(nextLine(p), '1日あたり\u00a07,113円。');
  assert.equal(p.$('s-end').textContent, '2027年11月3日');
  assert.equal(p.bar.text, '傷病手当金 213,390円（30日分）');
});
test('傷病手当金: 入れた額が等級の額でない時は、条件の行の額に「（等級）」が付く。30 日分は、答えと違う日数の時だけ内訳に出る', () => {
  const at = o => openPage(SHOBYO, 'shobyo/app.js', oldShobyo({ from: '2026-11-02', to: '2027-01-15', ...o }));
  assert.match(face(at({ hyojun: 420000 })), /・標準報酬月額41万円（等級）なら、/);
  assert.match(face(at({ hyojun: 410000 })), /・標準報酬月額41万円なら、/);
  assert.deepEqual([at({ hyojun: 410000 }).$('s-month').hidden, at({ hyojun: 410000 }).$('s-month').textContent], [false, '273,390円']);
});
test('傷病手当金（Q-2198）: 休み始めた日が空なら、最後の日は出さず 30 日分だけ', () => {
  const p = openPage(SHOBYO, 'shobyo/app.js', oldShobyo({ hyojun: 300000 }));
  assert.deepEqual([face(p), p.$('r-big').textContent, p.$('rows').hidden], ['標準報酬月額30万円なら、傷病手当金、30日分', '200,010', true]);
});
test('傷病手当金の次の 1 文: 給与が出た日は差額。給与のほうが多い時・待期のうちは置かない', () => {
  const at = o => openPage(SHOBYO, 'shobyo/app.js', oldShobyo({ hyojun: 300000, from: '2026-05-01', to: '2026-05-31', ...o }));
  assert.equal(nextLine(at({ kyuyo: 3000 })), '1日あたり\u00a03,667円。');
  assert.equal(at({ kyuyo: 3000 }).$('r-detail').textContent, '休んだ日の給与を引いた差額。');
  assert.equal(nextLine(at({ kyuyo: 9000 })), null);
  assert.equal(nextLine(at({ to: '2026-05-02' })), null);
  assert.equal(at({ to: '2026-05-02' }).$('r-detail').textContent, '待期の3日のうちなので、支給はありません。');
});

test('住民税（Q-2288）: 所得金額調整控除の問いは、850 万円を超え、入れた家族で分からないときだけ出る', () => {
  const open = (o) => openPage(JUMIN, 'juminzei/app.js', { juminzei_draft: { shakai: 1386102, city: { kyuchi: 1, chosen: true }, ...o } });
  for (const [o, hidden, big] of [
    [{ income: 8500000 }, true], [{ income: 10000000 }, false], [{ income: 10000000, choseiFamily: true }, false],
    [{ income: 10000000, relatives: [{ age: 'u16' }] }, true, '610,700'], [{ income: 8970000, relatives: [{ age: 'u16' }] }, true, '518,000'],
  ]) {
    const p = open(o);
    assert.equal(p.$('chosei-field').hidden, hidden, JSON.stringify(o));
    if (big) assert.equal(p.$('r-big').textContent, big);
  }
  assert.equal(openPage(JUMIN, 'juminzei/app.js', {}).$('chosei-field').hidden, true);
});

// --- 住民税の答えの下の送り（yorozu-plans Q-2321） ---
const jumin = (o) => openPage(JUMIN, 'juminzei/app.js', { juminzei_draft: { city: { kyuchi: 1, chosen: true }, ...o } });
const nextOf = (p) => ['to-shaho', 'to-haigusha', 'to-nenmatsu'].map((id) => !p.$(id).hidden);

test('住民税の送り: 配偶者（特別）控除の対象になる給与までは社会保険と配偶者の側の 2 つ、超えると本人の所得税の 1 つ。例・寡婦とひとり親も', () => {
  const p = jumin({ income: 1200000 });
  const J = p.sb.Juminzei, V = p.sb.JuminzeiValues, max = V.nendo[V.CURRENT].haigushaTokubetsuMax;
  const line = J.incomeLine(max, V.CURRENT);
  assert.deepEqual(nextOf(p), [true, true, false]);
  assert.deepEqual(nextOf(jumin({ income: line })), [true, true, false]);
  assert.deepEqual(nextOf(jumin({ income: line + 4000 })), [false, false, true]);
  assert.deepEqual(nextOf(jumin({ income: 1200000, self: { kafu: 'hitorioya' } })), [true, false, true]);
  assert.deepEqual(nextOf(jumin({ income: 0, self: { seikatsuhogo: true } })), [false, false, true]);
  assert.deepEqual(nextOf(openPage(JUMIN, 'juminzei/app.js')), [false, false, true]);
});

test('住民税の送り: 額は URL に無く、押した時に今の入力が保存される', () => {
  const html = read('juminzei/index.html');
  assert.match(html, /id="to-shaho" hidden>[^<]*<a href="\.\.\/\.\.\/shaho-check\/#juminzei">/);
  assert.match(html, /id="to-haigusha" hidden>[^<]*<a href="\.\.\/nenmatsu\/#juminzei">/);
  assert.ok(!/href\s*=[^=]/.test(read('juminzei/app.js').replace(/a\.href = URL\.createObjectURL/g, '')), '画面の js が送りの href を書き換えない');
  const p = openPage(JUMIN, 'juminzei/app.js');
  p.$('form').fire('input', { target: { dataset: { k: 'income' }, type: 'number', value: '1200000', id: 'income' } });
  assert.equal(p.store['seido-keisan_juminzei_draft'], undefined);
  p.$('to-haigusha').fire('click', {});
  assert.equal(JSON.parse(p.store['seido-keisan_juminzei_draft']).income, 1200000);
});

test('年末調整: 住民税から来ると、開いた時点で、その給与の配偶者の控除の額が出る（保存はまだ書かない）', () => {
  const p = openPage(NENMATSU, 'nenmatsu/app.js', { juminzei_draft: { income: 1200000 } }, undefined, '#juminzei');
  const N = p.sb.Nenmatsu, V = p.sb.TaxValues;
  const r = N.calc(N.normalizeInput({ income: 5000000, withheld: 120000, shakai: 720000, spouse: { has: true, amount: 1200000 } }), V.CURRENT, { chosei: 'auto' });
  assert.deepEqual(answer(p), ['例:\u00a0給与500万円・源泉徴収12万円・社会保険料72万円・ほか\u00a01\u00a0項目なら、戻る見込み', r.diff.toLocaleString('ja-JP')]);
  assert.equal(r.steps.find((s) => s.key === 'haigusha').amount, 380000);
  assert.equal(p.$('r-haigusha').textContent, '配偶者の給与 120万円 → 配偶者控除 380,000円');
  assert.equal(p.$('r-haigusha').hidden, false);
  assert.equal(p.$('relay').hidden, true);
  assert.equal(p.store['seido-keisan_nenmatsu_draft'], undefined);
  // 自分（配偶者の側）の給与を入れると例が消え、持ってきた配偶者の給与のまま計算する
  p.$('form').fire('input', { target: { dataset: { k: 'income' }, type: 'number', value: '12000000', id: 'income', closest: () => null } });
  assert.equal(p.$('r-haigusha').textContent, '配偶者の給与 120万円 → 配偶者控除 0円');
});

test('年末調整: 自分の入力の保存が在る時は書き換えず、入れるボタンを出す。押すと入る', () => {
  const mine = { income: 6000000, withheld: 150000, shakai: 900000, spouse: { has: true, amount: 900000 } };
  const p = openPage(NENMATSU, 'nenmatsu/app.js', { nenmatsu_draft: mine, juminzei_draft: { income: 1700000 } }, undefined, '#juminzei');
  const plain = openPage(NENMATSU, 'nenmatsu/app.js', { nenmatsu_draft: mine });
  assert.equal(p.$('r-big').textContent, plain.$('r-big').textContent);
  assert.equal(p.$('r-haigusha').hidden, true);
  assert.equal(p.$('relay').hidden, false);
  assert.equal(p.$('relay-use').textContent, '配偶者の給与を、住民税の計算で入れた 170万円 にする');
  assert.deepEqual(JSON.parse(p.store['seido-keisan_nenmatsu_draft']), mine);
  p.$('relay-use').fire('click', {});
  assert.equal(p.$('relay').hidden, true);
  assert.match(p.$('r-haigusha').textContent, /^配偶者の給与 170万円 → 配偶者特別控除 [\d,]+円$/);
});

test('年末調整: 印が無い・住民税の保存が無い時は、ふつうの例で開く', () => {
  [[{ juminzei_draft: { income: 1200000 } }, ''], [{}, '#juminzei'], [{ juminzei_draft: { income: 0 } }, '#juminzei']].forEach(([saved, hash]) => {
    const p = openPage(NENMATSU, 'nenmatsu/app.js', saved, undefined, hash);
    assert.equal(p.$('r-big').textContent, '28,200');
    assert.equal(p.$('r-haigusha').hidden, true);
    assert.equal(p.$('relay').hidden, true);
  });
});

test('住民税: 配偶者の収入を入れると、2 人とも非課税かが出る。無い・0 円の時は出ない。扶養親族がいれば数え方が付く（Q-2320）', () => {
  const sp = (amount) => ({ has: true, incomeType: 'kyuyo', amount });
  assert.equal(jumin({ income: 1150000 }).$('setai').hidden, true);
  assert.equal(jumin({ income: 1150000, spouse: sp(0) }).$('setai').hidden, true);
  assert.equal(openPage(JUMIN, 'juminzei/app.js').$('setai').hidden, true);
  const tag = (o) => { const p = jumin(o); assert.equal(p.$('setai').hidden, false); return [p.$('setai-tag').textContent, p.$('setai-note').textContent]; };
  assert.deepEqual(tag({ income: 1150000, spouse: sp(1300000) }), ['2人とも非課税', '']);
  assert.deepEqual(tag({ income: 1150000, spouse: sp(3000000) }), ['配偶者が課税', '']);
  assert.deepEqual(tag({ income: 1800000, spouse: sp(1000000) }), ['本人が課税', '']);
  assert.deepEqual(tag({ income: 1800000, spouse: sp(1300000) }), ['2人とも課税', '']);
  assert.deepEqual(tag({ income: 2000000, spouse: sp(1000000), relatives: [{ age: 'u16' }, { age: 'u16' }] }), ['2人とも非課税', '扶養親族 2人は、本人の扶養として数えた場合']);
  // 級地を選んでいない間: 本人 160 万（所得 86 万）は 1 級地 101 万・2 級地 91.9 万の内、3 級地 82.8 万の外
  assert.deepEqual(tag({ income: 1600000, spouse: sp(1000000), city: { kyuchi: '' } }), ['級地による', '']);
});

test('住民税: 扶養親族を夫婦で分けると 2 人とも非課税になる時だけ、その分け方が 1 行出る（D1957）', () => {
  const kid = { age: 'u16' }, sp = (amount) => ({ has: true, incomeType: 'kyuyo', amount });
  const line = (o) => { const p = jumin(o); return p.$('setai-split').hidden ? '' : p.$('setai-split').textContent; };
  assert.equal(line({ income: 2000000, spouse: sp(1300000), relatives: [kid, kid] }), '扶養親族を本人 1人・配偶者 1人に分けると、2人とも非課税（本人の給与 2,100,000円以下の間）');
  assert.equal(line({ income: 1150000, spouse: sp(1300000), relatives: [kid, kid] }), '');   // もう 2 人とも非課税
  assert.equal(line({ income: 2000000, spouse: sp(3000000), relatives: [kid, kid] }), '');   // 分けても変わらない
  assert.equal(line({ income: 2000000, spouse: sp(1300000) }), '');
  // 級地を選んでいない間: 当たる級地だけを頭に付ける（本人 132 万 は 2 級地の 123.4 万より上）
  assert.equal(line({ income: 2000000, spouse: sp(1300000), relatives: [kid, kid], city: { kyuchi: '' } }), '1級地では、扶養親族を本人 1人・配偶者 1人に分けると、2人とも非課税（本人の給与 2,100,000円以下の間）');
});

test('住民税: 配偶者の収入に 0 と入れると箱が出て、開き直しても残る。空なら出ない。印の無い保存は今までどおり（D1957）', () => {
  const p = jumin({ income: 1150000, spouse: { has: true, amount: 0 } });
  assert.equal(p.$('setai').hidden, true);
  const type = (v) => p.$('form').fire('input', { target: { dataset: { k: 'spouse.amount' }, type: 'number', value: v, id: 'sp-amount' } });
  type('0');
  assert.equal(p.$('setai').hidden, false);
  assert.equal(p.$('setai-tag').textContent, '2人とも非課税');
  p.$('to-shaho').fire('click', {});
  const saved = JSON.parse(p.store['seido-keisan_juminzei_draft']);
  assert.equal(saved.spouse.zero, true);
  const again = openPage(JUMIN, 'juminzei/app.js', { juminzei_draft: saved });
  assert.equal(again.$('setai').hidden, false);
  assert.equal(again.$('sp-amount').value, '0');
  type('');
  assert.equal(p.$('setai').hidden, true);
  p.$('to-shaho').fire('click', {});
  assert.equal('zero' in JSON.parse(p.store['seido-keisan_juminzei_draft']).spouse, false);
});

// 年末調整（v3 の頁）: 例のままの値の印と保存（D2024）、次の 1 文（D2023）
const KEY = 'seido-keisan_nenmatsu_draft';
const typed = (p, k, value) => p.$('form').fire('input', { target: { dataset: { k }, type: 'number', value, id: k, closest: () => null } });
test('年末調整の例: 開いた時は 3 つとも印。1 つ直すと、その印だけ消え、触っていない値は保存しない。次に開いても例のまま', () => {
  const p = openPage(NENMATSU, 'nenmatsu/app.js', {}, 'save');
  assert.deepEqual(p.marks, { income: true, withheld: true, shakai: true });
  typed(p, 'income', '6200000');
  assert.deepEqual(p.marks, { income: false, withheld: true, shakai: true });
  assert.equal(p.$('r-cond').textContent, '一部は例:\u00a0給与620万円・源泉徴収12万円・社会保険料72万円なら、');
  const saved = JSON.parse(p.store[KEY]);
  assert.equal(saved.income, 6200000);
  assert.ok(!('withheld' in saved) && !('shakai' in saved));
  const q = openPage(NENMATSU, 'nenmatsu/app.js', { nenmatsu_draft: saved });
  assert.deepEqual(q.marks, { income: false, withheld: true, shakai: true });
  assert.deepEqual(answer(q), answer(p));
});
test('年末調整の例: 例と同じ値を打っても、触った値になる', () => {
  const p = openPage(NENMATSU, 'nenmatsu/app.js', {}, 'save');
  typed(p, 'income', '5000000');
  assert.equal(p.marks.income, false);
  assert.equal(JSON.parse(p.store[KEY]).income, 5000000);
});
test('年末調整の例: 前の形の保存（全部の欄が在る）は、例と同じ値も 0 も、触った値として読む', () => {
  const old = (o) => ({ income: 5000000, withheld: 120000, shakai: 720000, shokibo: 0, seimei: { newIppan: 0, oldIppan: 0, kaigo: 0, newNenkin: 0, oldNenkin: 0 }, jishin: { jishin: 0, oldLong: 0 }, relatives: [], jutaku: 0, choseiFamily: false, ...o });
  const none = { income: false, withheld: false, shakai: false };
  const p = openPage(NENMATSU, 'nenmatsu/app.js', { nenmatsu_draft: old() }, 'save');
  assert.deepEqual(p.marks, none);
  assert.equal(p.$('r-cond').textContent, '給与500万円・源泉徴収12万円・社会保険料72万円なら、');
  typed(p, 'income', '5100000');
  assert.deepEqual([JSON.parse(p.store[KEY]).withheld, JSON.parse(p.store[KEY]).shakai], [120000, 720000]);
  const z = openPage(NENMATSU, 'nenmatsu/app.js', { nenmatsu_draft: old({ income: 0, withheld: 0, shakai: 0 }) });
  assert.deepEqual(z.marks, none);
  assert.deepEqual(answer(z), ['給与の収入を入れると計算します', '—']);
});
test('年末調整の次の 1 文: 生命保険料 → iDeCo の順に、入れた時の差を同じ関数で出す。両方在れば・差が 0 円なら置かない', () => {
  const line = (d) => { const p = openPage(NENMATSU, 'nenmatsu/app.js', { nenmatsu_draft: { withheld: 0, shakai: 720000, income: 5000000, ...d } }); return p.$('next').hidden ? null : ['next-if', 'next-pre', 'next-yen', 'next-post'].map((id) => p.$(id).textContent).join(''); };
  const p = openPage(NENMATSU, 'nenmatsu/app.js'), N = p.sb.Nenmatsu, V = p.sb.TaxValues;
  const diff = (d) => N.calc(N.normalizeInput({ income: 5000000, shakai: 720000, ...d }), V.CURRENT, { chosei: 'auto' }).diff;
  const w = { withheld: 120000 }, life = { seimei: { newIppan: 80000 } };
  assert.equal(line(w), `生命保険料が年8万円あると、戻る額が ${yen(diff({ ...w, ...life }) - diff(w))} 増える。`);
  assert.equal(line({ ...w, seimei: { kaigo: 1000 } }), `iDeCo が年12万円あると、戻る額が ${yen(diff({ ...w, seimei: { kaigo: 1000 }, shokibo: 120000 }) - diff({ ...w, seimei: { kaigo: 1000 } }))} 増える。`);
  assert.equal(line({ ...w, ...life, shokibo: 1000 }), null);
  assert.equal(line({ withheld: 80000 }), `生命保険料が年8万円あると、足りない額が ${yen(diff({ withheld: 80000, ...life }) - diff({ withheld: 80000 }))} 減る。`);
  assert.equal(line({ withheld: 90000 }), `生命保険料が年8万円あると、足りない額がなくなり、${yen(diff({ withheld: 90000, ...life }))} 戻る。`);
  assert.equal(line({ withheld: 91800 - (diff({ ...w, ...life }) - diff(w)) }), '生命保険料が年8万円あると、足りない額がなくなる。');
  assert.equal(line({ withheld: 91800 }), `生命保険料が年8万円あると、${yen(diff({ withheld: 91800, ...life }))} 戻る。`);
  assert.equal(line({ income: 1000000, shakai: 0, withheld: 5000 }), null, '税が 0 円で差が無い');
  assert.equal(line({}), null, '源泉徴収が空で、戻る・足りないが出ない');
});

test('年末調整: 足りない時の 1 行は、狭い幅では「内訳」の中に出す（面の側は .v3-wide）。源泉徴収が空の時の案内は面に残る', () => {
  const at = d => { const p = openPage(NENMATSU, 'nenmatsu/app.js', { nenmatsu_draft: { income: 5000000, shakai: 720000, ...d } }); return [p.$('r-detail').className, p.$('r-detail').hidden, p.$('r-cut').hidden, p.$('r-cut').textContent]; };
  assert.deepEqual(at({ withheld: 90000 }), ['v3-wide', false, false, '12月の給与などから差し引かれます。']);
  assert.deepEqual(at({ withheld: 120000 }), ['', true, true, '']);
  assert.deepEqual(at({ withheld: 0 }), ['', false, true, '']);
  assert.match(read('nenmatsu/index.html'), /<summary>内訳<\/summary>\s*<p class="v3-narrow" id="r-cut" hidden><\/p>/);
  const css = read('skin-v3.css');
  assert.match(css, /html \.v3-live > \.v3-wide \{ display: none; \}/);
  assert.match(css, /\.v3-rows > \.v3-narrow \{ display: none; \}/);
});

test('年末調整の「途中の計算」: 触っていない欄は「例の金額」、触った欄は「入力した金額」', () => {
  const rules = saved => { const made = []; openPage(NENMATSU, 'nenmatsu/app.js', saved, doc => { const make = doc.createElement; doc.createElement = () => { const e = make(); made.push(e); return e; }; });
    return made.filter(e => e.className === 'rule' && /^(例の|入力した)金額/.test(e.textContent)).map(e => e.textContent); };
  const jutaku = '入力した金額（証明書・申告書の金額）';
  assert.deepEqual(rules(), ['例の金額', '例の金額（全額）', '入力した金額（全額）', jutaku, '例の金額']);
  assert.deepEqual(rules({ nenmatsu_draft: { income: 5000000 } }), ['入力した金額', '例の金額（全額）', '入力した金額（全額）', jutaku, '例の金額']);
  assert.deepEqual(rules({ nenmatsu_draft: { income: 5000000, withheld: 120000, shakai: 720000 } }), ['入力した金額', '入力した金額（全額）', '入力した金額（全額）', jutaku, '入力した金額']);
});

// --- 判定の直し（Q-2400） ---
test('v3 の頁: 「→」のリンクが無い。畳みの見出しは、折る所を持つ', () => {
  ['nenmatsu', 'juminzei', 'iryohi', 'gensen', 'shienkin', 'ikukyu', 'shobyo', 'kogaku-ryoyohi', 'nenkin-kuriage', 'dattai-ichiji', 'koko-mushoka', 'invoice', 'hikkoshi', 'yobosesshu'].forEach(d => assert.doesNotMatch(read(d + '/index.html'), /→\s*<a |<a [^>]*>[^<]*→/, d));
  assert.match(read('skin-v3.css'), /\.v3-opt\.about-tool > summary \{ word-break: keep-all; \}/);
});
test('住民税: 給与 2,000 万円を超えた時の注意は 1 文', () => {
  const made = [];
  const p = openPage(JUMIN, 'juminzei/app.js', { juminzei_draft: { income: 25000000, shakai: 0 } }, doc => { const make = doc.createElement; doc.createElement = () => { const e = make(); made.push(e); return e; }; });
  assert.equal(p.$('msgs').hidden, false);
  assert.deepEqual(made.map(e => e.textContent).filter(t => /年末調整の対象外/.test(t)), ['給与2,000万円超は年末調整の対象外で、確定申告の内容によって税額が変わります。']);
  assert.ok(made.some(e => /収入\u00a0−\u00a0195万円/.test(e.textContent)), '式は途中で折れない');
});
test('支援金: 明細と 1 円ずれる注意は「途中の計算」の中。円未満が無い時・任意継続は出ない', () => {
  const at = d => { const made = []; const p = openPage(SHIENKIN, 'shienkin/app.js', { shienkin_draft: d }, doc => { const make = doc.createElement; doc.createElement = t => { const e = make(); e.tag = t; made.push(e); return e; }; }); return made.filter(e => /1円ずれる/.test(e.textContent)).map(e => e.tag); };
  assert.deepEqual([at({ amount: 98000 }), at({ amount: 300000 }), at({ kind: 'ninkei', mode: 'hyojun', amount: 142000 })], [['p'], [], []]);
});

// 幅 375 で横にはみ出さない（Q-2469）。面の内訳の額（.v3-rows dd）は折らない決まりなので、長い括弧を額に続けない。表の「前の額 → 後の額」は → の前で折れる
test('高額療養費: 70歳以上の外来の年間上限は、内訳の名前の次の行に出る。70歳未満では出さない', () => {
  let p = openPage(KOGAKU, 'kogaku-ryoyohi/app.js', { kogaku_draft: { plan: 'kouki', period: 'r8', cat: 'e', rows: [{ age: 'o70', place: 'out', rate: 0.1, paid: 40000 }] } });
  assert.deepEqual([p.$('t-year').textContent, p.$('t-year-gairai').textContent, p.$('t-year-gairai').hidden], ['530,000円', '70歳以上の外来は216,000円', false]);
  p = openPage(KOGAKU, 'kogaku-ryoyohi/app.js', { kogaku_draft: { period: 'r8', cat: 'e', rows: [{ age: 'u70', place: 'in', rate: 0.3, cost: 1000000 }] } });
  assert.deepEqual([p.$('t-year').textContent, p.$('t-year-gairai').hidden], ['530,000円', true]);
});

test('支援金の「途中の計算」・住民税の級地の表: 額の途中では折らず、折ってよい所を持つ', () => {
  const css = read;
  assert.match(css('shienkin/shienkin.css'), /#steps td \{ white-space: normal; word-break: keep-all; \}/);
  assert.doesNotMatch(css('shienkin/app.js'), / → '/, '→ と後の額は離さない');
  assert.match(css('juminzei/juminzei.css'), /#kyuchi-split :is\(thead th, td\) \{ white-space: normal; word-break: keep-all; \}/);
  assert.match(css('juminzei/app.js'), /\\u200b以下/);
});

// 条件の 1 行の「・ほか N 項目」（D2119）
const others = p => (p.$('r-cond').textContent.match(/・ほか\u00a0(\d+)\u00a0項目/) || [0, 0])[1] * 1;
test('年末調整: 配偶者の給与を足して還付が変わると、条件の行に「・ほか 1 項目」（給与 420 万円: 30,200 円 → 49,600 円）', () => {
  const p = openPage(NENMATSU, 'nenmatsu/app.js', { nenmatsu_draft: { income: 4200000, withheld: 95000, shakai: 610000 } });
  assert.deepEqual(answer(p), ['給与420万円・源泉徴収9万5,000円・社会保険料61万円なら、戻る見込み', '30,200']);
  const q = openPage(NENMATSU, 'nenmatsu/app.js', { nenmatsu_draft: { income: 4200000, withheld: 95000, shakai: 610000, spouse: { has: true, amount: 1300000 } } });
  assert.deepEqual(answer(q), ['給与420万円・源泉徴収9万5,000円・社会保険料61万円・ほか\u00a01\u00a0項目なら、戻る見込み', '49,600']);
  const more = o => others(openPage(NENMATSU, 'nenmatsu/app.js', { nenmatsu_draft: Object.assign({ income: 4200000, withheld: 95000, shakai: 610000 }, o) }));
  assert.equal(more({ spouse: { has: true, amount: 9000000 } }), 0, '入れても還付が変わらない');
  assert.equal(more({ shokibo: 240000, spouse: { has: true, amount: 1300000 } }), 2);
});

test('住民税: iDeCo を入れると「・ほか 1 項目」。級地は、選んだ時に面が 1 つの額に決まる分だけ数える', () => {
  const open = o => openPage(JUMIN, 'juminzei/app.js', { juminzei_draft: Object.assign({ income: 4200000, shakai: 610000 }, o) });
  assert.equal(others(open({})), 0);
  assert.equal(others(open({ shokibo: 240000 })), 1);
  assert.match(face(open({ shokibo: 240000 })), /^給与420万円・社会保険料61万円・ほか\u00a01\u00a0項目なら、/);
  assert.equal(others(open({ shokibo: 240000, self: { shogai: 'ippan' } })), 2);
});

test('ほかの計算のページ: 条件の行に名前の出ない欄で答えが変わる時だけ、「・ほか N 項目」', () => {
  const at = (libs, app, name, base) => (o, mode) => others(openPage(libs, app, { [name + '_draft']: Object.assign({}, base, o) }, mode));
  const koko = at(KOKO, 'koko-mushoka/app.js', 'koko', { setchi: 'shiritsu', fee: 600000, pref: '大阪府' });
  assert.deepEqual([koko({}), koko({ nyugaku: 250000 }), koko({ osakaSuishin: false })], [0, 0, 1]);
  const inv = at(INVOICE, 'invoice/app.js', 'invoice', { uri: 7700000, shiire: 3300000 });
  assert.equal(inv({}), 0);
  const kuri = at(KURIAGE, 'nenkin-kuriage/app.js', 'kuriage', { birth: '1965-04-10', kiso: 800000, kosei: 1200000, start: '70-0' });
  assert.equal(kuri({}), 0);
  const da = at(DATTAI, 'dattai-ichiji/app.js', 'dattai', { ep: { months: 36, last: '2026-06', salary: 200000 } });
  assert.deepEqual([da({}, 'ja'), da({ ep: { months: 36, last: '2026-06', salary: 200000, bonus: 400000, bonusCount: 3 } }, 'ja')], [0, 1]);
  const iryo = at(IRYOHI, 'iryohi/app.js', 'iryohi', IRYO_ONE);
  assert.deepEqual([iryo({}), iryo({ self: 20000 })], [0, 0], 'セルフメディケーション税制は、医療費控除より少ない間は面を変えない');
});

// 幅 320 で横にはみ出さない（Q-2488）。画面での実測は scrollWidth。ここは、その形が外れていないかだけを見る
test('幅 320: 途中の計算の名前の列は残りの幅まで縮む。級地の表と支援金の見込みは、名前を上の段に置く', () => {
  assert.match(read('skin-v3.css'), /\.v3-rest #steps th \{ overflow-wrap: anywhere; \}/);
  for (const [css, id, n, w] of [['juminzei/juminzei.css', 'kyuchi-split', 2, 559], ['shienkin/shienkin.css', 'mikomi', 3, 359]]) {
    const at = read(css).split(`@media screen and (max-width: ${w}px) {`)[1] || '';
    assert.ok(at.includes(`#${id} tr { display: grid; grid-template-columns: repeat(${n}, minmax(0, 1fr));`), id);
    assert.ok(at.includes(`#${id} tr > :first-child { grid-column: 1 / -1;`), id);
    assert.doesNotMatch(at, /font-size/, '字を小さくして収めない');
  }
});

test('狭い幅: 額が 3 列の表（住民税の内訳、年度の比べ）は、上の段に名前と最後の列、下の段に 2 つの額', () => {
  const at = read('skin-v3.css').split('@media screen and (max-width: 559px) {')[1].split(/\r?\n\}/)[0];
  assert.match(at, /:is\(#breakdown, #cmp\) tr \{ display: grid; grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
  assert.match(at, /tr > :is\(:first-child, :nth-child\(4\)\) \{ grid-row: 1;/);
  assert.doesNotMatch(at, /font-size/, '字を小さくして収めない');
  for (const [p, id] of [['juminzei', 'breakdown'], ['juminzei', 'cmp'], ['nenmatsu', 'cmp']]) {
    const head = read(p + '/index.html').split(`id="${id}">`)[1].split('</thead>')[0];
    assert.equal(head.match(/<th /g).length, 4, p + '#' + id + ' の列が 4 つでないと、段の組が合わない');
  }
});

test('幅 320: 比べの表と税の内訳の表は、横に送る枠の中', () => {
  for (const d of fs.readdirSync(path.join(__dirname, '..')).filter(x => fs.existsSync(path.join(__dirname, '..', x, 'index.html')))) {
    const html = read(d + '/index.html');
    if (!html.includes('skin-v3.css')) continue;
    for (const m of html.matchAll(/<table class="cmp" id="(breakdown|cmp|futari-table)">/g)) {
      assert.match(html.slice(0, m.index), /<div class="table-wrap" tabindex="0">\s*$/, d + '#' + m[1]);
    }
  }
});
