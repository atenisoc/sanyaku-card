/* バランス調整案 v1.1 — 元定義(cards.js = v1.0)は変更せず、差分パッチとして別管理。
 * 使い方: W3.buildCards(require('./balance_v1_1.js'), 'v1.1')
 *
 * 方針:
 *  (1) 全体: HP1000固定のままATK・ダメージ量・数値しきい値を約0.5倍に縮小 (v1.0は5体展開の総ATKが約2000で、平均3.2ターンで決着し後攻が圧倒的に有利だったため)
 *  (2) 個別: ランダムデッキ回帰で勝率寄与が突出/低迷したカード、アーキタイプ総当たりで突出/低迷したテーマを個別に調整
 * ゲーム全体へのコスト制・召喚回数制限は追加していない。
 */
(function () {
const isNode = typeof module !== 'undefined' && module.exports;
if (typeof require !== 'undefined') { require('./engine.js'); require('./cards.js'); }
const W3 = globalThis.W3;
const SCALE = 0.5;
const DMG = /^(mBurn|sBase|sPer|tBurn|burn|down|mDown|sDown|tDown|buff|tBuff|grow|aura|heal|tax|per|tPer|tCap|sCap)$/;
const THR = /^(mMax|sMax|tMax|rMax|rec|search)$/;
const patch = {};
for (const d of W3.BASE_DEFS) {
  const atk = Math.max(50, Math.round(d.atk * SCALE / 50) * 50); const n = {};
  for (const k in d.n) {
    if (DMG.test(k)) n[k] = Math.max(25, Math.round(d.n[k] * SCALE / 25) * 25);
    else if (THR.test(k) && d.n[k] < 9999) n[k] = Math.round(d.n[k] * SCALE / 50) * 50;
  }
  patch[d.id] = { atk, n };
}
/* ---- 個別調整 (スケール後の値に上書き) ---- */
const OVERRIDES = require_overrides();
function require_overrides() {
  return {
    gravekeeper: { atk: 175, n: { cap: 200 } },
    lich: { atk: 300 },
    dragon: { atk: 300 },
    fairy: { n: { buff: 75 } },
    golem: { atk: 275 },
    phoenix: { atk: 275 },
    assassin: { atk: 300 },
    skeleton: { atk: 250 },
    warden: { atk: 300 },
    arbiter: { atk: 300 },
    echo: { atk: 250 },
    ice: { atk: 275 },
    wither: { atk: 275 },
    apprentice: { atk: 200 },
    sanctuary: { atk: 300 },
    gatekeeper: { atk: 275 },
    captain: { atk: 300 },
    ancient: { atk: 250 },
    librarian: { atk: 150 },
    chainer: { atk: 275, n: { mBurn: 75, sPer: 50, mLimit: 2, sCapN: 3 }, text: { monster: '場にいる限り、自分が魔法を発動するたび相手に75ダメージ。(1ターンに2回まで)', magic: '相手に、このターン自分が発動した魔法の数×50ダメージ(このカードを含む。数は最大3まで)' } },   // 魔法連鎖バーストによる先攻T1即死の抑制(効果回数制限)
    guide: { atk: 225, n: { search: 300 } },
    herald: { atk: 200 },
  };
}
for (const id in OVERRIDES) { const o = OVERRIDES[id]; if (o.atk != null) patch[id].atk = o.atk; Object.assign(patch[id].n, o.n || {}); if (o.text) patch[id].text = o.text; }
if (isNode) module.exports = patch; else W3.PATCH_V11 = patch;
})();
