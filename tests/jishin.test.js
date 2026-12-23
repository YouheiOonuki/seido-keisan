'use strict';
// 地震保険料控除の計算（/seido-keisan/nenmatsu/jishin/。yorozu-plans Q-2048・D1701）の決まり
// (1) 画面は値も式も持たない: 控除額は lib/hoken.js の calc（値は lib/tax2026.js・lib/juminzei-values.js の jishin）。保存しない・送らない
// (2) 開いた時は欄の既定の値（地震保険料 42,000円。国税庁の申告書の記載例の額）の結果が出る。値を替えると、lib の結果になる
// (3) ACCEPTANCE 2.5 の行 7（地震保険料 42,000・旧長期損害保険料 14,800 → 所得税 50,000・住民税 25,000）を画面で再現する
// (4) title・h1 に「地震」。使い方の頁の例・FAQ・値の字が lib と同じ。最終確認日は lib/hoken.js の CHECKED
// (5) 保険料控除の 2 枚（nenmatsu/hoken/）は title・h1 を変えず、この頁への道が 1 本ずつ
// (6) sitemap に画面と使い方の頁、入口に画面への道が 2 つ（例の票の欄と、一覧の行）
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
const html = read('nenmatsu/jishin/index.html');
const guide = read('nenmatsu/jishin/guide.html');
const appSrc = read('nenmatsu/jishin/app.js');
const yen = (n) => n.toLocaleString('en-US') + '円';
const text = (h) => h.replace(/<[^>]+>/g, '');

// 画面の app.js を、要る分だけの替え玉の DOM の上で走らせる。欄の初めの値は HTML の value のとおり
function openPage() {
  const els = {};
  const valueOf = (id) => { const tag = html.match(new RegExp(`<input[^>]*id="${id}"[^>]*>`)); const v = tag && tag[0].match(/ value="([^"]*)"/); return v ? v[1] : ''; };
  const el = (id) => els[id] || (els[id] = { id, textContent: '', value: valueOf(id), listeners: {}, classList: { add() {} },
    addEventListener(t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); } });
  const sb = { document: { getElementById: el }, console };
  sb.window = sb;
  sb.ScreenV3 = { num: (id, s, u) => { el(id).textContent = /\d/.test(s) ? s + u : s; } };
  sb.ScreenParts = { fixbar: () => () => {} };
  vm.createContext(sb);
  ['lib/tax2026.js', 'lib/nenmatsu.js', 'lib/juminzei-values.js', 'lib/juminzei.js', 'lib/hoken.js'].forEach((f) => vm.runInContext(read(f), sb, { filename: f }));
  // 画面が読み込む lib と同じ並び
  const srcs = [...html.matchAll(/<script src="\.\.\/\.\.\/(lib\/[^"]+)"><\/script>/g)].map((m) => m[1]);
  assert.deepEqual(srcs, ['lib/tax2026.js', 'lib/nenmatsu.js', 'lib/juminzei-values.js', 'lib/juminzei.js', 'lib/hoken.js', 'lib/screen-parts.js']);
  vm.runInContext(appSrc, sb, { filename: 'nenmatsu/jishin/app.js' });
  const set = (vals) => { Object.keys(vals).forEach((k) => { el(k).value = vals[k]; }); el('form').listeners.input.forEach((fn) => fn({})); };
  return { $: el, set };
}

