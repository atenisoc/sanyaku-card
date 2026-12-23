/* v3.2 = v3.1 + 神を超える写身(cards_copycat.js: 戦闘で相手ATK+10を写す エース+下級8+エクストラ5)。新カードの数値調整は、cards_copycat.js の n と、ここの NEW に書く(元定義は不変)。
 * 環境変数 V32 (JSON)で追加の上書きを試せる(検証用): {"id":{"atk":100,"n":{...}}} */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v3_1.js') : W3.PATCH_V31;
const patch = {}; for (const k in base) patch[k] = Object.assign({}, base[k], { n: Object.assign({}, base[k].n) });
const NEW = {};   // v3.1 までの調整は balance_v3_1.js に含まれる。写身の調整値は測定後ここに書く
const extra = isNode && process.env.V32 ? JSON.parse(process.env.V32) : {};
for (const src of [NEW, extra]) for (const id in src) { const o = src[id]; patch[id] = Object.assign({}, patch[id] || { n: {} }); if (o.atk != null) patch[id].atk = o.atk; patch[id].n = Object.assign({}, patch[id].n, o.n || {}); for (const k of ['monster', 'magic', 'trap']) if (o[k]) patch[id][k] = Object.assign({}, patch[id][k], o[k]); }
if (isNode) module.exports = patch; else W3.PATCH_V32 = patch;
})();
