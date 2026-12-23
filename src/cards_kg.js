/* 機骸昇神 (きがいしょうしん) (v3.9 試作): 「捨てられた鉄は、すべてを喰らい、神となる。」
 * メインデッキの新規カードはなし。エクストラ10枚(Lv.Ⅰ〜Ⅹ)だけで1つのテーマを成立させる。メインは既存カードの組み合わせ(DECK_PRESETS_V39.kigai)。
 *
 * 【進化=合成召喚】
 *   Lv.Ⅰ  : 自分の場の召喚(エクストラ以外)2体を素材に合成召喚。
 *   Lv.Ⅱ〜 : 「直前のレベルの機骸昇神」1体 + 自分の場の任意の召喚体1体を素材に合成召喚。既存の x.need(必須素材)をそのまま使う。
 *   レベル飛ばし不可: 直前のレベルが場にいないと、fusionCheck が「必須の素材がない」で断る。墓地・手札・エクストラからの蘇生は、engine.summon() が kg の札を「エクストラから」以外では出さない。
 *   素材は既存ルールどおり墓地へ(破壊ではない)。墓地に送られた機骸昇神は、エクストラへは戻らない(進化の途中で破壊されたら、そのレベルは終わり)。
 * 【累積する耐性】各レベルのカード定義の n.guard(効果破壊耐性の回数)と n.bguard(戦闘破壊耐性の回数)に、そのレベルが召喚時に持つ回数を直接書く(既存のエンジンの仕組み)。
 *   進化のたびに新しい個体が出るので、耐性は進化で更新される。回数制なので、完全無敵にはならない。Lv.Ⅶ以降は、召喚したターンだけ相手の効果を受けない(selfImmune)。
 * 【素材の確保】合成召喚時の効果で、ドロー(Ⅰ・Ⅲ・Ⅶ・Ⅸ)・墓地の下級を回収(Ⅱ・Ⅵ)・墓地の下級を蘇生(Ⅳ・Ⅸ)・デッキから下級をサーチ(Ⅴ・Ⅷ)。無条件の大量ドロー・無限蘇生はない(1回の進化につき1回だけ)。
 * 【Lv.Ⅹ】ATK400。合成召喚時、相手の召喚体を最大2体破壊(効果破壊)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const raw = [];
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const RN = ['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ', 'Ⅵ', 'Ⅶ', 'Ⅷ', 'Ⅸ', 'Ⅹ'];
const fuse = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const low = (i) => !i.def.extra && !i.def.god && !i.def.token;   // 「下級」= エクストラ・神竜以外
const drawOne = (g, p) => { if (g.p[p].deck.length > 0) g.draw(p, 1); };
const salvageLow = (g, p) => { const l = g.deckLikeGrave(p, low); if (!l.length || g.graveLimited(p)) return; const t = g.pick(p, 'card', '回収する下級を選択', l); if (t) g.salvageInst(p, g.p[p].grave.find((i) => i.id === t.id)); g.stat('kgSalv', p); };
const reviveLow = (g, p) => { if (g.graveLimited(p) || !g.canSummon(p)) return; if (g.revive(p, low)) g.stat('kgRev', p); };
const searchLow = (g, p, max) => { const f = (i) => low(i) && i.def.atk <= max; if (g.deckHas(p, f)) { g.search(p, f); g.stat('kgSearch', p); } };
const weakenFoe = (g, c, amt) => { const l = g.p[1 - c.player].field.filter((m) => !g.immune(m) && g.atk(m) > 0); if (!l.length) return; const t = g.pick(c.player, 'debuff', '弱体化する対象を選択', l, { def: c.def, k: 'M' }); if (t) g.addMod(t, -amt, true); };
const smash = (g, c, k) => { for (let i = 0; i < k; i++) { const l = g.p[1 - c.player].field.filter((m) => !g.immune(m)); if (!l.length) return; const t = g.pick(c.player, 'kill', '破壊する対象を選択', l, { def: c.def, k: 'M' }); if (t && g.destroy(t, 'effect')) g.stat('kgSmash', c.player); } };

/* lv, atk, kind, 効果の説明, 効果, n(guard/bguard) */
const L = [
  [1, 50, 'draw', 'カードを1枚引く。', (g, c) => drawOne(g, c.player), { bguard: 1 }],
  [2, 100, 'revive', '自分の墓地の下級1枚を手札に加える。', (g, c) => salvageLow(g, c.player), { bguard: 1 }],
  [3, 150, 'draw', 'カードを1枚引く。', (g, c) => drawOne(g, c.player), { guard: 1, bguard: 1 }],
  [4, 180, 'revive', '自分の墓地の下級1体を場に出す。', (g, c) => reviveLow(g, c.player), { guard: 1, bguard: 1 }],
  [5, 220, 'search', 'デッキからATK200以下の下級1枚を手札に加える。', (g, c) => searchLow(g, c.player, 200), { guard: 1, bguard: 2 }],
  [6, 260, 'revive', '自分の墓地の下級1枚を手札に加える。', (g, c) => salvageLow(g, c.player), { guard: 2, bguard: 2 }],
  [7, 300, 'debuff', 'カードを1枚引き、相手のモンスター1体のATKを永続-150する。', (g, c) => { drawOne(g, c.player); weakenFoe(g, c, c.def.n.down); }, { guard: 2, bguard: 2, down: 150 }],
  [8, 330, 'search', 'デッキからATK200以下の下級1枚を手札に加える。', (g, c) => searchLow(g, c.player, 200), { guard: 2, bguard: 2 }],
  [9, 360, 'revive', 'カードを1枚引き、自分の墓地の下級1体を場に出す。', (g, c) => { drawOne(g, c.player); reviveLow(g, c.player); }, { guard: 3, bguard: 3 }],
  [10, 400, 'removal', '相手のモンスターを最大2体破壊する。', (g, c) => smash(g, c, 2), { guard: 3, bguard: 3 }],
];
const PREV = (lv) => (lv === 1 ? '下級の召喚体2体' : `機骸昇神 Lv.${RN[lv - 2]}と、召喚体1体`);
for (const [lv, atk, kind, eff, fn, n] of L) {
  const res = [n.guard ? `効果破壊耐性${n.guard}回` : '', n.bguard ? `戦闘破壊耐性${n.bguard}回` : ''].filter(Boolean).join('・');
  const imm = lv >= 7 ? '召喚したターンは、相手の効果を受けない。' : '';
  raw.push({
    id: 'kg' + lv, name: '機骸昇神 Lv.' + RN[lv - 1], theme: '骸', atk, kg: true, magic: NO_MAGIC, trap: NO_TRAP, n: Object.assign({}, n),
    extra: { theme: null, n: 2, kg: true, lv, need: lv === 1 ? [] : ['kg' + (lv - 1)], noReuse: lv === 1, atkCap: 500, exclusive: true, cap: 10, perTurn: 3 },
    monster: Object.assign({ kind, text: `【合成: ${PREV(lv)}】合成召喚時：${eff}${res ? '\n召喚時から、' + res + 'を持つ。' : ''}${imm}`, on: { SUMMON: fuse }, resolve: (g, c) => { g.stat('kgFx', c.player); fn(g, c); } },
      lv >= 7 ? { selfImmune: (g, m) => m.summonTurn === g.turn } : {}),
  });
}
W3.KG_DEFS = raw; W3.KG_EXTRA = raw.map((d) => d.id);
})();
