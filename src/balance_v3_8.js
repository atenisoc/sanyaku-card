/* v3.8 = v3.7 + 呪いの共鳴(cards_curse.js: 全てATK0の呪い下級10+エクストラ5。デメリットを払って戦い、墓地の呪いを除外して相手へ返す)。新カードの数値調整は、cards_sand.js の n と、ここの NEW に書く(元定義は不変)。
 * 環境変数 V38 (JSON)で追加の上書きを試せる(検証用): {"id":{"atk":100,"n":{...}}} */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v3_7.js') : W3.PATCH_V37;
const patch = {}; for (const k in base) patch[k] = Object.assign({}, base[k], { n: Object.assign({}, base[k].n) });
const NEW = {
  /* 初期案(ATK150/250/200/250/300)では、ATK0の下級を並べても相手に押し切られて勝率7.7%(HARD)。エクストラのATKを+50した(13%台) */
  xcrchant: { atk: 200 }, xcrking: { atk: 300 }, xcrcoffin: { atk: 250 }, xcrangel: { atk: 300 }, xcrall: { atk: 350 },
};
const extra = isNode && process.env.V38 ? JSON.parse(process.env.V38) : {};
for (const src of [NEW, extra]) for (const id in src) { const o = src[id]; patch[id] = Object.assign({}, patch[id] || { n: {} }); if (o.atk != null) patch[id].atk = o.atk; patch[id].n = Object.assign({}, patch[id].n, o.n || {}); if (o.extra) patch[id].extra = Object.assign({}, patch[id].extra, o.extra); for (const k of ['monster', 'magic', 'trap']) if (o[k]) patch[id][k] = Object.assign({}, patch[id][k], o[k]); }
if (isNode) module.exports = patch; else W3.PATCH_V38 = patch;
})();
