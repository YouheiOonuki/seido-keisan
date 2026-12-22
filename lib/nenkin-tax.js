// ===========================
// 制度の計算機 — 年金から所得税・住民税を引いた額と、その額で追いつく年齢（純粋関数。yorozu-plans Q-2346）
// 前提: 年金のほかに所得がない・扶養する人がいない・住民税は標準の税率。社会保険料（国民健康保険・後期高齢者医療・介護）は引かず、社会保険料控除も入れない。
//   所得税   （公的年金等に係る雑所得 − 基礎控除）を 1,000円未満切り捨て → 速算表 → 復興特別所得税を足して 100円未満切り捨て
//   住民税   所得割は lib/juminzei.js の shotokuwari、均等割と森林環境税は kintowariLimit（級地）の線を超えた人だけ
// 月ごとの受け取り方は lib/kuriage.js の plan。月の額の 12 倍を 1 年の年金として税を出し、12 で割って月に戻す（開始の年・加給年金の終わる年の端数の月は見ない）。
// 公的年金等控除の「65歳以上」はその年の 12 月 31 日の年齢なので、65歳に達する年の 1 月分から 65歳以上の表を使う。
// ブラウザでは window.NenkinTax、Node（テスト）では module.exports で使う
// ===========================
(function (root) {
  'use strict';

  var isNode = typeof module !== 'undefined' && module.exports;
  var V = isNode ? require('./nenkin-tax-values.js') : root.NenkinTaxValues;
  var TAX = isNode ? require('./tax2026.js') : root.TaxValues;
  var N = isNode ? require('./nenmatsu.js') : root.Nenmatsu;
  var S = isNode ? require('./sokusan.js') : root.Sokusan;
  var JV = isNode ? require('./juminzei-values.js') : root.JuminzeiValues;
  var J = isNode ? require('./juminzei.js') : root.Juminzei;
  var K = isNode ? require('./kuriage.js') : root.Kuriage;

  var KYUCHI = [1, 2, 3];

  // 公的年金等に係る雑所得
  function zatsu(income, over65) {
    var t = over65 ? V.KOJO.over65 : V.KOJO.under65;
    if (income <= t.zero) return 0;
    for (var i = 0; i < t.bands.length; i++) {
      if (income < t.bands[i][0]) return Math.floor(income * t.bands[i][1] / 100) - t.bands[i][2];
    }
    return 0;
  }

  // 1 年の年金の額 → 税と、引いた後の額
  function year(income, over65, kyuchi) {
    var ty = TAX.CURRENT, nd = JV.CURRENT, y = JV.nendo[nd];
    var z = zatsu(income, over65);
    var shotokuzei = Math.floor(S.tax(z - N.kisoKojo(z, ty)) * TAX.years[ty].fukkou / 100000) * 100;
    var wari = J.shotokuwari(z, J.kisoKojo(z, nd), nd).wari;
    var kinto = wari === 0 && z <= J.kintowariLimit(0, kyuchi, nd) ? 0 : y.kinto.pref + y.kinto.city + y.shinrin;
    return { income: income, zatsu: z, shotokuzei: shotokuzei, juminzei: wari + kinto, net: income - shotokuzei - wari - kinto };
  }

  // 住民税がかからない年金の額の上限（65歳以上）
  function juminLine(kyuchi) {
    var lo = 0, hi = 10000000;
    while (lo < hi) {
      var mid = Math.floor((lo + hi + 1) / 2);
      if (year(mid, true, kyuchi).juminzei === 0) lo = mid; else hi = mid - 1;
    }
    return lo;
  }

  /**
   * r は Kuriage.calc の結果（ready のとき）。働く人（賃金を入れた人）は年金のほかに所得があるので null
   * @returns {null|{ kyuchi, sel, base, early, breakEven, cross }}
   *   sel・base: 選んだ受け取り方と 65歳からの、1 年の税と引いた後の額（65歳以上。加給年金は入れない）
   *   early: 繰上げの人の、65歳になる前の年までの額（65歳未満の表）
   *   cross: 65歳からなら住民税がかからず、選んだ受け取り方だとかかる級地ごとの境目 [{ kyuchi, line }]（なければ空）
   *   crossKakyu: 65歳からでも、加給年金が付く間は住民税がかかる
   */
  function calc(r, kyuchi) {
    if (!r.ready || r.input.wage) return null;
    var d = r.input, chosen = KYUCHI.indexOf(kyuchi) >= 0, k = chosen ? kyuchi : 1;
    var m65 = K.reachIndex(d.birth, 65);
    var from65 = -(m65 % 12);                       // 65歳に達する年の 1 月（65歳に達した月を 0 とする月の番号）
    function net(p) {
      var memo = {};
      return { k1: p.k1, k2: p.k2, month: function (t) {
        var a = Math.round(p.month(t) * 12), key = a + (t >= from65 ? 'o' : 'u');
        if (!(key in memo)) memo[key] = year(a, t >= from65, k).net / 12;
        return memo[key];
      } };
    }
    var opt = K.plan(d, r.k1, r.k2), base = K.plan(d, 0, 0);
    var e = K.breakEven(net(opt), net(base), (100 - 65) * 12);
    var cross = (chosen ? [k] : KYUCHI).filter(function (x) { return year(r.baseTotal, true, x).juminzei === 0 && year(r.total, true, x).juminzei > 0; });
    return {
      kyuchi: k, chosen: chosen,
      sel: year(r.total, true, k), base: year(r.baseTotal, true, k),
      early: Math.min(r.k1, r.k2) + 1 < from65 ? year(r.total, false, k) : null,
      breakEven: e === null ? null : e < 0 ? { never: true } : { t: e, age: K.ageOf(e), ym: K.indexYm(m65 + e) },
      cross: cross.map(function (x) { return { kyuchi: x, line: juminLine(x) }; }),
      crossKakyu: !!(r.kakyu && r.kakyu.months && cross.some(function (x) { return year(r.baseTotal + r.kakyu.year, true, x).juminzei > 0; })),
    };
  }

  var api = { zatsu: zatsu, year: year, juminLine: juminLine, calc: calc };
  if (isNode) module.exports = api;
  else root.NenkinTax = api;
})(this);
