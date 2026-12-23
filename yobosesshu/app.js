// 子どもの予防接種スケジュールの画面。計算は ../lib/yobosesshu.js、値は ../lib/yobosesshu-values.js
// 生年月日と受けた日は保存しない（localStorage も # も使わない）
(function () {
  'use strict';
  var Y = window.Yobosesshu, V = window.YobosesshuValues, V3 = window.ScreenV3;
  var $ = function (id) { return document.getElementById(id); };
  var setBar = window.ScreenParts.fixbar({ waitForUser: true });

  function todayJst() {
    var d = new Date(Date.now() + 9 * 3600000);
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  }
  // --- 開いた時の例（SCREEN 1.1「v3 の頁」、D2024）: 開いた日の 2 か月前の生年月日を欄に入れて開く。人が触ったら印を外し、空に戻しても例は出さない ---
  // 日付は固定しない。2 か月前の同じ日（無い日はその月の末日）
  function exampleBirth(today) {
    var y = +today.slice(0, 4), m = +today.slice(5, 7) - 2, d = +today.slice(8, 10);
    if (m < 1) { m += 12; y -= 1; }
    var last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return y + '-' + String(m).padStart(2, '0') + '-' + String(Math.min(d, last)).padStart(2, '0');
  }
  var ex = !$('birth').value;
  if (ex) $('birth').value = exampleBirth(todayJst());
  var STATUS = { now: 'いま標準の時期', late: '標準の時期を過ぎた', ended: '期間が終わった', follow: '前の回から', done: '受けた', open: '間隔があいた', ask: '相談' };

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  // girls: 定期接種の対象が女子だけのワクチン（HPV。予防接種法施行令 3 条）
  function label(r) { return r.short + '（' + (r.girls ? '女子・' : '') + r.dose + '）'; }
  function names(rows) { return rows.map(label).join('・'); }
  function md(s) { return (+s.slice(5, 7)) + '月' + (+s.slice(8, 10)) + '日'; }

  // 日付。今年でない日には年を付ける
  function near(s, today) { return (s.slice(0, 4) === today.slice(0, 4) ? '' : s.slice(0, 4) + '年') + md(s); }
  // 表と箇条の字。期の番号・月数・日付などは途中で折らない
  function nb(s) { return esc(s).replace(/第\d期|\d+週\d+日(?:後|まで)?|\d+月\d+日|\d{4}\/\d+\/\d+(?:まで|から|〜)?|\d[\d〜・]*(?:か月|週|日|回|歳)(?:以後|以上|以内|未満|目|後|まで)?|数えた日|標準の時期/g, '<span class="nb">$&</span>'); }
  function short(r) { return r.short + (r.girls ? '（女子）' : ''); }
  // 回の並びを 1 文に: B型肝炎・ロタ・5種混合の1回目、BCG
  function doses(rows) {
    var one = [], out = [];
    rows.forEach(function (r) {
      var d = r.dose.replace(/^初回 /, ''), last = one[one.length - 1];
      if (last && last.name === short(r)) last.dose += 'と' + d;
      else one.push({ name: short(r), dose: d === '1回' ? '' : 'の' + d });
    });
    one.forEach(function (x) {
      var last = out[out.length - 1];
      if (last && last.dose === x.dose) last.name += '・' + x.name;
      else out.push(x);
    });
    return out.map(function (x) { return x.name + x.dose; }).join('、');
  }
  // ワクチンの名前は、括弧の前で折る
  function title(t) { return nb(t).replace(/（[^）]*）/, '<span class="paren">$&</span>').replace('ヒトパピローマ', '$&<wbr>'); }
  function uniq(x, i, a) { return a.indexOf(x) === i; }
  function vaccines(rows) { return rows.map(short).filter(uniq).join('・'); }

  // 答えの面（yorozu-plans D2033）。下の「いまの時期」と同じ s から、上から順に最初に当たる 1 つ
  //   いま標準の時期の回 → 前の回から間隔があいた回 → 次の標準の時期か次の回の最初の日 → 定期接種の期間の終わり → なし
  //   戻り値 { lead, num, unit } か { lead, word } と、その日・その数の回の文 line、先に終わる期間の文 end
  function answer(s, today) {
    // 標準の時期を過ぎた、まだ期間内の回。国がすすめていない回（lateNote）は数えない
    var left = s.rows.filter(function (r) { return (r.status === 'late' && !r.lateNote) || (r.next && r.next.state === 'ask'); });
    var last = left.map(function (r) { return r.target.to; }).sort()[0];
    var ending = left.filter(function (r) { return r.target.to === last; });
    var end = left.length ? vaccines(ending) + 'の定期接種は、' + near(last, today) + 'まで。' : '';
    if (s.now.length) return { lead: 'いま標準の時期のワクチン', num: s.now.map(short).filter(uniq).length, unit: 'つ', line: doses(s.now) + '。', end: '' };
    var open = s.rows.filter(function (r) { return r.status === 'open'; });
    if (open.length) return { lead: '前の回から間隔があいた回', num: open.length, unit: 'つ', line: doses(open) + '。', end: end };
    var gap = s.rows.filter(function (r) { return r.status === 'before' && !r.std; });
    var from = function (r) { return r.next.two && r.next.two.from < r.next.from ? r.next.two.from : r.next.from; };
    var first = gap.map(from).sort()[0];
    if (first && (!s.next || first < s.next.date)) return { lead: '次の回の最初の日', word: near(first, today), line: doses(gap.filter(function (r) { return from(r) === first; })) + '。', end: end };
    if (s.next) return { lead: '次の標準の時期', word: near(s.next.date, today), line: doses(s.next.rows) + '。', end: end };
    if (left.length) {
      // 全部の回が期間の内に入る 1 回目の最後の日。下の「いまの時期」と同じ lastStart
      var firsts = ending.filter(function (r) { return r.lastStart && !r.lastStart.passed; });
      return { lead: '定期接種の期間の終わり', word: near(last, today), line: vaccines(ending) + '。', end: firsts.map(function (r) { return (ending.length > 1 ? short(r) + 'の' : '') + '全部の回を受けるなら、1回目は' + near(r.lastStart.to, today) + 'まで。'; }).join('') };
    }
    var over = s.rows.filter(function (r) { return r.next && r.next.state === 'over'; });
    return { lead: '定期接種の期間内の回', word: 'なし', line: over.length ? vaccines(over) + 'は、医師か市区町村に相談。' : '', end: '' };
  }

  // 遅れて始める時の回数（受けたかは聞いていないので「まだ受けていなければ」の形）
  function startText(r) {
    var l = r.lateStart;
    return 'まだ1回も受けていなければ、これから始める回数は' + l.times + '回（' + Y.short(l.to) + 'までに' + (l.times > 1 ? '始める' : '受ける') + '時' + (l.how ? '。' + l.how : '') + '）';
  }

  // 全部の回が期間の内に入る 1 回目の最後の日。国の注意ではなく、間隔の足し算（yorozu-plans D1963）。過ぎた後は相談の 1 文まで
  function lastText(r) {
    return '全部の回が間に合うのは、1回目を' + Y.short(r.lastStart.to) + 'までに受けた場合（間隔から計算）' + (r.lastStart.passed ? '。この日を過ぎています。まだ1回目を受けていなければ、医師か市区町村に相談してください' : '');
  }

  // --- 受けた日の欄（任意）。欄は最初に全部作っておき、いまの子に要る分だけ見せる（打っている間に作り直さない） ---
  var ERR = { order: '前の回の日より後の日を、1回目から順に入力してください。', future: '今日までの日を入力してください。', range: '定期接種の期間外の日です。母子健康手帳で日を確かめてください。', short: '決まった間隔より短い日です。母子健康手帳で日を確かめてください。' };
  function most(v) { return 1 + Math.max.apply(null, (v.courses || [v]).map(function (c) { return (c.steps || []).length; })); }
  $('given-list').innerHTML = V.VACCINES.map(function (v) {
    var h = '';
    for (var i = 0; i < most(v); i++) {
      var id = 'g-' + v.id + '-' + i;
      h += '<div class="field" id="' + id + '-f"><label for="' + id + '" id="' + id + '-l"></label><input type="date" id="' + id + '" aria-describedby="' + id + '-e"><p class="field-error" id="' + id + '-e" hidden></p></div>';
    }
    return '<fieldset id="g-' + v.id + '"><legend>' + esc(v.short) + (v.girls ? '（女子）' : '') + '</legend><div class="grid2">' + h + '</div></fieldset>';
  }).join('');
  function readGiven() {
    var out = {};
    V.VACCINES.forEach(function (v) {
      out[v.id] = [];
      for (var i = 0; i < most(v); i++) out[v.id].push($('g-' + v.id + '-' + i).value);
    });
    return out;
  }
  // 今日が期間の内のワクチンだけ、入れた回の次の欄まで出す（合わない日が在れば、その欄まで）
  function showGiven(birth, today, given) {
    V.VACCINES.forEach(function (v) {
      var p = Y.progress(birth, v.id, given[v.id], today), n = given[v.id].filter(Boolean).length;
      var all = p ? p.labels : [v.one || v.doses[0].label];
      if (p && p.error) n = Math.min(n, p.error.index);
      $('g-' + v.id).hidden = !given[v.id].some(Boolean) && (Y.resolve(birth, v.target[0]) > today || Y.resolve(birth, v.target[1]) < today);
      for (var i = 0; i < most(v); i++) {
        var id = 'g-' + v.id + '-' + i, on = !!given[v.id][i] || (i < all.length && i <= n), e = p && p.error && p.error.index === i ? ERR[p.error.kind] : '';
        $(id + '-f').hidden = !on;
        $(id + '-l').textContent = all[i] || (i + 1) + '回目';
        $(id + '-e').textContent = e;
        $(id + '-e').hidden = !e;
        $(id).max = today;
      }
    });
  }

  // 次の回の文。日付は前の回からの間隔で数えた日。受けられるかどうかは書かない（yorozu-plans D1963）
  var ASK = '医師か市区町村に相談してください';
  // 期間の後になる回: 間隔から数えた最初の日と、期間の終わりから何日後か
  function overText(o) { return '最初の日は、間隔から数えて ' + Y.short(o.from) + ' で、定期接種の終わり（' + Y.short(o.to) + '）の' + o.days + '日後'; }
  function nextText(x) {
    if (x.state === 'ended') return '定期接種の期間が終わっています';
    if (x.state === 'ask') return '次の回の日と回数は、' + ASK;
    if (x.state === 'over') return overText(x.overs[0]) + 'です。' + ASK;
    var u = function (d) { return d ? '（標準は ' + Y.short(d) + '）' : ''; };
    return (x.two ? '2回で終える時は ' + Y.short(x.two.from) + ' から' + u(x.two.usual) + '、3回受ける時は ' : '') + Y.short(x.from) + ' から' + u(x.usual) + '。' +
      (x.std ? '標準の時期は ' + Y.short(x.std.from) + '〜' + Y.short(x.std.to) + '、' : '') + '定期接種は ' +
      x.ends.map(function (e) { return (e.label ? e.label + 'が ' : '') + Y.short(e.to) + 'まで' + (e.to < x.from ? '（間隔をあけると過ぎます）' : ''); }).join('、') +
      (x.tail && !x.overs.length ? '。その後の回は、間隔をあけると期間の後になります。' + ASK : '');   // 日の出る後の回は、その回の行に
  }

  function render() {
    var today = todayJst();
    var birth = $('birth').value;
    V3.example('birth', ex);
    var given = readGiven();
    var known = !ex && !!Y.parse(birth) && birth <= today;
    $('given').hidden = !known;
    if (known) showGiven(birth, today, given);
    var count = V.VACCINES.reduce(function (n, v) { return n + given[v.id].filter(Boolean).length; }, 0);
    $('given-state').textContent = count ? count + '回分' : '入力なし';
    var s = Y.schedule(birth, today, known ? given : null);
    var tb = $('sched').tBodies[0];
    var ok = !!s && birth <= today, a = ok ? answer(s, today) : null;
    // 答えの面: 使った条件・数か日付 1 つ・その回
    $('r-cond').textContent = ok ? (ex ? '例:\u00a0' : '') + Y.ja(birth) + '生まれ' + V3.others({ given: known ? given : null }, { given: null }, count ? [['given']] : [], function (x) {
      var y = answer(Y.schedule(birth, today, x.given), today);
      return [y.lead, y.num, y.word];
    }) + 'なら、' : '';
    $('r-lead').textContent = ok ? a.lead : s ? '生年月日が今日より後です' : '生年月日を入力すると日付が出ます';
    if (ok && a.num) V3.num('r-big', String(a.num), a.unit);
    else V3.word('r-big', ok ? a.word : '—');
    $('next').hidden = !ok || !a.line;
    $('next-pre').textContent = ok ? a.line : '';
    $('r-detail').hidden = !ok || !a.end;
    $('r-detail').textContent = ok ? a.end : '';
    setBar(ok ? a.lead + ' ' + (a.num ? a.num + a.unit : a.word) : '');
    $('list-card').hidden = !ok;
    $('now').hidden = !ok;
    if (!ok) {
      $('r-now').innerHTML = $('r-late').innerHTML = '';
      $('r-next').hidden = true;
      tb.innerHTML = '';
      return;
    }
    // いまの時期: 今日が標準の時期に入っている回と、次に入る日
    var none = !s.now.length && !s.next;
    $('r-now').innerHTML = s.now.map(function (r) { return '<li>' + nb(label(r) + ': 標準の時期は ' + Y.short(r.std.to) + 'まで') + '。</li>'; }).join('') +
      (s.now.length || none ? '' : '<li>標準的な時期に入っている回は、いまはありません。</li>') +
      (s.next ? '<li>次に標準の時期に入るのは ' + nb(Y.short(s.next.date) + ' の ' + names(s.next.rows)) + '。</li>' : '') +
      (!none || s.rows.some(function (r) { return r.next && r.next.state === 'date'; }) ? '' : a.word === 'なし' && !a.line ? '<li>定期接種の期間はすべて終わっています。</li>' : '<li>標準的な時期はすべて過ぎています。</li>');
    // 受けた日が入ったワクチンは、次の回だけを 1 行ずつ。過ぎた回の並びには入れない
    var nexts = s.rows.filter(function (r) { return r.next; });
    $('r-next').hidden = !nexts.length;
    $('r-next-list').innerHTML = nexts.map(function (r) { return '<li>' + nb(label(r) + ': ' + nextText(r.next)) + '。</li>' + (r.next.tail ? s.rows.filter(function (q) { return q.vaccine === r.vaccine && q.over; }).map(function (q) { return '<li>' + nb(label(q) + ': ' + overText(q.over) + 'です。' + ASK) + '。</li>'; }).join('') : ''); }).join('');
    var late = s.late.filter(function (r) { return !r.progress; });
    // 過ぎた後は国がすすめていない回（lateNote）は、「まだ期間内」の並びに入れずに 1 行ずつ出す
    var passed = s.now.concat(late).filter(function (r) { return r.lastStart && r.lastStart.passed; });
    var open = late.filter(function (r) { return !r.lateNote && passed.indexOf(r) < 0; });
    // まだの日付は、標準の時期を過ぎた回と、標準の時期の内に最後の日が来る回だけ（標準の時期の子に、何年も先の日を並べない。一覧には全部出る）
    var lasts = s.now.concat(late).filter(function (r) { return r.lastStart && !r.lastStart.passed && (r.status === 'late' || r.lastStart.to <= r.std.to); });
    $('r-late').innerHTML = late.filter(function (r) { return r.lateNote; }).map(function (r) {
      return '<li>' + nb(label(r) + ': ' + r.lateNote) + '。</li>';
    }).join('') + passed.map(function (r) {
      return '<li>' + nb(label(r) + ': ' + lastText(r)) + '。</li>';
    }).join('') + (open.length
      ? '<li>標準の時期を過ぎて、まだ定期接種の期間内: ' + open.map(function (r) { return nb(label(r) + Y.short(r.target.to) + 'まで'); }).join('、') + '。受けたかどうかは母子健康手帳で確かめてください。</li>'
      : '') + open.filter(function (r) { return r.lateStart; }).map(function (r) {
      return '<li>' + nb(r.short + ': ' + startText(r)) + '。</li>';
    }).join('') + (lasts.length
      ? '<li>全部の回が間に合う、1回目の最後の日（間隔から計算）: ' + lasts.map(function (r) { return nb(short(r) + ' ' + Y.short(r.lastStart.to)); }).join('、') + '。</li>'
      : '');
    // ワクチンごとに 1 行。回ごとの日付と間隔は行の中に並べる
    var groups = [];
    s.rows.forEach(function (r) { if (r.first) groups.push([r]); else groups[groups.length - 1].push(r); });
    tb.innerHTML = groups.map(function (g) {
      var f = g[0];
      var lines = g.map(function (r) {
        var when = r.done ? Y.short(r.done) : r.next ? '' : r.std ? '<span class="nb">' + Y.short(r.std.from) + '〜</span><span class="nb">' + Y.short(r.std.to) + '</span>' : '';
        var sub = (r.next ? nb(nextText(r.next)) : '') + (r.std && r.stdText ? nb(r.stdText) : '') + (r.std && r.stdText && r.gap ? '。' : '') + (r.gap ? nb(r.gap) : '') + (r.over ? '。' + nb(overText(r.over)) : '') + (r.lateNote ? '。' + nb(r.lateNote) : '') + (r.lateStart ? '。' + nb(startText(r)) : '') + (r.lastStart ? (r.stdText || r.gap ? '。' : '') + nb(lastText(r)) : '');
        var st = r.status === 'follow' || r.status === 'before' ? '' : '<span class="st st-' + r.status + '">' + esc(STATUS[r.status]) + '</span>';
        return '<li><span class="dose">' + nb(r.dose) + '</span> ' + (when ? '<b>' + when + '</b>' : '') + st + (sub ? '<small>' + sub + '</small>' : '') + '</li>';
      }).join('');
      var cls = g.some(function (r) { return r.status === 'now'; }) ? 'now' : f.status === 'ended' ? 'ended' : '';
      var until = f.ends.length ? f.ends.map(function (e) { return e.label + 'は ' + Y.short(e.to) + 'まで'; }).join('、') : Y.short(f.target.to) + 'まで';
      return '<tr class="' + cls + '"><th scope="row">' + title(f.name) + '<small>定期接種' + (f.girls ? '（女子）' : '') + ' ' + nb(until) + '</small><small class="tt">' + nb(f.targetText) + '</small></th><td><ul class="doses">' + lines + '</ul></td></tr>';
    }).join('');
    $('print-note').textContent = '生年月日 ' + Y.ja(s.birth) + (ex ? '（例）' : '') + '・' + Y.ja(today) + ' に yorozu-craft.com/seido-keisan/yobosesshu/ で作成。厚生労働省「定期接種実施要領」（' + V.YOURYOU_REVISION + '）と予防接種法施行令による。実際の接種の日は市区町村の案内とかかりつけの医師が決めます。';
    if (!ex) window.yzUsed?.();
  }

  $('oos').innerHTML = V.OUT_OF_SCOPE.map(function (t) { return '<li>' + nb(t) + '</li>'; }).join('');
  function onBirth() { ex = false; render(); }
  $('given-list').addEventListener('change', render);
  $('given-list').addEventListener('input', render);
  $('birth').addEventListener('change', onBirth);
  $('birth').addEventListener('input', onBirth);
  $('print').addEventListener('click', function () { window.print(); });

  // 確認日から一定期間たったら注意
  (function () {
    var c = V.CHECKED.split('-');
    $('asof-date').textContent = c[0] + '年' + (+c[1]) + '月' + (+c[2]) + '日';
    if ($('about-checked')) $('about-checked').textContent = $('asof-date').textContent;   // 「この道具について」の確認日も同じ値（HTML に日付は書かない。Q-348）
    var now = new Date();
    var months = (now.getFullYear() - c[0]) * 12 + (now.getMonth() + 1 - c[1]);
    if (months >= V.STALE_MONTHS) {
      $('asof').classList.add('is-stale');
      $('asof').appendChild(document.createTextNode('。確認日から時間がたっています。最新の定期接種は市区町村・厚生労働省の案内をご確認ください'));
    }
  })();
  render();
  document.documentElement.classList.remove('js-loading');
})();
