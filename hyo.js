// 制度の計算の入口の源泉徴収票: 給与の額 1 つから、票の欄と、ほかの道具の答えを出す。計算は lib の物だけ（東京・40歳未満・ひとり・賞与なし・協会けんぽ）
// 入口（hub.js）がつまみに触れた時に読む。初めの値は、youheioonuki.github.io の node tools/build-top.mjs --zei が同じ関数で焼く
(function (root) {
  'use strict';
  // 高額療養費の区分（70歳未満。標準報酬月額の境は lib/kogaku-values.js の kenpo と同じ）
  function cat(hyojun, hikazei) { return hikazei ? 'o' : hyojun >= 830000 ? 'a' : hyojun >= 530000 ? 'i' : hyojun >= 280000 ? 'u' : 'e'; }
  function values(gross) {
    var r = root.TakeHome.calc({ period: 'year', amount: gross }, { chosei: 'auto' });
    return {
      gross: r.gross, kyuyo: r.tax.kyuyo, kojo: r.tax.kojo, nenzei: r.tax.nenzei, si: r.year.si, kiso: r.tax.kiso,
      jumin: r.resident.total, net: r.year.net,
      kogaku: root.Kogaku.limitFor('r8', cat(r.month.hyojun, r.resident.hikazei), 'u70', 1000000),
      shobyo: root.Shobyo.calc({ hyojun: r.month.hyojun }).daily,
    };
  }
  root.Hyo = { values: values, LIBS: ['kyuyo-table-2026', 'kyuyo-table-2025', 'tax2026', 'nenmatsu', 'juminzei-values', 'juminzei', 'ikukyu-values', 'ikukyu', 'shienkin-values', 'shienkin', 'sokusan', 'dattai-values', 'take-home-values', 'take-home', 'kogaku-values', 'kogaku', 'shobyo'] };
})(typeof window !== 'undefined' ? window : globalThis);
