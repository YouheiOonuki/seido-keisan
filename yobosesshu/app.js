// 子どもの予防接種スケジュールの画面。計算は ../lib/yobosesshu.js、値は ../lib/yobosesshu-values.js
// 生年月日と受けた日は保存しない（localStorage も # も使わない）
(function () {
  'use strict';
  var Y = window.Yobosesshu, V = window.YobosesshuValues, S = window.ScreenParts;
  var $ = function (id) { return document.getElementById(id); };
  var setBar = S.fixbar();

  function todayJst() {
    var d = new Date(Date.now() + 9 * 3600000);
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  }
  // --- 開いた時の例（yorozu-plans Q-2193。Q-2185 と同じ形）: 生年月日が空の間は、開いた日の 2 か月前に生まれた子の答えを出す。入れたら今の動き ---
  // 日付は固定しない。2 か月前の同じ日（無い日はその月の末日）
  function exampleBirth(today) {
    var y = +today.slice(0, 4), m = +today.slice(5, 7) - 2, d = +today.slice(8, 10);
    if (m < 1) { m += 12; y -= 1; }
    var last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return y + '-' + String(m).padStart(2, '0') + '-' + String(Math.min(d, last)).padStart(2, '0');
  }
  var touched = false;   // 画面で 1 度でも生年月日が動いたら、空に戻っても例は出さない
  var STATUS = { now: 'いま標準の時期', before: 'これから', late: '標準の時期を過ぎた', ended: '期間が終わった', follow: '前の回から', done: '受けた', open: '間隔があいた', ask: '相談' };

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  // girls: 定期接種の対象が女子だけのワクチン（HPV。予防接種法施行令 3 条）
  function label(r) { return r.short + '（' + (r.girls ? '女子・' : '') + r.dose + '）'; }
  function names(rows) { return rows.map(label).join('・'); }

  // 遅れて始める時の回数（受けたかは聞いていないので「まだ受けていなければ」の形）
  function startText(r) {
    var l = r.lateStart;
    return 'まだ1回も受けていなければ、これから始める回数は' + l.times + '回（' + Y.short(l.to) + 'までに' + (l.times > 1 ? '始める' : '受ける') + '時' + (l.how ? '。' + l.how : '') + '）';
  }

  // 全部の回が期間の内に入る 1 回目の最後の日。国の注意ではなく、間隔の足し算（yorozu-plans D1963）。過ぎた後は相談の 1 文まで
  function lastText(r) {
    return '全部の回が期間の内に入るのは、' + Y.short(r.lastStart.to) + 'までに始めた時（間隔から数えた日）' + (r.lastStart.passed ? '。この日を過ぎています。まだ1回目を受けていなければ、医師か市区町村に相談してください' : '');
  }

  // --- 受けた日の欄（任意）。欄は最初に全部作っておき、いまの子に要る分だけ見せる（打っている間に作り直さない） ---
  var ERR = { order: '前の回の日より後の日を、1回目から順に入れてください。', future: '今日までの日を入れてください。', range: '定期接種の期間の外の日です。母子健康手帳で日を確かめてください。', short: '決まった間隔より短い日です。母子健康手帳で日を確かめてください。' };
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
  function nextText(x) {
    if (x.state === 'ended') return '定期接種の期間が終わっています';
    if (x.state === 'ask') return '次の回の日と回数は、' + ASK;
    if (x.state === 'over') return '間隔をあけると ' + Y.short(x.from) + ' からで、定期接種の期間（' + Y.short(x.ends[x.ends.length - 1].to) + 'まで）の後です。' + ASK;
    var u = function (d) { return d ? '（標準は ' + Y.short(d) + '）' : ''; };
    return (x.two ? '2回で終える時は ' + Y.short(x.two.from) + ' から' + u(x.two.usual) + '、3回受ける時は ' : '') + Y.short(x.from) + ' から' + u(x.usual) + '。' +
      (x.std ? '標準の時期は ' + Y.short(x.std.from) + '〜' + Y.short(x.std.to) + '、' : '') + '定期接種は ' +
      x.ends.map(function (e) { return (e.label ? e.label + 'が ' : '') + Y.short(e.to) + 'まで' + (e.to < x.from ? '（間隔をあけると過ぎます）' : ''); }).join('、') +
      (x.tail ? '。その後の回は、間隔をあけると期間の後になります。' + ASK : '');
  }

  function render() {
    var today = todayJst();
    var ex = !touched && !$('birth').value;
    var birth = ex ? exampleBirth(today) : $('birth').value;
    $('r-example').hidden = !ex;
    $('r-example').textContent = ex ? '例: ' + Y.ja(birth) + '生まれ（2 か月前）の場合' : '';
    var given = readGiven();
    var known = !ex && !!Y.parse(birth) && birth <= today;
    $('given').hidden = !known;
    if (known) showGiven(birth, today, given);
    var s = Y.schedule(birth, today, known ? given : null);
    var tb = $('sched').tBodies[0];
    var pre = ex ? '例 ' : '';
    if (!s || birth > today) {
      $('r-big').textContent = '—';
      $('r-detail').textContent = s ? '生年月日が今日より後です。' : '生年月日を入れると出ます。';
      $('r-late').innerHTML = '';
      $('r-next').hidden = true;
      tb.innerHTML = '<tr><td colspan="2">—</td></tr>';
      setBar('');
      return;
    }
    if (s.now.length) {
      $('r-big').textContent = names(s.now);
      $('r-big').classList.toggle('long', names(s.now).length > 12);
      $('r-detail').textContent = '今日（' + Y.ja(today) + '）が標準的な時期に入っている回です。' + (s.next ? '次は ' + Y.ja(s.next.date) + ' から ' + names(s.next.rows) + '。' : '');
      setBar(pre + 'いま: ' + s.now.map(function (r) { return r.short + (r.girls ? '（女子）' : ''); }).join('・'));
    } else if (s.next) {
      $('r-big').textContent = Y.ja(s.next.date) + ' から';
      $('r-big').classList.remove('long');
      $('r-detail').textContent = '次に標準的な時期に入るのは ' + names(s.next.rows) + ' です。';
      setBar(pre + '次: ' + Y.short(s.next.date));
    } else if (s.rows.some(function (r) { return r.next && r.next.state === 'date'; })) {
      $('r-big').textContent = names(s.rows.filter(function (r) { return r.next && r.next.state === 'date'; }));
      $('r-big').classList.toggle('long', $('r-big').textContent.length > 12);
      $('r-detail').textContent = '次の回です。';
      setBar('');
    } else {
      $('r-big').textContent = '標準的な時期はすべて過ぎています';
      $('r-detail').textContent = '下の一覧で、定期接種の期間の終わりを確かめてください。';
      setBar('');
    }
    // 受けた日が入ったワクチンは、次の回だけを 1 行ずつ。過ぎた回の並びには入れない
    var nexts = s.rows.filter(function (r) { return r.next; });
    $('r-next').hidden = !nexts.length;
    $('r-next-list').innerHTML = nexts.map(function (r) { return '<li>' + esc(label(r) + ': ' + nextText(r.next)) + '。</li>'; }).join('');
    var late = s.late.filter(function (r) { return !r.progress; });
    // 過ぎた後は国がすすめていない回（lateNote）は、「まだ期間内」の並びに入れずに 1 行ずつ出す
    var passed = s.now.concat(late).filter(function (r) { return r.lastStart && r.lastStart.passed; });
    var open = late.filter(function (r) { return !r.lateNote && passed.indexOf(r) < 0; });
    // まだの日付は、標準の時期を過ぎた回と、標準の時期の内に最後の日が来る回だけ（標準の時期の子に、何年も先の日を並べない。一覧には全部出る）
    var lasts = s.now.concat(late).filter(function (r) { return r.lastStart && !r.lastStart.passed && (r.status === 'late' || r.lastStart.to <= r.std.to); });
    $('r-late').innerHTML = late.filter(function (r) { return r.lateNote; }).map(function (r) {
      return '<li>' + esc(label(r) + ': ' + r.lateNote) + '。</li>';
    }).join('') + passed.map(function (r) {
      return '<li>' + esc(label(r) + ': ' + lastText(r)) + '。</li>';
    }).join('') + (open.length
      ? '<li>標準の時期を過ぎて、まだ定期接種の期間内: ' + open.map(function (r) { return esc(label(r) + Y.short(r.target.to) + 'まで'); }).join('、') + '。受けたかどうかは母子健康手帳で確かめてください。</li>'
      : '') + open.filter(function (r) { return r.lateStart; }).map(function (r) {
      return '<li>' + esc(r.short + ': ' + startText(r)) + '。</li>';
    }).join('') + (lasts.length
      ? '<li>全部の回が期間の内に入る、1回目の最後の日（間隔から数えた日）: ' + lasts.map(function (r) { return esc(r.short + (r.girls ? '（女子）' : '') + ' ' + Y.short(r.lastStart.to)); }).join('、') + '。</li>'
      : '');
    // ワクチンごとに 1 行。回ごとの日付と間隔は行の中に並べる
    var groups = [];
    s.rows.forEach(function (r) { if (r.first) groups.push([r]); else groups[groups.length - 1].push(r); });
    tb.innerHTML = groups.map(function (g) {
      var f = g[0];
      var lines = g.map(function (r) {
        var when = r.done ? Y.short(r.done) : r.next ? '' : r.std ? Y.short(r.std.from) + '〜' + Y.short(r.std.to) : '';
        var sub = (r.next ? esc(nextText(r.next)) : '') + (r.std && r.stdText ? esc(r.stdText) : '') + (r.std && r.stdText && r.gap ? '。' : '') + (r.gap ? esc(r.gap) : '') + (r.lateNote ? '。' + esc(r.lateNote) : '') + (r.lateStart ? '。' + esc(startText(r)) : '') + (r.lastStart ? (r.stdText || r.gap ? '。' : '') + esc(lastText(r)) : '');
        var st = r.status === 'follow' ? '' : '<span class="st st-' + r.status + '">' + esc(STATUS[r.status]) + '</span>';
        return '<li><span class="dose">' + esc(r.dose) + '</span> ' + (when ? '<b>' + when + '</b>' : '') + st + (sub ? '<small>' + sub + '</small>' : '') + '</li>';
      }).join('');
      var cls = g.some(function (r) { return r.status === 'now'; }) ? 'now' : f.status === 'ended' ? 'ended' : '';
      var until = f.ends.length ? f.ends.map(function (e) { return e.label + 'は ' + Y.short(e.to) + 'まで'; }).join('、') : Y.short(f.target.to) + 'まで';
      return '<tr class="' + cls + '"><th scope="row">' + esc(f.name) + '<small>定期接種' + (f.girls ? '（女子）' : '') + ' ' + until + '</small><small class="tt">' + esc(f.targetText) + '</small></th><td><ul class="doses">' + lines + '</ul></td></tr>';
    }).join('');
    $('print-note').textContent = '生年月日 ' + Y.ja(s.birth) + '・' + Y.ja(today) + ' に yorozu-craft.com/seido-keisan/yobosesshu/ で作成。厚生労働省「定期接種実施要領」（' + V.YOURYOU_REVISION + '）と予防接種法施行令による。実際の接種の日は市区町村の案内とかかりつけの医師が決めます。';
    window.yzUsed?.();
  }

  $('oos').innerHTML = V.OUT_OF_SCOPE.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
  function onBirth() { touched = true; render(); }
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
})();
