/* v1.4 = v1.3 + 全63枚の自己対戦(60,000局)に基づく強さの調整。強すぎるカードのATK・効果を下げる。元定義は不変。
 * 環境変数 V14 (JSON)で追加の上書きを試せる(検証用): {"id":{"atk":100,"n":{...}}} */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v1_3.js') : W3.PATCH_V13;
const patch = {}; for (const k in base) patch[k] = Object.assign({}, base[k], { n: Object.assign({}, base[k].n) });
/* ---- 全体のATK引き下げ: 通常札-50(最低0)、エクストラ札-100。戦闘は「ATKの差」で決まるので、勝敗と戦闘ダメージは変わらず、ダイレクトアタックだけが弱まる。
 *      「ATK○○以下」の条件の数値も同じだけ下げて、効果の意味を保つ。 */
const SHIFT = 50, SHIFT_EX = 100;
/*ADJ-BEGIN*/const ADJ = {"lich":-25,"bellkeeper":-25,"gravekeeper":-25,"paladin":-100,"flamelord":-50,"treelord":-50,"warden":-25,"spark":-25};/*ADJ-END*/
const THR = { spark: ['search'], dragon: ['mMax', 'sMax', 'tMax'], guide: ['search', 'rec'], fairy: ['rec'], skeleton: ['sMax', 'tMax'], lich: ['rMax'], librarian: ['search'], captain: ['rec'], assassin: ['sMax'], herald: ['rec'], returnghost: ['rMax'],
  apprentice: ['tMax'], firechick: ['rec'], rootwarden: ['rec'], wailghost: ['sal'], trapimp: ['max'], vortex: ['max'], horde: ['max'] };
{ const all = { ext: true, weak: true, late: true, wipe: true, extra: true }; const C = W3.buildCards(base, 'v1.3', all);
  for (const d of C.list) { const p = patch[d.id] = Object.assign({}, patch[d.id] || { n: {} }, { n: Object.assign({}, (patch[d.id] || {}).n) });
    p.atk = Math.max(0, d.atk - (d.extra ? SHIFT_EX : SHIFT) + (ADJ[d.id] || 0));   // ADJ: 自己対戦に基づく個別のATK加減
    for (const k of THR[d.id] || []) { const v = d.n[k]; if (typeof v === 'number' && v < 9999) p.n[k] = Math.max(0, v - SHIFT); } }
  patch.paladin.extra = { maxAtk: 150 }; patch.paladin.monster = { text: '【合成: ATK150以下のモンスター3体】効果なし。' };
  patch.horde.extra = { maxAtk: 100 }; patch.horde.monster = { text: '【合成: ATK100以下のモンスター2体】召喚時：デッキからATK50以下のカード1枚を手札に加える。' }; }
// 数値の自動置換が曖昧になる札は説明文を明示する
Object.assign(patch.herald, { text: { monster: '召喚時：デッキからATK100以下のカード1枚を場に出す。(同名1ターン1度)', trap: '相手の攻撃宣言時：攻撃モンスターのATKをこのターン-150。' } });
Object.assign(patch.trapimp, { text: { trap: '相手の攻撃宣言時：攻撃を無効にし、相手に100ダメージ。' } });
patch.fairy.trap = Object.assign({}, patch.fairy.trap, { text: '自分のモンスターが破壊された時：デッキからATK100以下の森カード1枚を場に出す。' });
/* ---- v1.4 効果の調整(自己対戦で強すぎ/弱すぎだった札。ATKでは調整できない=効果が主因) ---- */
const oppAtk = (c) => c.ev.player !== c.player;
// 影写しの道化: 相手の呪文を無効にするだけにする(ドローを外す)
patch.mirrorjester.trap = { text: '相手が魔法を発動した時：その効果を無効にする。', resolve: (g, c) => { c.link.negated = true; } };
// 根守りの少女/芽吹きの妖精: リクルートできる札のATK上限を下げる
patch.rootwarden.n.rec = 50; patch.fairy.n.rec = 50;
patch.fairy.trap = Object.assign({}, patch.fairy.trap, { text: '自分のモンスターが破壊された時：デッキからATK50以下の森カード1枚を場に出す。' });
// 罠師の弟子: 召喚時に破壊できる上限を下げる
patch.apprentice.n.tMax = 150;
// 鏡面の防壁: 仕掛けは相手の場が4体以上のときだけ
patch.mirrorwall.n = Object.assign({}, patch.mirrorwall.n); patch.mirrorwall.trap = { text: '相手の攻撃宣言時：相手の場のモンスターが4体以上なら、攻撃を無効にし、相手の場のモンスターを全て破壊する。', cond: (g, c) => oppAtk(c) && g.p[1 - c.player].field.length >= 4 };
// 奈落の罠床: 呪文は、自分の場のモンスターが相手より少ないときだけ
patch.trapfloor.magic = { text: '自分の場のモンスターが相手より少ないとき、相手のATK最大のモンスター1体を破壊する。', can: (g, c) => g.p[1 - c.player].field.length > g.p[c.player].field.length };
// 紅蓮の指揮官(弱すぎ): 他の火モンスターへの強化を+150に
patch.commander.n.aura = 150; patch.commander.text = Object.assign({}, patch.commander.text, { monster: '場にいる限り、自分の他の火モンスターのATKを+150する。', magic: '自分のモンスター全てのATKをこのターン+100する。' });
// ---- 第2弾(60,000局×6回の平均で一貫して強い/弱かった札の効果調整) ----
// 強い札
patch.mirrorjester.monster = { text: '召喚時：相手の手札をランダムに1枚捨てさせる。(同名1ターン1度)', resolve: (g, c) => g.discardRandom(1 - c.player, 1) };   // ドローを外す
patch.rootwarden.n.buff = 50; patch.rootwarden.magic = { text: '自分のモンスター1体のATKを永続+50。' };
patch.wailghost.n.sal = 50; patch.wailghost.n.ex = 3; patch.wailghost.monster = { text: '召喚時：墓地のATK50以下のカード1枚を手札に加える。(同名1ターン1度)' }; patch.wailghost.magic = { text: '自分の墓地のカード3枚を除外し、相手のモンスター1体を破壊する。' };
patch.fairy.n.buff = 50; patch.fairy.magic = { text: '自分のモンスター1体のATKを永続+50。' };
// 弱い札
patch.undertaker.monster = { text: '召喚時：自分の山札の上から2枚を墓地へ送る。その中に墓カードがあれば、カードを2枚ドローする。(同名1ターン1度)', resolve: (g, c) => { const out = g.mill(c.player, c.def.n.mMill); if (out.some((i) => i.def.theme === '墓')) g.draw(c.player, 2); } };
patch.shieldbearer.n.heal = 400; patch.shieldbearer.n.sMax = 600; patch.shieldbearer.monster = { text: '召喚時：自分のHPを400回復する。(同名1ターン1度)' }; patch.shieldbearer.magic = { text: '自分のHPが相手より低いとき、自分のHPを相手と同じになるまで回復する(最大600)。' };
patch.endpriest.n.mMill = 4; patch.endpriest.n.per = 25; patch.endpriest.monster = { text: '召喚時：相手の山札の上から4枚を墓地へ送る。(同名1ターン1度) 相手の山札が20枚より少ないとき、1枚少ないごとにこのカードのATKを+25(最大+300)。' };
patch.vortex.monster = { text: '召喚時：相手に100ダメージ。(同名1ターン1度)', resolve: (g, c) => g.burn(1 - c.player, 100) };
patch.vortex.trap = { text: '相手の召喚後、相手の場が3体以上なら、相手の場のATK200以下のモンスターを全て破壊する。', cond: (g, c) => oppAtk(c) && g.p[1 - c.player].field.length >= 3 && g.p[1 - c.player].field.some((m) => g.atk(m) <= c.def.n.max),
  resolve: (g, c) => { for (const m of g.p[1 - c.player].field.filter((x) => g.atk(x) <= c.def.n.max)) g.destroy(m, 'effect'); } };   // 手札を捨てるコストをなくす
