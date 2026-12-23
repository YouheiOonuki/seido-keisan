// 子どもの予防接種スケジュール（lib/yobosesshu.js・lib/yobosesshu-values.js）のテスト
// 期待値は 厚生労働省の事務連絡（平成26年3月11日）の例と、予防接種法施行令 3 条・定期接種実施要領（令和8年10月1日改正）を手で日付にしたもの
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Y = require('../lib/yobosesshu.js');
const V = require('../lib/yobosesshu-values.js');

test('事務連絡の例: 平成25年4月1日生まれ', () => {
  assert.equal(Y.reachMonths('2013-04-01', 1), '2013-04-30', '生後1月 ＝ 翌月の同日の前日');
  assert.equal(Y.reachMonths('2013-04-01', 3), '2013-06-30', '生後3月');
  assert.equal(Y.reachMonths('2013-04-01', 6), '2013-09-30', '生後6月');
  assert.equal(Y.reachMonths('2013-04-01', 12), '2014-03-31', '1歳に達した日 ＝ 誕生日の前日');
  assert.equal(Y.reachMonths('2013-01-31', 1), '2013-02-28', '翌月に同日が無いときは翌月の末日');
});

test('月末・うるう年', () => {
  assert.equal(Y.reachMonths('2024-02-29', 12), '2025-02-28');
  assert.equal(Y.reachMonths('2024-02-29', 48), '2028-02-28', '同じ日がある年は前日');
  assert.equal(Y.reachMonths('2026-08-31', 2), '2026-10-30');
  assert.equal(Y.reachMonths('2026-12-31', 2), '2027-02-28');
});

test('小学校就学の始期と MR 2期・HPV の年度', () => {
  assert.equal(Y.schoolStart('2020-04-01'), '2026-04-01', '4月1日生まれは早生まれ');
  assert.equal(Y.schoolStart('2020-04-02'), '2027-04-01');
  assert.equal(Y.schoolStart('2021-03-31'), '2027-04-01');
  const mr2 = V.VACCINES.find((v) => v.id === 'mr2').target;
  assert.equal(Y.resolve('2020-04-02', mr2[0]), '2026-04-01');
  assert.equal(Y.resolve('2020-04-02', mr2[1]), '2027-03-31');
  const hpv = V.VACCINES.find((v) => v.id === 'hpv').target;
  // 2014-04-02 生まれ: 12歳となる日 2026-04-01（2026年度）→ 2026-04-01〜、16歳となる日 2030-04-01（2030年度）→ 2031-03-31 まで
  assert.equal(Y.resolve('2014-04-02', hpv[0]), '2026-04-01');
  assert.equal(Y.resolve('2014-04-02', hpv[1]), '2031-03-31');
  // 2014-04-01 生まれ: 12歳となる日 2026-03-31（2025年度）
  assert.equal(Y.resolve('2014-04-01', hpv[0]), '2025-04-01');
});

test('2026-05-10 生まれの一覧（手で数えた日付）', () => {
  const s = Y.schedule('2026-05-10', '2026-10-03');
  const r = (id) => s.rows.find((x) => x.id === id);
  assert.deepEqual(r('hepb-0').std, { from: '2026-07-09', to: '2027-02-09' }, 'B型肝炎: 生後2月〜9月');
  assert.deepEqual(r('hepb-0').target, { from: '2026-05-10', to: '2027-05-09' }, '1歳に至るまで');
  assert.deepEqual(r('rota-0').std, { from: '2026-07-09', to: '2026-08-22' }, 'ロタ1回目: 生後2月〜出生14週6日後（+104日）');
  assert.deepEqual(r('rota-0').target, { from: '2026-06-21', to: '2026-12-20' }, '出生6週0日後〜32週0日後');
  assert.deepEqual(r('go-0').std, { from: '2026-07-09', to: '2026-12-09' }, '5種混合: 生後2月〜7月');
  assert.equal(r('go-0').target.to, '2033-11-09', '生後90月');
  assert.deepEqual(r('pcv-2').std, { from: '2027-05-09', to: '2027-08-09' }, '肺炎球菌の追加: 生後12月〜15月');
  assert.equal(r('pcv-0').target.to, '2031-05-09', '生後60月');
  assert.deepEqual(r('bcg-0').std, { from: '2026-10-09', to: '2027-01-09' }, 'BCG: 生後5月〜8月');
  assert.deepEqual(r('mr1-0').target, { from: '2027-05-09', to: '2028-05-09' }, 'MR1期: 生後12月〜24月');
  assert.deepEqual(r('vari-0').std, { from: '2027-05-09', to: '2027-08-09' });
  assert.equal(r('vari-0').target.to, '2029-05-09', '生後36月');
  assert.deepEqual(r('je1-0').std, { from: '2029-05-09', to: '2030-05-09' }, '日本脳炎: 3歳〜4歳に達するまで');
  assert.deepEqual(r('je1-0').target, { from: '2026-11-09', to: '2033-11-09' }, '生後6月〜90月');
  assert.deepEqual(r('mr2-0').target, { from: '2032-04-01', to: '2033-03-31' }, '2026-05-10 生まれは 2033 年 4 月に入学');
  assert.deepEqual(r('je2-0').target, { from: '2035-05-09', to: '2039-05-09' }, '9歳以上13歳未満');
  assert.deepEqual(r('dt2-0').std, { from: '2037-05-09', to: '2038-05-09' });
  assert.deepEqual(r('hpv-0').target, { from: '2038-04-01', to: '2043-03-31' });
  assert.deepEqual(r('hpv-0').std, { from: '2039-04-01', to: '2040-03-31' }, '13歳となる日の属する年度');
  // いまの状態
  assert.deepEqual(s.now.map((x) => x.id), ['hepb-0', 'go-0', 'pcv-0']);
  assert.equal(s.next.date, '2026-10-09');
  assert.deepEqual(s.next.rows.map((x) => x.id), ['bcg-0']);
  assert.deepEqual(s.late.map((x) => x.id), ['rota-0']);
  assert.equal(r('hepb-1').status, 'follow');
});

