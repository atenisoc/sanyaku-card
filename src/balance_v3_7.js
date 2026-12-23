/* v3.7 = v3.6 + 砂上の王(cards_sand.js: 王が臣下を除外して【別れ】の効果を使う。下級9+エクストラ3)。新カードの数値調整は、cards_sand.js の n と、ここの NEW に書く(元定義は不変)。
 * 環境変数 V37 (JSON)で追加の上書きを試せる(検証用): {"id":{"atk":100,"n":{...}}} */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v3_6.js') : W3.PATCH_V36;
const patch = {}; for (const k in base) patch[k] = Object.assign({}, base[k], { n: Object.assign({}, base[k].n) });
const NEW = {
  flamelord: { atk: 150 },   // No.010 紅蓮の炎帝 250→150
  horde: { n: { max: 0 }, extra: { maxAtk: 200 }, monster: { text: '【合成: ATK200以下のモンスター2体】召喚時：デッキからATK0のカード1枚を手札に加える。' } },   // No.072 寄せ集めの兵団: 素材ATK100以下→200以下、サーチ ATK50以下→ATK0
  /* 序盤カードの調整(番号で指示)。No.033 冥界の覇王350 / No.161 地殻神竜ガイゼルク400 / No.083 装甲機竜バスティオン200 / No.084 雷砲機竜ゼノン200 / No.102 宵闇の大魔女150 / No.146 冥樹竜モルディス200 / No.186 白黒の女王レギナ280 / No.017 聖域の守護者200 / No.029 彷徨える墓標200 / No.005 不死鳥10 / No.067 砂時計の番人0 / ATK225だった残り(冥界の門番・死霊の王・封印の番人・報復の暗殺者)は200 */
  netherking: { atk: 350 }, ggeiselk: { atk: 400 }, xbastion: { atk: 200 }, xzenon: { atk: 200 }, wgrand: { atk: 150 }, xlmordis: { atk: 200 }, chqueen: { atk: 280 },
  sanctuary: { atk: 200 }, tombstone: { atk: 200 }, phoenix: { atk: 10 }, hourglass: { atk: 0 },
  gatekeeper: { atk: 200 }, lich: { atk: 200 }, warden: { atk: 200 }, avenger: { atk: 200 },
  herald: { n: { rec: 0 }, monster: { text: '召喚時：デッキからATK0のカード1枚を場に出す。(同名1ターン1度)' } },   // No.061 戦場の伝令: ATK100以下→ATK0
};
const extra = isNode && process.env.V37 ? JSON.parse(process.env.V37) : {};
for (const src of [NEW, extra]) for (const id in src) { const o = src[id]; patch[id] = Object.assign({}, patch[id] || { n: {} }); if (o.atk != null) patch[id].atk = o.atk; patch[id].n = Object.assign({}, patch[id].n, o.n || {}); if (o.extra) patch[id].extra = Object.assign({}, patch[id].extra, o.extra); for (const k of ['monster', 'magic', 'trap']) if (o[k]) patch[id][k] = Object.assign({}, patch[id][k], o[k]); }
if (isNode) module.exports = patch; else W3.PATCH_V37 = patch;
})();
