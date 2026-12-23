# 制度の計算機

公開 URL: **https://yorozu-craft.com/seido-keisan/**

年末調整・住民税・育休・医療費控除・脱退一時金など、税と社会保険の制度の計算を国税庁・総務省・厚生労働省の資料や法令どおりに。出典と確認日つき。
yorozu-craft のツールの1つです（共通ルールは [youheioonuki.github.io の README](https://github.com/YouheiOonuki/youheioonuki.github.io) を参照）。

制度の計算機は 1 つのリポジトリに複数のページで持ちます（yorozu-plans の ROADMAP 7.3.1 の決定 D36）。控除の表と計算は `lib/` に置き、住民税などのページを足すときも使い回します。

| ページ | URL |
|-------|-----|
| 制度の計算機（一覧） | https://yorozu-craft.com/seido-keisan/ |
| 年末調整の計算（令和8年分） | https://yorozu-craft.com/seido-keisan/nenmatsu/ |
| 年末調整の計算の使い方 | https://yorozu-craft.com/seido-keisan/nenmatsu/guide.html |
| 保険料控除の計算（令和8年分。申告書の欄のまま） | https://yorozu-craft.com/seido-keisan/nenmatsu/hoken/ |
| 保険料控除の計算の使い方 | https://yorozu-craft.com/seido-keisan/nenmatsu/hoken/guide.html |
| 源泉徴収票の見方と手取り（令和8年分） | https://yorozu-craft.com/seido-keisan/gensen/ |
| 源泉徴収票の見方（使い方） | https://yorozu-craft.com/seido-keisan/gensen/guide.html |
| 住民税の計算・非課税判定（令和9年度） | https://yorozu-craft.com/seido-keisan/juminzei/ |
| 住民税の計算の使い方 | https://yorozu-craft.com/seido-keisan/juminzei/guide.html |
| 育休・産休の給付金の計算 | https://yorozu-craft.com/seido-keisan/ikukyu/ |
| 育休・産休の計算の使い方 | https://yorozu-craft.com/seido-keisan/ikukyu/guide.html |
| 傷病手当金の計算 | https://yorozu-craft.com/seido-keisan/shobyo/ |
| 傷病手当金の計算の使い方 | https://yorozu-craft.com/seido-keisan/shobyo/guide.html |
| 医療費控除の計算（令和8年分） | https://yorozu-craft.com/seido-keisan/iryohi/ |
| 医療費控除の計算の使い方 | https://yorozu-craft.com/seido-keisan/iryohi/guide.html |
| 医療費控除の明細書を作る（令和8年分。明細書の列・CSV・印刷） | https://yorozu-craft.com/seido-keisan/iryohi/meisai/ |
| 医療費控除の明細書の書き方（使い方） | https://yorozu-craft.com/seido-keisan/iryohi/meisai/guide.html |
| 高校無償化の計算（2026年度） | https://yorozu-craft.com/seido-keisan/koko-mushoka/ |
| 高校無償化の計算の使い方 | https://yorozu-craft.com/seido-keisan/koko-mushoka/guide.html |
| 制度の改定カレンダー（施行日の一覧と .ics。データは `lib/kaitei-values.js`、一覧は `node tools/build-kaitei.mjs` で書き出す。企画書 24） | https://yorozu-craft.com/seido-keisan/kaitei/ |
| 脱退一時金の計算 | https://yorozu-craft.com/seido-keisan/dattai-ichiji/ |
| 脱退一時金の計算の使い方 | https://yorozu-craft.com/seido-keisan/dattai-ichiji/guide.html |
| 改定カレンダーのデータ（CC0。`data/README.md`） | https://yorozu-craft.com/seido-keisan/data/kaitei.json ・ https://yorozu-craft.com/seido-keisan/data/kaitei.ics |
| Japan Pension Refund Calculator（英語版） | https://yorozu-craft.com/seido-keisan/en/pension-refund/ |
| Japan Pension Refund Calculator: guide | https://yorozu-craft.com/seido-keisan/en/pension-refund/guide.html |
| Japan Take-Home Pay Calculator（英語のみ。hreflang の対は年末調整の計算） | https://yorozu-craft.com/seido-keisan/en/take-home-pay/ |
| Japan Take-Home Pay Calculator: guide | https://yorozu-craft.com/seido-keisan/en/take-home-pay/guide.html |
| Japan Residence Tax Calculator（英語。hreflang の対は住民税の計算） | https://yorozu-craft.com/seido-keisan/en/residence-tax/ |
| Japan Residence Tax Calculator: guide | https://yorozu-craft.com/seido-keisan/en/residence-tax/guide.html |
| Japan Childcare Leave Benefit Calculator（英語。hreflang の対は育休・産休の計算） | https://yorozu-craft.com/seido-keisan/en/childcare-leave/ |
| Japan Childcare Leave Benefit Calculator: guide | https://yorozu-craft.com/seido-keisan/en/childcare-leave/guide.html |
| Japan High-Cost Medical Expense Benefit Calculator（英語・広告なし。hreflang の対は高額療養費の計算） | https://yorozu-craft.com/seido-keisan/en/high-cost-medical/ |
| Japan High-Cost Medical Expense Benefit Calculator: guide | https://yorozu-craft.com/seido-keisan/en/high-cost-medical/guide.html |
| Japan Moving Checklist for Foreign Residents（英語のみ。日本語の対なし） | https://yorozu-craft.com/seido-keisan/en/moving-checklist/ |
| Japan Moving Checklist: guide | https://yorozu-craft.com/seido-keisan/en/moving-checklist/guide.html |
| インボイスの消費税（2割特例の後）（3割特例・簡易課税・本則） | https://yorozu-craft.com/seido-keisan/invoice/ |
| インボイスの消費税（2割特例の後）の使い方 | https://yorozu-craft.com/seido-keisan/invoice/guide.html |
| 子ども・子育て支援金 いくら引かれる（2026年度） | https://yorozu-craft.com/seido-keisan/shienkin/ |
| 子ども・子育て支援金の計算の使い方 | https://yorozu-craft.com/seido-keisan/shienkin/guide.html |
| 年金の繰上げ・繰下げの計算（広告なし: yorozu-plans D118） | https://yorozu-craft.com/seido-keisan/nenkin-kuriage/ |
| 年金の繰上げ・繰下げの計算の使い方 | https://yorozu-craft.com/seido-keisan/nenkin-kuriage/guide.html |
| 高額療養費の計算（広告なし: D118） | https://yorozu-craft.com/seido-keisan/kogaku-ryoyohi/ |
| 高額療養費の計算の使い方 | https://yorozu-craft.com/seido-keisan/kogaku-ryoyohi/guide.html |
| 子どもの予防接種スケジュール | https://yorozu-craft.com/seido-keisan/yobosesshu/ |
| 子どもの予防接種スケジュールの使い方 | https://yorozu-craft.com/seido-keisan/yobosesshu/guide.html |
| 引越しの手続きの一覧（期限の日付つき。項目・期限・出典は `lib/hikkoshi-values.js`、済んだ印は箱 `lib/box.js` の区画 `hikkoshi`。v3 の皮で、面は残りの件数。例は開いた日の 14 日後で、触るまで日付を保存しない。yorozu-plans D488） | https://yorozu-craft.com/seido-keisan/hikkoshi/ |
| 引越しの手続きの使い方 | https://yorozu-craft.com/seido-keisan/hikkoshi/guide.html |

## 機能（年末調整の計算）

- 給与の収入・源泉徴収税額・社会保険料・生命保険料・地震保険料・配偶者・扶養親族（特定親族）・障害者などを入れると、令和8年分の年調年税額と、戻る見込み（還付）か足りない見込み（不足）かを出す
- 所得金額調整控除（給与 850 万円超。租税特別措置法 41 条の 3 の 11）は、入れた家族の年齢・障害から当たると分かれば計算に入れる。分からないときだけ、給与が 850 万円を超えた時に問いを 1 つ出す（yorozu-plans D1924）
- 画面は v3 の皮（`skin-v3.css`・`screen-v3.js`。正本は youheioonuki.github.io の `tools/common/v3/`）。開いた時点で、給与 500 万円・源泉徴収 12 万円・社会保険料 72 万円（`app.js` の `EXAMPLE`）が欄に入っていて答えが出る。端末への保存は、欄を触るまで書かない
- 途中の計算（給与所得控除後の金額 → 所得控除 → 課税給与所得金額 → 算出所得税額 → 住宅ローン控除 → 年調年税額）を、使った表や規則つきで全部表示
- 同じ入力を令和7年分の制度で計算した場合との比較
- 入力はこの端末のブラウザにだけ自動保存（`seido-keisan_nenmatsu_draft`）し、外部には送信しない。人が触っていない例の値（画面に「例」の印）は保存しない（保存に無い必須の欄は、次に開いた時も例）
- 住民税の計算から `#juminzei` で来たときは、その給与を配偶者の給与として、開いた時点で控除の額を出す。この画面に自分の入力の保存があれば書き換えず、入れるボタンを出す
- ファイルへの書き出し・読み込み（JSON。`{ tool: 'seido-keisan-nenmatsu', version: 1, exportedAt, data }`。決定 D31）。年収や家族の情報を含むため共有リンクは作らない

対象外（画面と使い方ページに明記）: 給与の収入 2,000 万円超、課税給与所得金額 1,805 万円超、特定支出控除、非居住者、2 か所以上の給与の合算、住宅ローン控除額そのものの計算。給与のほかに所得がない前提。

## 機能（Japan Take-Home Pay Calculator、英語のみ）

- 会社員（協会けんぽ・厚生年金・雇用保険に入っている居住者）の月給か年収・賞与・年齢（40〜64歳）・都道府県・配偶者・子どもから、月と年の手取りを出す（`lib/take-home.js`、画面は `en/take-home-pay/`）
- 所得金額調整控除は、`calc(入力, { chosei: 'auto' })` で呼ぶときに所得税・住民税の両方へ入れる（yorozu-plans D1936）。この画面は auto で呼ぶ。指定が無い呼び方（yorozu-api など）では入れない
- 計算は既存のエンジンを呼ぶだけ: 所得税は `lib/nenmatsu.js`（令和8年分）、住民税は `lib/juminzei.js`（令和9年度＝令和8年の所得）、保険料は `lib/ikukyu.js` の `monthlyPremium`、支援金の端数は `lib/shienkin.js`。新しい値は雇用保険料率（令和8年度 5/1,000）と出典だけで `lib/take-home-values.js` に置く
- 住民税は 1 年遅れ（1 月 1 日に住む人に前年の所得で課税）を結果の下に明記。「去年は日本で給与なし」を選ぶと手取りから外し、2027 年 6 月からの月額を出す
- 年の所得税は給与と賞与に比例して割る（実際の毎月の源泉徴収は月額表で、12 月に精算）
- 入力はブラウザにだけ保存（`seido-keisan_takehome_draft`）。書き出し・読み込み（`{ tool: 'seido-keisan-take-home', version: 1, exportedAt, data }`）
- hreflang の対は年末調整の計算（`nenmatsu/`・`nenmatsu/guide.html`）。check-site が英語ページに日本語の対を求めるため（企画書 48）

対象外（画面に明記）: 非居住者・租税条約、社会保険料・配偶者・子ども以外の控除、通勤手当の非課税、2 か所給与、年収 2,000 万円超、健康保険組合、70 歳以上、市区町村ごとの税率。

## 機能（Japan Residence Tax Calculator、英語）

- 会社員の給与（1 年分・賞与込み）から、住民税（residence tax）の年額・給与から引かれる月額（6 月と 7 月〜翌年 5 月）・自分で納める 4 回の額・非課税のライン・途中の計算を出す（画面は `en/residence-tax/`、入力の変換は `lib/residence-tax.js`）
- 計算は日本語の住民税の計算（`lib/juminzei.js` の `calc`）をそのまま呼ぶ。値は `lib/juminzei-values.js` だけ（値を写さない。ACCEPTANCE 3 章 K60）。年度は令和9年度（2026 年の所得）と令和8年度（2025 年の所得、今納めている分）を選べる
- 社会保険料を空にすると、手取りの計算（`lib/take-home.js`。協会けんぽ東京・40 歳未満・賞与なし・2026 年 4 月からの率）の年額で見積もる。年収 2,000 万円超は入力を求める
- 入力は配偶者（給与）・子ども（16 歳未満・16〜18・19〜22、所得なし）・iDeCo・指定都市・級地だけ。生命保険料・住宅ローン・障害者などは日本語の計算機へ
- 入力はブラウザにだけ保存（`seido-keisan_residencetax_draft`）。書き出し・読み込み（`{ tool: 'seido-keisan-residence-tax', version: 1, exportedAt, data }`）
- 所得金額調整控除は日本語の住民税の計算と同じ入れ方（yorozu-plans D1936）。子どもの欄で当たると分かれば入れ、分からないときだけ給与 850 万円超で問いを 1 つ出す
- hreflang の対は住民税の計算（`juminzei/`・`juminzei/guide.html`）。英語の言い方は residence tax、resident tax・inhabitant tax・juminzei は各ページの本文に 1 回ずつ（テストで確かめる）

## 機能（英語の 3 ページ: childcare leave・high-cost medical・moving checklist。yorozu-plans 企画書 70、束 G）

- **Japan Childcare Leave Benefit Calculator**（`en/childcare-leave/`、入力の変換は `lib/childcare-leave.js`）: 本人か配偶者か・月給・予定日から、育児休業給付金の月額（67%・50%）、出産手当金・出生時育児休業給付金・出生後休業支援給付金（13%）・出産育児一時金、支給単位期間ごとの額、社会保険料の免除の目安。計算は `lib/ikukyu.js` の `calc` をそのまま呼び、値は `lib/ikukyu-values.js` だけ。日本語の文（messages・steps）は使わず、英語の画面が数字から文を作る。保存 `seido-keisan_childcareleave_draft`
- **Japan High-Cost Medical Expense Benefit Calculator**（`en/high-cost-medical/`、`lib/high-cost-medical.js`）: 年齢と保険・所得区分・医療費（10割）・入院か外来か・窓口の割合から、自己負担・戻る額・上限額の式・年間上限。計算は `lib/kogaku.js` の `calc`、値は `lib/kogaku-values.js` だけ。区分の英語名は値ファイルの日本語の文字列（「53万〜79万円」など）を機械で直す（直せない形はテストで落ちる）。日本語版と同じく**広告なし**（AdSense は meta だけ、先頭に英語の定型文）。世帯合算は日本語の画面だけ。保存 `seido-keisan_highcost_draft`
- **Japan Moving Checklist for Foreign Residents**（`en/moving-checklist/`、`lib/moving-checklist.js`・`lib/moving-checklist-values.js`）: 場面（着いたばかり・別の市区町村へ・同じ市区町村で・在留期間の更新・一時出国・出国）とマイナンバーカードの有無から、印刷できる手順の一覧（前・出国のとき・後・在留期間の順）。日付を入れると期限（引越しの日＋14 日、満了の 3 か月前から）。項目ごとに条文（入管法・住民基本台帳法・番号法・同施行令・同命令・地方税法、出入国在留管理庁）。法的助言に見える言い方はしない（テストで must・should などを数える）。日本語の対が無いので hreflang は英語と x-default だけ。保存 `seido-keisan_movingchecklist_draft`

## 機能（住民税の計算・非課税判定）

- 令和8年の給与の収入・社会保険料・生命保険料・地震保険料・配偶者・扶養親族（16歳未満を含む）・障害者などと、住んでいる市区町村（指定都市か・級地）を入れると、**令和9年度**（令和8年の所得にかかり、令和9年6月から納める分）の住民税を出す
- 均等割・所得割それぞれの非課税／課税の判定と理由、家族の人数に応じた非課税の限度額と「給与だけなら収入いくらまで」の目安
- 所得割（道府県民税・市町村民税の内訳、調整控除、住宅ローン控除、非課税限度額のすぐ上の減額）、均等割・森林環境税、年税額
- 特別徴収（6月〜翌年5月の12回。100円未満の端数は6月）と普通徴収（4回。1,000円未満は6月）の目安
- ふるさと納税の上限の目安（総務省ポータルの式。特例分が所得割の2割まで）
- 同じ入力を令和8年度の制度で計算した場合との比較
- 税率・均等割を自分で直せる（名古屋市・横浜市など標準と違う市区町村向け）。市区町村ごとのデータベースは持たない
- 年末調整の計算の入力（`seido-keisan_nenmatsu_draft`）を読み込んで使える（読むだけ）
- 所得金額調整控除（給与 850 万円超。租税特別措置法 41 条の 3 の 11。地方税法 32 条・313 条の 2 項で住民税も同じ計算）は、年末調整と同じ関数（`lib/nenmatsu.js` の `choseiKojo`・`choseiFamily`）で入れる。家族から当たると分かれば入れ、分からないときだけ問いを 1 つ出す（yorozu-plans D1936）
- 配偶者の収入を入れると、本人と配偶者のそれぞれが均等割まで非課税かと、2人とも非課税になる本人の給与の上限を出す（`lib/juminzei.js` の `futari`。yorozu-plans Q-2320）。入れた扶養親族は本人が数える（地方税法292条4項でどちらか一方だけ）。それで2人とも非課税にならず、夫婦で分けるとなる時だけ、その分け方を1行で出す。配偶者の収入は 0 円でも出し、欄が空なら出さない（保存の `spouse.zero`）。本人の合計所得金額が62万円を超えると配偶者の側の人数が1人減るので、上限はそこで決まることがある
- 画面は v3 の皮（年末調整と同じ）。1 画面目は給与・社会保険料・配偶者がいるか。開いた時点で、給与 300 万円・社会保険料 45 万円（`app.js` の `EXAMPLE`）の答えが出る。端末への保存は、欄を触るまで書かず、触っていない例の値は保存しない。次の 1 文は、非課税の境目まで給与で 30 万円以内ならその差（級地を選んでいない間は、3 つのうちいちばん低い境目）、それより遠く iDeCo の欄が空なら年 12 万円かけた時の差、どちらでもなければ置かない
- 答えの下の送り（yorozu-plans Q-2321）: 給与が配偶者（特別）控除の対象になる額までの人には、社会保険の加入判定（`/shaho-check/#juminzei`）と、配偶者の側の控除（`nenmatsu/#juminzei`）。それより多い人・寡婦とひとり親には、本人の所得税（`nenmatsu/`）。給与の額は URL に入れず、行き先がこの画面の保存（`seido-keisan_juminzei_draft` の `income`）を読む。**このキーか `income` の名前を変えるときは、`shaho-check` の `app.js` も直す**
- 入力はブラウザにだけ自動保存（`seido-keisan_juminzei_draft`）。ファイルへの書き出し・読み込み（`{ tool: 'seido-keisan-juminzei', version: 1, exportedAt, data }`、`seido-keisan-juminzei-backup-YYYYMMDD.json`）

対象外（画面と使い方ページに明記）: 給与以外の所得（公的年金・事業・配当など）、医療費控除・雑損控除、ふるさと納税以外の寄附金税額控除、配当控除、分離課税、退職所得、国外居住の親族、市区町村ごとの減免。

### 住民税の仕様・根拠

地方税法（e-Gov 法令検索。令和8年度は 2026-09-24 時点の施行版、令和9年度は 2027-01-01 施行版）、同施行令・同施行規則、森林環境税法、総務省の資料（令和8年度改正の概要・要綱、やさしい地方税、個人住民税均等割の概要、ふるさと納税ポータル）を 2026-09-24 に読んで値を入れた。値と出典は `lib/juminzei-values.js` の `SOURCES` にまとめ、使い方ページの「根拠と確認日」にも出す。

- 給与所得は所得税の計算の例による（地方税法 32 条・313 条）ので、年末調整と同じ `lib/kyuyo-table-<年>.js` を使う（令和9年度 → 2026 年の表、令和8年度 → 2025 年の表）
- 住宅ローン控除の「所得税から引ききれなかった額」とふるさと納税の「所得税の基礎控除」は `lib/nenmatsu.js` の所得税の計算を使い回す
- 横浜市・名古屋市の令和8年度の公式の計算例を、テストで 1 円まで再現している

## 機能（育休・産休の給付金の計算）

- 画面は v3 の皮（年末調整と同じ）。1 画面目はあなたは・毎月の給与・出産予定日。開いた時点で、出産する本人・月給 30 万円・開いた日の 90 日後（`ikukyu/app.js` の `EXAMPLE`）の答えが出る。端末への保存は、欄を触るまで書かず、触っていない例の値は保存しない。標準報酬月額を入れた時は、例の月給は外れる
- 会社員（勤め先の健康保険・厚生年金・雇用保険に入っている人）本人が対象。「出産する本人」と「配偶者が出産する」を選べる
- 毎月の給与（または標準報酬月額・休業前6か月の給与の合計）、出産予定日（と生まれた日）、多胎、育休の予定（配偶者が出産する人は産後パパ育休も）、配偶者の状況を入れると、次を式・根拠・確認日つきで出す
  - 出産手当金（健康保険法 102条・99条2項。産前 42日（多胎 98日）＋予定日より遅れた日数＋産後 56日、1日あたり 標準報酬月額 ÷30（10円未満四捨五入）× 2/3（1円未満四捨五入））
  - 出産育児一時金（1児 50万円・48.8万円）
  - 出生時育児休業給付金（67%・28日まで）、育児休業給付金（支給単位期間ごと。通算 180日まで 67%、以降 50%。1歳の誕生日の前々日まで）
  - 出生後休業支援給付金（13%・28日まで）の要件の判定（対象期間の休業 14日以上・配偶者の要件）と額
  - 社会保険料が免除になる月と額の目安（協会けんぽの令和8年度の料率・介護・子ども・子育て支援金・厚生年金）
  - 休業中の手取りの目安（給付は非課税・保険料は免除・住民税は前年の所得にかかる）
  - 育児時短就業給付金（時短で復帰する場合。10%／逓減率・支給限度額・最低限度額）
  - 1歳6か月・2歳まで延ばした育休の給付（`calc(入力, { extend: true })`。日本語の画面だけが渡す。無ければ給付は1歳まで＝英語の画面と yorozu-api の答え）
  - 休業中に払う住民税の年額と、払う月・額・払い方（`lib/ikukyu-jumin.js`。年額は `lib/juminzei.js`。前の年の年収は、入力か毎月の給与 × 12。扶養する家族がいない人・標準の税率）
  - 月ごとの表（休業・社会保険料・住民税・受け取りの目安。申請は2か月ごとが一般的という前提の目安）
- 入力の後ろに、休業中に払う住民税の合計と、住民税の計算への 1 行。押した時に、見立てた年収と社会保険料を `seido-keisan_juminzei_draft` に入れる（URL には入れない。給与の入力が在れば書き換えない。月給が例のままの間も書かない）
- 入力はブラウザにだけ自動保存（`seido-keisan_ikukyu_draft`）。ファイルへの書き出し・読み込み（`{ tool: 'seido-keisan-ikukyu', version: 1, exportedAt, data }`、`seido-keisan-ikukyu-backup-YYYYMMDD.json`）。給与と出産予定日を含むため共有リンクは作らない

対象外（画面と使い方ページに明記）: 自営業・フリーランス（国民健康保険）、公務員の共済組合、会社独自の制度・休業中の給与、パパ・ママ育休プラス、3 回目以降の分割、育休中の就業、健康保険組合の付加給付。

### 育休・産休の仕様・根拠

健康保険法・同施行令・厚生年金保険法・雇用保険法（e-Gov 法令検索）、厚生労働省「育児休業等給付の内容と支給申請手続」2026年8月1日改訂版・「令和8年8月1日から支給限度額が変更になります」・育児時短就業給付のリーフレット・業務取扱要領、協会けんぽ（出産手当金・出産育児一時金・令和8年度の料率と保険料額表）を 2026-09-24 に読んで値を入れた。値と出典は `lib/ikukyu-values.js` の `SOURCES`。

- 休業開始時賃金日額の上限 16,540円・下限 3,203円は **2026-08-01〜2027-07-31** の額（`IV.koyo.validFrom` / `validTo`）。画面は 2027-07-31 を過ぎると注意を出す
- テストで、協会けんぽの出産手当金の計算例（3,780円）、厚労省リーフレットの計算例（201,000円・36,400円・93,800円・18,200円）、支給上限額・下限額（332,454円・248,100円・64,380円・48,045円・60,205円・11,658円・310,290円）、育児時短就業給付金の例（20,000円・18,004円・39,121円）と早見表、協会けんぽの保険料額表（東京・30万円）を 1 円まで再現している

## 機能（医療費控除の計算）

- 令和8年（2026年1〜12月）に支払った医療費・保険金などで補てんされる金額と、給与の収入（源泉徴収票の「支払金額」）または総所得金額等、所得控除の合計（源泉徴収票の「所得控除の額の合計額」）を入れると、医療費控除額と、戻る所得税（令和9年2〜3月の確定申告）・令和9年度の住民税の減額の目安を出す
- 医療費控除額は国税庁の明細書の計算欄どおり: （医療費 − 補てん額）− min(10万円, 総所得金額等 × 5%（1円未満切り捨て）)、最高200万円
- セルフメディケーション税制（対象の医薬品の購入費 − 1万2千円、最高8万8千円。健康診断などの取組が要る）も入れると、控除額が多いほうで計算する（併用しない）
- 戻る所得税は「控除を入れる前の税額 − 後の税額」（速算表 5%〜45%、復興特別所得税 2.1%）。給与だけの人は年末調整どおりに源泉徴収されている前提で、前の税額を年調年税額（100円未満切り捨て）にする。税率を自分で選ぶと 控除額 × 税率 × 102.1%
- 住民税の減額は 控除額 × 10%（所得割の標準税率）の目安
- 所得控除の合計がわからないときは、社会保険料 ＋ 基礎控除（令和8年分）で見積もれる
- 画面は v3 の皮（年末調整と同じ）。1 画面目は医療費の合計・補てんされる金額・給与の収入。開いた時点で、医療費 30 万円、1 人目が給与 500 万円・所得控除の合計 180 万円、2 人目が給与 180 万円・所得控除の合計 130 万円（`app.js` の `EXAMPLE`・`EXAMPLE2`）の、どちらの名前で申告すると多いかと差の額が出る。医療費・所得・所得控除か 2 人目の欄を触ると、2 人目の例は外れる（yorozu-plans D2053）。端末への保存は、欄を触るまで書かず、触っていない例の値は保存しない。所得控除の合計の例は「くわしく」の中の欄に在り、社会保険料を入れた時は外れる。2 人とも答えが出た時は、多く戻るほうの額を大きく、もう 1 人の額を下の 1 行に出す。画面だけの CSS は `iryohi/iryohi.css`
- 入力はブラウザにだけ自動保存（`seido-keisan_iryohi_draft`）。ファイルへの書き出し・読み込み（`{ tool: 'seido-keisan-iryohi', version: 1, exportedAt, data }`、`seido-keisan-iryohi-backup-YYYYMMDD.json`）。医療費と収入を含むため共有リンクは作らない
- 所得控除の合計の欄に、年末調整の計算への 1 行（医療費控除は年末調整では引かれない＝所得税法 190 条。所得控除の合計を出すため）

対象外（画面と使い方ページに明記）: どの支払いが医療費控除の対象になるかの判定、医療費通知の読み方の細部、家族の医療費を合計してよいかの判定、所得金額調整控除、住宅ローン控除などの税額控除、住民税の調整控除の変化。

### 医療費控除の明細書を作る（`iryohi/meisai/`。yorozu-plans 企画書 100、ROADMAP 7.180 D471・7.183 D475）

- 国税庁「医療費控除の明細書【内訳書】」の「2 医療費（上記1以外）の明細」と同じ 5 列（医療を受けた方の氏名・支払先の名称・医療費の区分 4 つ〈複数可〉・支払った医療費の額・補塡される金額）の表を手で入れる。行の追加・削除・並べ替え。氏名は前に打った名前が候補に出る（写真から読まない）
- 補塡される金額は行ごとに支払った額が上限（記載要領・Excel 版の式）。合計 A・B、差引 C、「10 万円を超えた分」。源泉徴収票の支払金額と所得控除の合計を入れると `lib/iryohi.js` の `calc` で戻る税金の目安（その 2 欄は保存しない）
- 明細書の列の順の CSV（UTF-8 の BOM・CRLF、最後の行が「2 の合計」、式に見える値は先頭に `'`）と A4 の印刷（列の順の表と「3 控除額の計算」A〜G）
- 保存は表だけを「家庭の書類の箱」`lib/box.js`（localStorage `seido-keisan_box`、`years[年].meisai.rows`。年ごとの入れ物で、知らない区画は消さない）。書き出しは箱ごと（`{ tool: 'seido-keisan-box', version: 1, exportedAt, data }`、`seido-keisan-box-backup-YYYYMMDD.json`）。キー名と形は `lib/box.js` だけが決め、医療費控除の計算・年末調整・保険料控除は後で同じ箱を読む（ROADMAP 7.184 の A）
- 列の名前と出典・確認日は `lib/iryohi-values.js` の `MEISAI` と `SOURCES`（`meisaiPdf`・`meisaiKi`・`meisaiXlsx`・`ta1119`）。写真の読み取り（枝 2）と医療費通知（枝 3）はまだ無い

### 医療費控除の仕様・根拠

所得税法 73 条・89 条・190 条、租税特別措置法 41 条の 17（令和 9 年 1 月 1 日施行版も）、復興財源確保法 13 条、地方税法（34 条・314 条の 2・附則 4 条の 5）を e-Gov で、国税庁のタックスアンサー（No.1120・1129・1131・2260・2030。令和8年4月1日現在法令等）・医療費控除の明細書・暮らしの税情報（令和8年度版）を 2026-09-24 に読んで値を入れた。値と出典は `lib/iryohi-values.js` の `SOURCES`。

- 給与所得は年末調整と同じ `lib/kyuyo-table-2026.js`（`lib/nenmatsu.js` の `kyuyoShotoku`）、基礎控除は `lib/tax2026.js`
- 国税庁「医療費控除を受ける方の記載例」（令和2年分。給与 714万円・医療費 50万円・補てん 20万円 → 控除 20万円・還付 15,552円）をテストで 1 円まで再現している
- セルフメディケーション税制は、令和8年分は措置法の「平成29年から令和8年まで」の範囲。令和9年分からは令和8年法律第12号でスイッチOTC医薬品は期限なし・それ以外は令和13年まで（額は同じ）。住民税は地方税法附則 4 条の 5 で、令和8年分に当たる令和9年度分まで。2027-01-01 施行版（令和8年法律第2号）で「平成30年度以後の各年度分」に延長されている（e-Gov で確認）
- 令和9年分から復興特別所得税は 1.1% ＋ 防衛特別所得税 1%（合計 2.1% は同じ）。令和9年分に更新するときに確かめる

## 機能（脱退一時金の計算・Japan Pension Refund Calculator）

yorozu-plans の企画書 16（K62）。オーナー決定 D75〜D80（2026-09-24）: 置き場はこのリポジトリ、英語 `/seido-keisan/en/pension-refund/` と日本語 `/seido-keisan/dattai-ichiji/` を同時に公開し、hreflang で対にする。値は日本語側の `lib/dattai-values.js` だけに持ち、英語ページも同じファイルを読む。

- 日本国籍のない人が日本を離れたときの脱退一時金を、厚生年金と国民年金で**別々に**判定（それぞれ 6 月以上。合算しない）
  - 国民年金: 基準月（最後に保険料を納めた月）の年度の表の額（平成25〜令和8年度）。一部免除の月は 3/4・1/2・1/4 で数える。上限は基準月が 2021-04 以降なら 60 月、前は 36 月
  - 厚生年金: 平均標準報酬額 × 支給率（最終月 2021-04 以降は 0.5〜5.5、2017-09〜2021-03 は 3.3 まで）。月給は等級表（88,000〜650,000円）で標準報酬月額にし、賞与は 1 回ごとに 1,000円未満切り捨て・150万円まで。平均標準報酬額を直接入れることもできる
  - 20.42% の源泉徴収は厚生年金の分だけ（1円未満切り捨て）
- 還付の目安: 退職所得の選択課税（控除 40万円 × 勤続年数・最低 80万円、(収入 − 控除) ÷ 2、勤続 5 年以下は 300万円を超える部分を 1/2 にしない、速算表 ＋ 2.1%）。勤続年数は上限までの月数を 1 年単位に切り上げ。上限を超える人は「上限まで」と「全期間」の 2 通りを幅で出す（企画書 16 の開いた問い 1 が解けるまで・D77）。同じ年にほかの退職金がある人には出さない
- 請求の期限（日本に住所を有しなくなった日から 2 年）、上限を超えた期間が消える注意、日本国籍・障害給付・120 月以上で請求できない判定、出身国を入れた人だけ社会保障協定の注意（通算できる 20 か国・できない 4 か国。額は変えない。D79）
- 未施行の改正（上限 8 年・再入国許可）は使い方ページに 1 文だけ。計算には入れない（D78）
- 画面は SCREEN.md 1.1（必須 6 項目 → 結果 → くわしく入れる、上端の固定バー、PC 2 カラム。日英とも「v3 の頁」の皮で、開いた時は例の答え。面の次の 1 文に請求の期限の日付〈`pension-refund.js` の `claimDeadline`。期限切れの判定も同じ〉と還付の目安）。日英で `dattai-ichiji/app.js` を共用し、変わる文言は `lib/pension-refund-text.js` の `en`・`ja`（キーはテストでそろえる）
- 入力はブラウザにだけ自動保存（`seido-keisan_dattai_draft`。日英で共通）。ファイルへの書き出し・読み込み（`{ tool: 'seido-keisan-dattai', version: 1, exportedAt, data }`、`seido-keisan-dattai-backup-YYYYMMDD.json`）。給与を含むため共有リンクは作らない

対象外（画面と使い方ページに明記）: 共済組合の期間、2003年3月以前の期間、厚生年金の最終月が 2017-08 以前、国民年金の基準月が 2013-03 以前、未施行の改正、租税条約、住民税、為替換算。

### 脱退一時金の仕様・根拠

日本年金機構「脱退一時金の制度」「国民年金の脱退一時金額」（どちらも 2026-04-01 更新）、年金Q&A、脱退一時金請求書（英語、2026年3月現在）、保険料額表（令和8年度版）、「協定を結んでいる国との協定発効時期…」（2025-10-27 更新）、国税庁「退職所得の選択課税の記載例」・質疑応答事例（租税条約）、厚生労働省の改正法の資料を 2026-09-24 に読んで値を入れた。値と出典は `lib/dattai-values.js` の `SOURCES`。

- テストで、国税庁の記載例①（1,000万円・10 年 → 税 206,752円・還付 1,222,648円）と記載例②（291,478円 → 源泉 59,519円）、企画書 16 の 6 章の 5 例、国民年金の 14 年度分の表、支給率の 2 つの表（18.3% × 1/2 × 数 の四捨五入）を再現している

## 機能（高校無償化の計算）

yorozu-plans の企画書 21（K76）。高等学校等就学支援金の新制度（2026-04-01 施行の改正法・施行令。所得制限なし）で、授業料 − 国の就学支援金 − 都府県の上乗せ ＝ 自己負担を、年額と在学年数（3・4 年）の合計で出す。

- 国: 授業料と支給限度額（施行令 2条の月額 × 12）の少ないほう。単位制は 1 単位の限度額 × 単位数（年 30・通算 74 単位）。支給は 36 月（定時制・通信制 48 月）まで。新制度の対象外の生徒は旧制度と同じ水準（年収の目安の 3 区分・新入生か在校生か）
- 上乗せ: 東京都（計 501,000円まで）・大阪府（就学支援推進校、授業料＋施設整備費等を 63 万円まで、超える分は学校）・神奈川県（22,800円、通信制 142,800円）・埼玉県（県認可の全日制。授業料は生活保護・家計急変だけ全額、基準①は施設費等 20 万円・入学金 22.3 万円、基準②は入学金 10 万円）・愛知県（授業料は国と同じ上限、入学納付金 20 万円・通信制 3.4 万円・専修 17 万円）・兵庫県（授業料は国と同じ、入学金支援 5 万円は生活保護・所得割 0 円の新入生）の私立だけ。ほかの道府県は計算せず、文部科学省の問合せ先へ案内
- 入学金・施設費は任意の入力で合計に足す（大阪府の施設整備費等、埼玉県の施設費等・入学金、愛知県・兵庫県の入学金の補助は引く）
- 春に払う額と後で戻る額: 1年目の授業料・入学金・施設費を、学校の集め方の 3 つの形（支給を待つ・支援金を引いて集める・全額を集めて後で戻す。文部科学省の事務処理要領）のそれぞれで出す（`lib/koko.js` の `spring`、名前と出典は `lib/koko-values.js` の `ATSUME`）。新制度の対象で国の支援が 0 でない時だけ。大阪府の推進校は相殺の 1 行。面の次の 1 文の「後で戻る」は国の分と都府県の分の和（`springMost`。受け取り方は `AID_WAY`: 戻る・学校が引くか返す・案内に書かれていない）
- 申請の月と、遅れた時に受け取れなくなる額: 国の支援は申請した月の分から（法 6条2項）なので、1年目の国の支援 ÷ 12 × 遅れた月数（`lib/koko.js` の `shinsei`、字と出典は `lib/koko-values.js` の `SHINSEI`）
- 保存は `seido-keisan_koko_draft`、ファイルは `{ tool: 'seido-keisan-koko', version: 1, exportedAt, data }`
- 値と出典は `lib/koko-values.js` の `SOURCES`（2026-09-25 確認）。使い方ページの「原文と条文」はこの一覧から描く

## 機能（子どもの予防接種スケジュール）

- 生年月日を入れると、定期接種 12 行（B型肝炎・ロタ・5種混合・小児の肺炎球菌・BCG・MR 1期・水痘・日本脳炎 1期・MR 2期・日本脳炎 2期・2種混合 2期・HPV）の標準的な時期と、定期接種として受けられる期間の終わりを日付で出す。今日が標準の時期に入っている回・次の回・標準の時期を過ぎた回を結果に。A4 1 枚に印刷（K36、yorozu-plans 企画書 64）
- 値は `lib/yobosesshu-values.js`（`CHECKED`・`STALE_MONTHS: 12`・`SOURCES`）だけ。予防接種法施行令 3 条・施行規則 2 条の 2・2 条の 3、定期接種実施要領（令和8年10月1日改正）第2、事務連絡（平成26年3月11日）の日付の数え方（生後 n 月 ＝ n か月後の同日の前日、同日が無ければ末日。両端を含む）。計算は `lib/yobosesshu.js`
- 画面は v3 の皮（年末調整と同じ）。面は `app.js` の `answer` が、いま標準の時期のワクチンの数 → 間隔があいた回の数 → 次の標準の時期（次の回の最初の日） → 定期接種の期間の終わり → なし の順に 1 つ出す。下の「いまの時期」と同じ計算から出し、食い違わない事を 0〜18 歳で試験する。例は開いた日の 2 か月前の生年月日
- 生年月日は保存しない（localStorage も # も使わない。消すボタンは不要）。画面の文に医療・効能の語（診断・改善・効果・治る・若返、「予防接種」以外の「予防」）を使わない（`tests/yobosesshu.test.js` が見張る）
- 間隔の決まりが在るワクチンは、いちばん短い間隔（`steps`）でさかのぼって、全部の回が期間の内に入る 1 回目の最後の日を出す（`lastStart`。数え方は `lib/yobosesshu-values.js` の冒頭）。国の注意としては書かず、過ぎた後は医師か市区町村への相談まで（yorozu-plans D1963）。ロタと小児の肺炎球菌には出さない
- 2回目からの日付は、前の回を受けた日を入れた時だけ出す（`progress`。任意の欄。入れなければ間隔の文だけ）。受けた日も保存しない。決まった間隔・期間に合わない日は、欄の下に出して計算しない。肺炎球菌の始める月齢ごとの回数は `courses`、HPV の 2 回で終える受け方は `two`

## 計算の仕様・根拠（年末調整）

国税庁「令和8年分 年末調整のしかた」（比較は「令和7年分」）の原文 PDF を 2026-09-24 に読んで値を入れた。値と出典（PDF の URL と冊子のページ）は `lib/tax2026.js` の `SOURCES` にまとめ、画面の確認日と使い方ページの「根拠と確認日」にも出す。

- 給与所得控除後の給与等の金額: 114.pdf（47〜54 ページ）の表を `tools/extract-kyuyo-table.mjs` で取り出した `lib/kyuyo-table-2026.js`・`lib/kyuyo-table-2025.js` をそのまま引く。テストで全行を計算の規則（102.pdf 3 ページの特例を含む）と突き合わせる
- 速算表・配偶者控除等・基礎控除・扶養控除等・特定親族特別控除: 115.pdf（55〜56 ページ）
- 生命保険料控除（計算式Ⅰ〜Ⅲ、23 歳未満の扶養親族がいる場合の特例）・地震保険料控除: 107.pdf（24〜26 ページ）
- 課税給与所得金額の 1,000 円未満切り捨て、年調所得税額 × 102.1%・100 円未満切り捨て: 109.pdf（38〜39 ページ）
- 国税庁の設例（110rei.pdf 57〜59 ページ）の数字をテストで再現している（画面と同じ計算で、還付 115,270 円まで一致）

### 給与所得控除後の金額の表を取り出す（開発用）

```sh
npm install --no-save pdfjs-dist@4      # 最初に 1 回（node_modules は .gitignore 済み）
curl -A "Mozilla/5.0" -o 114.pdf https://www.nta.go.jp/publication/pamph/gensen/nencho2026/pdf/114.pdf
node tools/extract-kyuyo-table.mjs 114.pdf 2026 https://www.nta.go.jp/publication/pamph/gensen/nencho2026/pdf/114.pdf > lib/kyuyo-table-2026.js
node --test tests/*.test.js
```

国税庁のサイトはブラウザの User-Agent を付けないと断ることがある。取り出した行が「前の行の未満 = 次の行の以上」でつながっていないときは、道具が止まる。

## 保守

| 時期 | 確認すること | 直す場所 |
|------|------------|---------|
| 毎年 9 月ごろ | 国税庁の翌年分「年末調整のしかた」の公開。変わった点（102.pdf）と各表 | `lib/tax2026.js` に年を足す（または新しいファイル）、`lib/kyuyo-table-<年>.js` を取り出し直す、テストの期待値、画面の年の表記、`guide.html` の最終確認日と更新履歴 |
| 毎年 7〜8 月 | 厚生労働省の「支給限度額が変更になります」（8月1日改定）と「育児休業等給付の内容と支給申請手続」の改訂版 | `lib/ikukyu-values.js` の `koyo`（上限・下限・時短の限度額・`validFrom`/`validTo`）、テストの上限額、`ikukyu/guide.html` の主な値・FAQ・更新履歴 |
| 毎年 3〜4 月 | 協会けんぽの翌年度の都道府県の保険料率・介護保険料率・子ども・子育て支援金率、出産手当金の「12か月未満」の平均額 | `lib/ikukyu-values.js` の `hoken`・`kenpo.under12`、`ikukyu/index.html` の都道府県の選択肢 |
| 毎年 9〜12 月 | 国税庁のタックスアンサー No.1120・1129（翌年分の法令等）、措置法 41 条の 17 の期限、復興特別所得税・防衛特別所得税の率 | `lib/iryohi-values.js`（`year`・`label`・`shinkoku`・`jumindo`・値・`CHECKED`）、テスト、`iryohi/` の年の表記、`iryohi/guide.html` の確認日と更新履歴 |
| 毎年 1〜4 月ごろ | 総務省の地方税制改正（法律の概要・要綱）と、e-Gov の地方税法の次の年度の施行版 | `lib/juminzei-values.js` に年度を足す（`CURRENT` / `PREVIOUS`）、テストの期待値、`juminzei/` の年度の表記、`juminzei/guide.html` の最終確認日と更新履歴 |

| **毎年 4 月 1 日ごろ** | 日本年金機構「国民年金の脱退一時金額」に新年度の表。請求書（英語）の改訂 | `lib/dattai-values.js` の `kokunen` に年度を足す（表が出るまで、その年度の基準月は「まだ公表されていない」と出る。画面の確認日の注意も新年度に入ると出る）、`CHECKED`、テスト、両方の `guide.html` の更新履歴 |
| 2027-09 から毎年 9 月（2029 年まで） | 厚生年金の標準報酬月額の上限（68万・71万・75万円）の等級表 | `lib/dattai-values.js` の `grades`・`gradeTableTo`（最終月で表を選ぶ形にする） |
| 毎年 9 月・4 月 | 文部科学省の概算要求（9 月）と新年度の支給限度額（4 月、施行令 2条）、東京都私学財団（助成の上限は 6〜7 月）・大阪府・神奈川県・埼玉県・愛知県・兵庫県（4〜6 月のリーフレット）の新年度の案内 | `lib/koko-values.js`（`MONTHLY`・`PER_UNIT`・`PREF`・`CHECKED`）、`tests/koko.test.js`、`koko-mushoka/` の年度の表記、`koko-mushoka/guide.html` の主な値と更新履歴 |
| 3 か月ごと | e-Gov の厚生年金保険法の未施行版と施行令、機構の「脱退一時金の制度」。上限 8 年・再入国許可の施行日が決まったか | 決まったら計算・判定・文言を足す（企画書 16 に追記） |
| 半年ごと | 社会保障協定の一覧（ページの更新日） | `lib/dattai-values.js` の `kyotei`・`KYOTEI_ASOF` |
| 3 か月ごと（2027 年中は毎月） | 国税庁「令和８年度税制改正特集」・消費税率引下げ特設サイト（飲食料品 1%、令和9年4月〜令和11年3月）、3割特例・7・5・3割控除の Q&A の改訂 | `lib/invoice-values.js`（`years`・`keika`・`shokuRates`・`shokuYame`・`SOURCES`・`CHECKED`）、テスト、`invoice/guide.html` の確認日と更新履歴。令和12年分からは年分の選択肢を足す |
| 毎年 2〜4 月（令和9年度の率は 2027 年春） | こども家庭庁「子ども・子育て支援金制度について」と協会けんぽの支援金率・保険料額表の新年度版。任意継続の標準報酬月額の上限 | `lib/shienkin-values.js`（`rate`・`fiscalYear`・`rateFrom`/`rateTo`・`ninkeiMax`・`MIKOMI`・`MODEL8`・`CHECKED`）、`lib/ikukyu-values.js` の `hoken.shienRate`（同じ率。テストで一致を確かめる）、`tests/shienkin.test.js` の額表の欄、`shienkin/guide.html` の早見表・FAQ・更新履歴。画面は 2027 年 4 月に入ると「令和9年度の率は反映していません」と出す |

| 毎年4月ごろ | 日本年金機構「在職老齢年金の計算方法」の新年度の支給停止調整額（令和8年度65万円）と老齢基礎年金の満額 | youheioonuki.github.io の `tools/common/calc/pension-values.js`（`zairo`・`mangaku`・`CHECKED`）と `kaitei-data.js` の在職の行（正本。`node tools/sync-common.mjs --calc` で `lib/kuriage-values.js`・`lib/kaitei-values.js` に配る。D484）、`nenkin-kuriage/guide.html` の基準額の記述と更新履歴。画面は新年度の4月に入ると注意を出す |
| 毎年6〜8月（8月診療分から） | 厚生労働省「高額療養費制度を利用される皆さまへ」と e-Gov の健康保険法施行令の新しい施行版（上限額の見直し）。2027年8月からの表（施行済みの政令の値）が変わっていないか | `lib/kogaku-values.js`（`PERIODS`・`CHECKED`）、`tests/kogaku.test.js`、`kogaku-ryoyohi/guide.html` の上限額の表と更新履歴 |
| 毎年 10 月（実施要領の改正のたび） | 厚生労働省「予防接種・ワクチン情報」の「定期接種実施要領」の改正後全文（2026 年は 3・6・9・10 月に改正）と e-Gov の予防接種法施行令 3 条・施行規則。定期接種の追加・対象年齢・標準的な接種期間の変更。国立健康危機管理研究機構「日本の予防接種スケジュール」の図と突き合わせ | `lib/yobosesshu-values.js`（`VACCINES`・`YOURYOU_REVISION`・`CHECKED`）、`tests/yobosesshu.test.js`、`yobosesshu/guide.html` の根拠と更新履歴 |

値や計算を直したら、そのページの `guide.html` の「更新履歴」に日付と内容を 1 行足す。`lib/kaitei-values.js`・`lib/kuriage*.js`・`lib/loan.js` は**生成物**で、正本は youheioonuki.github.io の `tools/common/calc/`（yorozu-plans D484。道具をまたいで使う計算）。直すときは正本を直して `node tools/sync-common.mjs --calc <このリポジトリ>` で配り、改定カレンダーなら続けて `node tools/build-kaitei.mjs` と `node tools/build-data.mjs` を走らせる（テストが書き出し忘れを落とす）。

## データの公開と、リンク・引用のしかた（yorozu-plans ROADMAP 7.10.3 d・e）

- **データ（CC0）**: 改定カレンダーの中身を `data/kaitei.json`・`data/kaitei.ics` に置く（CC0 1.0。全文は `data/LICENSE`、項目は `data/README.md`）。`lib/kaitei-values.js` から `node tools/build-data.mjs` で書き出し、手で直さない。各行に出典の URL と確認日（`CHECKED`）を残す。コードは MIT のまま
- **リンク・引用・埋め込みのしかた**: 年末調整・住民税・高額療養費・年金の繰上げ繰下げの `guide.html` の「ご利用上の注意・データの扱い」に、リンクの HTML・出典の書き方の例を折りたたみで置く。名前と URL は画面の `<h1>` と canonical から `node tools/build-cite.mjs` で書き出す（`<!-- cite -->` と `<!-- /cite -->` の間）。**iframe の 1 行は広告のスクリプトが無いページ（高額療養費・年金。D118）だけに出す**。AdSense のポリシーが、広告をほかのページの枠（frame）の中に出すことを禁じているため（AdSense ポリシーの FAQ、https://support.google.com/adsense/answer/3394713 、2026-10-01 に確認）。広告を外したページは書き出し直すと iframe の例が出る画面は確認日から 12 か月たつと注意を出す（`STALE_MONTHS`）。

## ファイル

| ファイル | 役割 |
|---------|------|
| `index.html` | 制度の計算機の一覧（ハブ） |
| `nenmatsu/index.html` / `nenmatsu/app.js` | 年末調整の計算の画面と、その制御（保存・書き出し・読み込み・表示） |
| `nenmatsu/guide.html` | 使い方・根拠と確認日・計算の手順・よくある質問・ご利用上の注意・更新履歴 |
| `lib/tax2026.js` | 所得税（年末調整）の値の表（令和8年分・令和7年分。値・出典・確認日） |
| `lib/kyuyo-table-2026.js` / `lib/kyuyo-table-2025.js` | 給与所得控除後の給与等の金額の表（PDF から自動生成。手で直さない） |
| `lib/nenmatsu.js` | 年末調整の計算（画面から切り離した純粋関数）と、入力の正規化・ファイル形式 |
| `juminzei/index.html` / `juminzei/app.js` / `juminzei/guide.html` | 住民税の計算の画面・制御・使い方ページ |
| `lib/juminzei-values.js` | 住民税の値の表（令和9年度・令和8年度。値・出典・確認日） |
| `lib/juminzei.js` | 住民税の計算・非課税判定（純粋関数）と、入力の正規化・ファイル形式 |
| `ikukyu/index.html` / `ikukyu/app.js` / `ikukyu/guide.html` | 育休・産休の給付金の計算の画面・制御・使い方ページ |
| `lib/ikukyu-values.js` | 育休・産休の値の表（上限額・料率・標準報酬月額の等級。値・出典・確認日） |
| `lib/ikukyu.js` | 育休・産休の給付の計算（純粋関数）と、入力の正規化・ファイル形式 |
| `lib/ikukyu-jumin.js` | 育休・産休の間に払う住民税の年額と、払う月・額・払い方（純粋関数。値は持たない） |
| `iryohi/index.html` / `iryohi/app.js` / `iryohi/iryohi.css` / `iryohi/guide.html` | 医療費控除の計算の画面・制御・画面だけの見た目・使い方ページ |
| `lib/iryohi-values.js` | 医療費控除の値の表（5%・10万円・200万円、セルフメディケーション税制、速算表の 4,000 万円超まで。値・出典・確認日） |
| `lib/iryohi.js` | 医療費控除と戻る税金の計算（純粋関数）と、入力の正規化・ファイル形式 |
| `iryohi/meisai/index.html` / `app.js` / `meisai.css` / `guide.html` | 医療費控除の明細書を作る画面・制御・見た目（印刷の表）・使い方ページ |
| `lib/meisai.js` | 明細の合計・補塡の上限・「10万円を超えた分」・税金の目安（`lib/iryohi.js` を呼ぶ）・CSV（純粋関数） |
| `lib/box.js` | 家庭の書類の箱: localStorage のキー `seido-keisan_box` と形（年ごとの入れ物）、正規化・読み書き・JSON の書き出しと読み込み |
| `dattai-ichiji/index.html` / `dattai-ichiji/guide.html` | 脱退一時金の計算の画面と使い方ページ（日本語。値の持ち主で hreflang の対） |
| `en/pension-refund/index.html` / `en/pension-refund/guide.html` | Japan Pension Refund Calculator の画面と使い方ページ（英語。同じ値・同じ計算を読む） |
| `en/residence-tax/index.html` / `app.js` / `guide.html` / `guide.js` / `residence-tax.css` | Japan Residence Tax Calculator の画面・制御・使い方ページ・使い方の数字の差し込み・画面だけの見た目（英語。見た目の共通部分は `en/take-home-pay/take-home.css`） |
| `lib/residence-tax.js` | 英語の入力を住民税の計算（`lib/juminzei.js`）の入力に直す・社会保険料の見積もり・ファイル形式（値は持たない） |
| `en/childcare-leave/index.html` / `app.js` / `guide.html` / `guide.js` | Japan Childcare Leave Benefit Calculator の画面・制御・使い方ページ・使い方の数字の差し込み（英語） |
| `lib/childcare-leave.js` | 英語の入力を育休・産休の計算（`lib/ikukyu.js`）の入力に直す・注意のキー・ファイル形式（値は持たない） |
| `en/high-cost-medical/index.html` / `app.js` / `guide.html` / `guide.js` | Japan High-Cost Medical Expense Benefit Calculator の画面・制御・使い方ページ・上限額の表の差し込み（英語・広告なし） |
| `lib/high-cost-medical.js` | 英語の入力を高額療養費の計算（`lib/kogaku.js`）の入力に直す・区分名の英語化・ファイル形式（値は持たない） |
| `en/moving-checklist/index.html` / `app.js` / `moving-checklist.css` / `guide.html` / `guide.js` | Japan Moving Checklist の画面・制御・見た目（印刷）・使い方ページ・出典の一覧の差し込み（英語） |
| `lib/moving-checklist-values.js` / `lib/moving-checklist.js` | 手順の項目・日数・出典（確認日 `CHECKED`）と、場面からの一覧・期限の計算（純粋関数）・ファイル形式 |
| `dattai-ichiji/app.js` / `dattai-ichiji/guide.js` / `dattai-ichiji/dattai.css` | 日英で共用する画面の制御（言語は `<html lang>`）、使い方ページの確認日・出典の差し込み、画面だけの見た目 |
| `lib/dattai-values.js` | 脱退一時金の値の表（国民年金の年度の表、支給率、等級、賞与の上限、20.42%、選択課税、協定国。値・出典・確認日） |
| `lib/pension-refund.js` | 脱退一時金・還付の目安・期限の計算（純粋関数）と、入力の正規化・ファイル形式 |
| `lib/pension-refund-text.js` | 結果に合わせて変わる文言（`en`・`ja`。キーは同じ） |
| `koko-mushoka/index.html` / `koko-mushoka/app.js` / `koko-mushoka/koko.css` / `koko-mushoka/guide.html` | 高校無償化の計算の画面・制御・画面だけの見た目・使い方ページ |
| `lib/loan.js` | 住宅ローンの返済の計算。**生成物**: 正本は youheioonuki.github.io の `tools/common/calc/loan.js`（D484。loan-sim の `calc.js` と同じ中身） |
| `lib/koko-values.js` / `lib/koko.js` | 高校無償化の値の表（支給限度額・単位制・旧制度の水準・都府県の上乗せ。値・出典・確認日）と、自己負担の計算（純粋関数）・入力の正規化・ファイル形式 |
| `invoice/index.html` / `invoice/app.js` / `invoice/invoice.css` / `invoice/guide.html` | インボイスの消費税（2割特例の後）（3割特例・簡易課税・本則課税の比較）の画面・制御・見た目・使い方ページ |
| `lib/invoice-values.js` / `lib/invoice.js` | その値の表（みなし仕入率、経過措置の割合、申告期限。値・出典・確認日）と計算（純粋関数。国税庁の2割特例の設例と、飲食料品 1% の計算例をテストで再現。飲食料品の欄は入れた人だけに足す） |
| `shienkin/index.html` / `shienkin/app.js` / `shienkin/shienkin.css` / `shienkin/guide.html` | 子ども・子育て支援金（いくら引かれる）の画面（v3 の皮。例は会社員・月給 30 万円で、触っていない例の値は保存しない）・制御・見た目・使い方ページ |
| `lib/shienkin-values.js` / `lib/shienkin.js` | その値の表（率 0.23%・上限・国の試算と見込み。値・出典・確認日。等級表は `lib/ikukyu-values.js` を使う）と計算（純粋関数。協会けんぽの額表の支援金の欄を 50 等級すべてテストで再現） |
| `nenkin-kuriage/index.html` / `app.js` / `kuriage.css` / `guide.html` | 年金の繰上げ・繰下げの計算の画面・制御・見た目（`kuriage.css` は高額療養費の画面も読む）・使い方ページ。広告のスクリプトは読まない（D118） |
| `lib/kuriage-values.js` / `lib/kuriage.js` | その値の表（0.4%・0.5%・0.7%・75歳・在職の基準額65万円・特別支給の年齢。値・出典・確認日）と計算（純粋関数。機構の早見表3つの全月をテストで再現）。**生成物**: 正本は youheioonuki.github.io の `tools/common/calc/pension-values.js`・`pension.js`（D484） |
| `kogaku-ryoyohi/index.html` / `app.js` / `kogaku.css` / `guide.html` | 高額療養費の計算の画面（v3 の皮。例は 70 歳未満・年収約 370 万〜約 770 万円・窓口 30 万円で、触っていない例の値は保存しない。大きい数字は、窓口の額と 10 割のどちらから入れても自己負担）・制御・見た目・使い方ページ。広告のスクリプトは読まない（D118） |
| `shobyo/index.html` / `app.js` / `shobyo.css` / `guide.html` | 傷病手当金の計算の画面（v3 の皮。例は標準報酬月額 30 万円・支給が 30 日になる 33 日の休みで、触っていない例の値は保存しない。日付が足りない時は 30 日分の額）・制御・見た目・使い方ページ |
| `lib/kogaku-values.js` / `lib/kogaku.js` | その値の表（診療月で3つの表: 〜2026-07、2026-08〜2027-07、2027-08〜。値・出典・確認日）と計算（純粋関数。施行令41条の順: 70歳以上の外来 → 70歳以上の世帯 → 世帯全体。厚生労働省の計算例をテストで再現） |
| `yobosesshu/index.html` / `app.js` / `yobosesshu.css` / `guide.html` | 子どもの予防接種スケジュールの画面・制御・見た目・使い方ページ |
| `lib/yobosesshu-values.js` / `lib/yobosesshu.js` | その値（ワクチンごとの対象の期間・標準的な接種期間・間隔・出典・確認日）と日付の計算（純粋関数。事務連絡の例をテストで再現） |
| `lib/screen-parts.js` | 画面の骨組み（yorozu-plans の SCREEN.md 1.1）の共通部品: 「くわしく入れる」の summary の更新と上端の固定バー。年末調整・住民税・育休の画面で使う（loan-sim の `screen-parts.js` と同じ中身） |
| `style.css` | 見た目（共通の皮 v2 のトークン、ダークモード対応。全ページ共通。PC は入力を左・結果を右の 2 列） |
| `tools/extract-kyuyo-table.mjs` | 114.pdf から表を取り出す開発用の道具 |
| `tools/build-kaitei.mjs` | `lib/kaitei-values.js` から `kaitei/index.html` の一覧を、`lib/kaitei-guide-values.js` から最終確認日を書き出す |
| `tools/build-data.mjs` / `data/` | 同じ値から公開データ（`data/kaitei.json`・`data/kaitei.ics`、CC0。`data/LICENSE`・`data/README.md`）を書き出す。`.ics` の CRLF を保つため `.gitattributes` で `data/*.ics -text` |
| `tools/build-cite.mjs` | 使い方ページの「リンク・引用・埋め込みのしかた」を画面の h1・canonical・広告の有無から書き出す |
| `404.html` | ツール配下の存在しない URL で出るページ（サイト共通のもの） |
| `favicon.svg` / `apple-touch-icon.png` / `og-image.png` | アイコン / ホーム画面用アイコン / SNS 共有用画像（1200×630）。`nenmatsu/og-image.png`・`juminzei/og-image.png`・`ikukyu/og-image.png`・`iryohi/og-image.png` は各ページ用（脱退一時金は共通の `og-image.png`） |
| `sitemap.xml` | サイトマップ（robots.txt はドメイン直下で管理） |
| `tests/*.test.js` | テスト（`node --test tests/*.test.js`。`.github/workflows/test.yml` で push・PR のたびに自動実行） |

## ライセンス

MIT License（`LICENSE`）。`data/` の公開データ（`kaitei.json`・`kaitei.ics`）だけは CC0 1.0（`data/LICENSE`）。表の値は国税庁「年末調整のしかた」、日本年金機構の脱退一時金の資料、地方税法・健康保険法・雇用保険法など（e-Gov 法令検索）と総務省・厚生労働省・協会けんぽの資料から写したもの。
