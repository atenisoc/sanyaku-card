/* v2.6 = v2.5 + 呪いの人形工房(cards_dolls.js: 自壊 下級8+エクストラ3)。新カードの数値調整は、cards_dolls.js の n と、ここの NEW に書く(元定義は不変)。
 * 環境変数 V26 (JSON)で追加の上書きを試せる(検証用): {"id":{"atk":100,"n":{...}}} */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v2_5.js') : W3.PATCH_V25;
const patch = {}; for (const k in base) patch[k] = Object.assign({}, base[k], { n: Object.assign({}, base[k].n) });
const NEW = { bellkeeper: { atk: 50 } };   // 終末の鐘守が強すぎるため ATK 225→50 (v2.6 から。旧版の再現は変えない)
const extra = isNode && process.env.V26 ? JSON.parse(process.env.V26) : {};
for (const src of [NEW, extra]) for (const id in src) { const o = src[id]; patch[id] = Object.assign({}, patch[id] || { n: {} }); if (o.atk != null) patch[id].atk = o.atk; patch[id].n = Object.assign({}, patch[id].n, o.n || {}); for (const k of ['monster', 'magic', 'trap']) if (o[k]) patch[id][k] = Object.assign({}, patch[id][k], o[k]); }
if (isNode) module.exports = patch; else W3.PATCH_V26 = patch;
})();
