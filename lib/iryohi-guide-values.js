// ===========================
// 医療費控除の使い方の頁（iryohi/guide.html）が挙げる出典と、出典ごとの確かめた日（yorozu-plans Q-2229・D1870・D1888）
// 計算の値と 2030 のほかの出典は lib/iryohi-values.js が持つ（2026-11-12 に確かめた物）。
//   厚生労働省のセルフメディケーション税制のページ … この下の MHLW_SELF（2026-12-26）
//   No.2030 … lib/hoken-guide-values.js の TA2030 を使う（頁をまたいで 1 つ。D1888）
// CHECKED は頁の最終確認日 = この頁の出典のうち、いちばん古い確かめた日。
// 頁とテストだけが使う（画面の script は読まない）。突き合わせは tests/guide-source-date.test.js・tests/guide-date.test.js
// ===========================
'use strict';

const I = require('./iryohi-values.js');
const { TA2030 } = require('./hoken-guide-values.js');

// 令和9年分からのセルフメディケーション税制の対象（画面の「変更点」の 1 段落の出典。計算には使わない。Q-2664）
const MHLW_SELF = {
  key: 'mhlwSelf', label: '厚生労働省「セルフメディケーション税制（医療費控除の特例）について」', url: 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/0000124853.html', checked: '2026-12-26',
  where: 'Q&A（令和8年8月7日）Q5: 令和9年1月1日以降、体外診断用医薬品 3 種（一般用黄体形成ホルモンキット・一般用SARSコロナウイルス抗原キット・同 インフルエンザウイルス抗原キット。令和8年厚生労働省告示第307号）、対象の医薬品と同じ有効成分の薬局製造販売医薬品、非スイッチOTCの胃腸薬・浣腸薬・瀉下薬・痔疾用薬・生薬の鎮咳去痰薬（告示第251号。告示第306号で改正）を追加。妊娠検査薬・尿糖検査薬・尿タンパク検査薬は対象外。Q33: 令和9年1月1日以降に支払ったものが対象',
};

const SOURCES = [...I.SOURCES, TA2030, MHLW_SELF];

module.exports = {
  CHECKED: [I.CHECKED, TA2030.checked, MHLW_SELF.checked].sort()[0],
  SOURCES,
};
