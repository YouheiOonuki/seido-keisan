// 制度の改定カレンダーのテスト: node --test tests/*.test.js
// データの形（日付・分類・ツール・出典のつながり）、ページの一覧が lib/kaitei-values.js と同じか、.ics の形（RFC 5545）を確かめる。
// 日付そのものは原文（SOURCES）で確かめたもの。ここでは、ほかのツールが持っている同じ日付・値と食い違っていないかも見る
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const V = require('../lib/kaitei-values.js');
const K = require('../lib/kaitei.js');

const root = path.join(__dirname, '..');
const DATE = /^\d{4}-\d{2}-\d{2}$/;

test('確認日と行の形', () => {
  assert.match(V.CHECKED, DATE);
  const ids = new Set();
  const srcKeys = new Set(V.SOURCES.map(s => s.key));
  const cats = new Set(V.CATS.map(c => c.key));
  for (const it of V.ITEMS) {
    assert.match(it.date, DATE, it.id);
    assert.ok(!Number.isNaN(Date.parse(it.date + 'T00:00:00Z')), it.id);
    assert.ok(!ids.has(it.id), '重複 ' + it.id); ids.add(it.id);
    assert.ok(it.id.startsWith(it.date.slice(0, 7)), 'id は年月で始める ' + it.id);
    assert.ok(cats.has(it.cat), it.id);
    for (const k of ['title', 'what', 'who']) assert.ok(it[k] && it[k].length > 0, it.id + ' ' + k);
    assert.ok(it.src.length > 0, it.id);
    for (const k of it.src) assert.ok(srcKeys.has(k), it.id + ' の出典 ' + k);
    for (const t of it.tools) assert.ok(V.TOOLS[t.key], it.id + ' のツール ' + t.key);
    // 表の中の完全文は書かない（WRITING 3 章）
    assert.ok(!/。$/.test(it.what), it.id + ' の what は「。」で終えない');
  }
  for (const s of V.SOURCES) assert.match(s.url, /^https:\/\//, s.key);
  for (const p of [...V.YEARLY, ...V.PENDING]) {
    for (const k of p.src) assert.ok(srcKeys.has(k), p.title);
    for (const t of p.tools) assert.ok(V.TOOLS[t.key], p.title);
  }
});

test('ツールのリンク先がこのリポジトリにある（shaho-check は別リポジトリ）', () => {
  for (const [key, t] of Object.entries(V.TOOLS)) {
    if (key === 'shaho') { assert.equal(t.href, '../../shaho-check/'); continue; }
    const dir = path.join(root, 'kaitei', t.href);
    assert.ok(fs.existsSync(path.join(dir, 'index.html')), key + ' → ' + t.href);
  }
});

test('ほかのツールの値と日付が食い違っていない', () => {
  const find = id => V.ITEMS.find(i => i.id === id);
  // 脱退一時金: 今の等級表は 2027-08 まで → 上限の引上げは 2027-09-01
  const D = require('../lib/dattai-values.js');
  assert.equal(D.gradeTableTo, '2027-08');
  assert.equal(find('2027-09-jogen68').date, '2027-09-01');
  // 育休: 上限額の期間 2026-08-01〜 と 8月1日の行
  const I = require('../lib/ikukyu-values.js');
  assert.equal(I.koyo.validFrom, find('2026-08-ikukyu').date);
  assert.equal(I.hoken.shienRate, 0.23);
  assert.match(find('2026-04-shien').what, /0\.23%/);
  // インボイス: 経過措置の割合が変わる日
  const INV = require('../lib/invoice-values.js');
  assert.ok(INV.keika.some(k => k.from === find('2026-10-keika70').date && k.pct === 70));
  assert.ok(INV.keika.some(k => k.from === find('2028-10-keika50').date && k.pct === 50));
  assert.equal(INV.years[2027].sanwari, true);
  assert.equal(INV.years[2028].sanwari, true);
  assert.equal(INV.years[2029].sanwari, false);
});

test('一覧は範囲の中だけ、日付の順に年と月でまとまる', () => {
  const g = K.group(V.ITEMS, V.RANGE);
  const flat = g.flatMap(y => y.months.flatMap(m => m.items));
  assert.equal(flat.length, K.inRange(V.ITEMS, V.RANGE).length);
  for (let i = 1; i < flat.length; i++) assert.ok(flat[i - 1].date <= flat[i].date);
  for (const y of g) for (const m of y.months) {
    assert.equal(m.ym.slice(0, 4), String(y.year));
    for (const it of m.items) assert.equal(it.date.slice(0, 7), m.ym);
  }
  // 範囲の外は出さない
  const extra = [{ id: '2035-10-x', date: '2035-10-01', cat: 'shaho', title: 't', what: 'w', who: 'x', tools: [], src: ['kounenSize'] }];
  assert.equal(K.inRange(extra, V.RANGE).length, 0);
});

test('ページの一覧が lib/kaitei-values.js から書き出したものと同じ（node tools/build-kaitei.mjs）', () => {
  const html = fs.readFileSync(path.join(root, 'kaitei/index.html'), 'utf8');
  const parts = K.renderAll();
  for (const [name, body] of Object.entries(parts)) {
    const m = html.match(new RegExp(`<!-- kaitei:${name} -->([\\s\\S]*?)<!-- /kaitei:${name} -->`));
    assert.ok(m, name);
    assert.equal(m[1].trim(), body.trim(), name + ' が古い。node tools/build-kaitei.mjs を実行する');
  }
  // 行ごとの id とボタン、年の h2 が入っている
  for (const it of K.inRange(V.ITEMS, V.RANGE)) {
    assert.ok(html.includes(`id="i-${it.id}"`), it.id);
    assert.ok(html.includes(`data-id="${it.id}"`), it.id);
  }
  assert.match(html, /<h2 id="y2027">2027年（令和9年）に変わること<\/h2>/);
  assert.match(html, /<h3 id="m2026-10" class="kt-month">2026年10月に変わること<\/h3>/);
  // 画面の確認日と更新履歴の件数
  assert.ok(html.includes(`datetime="${require('../lib/kaitei-guide-values.js').CHECKED}" id="checked"`));
  assert.ok(html.includes(`の ${K.inRange(V.ITEMS, V.RANGE).length} 件）`));
});

test('.ics は RFC 5545 の形（CRLF・75 オクテットの折り返し・終日の予定・エスケープ）', () => {
  const ics = K.buildIcs(V.ITEMS);
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.ok(!/[^\r]\n/.test(ics), '改行はすべて CRLF');
  for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line, 'utf8') <= 75, '75 オクテット超: ' + line);
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, V.ITEMS.length);
  // 折り返しを戻して中身を見る
  const unfolded = ics.replace(/\r\n /g, '');
  assert.ok(unfolded.includes('UID:kaitei-2026-10-chingin@yorozu-craft.com'));
  assert.ok(unfolded.includes('DTSTART;VALUE=DATE:20261001\r\nDTEND;VALUE=DATE:20261002'));
  assert.ok(unfolded.includes('DTSTAMP:' + V.CHECKED.replace(/-/g, '') + 'T000000Z'), 'DTSTAMP は確認日');
  assert.ok(unfolded.includes('SUMMARY:【社保・年金】社会保険の賃金要件（月8.8万円）がなくなる'));
  assert.ok(unfolded.includes('URL:https://yorozu-craft.com/seido-keisan/kaitei/#i-2026-10-chingin'));
  // 年末・月末・うるう年の翌日
  assert.equal(K.nextDay('2027-03-31'), '20270401');
  assert.equal(K.nextDay('2028-12-31'), '20290101');
  assert.equal(K.nextDay('2028-02-28'), '20280229');
  // エスケープ
  assert.equal(K.icsText('a,b;c\\d\ne'), 'a\\,b\\;c\\\\d\\ne');
  // 1 件だけ
  const one = K.buildIcs([K.byId('2027-03-souzoku')]);
  assert.equal((one.match(/BEGIN:VEVENT/g) || []).length, 1);
  assert.ok(one.replace(/\r\n /g, '').includes('DTSTART;VALUE=DATE:20270331'));
});

