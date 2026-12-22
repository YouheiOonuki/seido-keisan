'use strict';
// 個人年金保険料控除の計算（/seido-keisan/nenmatsu/kojin-nenkin/。yorozu-plans Q-2117）の決まり
// (1) 画面は値も式も持たない: 控除額は lib/hoken.js の calc（新契約 d・旧契約 e。値は lib/tax2026.js の令和8年分 seimei と lib/juminzei-values.js の令和9年度 seimei）。保存しない・送らない
// (2) 開いた時は欄が空で、結果は例の値（新契約 8 万円）の lib の答え。値を替えると、lib の結果になる。空に戻すと —（Q-2185）
// (3) 新だけ・旧だけ・両方・上限を越える額の 4 通りの期待値は、lib の式から手で出した数
// (4) title・h1 に「個人年金保険料控除」。使い方の頁の FAQ と JSON-LD が同じ字。最終確認日は lib/hoken.js の CHECKED
// (5) sitemap に画面と使い方の頁（保険料控除の 2 枚・入口は変えない）
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const H = require('../lib/hoken.js');
const TAX = require('../lib/tax2026.js');
const JV = require('../lib/juminzei-values.js');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const html = read('nenmatsu/kojin-nenkin/index.html');
const guide = read('nenmatsu/kojin-nenkin/guide.html');
const appSrc = read('nenmatsu/kojin-nenkin/app.js');
const yen = (n) => n.toLocaleString('en-US') + '円';
const text = (h) => h.replace(/<[^>]+>/g, '');

function openPage() {
  const els = {};
  const valueOf = (id) => { const tag = html.match(new RegExp(`<input[^>]*id="${id}"[^>]*>`)); const v = tag && tag[0].match(/ value="([^"]*)"/); return v ? v[1] : ''; };
  const el = (id) => els[id] || (els[id] = { id, textContent: '', value: valueOf(id), listeners: {}, classList: { add() {} },
    addEventListener(t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); } });
  const sb = { document: { getElementById: el }, console };
  sb.window = sb;
  vm.createContext(sb);
  ['lib/tax2026.js', 'lib/nenmatsu.js', 'lib/juminzei-values.js', 'lib/juminzei.js', 'lib/hoken.js'].forEach((f) => vm.runInContext(read(f), sb, { filename: f }));
  const srcs = [...html.matchAll(/<script src="\.\.\/\.\.\/(lib\/[^"]+)"><\/script>/g)].map((m) => m[1]);
  assert.deepEqual(srcs, ['lib/tax2026.js', 'lib/nenmatsu.js', 'lib/juminzei-values.js', 'lib/juminzei.js', 'lib/hoken.js']);
  vm.runInContext(appSrc, sb, { filename: 'nenmatsu/kojin-nenkin/app.js' });
  const set = (vals) => { Object.keys(vals).forEach((k) => { el(k).value = vals[k]; }); el('form').listeners.input.forEach((fn) => fn({})); };
  return { $: el, set };
}