test('ロタの1回目: 出生14週6日後を過ぎたら、国がすすめていないことの文が付く（実施要領 第2の9（3）・厚生労働省「ロタウイルスワクチン」）', () => {
  // 2026-08-01 生まれ: 104 日後 2026-11-13（標準の終わり）、224 日後 2027-03-13（法の期間の終わり）
  const at = (today) => Y.schedule('2026-08-01', today).rows.filter((r) => r.vaccine === 'rota');
  const NOTE = '国は、出生15週0日後以降に1回目を始めることをすすめていません。まだ受けていなければ、医師に相談してください';
  assert.deepEqual(at('2026-11-13').map((r) => [r.status, r.lateNote]), [['now', ''], ['follow', '']], '当日まで');
  assert.deepEqual(at('2026-11-14').map((r) => [r.status, r.lateNote]), [['late', NOTE], ['follow', '']], '翌日から');
  assert.deepEqual(at('2027-03-13').map((r) => [r.status, r.lateNote]), [['late', NOTE], ['follow', '']], '法の期間の終わりの日');
  assert.deepEqual(at('2027-03-14').map((r) => [r.status, r.lateNote]), [['ended', ''], ['ended', '']], '法の期間の後');
  // ほかのワクチンの過ぎた回には付かない
  const late = Y.schedule('2024-12-01', '2026-12-22').late;
  assert.ok(late.length > 0);
  assert.deepEqual(late.filter((r) => r.lateNote), []);
});

test('ロタの期間の終わり: ロタリックス（1価）は出生24週0日後・ロタテック（5価）は32週0日後（厚生労働省「ロタウイルスワクチン」Q8 の例: 3月1日生まれ → 8月16日・10月11日）', () => {
  const r = Y.schedule('2026-03-01', '2026-06-01').rows.find((x) => x.id === 'rota-0');
  assert.deepEqual(r.ends, [{ label: 'ロタリックス（1価）', to: '2026-08-16' }, { label: 'ロタテック（5価）', to: '2026-10-11' }]);
  assert.equal(r.ends[1].to, r.target.to, '遅いほうが期間の終わりと同じ');
});

test('小児の肺炎球菌: 始める月齢ごとの回数（実施要領 第2の5（1）〜（4））', () => {
  // 2026-05-10 生まれ: 生後7月 2026-12-09、12月 2027-05-09、24月 2028-05-09、60月 2031-05-09
  const at = (d) => { const l = Y.schedule('2026-05-10', d).rows.find((x) => x.id === 'pcv-0').lateStart; return l && [l.times, l.to]; };
  assert.equal(at('2026-12-09'), null, '標準の時期の間は出さない');
  assert.deepEqual(at('2026-12-10'), [3, '2027-05-09'], '7月に至った日の翌日から: 初回2回と追加1回');
  assert.deepEqual(at('2027-05-09'), [3, '2027-05-09'], '12月に至った日まで');
  assert.deepEqual(at('2027-05-10'), [2, '2028-05-09']);
  assert.deepEqual(at('2028-05-09'), [2, '2028-05-09']);
  assert.deepEqual(at('2028-05-10'), [1, '2031-05-09']);
  assert.deepEqual(at('2031-05-09'), [1, '2031-05-09']);
  assert.equal(at('2031-05-10'), null, '期間が終わった後は出さない');
  const others = Y.schedule('2024-12-01', '2026-12-22').rows.filter((r) => r.lateStart).map((r) => r.id);
  assert.deepEqual(others, ['pcv-0'], 'ほかの行には付かない');
});

test('間隔の数え方: 27日以上は28日後から、3か月以上は3か月後の同じ日から（同じ日が無ければ翌月の1日）', () => {
  assert.equal(Y.after('2026-10-01', { days: 27 }), '2026-10-29', '4 週間後の同じ曜日');
  assert.equal(Y.after('2026-11-25', { days: 139 }), '2027-04-14', '20 週間後の同じ曜日');
  assert.equal(Y.after('2026-10-15', { months: 1 }), '2026-11-15');
  assert.equal(Y.after('2026-10-31', { months: 1 }), '2026-12-01', '11 月 31 日は無い');
  assert.equal(Y.after('2026-11-30', { months: 3 }), '2027-03-01', '平年の 2 月');
  assert.equal(Y.after('2027-11-29', { months: 3 }), '2028-02-29', 'うるう年の 2 月');
  assert.equal(Y.after('2027-11-30', { months: 3 }), '2028-03-01');
});

