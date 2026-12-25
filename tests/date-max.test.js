// 日付の欄は max を持つ（無いと年に 6 桁まで打てて、8 桁を続けて打つ人の月と日が年に入る）
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');

function files(dir, ext) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => ['.git', 'node_modules', 'tests', 'tools'].includes(e.name) ? []
    : e.isDirectory() ? files(path.join(dir, e.name), ext) : e.name.endsWith(ext) ? [path.join(dir, e.name)] : []);
}

test('HTML の type="date" の欄には、どれも max が在る（4 桁の年まで）', () => {
  let n = 0;
  for (const f of files(root, '.html')) {
    for (const [tag] of fs.readFileSync(f, 'utf8').matchAll(/<input\b[^>]*type="date"[^>]*>/g)) {
      n++;
      assert.match(tag, / max="\d{4}-\d{2}-\d{2}"/, path.relative(root, f) + ': ' + tag);
    }
  }
  assert.ok(n >= 22, String(n));
});

test('紙に題（h1）を出す: style.css の印刷で .app-header を丸ごと消さない', () => {
  const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
  assert.match(css, /@media print \{\s*\.app-header > :not\(h1\), \.app-footer, \.no-print \{ display: none !important; \}/);
});
