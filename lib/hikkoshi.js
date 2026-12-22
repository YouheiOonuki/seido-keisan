// ===========================
// 引越しの手続きの一覧（/seido-keisan/hikkoshi/。K233）— 画面から切り離した純粋関数
// 引越しの種類と当てはまるものから手続きを順に並べ、引越しの日を入れたら期限の日付を出す。
// 期限の数え方: 「〜した日から 14 日以内」は初日を数えない（民法 140 条）ので、引越しの日 ＋ 14 日（英語版と同じ addDays）。
// 期限が窓口の休み（土・日・祝・12月29日〜1月3日）に当たるとき: 条文で延びると読めた手続き（values の shift）は次の開いている日まで延ばし、
// ほかは延ばさずに休みの前の開いている日（go）を出す。祝日の表（lib/holidays-values.js）の年の外に当たるときは、どちらも日付を動かさない。
// 郵便の転送は、引越しの日（休みならその前の営業日）から 7 営業日さかのぼった日を「間に合う目安」に出す（表の年の外に当たるなら出さない）。
// やった印と入力は家庭の書類の箱（lib/box.js）の区画 hikkoshi に、引越しの日の年で入れる。
// ブラウザでは window.Hikkoshi、Node（テスト）では module.exports で使う
// ===========================
(function (root) {
  'use strict';

  var isNode = typeof module !== 'undefined' && module.exports;
  var V = isNode ? require('./hikkoshi-values.js') : root.HikkoshiValues;
  var M = isNode ? require('./moving-checklist.js') : root.MovingChecklist;
  var B = isNode ? require('./box.js') : root.Box;
  var HV = isNode ? require('./holidays-values.js') : root.HolidaysValues;

  var SECTION = 'hikkoshi';
  var KIND_IDS = V.KINDS.map(function (k) { return k.id; });
  var HAS_IDS = V.HAS.map(function (h) { return h.id; });
  var ITEM_IDS = V.ITEMS.map(function (it) { return it.id; });
  var WEEK = ['日', '月', '火', '水', '木', '金', '土'];

  function isoOk(s) { return M.addDays(s, 0) === s && s !== ''; }
  // 「11月19日（木）」
  function ja(s) {
    var p = s.split('-');
    var w = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay();
    return (+p[1]) + '月' + (+p[2]) + '日（' + WEEK[w] + '）';
  }
  // 祝日の表の年の中か。外の年は祝日が分からない
  function inTable(s) { var y = +s.slice(0, 4); return y >= HV.YEARS.from && y <= HV.YEARS.to; }
  // 年末年始（12月29日〜1月3日）は式で
  function isNewYear(s) {
    var m = +s.slice(5, 7), d = +s.slice(8, 10), f = HV.NEW_YEAR.from, t = HV.NEW_YEAR.to;
    return (m === f.month && d >= f.day) || (m === t.month && d <= t.day);
  }
  function isWeekend(s) { var w = new Date(s + 'T00:00:00Z').getUTCDay(); return w === 0 || w === 6; }
  // 窓口の休み（土・日・祝・年末年始）。祝日の表の年の外では null（分からない）
  function isClosed(s) {
    if (!inTable(s)) return null;
    return isWeekend(s) || isNewYear(s) || !!HV.HOLIDAYS[s];
  }
  // s から step（+1・-1）の向きに、開いている日まで進める。途中で表の年の外に出たら ''
  function openDay(s, step) {
    for (var d = s, i = 0; i < 40; i++, d = M.addDays(d, step)) {
      var c = isClosed(d);
      if (c === null) return '';
      if (!c) return d;
    }
    return '';
  }
  // 郵便の転送が引越しの日に間に合う目安: 引越しの日（休みならその前の営業日）から n 営業日さかのぼった日。表の年の外に当たれば ''
  // 営業日は土・日・祝を除く（日本郵便の案内の「営業日」。年末年始は除かない）
  function bizBefore(s, n) {
    function biz(d) { return inTable(d) ? !(isWeekend(d) || HV.HOLIDAYS[d]) : null; }
    var d = s, c;
    for (var i = 0; i < 40 && (c = biz(d)) === false; i++) d = M.addDays(d, -1);
    if (c !== true) return '';
    for (var k = 0; k < n; ) {
      d = M.addDays(d, -1);
      c = biz(d);
      if (c === null) return '';
      if (c) k++;
    }
    return d;
  }
  function fill(t) { return t.replace(/\{(\w+)\}/g, function (m, k) { return V.DAYS[k] === undefined ? m : String(V.DAYS[k]); }); }

  // 入力の形をそろえる（箱にもこの形で入れる）。知らない値・壊れた値は既定に戻す
  function normalize(raw) {
    var r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    var has = {};
    var h = r.has && typeof r.has === 'object' ? r.has : {};
    HAS_IDS.forEach(function (id) { has[id] = h[id] === undefined ? true : !!h[id]; });   // 既定は全部入り
    var done = Array.isArray(r.done) ? r.done : [];
    return {
      moveDate: typeof r.moveDate === 'string' && isoOk(r.moveDate) ? r.moveDate : '',
      kind: KIND_IDS.indexOf(r.kind) >= 0 ? r.kind : 'other',
      has: has,
      done: ITEM_IDS.filter(function (id) { return done.indexOf(id) >= 0; }),   // 並びは一覧の順、重複と知らない id は落とす
    };
  }

  // 戻り値 { input, groups: [{ when, items: [{ id, name, text, where, basis, how: [{ label, text }], late, due, go, deadlineText, holidayNote, done, overdue }] }], count, left, next }
  //   due: 期限の日（延びるものは延びた日）。go: 窓口へ行く最後の日（延びないものが休みに当たるときは休みの前の開いている日、ほかは due）
  //   holidayNote: 期限が休みに当たるときの 1 文（当たらなければ ''）
  //   limit: 転入届がまだの間の、マイナンバーカードが使えなくなる前に窓口へ行く最後の日（引越しから 14 日。休みなら前の開いている日）。ほかは ''
  // desks: 窓口に行く手続きのまとまり [{ id, label, items（行くもの）, online（オンラインでも出せるもの。行くものが残る窓口だけ）, first: { go, text, items, overdue } }]。印の付いたものは入らない
  //   first は、行くものの中のいちばん早い期限（引越しの日が無ければ日数）。日も日数も無ければ null。visits は行くものの数
  // today（YYYY-MM-DD）は「過ぎています」と次の期限に使う
  function build(raw, today) {
    var d = normalize(raw);
    var items = V.ITEMS.filter(function (it) {
      return (!it.kind || it.kind === d.kind) && (!it.need || d.has[it.need]);
    }).map(function (it) {
      var o = { id: it.id, when: it.when, name: it.name, text: fill(it.text), where: it.where, basis: it.basis, how: V.HOW.filter(function (h) { return it.how && it.how[h[0]]; }).map(function (h) { return { label: h[1], text: fill(it.how[h[0]]) }; }), late: '', due: '', go: '', limit: '', deadlineText: '', holidayNote: '', done: d.done.indexOf(it.id) >= 0, overdue: false };
      if (it.deadline && typeof it.deadline === 'object') {
        var n = V.DAYS[it.deadline.days];
        o.due = d.moveDate ? M.addDays(d.moveDate, n) : '';
        o.go = o.due;
        var closed = o.due ? isClosed(o.due) : false;
        if (closed === null) {
          // 祝日の表の年の外: 日付を動かさない
          o.holidayNote = isWeekend(o.due) || isNewYear(o.due) ? '窓口の休みに当たります。休みの前の開いている日までに。' : '祝日なら、その前の開いている日までに。';
        } else if (closed) {
          var sh = it.shift && V.SHIFT[it.shift];
          var to = sh ? openDay(o.due, 1) : openDay(o.due, -1);
          if (!to) o.holidayNote = '窓口の休みに当たります。休みの前の開いている日までに。';
          else if (sh) {
            o.holidayNote = ja(o.due) + 'は窓口の休みなので、次の開いている日まで延びます（' + (V.SOURCES[sh.source].short || V.SOURCES[sh.source].label) + sh.article + '）。';
            o.due = o.go = to;
          } else {
            o.holidayNote = '期限の' + ja(o.due) + 'は窓口の休みです。休みの前の開いている日までに。';
            o.go = to;
          }
        }
        o.deadlineText = o.due ? ja(o.go) + 'まで' : '引越しから' + n + '日以内';
        o.overdue = !!(o.due && today && today > o.due && !o.done);
      } else if (it.deadline === 'post') {
        o.due = o.go = d.moveDate ? bizBefore(d.moveDate, V.DAYS.postBizDays) : '';
        o.deadlineText = o.due ? ja(o.due) + 'までに（目安）' : V.DEADLINE_LABEL.post;
        o.overdue = !!(o.due && today && today > o.due && !o.done);
      } else {
        o.deadlineText = V.DEADLINE_LABEL[it.deadline];
        if (it.deadline === 'before' && d.moveDate) o.deadlineText = ja(d.moveDate) + 'より前に（あらかじめ）';
      }
      if (o.overdue && it.late) o.late = fill(it.late);
      return o;
    });
    // カードの書き換えは日付の期限を持たないので、転入届の期限が過ぎているときと、休みで延びているときに出す（カードの14日が休みで延びる定めは、番号法施行令14条に無い）
    var tennyu = items.filter(function (o) { return o.id === 'tennyu'; })[0];
    if (tennyu && !tennyu.done && (tennyu.overdue || (d.moveDate && tennyu.due > M.addDays(d.moveDate, V.DAYS.notice)))) items.forEach(function (o) { if (o.id === 'cardIn' && !o.done) o.late = fill(V.ITEMS[ITEM_IDS.indexOf('cardIn')].late); });
    if (tennyu && !tennyu.done && d.moveDate) items.forEach(function (o) {
      if (o.id !== 'cardIn' || o.done) return;
      var day = M.addDays(d.moveDate, V.DAYS.notice);
      o.limit = (isClosed(day) && openDay(day, -1)) || day;
    });
    var groups = ['before', 'after'].map(function (w) { return { when: w, items: items.filter(function (o) { return o.when === w; }) }; })
      .filter(function (g) { return g.items.length; });
    var left = items.filter(function (o) { return !o.done; });
    // 次の期限: 済んでいない、日付のある項目のうち、今日以後で窓口へ行く最後の日（go）が一番早いもの
    var next = null;
    left.forEach(function (o) {
      if (o.go && (!today || o.go >= today) && (!next || o.go < next.go)) next = o;
    });
    // カードの日が、ほかのどれよりも早い時
    left.forEach(function (o) {
      if (o.limit && (!today || o.limit >= today) && (!next || o.limit < next.go)) next = Object.assign({}, o, { go: o.limit });
    });
    var desks = V.DESKS.map(function (k) { return deskOf(k, left, d, today); }).filter(function (k) { return k.items.length; });
    return { input: d, groups: groups, count: items.length, left: left.length, next: next, desks: desks, visits: desks.reduce(function (n, k) { return n + k.items.length; }, 0) };
  }

  function deskOf(k, left, d, today) {
    var all = left.map(function (o) { return { o: o, v: V.ITEMS[ITEM_IDS.indexOf(o.id)] }; }).filter(function (x) { return x.v.desk === k.id; }).map(function (x) {
      var n = x.v.deadline && x.v.deadline.days ? V.DAYS[x.v.deadline.days] : x.o.id === 'cardIn' && left.some(function (o) { return o.id === 'tennyu'; }) ? V.DAYS.notice : 0;
      var go = x.o.go || x.o.limit;
      return { id: x.o.id, name: x.v.short, net: x.v.net || '', proxy: !!(x.v.how && x.v.how.proxy), go: go, days: n, when: n ? '' : x.o.deadlineText, text: x.o.deadlineText, overdue: x.o.overdue || !!(x.o.limit && today && today > M.addDays(d.moveDate, V.DAYS.notice)) };
    });
    var key = function (x) { return d.moveDate ? x.go : x.days; };
    var dated = all.filter(function (x) { return x.net !== 'yes' && key(x); }), min = dated.map(key).sort(function (a, b) { return a < b ? -1 : a > b ? 1 : 0; })[0];
    var tie = dated.filter(function (x) { return key(x) === min; });
    return { id: k.id, label: k.label[d.kind], items: all.filter(function (x) { return x.net !== 'yes'; }), online: all.filter(function (x) { return x.net === 'yes'; }),
      first: tie.length ? { go: d.moveDate ? min : '', text: d.moveDate ? ja(min) + 'まで' : '引越しから' + min + '日以内', items: tie, overdue: tie.some(function (x) { return x.overdue; }) } : null };
  }

  // --- 箱（lib/box.js）への出し入れ ---
  // 開いたとき: 区画 hikkoshi がある一番新しい年の中身（無ければ空の入力と、今年）
  function fromBox(box, today) {
    var years = Object.keys((box && box.years) || {}).filter(function (y) { return box.years[y] && box.years[y][SECTION]; }).sort();
    var y = years.length ? years[years.length - 1] : String(today || '').slice(0, 4);
    return { year: y, state: normalize(years.length ? box.years[y][SECTION] : {}) };
  }
  // 保存するとき: 引越しの日の年（無ければ prevYear か今年）に入れ、年が変わったら前の年の区画を外す。新しい箱を返す
  function toBox(box, state, prevYear, today) {
    var s = normalize(state);
    var y = s.moveDate ? s.moveDate.slice(0, 4) : (prevYear || String(today || '').slice(0, 4));
    var b = B.setSection(box, y, SECTION, s);
    if (prevYear && prevYear !== y && b.years[prevYear]) {
      delete b.years[prevYear][SECTION];
      if (!Object.keys(b.years[prevYear]).length) delete b.years[prevYear];
    }
    return { box: b, year: y };
  }

  var api = { SECTION: SECTION, ITEM_IDS: ITEM_IDS, normalize: normalize, build: build, fill: fill, ja: ja, isClosed: isClosed, bizBefore: bizBefore, fromBox: fromBox, toBox: toBox };
  if (isNode) module.exports = api;
  else root.Hikkoshi = api;
})(this);
