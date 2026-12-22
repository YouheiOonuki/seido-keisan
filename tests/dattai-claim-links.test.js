// 脱退一時金の画面（日本語・英語）の答えの所から、日本年金機構の請求書の頁と、出す先・添える書類の頁へ 1 回で着ける（yorozu-plans Q-2208）
// (1) 2 つのリンクは結果の箱の中、請求の期限の行のすぐ後ろ。出す先は、英語の頁では英語の請求書の PDF（添える書類と宛先が英語で在る）
// (2) 請求書の頁の URL は lib/dattai-values.js の SOURCES（key: payment）と同じ（値を写さない）
// (3) リンク先は日本年金機構（www.nenkin.go.jp）だけ
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const V = require('../lib/dattai-values.js');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const PAGES = ['dattai-ichiji/index.html', 'en/pension-refund/index.html'];
const WHERE_JA = 'https://www.nenkin.go.jp/service/jukyu/tetsuduki/sonota-kyufu/20140710.html';

const WHERE = { 'dattai-ichiji/index.html': WHERE_JA, 'en/pension-refund/index.html': V.SOURCES.find((s) => s.key === 'form').url };

function href(html, id) {
  const m = html.match(new RegExp('<p class="small link-row" id="' + id + '"><a href="([^"]+)" target="_blank" rel="noopener noreferrer">[^<]+</a></p>'));
  assert.ok(m, id);
  return m[1];
}

for (const page of PAGES) {
  test(page + ': 請求書と出す先へのリンクが、結果の後の期限の行の後ろに在る', () => {
    const html = read(page);
    // 日本語の頁（v3 の皮）は、面（result-card）の後の節に置く
    const at = html.indexOf('id="result-card"');
    const card = page.startsWith('en/') ? html.slice(at, html.indexOf('</section>', at)) : html.slice(at);
    const deadline = card.indexOf('id="r-deadline"');
    const form = card.indexOf('id="claim-form"');
    const where = card.indexOf('id="claim-where"');
    assert.ok(deadline > 0 && form > deadline && where > form);
    assert.ok(card.indexOf('id="steps-box"') > where);
    assert.equal(href(html, 'claim-form'), V.SOURCES.find((s) => s.key === 'payment').url);
    assert.equal(href(html, 'claim-where'), WHERE[page]);
    for (const id of ['claim-form', 'claim-where']) assert.match(href(html, id), /^https:\/\/www\.nenkin\.go\.jp\//);
  });
}

test('日本語の頁に「請求書」の語、英語の頁に「Claim form」の語', () => {
  assert.ok(read('dattai-ichiji/index.html').includes('>脱退一時金請求書（各国語。日本年金機構）</a>'));
  assert.ok(read('en/pension-refund/index.html').includes('>Claim form in your language (Japan Pension Service)</a>'));
});
