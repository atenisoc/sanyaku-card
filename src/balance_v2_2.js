/* v2.2 = v2.1 + 終焉の輪廻(cards_wheel.js: 墓地進化 下級9+エクストラ5)。新カードの数値調整は、ここの NEW に書く(元定義は不変)。
 * 環境変数 V22 (JSON)で追加の上書きを試せる(検証用): {"id":{"atk":100,"n":{...}}} */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v2_1.js') : W3.PATCH_V21;
const patch = {}; for (const k in base) patch[k] = Object.assign({}, base[k], { n: Object.assign({}, base[k].n) });
const NEW = {   // 依頼書の素案 → 測定で決めた値。測定の記録は docs/BALANCE_LOG.md
  dragon: { atk: 225 }, arbiter: { atk: 100 }, herald: { atk: 50 }, chainer: { atk: 200 }, echo: { atk: 175 }, ice: { atk: 200 }, wither: { atk: 200 },   // COMの無駄な行動を直した後に、火(炎竜)と呪文(連鎖・反響・氷・衰弱)の勝率が上がりすぎたため、ATKを下げた
};
const extra = isNode && process.env.V22 ? JSON.parse(process.env.V22) : {};
for (const src of [NEW, extra]) for (const id in src) { const o = src[id]; patch[id] = Object.assign({}, patch[id] || { n: {} }); if (o.atk != null) patch[id].atk = o.atk; patch[id].n = Object.assign({}, patch[id].n, o.n || {}); for (const k of ['monster', 'magic', 'trap']) if (o[k]) patch[id][k] = Object.assign({}, patch[id][k], o[k]); }
if (isNode) module.exports = patch; else W3.PATCH_V22 = patch;
})();