test('画面は値も式も持たず、保存しない・送らない', () => {
  const code = appSrc.replace(/\/\/.*$/gm, '');
  assert.match(code, /H\.calc\(/);
  assert.doesNotMatch(code, /40000|50000|28000|35000|0\.5\b|0\.25\b|Math\.ceil/);
  assert.doesNotMatch(code, /localStorage|sessionStorage|indexedDB|document\.cookie|history\.(push|replace)State|location\.(hash|search|href)\s*=|fetch\(|XMLHttpRequest|sendBeacon/);
  assert.doesNotMatch(html, /reset-storage\.js|data-reset-storage/);
  assert.match(html, /<form id="form" autocomplete="off" onsubmit="return false">/);
});

test('欄は新契約・旧契約の 2 つ。どちらも既定は空（placeholder 0）で、折りたたみに入れない', () => {
  for (const id of ['shin', 'kyu']) {
    const tag = html.match(new RegExp(`<input[^>]*id="${id}"[^>]*>`))[0];
    assert.match(tag, /placeholder="0"/);
    assert.doesNotMatch(tag, / value=/);
  }
  assert.doesNotMatch(html.slice(html.indexOf('<form'), html.indexOf('</form>')), /<details/);
});

test('開いた時は欄が空で、結果は例の値（新契約 8 万円）を lib に渡した答え。入れたら例は消え、空に戻すと —（Q-2185）', () => {
  const p = openPage();
  const r = H.calc({ d: 80000 });
  assert.deepEqual([r.shotoku.nenkin, r.jumin.nenkin], [40000, 28000]);
  assert.equal(p.$('shin').value, '');
  assert.equal(p.$('r-example').hidden, false);
  assert.equal(p.$('r-example').textContent, '例: 新契約 8 万円の場合');
  assert.equal(p.$('r-big').textContent, yen(r.shotoku.nenkin));
  assert.equal(p.$('s-nenkin').textContent, yen(r.shotoku.nenkin));
  assert.equal(p.$('j-nenkin').textContent, yen(r.jumin.nenkin));
  assert.equal(p.$('r-detail').textContent, '住民税（令和9年度） ' + yen(r.jumin.nenkin));
  assert.equal(p.$('shin-yomi').textContent, '');
  p.set({ shin: '30000' });
  assert.equal(p.$('r-example').hidden, true);
  assert.equal(p.$('r-example').textContent, '');
  assert.equal(p.$('r-big').textContent, yen(H.calc({ d: 30000 }).shotoku.nenkin));
  p.set({ shin: '' });
  for (const id of ['r-big', 's-nenkin', 'j-nenkin']) assert.equal(p.$(id).textContent, '—', id);
  assert.equal(p.$('r-detail').textContent, '');
});

test('開いた時の見出しと確認日', () => {
  const p = openPage();
  assert.equal(p.$('h-shotoku').textContent, '所得税（令和8年分）');
  assert.equal(p.$('h-jumin').textContent, '住民税（令和9年度）');
  assert.equal(p.$('asof-date').textContent, '2026年11月2日');
  assert.equal(H.CHECKED, '2026-11-02');
});

// 期待値の出どころ（手計算）。
// 所得税 = lib/nenmatsu.js seimeiKojo の nenkin = max(nn, on, nb)。nn = shiki(d, shiki1)、on = shiki(e, shiki3)、nb = 両方 > 0 のとき min(nn + on, bothCap)。
//   shiki1（lib/tax2026.js 18 行）: 2万以下 ×1、4万以下 ×1/2＋1万、8万以下 ×1/4＋2万、超は 4万。 shiki3（同 20 行）: 2.5万以下 ×1、5万以下 ×1/2＋1.25万、10万以下 ×1/4＋2.5万、超は 5万。 bothCap 4万（同 79 行）
// 住民税 = lib/juminzei.js seimeiKojo の nenkin = max(n, o, min(n + o, bothCap))。n = shiki(d, shinki)、o = shiki(e, kyuki)。
//   shinki（lib/juminzei-values.js 36 行）: 1.2万以下 ×1、3.2万以下 ×1/2＋6千、5.6万以下 ×1/4＋1.4万、超は 2.8万。 kyuki（同 37 行）: 1.5万以下 ×1、4万以下 ×1/2＋7,500、7万以下 ×1/4＋1.75万、超は 3.5万。 bothCap 2.8万（同 56 行）
const CASES = [
  // 新だけ: d=60,000 → 所得税 60,000×1/4＋20,000＝35,000。住民税 5.6万を超えるので 28,000
  ['新だけ', { d: '60000' }, 35000, 28000],
  // 旧だけ: e=60,000 → 所得税 60,000×1/4＋25,000＝40,000。住民税 60,000×1/4＋17,500＝32,500
  ['旧だけ', { e: '60000' }, 40000, 32500],
  // 両方: d=e=30,000 → 所得税 nn=15,000＋10,000＝25,000、on=15,000＋12,500＝27,500、nb=min(52,500, 40,000)＝40,000 → 40,000。
  //   住民税 n=15,000＋6,000＝21,000、o=15,000＋7,500＝22,500、min(43,500, 28,000)＝28,000 → 28,000
  ['両方', { d: '30000', e: '30000' }, 40000, 28000],
  // 上限を越える額: d=e=200,000 → 所得税 nn=40,000、on=50,000、nb=min(90,000, 40,000)＝40,000 → 50,000。住民税 28,000・35,000・min(63,000, 28,000) → 35,000
  ['上限を越える額', { d: '200000', e: '200000' }, 50000, 35000],
  // 新だけで上限を越える: d=100,000 → 所得税 40,000、住民税 28,000
  ['新だけで上限を越える', { d: '100000' }, 40000, 28000],
];

test('新だけ・旧だけ・両方・上限を越える額: lib の式どおりの控除額（所得税・住民税）', () => {
  const p = openPage();
  for (const [name, v, s, j] of CASES) {
    const r = H.calc(v);
    assert.deepEqual([r.shotoku.nenkin, r.jumin.nenkin], [s, j], name);
    p.set({ shin: v.d || '', kyu: v.e || '' });
    assert.equal(p.$('r-big').textContent, yen(s), name);
    assert.equal(p.$('r-detail').textContent, '住民税（令和9年度） ' + yen(j), name);
    assert.equal(p.$('s-nenkin').textContent, yen(s), name);
    assert.equal(p.$('j-nenkin').textContent, yen(j), name);
  }
  p.set({ shin: '', kyu: '' });
  assert.equal(p.$('r-big').textContent, '—');
  assert.equal(p.$('j-nenkin').textContent, '—');
});

test('値の表が、手計算に使った上限・段のとおり', () => {
  const s = TAX.years[TAX.CURRENT].seimei, n = JV.nendo[JV.CURRENT].seimei;
  assert.deepEqual([s.shiki1.cap, s.shiki3.cap, s.bothCap], [40000, 50000, 40000]);
  assert.deepEqual(s.shiki1.bands, [[20000, 1, 0], [40000, 0.5, 10000], [80000, 0.25, 20000]]);
  assert.deepEqual(s.shiki3.bands, [[25000, 1, 0], [50000, 0.5, 12500], [100000, 0.25, 25000]]);
  assert.deepEqual([n.shinki.cap, n.kyuki.cap, n.bothCap], [28000, 35000, 28000]);
  assert.deepEqual(n.shinki.bands, [[12000, 1, 0], [32000, 0.5, 6000], [56000, 0.25, 14000]]);
  assert.deepEqual(n.kyuki.bands, [[15000, 1, 0], [40000, 0.5, 7500], [70000, 0.25, 17500]]);
});

test('title・h1 に「個人年金保険料控除」。title は 32 字まで、description は 70〜120 字（WRITING 2 章）', () => {
  for (const h of [html, guide]) {
    const title = h.match(/<title>([^<]+)｜yorozu-craft<\/title>/)[1];
    assert.match(title, /個人年金保険料控除/);
    assert.ok(title.length <= 32, title + ' ' + title.length);
    assert.match(h.match(/<h1>([^<]+)<\/h1>/)[1], /個人年金保険料控除/);
    const d = h.match(/<meta name="description" content="([^"]+)">/)[1];
    assert.ok(d.length >= 70 && d.length <= 120, d.length);
    assert.equal(h.match(/<meta property="og:description" content="([^"]+)">/)[1], d);
  }
  assert.ok(html.includes('<title>個人年金保険料控除の計算（令和8年分）所得税は新契約4万円まで｜yorozu-craft</title>'));
});

test('画面の JSON-LD が parse でき、url は canonical と同じ', () => {
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(ld['@type'], 'WebApplication');
  assert.equal(ld.url, 'https://yorozu-craft.com/seido-keisan/nenmatsu/kojin-nenkin/');
  assert.ok(html.includes('<link rel="canonical" href="' + ld.url + '">'));
});

test('使い方の頁: 最初の段落は答え、例は lib の結果と同じ', () => {
  const first = guide.slice(guide.indexOf('<main')).match(/<p\b[^>]*>([\s\S]*?)<\/p>/)[1];
  assert.equal(first, '令和8年分の個人年金保険料控除は、所得税が新契約4万円・旧契約5万円まで、令和9年度の住民税が新契約2万8千円・旧契約3万5千円までです。');
  const r = H.calc({ d: 40000 });
  const ex = guide.match(/<p>例: [^<]*<\/p>/g);
  assert.equal(ex && ex.length, 1);
  assert.ok(ex[0].includes('年40,000円') && ex[0].includes('所得税の控除額は' + r.shotoku.nenkin.toLocaleString('en-US') + '円') && ex[0].includes('住民税の控除額は' + r.jumin.nenkin.toLocaleString('en-US') + '円'));
  assert.deepEqual([r.shotoku.nenkin, r.jumin.nenkin], [30000, 24000]);
  // FAQ の「所得税率10%」の例: 30,000 × 10% × 102.1% と 24,000 × 10%
  assert.equal(Math.floor(r.shotoku.nenkin * 0.1 * TAX.years[TAX.CURRENT].fukkou / 1000), 3063);
  assert.equal(r.jumin.nenkin * 0.1, 2400);
  assert.ok(guide.includes('約3,063円') && guide.includes('約2,400円'));
});

test('使い方の頁: FAQ の JSON-LD と #faq が同じ字で、対象の問いがある', () => {
  const ld = JSON.parse(guide.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const qa = ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]);
  const dl = guide.match(/<dl class="faq">([\s\S]*?)<\/dl>/)[1];
  const dts = [...dl.matchAll(/<dt>([\s\S]*?)<\/dt>/g)].map((m) => text(m[1]));
  const dds = [...dl.matchAll(/<dd>([\s\S]*?)<\/dd>/g)].map((m) => text(m[1]));
  assert.deepEqual(qa, dts.map((q, i) => [q, dds[i]]));
  const taisho = qa.find(([q]) => q === 'どんな個人年金保険が対象ですか？');
  assert.ok(taisho && /10年以上/.test(taisho[1]) && /満60歳/.test(taisho[1]) && /配偶者/.test(taisho[1]));
  assert.doesNotMatch(guide, /税制適格/);
});