test('全部の回が期間の内に入る 1 回目の最後の日', () => {
  const at = (birth, today, id) => { const l = Y.schedule(birth, today).rows.find((x) => x.id === id).lastStart; return l && [l.to, l.passed]; };
  // B型肝炎: 2026-04-15 生まれの期間は 2027-04-14 まで。140 日前は 2026-11-25
  assert.deepEqual(at('2026-04-15', '2026-11-24', 'hepb-0'), ['2026-11-25', false], '前日');
  assert.deepEqual(at('2026-04-15', '2026-11-25', 'hepb-0'), ['2026-11-25', false], '当日');
  assert.deepEqual(at('2026-04-15', '2026-11-26', 'hepb-0'), ['2026-11-25', true], '翌日');
  assert.deepEqual(at('2026-04-15', '2027-04-14', 'hepb-0'), ['2026-11-25', true], '期間の終わりの日');
  assert.equal(at('2026-04-15', '2027-04-15', 'hepb-0'), null, '期間の後は出さない');
  // 水痘: 期間の終わりの 3 か月前の同じ日。2 月 29 日生まれは 2027-02-28 まで
  assert.deepEqual(at('2024-01-10', '2026-10-09', 'vari-0'), ['2026-10-09', false]);
  assert.deepEqual(at('2024-01-10', '2026-10-10', 'vari-0'), ['2026-10-09', true]);
  assert.deepEqual(at('2024-02-29', '2026-12-22', 'vari-0'), ['2026-11-28', true]);
  assert.deepEqual(at('2025-03-01', '2026-12-22', 'vari-0'), ['2027-11-29', false], '期間の終わりがうるう年の 2 月 29 日');
  assert.deepEqual(at('2023-06-01', '2026-02-28', 'vari-0'), ['2026-02-28', false], '終わりが 5 月 31 日: 2 月 28 日の 3 か月後は 5 月 28 日、3 月 1 日の 3 か月後は 6 月 1 日');
  // 5種混合: 21 日・21 日・6 か月。2024-01-10 生まれは 2031-07-09 まで → 3 回目 2031-01-09 → 1 回目 2030-11-28
  assert.deepEqual(at('2024-01-10', '2026-12-22', 'go-0'), ['2030-11-28', false]);
  // 日本脳炎 1 期: 7 日・6 か月 → 2 回目 2031-01-09 → 1 回目 2031-01-02
  assert.deepEqual(at('2024-01-10', '2026-12-22', 'je1-0'), ['2031-01-02', false]);
  // HPV: 1 か月・3 か月。年度の末日 3 月 31 日の 4 か月前 → 11 月 30 日
  assert.deepEqual(at('2010-06-10', '2026-11-30', 'hpv-0'), ['2026-11-30', false]);
  assert.deepEqual(at('2010-06-10', '2026-12-01', 'hpv-0'), ['2026-11-30', true]);
  // 1 日遅らせると期間を出る事を、生まれた日 2 年分で
  for (let t = Date.UTC(2023, 0, 1); t < Date.UTC(2025, 0, 1); t += 86400000) {
    const birth = new Date(t).toISOString().slice(0, 10);
    for (const v of V.VACCINES.filter((x) => x.lastStart)) {
      const r = Y.schedule(birth, birth).rows.find((x) => x.id === v.id + '-0');
      const fin = (d) => { const ds = [d]; v.steps.forEach((s, i) => ds.push(Y.after(ds[s.from ?? i], s))); return ds.at(-1); };
      const next = new Date(Date.parse(r.lastStart.to) + 86400000).toISOString().slice(0, 10);
      assert.ok(fin(r.lastStart.to) <= r.target.to && fin(next) > r.target.to, birth + ' ' + v.id);
    }
  }
  // 出さないもの: ロタ・肺炎球菌・1 回のワクチン
  assert.deepEqual(Y.schedule('2026-04-15', '2026-12-22').rows.filter((r) => r.lastStart).map((r) => r.id), ['hepb-0', 'go-0', 'vari-0', 'je1-0', 'hpv-0']);
});

test('受けた日から次の回の最初の日（いちばん短い間隔）', () => {
  const at = (birth, id, given, today = '2026-12-22') => { const p = Y.progress(birth, id, given, today); return p.error ? p.error.kind + p.error.index : p.next ? [p.next.label, p.next.state, p.next.from, p.next.std && p.next.std.to] : 'done'; };
  assert.equal(Y.progress('2026-04-15', 'hepb', ['', ''], '2026-12-22'), null, '入れなければ何も出さない');
  assert.deepEqual(Y.schedule('2026-04-15', '2026-12-22', { hepb: ['', '', ''] }), Y.schedule('2026-04-15', '2026-12-22'), '空の欄は、入れない時と同じ');
  // B型肝炎: 2 回目は 28 日後、3 回目は 1 回目の 140 日後
  assert.deepEqual(at('2026-04-15', 'hepb', ['2026-06-20']), ['2回目', 'date', '2026-07-18', '2027-01-14']);
  assert.deepEqual(at('2026-04-15', 'hepb', ['2026-06-20', '2026-07-18']), ['3回目', 'date', '2026-11-07', '2027-01-14']);
  assert.equal(at('2026-04-15', 'hepb', ['2026-06-20', '2026-07-17']), 'short1', '27 日後は、間が 26 日');
  assert.equal(at('2026-04-15', 'hepb', ['2026-06-20', '2026-07-18', '2026-11-07']), 'done');
  assert.equal(at('2026-04-15', 'hepb', ['2026-06-20', '2026-07-18', '2026-11-06']), 'short2');
  // 2 回目が遅れて、1 回目から 140 日後が 2 回目の 28 日後より前になる時は出さない
  assert.deepEqual(at('2026-04-15', 'hepb', ['2026-06-20', '2026-10-10']), ['3回目', 'date', '2026-11-07', '2027-01-14']);
  assert.equal(at('2026-04-15', 'hepb', ['2026-06-20', '2026-10-11'])[1], 'ask');
  // 間隔をあけると期間の後: 当日（終わりの日ちょうど）と翌日
  assert.deepEqual(at('2024-01-10', 'vari', ['2026-10-09']), ['2回目', 'date', '2027-01-09', null]);
  assert.deepEqual(at('2024-01-10', 'vari', ['2026-10-10']).slice(1, 3), ['over', '2027-01-10']);
  assert.equal(at('2024-01-10', 'vari', ['2026-10-09'], '2027-01-10')[1], 'ended', '期間の終わりの翌日');
  // 月末・うるう年
  assert.equal(at('2025-06-10', 'vari', ['2026-11-30'])[2], '2027-03-01');
  assert.equal(at('2025-06-10', 'vari', ['2027-11-30'], '2027-12-22')[2], '2028-03-01');
  assert.equal(at('2025-06-10', 'vari', ['2027-11-29'], '2027-12-22')[2], '2028-02-29');
  // 5種混合: 標準は 20〜56 日・6〜18 か月
  assert.deepEqual(at('2026-04-15', 'go', ['2026-12-01']), ['初回 2回目', 'date', '2026-12-22', '2027-01-27']);
  assert.deepEqual(at('2026-04-15', 'go', ['2026-07-01', '2026-07-22', '2026-08-31']), ['追加', 'date', '2027-03-01', '2028-03-01']);
  // 欄の誤り
  assert.equal(at('2026-04-15', 'hepb', ['', '2026-07-18']), 'order0');
  assert.equal(at('2026-04-15', 'hepb', ['2026-07-18', '2026-07-18']), 'order1');
  assert.equal(at('2026-04-15', 'hepb', ['2026-12-23']), 'future0');
  assert.notEqual(at('2026-04-15', 'hepb', ['2026-12-22']), 'future0', '今日は入る');
  assert.equal(at('2026-04-15', 'go', ['2026-06-13']), 'range0', '生後2か月に達する日の前日');
  assert.deepEqual(at('2026-04-15', 'go', ['2026-06-14'])[0], '初回 2回目');
  assert.equal(at('2026-04-15', 'bcg', ['2026-10-01']), 'done');
  // ロタ: 種類は聞かない。終わりの日は 2 つ、3 回目はロタテックだけ
  assert.deepEqual(Y.progress('2026-10-15', 'rota', ['2026-12-20'], '2026-12-22').next.ends.map((e) => e.to), ['2027-04-01', '2027-05-27']);
  assert.deepEqual(Y.progress('2026-08-01', 'rota', ['2026-10-01', '2026-10-29'], '2026-12-22').next.ends.map((e) => e.label), ['ロタテック（5価）']);
});

