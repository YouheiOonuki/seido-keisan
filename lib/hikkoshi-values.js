// ===========================
// 引越しの手続きの一覧（/seido-keisan/hikkoshi/。yorozu-plans K233、QUEUE Q-108、D488）— 手続きの項目・期限・出典
// どの項目も下の SOURCES の原文（e-Gov 法令 API v2 で 2026-11-05 に取得した現行版、日本年金機構・日本郵便のページ）を読んで書いた。
// 14 日・90 日は英語版の lib/moving-checklist-values.js と同じ条文なので、そちらの DAYS を読む（値を写さない）。
// 公的な期限を確かめていない手続き（電気・ガス・水道・銀行など）は期限を書かない（deadline: 'none'）。
// 郵便の転送は期限でなく、日本郵便の案内の「登録までに3～7営業日」から引越しの日に間に合う目安の日を出す（deadline: 'post'。Q-2206）。
// 期限が窓口の休みに当たるとき、翌日に延びると条文で読めた手続きだけ shift を持つ（Q-2196、D1867）。休みの日は lib/holidays-values.js
// 法的助言ではない: 文は「何を・いつまでに・どこで」と根拠の条文だけにし、個別の判断は書かない。
// ブラウザでは window.HikkoshiValues、Node（テスト）では module.exports で使う
// ===========================
(function (root) {
  'use strict';

  var isNode = typeof module !== 'undefined' && module.exports;
  var MV = isNode ? require('./moving-checklist-values.js') : root.MovingChecklistValues;

  var CHECKED = '2026-11-05';   // 下の出典を最後に原文で確かめた日
  var EGOV = 'https://laws.e-gov.go.jp/law/';

  // rev: 確かめた版（e-Gov の法令の版 ID）。保守で変わったら条文を読み直す
  var SOURCES = {
    jumin: { label: '住民基本台帳法', url: EGOV + '342AC0000000081', rev: '342AC0000000081_20261024_508AC0000000066' },
    bango: { label: '番号法（行政手続における特定の個人を識別するための番号の利用等に関する法律）', short: '番号法', url: EGOV + '425AC0000000027', rev: '425AC0000000027_20261001_507AC0000000087' },
    bangoRei: { label: '番号法施行令', url: EGOV + '426CO0000000155', rev: '426CO0000000155_20260710_508CO0000000220' },
    kokuhoKisoku: { label: '国民健康保険法施行規則', url: EGOV + '333M50000100053', rev: '333M50000100053_20261001_508M60000100144' },
    nenkinKisoku: { label: '国民年金法施行規則', url: EGOV + '335M50000100012', rev: '335M50000100012_20261001_508M60000100121' },
    nenkinKikou: { label: '日本年金機構「年金に加入している方が引越したときの手続き」（更新日 2019年6月3日）', short: '日本年金機構の案内', url: 'https://www.nenkin.go.jp/service/kokunen/kanyu/20120406.html' },
    jidou: { label: '児童手当法', url: EGOV + '346AC0000000073', rev: '346AC0000000073_20250601_504AC0000000068' },
    doukou: { label: '道路交通法', url: EGOV + '335AC0000000105', rev: '335AC0000000105_20260721_508AC0000000052' },
    sharyo: { label: '道路運送車両法', url: EGOV + '326AC0000000185', rev: '326AC0000000185_20260401_508AC0000000002' },
    hokan: { label: '自動車の保管場所の確保等に関する法律', short: '車庫法', url: EGOV + '337AC0000000145', rev: '337AC0000000145_20250601_504AC0000000068' },
    yubin: { label: '日本郵便「転居・転送サービス」', short: '日本郵便の案内', url: 'https://www.post.japanpost.jp/service/receive/relocation/' },   // 2026-12-21 に読み直した（URL の移転と「3～7営業日」）
    // 期限が休みに当たるときの扱い（2026-12-21 に e-Gov 法令 API v2 で取得した現行版を読んだ）
    jichi: { label: '地方自治法', url: EGOV + '322AC0000000067', rev: '322AC0000000067_20261203_508AC0000000027' },
    kyujitsu: { label: '行政機関の休日に関する法律', short: '行政機関休日法', url: EGOV + '363AC0000000091', rev: '363AC0000000091_19920501_404AC0000000028' },
    // 窓口に行かずに・代わりの人・要る物・期限を過ぎたとき（how・late）の出典。checked はこの出典を原文で確かめた日
    juminRei: { label: '住民基本台帳法施行令', url: EGOV + '342CO0000000292', rev: '342CO0000000292_20261024_508CO0000000281', checked: '2026-12-22' },
    juminKisoku: { label: '住民基本台帳法施行規則', url: EGOV + '411M50000008035', rev: '411M50000008035_20251210_507M60000008108', checked: '2026-12-22' },
    yoryo: { label: '総務省「住民基本台帳事務処理要領」', short: '住民基本台帳事務処理要領', url: 'https://www.soumu.go.jp/main_content/001094645.pdf', checked: '2026-12-22' },
    digital: { label: 'デジタル庁「よくある質問：マイナポータルを通じたオンラインによる転出届・来庁予定の連絡（転入予約）について」（最終更新日 2026年9月18日）', short: 'デジタル庁のよくある質問', url: 'https://www.digital.go.jp/policies/moving_onestop_service/faq-01', checked: '2026-12-22' },
    digitalNews: { label: 'デジタル庁ニュース「マイナポータルでできる子育て関連手続」', short: 'デジタル庁ニュース', url: 'https://digital-agency-news.digital.go.jp/articles/2024-10-31', checked: '2026-12-23' },   // 児童手当等の認定請求。「市区町村によって対応状況が異なります」
    nenkinHo: { label: '国民年金法', url: EGOV + '334AC0000000141', rev: '334AC0000000141_20261001_507AC0000000074', checked: '2026-12-22' },
    mlitFlow: { label: '国土交通省「氏名・住所・使用の本拠の位置等の変更」', short: '国土交通省の案内', url: 'https://www.jidoushatouroku-portal.mlit.go.jp/jidousha/kensatoroku/change/index.html', checked: '2026-12-22' },
    mlitDoc: { label: '国土交通省「氏名・住所・使用の本拠の位置等の変更 必要書類」', short: '国土交通省の必要書類', url: 'https://www.jidoushatouroku-portal.mlit.go.jp/jidousha/kensatoroku/change/document/index.html', checked: '2026-12-22' },
    mlitFaq: { label: '国土交通省「自動車検査登録総合ポータルサイト Q&A」', short: '国土交通省のQ&A', url: 'https://www.jidoushatouroku-portal.mlit.go.jp/jidousha/kensatoroku/faq/index.html', checked: '2026-12-22' },
    npaHokan: { label: '警察庁「自動車の保管場所届出」', short: '警察庁の案内', url: 'https://www.npa.go.jp/bureau/traffic/seibi2/shinsei-todokede/hokanbasyo-todokede.html', checked: '2026-12-22' },
    npaInin: { label: '警察庁の通達（2025年3月28日。保管場所の届出の委任状の取扱い）', short: '警察庁の通達', url: 'https://www.npa.go.jp/laws/notification/koutuu/kisei/kisei20250328-4.pdf', checked: '2026-12-22' },
    npaMenkyo: { label: '警察庁「日本在住で日本の運転免許証をお持ちの方」', short: '警察庁の案内', url: 'https://www.npa.go.jp/policies/application/license_renewal/japan.html', checked: '2026-12-22' },
    npaOne: { label: '警察庁「住所変更ワンストップサービス等について」', short: '警察庁の住所変更ワンストップサービス', url: 'https://www.npa.go.jp/bureau/traffic/FAQ05.pdf', checked: '2026-12-22' },
  };

  var DAYS = {
    notice: MV.DAYS.notice,          // 14: 転入届・転居届（住基法 22 条・23 条）。国保・国民年金・カードの記録の変更も同じ 14 日（下の各条）
    cardPresent: MV.DAYS.cardPresent, // 90: 転入届から 90 日までにカードを出さないと失効（番号法施行令 14 条 3 号）
    jidou: 15,                       // 住所を変更した後 15 日以内に請求すれば、変更した日の属する月の翌月から（児童手当法 8 条 3 項）
    car: 15,                         // 変更登録・車検証の変更記録（道路運送車両法 12 条・67 条）、保管場所の届出（車庫法 7 条）
    postYears: 1,                    // 郵便の転送は届出日から 1 年間（日本郵便の案内）
    postBizDays: 7,                  // 転居届の提出から登録までに「3～7営業日」の長い方（日本郵便の案内）。営業日は土・日・祝を除く
  };

  // 引越しの種類
  var KINDS = [
    { id: 'other', label: 'ほかの市区町村へ' },
    { id: 'same', label: '同じ市区町村の中で' },
  ];
  // 当てはまるもの（チェック）。既定は全部入り（外すと行が消える）
  var HAS = [
    { id: 'card', label: 'マイナンバーカードがある' },
    { id: 'kokuho', label: '国民健康保険に入っている' },
    { id: 'nenkin', label: '国民年金の第1号・第3号被保険者' },
    { id: 'jidou', label: '児童手当を受けている' },
    { id: 'menkyo', label: '運転免許がある' },
    { id: 'car', label: '自動車を持っている' },
  ];

  // 手続き（並びがそのまま手続きの順）
  //   when: 'before'（引越しの前）・'after'（引越しの後）
  //   kind: 当てはまる引越しの種類（無ければ両方）。need: HAS の id（無ければ全員）
  //   deadline: { type: 'days', days: DAYS のキー }（引越しの日から。初日を数えない）・'post'（郵便の転送の目安）・'before'（あらかじめ）・'soon'（速やかに）・'with'（転入届と同時に）・'none'（期限を書かない）
  //   shift: 期限が窓口の休みに当たると、次の開いている日に延びる根拠（SHIFT のキー）。無ければ延ばさず「休みの前の開いている日までに」
  //   desk: 行く窓口（DESKS のキー。窓口に行く手続きだけ）。short: 窓口ごとのまとまりに出す短い名。net: 窓口に行かずに出せるか（'yes' どこでも・'some' 市区町村による。無ければ行く。how.net の字と同じ事を言う）
  //   text: 何をするか（{notice} などは DAYS の値に置き換える）。where: 窓口。basis: [出典のキー, 条]
  //   how: { net: 窓口に行かずに出せるか, proxy: 代わりの人, need: 国の決まりで要る物 }。国の原文で確かめた物だけ持つ（市区町村で違う物は書かない）
  //   late: 期限を過ぎているときに出す 1 文（cardIn は転入届の期限が過ぎているときと、休みで延びているとき）
  var ITEMS = [
    { id: 'tenshutsu', when: 'before', kind: 'other', deadline: 'before',
      name: '転出届',
      text: '引越しの前に、転出先と転出の予定日を届け出ます。',
      where: '今の住所の市区町村',
      basis: [['jumin', '24条・26条・27条'], ['juminKisoku', '8条・8条の3'], ['digital', 'Q5・Q8・Q10']],
      how: { net: 'マイナンバーカードがあれば、マイナポータルから出せます。郵送は、今の市区町村の案内で。', proxy: '同じ世帯の人は委任状なしで。ほかの人は委任状。マイナポータルは、本人か同じ世帯の人だけ。', need: '窓口は、行く人の本人確認の書類（マイナンバーカード・運転免許証など）。マイナポータルは、カードと暗証番号。' } },
    { id: 'yubin', when: 'before', deadline: 'post',
      name: '郵便の転送（転居届）',
      text: '転送は届出日から{postYears}年間です（転送を始めたい日からではありません）。',
      where: '郵便局の窓口・ポスト・e転居',
      basis: [['yubin', '']],
      how: { net: 'e転居（本人確認済みのゆうIDが必要です）か、ポストで。', proxy: '引越す本人でなくても出せます。', need: '出す人の本人確認の書類（ポストに出す時はコピーを貼る）。窓口では、引越す人1人の分も（コピーで可）。' } },
    { id: 'lifeline', when: 'before', deadline: 'none',
      name: '電気・ガス・水道',
      text: '止める日と始める日を、契約している会社に伝えます。',
      where: '契約している会社',
      basis: [] },
    { id: 'tennyu', desk: 'city', short: '転入届', shift: 'jichi', when: 'after', kind: 'other', deadline: { type: 'days', days: 'notice' },
      name: '転入届',
      text: '転入をした日から{notice}日以内に届け出ます。',
      where: '新しい住所の市区町村',
      basis: [['jumin', '22条・24条の2・26条・27条'], ['juminRei', '23条'], ['juminKisoku', '8条・8条の3'], ['yoryo', '第4の4'], ['digital', 'Q3']],
      how: { net: 'オンラインでは出せません。窓口に行きます。', proxy: '同じ世帯の人は委任状なしで。ほかの人は委任状。', need: '転出証明書。転出届のときにマイナンバーカードがあった人は、代わりにカードと暗証番号。窓口に行く人の本人確認の書類（マイナンバーカード・運転免許証など）も。' },
      late: '過ぎても届け出ます。正当な理由なく届け出ないと、5万円以下の過料の対象です（住民基本台帳法52条2項）。' },
    { id: 'tenkyo', desk: 'city', short: '転居届', shift: 'jichi', when: 'after', kind: 'same', deadline: { type: 'days', days: 'notice' },
      name: '転居届',
      text: '転居をした日から{notice}日以内に届け出ます。',
      where: '住所の市区町村',
      basis: [['jumin', '23条・26条・27条'], ['juminKisoku', '8条・8条の3'], ['digital', 'Q3']],
      how: { net: 'オンラインでは出せません。窓口に行きます。', proxy: '同じ世帯の人は委任状なしで。ほかの人は委任状。', need: '窓口に行く人の本人確認の書類（マイナンバーカード・運転免許証など）。' },
      late: '過ぎても届け出ます。正当な理由なく届け出ないと、5万円以下の過料の対象です（住民基本台帳法52条2項）。' },
    { id: 'cardIn', desk: 'city', short: 'マイナンバーカード', when: 'after', kind: 'other', need: 'card', deadline: 'with',
      name: 'マイナンバーカードの住所の書き換え',
      text: '転入届から{cardPresent}日たってもカードを出さないと、カードは使えなくなります。転入届と同時にカードを出します。',
      where: '新しい住所の市区町村',
      basis: [['bango', '17条6項'], ['bangoRei', '14条3号'], ['yoryo', '第4の4']],
      how: { proxy: '同じ世帯の人は、カードの暗証番号が分かれば代わりに。ほかの人は、委任状と、本人が暗証番号を書いた書類。', need: '書き換えるカードと、その暗証番号。' },
      late: '転入届が引越しから{notice}日を過ぎると、カードは使えなくなります（番号法施行令14条2号）。' },
    { id: 'cardSame', desk: 'city', short: 'マイナンバーカード', shift: 'jichi', when: 'after', kind: 'same', need: 'card', deadline: { type: 'days', days: 'notice' },
      name: 'マイナンバーカードの住所の書き換え',
      text: '住所が変わった日から{notice}日以内に届け出て、カードを出します。',
      where: '住所の市区町村',
      basis: [['bango', '17条8項']],
      late: '過ぎても届け出ます。' },
    { id: 'kokuho', desk: 'city', short: '国民健康保険', shift: 'jichi', when: 'after', kind: 'other', need: 'kokuho', deadline: { type: 'days', days: 'notice' },
      name: '国民健康保険',
      text: '世帯主が、前の市区町村と新しい市区町村の両方に{notice}日以内に届け出ます。',
      where: '前の住所と新しい住所の市区町村',
      basis: [['kokuhoKisoku', '2条・4条・11条・12条']],
      how: { need: '届書に書く、国民健康保険に入っている人のマイナンバー。' },
      late: '過ぎても届け出ます。' },
    { id: 'kokuhoSame', desk: 'city', short: '国民健康保険', shift: 'jichi', when: 'after', kind: 'same', need: 'kokuho', deadline: { type: 'days', days: 'notice' },
      name: '国民健康保険',
      text: '世帯主の住所が変わったときは、世帯主が{notice}日以内に届け出ます。',
      where: '住所の市区町村',
      basis: [['kokuhoKisoku', '10条']],
      how: { need: '届書に書く、世帯主のマイナンバー。' },
      late: '過ぎても届け出ます。' },
    { id: 'nenkin', when: 'after', need: 'nenkin', deadline: { type: 'days', days: 'notice' }, onlyIf: true,
      name: '国民年金の住所の変更',
      text: '原則として、届け出が必要なのは、マイナンバーと基礎年金番号が結びついていない人です。{notice}日以内に届け出ます（第1号は市区町村、第3号は配偶者の勤務先）。',
      where: '市区町村（第1号）・配偶者の勤務先（第3号）',
      basis: [['nenkinKisoku', '8条'], ['nenkinKikou', ''], ['nenkinHo', '12条2項']],
      how: { proxy: '第1号は、世帯主が代わりに届け出られます。' },
      late: '結びついていない人は、過ぎても届け出ます。' },
    { id: 'jidou', desk: 'city', net: 'some', short: '児童手当', when: 'after', kind: 'other', need: 'jidou', deadline: { type: 'days', days: 'jidou' },
      name: '児童手当',
      text: '新しい市区町村で請求し直します（{jidou}日を過ぎると、受け取れる月が遅れることがあります）。引越しから{jidou}日以内に認定の請求をすれば、引越した月の翌月の分から受け取れます。過ぎると、請求した月の翌月からです。',
      where: '新しい住所の市区町村',
      basis: [['jidou', '7条3項・8条2項・3項'], ['digitalNews', '']],
      how: { net: '市区町村によっては、マイナポータルから出せます。' } },
    { id: 'car', shift: 'kyujitsu', when: 'after', need: 'car', deadline: { type: 'days', days: 'car' },
      name: '自動車（車検証の住所）',
      text: '車検証の変更記録を{car}日以内に受けます。登録された自動車は、変更登録も同時に申請します。',
      where: '新しい住所の運輸支局など',
      basis: [['sharyo', '12条・67条'], ['mlitFlow', ''], ['mlitDoc', ''], ['mlitFaq', '']],
      how: { net: '運輸支局に出す車は、インターネットからも申請できます（ワンストップサービス）。', proxy: '所有者の委任状で。', need: '車検証・住民票（発行から3か月以内。前の住所からのつながりが分かるもの）。車を使う場所が変わるときは車庫の証明も（不要な地域があります）。軽自動車は軽自動車検査協会の案内で。' },
      late: '過ぎても申請します。' },
    { id: 'shako', desk: 'police', net: 'yes', short: '車庫', when: 'after', need: 'car', deadline: { type: 'days', days: 'car' },
      name: '車庫（保管場所）',
      text: '車庫の場所が変わったら{car}日以内に届け出ます。変更登録に合わせて車庫の証明を取るときは、別の届け出は不要です。',
      where: '新しい車庫の場所の警察署',
      basis: [['hokan', '7条'], ['npaHokan', ''], ['npaInin', '']],
      how: { net: 'e-Gov電子申請で出せます。', proxy: '原則、委任状を付けて。', need: '届出書・使える場所だと分かる書面（自分の土地なら自認書、借りているなら契約書の写しなど）・所在図・配置図。' },
      late: '過ぎても届け出ます。' },
    { id: 'menkyo', desk: 'police', short: '運転免許証', when: 'after', need: 'menkyo', deadline: 'soon',
      name: '運転免許証の住所',
      text: '住所が変わったら、速やかに届け出て免許証に記載を受けます。',
      where: '新しい住所の警察署・運転免許センター',
      basis: [['doukou', '94条1項'], ['npaMenkyo', ''], ['npaOne', '']],
      how: { net: 'マイナ免許証だけの人は、先に警察で利用開始の手続をしてあれば、市区町村への届け出と、署名用電子証明書の発行だけで済みます。', need: '免許証と、新しい住所が分かるもの1つ（住民票の写し・本人宛の郵便物など）。' } },
    { id: 'bank', when: 'after', deadline: 'none',
      name: '銀行・カード・携帯電話など',
      text: '住所の変更を、契約しているそれぞれの会社に届け出ます。',
      where: '契約している会社',
      basis: [] },
  ];

  // 期限が休みに当たると翌日に延びる根拠: 市区町村など地方公共団体の行政庁への届出（地方自治法 4条の2第4項）、
  // 国の行政庁（運輸支局）への申請（行政機関の休日に関する法律 2条）。どちらも法令で定めた期間の期限が休日に当たるとき、休日の翌日を期限とみなす
  var SHIFT = {
    jichi: { source: 'jichi', article: '4条の2第4項' },
    kyujitsu: { source: 'kyujitsu', article: '2条' },
  };

  // 窓口（この順に出す）。引越しの種類で名の変わるものは KINDS の id ごと
  var DESKS = [
    { id: 'city', label: { other: '新しい市区町村', same: '市区町村' } },
    { id: 'police', label: { other: '警察署', same: '警察署' } },
  ];

  // how の見出し（この順に出す）
  var HOW = [['net', '窓口に行かない方法'], ['proxy', '代理人'], ['need', '必要なもの']];

  // 期限の欄の言葉（deadline が日数でないもの）
  var DEADLINE_LABEL = { before: '引越しの前に（あらかじめ）', soon: '速やかに', with: '転入届と同時に', none: '期限は各社の案内で', post: '引越しの前に' };

  var V = { CHECKED: CHECKED, STALE_MONTHS: 12, SOURCES: SOURCES, DAYS: DAYS, KINDS: KINDS, HAS: HAS, ITEMS: ITEMS, SHIFT: SHIFT, DESKS: DESKS, HOW: HOW, DEADLINE_LABEL: DEADLINE_LABEL };
  if (isNode) module.exports = V;
  else root.HikkoshiValues = V;
})(this);
