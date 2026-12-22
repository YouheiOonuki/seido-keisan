// 一覧（index.html）の話題の節に、別の repo の計算（shaho-check・loan-sim・denki-dai）が在る事（QUEUE Q-1209 の (3)、Q-1303）: node --test tests/*.test.js
// 名前と一言は本館の data/pages.json が元（node tools/build-top.mjs --zei が作る）。gakko-keisan は学校のトップ（/gakko/）に在る
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const sec = (id) => { const i = html.indexOf(`<section id="${id}" data-field=`); assert.ok(i > 0, id); return html.slice(i, html.indexOf('</section>', i)); };
const TARGETS = [['kakei', '../loan-sim/'], ['kakei', '../loan-sim/kinri/'], ['kakei', '../denki-dai/'], ['juminzei', '../shaho-check/']];
const row = (id, href) => sec(id).match(new RegExp(String.raw`<li><a href="${href}"><span class="yt-cn">([^<]+)</span> <span class="yt-cs">([^<]+)</span></a></li>`));

test('一覧: 住宅ローン・家計の節に返済・金利・電気代、住民税・社会保険料の節に社会保険の判定が 1 行ずつ', () => {
  for (const [id, href] of TARGETS) { assert.ok(row(id, href), `${id} ${href}`); assert.equal(html.split(`<li><a href="${href}">`).length, 2, href); }
});

const siblings = process.env.SIBLINGS_DIR || path.join(__dirname, '..', '..');
const pagesFile = path.join(siblings, 'youheioonuki.github.io', 'data', 'pages.json');
test('一覧: 4 行の名前と一言は、本館の pages.json の字と同じ', { skip: !fs.existsSync(pagesFile) && '本館の repo が隣に無い' }, () => {
  const pages = JSON.parse(fs.readFileSync(pagesFile, 'utf8')).pages;
  for (const [id, href] of TARGETS) {
    const p = pages.find((x) => x.path === href.slice(2)), m = row(id, href);
    assert.equal(m[2], p.note, href);
    assert.equal(m[1], p.name || p.short || p.title.replace(/（[^）]*）/g, '').trim(), href);
  }
});