test('画面は値も式も持たず、保存しない・送らない', () => {
  const code = appSrc.replace(/\/\/.*$/gm, '');
  assert.match(code, /H\.calc\(/);
  assert.doesNotMatch(code, /50000|25000|15000|0\.5\b|Math\.ceil/);
  assert.doesNotMatch(code, /localStorage|sessionStorage|indexedDB|document\.cookie|history\.(push|replace)State|location\.(hash|search|href)\s*=|fetch\(|XMLHttpRequest|sendBeacon/);
  assert.doesNotMatch(html, /reset-storage\.js|data-reset-storage/);
  assert.match(html, /<form id="form" autocomplete="off" onsubmit="return false">/);
});

test('開いた時は地震保険料 42,000円の結果（所得税 42,000円・住民税 21,000円）', () => {
  assert.match(html, /id="jishin"[^>]*value="42000"/);
  const r = H.calc({ jishin: 42000 });
  assert.deepEqual([r.shotoku.jishin, r.jumin.jishin], [42000, 21000]);
  const p = openPage();
  assert.equal(p.$('r-big').textContent, yen(42000));
  assert.equal(p.$('r-big').textContent, yen(42000));
  assert.equal(p.$('j-jishin').textContent, yen(21000));
  assert.equal(p.$('st-kyucho').textContent, 'なし');
  assert.equal(p.$('asof-date').textContent, '2026年11月2日');
  assert.equal(H.CHECKED, '2026-11-02');
});

test('値を替えた後: ACCEPTANCE 2.5 の行 7（42,000＋旧長期 14,800 → 50,000・25,000）と境目', () => {
  const p = openPage();
  const cases = [
    [{ jishin: '42000', kyucho: '14800' }, 50000, 25000],
    [{ jishin: '100000', kyucho: '' }, 50000, 25000],
    [{ jishin: '', kyucho: '10000' }, 10000, 7500],
    [{ jishin: '', kyucho: '20000' }, 15000, 10000],
    [{ jishin: '', kyucho: '30000' }, 15000, 10000],
  ];
  for (const [v, s, j] of cases) {
    p.set(v);
    const r = H.calc(v);
    assert.deepEqual([r.shotoku.jishin, r.jumin.jishin], [s, j], JSON.stringify(v));
    assert.equal(p.$('r-big').textContent, yen(s), JSON.stringify(v));
    assert.equal(p.$('j-jishin').textContent, yen(j), JSON.stringify(v));
  }
  p.set({ jishin: '42000', kyucho: '14800' });
  assert.equal(p.$('st-kyucho').textContent, yen(14800));
  p.set({ jishin: '', kyucho: '' });
  assert.equal(p.$('r-big').textContent, '—');
  assert.equal(p.$('j-jishin').textContent, '—');
});

test('title・h1 に「地震」。title は 32 字まで、description は 70〜120 字（WRITING 2 章）', () => {
  for (const h of [html, guide]) {
    const title = h.match(/<title>([^<]+)｜yorozu-craft<\/title>/)[1];
    assert.match(title, /地震保険料控除/);
    assert.ok(title.length <= 32, title + ' ' + title.length);
    assert.match(h.match(/<h1[^>]*>([^<]+)<\/h1>/)[1], /地震保険料控除/);
    const d = h.match(/<meta name="description" content="([^"]+)">/)[1];
    assert.ok(d.length >= 70 && d.length <= 120, d.length);
  }
});

test('使い方の頁: 最初の段落は答え、例と FAQ の数は lib の結果と同じ', () => {
  const first = guide.slice(guide.indexOf('<main')).match(/<p\b[^>]*>([\s\S]*?)<\/p>/)[1];
  assert.equal(first, '令和8年分の地震保険料控除の上限は、所得税が5万円、令和9年度の住民税が2万5千円です。');
  const r = H.calc({ jishin: 42000 });
  const ex = guide.match(/<p>例: [^<]*<\/p>/g);
  assert.equal(ex && ex.length, 1);
  assert.ok(ex[0].includes('年42,000円') && ex[0].includes('所得税の控除額は' + r.shotoku.jishin.toLocaleString('en-US') + '円') && ex[0].includes('住民税の控除額は' + r.jumin.jishin.toLocaleString('en-US') + '円'));
  // FAQ の「所得税率10%」の例: 42,000 × 10% × 102.1% と 21,000 × 10%
  assert.equal(Math.floor(r.shotoku.jishin * 0.1 * TAX.years[TAX.CURRENT].fukkou / 1000), 4288);
  assert.equal(r.jumin.jishin * 0.1, 2100);
  assert.ok(guide.includes('約4,288円') && guide.includes('約2,100円'));
});

test('使い方の頁: FAQ の JSON-LD と #faq が同じ字', () => {
  const ld = JSON.parse(guide.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const qa = ld.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]);
  const dl = guide.match(/<dl class="faq">([\s\S]*?)<\/dl>/)[1];
  const dts = [...dl.matchAll(/<dt>([\s\S]*?)<\/dt>/g)].map((m) => text(m[1]));
  const dds = [...dl.matchAll(/<dd>([\s\S]*?)<\/dd>/g)].map((m) => text(m[1]));
  assert.deepEqual(qa, dts.map((q, i) => [q, dds[i]]));
});

