/* v1.5 = v1.4 + 新効果6種のカード(cards_six.js)。新カード6枚の数値調整は、ここの NEW に書く(元定義は不変)。
 * 環境変数 V15 (JSON)で追加の上書きを試せる(検証用): {"id":{"atk":100,"n":{...}}} */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v1_4.js') : W3.PATCH_V14;
const patch = {}; for (const k in base) patch[k] = Object.assign({}, base[k], { n: Object.assign({}, base[k].n) });
const NEW = { greenqueen: { atk: 200 } };   // 60,000局の測定: ATK150 -2.7pt(森デッキでも対照より-2.9pt) / 175 -2.5 / 200 -1.6(森デッキ54%・森は基準デッキ中で最弱の41.8%だった) / 225 -0.4(森デッキ+15pt) → 200に確定
const extra = isNode && process.env.V15 ? JSON.parse(process.env.V15) : {};
for (const src of [NEW, extra]) for (const id in src) { const o = src[id]; patch[id] = Object.assign({}, patch[id] || { n: {} }); if (o.atk != null) patch[id].atk = o.atk; patch[id].n = Object.assign({}, patch[id].n, o.n || {}); for (const k of ['monster', 'magic', 'trap', 'text']) if (o[k]) patch[id][k] = o[k]; }
if (isNode) module.exports = patch; else W3.PATCH_V15 = patch;
})();
