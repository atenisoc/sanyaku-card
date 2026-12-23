/* v1.9 = v1.8 + 魔女テーマ(cards_witch.js: 魔女8枚)。新カードの数値調整は、ここの NEW に書く(元定義は不変)。
 * 環境変数 V19 (JSON)で追加の上書きを試せる(検証用): {"id":{"atk":100,"n":{...}}} */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v1_8.js') : W3.PATCH_V18;
const patch = {}; for (const k in base) patch[k] = Object.assign({}, base[k], { n: Object.assign({}, base[k].n) });
const NEW = {   // 依頼書の素案 → 測定で決めた値。測定の記録は docs/BALANCE_LOG.md
  wshion: { atk: 200, n: { d: 2 }, monster: { text: '連鎖：自分がこのターン2枚目の呪文を使ったとき、カードを2枚引く。(1ターンに1度)' }, magic: { text: 'カードを1枚引く。' }, trap: { text: '相手が魔法を発動したとき：カードを1枚引く。' } },
  wguren: { atk: 250, n: { dmg: 75, cap: 3, sdmg: 150, s3: 150, tdmg: 250 }, monster: { text: '自分が呪文を使うたび、相手に75ダメージ。(1ターンに225まで)' }, magic: { text: '相手に150ダメージ。このターン3枚目の呪文なら、さらに150ダメージ。' }, trap: { text: '相手の攻撃宣言時：相手に250ダメージ。' } },
  wfrost: { atk: 200 }, wherb: { atk: 150 }, wmoon: { atk: 200, n: { step: 75, cap: 225 }, monster: { text: '自分のターン中、このターンに使った呪文1枚につきこのカードのATK+75。(最大+225・ターン終了で元に戻る)' } }, wcat: { atk: 150 }, wraven: { atk: 150 },
  wgrand: { atk: 300, n: { burn: 300, draw: 3 }, monster: { text: '連鎖：自分がこのターン3枚目の呪文を使ったとき、次から1つ選ぶ。①相手の召喚体1体を破壊 ②相手に300ダメージ ③カードを3枚引く。(1ターンに1度)' }, magic: { text: '自分の墓地から魔女のカードを2枚まで手札に加える。(回収は1ターンに合計2枚まで)' }, trap: { text: '相手が魔法を発動したとき：自分の場に魔女が2体以上いるなら、その効果を無効にする。' } },   // 素案の50〜200では勝率5%(相手の主力は225〜250)。数値はdocs/BALANCE_LOG.md
};
const extra = isNode && process.env.V19 ? JSON.parse(process.env.V19) : {};
for (const src of [NEW, extra]) for (const id in src) { const o = src[id]; patch[id] = Object.assign({}, patch[id] || { n: {} }); if (o.atk != null) patch[id].atk = o.atk; patch[id].n = Object.assign({}, patch[id].n, o.n || {}); for (const k of ['monster', 'magic', 'trap']) if (o[k]) patch[id][k] = Object.assign({}, patch[id][k], o[k]); }
if (isNode) module.exports = patch; else W3.PATCH_V19 = patch;
})();
