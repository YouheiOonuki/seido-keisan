// ===========================
// 年金の繰上げ・繰下げ — 画面の制御
// 計算は ../lib/kuriage.js（純粋関数）、制度の値は ../lib/kuriage-values.js にだけ置く
// ===========================
(function () {
  'use strict';

  var C = window.Kuriage;
  var V = window.KuriageValues;
  var S = window.ScreenParts;
  var KC = window.KuriageChart;
  var T = window.NenkinTax;

  // --- ブラウザへの保存（README「ツールを追加するとき」12）。キーは必ず "seido-keisan_" で始める ---
  var KEY_PREFIX = 'seido-keisan_';
  var DRAFT = 'kuriage_draft';
  var store = {
    get: function (name, fallback) {
      try { var v = localStorage.getItem(KEY_PREFIX + name); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
    },
    set: function (name, value) { try { localStorage.setItem(KEY_PREFIX + name, JSON.stringify(value)); } catch (e) { /* 続ける */ } },
    remove: function (name) { try { localStorage.removeItem(KEY_PREFIX + name); } catch (e) { /* 続ける */ } },
  };

  var $ = function (id) { return document.getElementById(id); };
  var page = document.querySelector('main');
  // 級地は税の計算（../lib/nenkin-tax.js）だけが使うので、選んだ人だけ年金の入力に足して保存する
  function norm(raw) {
    var d = C.normalizeInput(raw), k = Number(raw && raw.kyuchi);
    if (k === 1 || k === 2 || k === 3) d.kyuchi = k;
    return d;
  }
  var saved = store.get(DRAFT, null) || {};
  if (blank(saved)) saved = {};
  var state = norm(saved);
  var V3 = window.ScreenV3;
  var setBar = S.fixbar({ waitForUser: true });
  var now = new Date();
  var todayYm = now.getFullYear() + '-' + (now.getMonth() < 9 ? '0' : '') + (now.getMonth() + 1);

  // --- 開いた時の例（SCREEN 1.1「v3 の頁」、D2024・D2036）: 保存に無い必須の欄は例の値を入れて開く。保存に在る欄は人が触った値 ---
  // ex は人が触っていない例の欄。画面に印を出し、端末には保存しない。受け取り始める年齢は、歳と月の 2 つで 1 つの欄
  // 生年月日は固定の日付にしない。開いた日の 63 年前の 15 日（昭和 37 年 4 月 2 日より後で、開いた日に 60 歳台）
  var EXAMPLE = { birth: '', kiso: 800000, kosei: 400000, age: 70 };
  EXAMPLE.birth = (now.getFullYear() - 63) + '-' + (now.getMonth() < 9 ? '0' : '') + (now.getMonth() + 1) + '-15';
  var ex = {};
  Object.keys(EXAMPLE).forEach(function (k) { if (saved[k] === undefined) { ex[k] = true; state[k] = EXAMPLE[k]; } });
  function draftOf(s) {
    var d = norm(s);
    Object.keys(ex).forEach(function (k) { delete d[k]; });
    return d;
  }
  function blank(d) { return JSON.stringify(norm(d)) === JSON.stringify(norm({})); }

  function yen(n) { return Math.round(n).toLocaleString('ja-JP') + '円'; }
  var man = KC.man;
  function yomi(n) {
    n = Number(n) || 0;
    if (n < 10000) return n ? n.toLocaleString('ja-JP') + '円' : '';
    var m = Math.floor(n / 10000), r = n % 10000;
    return m.toLocaleString('ja-JP') + '万' + (r ? r.toLocaleString('ja-JP') : '') + '円';
  }
  function pctStr(p) { return p === 0 ? '±0%' : (p > 0 ? '＋' : '−') + Math.abs(p).toLocaleString('ja-JP', { maximumFractionDigits: 1 }) + '%'; }
  function ageStr(a) { return a.y + '歳' + (a.m ? a.m + 'か月' : ''); }
  function ymdStr(s) { var p = s.split('-'); return p[0] + '年' + (+p[1]) + '月' + (+p[2]) + '日'; }
  function ymStr(ym) { var p = ym.split('-'); return p[0] + '年' + (+p[1]) + '月'; }

  // 年齢と月の選択肢。繰上げと繰下げは、開いた一覧の見出しで分ける（選んだ後の箱は歳だけ）
  function fillAges(sel, from, to, group) {
    var box = sel;
    if (group) { box = document.createElement('optgroup'); box.label = group; sel.appendChild(box); }
    for (var a = from; a <= to; a++) {
      var o = document.createElement('option');
      o.value = String(a);
      o.textContent = a + '歳';
      box.appendChild(o);
    }
  }
  fillAges($('age'), 60, 64, '繰上げ（減る）');
  fillAges($('age'), 65, 65, '増減なし');
  fillAges($('age'), 66, 75, '繰下げ（増える）');
  fillAges($('kAge'), 65, 75);
  fillAges($('workTo'), 66, 80);
  ['mon', 'kMon'].forEach(function (id) {
    for (var m = 0; m < 12; m++) { var o = document.createElement('option'); o.value = String(m); o.textContent = m + 'か月'; $(id).appendChild(o); }
  });

  function fields() { return page.querySelectorAll('[data-k]'); }
  function fillForm() {
    fields().forEach(function (el) {
      var v = state[el.dataset.k];
      if (el.type === 'checkbox') el.checked = !!v;
      else if (el.tagName === 'SELECT') el.value = v === undefined ? '' : String(v);
      else el.value = v === undefined || v === null || v === 0 ? '' : String(v);
    });
    updateYomi();
  }
  function readField(el) {
    if (el.type === 'checkbox') state[el.dataset.k] = el.checked;
    else state[el.dataset.k] = el.value;
    delete ex[el.dataset.k === 'mon' ? 'age' : el.dataset.k];
  }
  function updateYomi() {
    page.querySelectorAll('output.yomi').forEach(function (o) {
      var input = $(o.getAttribute('for'));
      o.textContent = input && input.value ? '（' + yomi(Number(input.value)) + '）' : '';
    });
  }

  var MSG = {
    gap: '65歳1か月〜65歳11か月には繰下げの申出ができません（66歳から）。65歳からとして計算しました。',
    max: '繰下げは75歳（昭和27年4月1日以前生まれは70歳）までです。上限の月数で計算しました。',
    min: '繰上げは60歳からです。',
    together: '繰上げは老齢基礎年金と老齢厚生年金を同時に請求します。厚生年金も同じ年齢で計算しました。',
    workEarly: '65歳前から受け取る場合の在職老齢年金はこの計算に含めていません（働く人の欄は使いません）。',
    past: '繰上げは、さかのぼって請求できません。',
  };

  function tr(tb, cells, cls) {
    var row = document.createElement('tr');
    if (cls) row.className = cls;
    cells.forEach(function (c, i) { var e = document.createElement(i === 0 ? 'th' : 'td'); if (i === 0) e.scope = 'row'; e.textContent = c; row.appendChild(e); });
    tb.appendChild(row);
  }

  // 加給年金（配偶者の生年月日を入れた人だけ）。損益分岐・累計・図は、入れた人だけ加給年金を足した計算（lib の plan）
  function drawKakyu(r) {
    var k = r.ready && r.kakyu && r.kakyu.months ? r.kakyu : null;
    var waits = !!k && Math.max(r.k1, r.k2) > 0;
    $('kakyu-box').hidden = !k;
    $('be-note').hidden = $('cmp-note').hidden = !k;
    $('kakyu-lost-row').hidden = !waits;
    $('kakyu-cmp-wrap').hidden = !waits;
    var tb = $('kakyu-cmp').tBodies[0];
    tb.textContent = '';
    if (!k) return;
    $('t-kakyu').textContent = '年' + yen(k.year) + '・' + ymStr(k.untilYm) + '分まで' + k.months + 'か月' + (k.revised ? '（2028年4月からの新しい額。' + V.kakyu.after.price + 'の価格）' : '（' + V.kakyu.fiscalYear + 'の額）');
    $('t-kakyu-lost').textContent = k.lost ? yen(k.lost) + '（' + k.lostMonths + 'か月分）' : 'なし';
    if (!waits) return;
    var a1 = ageStr(C.ageOf(r.k1)), a2 = ageStr(C.ageOf(r.k2));
    var names = {
      sel: !r.input.kiso ? '厚生を' + a2 + 'から' : r.k1 === r.k2 ? '基礎も厚生も\u200b' + a1 + 'から' : r.k2 === 0 ? '基礎だけ\u200b' + a1 + 'から' : '基礎は' + a1 + '・\u200b厚生は' + a2 + 'から',
      kiso: '基礎だけ\u200b' + a1 + 'から', base: '65歳から',
    };
    k.rows.forEach(function (x) {
      var b = x.breakEven ? (x.breakEven.never ? '100歳まで\u200b逆転なし' : ageStr(x.breakEven.age).replace('歳', '歳\u200b')) : '—';
      tr(tb, [names[x.key].replace('歳', '歳\u200b'), man(x.total), x.lost ? man(x.lost) : 'なし', b], x.key === 'sel' ? 'cur' : '');
    });
  }

  // 所得税・住民税引き後の額と損益分岐（lib/nenkin-tax.js）
  function drawTax(r, t) {
    $('tax-row-net').hidden = r.ready && !t;
    $('tax-row-be').hidden = r.ready && !t;
    $('s-tax').textContent = state.kyuchi ? state.kyuchi + '級地' : '級地は選んでいない';
    $('tax-note').hidden = !t;
    var turn = t && t.breakEven;
    $('tax-turn').hidden = !turn;
    $('tax-turn').textContent = !turn ? '' : '税引き後は、' + (turn.never ? '100歳までに逆転しない。' : ageStr(turn.age) + (Math.max(r.k1, r.k2) > 0 ? 'で65歳からの場合を追い越す。' : 'で65歳からの場合に追い越される。'));
    if (!t) return;
    $('t-net').textContent = yen(t.sel.net);
    $('t-base-net').textContent = yen(t.base.net);
    $('tax-early').textContent = t.early && t.early.net !== t.sel.net ? '税引き後の額は、65歳になる前の年までは ' + yen(t.early.net) + '。' : '';
    if (t.breakEven) $('t-net-be').textContent = beText(t.breakEven);
  }
  function beText(be) { return be.never ? '100歳までに逆転しない' : ageStr(be.age) + '（' + ymStr(be.ym) + '）'; }
  // 65歳からなら住民税がかからず、選んだ年齢だとかかる人の 1 行。級地で変わる時は、当たる級地と境目を並べる
  function crossLine(r, t) {
    var all = t.chosen ? 1 : 3, list = t.cross;
    var lines = list.map(function (x) { return man(x.line) + '（' + x.kyuchi + '級地）'; }).join('・');
    var a = r.k1 === r.k2 ? ageStr(C.ageOf(r.k1)) + 'から' : 'この受け取り方';
    return (list.length < all ? list.map(function (x) { return x.kyuchi + '級地'; }).join('・') + 'では、' : '') +
      '65歳から（年\u2060' + man(r.baseTotal) + '）なら' + (t.crossKakyu ? '、加給年金が付く間を除いて' : '') + '住民税はかかりません。' + a + '（年\u2060' + man(r.total) + '）だと\u200b年\u2060' + yen(T.year(r.total, true, list[0].kyuchi).juminzei) + 'かかります。かかり始めるのは、年金が年' + lines + 'を超えた時です。';
  }

  function render() {
    var r = C.calc(state, todayYm);
    var d = r.input;
    var keys = Object.keys(EXAMPLE), exs = keys.filter(function (k) { return ex[k]; }), all = exs.length === keys.length;
    keys.forEach(function (k) { V3.example(k, !!ex[k]); });
    $('mon').classList.toggle('is-ex', !!ex.age);
    V3.sync();
    var msgs = $('r-msgs');
    msgs.textContent = '';
    function msg(t) { var li = document.createElement('li'); li.textContent = t; msgs.appendChild(li); }
    $('s-sep').textContent = d.sep ? '厚生年金は' + d.kAge + '歳' + (d.kMon ? d.kMon + 'か月' : '') + 'から' : '同じ年齢';
    $('s-work').textContent = d.wage ? '賃金 ' + man(d.wage) + '・' + d.workTo + '歳まで' : '働かない';
    $('s-spouse').textContent = d.spouse ? '配偶者 ' + ymdStr(d.spouse) + '生まれ' : '入力なし';
    ['rows', 'kurabe', 'ruikei', 'totals-box', 'd-compare', 'steps-box'].forEach(function (id) { $(id).hidden = !r.ready; });
    $('zu-box').hidden = !r.ready;
    function nextText(pre, b, post) { $('next').hidden = !b; $('next-pre').textContent = pre; $('next-yen').textContent = b; $('next-post').textContent = post; }

    if (!r.ready) {
      $('r-cond').textContent = '';
      $('r-lead').textContent = (d.birth ? '年金の額' : '生年月日') + 'を入力すると計算します';
      V3.num('r-big', '—', '円');
      nextText('', '', '');
      $('work-note').textContent = '';
      drawKakyu(r);
      drawTax(r, null);
      zu = null;
      setBar('');
      return;
    }

    // 面: 使った条件と、何歳から受け取る額か。次の 1 文は、65歳からと累計が逆転する年齢（65歳から・逆転しない時は置かない）
    var same = r.k1 === r.k2, late = Math.max(r.k1, r.k2) > 0, plain = r.k1 === 0 && r.k2 === 0;
    var a1 = ageStr(C.ageOf(r.k1)), a2 = ageStr(C.ageOf(r.k2));
    var from = same || !d.kosei ? a1 + 'から' : d.kiso ? '基礎は' + a1 + '・厚生は' + a2 + 'から' : a2 + 'から';
    $('r-cond').textContent = (all ? '例:\u00a0' : exs.length ? '一部は例:\u00a0' : '') + [ymStr(d.birth) + '生まれ', d.kiso ? '基礎' + yomi(d.kiso) : '', d.kosei ? '厚生' + yomi(d.kosei) : ''].filter(Boolean).join('・') +
      V3.others(d, C.normalizeInput({}), [['spouse'], ['wage', 'workTo']], function (x) { var y = C.calc(x, todayYm); return y.ready ? y.total : null; }) + 'なら、';
    $('r-lead').textContent = from + '受け取る年金、年に';
    V3.num('r-big', Math.round(r.total).toLocaleString('ja-JP'), '円');
    $('result-main').classList.toggle('is-xl', $('r-big').textContent.length > 12);   // 10 億円以上は字を縮める（style.css）
    var be = r.breakEven, turn = be && !be.never ? ageStr(be.age) : '';
    // 選んだ年齢の請求の月が過ぎている人には、追い越される年齢より先に、その事を書く
    // 基礎と厚生を別の年齢にした人には、過ぎた側の年金の名前も
    var past = KC.pastOf(C, r, todayYm), two = !same && d.kiso && d.kosei;
    if (past.length === 2 && two) nextText('この年齢で請求する月は、' + past[0].name + 'が', ymStr(past[0].ym), '、' + past[1].name + 'が' + ymStr(past[1].ym) + '。どちらも過ぎています。');
    else if (past.length) nextText('この年齢で' + (two ? past[0].name + 'を' : '') + '請求する月は、', ymStr(past[0].ym), '。もう過ぎています。');
    else nextText('65歳から受け取る場合' + (late ? 'を、' : 'に、'), turn, late ? 'で追い越す。' : 'で追い越される。');
    $('dt-kiso').textContent = '老齢基礎年金（' + pctStr(r.pct1) + '）';
    $('s-kiso').textContent = d.kiso ? yen(r.kiso) : 'なし';
    $('dt-kosei').textContent = '老齢厚生年金（' + pctStr(r.pct2) + (r.avg < 1 && r.k2 > 0 ? '×平均支給率' : '') + '）';
    $('s-kosei').textContent = d.kosei ? yen(r.kosei) : 'なし';
    $('s-month').textContent = yen(r.total / 12);
    $('s-base').textContent = yen(r.baseTotal);
    $('dt-base').hidden = $('s-base').hidden = plain;

    // 65歳から受け取る場合との比べ
    $('h-kurabe').textContent = plain ? '65歳から受け取る額' : '65歳から受け取る場合との比較';
    $('sum').classList.toggle('is-plain', plain);
    $('be-table').hidden = plain;
    $('t-total').textContent = yen(r.total);
    $('t-base').textContent = yen(r.baseTotal);
    $('t-month').textContent = yen(r.total / 12);
    $('t-base-month').textContent = yen(r.baseTotal / 12);
    $('t-start').textContent = ymStr(r.startYm);
    $('t-base-start').textContent = ymStr(C.calc({ birth: d.birth, kiso: 1 }, todayYm).startYm);
    $('be-head').textContent = late ? '追いつく年齢' : '追いつかれる年齢';
    if (be) $('t-be').textContent = beText(be);

    var tax = T.calc(r, Number(state.kyuchi));
    drawTax(r, tax);
    if (tax && tax.cross.length) msg(crossLine(r, tax));
    if (d.wage) msg('税引き後の額は、年金のほかに所得がない時だけ出します（賃金の欄が空の時）。');
    drawKakyu(r);
    if (d.spouse && !d.kosei) msg('加給年金は老齢厚生年金に付くので、老齢厚生年金の額を入力すると出ます。');
    else if (r.kakyu && !r.kakyu.months) msg('あなたが65歳になる月までに配偶者も65歳になるので、加給年金を受け取る月はありません。');

    r.msgs.forEach(function (m) {
      if (m === 'past' && Math.min(r.k1, r.k2) >= 0) return;   // 繰上げ（65歳前）の時だけの文
      if (MSG[m]) msg(MSG[m]);
      else if (m === 'tokubetsu') msg((r.tokubetsu.female ? '女性で厚生年金に1年以上入っていた人は、' + r.tokubetsu.female + '歳から特別支給の老齢厚生年金を受けられ、繰上げの計算が変わります（この計算は当てはまりません）。' : '') + (r.tokubetsu.male ? '男性で厚生年金に1年以上入っていた人は、' + r.tokubetsu.male + '歳から特別支給の老齢厚生年金を受けられます。' : ''));
    });
    if (r.stop > 0 && r.k2 > 0) msg('働いている間は老齢厚生年金が月' + yen(r.stop) + '止まり、その分は繰下げで増えません（平均支給率 ' + (Math.round(r.avg * 10000) / 100) + '%）。');
    else if (d.wage && r.stop === 0) msg('賃金と年金の月額の合計が' + man(V.zairo.base) + '以下なので、在職による調整はありません（' + V.zairo.fiscalYear + 'の基準額）。');
    if (!r.msgs.length && r.tokubetsu.female && Math.min(r.k1, r.k2) >= 0) msg('女性で厚生年金に1年以上入っていた人は、' + r.tokubetsu.female + '歳から特別支給の老齢厚生年金（繰下げはできない）を受けられます。');

    // 年齢ごとの累計
    var tb = $('totals').tBodies[0];
    tb.textContent = '';
    function num(n) { return man(n).replace('万円', ''); }   // 単位は表の上の 1 行が言う
    r.totals.forEach(function (x) { tr(tb, [x.age + '歳', num(x.opt), num(x.base), (x.diff >= 0 ? '＋' : '−') + num(Math.abs(x.diff))], x.diff >= 0 ? 'plus' : 'minus'); });

    drawZu(r);

    // 途中の計算
    var box = $('steps');
    box.textContent = '';
    var t = document.createElement('table'); t.className = 'steps tbl steps-wide-th';
    var tb2 = document.createElement('tbody');
    tr(tb2, ['65歳に達する月（誕生日の前日の月）', ymStr(r.reach65Ym)]);
    tr(tb2, ['請求・申出をする月', ymStr(r.requestYm) + (same ? '' : '（基礎）')]);
    function glue(t) { return t.charAt(0) + '\u2060' + t.slice(1); }   // 符号と数字の間で折らない
    function rateRow(label, k, pct) {
      if (k < 0) tr(tb2, [label, (r.kuriageRate * 100) + '% × ' + (-k) + 'か月 ＝ ' + glue(pctStr(pct))]);
      else if (k > 0) tr(tb2, [label, '0.7% × ' + k + 'か月 ＝ ' + glue(pctStr(pct))]);
      else tr(tb2, [label, '65歳から（増減なし）']);
    }
    rateRow('老齢基礎年金の増減', r.k1, r.pct1);
    if (d.kosei) rateRow('老齢厚生年金の増減', r.k2, r.pct2);
    if (d.kosei && r.k2 > 0 && r.avg < 1) {
      tr(tb2, ['在職による支給停止額（月）', '（' + yen(d.kosei / 12) + ' ＋ ' + yen(d.wage) + ' − ' + man(V.zairo.base) + '）÷ 2 ＝ ' + yen(r.stop)]);
      tr(tb2, ['平均支給率', (Math.round(r.avg * 10000) / 100) + '%']);
    }
    tr(tb2, ['年額（1円未満は四捨五入）', yen(r.kiso) + ' ＋ ' + yen(r.kosei) + ' ＝ ' + yen(r.total)]);
    if (tax) {
      tr(tb2, ['公的年金等に係る雑所得', yen(tax.sel.zatsu)]);
      tr(tb2, ['所得税（復興特別所得税を含む）', yen(tax.sel.shotokuzei)]);
      tr(tb2, ['住民税（' + tax.kyuchi + '級地の基準）', yen(tax.sel.juminzei)]);
      tr(tb2, ['税引き後の年額', yen(r.total) + ' − ' + yen(tax.sel.shotokuzei + tax.sel.juminzei) + ' ＝ ' + yen(tax.sel.net)]);
    }
    t.appendChild(tb2); box.appendChild(t);

    // 年齢ごとの比較
    var tb3 = $('compare').tBodies[0];
    tb3.textContent = '';
    r.compare.forEach(function (x) {
      var b = x.breakEven ? (x.breakEven.never ? '100歳まで\u200b逆転なし' : ageStr(x.breakEven.age).replace('歳', '歳\u200b')) : '—';
      tr(tb3, [x.age + '歳', pctStr(x.pct), yen(x.total), b], x.k === r.k1 && same ? 'cur' : '');
    });

    $('work-note').textContent = d.wage ? '在職による支給停止額は月' + yen(r.stop) + '（' + V.zairo.fiscalYear + 'の基準額' + man(V.zairo.base) + 'で計算。基準額は毎年度変わる）。' : '';

    setBar((same || !d.kosei ? a1 + 'から ' : d.kiso ? '' : a2 + 'から ') + '年 ' + yen(r.total));
    if (!all) window.yzUsed?.();
  }

  // --- 受け取る額の累計の図（60〜100歳）。つまみは読む所で、保存しない・結果を変えない ---
  var SVG = 'http://www.w3.org/2000/svg';
  var W = 400, H = 230, PL = 56, PR = 8, PT = 14, PB = 22;
  var zu = null;   // { s: 図の累計, x, y, svg }
  function el(name, attrs, text) {
    var e = document.createElementNS(SVG, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function niceStep(max) {
    var raw = max / 4, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
  }
  function drawZu(r) {
    var box = $('zu');
    box.textContent = '';
    var s = KC.series(C, r);
    var n = s.opt.length - 1;
    var top = Math.max(s.opt[n], s.base[n], 1);
    var step = niceStep(top), ymax = Math.ceil(top / step) * step;
    var x = function (i) { return PL + (W - PL - PR) * i / n; };
    var y = function (v) { return PT + (H - PT - PB) * (1 - v / ymax); };
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', class: 'zu', 'aria-label': '60〜100歳の受け取る額の累計。この受け取り方と65歳から' });
    for (var v = 0; v <= ymax + 0.5; v += step) {
      svg.appendChild(el('line', { x1: PL, x2: W - PR, y1: y(v), y2: y(v), class: 'zu-grid' }));
      svg.appendChild(el('text', { x: PL - 4, y: y(v) + 4, class: 'zu-tick zu-tick-y' }, v ? (v / 10000).toLocaleString('ja-JP') + '万' : '0'));
    }
    [60, 65, 70, 80, 90, 100].forEach(function (a) {
      var i = (a - KC.FROM_AGE) * 12;
      svg.appendChild(el('text', { x: x(i), y: H - 6, class: 'zu-tick' + (a === KC.TO_AGE ? ' zu-tick-end' : '') }, a + '歳'));
    });
    function path(arr) { var p = ''; for (var i = 0; i <= n; i++) p += (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(arr[i]).toFixed(1); return p; }
    svg.appendChild(el('path', { d: path(s.base), class: 'zu-base' }));
    svg.appendChild(el('path', { d: path(s.opt), class: 'zu-opt' }));
    // 線の端の名前（上の線は上に、下の線は下に）
    var yo = y(s.opt[n]), yb = y(s.base[n]);
    var upOpt = yo <= yb, low = upOpt ? s.base : s.opt;
    var yl = Math.min(H - PB - 4, y(low[Math.max(0, n - Math.round(62 * n / (W - PL - PR)))]) + 14);   // 下の線の名前は、名前の左の端でも線に触れない高さに
    svg.appendChild(el('text', { x: W - PR, y: (upOpt ? Math.min(yo, yb) - 6 : yl), class: 'zu-name zu-name-opt' }, 'この受け取り方'));
    svg.appendChild(el('text', { x: W - PR, y: (upOpt ? yl : Math.min(yo, yb) - 6), class: 'zu-name' }, r.k1 || r.k2 ? '65歳から' : ''));
    // 逆転する月の印
    var be = r.breakEven;
    if (be && !be.never) {
      var bi = be.t - s.t0, bx = x(bi), by = y(s.opt[bi]);
      svg.appendChild(el('path', { d: 'M' + bx + ' ' + (by - 6) + 'L' + (bx + 6) + ' ' + by + 'L' + bx + ' ' + (by + 6) + 'L' + (bx - 6) + ' ' + by + 'Z', class: 'zu-be' }));
      svg.appendChild(el('text', { x: bx - 8, y: by - 8, class: 'zu-be-label' }, ageStr(be.age)));
    }
    var mark = el('line', { y1: PT, y2: H - PB, class: 'zu-pick' });
    svg.appendChild(mark);
    box.appendChild(svg);
    zu = { s: s, x: x, mark: mark };
    var pick = $('zu-pick');
    if (pickAge === null) pick.value = String(KC.defaultAge(r));
    readZu();
  }
  var pickAge = null;   // 動かした年齢（このページを開いている間だけ）
  function readZu() {
    if (!zu) return;
    var a = Number($('zu-pick').value);
    var px = zu.x((a - KC.FROM_AGE) * 12);
    zu.mark.setAttribute('x1', px); zu.mark.setAttribute('x2', px);
    $('zu-line').textContent = KC.line(KC.at(zu.s, a));
  }
  $('zu-pick').addEventListener('input', function () { pickAge = Number(this.value); readZu(); });

  var saveTimer = null, lastSig = '';
  function update() {
    var sig = JSON.stringify([norm(state), ex]);
    if (sig === lastSig) return;
    lastSig = sig;
    render();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { store.set(DRAFT, draftOf(state)); }, 300);
  }

  page.addEventListener('input', function (e) {
    if (!e.target.dataset || !e.target.dataset.k) return;
    readField(e.target); updateYomi(); update();
  });
  page.addEventListener('change', function (e) {
    if (!e.target.dataset || !e.target.dataset.k) return;
    readField(e.target); update();
  });

  // --- ファイルへの書き出し・読み込み（D31） ---
  function fileMsg(t) { $('file-msg').textContent = t; }
  $('export').addEventListener('click', function () {
    var data = C.toExportFile(state);
    data.data = norm(state);
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    a.download = C.TOOL_ID + '-backup-' + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '.json';
    a.href = URL.createObjectURL(blob);
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    fileMsg('書き出しました（' + a.download + '）。生年月日と年金額が入っているので、取り扱いにご注意ください。');
  });
  $('import').addEventListener('click', function () { $('import-file').click(); });
  $('import-file').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > 1024 * 1024) { fileMsg('ファイルが大きすぎます（このツールで書き出したファイルを選んでください）。'); return; }
    var reader = new FileReader();
    reader.onload = function () {
      var obj;
      try { obj = JSON.parse(String(reader.result)); } catch (err) { fileMsg('ファイルを読み込めませんでした（JSON の形式ではありません）。'); return; }
      var res = C.fromExportFile(obj);
      if (!res.ok) { fileMsg(res.message); return; }
      if (!blank(draftOf(state)) && !window.confirm('今の入力内容を、ファイルの内容で置き換えます。よろしいですか？')) { fileMsg('読み込みをやめました。'); return; }
      state = res.data;
      ex = {};
      if (norm(obj.data).kyuchi) state.kyuchi = norm(obj.data).kyuchi;
      fillForm();
      update();
      fileMsg('読み込みました（' + f.name + '）。');
    };
    reader.onerror = function () { fileMsg('ファイルを読み込めませんでした。'); };
    reader.readAsText(f);
  });
  // 保存を消すのは全ツール共通の「保存したデータをすべて削除」ボタン（../reset-storage.js）

  // --- 確認日（一定期間たったら注意。在職老齢年金の基準額は毎年度変わる） ---
  (function () {
    var c = V.CHECKED.split('-');
    $('asof-date').textContent = c[0] + '年' + (+c[1]) + '月' + (+c[2]) + '日';
    var months = (now.getFullYear() - c[0]) * 12 + (now.getMonth() + 1 - c[1]);
    var fyEnd = (+V.zairo.from.slice(0, 4) + 1) + '-04';
    if (months >= V.STALE_MONTHS || todayYm >= fyEnd) {
      $('asof').classList.add('is-stale');
      $('asof').appendChild(document.createTextNode('。' + (todayYm >= fyEnd ? '在職老齢年金の基準額（' + V.zairo.fiscalYear + ' ' + man(V.zairo.base) + '）は新しい年度の額を反映していません' : '確認日から時間がたっています') + '。最新は日本年金機構の案内をご確認ください'));
    }
  })();

  $('tax-year').textContent = window.TaxValues.years[window.TaxValues.CURRENT].label;
  $('tax-nendo').textContent = window.JuminzeiValues.nendo[window.JuminzeiValues.CURRENT].label;

  fillForm();
  render();
  document.documentElement.classList.remove('js-loading');
})();
