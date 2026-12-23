/* v1.6 = v1.5 + カウンター型のカード4枚(cards_counter.js)。新カード4枚の数値調整は、ここの NEW に書く(元定義は不変)。
 * 環境変数 V16 (JSON)で追加の上書きを試せる(検証用): {"id":{"atk":100,"n":{...}}} */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v1_5.js') : W3.PATCH_V15;
const patch = {}; for (const k in base) patch[k] = Object.assign({}, base[k], { n: Object.assign({}, base[k].n) });
const NEW = {   // 依頼書の素案 → 測定で決めた値。測定の記録は docs/BALANCE_LOG.md
  shadowtech: { atk: 150, n: { step: 100, cap: 300 } },   // ATK100→150 / 成長+50→+100(最大+200→+300)。1局に仕掛けが解決されるのは約2回なので、+50刻みでは意味のある成長にならない
  silentseer: { atk: 150, n: { aMax: 1, aDraw: 2 }, monster: { text: '待ち伏せ：相手ターン終了時、そのターンの自分の仕掛けの発動が1枚以下なら、カードを2枚引く。(1ターンに1度)' }, magic: { text: 'カードを1枚引く。' } },   // ATK100→150 / 「1枚も発動していなければ1枚」では1局0.03〜0.1枚しか引けず成立しない → 1枚以下なら2枚
  chainguard: { atk: 200, n: { dmg: 75 }, monster: { text: '相手ターン中、自分の仕掛けの効果が解決されるたび、相手に75ダメージ。(1ターンに150まで)' } },   // 50→75(上限100→150)。ATKは依頼書のまま
  avenger: { atk: 225, n: { dmg: 150 } },   // ATK150→225(ランダムデッキでの貢献を目標内へ)。連環のダメージは依頼書のまま150
};
const extra = isNode && process.env.V16 ? JSON.parse(process.env.V16) : {};
for (const src of [NEW, extra]) for (const id in src) { const o = src[id]; patch[id] = Object.assign({}, patch[id] || { n: {} }); if (o.atk != null) patch[id].atk = o.atk; patch[id].n = Object.assign({}, patch[id].n, o.n || {}); for (const k of ['monster', 'magic', 'trap', 'text']) if (o[k]) patch[id][k] = o[k]; }
if (isNode) module.exports = patch; else W3.PATCH_V16 = patch;
})();
