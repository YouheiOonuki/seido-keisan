'use strict';
// 脱退一時金: 出国の前から税が戻るまでの順と日付（yorozu-plans Q-2341）
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const P = require('../lib/pension-refund.js');
const V = require('../lib/dattai-values.js');
const TEXT = require('../lib/pension-refund-text.js');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const PAGES = { ja: 'dattai-ichiji/index.html', en: 'en/pension-refund/index.html' };

test('手計算: 2027-03-20 に転出 → 請求は 2029-03-20 まで、振り込み 2027-07', () => {
  assert.deepEqual(P.schedule('2027-03-20'), { left: '2027-03-20', claimBy: '2029-03-20', payYm: '2027-07' });
});
test('年をまたぐ境目: 8 月の転出は 12 月で同じ年、9 月の転出は翌年 1 月の振り込み', () => {
  assert.deepEqual([P.schedule('2027-08-31').payYm, P.schedule('2027-09-01').payYm], ['2027-12', '2028-01']);
  assert.equal(P.schedule('2028-02-29').claimBy, '2030-02-28');
  assert.equal(P.schedule(''), null);
  assert.equal(P.schedule('2027-13-01'), null);
});
test('期限は calc の請求の期限と同じ', () => {
  for (let m = 1; m <= 12; m++) {
    const left = '2027-' + String(m).padStart(2, '0') + '-28';
    assert.equal(P.schedule(left).claimBy, P.calc({ left }).deadline.to);
  }
});
test('請求の期限: 最終月が転出の月より後の時だけ、翌月 1 日から 2 年。同じ月・前の月・無しは転出の日から', () => {
  const to = (left, last) => P.claimDeadline(left, last).to;
  assert.deepEqual([to('2027-03-20', null), to('2027-03-20', '2027-02'), to('2027-03-20', '2027-03'), to('2027-03-20', '2027-04'), to('2027-03-20', '2027-12'), to('2028-02-29', null)],
    ['2029-03-20', '2029-03-20', '2029-03-20', '2029-05-01', '2030-01-01', '2030-02-28']);
  assert.equal(P.claimDeadline(null, '2027-03'), null);
});
test('英語の画面の本文は 250 語まで（折りたたみと選択肢は数えない。WRITING 5 章）', () => {
  let h = read(PAGES.en).match(/<main[\s\S]*?<\/main>/)[0].replace(/<select[\s\S]*?<\/select>/g, '');
  for (let prev; prev !== h;) { prev = h; h = h.replace(/<details\b(?:(?!<details\b)[\s\S])*?<\/details>/g, ''); }
  const n = h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').match(/[A-Za-z0-9']+/g).length;
  assert.ok(n <= 250, String(n));
});
test('画面の字', () => {
  assert.equal(TEXT.ja.pay('2027-03-20', '2027-07'), '2027年3月20日に受け付けられると2027年7月ごろです。');
  assert.equal(TEXT.en.pay('2027-03-20', '2027-07'), 'Accepted on March 20, 2027: around July 2027.');
});
for (const [lang, page] of Object.entries(PAGES)) {
  test(page + ': 届出 → 請求 → 振り込み → 申告の順で、答えの後・途中の計算の前。リンクは値の表の出典', () => {
    const h = read(page);
    const at = ['id="r-big"', 'id="order"', 'id="o-agent"', 'id="o-claim"', 'id="o-pay"', 'id="o-tax"', 'id="steps-box"'].map((s) => h.indexOf(s));
    assert.ok(at.every((x, i) => x > 0 && (i === 0 || x > at[i - 1])), String(at));
    const url = (key) => { const s = V.SOURCES.find((x) => x.key === key); return lang === 'en' && s.urlEn ? s.urlEn : s.url; };
    const href = (id) => h.match(new RegExp('id="' + id + '"><a href="([^"]+)"'))[1];
    assert.equal(href('agent-link'), url('kanrinin'));
    // 還付の申告: 出せる時期（所得税法173条1項の括弧書きまで）は国税庁の記載例の頭に在る。画面には日付も「翌年」も出さない
    assert.equal(href('tax-link'), lang === 'en' ? url('sentakuEn') : url('nta'));
    if (lang === 'en') assert.equal(href('tax-when'), url('nta'));
    const tax = h.slice(h.indexOf('id="o-tax"'), h.indexOf('</li>', h.indexOf('id="o-tax"'))).replace(/<[^>]+>/g, '');
    assert.doesNotMatch(tax, /翌年|年間|1月1日|January|years?\b/);
    assert.match(href('pay-link'), /^https:\/\/www\.nenkin\.go\.jp\/.*2020042807\.html$/);
  });
}
test('使い方の頁の出典: 自分の確かめた日を持つ行にだけ日付が出る。英語は英語の公式の頁へ', () => {
  const vm = require('node:vm');
  for (const lang of ['ja', 'en']) {
    const el = (tag) => ({ tag, kids: [], textContent: '', appendChild(c) { this.kids.push(c); } });
    const list = el('ul');
    const ctx = vm.createContext({ document: { documentElement: { lang }, querySelectorAll: () => [], getElementById: () => list, createElement: el, createTextNode: (t) => ({ textContent: t }) } });
    ctx.window = ctx;
    for (const f of ['lib/sokusan.js', 'lib/dattai-values.js', 'lib/pension-refund-text.js', 'dattai-ichiji/guide.js']) vm.runInContext(read(f), ctx);
    assert.equal(list.kids.length, V.SOURCES.length);
    V.SOURCES.forEach((s, i) => {
      const text = list.kids[i].kids.map((k) => k.textContent).join('');
      assert.equal(/確認日 2026年12月22日$|\(checked December 22, 2026\)$/.test(text), s.checked === '2026-12-22', text);
      assert.equal(list.kids[i].kids[0].href, lang === 'en' && s.urlEn ? s.urlEn : s.url);
    });
  }
});
test('使い方の頁の還付の手順にも時期を書かない。出せる時期は出典の記載例の行に在る', () => {
  for (const p of ['dattai-ichiji/guide.html', 'en/pension-refund/guide.html']) {
    const h = read(p), at = h.indexOf('id="tax"');
    const ol = h.slice(h.indexOf('<ol>', at), h.indexOf('</ol>', at));
    assert.ok(at > 0 && ol.length > 50, p);
    assert.doesNotMatch(ol, /翌年|年の間|年間|1 ?月 ?1 ?日|January|years?\b/, p);
  }
  const nta = V.SOURCES.find((s) => s.key === 'nta');
  assert.match(nta.where, /総額が確定した場合には、その確定した日/);
  assert.match(nta.en, /when to file/);
});