test('使い方の頁と画面の折りたたみの上限・段の字が、値の表と同じ', () => {
  const t = TAX.years[TAX.CURRENT].jishin, j = JV.nendo[JV.CURRENT].jishin;
  assert.deepEqual([t.cap, t.total, t.oldLong.cap, t.oldLong.bands], [50000, 50000, 15000, [[10000, 1, 0], [20000, 0.5, 5000]]]);
  assert.deepEqual([j.rate, j.cap, j.total, j.oldLong.cap], [0.5, 25000, 25000, 10000]);
  for (const h of [guide, html]) {
    assert.ok(h.includes('1万円以下は全額、2万円以下は ×1/2＋5千円、2万円を超えると1万5千円'));
    assert.ok(h.includes('地震保険料の1/2を'));
  }
  assert.ok(guide.includes('最高1万円') && guide.includes('最高2万5千円') && guide.includes('最高5万円'));
  assert.ok(guide.includes('最終確認日 <time datetime="' + H.CHECKED + '">'));
  const hoken = TAX.years[TAX.CURRENT].SOURCES.find((s) => s.key === 'hoken');
  assert.ok(guide.includes('href="' + hoken.url + '"'));
  assert.ok(guide.includes('href="https://www.nta.go.jp/publication/pamph/gensen/nencho2026/pdf/307.pdf"'));
  assert.equal(H.calc({ jishin: 42000, kyucho: 14800 }).shotoku.cols['Ⓒ式'], 12400);
});

test('保険料控除の 2 枚: title・h1 はそのまま、この頁への道が 1 本ずつ', () => {
  const hi = read('nenmatsu/hoken/index.html'), hg = read('nenmatsu/hoken/guide.html');
  assert.ok(hi.includes('<title>年末調整・確定申告の保険料控除 計算（令和8年分）上限と書き方｜yorozu-craft</title>'));
  assert.ok(hi.includes('<h1>保険料控除の計算（令和8年分）</h1>'));
  assert.ok(hg.includes('<title>保険料控除の上限と計算方法（令和8年分）年末調整・確定申告｜yorozu-craft</title>'));
  assert.ok(hg.includes('<h1>保険料控除の計算方法と使い方（令和8年分）</h1>'));
  for (const h of [hi, hg]) assert.equal((h.match(/href="\.\.\/jishin\/"/g) || []).length, 1);
  assert.ok(guide.includes('href="../hoken/"'));
});

test('sitemap に画面と使い方の頁、入口に画面への道が 2 つ（例の票の欄と、一覧の行）', () => {
  const sm = read('sitemap.xml');
  const B = 'https://yorozu-craft.com/seido-keisan/nenmatsu/jishin/';
  assert.equal(sm.split('<loc>' + B + '</loc>').length, 2);
  assert.equal(sm.split('<loc>' + B + 'guide.html</loc>').length, 2);
  assert.equal((read('index.html').match(/href="\.\/nenmatsu\/jishin\/"/g) || []).length, 2);
  assert.equal((read('index.html').match(/<li><a href="[^"]*nenmatsu\/jishin\/">/g) || []).length, 1);
});

test('欄の横の読みは計算に渡す値（整数にし、上限で止めた後）から作る: 小数・0・上限を超える数（Q-2057）', () => {
  const p = openPage();
  assert.equal(p.$('jishin-yomi').textContent, '4万2,000円');
  const cases = [
    ['42000.5', '4万2,000円'],
    ['10000.9', '1万円'],
    ['9999.9', ''],
    ['0', ''],
    ['1e12', '100,000万円'],
    ['99999999999', '100,000万円'],
  ];
  for (const [v, want] of cases) {
    p.set({ jishin: v, kyucho: v });
    const r = H.calc({ jishin: v, kyucho: v });
    assert.equal(p.$('jishin-yomi').textContent, want, v);
    assert.equal(p.$('kyucho-yomi').textContent, want, v);
    if (want) assert.equal(Number(want.replace(/[,円]/g, '').replace(/^(\d+)万(\d*)$/, (_, m, r2) => String(Number(m) * 10000 + Number(r2 || 0)))), r.input.jishin, v);
  }
});