test('折り返しは UTF-8 の文字の途中で切らない', () => {
  const long = 'DESCRIPTION:' + 'あ'.repeat(100) + 'x'.repeat(10);
  const folded = K.fold(long);
  const lines = folded.split('\r\n');
  assert.ok(lines.length > 1);
  for (const l of lines) assert.ok(Buffer.byteLength(l, 'utf8') <= 75);
  assert.equal(folded.replace(/\r\n /g, ''), long);
});

test('次の施行日・日数・確認日からの月数・絞り込み', () => {
  assert.equal(K.nextItems('2026-09-25')[0].date, '2026-10-01');
  assert.equal(K.nextItems('2026-09-30')[0].date, '2026-10-01');
  assert.equal(K.nextItems('2026-10-01')[0].date, '2026-10-01'); // 当日はその日の行
  assert.equal(K.nextItems('2026-10-02')[0].date, '2026-12-01');
  assert.equal(K.isPast('2026-10-01', '2026-10-01'), false);
  assert.equal(K.isPast('2026-10-01', '2026-10-02'), true);
  assert.equal(K.isEnforced('2026-10-01', '2026-10-01'), true);
  assert.equal(K.isEnforced('2026-10-01', '2026-09-30'), false);
  assert.deepEqual(K.nextItems('2030-01-01'), []);
  assert.equal(K.nextHead('2030-01-01'), null);
  assert.equal(K.daysBetween('2026-09-25', '2026-10-01'), 6);
  assert.equal(K.monthsSince('2026-09-25', '2027-03-01'), 6);
  const zei = K.filterCats(V.ITEMS, ['zei']);
  assert.ok(zei.length > 0 && zei.every(i => i.cat === 'zei'));
});

