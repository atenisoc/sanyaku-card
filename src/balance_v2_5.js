/* v2.5 = v2.4 + 捕食庭園(cards_garden.js: 養分 下級9+エクストラ3)。新カードの数値調整は、cards_garden.js の n と、ここの NEW に書く(元定義は不変)。
 * 環境変数 V25 (JSON)で追加の上書きを試せる(検証用): {"id":{"atk":100,"n":{...}}} */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v2_4.js') : W3.PATCH_V24;
const patch = {}; for (const k in base) patch[k] = Object.assign({}, base[k], { n: Object.assign({}, base[k].n) });
const NEW = {};   // v2.4 までの調整は balance_v2_4.js に含まれる。捕食庭園の調整値は測定後ここに書く
const extra = isNode && process.env.V25 ? JSON.parse(process.env.V25) : {};
for (const src of [NEW, extra]) for (const id in src) { const o = src[id]; patch[id] = Object.assign({}, patch[id] || { n: {} }); if (o.atk != null) patch[id].atk = o.atk; patch[id].n = Object.assign({}, patch[id].n, o.n || {}); for (const k of ['monster', 'magic', 'trap']) if (o[k]) patch[id][k] = Object.assign({}, patch[id][k], o[k]); }
if (isNode) module.exports = patch; else W3.PATCH_V25 = patch;
})();