patch.commander.n.buff = 150; patch.commander.magic = { text: '自分のモンスター全てのATKをこのターン+150する。' };
patch.ember.n.per = 75; patch.ember.monster = { text: '自分の墓地の火カード1枚につき、このカードのATKを+75(最大+300)。' };
// ---- 第3弾 ----
patch.returnghost.n.cap = 100; patch.returnghost.monster = { text: '自分の墓地のカードが5枚以上のとき、このカードのATKが墓地の枚数×25上がる(最大+100)。' };
patch.gravekeeper.n.cap = 150; patch.gravekeeper.monster = { text: '場にいる限り、自分の墓地のカード2枚につきこのカードのATK+50(最大+150)。' };
patch.flintboy.n.burn = 50; patch.flintboy.monster = { text: '召喚時：デッキから火カード1枚を手札に加え、相手に50ダメージ。(同名1ターン1度)' };
// デッキ破壊系(勝ち筋の一つとして入れたいが、弱すぎたため枚数を増やす)
patch.voidlibrarian.n.mMill = 4; patch.voidlibrarian.n.sMill = 8; patch.voidlibrarian.n.tMill = 4;
patch.voidlibrarian.monster = { text: '召喚時：相手の山札の上から4枚を墓地へ送る。(同名1ターン1度)' }; patch.voidlibrarian.magic = { text: '相手の山札の上から8枚を墓地へ送る。' }; patch.voidlibrarian.trap = Object.assign({}, patch.voidlibrarian.trap, { text: '相手が効果を発動したとき：相手の山札の上から4枚を墓地へ送る。' });
patch.hourglass.n.thr = 20; patch.hourglass.n.mMill = 3;
patch.hourglass.monster = { text: '場にいる間、相手のターン開始時、相手の山札が20枚以下ならその山札の上から3枚を墓地へ送る。' }; patch.hourglass.magic = { text: '相手の山札が20枚以下のとき、相手の山札の上から8枚を墓地へ送る。' };
patch.endpriest.n.sMill = 6; patch.endpriest.magic = { text: '相手の山札の上から6枚を墓地へ送る。' };
const foe = (g, c) => g.p[1 - c.player].field, own = (g, c) => g.p[c.player].field;
const OV = {
};
const extra = isNode && process.env.V14 ? JSON.parse(process.env.V14) : {};
for (const src of [OV, extra]) for (const id in src) { const o = src[id]; patch[id] = Object.assign({}, patch[id] || { n: {} }); if (o.atk != null) patch[id].atk = o.atk; patch[id].n = Object.assign({}, patch[id].n || {}, o.n || {}); for (const k of ['monster', 'magic', 'trap']) if (o[k]) patch[id][k] = Object.assign({}, patch[id][k] || {}, o[k]); if (o.text) patch[id].text = Object.assign({}, patch[id].text || {}, o.text); }
if (isNode) module.exports = patch; else W3.PATCH_V14 = patch;
})();