test('頁の頭: 次に変わる日と、その日の全部の題（12-31・1-1・3-31・4-1 の前後。Q-2294）', () => {
  const on = date => V.ITEMS.filter(i => i.date === date).map(i => i.title);
  assert.equal(on('2027-01-01').length, 11);
  const at = (today, text, date) => {
    const h = K.nextHead(today);
    assert.equal(h.text, text, today);
    assert.deepEqual(h.items.map(i => i.title), on(date), today);
  };
  at('2026-12-22', '次に変わるのは 2027年1月1日（あと10日）', '2027-01-01');
  at('2026-12-30', '次に変わるのは 2027年1月1日（あと2日）', '2027-01-01');
  at('2026-12-31', '次に変わるのは 2027年1月1日（あと1日）', '2027-01-01');
  at('2027-01-01', '今日（2027年1月1日）変わること', '2027-01-01');
  at('2027-01-02', '次に変わるのは 2027年3月31日（あと88日）', '2027-03-31');
  at('2027-03-30', '次に変わるのは 2027年3月31日（あと1日）', '2027-03-31');
  at('2027-03-31', '今日（2027年3月31日）変わること', '2027-03-31');
  at('2027-04-01', '今日（2027年4月1日）変わること', '2027-04-01');
  at('2027-04-02', '次に変わるのは 2027年8月1日（あと121日）', '2027-08-01');
});

test('静的な HTML に、開いた日で変わる字が無い（script が無くても古い字が残らない。Q-2294）', () => {
  const html = fs.readFileSync(path.join(root, 'kaitei/index.html'), 'utf8');
  assert.match(html, /<div class="kt-next" id="next"><\/div>/);
  assert.doesNotMatch(html.slice(html.indexOf('<body>')), /次に変わるのは|今日（|あと\d+日|施行済み（/);
});

test('頁の最終確認日は、頁の出典の確かめた日のうち、いちばん古い日（Q-2294）', () => {
  const G = require('../lib/kaitei-guide-values.js');
  const days = [V.CHECKED, ...[...V.SOURCES, ...G.SOURCES].map(s => s.checked).filter(Boolean)];
  assert.ok(days.every(d => G.CHECKED <= d) && days.includes(G.CHECKED));
});

test('2027-01-01 の標準報酬月額の特例（Q-2281）: 出典は厚労省の通知。頁・json・.ics の件数が同じ', () => {
  const it = K.byId('2027-01-kyugen');
  assert.equal(it.date, '2027-01-01');
  assert.equal(it.cat, 'shaho');
  const src = V.SOURCES.find(s => s.key === it.src[0]);
  assert.equal(src.url, 'https://www.mhlw.go.jp/content/001731743.pdf');
  assert.match(src.where, /令和９年１月１日から適用する/);
  // 後から足した出典は、表の確認日より後の自分の確認日を持つ
  assert.ok(src.checked > V.CHECKED);
  const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
  const json = JSON.parse(read('data/kaitei.json'));
  const row = json.items.find(i => i.id === it.id);
  assert.equal(row.date, it.date);
  assert.deepEqual(row.sources.map(s => [s.url, s.checked]), [[src.url, src.checked]]);
  const n = K.inRange(V.ITEMS, V.RANGE).length;
  assert.equal(json.items.length, n);
  assert.equal((read('data/kaitei.ics').match(/BEGIN:VEVENT/g) || []).length, n);
  assert.equal((read('kaitei/index.html').match(/<li class="kt-item"/g) || []).length, n);
});

test('飲食料品の消費税 1%（令和8年法律第102号）: 一覧に在り、「法案」「未成立」の字がどこにも残っていない', () => {
  const it = K.byId('2027-04-shokuhin');
  assert.equal(it.date, '2027-04-01');
  assert.match(it.what, /2029年3月31日まで1%/);
  assert.equal(V.SOURCES.find(s => s.key === it.src[0]).url, 'https://laws.e-gov.go.jp/law/508AC0000000102/20270401_000000000000000');
  assert.ok(!V.PENDING.some(p => /消費税/.test(p.title)));
  for (const f of ['kaitei/index.html', 'data/kaitei.json', 'data/kaitei.ics', 'invoice/index.html', 'invoice/guide.html', 'lib/kaitei-values.js', 'lib/invoice-values.js']) {
    const text = fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n /g, '');
    assert.ok(!/未成立|成立していな|成立していません|法案が国会|1%にする案|引下げ案/.test(text), f);
  }
});

