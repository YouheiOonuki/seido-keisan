// ===========================
// 育休・産休の間に払う住民税 — 月ごとの額と払い方（画面から切り離した純粋関数）
// lib/ikukyu.js の calc の結果（休む期間）から、年度（6月〜翌年5月）ごとの年額と、次の払い方を出す:
//   ・給与が出ている間は、毎月の給与から（地方税法 321条の5 第1項）
//   ・6〜12月に給与が止まったら、翌月の分から、残りの納期に自分で（321条の5 第2項・321条の7・320条）
//   ・1〜4月に止まったら、5月分までを最後の給与からまとめて。その給与で足りないときは自分で（321条の5 第2項ただし書）
//   ・4月1日に給与が出ていない年度は、6・8・10・1月に自分で（321条の3・320条）
// 年額は lib/juminzei.js で出す。値はここに持たない（出典は lib/ikukyu-values.js の SOURCES）。
// ブラウザでは window.IkukyuJumin、Node（テスト）では module.exports で使う
// ===========================
(function (root) {
  'use strict';

  var isNode = typeof module !== 'undefined' && module.exports;
  var I = isNode ? require('./ikukyu.js') : root.Ikukyu;
  var J = isNode ? require('./juminzei.js') : root.Juminzei;
  var JV = isNode ? require('./juminzei-values.js') : root.JuminzeiValues;
  var TV = isNode ? require('./take-home-values.js') : root.TakeHomeValues;

  var NOKI = [5, 7, 9, 12];   // 普通徴収の納期: 6・8・10・翌年1月（年度の年の 1 月から数えた月。320条）

  function monthOf(day) { var s = I.fmt(day).split('-'); return +s[0] * 12 + (+s[1] - 1); }
  function firstDay(mi) { return I.parseDate(Math.floor(mi / 12) + '-' + ('0' + (mi % 12 + 1)).slice(-2) + '-01'); }
  function nendoOf(mi) { return Math.floor((mi - 5) / 12); }   // 6月〜翌年5月

  // 続いている休みを 1 つにまとめる。stop: 給与が出ない月（1日から末日まで休む月）があるか
  function leaves(r) {
    var segs = [];
    if (r.teate) segs.push({ s: r.teate.period.start, e: r.teate.period.end });
    if (r.papa) segs.push({ s: r.papa.start, e: r.papa.end });
    if (r.leave) segs.push({ s: r.leave.start, e: r.leave.end });
    segs.sort(function (a, b) { return a.s - b.s; });
    var out = [];
    segs.forEach(function (x) {
      var last = out[out.length - 1];
      if (last && x.s <= last.e + 1) last.e = Math.max(last.e, x.e); else out.push({ s: x.s, e: x.e });
    });
    out.forEach(function (x) {
      x.from = monthOf(x.s);
      var full = firstDay(x.from) === x.s ? x.from : x.from + 1;
      x.stop = x.e >= firstDay(full + 1) - 1;
    });
    return out;
  }

  // その年に給与が出ている割合（休んでいない日数 ÷ その年の日数）
  function workRate(segs, year) {
    var a = firstDay(year * 12), b = firstDay(year * 12 + 12) - 1;
    var off = segs.reduce(function (n, x) { return n + Math.max(0, Math.min(x.e, b) - Math.max(x.s, a) + 1); }, 0);
    return (b - a + 1 - off) / (b - a + 1);
  }

  // 休む前の 1 年の年収と社会保険料の見立て
  function yearly(d, hyojun) {
    var month = d.salary || d.hyojun || Math.floor(d.wage6 / 6);
    var income = d.nenshu || month * 12;
    var p = TV.premiumMonth.split('-');
    var premium = I.monthlyPremium(hyojun, +p[0] * 12 + (+p[1] - 1), d).total;
    return { month: month, income: income, shakai: Math.floor(premium * income / month) + Math.floor(income * TV.koyo.perMille / 1000) };
  }

  // n 回に分ける。1,000 円未満の端数は初めの回（20条の4の2 第6項）
  function split(total, months) {
    var q = Math.floor(total / months.length / 1000) * 1000;
    return months.map(function (mi, i) { return { mi: mi, amount: i ? q : total - q * (months.length - 1), how: 'jibun' }; });
  }

  /**
   * @param {object} r lib/ikukyu.js の calc の結果（ok のもの）
   * @returns {object} income・shakai: 休む前の 1 年の見立て、years: 年度ごとの年額、pays: [{ mi, amount, how }]（r.months の月だけ）、
   *   stop・end: 給与が止まる休みの初めと終わりの月、yearly・monthly: 育休が始まる年度の年額と、その 12 分の 1。how は 'kyuyo'（給与から）・'matome'（最後の給与からまとめて）・'jibun'（自分で納める）
   */
  function plan(r) {
    var d = r.input, segs = leaves(r), base = yearly(d, r.hyojun);
    var stops = segs.filter(function (x) { return x.stop; });
    var from = r.months[0].mi, to = r.months[r.months.length - 1].mi;
    var born = +I.fmt(r.birth).slice(0, 4);   // 子が生まれた年の分から、23歳未満の扶養親族がいる人の所得金額調整控除（租税特別措置法 41条の3の11）
    var years = {}, pays = [];
    for (var y = nendoOf(from); y <= nendoOf(to); y++) {
      var t = years[y] = tax(y);
      collect(y, t).forEach(function (p) { if (p.amount > 0 && p.mi >= from && p.mi <= to) pays.push(p); });
    }
    pays.sort(function (a, b) { return a.mi - b.mi; });
    var cur = years[nendoOf(r.leave ? monthOf(r.leave.start) : from)] || years[nendoOf(from)];
    return {
      income: base.income, shakai: base.shakai, years: years, pays: pays,
      stop: stops.length ? stops[0].from : null,
      end: stops.length ? monthOf(stops[stops.length - 1].e) : null,
      yearly: cur.total, monthly: Math.round(cur.total / 12),
    };

    // 年度の年額。前の年にずっと給与が出ていた年度は、給与明細の額があればそれを使う
    function tax(nendo) {
      var w = workRate(segs, nendo - 1);
      if (d.juminzei && w === 1) return { total: d.juminzei * 12, kintoOnly: false };
      var c = J.calc({ income: Math.floor(base.income * w), shakai: Math.floor(base.shakai * w), choseiFamily: born <= nendo - 1 }, nendo <= JV.PREVIOUS ? JV.PREVIOUS : JV.CURRENT, { chosei: 'auto' });
      return { total: c.total, kintoOnly: c.wari === 0 };
    }

    function collect(nendo, t) {
      var jan = nendo * 12, june = jan + 5, april = firstDay(jan + 3);
      var noki = (t.kintoOnly ? NOKI.slice(0, 1) : NOKI).map(function (m) { return jan + m; });
      // 4月1日に給与が出ていないか、6月の前に給与が止まる
      if (stops.some(function (x) { return x.s < firstDay(june) && x.e >= april; })) return split(t.total, noki);
      var in12 = J.installments(t.total, t.kintoOnly).tokubetsu;
      var list = [];
      for (var i = 0; i < 12; i++) list.push({ mi: june + i, amount: t.kintoOnly ? (i ? 0 : t.total) : (i ? in12.rest : in12.first), how: 'kyuyo' });
      var stop = stops.filter(function (x) { return x.from >= june && x.from < june + 12; })[0];
      if (!stop) return list;
      var done = list.filter(function (p) { return p.mi <= stop.from; });
      var left = list.reduce(function (n, p) { return p.mi > stop.from ? n + p.amount : n; }, 0);
      if (!left) return done;
      if (stop.from < jan + 12) return done.concat(split(left, noki.filter(function (m) { return m > stop.from; })));
      return done.concat(left < base.month ? { mi: stop.from, amount: left, how: 'matome' } : { mi: stop.from + 1, amount: left, how: 'jibun' });
    }
  }

  var api = { plan: plan };
  if (isNode) module.exports = api;
  else root.IkukyuJumin = api;
})(this);