test('期間の後になる回: 間隔から数えた最初の日と、期間の終わりから何日後か（yorozu-plans Q-2420）', () => {
  const overs = (birth, id, given, today) => Y.progress(birth, id, given, today).next.overs.map((o) => [o.label, o.from, o.to, o.days]);
  // 手で数えた 3 例
  // B型肝炎 2026-12-01 → 140 日後: 12月の残り 30・1月 31・2月 28・3月 31 で 3/31 が 120 日後、4/20 が 140 日後。終わりは 1 歳の誕生日の前日 4/14 → 6 日後
  assert.deepEqual(overs('2026-04-15', 'hepb', ['2026-12-01'], '2026-12-23'), [['3回目', '2027-04-20', '2027-04-14', 6]]);
  // 水痘 2026-12-01 → 3 か月後の同じ日 2027-03-01。終わりは 3 歳の誕生日の前日 1/9 → 1月の残り 22・2月 28・3/1 で 51 日後
  assert.deepEqual(overs('2024-01-10', 'vari', ['2026-12-01'], '2026-12-23'), [['2回目', '2027-03-01', '2027-01-09', 51]]);
  // HPV 2010-12-15 生まれ（終わりは 16 歳の年度の末日 2027-03-31）: 2026-12-10 → 2 回目 2027-01-10 → 3 か月後 4/10 → 10 日後
  assert.deepEqual(overs('2010-12-15', 'hpv', ['2026-12-10'], '2026-12-23'), [['3回目', '2027-04-10', '2027-03-31', 10]]);
  // 境目: 終わりの日ちょうどなら出ない、翌日なら 1 日後
  assert.deepEqual(overs('2026-04-15', 'hepb', ['2026-11-25'], '2026-12-23'), []);
  assert.deepEqual(overs('2026-04-15', 'hepb', ['2026-11-26'], '2026-12-23'), [['3回目', '2027-04-15', '2027-04-14', 1]]);
  // 2 回目が遅れて、3 回目が 2 回目から 27 日あかない時は日を出さない（間隔が実施要領の字に無い）
  const x = Y.progress('2026-04-15', 'hepb', ['2026-12-01'], '2027-04-01').next;
  assert.deepEqual([x.tail, x.overs], [true, []]);
  assert.ok(show('2026-04-15', '2027-04-01', { 'hepb-0': '2026-12-01' }).next.endsWith('その後の回は、間隔をあけると期間の後になります。医師か市区町村に相談してください。</li>'));
  // 画面: 次の回の行と、一覧の 3 回目の行
  const s = show('2026-04-15', '2026-12-23', { 'hepb-0': '2026-12-01' });
  assert.equal(s.next, '<li>B型肝炎（2回目）: 2026/12/29 から。標準の時期は 2026/12/29〜2027/1/14、定期接種は 2027/4/14まで。</li><li>B型肝炎（3回目）: 最初の日は、間隔から数えて 2027/4/20 で、定期接種の終わり（2027/4/14）の6日後です。医師か市区町村に相談してください。</li>');
  assert.ok(s.table.includes('<span class="dose">3回目</span> <span class="st st-ask">相談</span><small>1回目から139日以上。最初の日は、間隔から数えて 2027/4/20 で、定期接種の終わり（2027/4/14）の6日後</small>'), s.table);
  assert.equal(s.table.split('）の6日後').length, 2, '一覧では 3 回目の行だけ');
  assert.ok(!/受けられ|任意/.test(s.next + s.table));
});

