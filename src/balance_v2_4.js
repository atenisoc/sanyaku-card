/* v2.4 = v2.3 + 昇格の王国(cards_chess.js: チェス 下級10+エクストラ1)。新カードの数値調整は、cards_chess.js の n と、ここの NEW に書く(元定義は不変)。
 * 環境変数 V24 (JSON)で追加の上書きを試せる(検証用): {"id":{"atk":100,"n":{...}}} */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v2_3.js') : W3.PATCH_V23;
const patch = {}; for (const k in base) patch[k] = Object.assign({}, base[k], { n: Object.assign({}, base[k].n) });
const NEW = {};   // v2.3 までの調整は balance_v2_3.js に含まれる。昇格の王国の調整値は測定後ここに書く
const extra = isNode && process.env.V24 ? JSON.parse(process.env.V24) : {};
for (const src of [NEW, extra]) for (const id in src) { const o = src[id]; patch[id] = Object.assign({}, patch[id] || { n: {} }); if (o.atk != null) patch[id].atk = o.atk; patch[id].n = Object.assign({}, patch[id].n, o.n || {}); for (const k of ['monster', 'magic', 'trap']) if (o[k]) patch[id][k] = Object.assign({}, patch[id][k], o[k]); }
if (isNode) module.exports = patch; else W3.PATCH_V24 = patch;
})();
