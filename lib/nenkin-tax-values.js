// ===========================
// 制度の計算機 — 公的年金にかかる税の値の表（値・出典・確認日をセットで）
// ここに置くのは公的年金等控除の速算表だけ。基礎控除・税率・非課税の基準は lib/tax2026.js・lib/sokusan.js・lib/juminzei-values.js を読む（写さない）。
// ブラウザでは window.NenkinTaxValues、Node（テスト）では module.exports で使う
// ===========================
(function (root) {
  'use strict';

  var CHECKED = '2026-12-22';   // 下の出典を最後に原文で確かめた日
  var TA = 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/';

  var SOURCES = [
    { key: 'ta1600', label: '国税庁 タックスアンサー No.1600「公的年金等の課税関係」［令和8年4月1日現在法令等］', url: TA + '1600.htm', checked: CHECKED, where: '公的年金等に係る雑所得の速算表（令和2年分以後）の「公的年金等に係る雑所得以外の合計所得金額が1,000万円以下」の表。例1: 65歳以上・350万円 → 3,500,000円×75％-275,000円＝2,350,000円' },
    { key: 'ta1199', label: '国税庁 タックスアンサー No.1199「基礎控除」［令和8年4月1日現在法令等］', url: TA + '1199.htm', checked: CHECKED, where: '令和8年分・令和9年分の基礎控除: 合計所得金額 489万円以下 104万円、489万円超655万円以下 67万円、655万円超2,350万円以下 62万円' },
    { key: 'soumuJumin', label: '総務省「個人住民税」', url: 'https://www.soumu.go.jp/main_sosiki/jichi_zeisei/czaisei/czaisei_seido/149767_03.html', checked: CHECKED, where: 'ページの中の図（非課税限度額）: 所得金額 35万円×世帯人員数＋10万円（配偶者・扶養親族がいれば＋21万円）以下は均等割も非課税、級地の率 1級地 1.0・2級地 0.9・3級地 0.8' },
  ];

  // 公的年金等に係る雑所得（ほかの合計所得金額 1,000万円以下）: 収入が zero 以下は 0 円。bands は [収入がこの額未満, 掛ける率（%）, 引く額]
  var KOJO = {
    over65: { zero: 1100000, bands: [[3300000, 100, 1100000], [4100000, 75, 275000], [7700000, 85, 685000], [10000000, 95, 1455000], [Infinity, 100, 1955000]] },
    under65: { zero: 600000, bands: [[1300000, 100, 600000], [4100000, 75, 275000], [7700000, 85, 685000], [10000000, 95, 1455000], [Infinity, 100, 1955000]] },
  };

  var V = { CHECKED: CHECKED, SOURCES: SOURCES, KOJO: KOJO };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
  else root.NenkinTaxValues = V;
})(this);