test('受けた日: 肺炎球菌の始める月齢ごとの回数（実施要領 第2の5）と HPV の 2 回・3 回（第2の6（3））', () => {
  const p = (birth, id, given, today = '2026-12-22') => Y.progress(birth, id, given, today);
  // 2025-01-10 生まれ: 生後7月 2025-08-09、12月 2026-01-09、24月 2027-01-09
  assert.equal(p('2025-01-10', 'pcv', ['2025-08-09']).labels.length, 4);
  assert.equal(p('2025-01-10', 'pcv', ['2025-08-10']).labels.length, 3);
  assert.equal(p('2025-01-10', 'pcv', ['2026-01-09']).labels.length, 3);
  assert.deepEqual(p('2025-01-10', 'pcv', ['2026-01-10']).labels, ['1回目', '2回目']);
  assert.equal(p('2025-01-10', 'pcv', ['2026-01-10']).next.from, '2026-03-12', '61 日後');
  assert.deepEqual(p('2025-01-10', 'pcv', ['2027-01-10'], '2027-01-20').labels, ['1回']);
  // 初回 2 回目が生後 12 か月を超えたら 3 回目は無い
  assert.equal(p('2025-01-10', 'pcv', ['2025-04-01', '2026-01-09']).next.label, '初回 3回目');
  assert.equal(p('2025-01-10', 'pcv', ['2025-04-01', '2026-01-10']).next.label, '追加');
  // 追加は 60 日以上あけ、生後 12 か月に至った日以降
  assert.equal(p('2025-01-10', 'pcv', ['2025-04-01', '2025-05-01', '2025-06-01']).next.from, '2026-01-09');
  // 初回の残りは生後 24 か月まで
  assert.equal(p('2025-01-10', 'pcv', ['2025-04-01'], '2027-01-09').next.state, 'date');
  assert.equal(p('2025-01-10', 'pcv', ['2025-04-01'], '2027-01-10').next.state, 'ask');
  // HPV: 2011-12-10 生まれが 15 歳に達するのは 2026-12-09
  const a = p('2011-12-10', 'hpv', ['2026-12-09']).next, b = p('2011-12-10', 'hpv', ['2026-12-10']).next;
  assert.deepEqual(a.two, { from: '2027-05-09', usual: '2027-06-09' });
  assert.deepEqual([a.from, a.usual], ['2027-01-09', '2027-02-09']);
  assert.equal(b.two, null, '15 歳に達した日の翌日からは 3 回');
  assert.equal(p('2013-06-10', 'hpv', ['2026-06-01', '2026-11-01']).next, null, '5 か月以上あけて 2 回');
  assert.deepEqual([p('2013-06-10', 'hpv', ['2026-06-01', '2026-10-31']).next.from], ['2027-01-31'], '5 か月に足りなければ 3 回目');
  // 標準の 2 か月後に受けると 3 回目が期間の後になる時は、標準の日を出さない
  assert.equal(p('2010-06-10', 'hpv', ['2026-11-30']).next.usual, '');
});

// 画面の app.js を替え玉の上で走らせ、面・「いまの時期」・一覧の字を返す
const vm = require('node:vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const show = (birth, now, given = {}) => {
  const els = {};
  const el = (id) => (els[id] = els[id] || { value: '', textContent: '', innerHTML: '', hidden: false, tBodies: [{ innerHTML: '' }], classList: { add() {}, toggle() {}, remove() {} }, addEventListener() {}, appendChild() {} });
  el('birth').value = birth;
  for (const [id, d] of Object.entries(given)) el('g-' + id).value = d;
  class D extends Date { constructor(...a) { super(...(a.length ? a : [now + 'T03:00:00Z'])); } static now() { return Date.parse(now + 'T03:00:00Z'); } }
  const w = { ScreenParts: { fixbar: () => () => {} }, ScreenV3: { others: require('../screen-v3.js').others, num(id, t, u) { el(id).textContent = t + u; }, word(id, t) { el(id).textContent = t; }, example() {} }, Yobosesshu: Y, YobosesshuValues: V };
  vm.runInNewContext(read('yobosesshu/app.js'), { window: w, document: { getElementById: el, createTextNode: (t) => t, documentElement: el('html') }, Date: D });
  // 折らない印（.nb・.paren）は字の検査では外す
  for (const e of [els['r-late'], els['r-now'], els['r-next-list'], els.sched.tBodies[0]]) if (e) e.innerHTML = e.innerHTML.replace(/<span class="(?:nb|paren)">((?:(?!<\/?span).)*)<\/span>/g, '$1').replace(/<span class="paren">((?:(?!<\/?span).)*)<\/span>/g, '$1');
  return { late: els['r-late'].innerHTML, table: els.sched.tBodies[0].innerHTML, big: els['r-big'].textContent, lead: els['r-lead'].textContent, line: els.next.hidden ? null : els['next-pre'].textContent, end: els['r-detail'].hidden ? null : els['r-detail'].textContent, now: els['r-now'].innerHTML, next: els['r-next'].hidden ? '' : els['r-next-list'].innerHTML, els };
};