test('2027-04-01 の国保の子の均等割と固定資産税の免税点（Q-2657）: 始まる年度と額、出典の条、頁・JSON・ics に在る', () => {
  const src = V.SOURCES.find(s => s.key === 'chiho202704');
  assert.equal(src.url, 'https://laws.e-gov.go.jp/law/325AC0000000226/20270401_508AC0000000031');
  assert.match(src.where, /附則14条2項 令和9年度以後の年度分の固定資産税/);
  assert.match(src.where, /附則24条1項 令和9年度以後の年度分の国民健康保険税/);
  const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
  const json = JSON.parse(read('data/kaitei.json')), html = read('kaitei/index.html'), ics = read('data/kaitei.ics').replace(/\r\n /g, '');
  for (const [id, cat, re] of [['2027-04-kintowari', 'kosodate', /18歳になった後の3月31日まで.*令和9年度分から/], ['2027-04-menzeiten', 'zei', /家屋が20万円から30万円に、償却資産が150万円から180万円に.*令和9年度分から/]]) {
    const it = K.byId(id);
    assert.equal(it.date, '2027-04-01'); assert.equal(it.cat, cat); assert.match(it.what, re);
    assert.ok(it.src.includes('chiho202704'));
    const row = json.items.find(i => i.id === id);
    assert.deepEqual([row.date, row.title, row.what], [it.date, it.title, it.what]);
    assert.ok(html.includes(`id="i-${id}"`));
    assert.match(ics.split('BEGIN:VEVENT').find(b => b.includes(`UID:kaitei-${id}@`)), /DTSTART;VALUE=DATE:20270401\r\n/);
  }
});

test('飲食料品の消費税が 8% に戻る日（Q-2297）: 2029-04-01 の独立の行が、頁・JSON・ics に在る。始まりの行はそのまま', () => {
  const it = K.byId('2029-04-shokuhin');
  assert.equal(it.date, '2029-04-01');
  assert.match(it.title, /飲食料品の消費税が8%に戻る/);
  const src = V.SOURCES.find(s => s.key === it.src[0]);
  assert.equal(src.url, 'https://laws.e-gov.go.jp/law/508AC0000000102/20270401_000000000000000');
  assert.match(src.where, /令和11年3月31日まで/);
  // 始まりの行に書いた終わりの日の翌日
  assert.match(K.byId('2027-04-shokuhin').what, /2029年3月31日まで1%/);
  assert.equal(K.nextDay('2029-03-31'), it.date.replace(/-/g, ''));
  const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
  const row = JSON.parse(read('data/kaitei.json')).items.find(i => i.id === it.id);
  assert.equal(row.date, it.date);
  assert.deepEqual(row.tools.map(t => t.url), ['https://yorozu-craft.com/seido-keisan/invoice/']);
  const ev = read('data/kaitei.ics').replace(/\r\n /g, '').split('BEGIN:VEVENT').find(b => b.includes('UID:kaitei-2029-04-shokuhin@'));
  assert.match(ev, /DTSTART;VALUE=DATE:20290401\r\nDTEND;VALUE=DATE:20290402/);
  assert.match(read('kaitei/index.html'), /id="i-2029-04-shokuhin"/);
});

test('今日は日本時間で決める（Q-2318）: 2027-01-01 の 0 時は UTC では前の日の 15 時', () => {
  assert.equal(K.todayJst(new Date('2026-12-31T14:59:59Z')), '2026-12-31');
  assert.equal(K.todayJst(new Date('2026-12-31T15:00:00Z')), '2027-01-01');
  assert.equal(K.todayJst(new Date('2027-01-01T14:59:59Z')), '2027-01-01');
  assert.equal(K.todayJst(new Date('2027-01-01T15:00:00Z')), '2027-01-02');
});

test('一覧の畳み方と頭は同じ線（Q-2318）: 施行済みに畳むのは翌日から', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'kaitei', 'app.js'), 'utf8');
  assert.match(app, /var today = K\.todayJst\(\);/);
  assert.match(app, /return K\.isPast\(li\.getAttribute\('data-date'\), today\)/);
  const open = (today) => V.ITEMS.filter((i) => i.date === '2027-01-01' && !K.isPast(i.date, today)).length;
  assert.deepEqual(['2026-12-31', '2027-01-01', '2027-01-02'].map(open), [11, 11, 0]);
});

