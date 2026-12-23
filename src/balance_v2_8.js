/* v2.8 = v2.7 + 呪契の継承商団(cards_legacy.js: 戦闘破壊リクルート+強制交換 下級8+エクストラ3)。新カードの数値調整は、cards_answer.js の n と、ここの NEW に書く(元定義は不変)。
 * 環境変数 V28 (JSON)で追加の上書きを試せる(検証用): {"id":{"atk":100,"n":{...}}} */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v2_7.js') : W3.PATCH_V27;
const patch = {}; for (const k in base) patch[k] = Object.assign({}, base[k], { n: Object.assign({}, base[k].n) });
const NEW = {};   // v2.7 までの調整は balance_v2_7.js に含まれる。継承商団の調整値は測定後ここに書く
const extra = isNode && process.env.V28 ? JSON.parse(process.env.V28) : {};
for (const src of [NEW, extra]) for (const id in src) { const o = src[id]; patch[id] = Object.assign({}, patch[id] || { n: {} }); if (o.atk != null) patch[id].atk = o.atk; patch[id].n = Object.assign({}, patch[id].n, o.n || {}); for (const k of ['monster', 'magic', 'trap']) if (o[k]) patch[id][k] = Object.assign({}, patch[id][k], o[k]); }
if (isNode) module.exports = patch; else W3.PATCH_V28 = patch;
})();
