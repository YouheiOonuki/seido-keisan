'use strict';
// v3 の皮の計算の頁（yorozu-plans Q-2391、DESIGN.md 3.4・4.2）: 地震保険料控除・個人年金保険料控除の枠
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
for (const f of ['nenmatsu/jishin/index.html', 'nenmatsu/kojin-nenkin/index.html']) {
  test(`v3 の枠（計算の頁）: ${f}`, () => {
    const h = read(f);
    assert.match(h, /<html lang="ja" data-field="shinkoku">/);
    assert.ok(h.indexOf('../../skin-v3.css') > h.indexOf('../../style.css'));
    assert.match(h, /<header class="v3-head">/);
    assert.match(h, /<div class="fixed-bar v3-pin" id="fixbar" role="status" hidden>/);
    assert.match(h, /<main class="v3-tool">\s*<form id="form"[^>]*>\s*<section class="v3-first" aria-labelledby="h-tool">\s*<h1 id="h-tool">/);
    assert.equal((h.match(/class="v3-out"/g) || []).length, 1);
    assert.match(h, /<p class="v3-num" id="result-main"><span id="r-big">—<\/span><small>円<\/small><\/p>/);
    assert.match(h, /<footer class="v3-foot">/);
    assert.doesNotMatch(h, /app-header|app-main|app-footer|class="card/);
    // 画面が触る id が全部ある
    for (const m of read(f.replace('index.html', 'app.js')).matchAll(/(?:setText|\$|num)\('([a-z0-9-]+)'/g)) assert.ok(h.includes(` id="${m[1]}"`), m[1]);
    assert.ok(h.indexOf('screen-parts.js') < h.indexOf('src="./app.js"') && h.indexOf('screen-v3.js') < h.indexOf('src="./app.js"'));
  });
}
