// ===========================
// 高校無償化の計算（2026年度）— 画面の制御
// 計算は ../lib/koko.js（純粋関数）、制度の値は ../lib/koko-values.js にだけ置く
// ===========================
(function () {
  'use strict';

  var K = window.Koko;
  var V = window.KokoValues;
  var SP = window.ScreenParts;

  // --- ブラウザへの保存（README「ツールを追加するとき」12。キーは "seido-keisan_" で始める） ---
  var KEY_PREFIX = 'seido-keisan_';
  var DRAFT = 'koko_draft';
  var store = {
    get: function (name, fallback) {
      try { var v = localStorage.getItem(KEY_PREFIX + name); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
    },
    set: function (name, value) { try { localStorage.setItem(KEY_PREFIX + name, JSON.stringify(value)); } catch (e) { /* 続ける */ } },
    remove: function (name) { try { localStorage.removeItem(KEY_PREFIX + name); } catch (e) { /* 続ける */ } },
  };

  var $ = function (id) { return document.getElementById(id); };
  var page = document.querySelector('main');
  var yen = K.yen;
  // 比べるために残した学校（yorozu-plans Q-2188）。キーは draft の続きにして、共通の「保存したデータをすべて削除」で一緒に消える
  var KEPT = DRAFT + '_compare';
  var kept = (function (a) { return Array.isArray(a) ? a.slice(0, K.COMPARE_MAX - 1).map(K.normalizeInput) : []; })(store.get(KEPT, []));

  // --- 開いた時の例（SCREEN 1.1「v3 の頁」、D2024・D2036）: 保存に無い欄は例の値を入れて開く。保存に在る欄は人が触った値 ---
  // ex は人が触っていない例の欄。画面に印を出し、端末には保存しない
  var V3 = window.ScreenV3;
  var EXAMPLE = { setchi: 'shiritsu', type: 'zen', fee: 600000 };
  var ex = {};
  var state = (function () {
    var saved = store.get(DRAFT, {});
    if (!saved || typeof saved !== 'object' || blank(saved)) saved = {};   // 何も入れていない保存は、初めて開いた時と同じ
    var s = K.normalizeInput(saved);
    Object.keys(EXAMPLE).forEach(function (k) { if (saved[k] === undefined) { ex[k] = true; s[k] = k === 'fee' ? exampleFee(s) : EXAMPLE[k]; } });
    return s;
  })();
  function blank(d) { return JSON.stringify(K.normalizeInput(d)) === JSON.stringify(K.normalizeInput({})); }
  function draftOf(s) { var d = K.normalizeInput(s); Object.keys(ex).forEach(function (k) { delete d[k]; }); return d; }

  function man(n) { var m = Math.floor(n / 10000), r = n % 10000; return (m ? m.toLocaleString('ja-JP') + '万' : '') + (r ? r.toLocaleString('ja-JP') : m ? '' : '0') + '円'; }
  function getPath(obj, path) { return path.split('.').reduce(function (o, k) { return o ? o[k] : undefined; }, obj); }
  function setPath(obj, path, v) {
    var ks = path.split('.'), o = obj;
    for (var i = 0; i < ks.length - 1; i++) { if (!o[ks[i]] || typeof o[ks[i]] !== 'object') o[ks[i]] = {}; o = o[ks[i]]; }
    o[ks[ks.length - 1]] = v;
  }

  // 都道府県の選択肢
  (function () {
    var sel = $('pref');
    V.PREFS.forEach(function (p) {
      var o = document.createElement('option');
      var k = V.PREF_KEY[p];
      o.value = p; o.textContent = p + (!k ? '' : k === 'aichi' || k === 'hyogo' ? '（入学金の補助を計算）' : '（上乗せを計算）');
      sel.appendChild(o);
    });
  })();

  function fields() { return page.querySelectorAll('[data-k]'); }
  function fillForm() {
    fields().forEach(function (el) {
      var v = getPath(state, el.dataset.k);
      if (el.type === 'checkbox') el.checked = !!v;
      else if (el.type === 'radio') el.checked = String(v) === el.value;
      else el.value = v === undefined || v === null ? '' : String(v);
    });
    updateUi();
  }
  function readField(el) {
    if (el.type === 'radio' && !el.checked) return;
    var v = el.type === 'checkbox' ? el.checked : el.value;
    if (el.dataset.k === 'years') v = Number(v);
    setPath(state, el.dataset.k, v);
    delete ex[el.dataset.k];
    if (ex.fee && state.fee !== exampleFee(state)) { state.fee = exampleFee(state); $('fee').value = String(state.fee); }
  }
  // 国公立を選んだ時の授業料の例は、支給限度額（月額 × 12）。私立は EXAMPLE の額
  function exampleFee(s) { return s.setchi === 'shiritsu' ? EXAMPLE.fee : V.MONTHLY[s.setchi][s.type] * 12; }
  function optState(detailsId, t) { var s = $(detailsId).querySelector('.opt-state'); if (s.textContent !== t) s.textContent = t; }

  function updateUi() {
    var d = K.normalizeInput(state);
    var unitOk = K.UNIT_TYPES.indexOf(d.type) >= 0;
    $('feemode-field').hidden = !unitOk;
    var unit = d.feeMode === 'unit';
    document.querySelectorAll('.mode-year').forEach(function (el) { el.hidden = unit; });
    document.querySelectorAll('.mode-unit').forEach(function (el) { el.hidden = !unit; });
    // 上乗せの条件
    var key = V.PREF_KEY[d.pref];
    $('pref-osaka').hidden = key !== 'osaka';
    $('pref-kanagawa').hidden = key !== 'kanagawa';
    $('pref-saitama').hidden = key !== 'saitama';
    $('pref-aichi').hidden = key !== 'aichi';
    $('pref-hyogo').hidden = key !== 'hyogo';
    var ps;
    if (!d.pref) ps = '都道府県が未選択';
    else if (!key) ps = d.pref + 'は計算しない';
    else if (d.setchi !== 'shiritsu') ps = '私立だけ計算';
    else if (key === 'osaka') ps = d.osakaSuishin ? '大阪府・推進校' : '大阪府・推進校でない';
    else if (key === 'kanagawa') ps = d.kanagawaIn ? '神奈川県・県内の学校' : '神奈川県・県外の学校';
    else if (key === 'saitama') ps = !d.saitamaIn ? '埼玉県・対象の学校でない' : '埼玉県・' + V.PREF.saitama.kubun[d.saitamaKubun].label.replace(/（.*/, '');
    else if (key === 'aichi') ps = d.aichiIn ? '愛知県・県内の学校' : '愛知県・県外の学校';
    else if (key === 'hyogo') ps = !d.hyogoIn ? '兵庫県・対象の学校でない' : d.hyogoHikazei ? '兵庫県・入学金支援あり' : '兵庫県・入学金支援なし';
    else ps = '東京都（都外の学校も対象）';
    optState('d-pref', ps);
    var msg = '';
    if (d.pref && !key) msg = K.otherPrefMsg(d);
    else if (key === 'aichi') msg = '愛知県の2026年度の授業料の補助は、国の就学支援金と同じ上限（全日制 457,200円）です。県独自の分は入学納付金（全日制 200,000円まで）。';
    else if (key === 'hyogo') msg = '兵庫県の2026年度の授業料の支援は、国の就学支援金と同じ上限（全日制 457,200円）です。入学金支援は条件のある世帯だけ。';
    else if (key === 'saitama') msg = '埼玉県は、授業料の上乗せは生活保護・家計急変の世帯だけで、基準①・②は施設費等と入学金の補助です（入学金・施設費は「入学金・施設費」に入力すると差し引きます）。';
    else if (key === 'tokyo') msg = '東京都は、生徒と保護者が都内に住んでいれば都外の学校も対象です（通信制は都認可のみで、上乗せなし）。';
    else if (!d.pref) msg = '住んでいる都道府県を選ぶと、ここに条件が出ます。';
    $('pref-msg').textContent = msg;
    // 国籍・在留資格
    $('gai-block').hidden = d.status !== 'gai';
    var kubun = { c: '約590万円未満', b: '約590万〜910万円', a: '約910万円以上' }[d.gai.kubun];
    optState('d-status', d.status === 'shin' ? '新制度の対象' : '新制度の対象外（' + kubun + '・' + (d.gai.zaiko ? '在校生' : '新入生') + (d.gai.ryugaku ? '・留学' : '') + '）');
    optState('d-other', d.shisetsu === null && d.nyugaku === null ? '入力なし'
      : [d.shisetsu !== null ? '施設費など 年' + yen(d.shisetsu) : '', d.nyugaku !== null ? '入学金 ' + yen(d.nyugaku) : ''].filter(Boolean).join('・'));
    optState('d-years', d.years + '年');
    optState('d-cmp', (kept.length + 1) + '校');
  }

  // --- 結果の表示 ---
  var setBar = SP.fixbar({ waitForUser: true });
  function row(tb, label, amount, rule, cls) {
    var tr = document.createElement('tr');
    if (cls) tr.className = cls;
    var th = document.createElement('th'); th.scope = 'row'; th.textContent = label;
    if (rule) { var s = document.createElement('span'); s.className = 'rule'; s.textContent = rule; th.appendChild(s); }
    var td = document.createElement('td'); td.textContent = amount;
    tr.appendChild(th); tr.appendChild(td); tb.appendChild(tr);
    return tr;
  }
  var PREF_WHY = {
    none: '都道府県が未選択', other: 'この道府県は計算しない', public: '私立だけ計算', notype: 'この学校の種類は対象外',
    notcalc: 'この条件では計算しない', nosuishin: '推進校でない', outside: '県外の学校は対象外',
  };

  // 比べの表: 残した学校と今の入力で 2 校以上の時だけ出す。行の値は K.compare（学校ごとに calc を単独で呼ぶ）
  // 触っていない例は学校として扱わない: 授業料が例のままなら残せず、3 つとも例のままなら比べの表も出さない
  function renderCompare(allEx, feeEx, ready) {
    $('cmp-add').disabled = feeEx || !ready || kept.length >= K.COMPARE_MAX - 1;
    $('cmp-clear').hidden = kept.length === 0;
    var rows = allEx ? [] : K.compare(kept.concat([K.normalizeInput(state)]));
    $('cmp-box').hidden = rows.length === 0;
    var tb = $('cmp').tBodies[0];
    tb.textContent = '';
    rows.forEach(function (c, i) {
      var tr = document.createElement('tr');
      var th = document.createElement('th'); th.scope = 'row';
      th.textContent = (i + 1) + '校目 ' + c.label;
      var s = document.createElement('span'); s.className = 'rule'; s.textContent = c.sub; th.appendChild(s);
      tr.appendChild(th);
      [c.perYear === null ? '—' : yen(c.perYear), c.total === null ? '—' : yen(c.total) + '（' + c.years + '年）'].forEach(function (t) {
        var td = document.createElement('td'); td.textContent = t; tr.appendChild(td);
      });
      tb.appendChild(tr);
    });
  }

  // 春に払う額と、後で戻る額（Q-2322）。額は K.spring、形の名前と学校に聞く事は V.ATSUME・V.ATSUME_ASK
  // 都府県の分の「後で」の言い方: 東京都は口座に入る。神奈川県・埼玉県は学校が引くか返す。兵庫県は学校を通じて支給。愛知県の払い方は確かめていない
  var AID_LATER = { tokyo: 'が戻る', kanagawa: 'が引かれるか戻る', saitama: 'が引かれるか戻る', hyogo: 'が戻る', aichi: '（受け取り方は学校に聞く）' };
  // 次の 1 文の後半: 後で戻る額は、国の分と都府県の分の和。受け取り方が書かれていない県の分だけは、和に入れずに分けて言う
  function backText(x) {
    if (!(x.total > 0)) return '';
    if (x.way === 'ask') return 'うち' + yen(x.back) + 'は後で戻る。' + x.name + 'の' + yen(x.aid) + 'は、受け取り方を学校に聞く。';
    return 'うち' + yen(x.total) + 'は後で戻る' + (x.way === 'hiku' ? '（' + x.name + 'の' + yen(x.aid) + 'は、先に授業料などから引く学校もある）' : '') + '。';
  }
  function renderSpring(r) {
    var s = K.spring(r), tb = $('haru').tBodies[0], d = r.input;
    tb.textContent = '';
    $('haru-box').hidden = !s;
    $('haru-ask').textContent = s && s.rows.length > 1 ? V.ATSUME_ASK : '';
    if (!s) return;
    var inc = [], none = [];   // 大阪府の推進校は施設整備費等も相殺されるので、入学金だけ
    [['入学金', d.nyugaku], ['施設費など', d.shisetsu]].slice(0, r.first.pref.withShisetsu ? 1 : 2).forEach(function (x) { if (x[1] === null) none.push(x[0]); else inc.push(x[0] + ' ' + yen(x[1])); });
    $('haru-cap').textContent = [inc.length ? inc.join('・') + 'を含む' : '', none.length ? none.join('・') + 'は未入力' : ''].filter(Boolean).join('。');
    function tr(label, rule, now, subs, later) {
      var head = document.createElement('tr'), el = document.createElement('tr');   // 名前は額の上に、行の横いっぱい
      head.className = 'haru-name';
      var th = document.createElement('th'); th.scope = 'rowgroup'; th.colSpan = 2; th.textContent = label;
      if (rule) { var u = document.createElement('span'); u.className = 'rule'; u.textContent = rule; th.appendChild(u); }
      var a = document.createElement('td'); a.textContent = now;
      subs.forEach(function (t) { var x = document.createElement('span'); x.className = 'rule'; x.textContent = t; a.appendChild(x); });
      var b = document.createElement('td'); b.textContent = later;
      head.appendChild(th); tb.appendChild(head); el.appendChild(a); el.appendChild(b); tb.appendChild(el);
    }
    s.rows.forEach(function (x) {
      tr(x.label, '', yen(x.now), x.half === x.now ? [] : ['半年ごと ' + yen(x.half), '毎月 ' + yen(x.month)],
        x.back > 0 ? yen(x.back) + '\u200bが戻る' : x.pay > 0 ? yen(x.pay) + '\u200bを払う' : '—');
    });
    if (s.aid) tr(s.aid.name + 'の分', 'どの形でも', '—', [], yen(s.aid.amount) + '\u200b' + AID_LATER[s.aid.key]);
  }

  // 申請の月と、遅れた時に受け取れなくなる額（Q-2323）。額は K.shinsei、字は V.SHINSEI
  function renderShinsei(r) {
    var s = K.shinsei(r), tb = $('shinsei').tBodies[0];
    tb.textContent = '';
    $('shinsei-box').hidden = !s;
    if (!s) return;
    $('shinsei-per').textContent = '締め切りは学校ごと。1か月遅れるごとに ' + yen(s.perMonth) + '少なくなる' + (r.input.feeMode === 'unit' ? '（12か月で履修する科目の時）' : '');
    s.rows.forEach(function (x) { var tr = row(tb, x.month + '月', yen(x.get)), td = document.createElement('td'); td.textContent = yen(x.lost); tr.appendChild(td); });
  }

  // 条件の 1 行に名前の出ない欄のまとまり（ScreenV3.others）: 都府県の上乗せの条件、国籍・在留資格、入学金・施設費など
  var MORE = [['osakaSuishin', 'kanagawaIn', 'saitamaIn', 'saitamaKubun', 'aichiIn', 'hyogoIn', 'hyogoHikazei'], ['status', 'gai'], ['shisetsu', 'nyugaku']];
  function render() {
    var r = K.calc(state);
    var d = r.input, keys = Object.keys(EXAMPLE), unit = d.feeMode === 'unit';
    var used = keys.filter(function (k) { return !(unit && k === 'fee'); }), exs = used.filter(function (k) { return ex[k]; });
    var allEx = exs.length === used.length;
    keys.forEach(function (k) { V3.example(k, !!ex[k]); });
    renderCompare(allEx, !unit && !!ex.fee, r.ready);
    var sum = $('sum').tBodies[0], yb = $('years').tBodies[0];
    sum.textContent = ''; yb.textContent = '';
    var note = [];
    $('r-cond').textContent = !r.ready ? '' : (allEx ? '例:\u00a0' : exs.length ? '一部は例:\u00a0' : '')
      + [K.SETCHI_LABEL[d.setchi] + 'の' + K.TYPE_LABEL[d.type].replace('（全日制）', ''), unit ? '1単位' + yen(d.unitFee) + '×' + d.units + '単位' : '授業料' + man(d.fee), d.pref].filter(Boolean).join('・') +
      V3.others(d, K.normalizeInput({}), MORE, function (x) { var y = K.calc(x); return y.ready ? y.first.selfFee : null; }) + 'なら、';
    var need = { fee: '授業料', unitFee: '1単位の授業料', units: '1年の単位数' }[r.missing[0]];
    $('r-lead').textContent = r.ready ? '授業料の自己負担、年に' : need ? need + 'を入力すると計算します' : 'この条件は計算しません';
    $('r-why').textContent = r.ready ? '' : r.why || '';
    $('r-why').hidden = !$('r-why').textContent;
    $('rows').hidden = $('years-box').hidden = !r.ready;
    $('pay-box').hidden = !K.payLines(r).length;
    $('shinsei-later').hidden = $('shinsei-yamu').hidden = !K.shinsei(r);

    if (!r.ready) {
      V3.num('r-big', '—', '円');
      $('next').hidden = true;
      setBar('');
      $('r-note').textContent = '';
      $('r-pay').textContent = '';
      renderSpring(r); renderShinsei(r);
      return;
    }
    var f = r.first, p = f.pref;
    var osakaAll = p.withShisetsu && p.status === 'ok';
    V3.num('r-big', Math.round(f.selfFee).toLocaleString('ja-JP'), '円');
    $('result-main').classList.toggle('is-xl', $('r-big').textContent.length > 12);   // 10 億円以上は字を縮める（style.css）
    // 次の 1 文: 入学の春に用意する額。学校の集め方で変わるので、K.spring の形のうちいちばん多い額を出す。入学金が未入力なら「入学金は別」
    var max = K.springMost(r), nyu = d.nyugaku !== null, many = !!max && max.many;
    $('next').hidden = !max;
    $('next-pre').textContent = !max ? '' : (nyu ? '入学の春に用意する額は、' : '授業料を春にまとめて払う学校なら、') + (many ? '多くて\u00a0' : '');
    $('next-yen').textContent = max ? yen(max.now) : '';
    $('next-post').textContent = !max ? '' : nyu ? '。' : '（入学金は別）。';
    var osakaShi = osakaAll ? d.shisetsu || 0 : 0;
    $('next-back').textContent = max && nyu ? (osakaShi ? V.OSAKA_SHISETSU.text : backText(max)) : '';
    // 内訳（面の下）。大阪府の推進校は施設整備費等も対象なので、授業料と合わせて引く
    $('dt-fee').textContent = osakaShi ? '授業料・施設整備費等' : '授業料';
    $('s-fee').textContent = yen(f.fee + osakaShi);
    $('s-kuni').textContent = (f.kuni.amount > 0 ? '−' : '') + yen(f.kuni.amount);
    var add = p.status === 'ok' ? p.add + p.school : 0;
    $('dt-pref').hidden = $('s-pref').hidden = !(add > 0);
    $('dt-pref').textContent = p.name ? p.name + (p.school > 0 ? 'と学校の負担' : 'の上乗せ') : '';
    $('s-pref').textContent = add > 0 ? '−' + yen(add) : '';
    $('dt-total').textContent = d.years + '年間の自己負担' + (r.sum.shisetsu > 0 || r.nyugaku > 0 ? '（入学金・施設費を含む）' : '');
    $('s-total').textContent = yen(r.total);

    row(sum, '授業料（' + r.feeLabel + '）', yen(f.fee));
    if (osakaAll && (d.shisetsu || 0) > 0) row(sum, '施設整備費等（大阪府は対象）', yen(d.shisetsu));
    row(sum, '国の就学支援金', '− ' + yen(f.kuni.amount), f.kuni.rule);
    var prefLabel = p.name ? p.name + 'の上乗せ' : '都道府県の上乗せ';
    row(sum, prefLabel, p.status === 'ok' && p.add > 0 ? '− ' + yen(p.add) : '0円', p.status === 'ok' ? p.rule : PREF_WHY[p.status]);
    if (p.school > 0) row(sum, '学校の負担（標準授業料を超える分）', '− ' + yen(p.school));
    row(sum, '授業料の自己負担（1年）', yen(f.selfFee), '', 'total');
    row(sum, '授業料の自己負担（' + d.years + '年間）', yen(r.sum.selfFee), '', 'total');
    if (r.sum.shisetsu > 0 || r.nyugaku > 0) {
      var aidNote = (r.sum.shisetsu > r.sum.selfShisetsu && !osakaAll ? '（' + p.name + 'の補助 ' + yen(r.sum.shisetsu - r.sum.selfShisetsu) + 'を引いた額）' : '')
        + (r.nyugakuAid > 0 ? '・入学金 ' + yen(r.nyugaku) + ' − ' + p.name + 'の補助 ' + yen(r.nyugakuAid) : '・入学金 ' + yen(r.nyugaku));
      row(sum, '入学金・施設費を含む（' + d.years + '年間）', yen(r.total), '施設費など ' + yen(r.sum.selfShisetsu) + aidNote, 'total');
    } else if (p.status === 'ok' && (p.nyugakuCap || p.shisetsuAid !== undefined && V.PREF.saitama.kubun[d.saitamaKubun].shisetsu)) {
      note.push(p.name + 'の入学金・施設費の補助は、「入学金・施設費」に額を入力すると差し引きます。');
    }

    r.years.forEach(function (y) {
      var t = y.year + '年目';
      if (!y.supported) { row(yb, t, yen(y.selfFee), '支援の期間（' + V.MONTHS[d.type] + 'か月' + (d.feeMode === 'unit' ? '・通算' + V.UNITS_TOTAL + '単位' : '') + '）の外'); return; }
      var parts = ['国 ' + yen(y.kuni.amount)];
      if (y.pref.add) parts.push((y.pref.name || '') + ' ' + yen(y.pref.add));
      if (y.pref.school) parts.push('学校 ' + yen(y.pref.school));
      if (d.feeMode === 'unit') parts.push('支援の対象 ' + y.units + '単位');
      row(yb, t, yen(y.selfFee), parts.join('・'));
    });

    if (p.status === 'notype' && p.key === 'tokyo' && d.type === 'tsu') note.push('東京都の上乗せは通信制にはありません（都認可の通信制は国の支援の上限まで）。');
    if (d.years > r.supportYears) note.push('国の支援は' + V.MONTHS[d.type] + 'か月までです。');
    if (d.status === 'gai') note.push('新制度の対象外の生徒は、旧制度と同じ水準の支援（年収の目安で判定）で計算しています。');
    $('sum-note').hidden = !(f.selfFee > 0);
    $('r-note').textContent = note.join(' ');
    renderSpring(r);
    renderShinsei(r);
    // 誰に・いつ払われるか（Q-2207）
    var pay = $('r-pay');
    pay.textContent = '';
    K.payLines(r).forEach(function (t) { var li = document.createElement('li'); li.textContent = t; pay.appendChild(li); });
    setBar('自己負担 年 ' + yen(f.selfFee));
    if (!allEx) window.yzUsed?.();
  }

  var saveTimer = null, lastSig = '';
  function update() {
    var sig = JSON.stringify(K.normalizeInput(state)) + JSON.stringify(ex);
    if (sig === lastSig) return;
    lastSig = sig;
    render();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { store.set(DRAFT, draftOf(state)); }, 300);
  }

  page.addEventListener('input', function (e) {
    if (!e.target.dataset || !e.target.dataset.k) return;
    readField(e.target); updateUi(); update();
  });
  page.addEventListener('change', function (e) {
    if (!e.target.dataset || !e.target.dataset.k) return;
    readField(e.target); updateUi(); update();
  });

  $('shinsei-cap').textContent = V.SHINSEI.first;
  $('shinsei-later').textContent = V.SHINSEI.later;
  $('shinsei-yamu').textContent = V.SHINSEI.yamuwoenai;
  $('r-nendo-koritsu').textContent = yen(V.GAISAN.koritsu);
  $('r-nendo-shiritsu').textContent = yen(V.GAISAN.shiritsu);

  // --- 比べる学校を残す・外す ---
  $('cmp-add').addEventListener('click', function () {
    if (kept.length >= K.COMPARE_MAX - 1 || !K.calc(state).ready) return;
    kept.push(K.normalizeInput(state));
    store.set(KEPT, kept);
    updateUi(); render();
  });
  $('cmp-clear').addEventListener('click', function () {
    kept = [];
    store.remove(KEPT);
    updateUi(); render();
  });

  // --- ファイルへの書き出し・読み込み（D31） ---
  function fileMsg(t) { $('file-msg').textContent = t; }
  $('export').addEventListener('click', function () {
    var data = K.toExportFile(state);
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    var dt = new Date();
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    a.download = K.TOOL_ID + '-backup-' + dt.getFullYear() + pad(dt.getMonth() + 1) + pad(dt.getDate()) + '.json';
    a.href = URL.createObjectURL(blob);
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    fileMsg('書き出しました（' + a.download + '）。');
  });
  $('import').addEventListener('click', function () { $('import-file').click(); });
  $('import-file').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 1024 * 1024) { fileMsg('ファイルが大きすぎます（このツールで書き出したファイルを選んでください）。'); return; }
    var reader = new FileReader();
    reader.onload = function () {
      var obj;
      try { obj = JSON.parse(String(reader.result)); } catch (err) { fileMsg('ファイルを読み込めませんでした（JSON の形式ではありません）。'); return; }
      var res = K.fromExportFile(obj);
      if (!res.ok) { fileMsg(res.message); return; }
      if (!blank(draftOf(state)) && !window.confirm('今の入力内容を、ファイルの内容で置き換えます。よろしいですか？')) { fileMsg('読み込みをやめました。'); return; }
      state = res.data;
      ex = {};
      fillForm();
      update();
      fileMsg('読み込みました（' + file.name + '）。');
    };
    reader.onerror = function () { fileMsg('ファイルを読み込めませんでした。'); };
    reader.readAsText(file);
  });
  // 保存を消すのは全ツール共通の「保存したデータをすべて削除」ボタン（../reset-storage.js）

  // --- 確認日（一定期間たったら注意） ---
  (function () {
    var c = V.CHECKED.split('-');
    $('asof-date').textContent = c[0] + '年' + (+c[1]) + '月' + (+c[2]) + '日';
    if ($('about-checked')) $('about-checked').textContent = $('asof-date').textContent;   // 「この道具について」の確認日も同じ値（HTML の値は控え）
    var now = new Date();
    var months = (now.getFullYear() - c[0]) * 12 + (now.getMonth() + 1 - c[1]);
    if (months >= V.STALE_MONTHS) {
      $('asof').classList.add('is-stale');
      $('asof').appendChild(document.createTextNode('。確認日から時間がたっています。最新の制度は文部科学省の案内をご確認ください'));
    }
  })();

  fillForm();
  render();
  document.documentElement.classList.remove('js-loading');
})();