test('使い方の頁の上限・段の字が、値の表と同じ。出典と確認日', () => {
  for (const f of ['2万円以下は全額、4万円以下は ×1/2＋1万円、8万円以下は ×1/4＋2万円、超えたら4万円', '2万5千円以下は全額、5万円以下は ×1/2＋1万2,500円、10万円以下は ×1/4＋2万5千円、超えたら5万円',
    '1万2千円以下は全額、3万2千円以下は ×1/2＋6千円、5万6千円以下は ×1/4＋1万4千円、超えたら2万8千円', '1万5千円以下は全額、4万円以下は ×1/2＋7,500円、7万円以下は ×1/4＋1万7,500円、超えたら3万5千円']) assert.ok(guide.includes(f), f);
  assert.ok(html.includes('2万円以下は全額、4万円以下は ×1/2＋1万円、8万円以下は ×1/4＋2万円、超えたら4万円'));
  assert.ok(guide.includes('最終確認日 <time datetime="' + H.CHECKED + '">'));
  for (const u of ['taxanswer/shotoku/1140.htm', 'taxanswer/shotoku/1141.htm', 'nencho2026/pdf/307.pdf']) assert.ok(guide.includes(u), u);
  assert.ok(guide.includes('href="../hoken/"'));
  assert.doesNotMatch(guide, /地震保険料控除|旧長期/);
});

