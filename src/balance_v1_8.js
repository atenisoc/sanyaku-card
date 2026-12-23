/* v1.8 = v1.7 + 傀儡支配テーマ(cards_puppet.js: 8枚+複製トークン)。新カードの数値調整は、ここの NEW に書く(元定義は不変)。
 * 環境変数 V18 (JSON)で追加の上書きを試せる(検証用): {"id":{"atk":100,"n":{...}}} */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v1_7.js') : W3.PATCH_V17;
const patch = {}; for (const k in base) patch[k] = Object.assign({}, base[k], { n: Object.assign({}, base[k].n) });
const NEW = {   // 依頼書の素案 → 測定で決めた値。測定の記録は docs/BALANCE_LOG.md
  ptmaster: { atk: 100 }, mirrorwitch: { atk: 250 }, soulpuppet: { atk: 250 }, jester: { atk: 250 }, pactdemon: { atk: 100 }, bindpriest: { atk: 100 }, cloner: { atk: 250 }, puppetqueen: { atk: 250 },   // 素案は0〜100(傀儡支配の勝率が16%): 戦闘の主力4〜5枚は250、支援役は100
};
const extra = isNode && process.env.V18 ? JSON.parse(process.env.V18) : {};
for (const src of [NEW, extra]) for (const id in src) { const o = src[id]; patch[id] = Object.assign({}, patch[id] || { n: {} }); if (o.atk != null) patch[id].atk = o.atk; patch[id].n = Object.assign({}, patch[id].n, o.n || {}); for (const k of ['monster', 'magic', 'trap']) if (o[k]) patch[id][k] = Object.assign({}, patch[id][k], o[k]); }
if (isNode) module.exports = patch; else W3.PATCH_V18 = patch;
})();
