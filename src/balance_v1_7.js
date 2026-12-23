/* v1.7 = v1.6 + 機竜テーマ(cards_mecha.js: メイン8枚+エクストラ5枚)。新カードの数値調整は、ここの NEW に書く(元定義は不変)。
 * 環境変数 V17 (JSON)で追加の上書きを試せる(検証用): {"id":{"atk":100,"n":{...}}} */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v1_6.js') : W3.PATCH_V16;
const patch = {}; for (const k in base) patch[k] = Object.assign({}, base[k], { n: Object.assign({}, base[k].n) });
const NEW = {   // 依頼書の素案 → 測定で決めた値。測定の記録は docs/BALANCE_LOG.md
  mcore: { atk: 10 }, mboost: { atk: 10 }, mrepair: { atk: 10 }, mreact: { atk: 10 }, mbase: { atk: 200 }, mblade: { atk: 30 }, marmor: { atk: 30 }, mhack: { atk: 30 }, mproto: { atk: 50 },   // 下級は素材・経由が主役なのでATKを大幅に下げる(旧50/100/150)
  xvice: { atk: 375 }, xbastion: { atk: 400 }, xzenon: { atk: 400 }, xtrinity: { atk: 375 }, xomega: { atk: 375 },   // 下級を10〜50に下げた分、合成先を上げて機竜の勝率を維持(対8デッキ 46.5%、下級を下げただけだと35%)
  // 旧: // 2体合成 ATK250 → 275/300/300。素案の250では機竜デッキの勝率が43%(他8デッキ相手)。300にすると53%。必須パーツが要るバスティオン・ゼノンを高めにして、合成先がヴァイスに偏りすぎないようにした
};
const extra = isNode && process.env.V17 ? JSON.parse(process.env.V17) : {};
for (const src of [NEW, extra]) for (const id in src) { const o = src[id]; patch[id] = Object.assign({}, patch[id] || { n: {} }); if (o.atk != null) patch[id].atk = o.atk; patch[id].n = Object.assign({}, patch[id].n, o.n || {}); for (const k of ['monster', 'magic', 'trap', 'text']) if (o[k]) patch[id][k] = o[k]; }
if (isNode) module.exports = patch; else W3.PATCH_V17 = patch;
})();
