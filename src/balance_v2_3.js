/* v2.3 = v2.2 + 伏魔迷城(cards_maze.js: 仕掛け特化 下級10+エクストラ4)。新カードの数値調整は、cards_maze.js の n と、ここの NEW に書く(元定義は不変)。
 * 環境変数 V23 (JSON)で追加の上書きを試せる(検証用): {"id":{"atk":100,"n":{...}}} */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v2_2.js') : W3.PATCH_V22;
const patch = {}; for (const k in base) patch[k] = Object.assign({}, base[k], { n: Object.assign({}, base[k].n) });
const NEW = {};   // v2.2 の調整は balance_v2_2.js に含まれる。伏魔迷城の調整値は測定後ここに書く
const extra = isNode && process.env.V23 ? JSON.parse(process.env.V23) : {};
for (const src of [NEW, extra]) for (const id in src) { const o = src[id]; patch[id] = Object.assign({}, patch[id] || { n: {} }); if (o.atk != null) patch[id].atk = o.atk; patch[id].n = Object.assign({}, patch[id].n, o.n || {}); for (const k of ['monster', 'magic', 'trap']) if (o[k]) patch[id][k] = Object.assign({}, patch[id][k], o[k]); }
if (isNode) module.exports = patch; else W3.PATCH_V23 = patch;
})();
