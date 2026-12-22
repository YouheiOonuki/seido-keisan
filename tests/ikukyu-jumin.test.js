// 育休・産休の間に払う住民税のテスト（yorozu-plans Q-2324）: node --test tests/*.test.js
// 払い方は地方税法 320条・321条の3・321条の5・321条の7。年額は lib/juminzei.js と同じ額になること
const test = require('node:test');
const assert = require('node:assert/strict');
const I = require('../lib/ikukyu.js');
const J = require('../lib/juminzei.js');
const { plan } = require('../lib/ikukyu-jumin.js');

const run = (o) => plan(I.calc(o));
const list = (p) => p.pays.map((x) => [I.monthLabel(x.mi), x.how, x.amount]);

test('手計算 1: 月給 30 万円・予定日 2027-04-10（2月28日から産休）→ 3〜5月分は 2 月の給与から、6月からは 4 回', () => {
  // 年収 360万円。社会保険料 (14,775＋345＋27,450)×12＋18,000＝528,840円。給与所得 244万円 − 528,840 − 43万円 → 課税 1,481,000円
  // 所得割 (59,240−1,000→58,200)＋(88,860−1,500→87,300)＝145,500円、＋均等割 4,000円＋森林環境税 1,000円＝150,500円
  // 月割 12,500円（6月だけ 13,000円）。3〜5月分 37,500円。4 回は 1,000円未満を 6 月に寄せて 39,500・37,000×3
  const p = run({ salary: 300000, dueDate: '2027-04-10' });
  assert.equal(p.shakai, 528840);
  assert.equal(p.yearly, 150500);
  assert.deepEqual(list(p), [
    ['2027年2月', 'kyuyo', 12500], ['2027年2月', 'matome', 37500],
    ['2027年6月', 'jibun', 39500], ['2027年8月', 'jibun', 37000], ['2027年10月', 'jibun', 37000], ['2028年1月', 'jibun', 37000],
  ]);
});

test('手計算 2: 予定日 2027-10-10（8月30日から産休）→ 9〜5月分 112,500円を 10 月と 1 月に。翌年度は休んだ年の分だけ減る', () => {
  const p = run({ salary: 300000, dueDate: '2027-10-10' });
  assert.deepEqual(list(p).slice(0, 3), [['2027年8月', 'kyuyo', 12500], ['2027年10月', 'jibun', 56500], ['2028年1月', 'jibun', 56000]]);
  // 2027 年に給与が出たのは 1/1〜8/29 の 241 日
  const w = 241 / 365;
  const t = J.calc({ income: Math.floor(3600000 * w), shakai: Math.floor(528840 * w) }, 2027).total;
  assert.equal(p.years[2028].total, t);
  assert.deepEqual(list(p).slice(3).map((x) => x[0]), ['2028年6月', '2028年8月', '2028年10月']);
});

test('給与が止まる月ごとの払い方: 1〜4月はまとめて、5月は残りなし、6〜12月は次の納期から。合計は年額と同じ', () => {
  for (let m = 1; m <= 12; m++) {
    const s = '2027-' + String(m).padStart(2, '0') + '-10';
    const r = I.calc({ role: 'father', salary: 300000, dueDate: s, leaveStart: s, leaveEnd: '2028-0' + (m < 9 ? '1-05' : '6-30') });
    const p = plan(r), how = (h) => p.pays.filter((x) => x.how === h).map((x) => x.mi % 12 + 1);
    assert.deepEqual(how('matome'), m <= 4 ? [m] : [], m + '月');
    const first = p.pays.filter((x) => x.how === 'jibun').map((x) => x.mi % 12 + 1).slice(0, 4);
    const want = m <= 5 ? [6, 8, 10, 1] : m <= 7 ? [8, 10, 1] : m <= 9 ? [10, 1] : [1];
    assert.deepEqual(first.slice(0, want.length), want, m + '月');
    if (m >= 6) {
      const left = J.installments(150500, false).tokubetsu.rest * ((17 - m) % 12);
      const paid = p.pays.filter((x) => x.how === 'jibun' && x.mi < 2028 * 12 + 5).reduce((n, x) => n + x.amount, 0);
      assert.equal(paid, left, m + '月');
    }
  }
});

test('給与が丸 1 か月止まらない休みは、給与から引かれ続ける', () => {
  const p = run({ role: 'father', salary: 300000, dueDate: '2027-04-10', leaveStart: '2027-04-10', leaveEnd: '2027-04-30' });
  assert.equal(p.stop, null);
  assert.ok(p.pays.every((x) => x.how === 'kyuyo'));
});

test('前の年の年収を入れると、その年収の年額になる。給与明細の額があれば、それを使う', () => {
  const st = { salary: 300000, dueDate: '2027-04-10' };
  assert.equal(run({ ...st, nenshu: 3600000 }).yearly, 150500);
  assert.ok(run({ ...st, nenshu: 5000000 }).yearly > 200000);
  const p = run({ ...st, juminzei: 20000 });
  assert.equal(p.yearly, 240000);
  assert.equal(p.pays.find((x) => x.how === 'matome').amount, 60000);
  // 残りが最後の給与より多ければ、まとめて引けないので自分で
  const q = run({ ...st, juminzei: 110000 });
  assert.deepEqual(q.pays.filter((x) => x.how === 'jibun')[0], { mi: 2027 * 12 + 2, amount: 330000, how: 'jibun' });
});

test('年収 850万円超: 子が生まれた年の分から、所得金額調整控除が入る', () => {
  const st = { role: 'father', salary: 900000, nenshu: 12000000, dueDate: '2026-12-20', leaveStart: '2027-02-10', leaveEnd: '2027-06-30' };
  const p = run(st), base = { income: p.income, shakai: p.shakai };
  assert.equal(p.years[2027].total, J.calc({ ...base, choseiFamily: true }, 2027, { chosei: 'auto' }).total);
  assert.equal(p.years[2026].total, J.calc(base, 2026, { chosei: 'auto' }).total);
  assert.ok(p.years[2027].total < J.calc(base, 2027, { chosei: 'auto' }).total);
});