test('画面: すすめていない回は「まだ定期接種の期間内」の並びに出さない', () => {
  const LINE = '<li>ロタ（1回目）: 国は、出生15週0日後以降に1回目を始めることをすすめていません。まだ受けていなければ、医師に相談してください。</li>';
  const LAST = '<li>全部の回が間に合う、1回目の最後の日（間隔から計算）: B型肝炎 2027/3/13。</li>';
  assert.equal(show('2026-08-01', '2026-11-13').late, LAST, '当日まで。標準の時期の 5種混合の、何年も先の日は出さない');
  const next = show('2026-08-01', '2026-11-14');
  assert.equal(next.late, LINE + LAST, '翌日から');
  assert.ok(next.table.includes('出生14週6日後まで。国は、出生15週0日後以降に'), '印刷する一覧にも出る');
  assert.ok(next.table.includes('27日以上（ロタリックスは2回、ロタテックは3回）'), '2・3回目の案内はそのまま');
  assert.ok(!show('2026-08-01', '2027-03-14').late.includes('ロタ'), '法の期間の後');
  // ロタと、ほかの過ぎた回が並ぶ時（2026-05-10 生まれの 2026-12-12: 5種混合・肺炎球菌の標準は 12-09 まで、ロタの期間は 12-20 まで）
  const both = show('2026-05-10', '2026-12-12').late;
  assert.ok(both.startsWith(LINE + '<li>標準の時期を過ぎて、まだ定期接種の期間内: 5種混合（初回 1回目）2033/11/9まで'), both);
  assert.equal(both.split('ロタ').length, 2, 'ロタは 1 度だけ');
  // ロタの終わりの日は、幅で隠れる class="tt" の外に 2 つ出る
  assert.ok(next.table.includes('<small>定期接種 ロタリックス（1価）は 2027/1/16まで、ロタテック（5価）は 2027/3/13まで</small>'));
  // 肺炎球菌の回数は、標準の時期の間は出ず、過ぎたら注意と一覧の両方に出る
  assert.ok(!/これから始める回数/.test(next.late + next.table));
  const pcv = show('2024-12-01', '2026-12-22');
  assert.ok(pcv.late.includes('<li>小児肺炎球菌: まだ1回も受けていなければ、これから始める回数は1回（2029/11/30までに受ける時）。</li>'), pcv.late);
  assert.equal(pcv.table.split('これから始める回数は1回').length, 2);
  // 全部の回が期間の内に入る 1 回目の最後の日: 過ぎた子には相談の 1 文、まだの子には日付
  const b = show('2026-04-15', '2026-12-22');
  assert.ok(b.late.startsWith('<li>B型肝炎（1回目）: 全部の回が間に合うのは、1回目を2026/11/25までに受けた場合（間隔から計算）。この日を過ぎています。まだ1回目を受けていなければ、医師か市区町村に相談してください。</li>'), b.late);
  assert.ok(b.late.endsWith('<li>全部の回が間に合う、1回目の最後の日（間隔から計算）: 5種混合 2033/3/3。</li>'), b.late);
  assert.equal(b.table.split('1回目を2026/11/25までに受けた場合（間隔から計算）。この日を過ぎています').length, 2);
  const v = show('2024-01-10', '2026-12-22').late;
  assert.ok(v.includes('<li>水痘（1回目）: 全部の回が間に合うのは、1回目を2026/10/9までに受けた場合'), v);
  assert.ok(!v.includes('水痘（1回目）2027/1/9まで'), '「まだ期間内」の並びには入れない');
  assert.ok(!/受けられ|任意/.test(b.late + v), '受けられるかどうかは書かない（D1963）');
  // 答えの面（yorozu-plans D2033・Q-2401）: 数か日付 1 つと、その回。受けられるかどうかは言わない（D1963）
  const face = (x) => [x.lead, x.big, x.line, x.end];
  const two = show('2026-10-22', '2026-12-22');
  assert.deepEqual(face(two), ['いま標準の時期のワクチン', '4つ', 'B型肝炎・ロタ・5種混合・小児肺炎球菌の1回目。', null]);
  assert.ok(two.now.startsWith('<li>B型肝炎（1回目）: 標準の時期は 2027/7/21まで。</li>') && two.now.endsWith('<li>次に標準の時期に入るのは 2027/3/21 の BCG（1回）。</li>'), two.now);
  assert.deepEqual(face(show('2024-10-01', '2026-12-22')), ['次の標準の時期', '2027年9月30日', '日本脳炎 1期の1・2回目。', '水痘の定期接種は、2027年9月30日まで。']);
  assert.deepEqual(face(show('2018-11-01', '2026-12-22')).slice(0, 3), ['次の標準の時期', '2027年10月31日', '日本脳炎 2期。']);
  assert.equal(show('2019-05-01', '2026-12-22').big, '2028年4月30日', '今年でない日には年を付ける');
  // 前の回から間隔をあけている回
  assert.deepEqual(face(show('2022-10-01', '2026-12-22', { 'je1-0': '2026-12-20' })).slice(0, 3), ['次の標準の時期', '12月27日', '日本脳炎 1期の2回目。']);
  // 標準の時期は全部過ぎて、期間内の回が在る
  const last = show('2011-05-01', '2026-12-22');
  assert.deepEqual(face(last), ['定期接種の期間の終わり', '2028年3月31日', 'HPV（女子）。', '全部の回を受けるなら、1回目は2027年11月30日まで。']);
  assert.ok(last.late.includes('HPV（女子） 2027/11/30。'), last.late);
  assert.ok(last.now.includes('標準的な時期はすべて過ぎています'));
  const over = show('2010-04-02', '2027-04-01');
  assert.deepEqual([face(over), over.now, over.late], [['定期接種の期間内の回', 'なし', null, null], '<li>定期接種の期間はすべて終わっています。</li>', '']);
  // 生年月日が今日より後・空の時は、表と印刷のボタンを出さない
  const future = show('2027-01-01', '2026-12-22');
  assert.deepEqual([face(future), future.els['list-card'].hidden, future.table], [['生年月日が今日より後です', '—', null, null], true, '']);
  assert.equal(two.els['list-card'].hidden, false);
  assert.ok(!two.table.includes('これから'), '「これから」の印は出さない');
  // 受けた日を入れると、次の回の日付が並び、「いまの時期」は受けた回を飛ばす
  assert.equal(b.next, '', '入れなければ出ない');
  const g = show('2026-04-15', '2026-12-22', { 'hepb-0': '2026-06-20', 'hepb-1': '2026-07-20', 'go-0': '2026-12-10' });
  assert.deepEqual(face(g), ['いま標準の時期のワクチン', '1つ', 'B型肝炎の3回目。', null]);
  assert.ok(g.now.startsWith('<li>B型肝炎（3回目）: 標準の時期は 2027/1/14まで。</li>'), g.now);
  assert.equal(g.next, '<li>B型肝炎（3回目）: 2026/11/7 から。標準の時期は 2026/11/7〜2027/1/14、定期接種は 2027/4/14まで。</li>'
    + '<li>5種混合（初回 2回目）: 2026/12/31 から。標準の時期は 2026/12/31〜2027/2/5、定期接種は 2033/10/14まで。</li>');
  assert.ok(!/B型肝炎|5種混合/.test(g.late), '1 回目の案内は消える: ' + g.late);
  assert.ok(g.table.includes('<span class="dose">2回目</span> <b>2026/7/20</b><span class="st st-done">受けた</span>'));
  assert.equal(g.els['g-hepb-2-f'].hidden, false);
  assert.equal(g.els['g-go-2-f'].hidden, true, '次の回の欄まで');
  assert.ok(g.table.includes('<span class="dose">追加</span> <small>初回の3回目から6か月以上（標準は6〜18か月）</small>'), 'その後の回は間隔の文');
  const h = show('2013-06-10', '2026-12-22', { 'hpv-0': '2026-12-01' });
  assert.deepEqual(face(h), ['次の回の最初の日', '2027年1月1日', 'HPV（女子）の2回目。', null]);
  assert.ok(!h.now.includes('すべて過ぎています'), '次の回が在る子に出さない');
  assert.equal(h.next, '<li>HPV（女子・2回目）: 2回で終える時は 2027/5/1 から（標準は 2027/6/1）、3回受ける時は 2027/1/1 から（標準は 2027/2/1）。定期接種は 2030/3/31まで。</li>');
  const bad = show('2026-04-15', '2026-12-22', { 'hepb-0': '2026-06-20', 'hepb-1': '2026-07-17' });
  assert.equal(bad.els['g-hepb-1-e'].textContent, '決まった間隔より短い日です。母子健康手帳で日を確かめてください。');
  assert.equal(bad.els['g-hepb-2-f'].hidden, true, '合わない日の次の欄は出さない');
  assert.equal(h.els['g-hepb'].hidden, true, '期間が終わったワクチンの欄は出さない');
  assert.equal(b.els['g-mr1'].hidden, true, '期間が始まる前の欄は出さない');
  assert.equal(bad.next, '', '合わない日からは数えない');
  assert.ok(show('2024-01-10', '2026-12-22', { 'vari-0': '2026-12-01' }).next.includes('水痘（2回目）: 最初の日は、間隔から数えて 2027/3/1 で、定期接種の終わり（2027/1/9）の51日後です。医師か市区町村に相談してください。'));
  assert.ok(!/受けられ|任意/.test(g.next + bad.late));
  // HPV は女子だけが対象（施行令 3 条）。幅で隠れない所と、過ぎた回の並びに「女子」が出る
  assert.ok(next.table.includes('<small>定期接種（女子） 2043/3/31まで</small>'));
  assert.equal(next.table.split('定期接種（女子）').length, 2, 'HPV の行だけ');
  const hpv = show('2012-06-10', '2026-12-22').late;
  assert.ok(hpv.includes('HPV（女子・1回目）2029/3/31まで'), hpv);
});

