// ===========================
// 脱退一時金の計算 — 画面で組み立てる文言（英語 en・日本語 ja。キーは両方で同じにする: tests/pension-refund.test.js で確かめる）
// 固定の文言は各ページの HTML に書く。ここは結果に合わせて変わる文だけ。数字は計算（lib/pension-refund.js）から受け取る
// ブラウザでは window.PensionRefundText、Node（テスト）では module.exports で使う
// ===========================
(function (root) {
  'use strict';

  function monthEn(ym) { var p = ym.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, 1)).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }); }
  function monthJa(ym) { var p = ym.split('-'); return +p[0] + '年' + (+p[1]) + '月'; }
  function dateEn(d) { var p = d.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }); }
  function dateJa(d) { var p = d.split('-'); return +p[0] + '年' + (+p[1]) + '月' + (+p[2]) + '日'; }
  function yenEn(n) { return '¥' + Math.round(n).toLocaleString('en-US'); }
  function yenJa(n) { return Math.round(n).toLocaleString('ja-JP') + '円'; }
  function the(c) { return /^(United|Netherlands|Czech|Philippines)/.test(c) ? 'the ' + c : c; }   // 英語の国名の冠詞
  function count(n, w) { return mo(n) + ' ' + w + (n === 1 ? '' : 's'); }
  function manJa(n) { var m = Math.floor(n / 10000), r = n % 10000; return (m ? m.toLocaleString('ja-JP') + '万' : '') + (r ? r.toLocaleString('ja-JP') : m ? '' : '0') + '円'; }
  function mo(n) { return String(Math.round(n * 100) / 100); }   // 一部免除で 0.25 月単位になる月数

  var en = {
    yen: yenEn, month: monthEn, date: dateEn,
    range: function (a, b) { return a === b ? yenEn(a) : yenEn(a) + '–' + yenEn(b); },
    // 面（条件の 1 行・何の額か・次の 1 文）
    unit: '¥', big: { late: 'Past deadline', none: 'None' },
    example: 'Example: ', examplePart: 'Includes example values: ', exampleMark: 'example',
    condEp: function (m, last) { return count(m, 'month') + ' of Employees’ Pension' + (last ? ' (to ' + monthEn(last) + ')' : ''); },
    condSalary: function (n) { return yenEn(n) + '\u00a0a\u00a0month'; },
    condAvg: function (n) { return 'average standard remuneration ' + yenEn(n); },
    condNp: function (m) { return count(m, 'month') + ' of National Pension'; },
    condMore: function (n) { return ', ' + (n === 1 ? '1\u00a0more\u00a0entry' : n + '\u00a0more\u00a0entries'); },
    condJoin: ', ', condEnd: '',
    condLate: function (d) { return 'Left Japan on ' + dateEn(d); },
    leadMissing: function (k) { return 'Enter ' + { any: 'the months for either pension', 'ep.last': 'the last month of Employees’ Pension', 'ep.salary': 'your average monthly salary', 'np.last': 'the last month you paid National Pension' }[k] + ' to see your refund'; },
    leadNone: 'Estimated pension refund',
    byPre: 'Claim by ', byPost: '. ',
    nextPre: function () { return 'Filing a tax return can get back '; },
    nextPost: '', nextEnd: function (part) { return part ? ' of the withheld tax.' : ' in withheld tax.'; },
    bar: function (t) { return 'You receive ' + yenEn(t); },
    refundNote: function (y) { return 'Assumes ' + y + ' years of service and no other retirement pay in the same year.'; },
    refundNoteRange: function (a, b) { return 'Service years could be read as ' + a + ' or ' + b + '; the tax office decides. Assumes no other retirement pay that year.'; },
    refundOff: 'Tax refund estimate: off',
    refundOther: 'Tax refund estimate: not shown (other retirement pay in the same year must be added together).',
    // 制度ごとの判定
    epShort: function (m) { return 'Employees’ Pension: ' + mo(m) + ' months is less than 6, so there is no refund. The two schemes are never added together.'; },
    npShort: function (m) { return 'National Pension: ' + mo(m) + ' months is less than 6, so there is no refund. The two schemes are never added together.'; },
    epScope: 'Employees’ Pension: a last month before September 2017 is not covered by this calculator.',
    npScope: 'National Pension: a last paid month before April 2013 is not covered by this calculator.',
    npNotPublished: function (fy) { return 'National Pension: the amounts for fiscal year ' + fy + ' (April ' + fy + ' to March ' + (fy + 1) + ') are not published yet. The Japan Pension Service adds them each April.'; },
    overCap: function (name, cap, m) { return name + ': only ' + cap + ' months are paid, and all ' + mo(m) + ' months stop counting as Japanese pension coverage.'; },
    epName: 'Employees’ Pension', npName: 'National Pension',
    blockJapanese: 'People with Japanese nationality cannot claim the refund.',
    blockDisability: 'People who have ever had the right to a disability pension (including a disability allowance) cannot claim.',
    blockQualify: function (m) { return 'Your periods add up to ' + m + ' months (120 or more), so you qualify for an old-age pension and cannot claim.'; },
    newGrades: 'From September 2027 the top grade rises to ¥680,000; this estimate still uses the current grade table.',
    deadline: function (from, to) { return 'Two years from ' + dateEn(from) + ' is ' + dateEn(to) + '.'; },
    deadlineLate: 'That date has passed.',
    late: 'Claim deadline has passed',
    leadPaid: 'Estimated pension refund paid to you',
    leadLate: function (to) { return 'The two years to claim ended on ' + dateEn(to) + '.'; },
    detailLate: 'If you claimed by then, “Calculation steps” below shows the amounts.',
    agent: function (d, past) { return 'You ' + (past ? 'left' : 'leave') + ' your address on ' + dateEn(d) + '.'; },
    pay: function (d, ym) { return 'Accepted on ' + dateEn(d) + ': around ' + monthEn(ym) + '.'; },
    kyoteiYes: function (c) { return 'Japan and ' + the(c) + ' can add pension periods together (totalization). After a refund, your Japanese periods before the claim can no longer be counted. The Japan Pension Service asks you to consider a possible future pension before claiming.'; },
    kyoteiNo: function (c) { return 'Japan’s agreement with ' + the(c) + ' does not add pension periods together.'; },
    // 内訳と途中の計算
    steps: {
      epMonths: function (m, last) { return 'Employees’ Pension months (last month ' + monthEn(last) + ')'; },
      grade: function (s) { return 'Standard monthly remuneration (salary ' + yenEn(s) + ')'; },
      bonus: function (b, c) { return 'Standard bonus ' + yenEn(b) + ' × ' + c + ' (rounded down to ¥1,000, max ¥1.5 million each)'; },
      avg: function (src) { return src === 'direct' ? 'Average standard remuneration (entered)' : 'Average standard remuneration (monthly + bonuses) ÷ all months'; },
      rate: function (n, cap, rate) { return 'Payment rate for ' + n + ' months (Japan Pension Service table, cap ' + cap + ' months): ' + rate; },
      epAmount: 'Employees’ Pension refund (average × rate)',
      withheld: 'Tax withheld (20.42%)',
      epNet: 'Employees’ Pension paid to you',
      npMonths: function (last) { return 'National Pension months (last paid ' + monthEn(last) + ')'; },
      npAmount: function (fy, n, cap) { return 'National Pension refund (FY' + fy + ' table, ' + n + ' months, cap ' + cap + ')'; },
      taxCase: function (y, kojo) { return 'Tax if service is ' + y + ' years (deduction ' + yenEn(kojo) + ')'; },
      refund: 'Refund estimate (withheld − tax)',
      unitMonths: ' months', unitRate: '',
    },
    // details の summary
    sumBonus: function (d) { return d.ep.avg !== null ? 'average entered' : d.ep.bonus && d.ep.bonusCount ? d.ep.bonusCount + ' bonuses' : 'none'; },
    sumExempt: function (d) { var n = (d.np.q1 || 0) + (d.np.half || 0) + (d.np.q3 || 0); return n ? n + ' months' : 'none'; },
    sumCheck: function (d) { return d.japanese || d.disability ? 'check the result' : 'no issues entered'; },
    sumCountry: function (d, name) { return name || 'not entered'; },
    sumTax: function (d) { return !d.refund ? 'off' : d.otherRetirement ? 'other retirement pay' : 'on'; },
    // ファイル
    exported: function (f) { return 'Saved ' + f + '. It contains your salary, so keep it private.'; },
    tooBig: 'The file is too large. Choose a file saved by this tool.',
    notJson: 'Could not read the file (not JSON).',
    notThisTool: 'This file was not saved by this calculator.',
    newerVersion: 'This file is from a newer version of the calculator.',
    noData: 'The file has no data.',
    confirmReplace: 'Replace your current entries with the file?',
    cancelled: 'Cancelled.',
    loaded: function (f) { return 'Loaded ' + f + '.'; },
    readError: 'Could not read the file.',
    asof: function (d) { return dateEn(d); },
    stale: '. This was checked a while ago; see the Japan Pension Service for the latest rules',
  };

  var ja = {
    yen: yenJa, month: monthJa, date: dateJa,
    range: function (a, b) { return a === b ? yenJa(a) : Math.round(a).toLocaleString('ja-JP') + '〜' + yenJa(b); },
    unit: '円', big: { late: '過ぎています', none: 'なし' },
    example: '例:\u00a0', examplePart: '一部は例:\u00a0', exampleMark: '例',
    condEp: function (m, last) { return '厚生年金' + m + 'か月' + (last ? '（' + monthJa(last) + 'まで）' : ''); },
    condSalary: function (n) { return '月給' + manJa(n); },
    condAvg: function (n) { return '平均標準報酬額' + manJa(n); },
    condNp: function (m) { return '国民年金' + m + 'か月'; },
    condMore: function (n) { return '・ほか\u00a0' + n + '\u00a0項目'; },
    condJoin: '・', condEnd: 'なら、',
    condLate: function (d) { return dateJa(d) + 'に日本を出たなら、'; },
    leadMissing: function (k) { return { any: '厚生年金か国民年金の月数', 'ep.last': '厚生年金の最後の月', 'ep.salary': '平均の月給', 'np.last': '国民年金を最後に納めた月' }[k] + 'を入力すると計算します'; },
    leadNone: '脱退一時金は',
    byPre: '請求は\u00a0', byPost: '\u00a0まで。',
    nextPre: function (part) { return part ? '引かれた所得税のうち\u00a0' : '引かれた所得税\u00a0'; },
    nextPost: 'は、', nextEnd: function () { return '手続きをすると戻る。'; },
    bar: function (t) { return '受け取る額 ' + yenJa(t); },
    refundNote: function (y) { return '勤めた年数' + y + '年、同じ年にほかの退職金がない前提。'; },
    refundNoteRange: function (a, b) { return '勤めた年数を' + a + '年と' + b + '年のどちらで数えるかで分かれます（決めるのは税務署）。同じ年にほかの退職金がない前提。'; },
    refundOff: '税金の還付の目安: 表示しない',
    refundOther: '税金の還付の目安: 出していません（同じ年のほかの退職金と合わせて計算が要るため）。',
    epShort: function (m) { return '厚生年金: ' + mo(m) + 'か月で6か月未満のため、脱退一時金はありません。国民年金と合算はしません。'; },
    npShort: function (m) { return '国民年金: ' + mo(m) + 'か月で6か月未満のため、脱退一時金はありません。厚生年金と合算はしません。'; },
    epScope: '厚生年金: 最後の月が2017年8月以前の場合は、この計算機の対象外です。',
    npScope: '国民年金: 最後に納めた月が2013年3月以前の場合は、この計算機の対象外です。',
    npNotPublished: function (fy) { return '国民年金: ' + fy + '年度（' + fy + '年4月〜' + (fy + 1) + '年3月）の額はまだ公表されていません。日本年金機構が毎年4月に載せます。'; },
    overCap: function (name, cap, m) { return name + 'の支給は' + cap + 'か月分まで。' + mo(m) + 'か月すべてが年金の加入期間でなくなります。'; },
    epName: '厚生年金', npName: '国民年金',
    blockJapanese: '日本国籍がある人は請求できません。',
    blockDisability: '障害年金など（障害手当金を含む）を受ける権利を持ったことがある人は請求できません。',
    blockQualify: function (m) { return '加入期間などが合わせて' + m + 'か月あり、老齢年金を受け取る条件の120か月（受給資格期間）を満たすので請求できません。'; },
    newGrades: '2027年9月から、年金の計算に使う月給（標準報酬月額）の上限が68万円になります。この目安は今の表で計算しています。',
    deadline: function (from, to) { return dateJa(from) + 'から2年は' + dateJa(to) + 'です。'; },
    deadlineLate: '過ぎています。',
    late: '請求の期限を過ぎています',
    leadPaid: '脱退一時金の目安（振り込まれる額）',
    leadLate: function (to) { return '請求の期限（' + dateJa(to) + '）を'; },
    detailLate: '期限までに請求した人は、下の「途中の計算」で額を確かめられます。',
    agent: function (d, past) { return (past ? '日本を出た日は' : '日本を出る日は') + dateJa(d) + 'です。'; },
    pay: function (d, ym) { return dateJa(d) + 'に受け付けられると' + monthJa(ym) + 'ごろです。'; },
    kyoteiYes: function (c) { return '日本と' + c + 'は年金の加入期間を合わせて数えられます。脱退一時金を受け取ると、請求より前の日本の期間は数に入らなくなります。日本年金機構は、将来年金を受け取る可能性を考えて請求するよう案内しています。'; },
    kyoteiNo: function (c) { return '日本と' + c + 'の協定は、加入期間を合わせて数える協定ではありません。'; },
    steps: {
      epMonths: function (m, last) { return '厚生年金の月数（最後の月 ' + monthJa(last) + '）'; },
      grade: function (s) { return '年金の計算に使う月給（標準報酬月額。月給 ' + yenJa(s) + '）'; },
      bonus: function (b, c) { return '標準賞与額 ' + yenJa(b) + ' × ' + c + '回（1,000円未満切り捨て、1回150万円まで）'; },
      avg: function (src) { return src === 'direct' ? '平均標準報酬額（入力）' : '平均標準報酬額（月給と賞与の合計 ÷ 月数）'; },
      rate: function (n, cap, rate) { return '支給率（日本年金機構の表・' + n + 'か月・上限' + cap + 'か月）: ' + rate; },
      epAmount: '厚生年金の脱退一時金（平均標準報酬額 × 支給率）',
      withheld: '先に引かれる税（20.42%）',
      epNet: '厚生年金で振り込まれる額',
      npMonths: function (last) { return '国民年金の月数（最後に納めた月 ' + monthJa(last) + '）'; },
      npAmount: function (fy, n, cap) { return '国民年金の脱退一時金（' + fy + '年度の表・' + n + 'か月・上限' + cap + 'か月）'; },
      taxCase: function (y, kojo) { return '勤めた年数を' + y + '年とした税額（退職金から引ける額 ' + yenJa(kojo) + '）'; },
      refund: '税金の還付の目安（先に引かれる税 − 税額）',
      unitMonths: 'か月', unitRate: '',
    },
    sumBonus: function (d) { return d.ep.avg !== null ? '平均標準報酬額を入力' : d.ep.bonus && d.ep.bonusCount ? '賞与' + d.ep.bonusCount + '回' : 'なし'; },
    sumExempt: function (d) { var n = (d.np.q1 || 0) + (d.np.half || 0) + (d.np.q3 || 0); return n ? n + 'か月' : 'なし'; },
    sumCheck: function (d) { return d.japanese || d.disability ? '結果を確認' : '該当なし'; },
    sumCountry: function (d, name) { return name || '入力なし'; },
    sumTax: function (d) { return !d.refund ? '表示しない' : d.otherRetirement ? 'ほかの退職金あり' : '表示する'; },
    exported: function (f) { return '書き出しました（' + f + '）。給与が入っているので、取り扱いにご注意ください。'; },
    tooBig: 'ファイルが大きすぎます（このツールで書き出したファイルを選んでください）。',
    notJson: 'ファイルを読み込めませんでした（JSON の形式ではありません）。',
    notThisTool: 'この計算機で書き出したファイルではありません。',
    newerVersion: '新しいバージョンの計算機で書き出したファイルです。',
    noData: 'ファイルに入力の内容がありません。',
    confirmReplace: '今の入力内容を、ファイルの内容で置き換えます。よろしいですか？',
    cancelled: '読み込みをやめました。',
    loaded: function (f) { return '読み込みました（' + f + '）。'; },
    readError: 'ファイルを読み込めませんでした。',
    asof: function (d) { return dateJa(d); },
    stale: '。確認日から時間がたっています。最新の制度は日本年金機構の案内をご確認ください',
  };

  var T = { en: en, ja: ja };
  if (typeof module !== 'undefined' && module.exports) module.exports = T;
  else root.PensionRefundText = T;
})(this);