test('この頁への道は、地震の頁と同じ 3 か所に 1 つずつ（Q-2131・D1783）', () => {
  const cases = [['index.html', 'href="./nenmatsu/kojin-nenkin/"', 'href="./nenmatsu/jishin/"'],
    ['nenmatsu/hoken/index.html', 'href="../kojin-nenkin/"', 'href="../jishin/"'],
    ['nenmatsu/hoken/guide.html', 'href="../kojin-nenkin/"', 'href="../jishin/"']];
  for (const [f, link, jishin] of cases) {
    const s = read(f);
    assert.equal(s.split(link).length, 2, f);
    assert.ok(s.indexOf(jishin) >= 0, f);
  }
  assert.ok(read('index.html').includes('<li><a href="./nenmatsu/kojin-nenkin/"><span class="yt-cn">個人年金保険料控除</span>'));
});

test('sitemap に画面と使い方の頁が 1 つずつ', () => {
  const sm = read('sitemap.xml');
  const B = 'https://yorozu-craft.com/seido-keisan/nenmatsu/kojin-nenkin/';
  assert.equal(sm.split('<loc>' + B + '</loc>').length, 2);
  assert.equal(sm.split('<loc>' + B + 'guide.html</loc>').length, 2);
});

test('欄の横の読みは計算に渡す値（整数にし、上限で止めた後）から作る', () => {
  const p = openPage();
  const cases = [['42000.5', '4万2,000円'], ['10000.9', '1万円'], ['9999.9', ''], ['0', ''], ['1e12', '100,000万円']];
  for (const [v, want] of cases) {
    p.set({ shin: v, kyu: v });
    assert.equal(p.$('shin-yomi').textContent, want, v);
    assert.equal(p.$('kyu-yomi').textContent, want, v);
  }
});

test('住民税で新旧どちらもある時は「足した額（最高2万8千円）と旧契約の額の、大きいほう」と書く（検収の差し戻し）', () => {
  for (const f of ['index.html', 'guide.html']) {
    const html = fs.readFileSync(path.join(__dirname, '..', 'nenmatsu', 'kojin-nenkin', f), 'utf8');
    assert.ok(!html.includes('新旧を足した額は最高2万8千円です'), f);
    assert.ok(html.includes('新旧を足した額（最高2万8千円）と旧契約の額の、大きいほう'), f);
  }
  // 字のとおり: 新 10,000・旧 100,000 は住民税 35,000（旧契約の額のほうが大きい）
  assert.equal(H.calc({ d: 10000, e: 100000 }).jumin.nenkin, 35000);
});