test('画面: 0〜18 歳のどの日でも、面の答えと下の「いまの時期」が食い違わない', () => {
  const add = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
  const seen = {};
  const check = (x, at) => {
    const lis = [...x.now.matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1]), now = lis.filter((t) => t.includes(': 標準の時期は ')), next = lis.find((t) => t.startsWith('次に標準の時期に入るのは '));
    const names = (t) => t.replace(/（女子）/g, '').split(/の|・|と|。|、/)[0];
    const day = (s) => { const [, y, m, d] = s.match(/^(?:(\d+)年)?(\d+)月(\d+)日$/); return [y, m, d]; };
    const same = (big, slash) => { const [y, m, d] = day(big), p = slash.split('/'); return (!y || y === p[0]) && m === p[1] && d === p[2]; };
    seen[x.lead] = (seen[x.lead] || 0) + 1;
    if (x.lead === 'いま標準の時期のワクチン') { assert.equal(x.big, new Set(now.map((t) => t.replace(/（(?!女子）).*$/, ''))).size + 'つ', at); assert.ok(now[0].startsWith(names(x.line)), at + x.line); return; }
    assert.equal(now.length, 0, at + ' 標準の時期の回が在るのに面が ' + x.lead);
    if (x.lead === '前の回から間隔があいた回') { assert.ok(x.next.includes(' から'), at); return; }
    if (x.lead === '次の回の最初の日') { assert.ok(x.next.includes(names(x.line)), at); return; }
    if (x.lead === '次の標準の時期') {
      assert.ok(next && same(x.big, next.match(/\d+\/\d+\/\d+/)[0]) && next.includes(names(x.line)), at + next);
      // 先に終わる期間は、下の一覧の期間の終わりと同じ日
      if (x.end) { const [, n, d] = x.end.match(/^(.+)の定期接種は、(.+)まで。$/); assert.ok(x.late.includes(names(n)) || x.next.includes(names(n)), at + x.end); assert.ok([...x.table.matchAll(/(\d+\/\d+\/\d+)まで/g)].some((m) => same(d, m[1])), at + d); }
      return;
    }
    assert.equal(next, undefined, at + ' 先に標準の時期が在るのに面が ' + x.lead);
    if (x.lead === '定期接種の期間の終わり') { assert.ok(x.late.includes(names(x.line)) || x.next.includes(names(x.line)), at + x.line); assert.ok([...x.table.matchAll(/(\d+\/\d+\/\d+)まで/g)].some((m) => same(x.big, m[1])), at + x.big); if (x.end) assert.ok(same(x.end.match(/1回目は(.+?)まで/)[1], x.late.match(/（間隔から計算）: .*?(\d+\/\d+\/\d+)。/)[1]), at + x.end); return; }
    assert.deepEqual([x.lead, x.big], ['定期接種の期間内の回', 'なし'], at);
    assert.ok(!/期間内|標準の時期/.test(x.late), at + x.late);
  };
  for (const birth of ['2020-04-02', '2021-02-28', '2020-02-29', '2022-08-31']) for (let n = 0; n < 18.5 * 365; n += n < 800 ? 7 : 29) check(show(birth, add(birth, n)), birth + ' + ' + n + ' 日 ');
  // 受けた日を入れた子（1 回目だけ・2 回目まで）
  for (let n = 100; n < 6 * 365; n += 23) {
    const birth = '2021-05-10', d = (k) => add(birth, k), g = { 'hepb-0': d(62), 'rota-0': d(62), 'go-0': d(62), 'pcv-0': d(62) };
    if (n > 200) Object.assign(g, { 'hepb-1': d(95), 'go-1': d(95), 'pcv-1': d(95), 'bcg-0': d(160) });
    if (n > 500) Object.assign(g, { 'mr1-0': d(370), 'vari-0': d(370) });
    check(show(birth, d(n), g), 'given + ' + n + ' 日 ');
  }
  assert.ok(Object.keys(seen).length >= 5, JSON.stringify(seen));
});