// 入口の「これからの改定」: 開いた時に hub.js が data/kaitei.json から作る
test('入口の「これからの改定」は、今日（JST）より後の 3 件を日付の順に、日付と題のまま。読めない時は空のまま', async () => {
  const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
  const root = path.join(__dirname, '..'), html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), src = fs.readFileSync(path.join(root, 'hub.js'), 'utf8');
  assert.match(html, /<section class="hub-sec yt-up" id="kaitei"[^>]*>\s*<h2 id="up-h">これからの改定<\/h2>\s*<ul class="yt-urows"><\/ul>\s*<p class="yt-uf"><a href="\.\/kaitei\/">改定カレンダー<\/a><\/p>/);
  const part = src.slice(src.indexOf("  var ul = document.querySelector('#kaitei"), src.lastIndexOf('})();'));
  const run = async (reply) => {
    const rows = [], el = () => ({ kids: [], append(...k) { this.kids.push(...k); } });
    const ctx = { document: { querySelector: () => ({ append: (li) => rows.push(li) }), createElement: el }, fetch: reply, Date };
    vm.runInNewContext(part, ctx); await new Promise((r) => setTimeout(r, 10));
    return rows.map((li) => [li.kids[0].textContent, li.kids[2].href, li.kids[2].textContent]);
  };
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' }), y = +today.slice(0, 4);
  const it = (date, title) => ({ date, title, url: 'https://yorozu-craft.com/seido-keisan/kaitei/#i-' + title });
  const items = [it('2000-01-01', '過去'), it(today, '今日'), it(`${y + 3}-04-01`, '丁'), it(`${y + 1}-01-01`, '甲'), it(`${y + 2}-01-01`, '乙'), it(`${y + 2}-07-01`, '丙')];
  assert.deepEqual(await run(async () => ({ json: async () => ({ items }) })), [[`${y + 1}-01-01`, '../seido-keisan/kaitei/#i-甲', '甲'], [`${y + 2}-01-01`, '../seido-keisan/kaitei/#i-乙', '乙'], [`${y + 2}-07-01`, '../seido-keisan/kaitei/#i-丙', '丙']]);
  assert.deepEqual(await run(async () => { throw new Error('x'); }), []);
});

test('税制改正大綱の案（Q-2599）: 一覧・.ics・次に変わる日に入らず、別の節に「大綱の案」として出る', () => {
  const drafts = V.PENDING.filter(p => p.draft);
  assert.equal(drafts.length, 3);
  const html = fs.readFileSync(path.join(root, 'kaitei/index.html'), 'utf8');
  const list = html.split('<!-- kaitei:list -->')[1].split('<!-- /kaitei:list -->')[0];
  const sec = html.split('id="taiko"')[1].split('</section>')[0];
  const pend = html.split('<!-- kaitei:pending -->')[1].split('<!-- /kaitei:pending -->')[0];
  const ics = fs.readFileSync(path.join(root, 'data/kaitei.ics'), 'utf8').replace(/\r\n /g, '');
  const json = JSON.parse(fs.readFileSync(path.join(root, 'data/kaitei.json'), 'utf8'));
  assert.match(sec, /法律になるまで、内容や時期が変わることがあります/);
  assert.match(sec, /2026年12月18日/);
  assert.doesNotMatch(sec, /<time|kt-add|data-date/);
  assert.equal((sec.match(/class="kt-status">大綱の案</g) || []).length, 3);
  for (const p of drafts) {
    assert.ok(p.when && p.pages && p.src.includes('taiko9') && p.date === undefined, p.title);
    assert.ok(sec.includes(p.title) && !list.includes(p.title) && !pend.includes(p.title) && !ics.includes(p.title), p.title);
    const j = json.pending.find(x => x.title === p.title);
    assert.equal(j.draft, true); assert.equal(j.when, p.when);
  }
  assert.ok(!ics.includes('jimin') && !/大綱/.test(ics));
  assert.equal(json.items.length, 39);
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 39);
  assert.equal(json.pending.filter(p => !p.draft).length, 2);
});

test('頁の頭の最終確認日と、配るデータの確認日が同じ日（Q-2672）', () => {
  const html = fs.readFileSync(path.join(root, 'kaitei/index.html'), 'utf8');
  assert.equal(html.match(/datetime="([\d-]+)" id="checked"/)[1], JSON.parse(fs.readFileSync(path.join(root, 'data/kaitei.json'), 'utf8')).checked);
});
