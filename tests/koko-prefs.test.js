// 高校無償化の使い方の頁の 47 都道府県の表のテスト: node --test tests/*.test.js
// 「上乗せの計算」の列が lib/koko-values.js の今の県の一覧（PREF・PREF_KEY）と合うことを見る。県を足したときに表が古くならないように（yorozu-plans Q-2116、D1761）
// 窓口の列の字は文部科学省「私立高等学校における就学支援金のお問合せ先一覧」（SOURCES の toiawase）の担当部署のまま。電話は載せない
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const V = require('../lib/koko-values.js');

const html = fs.readFileSync(path.join(__dirname, '..', 'koko-mushoka', 'guide.html'), 'utf8');
const start = html.indexOf('<h3 id="prefs">');
const table = html.slice(start, html.indexOf('</table>', start));
const strip = (s) => s.replace(/<[^>]+>/g, '').trim();
const rows = [...table.matchAll(/<tr><th scope="row">([^<]+)<\/th><td>([^<]*)<\/td><td>([^<]*)<\/td><td>([\s\S]*?)<\/td><\/tr>/g)]
  .map((m) => ({ pref: m[1], limit: m[2], calc: m[3], madoguchi: m[4] }));

test('表は 47 行で、都道府県が KokoValues.PREFS と同じ順に並ぶ', () => {
  assert.ok(start > 0);
  assert.deepEqual(rows.map((r) => r.pref), V.PREFS);
});

test('国の就学支援金の所得制限は 47 行とも「なし」', () => {
  for (const r of rows) assert.equal(r.limit, 'なし', r.pref);
});

test('「このツールで計算」の行は、値を持つ都府県（PREF_KEY・PREF）とちょうど同じ', () => {
  const calc = rows.filter((r) => r.calc === 'このツールで計算').map((r) => r.pref).sort();
  const keyed = Object.keys(V.PREF_KEY).sort();
  assert.deepEqual(calc, keyed);
  assert.deepEqual(Object.values(V.PREF_KEY).sort(), Object.keys(V.PREF).sort());
  for (const r of rows) if (!V.PREF_KEY[r.pref]) assert.equal(r.calc, '計算に入れていません', r.pref);
});

test('窓口の列は課の名前だけで、電話番号を載せない', () => {
  for (const r of rows) {
    assert.ok(strip(r.madoguchi).length > 0, r.pref);
    assert.doesNotMatch(r.madoguchi, /\d{2,}-\d/, r.pref);
  }
});
