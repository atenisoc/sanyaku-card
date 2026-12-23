/* v3.6 = v3.5 + 十二刻の鐘楼(cards_clock.js: 自分のターンが進むほど強くなる。3・6・9・12刻で能力が解放される。下級8+エクストラ3)。新カードの数値調整は、cards_clock.js の n と、ここの NEW に書く(元定義は不変)。
 * 環境変数 V36 (JSON)で追加の上書きを試せる(検証用): {"id":{"atk":100,"n":{...}}} */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v3_5.js') : W3.PATCH_V35;
const patch = {}; for (const k in base) patch[k] = Object.assign({}, base[k], { n: Object.assign({}, base[k].n) });
const NEW = {};
const extra = isNode && process.env.V36 ? JSON.parse(process.env.V36) : {};
for (const src of [NEW, extra]) for (const id in src) { const o = src[id]; patch[id] = Object.assign({}, patch[id] || { n: {} }); if (o.atk != null) patch[id].atk = o.atk; patch[id].n = Object.assign({}, patch[id].n, o.n || {}); for (const k of ['monster', 'magic', 'trap']) if (o[k]) patch[id][k] = Object.assign({}, patch[id][k], o[k]); }
if (isNode) module.exports = patch; else W3.PATCH_V36 = patch;
})();
