/* v2.1 = v2.0 + 盤上の覇者(cards_board.js: 卓上ゲーム12枚)。新カードの数値調整は、ここの NEW に書く(元定義は不変)。
 * 環境変数 V21 (JSON)で追加の上書きを試せる(検証用): {"id":{"atk":100,"n":{...}}} */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v2_0.js') : W3.PATCH_V20;
const patch = {}; for (const k in base) patch[k] = Object.assign({}, base[k], { n: Object.assign({}, base[k].n) });
const NEW = {   // 依頼書の素案 → 測定で決めた値。測定の記録は docs/BALANCE_LOG.md
};
const extra = isNode && process.env.V21 ? JSON.parse(process.env.V21) : {};
for (const src of [NEW, extra]) for (const id in src) { const o = src[id]; patch[id] = Object.assign({}, patch[id] || { n: {} }); if (o.atk != null) patch[id].atk = o.atk; patch[id].n = Object.assign({}, patch[id].n, o.n || {}); for (const k of ['monster', 'magic', 'trap']) if (o[k]) patch[id][k] = Object.assign({}, patch[id][k], o[k]); }
if (isNode) module.exports = patch; else W3.PATCH_V21 = patch;
})();
