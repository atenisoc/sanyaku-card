/* v3.4 = v3.3 + 零墓の戒律(cards_zerograve.js: 墓地0枚で強く、1枚で崩れる尖ったデッキ。下級10+エクストラ3)。新カードの数値調整は、cards_zerograve.js の n と、ここの NEW に書く(元定義は不変)。
 * 勝率は調整しない方針(弱くても難しくてもよい)。環境変数 V34 (JSON)で追加の上書きを試せる(検証用): {"id":{"atk":100,"n":{...}}} */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v3_3.js') : W3.PATCH_V33;
const patch = {}; for (const k in base) patch[k] = Object.assign({}, base[k], { n: Object.assign({}, base[k].n) });
const NEW = {};
const extra = isNode && process.env.V34 ? JSON.parse(process.env.V34) : {};
for (const src of [NEW, extra]) for (const id in src) { const o = src[id]; patch[id] = Object.assign({}, patch[id] || { n: {} }); if (o.atk != null) patch[id].atk = o.atk; patch[id].n = Object.assign({}, patch[id].n, o.n || {}); for (const k of ['monster', 'magic', 'trap']) if (o[k]) patch[id][k] = Object.assign({}, patch[id][k], o[k]); }
if (isNode) module.exports = patch; else W3.PATCH_V34 = patch;
})();