test('状態の境目（両端の日を含む）', () => {
  const std = { from: '2026-07-09', to: '2026-12-09' }, target = { from: '2026-07-09', to: '2033-11-09' };
  assert.equal(Y.status('2026-07-08', std, target), 'before');
  assert.equal(Y.status('2026-07-09', std, target), 'now');
  assert.equal(Y.status('2026-12-09', std, target), 'now');
  assert.equal(Y.status('2026-12-10', std, target), 'late');
  assert.equal(Y.status('2033-11-09', std, target), 'late');
  assert.equal(Y.status('2033-11-10', std, target), 'ended');
  assert.equal(Y.schedule('2026-02-30', '2026-10-03'), null, 'ない日付');
});

test('値のファイル: 確認日・出典・すべてのワクチンに出典の鍵', () => {
  assert.match(V.CHECKED, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(V.STALE_MONTHS, 12);
  const keys = new Set(V.SOURCES.map((s) => s.key));
  for (const s of V.SOURCES) assert.match(s.url, /^https:\/\//);
  for (const v of V.VACCINES) for (const k of v.src) assert.ok(keys.has(k), v.id + ' ' + k);
  assert.equal(V.VACCINES.length, 12);
});

test('ページの決まり: 保存しない・医療の NG 語・リンク・sitemap・一覧', () => {
  const root = path.join(__dirname, '..');
  const js = fs.readFileSync(path.join(root, 'yobosesshu', 'app.js'), 'utf8') + fs.readFileSync(path.join(root, 'lib', 'yobosesshu.js'), 'utf8');
  assert.ok(!/localStorage|indexedDB/.test(js.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')), '保存しない（消すボタンは不要）');
  const visible = (h) => h.replace(/^[\s\S]*?<body\b[^>]*>/i, '').replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/<style\b[\s\S]*?<\/style>/gi, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '');
  for (const f of ['index.html', 'guide.html']) {
    const h = fs.readFileSync(path.join(root, 'yobosesshu', f), 'utf8');
    // 「予防接種」は法令の名前（予防接種法）なので除き、効能の語が無いこと（REVIEW C7 R4 の語）
    const t = visible(h).split('予防接種').join('');
    assert.deepEqual(t.match(/診断|改善|予防|効果|治る|若返/g), null, f);
    assert.ok(h.includes('href="../../about.html"') && h.includes('href="../../privacy-policy.html"'), f);
    assert.equal((h.match(/beacon\.min\.js/g) || []).length, 1, f);
    assert.ok(h.includes(`<link rel="canonical" href="https://yorozu-craft.com/seido-keisan/yobosesshu/${f === 'index.html' ? '' : f}">`), f);
  }
  // 画面の値の文にも NG 語が無い
  const vt = JSON.stringify(V.VACCINES) + JSON.stringify(V.OUT_OF_SCOPE);
  assert.deepEqual(vt.split('予防接種').join('').match(/診断|改善|予防|効果|治る|若返/g), null);
  const guide = fs.readFileSync(path.join(root, 'yobosesshu', 'guide.html'), 'utf8');
  for (const o of V.OUT_OF_SCOPE) assert.ok(guide.includes(o), '使い方ページの対象外: ' + o);
  const sm = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
  assert.ok(sm.includes('/seido-keisan/yobosesshu/</loc>') && sm.includes('/seido-keisan/yobosesshu/guide.html</loc>'));
  const hub = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(hub.includes('href="./yobosesshu/"'));
});
