/* 新効果6種のカード(v1.5): 成長・墓地比例・遺言・連鎖・復讐・共鳴。元の定義には手を入れない(opts.six)。数値は v1.4 のスケール。
 *  成長   : 戦闘で敵を破壊するたびATKが増える(場を離れるとリセット)        → 血を吸う魔剣  (monster.grow / g.battleGrow)
 *  墓地比例: 自分の墓地2枚につきATK+50(最大+200)                            → 墓穴の巨人    (selfBonus)
 *  遺言   : 破壊されたとき味方を強化(戦闘・効果どちらでも)                   → 最後の騎士    (on.DESTROYED)
 *  連鎖   : 同じターンに2枚目の呪文を使ったとき発動(3枚目以降は不発)         → 残響の魔術師  (on.MAGIC: 発動した時点の呪文回数と場の個体で判定)
 *  復讐   : 自分のHPが500以下のとき強化(動的・永続バフにはしない)           → 逆境の狂戦士  (selfBonus / 条件つき呪文・仕掛け)
 *  共鳴   : 自分の場の同テーマの他の召喚体1体ごとにATK+50(最大+200)           → 翠森の女王    (selfBonus) */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const selfDestroyed = (g, m, ev) => ev.mon === m;
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field, opp = (c) => 1 - c.player;
const oppAtk = (c) => c.ev.player !== c.player;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const raw = []; const def = (o) => raw.push(o);
const low = (g, p, n) => g.p[p].hp <= n;

def({ id: 'bloodblade', name: '血を吸う魔剣', theme: '火', atk: 100, n: { gStep: 50, gCap: 200, buff: 100, tBuff: 200 },
  monster: { kind: 'grow', grow: true, text: 'このカードが戦闘で敵を破壊するたび、ATK+50。(最大+200・場を離れると元に戻る)', selfBonus: (g, m) => m.grow || 0 },
  magic: { kind: 'buff', text: '自分のモンスター1体のATKを永続+100する。', hint: 'buff', target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, c.def.n.buff, true) },
  trap: { kind: 'buff', trig: 'attack', text: '相手が自分のモンスターを攻撃した時：その攻撃対象のATKを永続+200。',
    cond: (g, c) => oppAtk(c) && c.ev.target && c.ev.target.owner === c.player && c.ev.target.onField, resolve: (g, c) => g.addMod(c.ev.target, c.def.n.tBuff, true) } });

def({ id: 'gravegiant', name: '墓穴の巨人', theme: '墓', atk: 100, n: { per: 50, step: 2, cap: 200, mill: 4, rMax: 150 },
  monster: { kind: 'static', statKey: 'graveScale', text: '自分の墓地2枚につき、このカードのATK+50。(最大+200)', selfBonus: (g, m) => Math.min(m.def.n.cap, Math.floor(g.p[m.owner].grave.length / m.def.n.step) * m.def.n.per) },
  magic: { kind: 'mill', text: '相手の山札の上から4枚を墓地へ送る。', can: (g, c) => g.p[1 - c.player].deck.length > 0, resolve: (g, c) => g.mill(opp(c), c.def.n.mill) },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の墓地からATK150以下のモンスター1体を蘇生する。',
    cond: (g, c) => c.ev.player === c.player && g.canSummon(c.player) && graveOf(g, c.player, (i) => i.def.atk <= c.def.n.rMax).length > 0,
    resolve: (g, c) => g.revive(c.player, (i) => i.def.atk <= c.def.n.rMax) } });

def({ id: 'lastknight', name: '最後の騎士', theme: '汎', atk: 200, n: { buff: 100 },
  monster: { kind: 'buff', text: '遺言：このカードが破壊されたとき、自分の他のモンスター1体のATKを永続+100する。', on: { DESTROYED: selfDestroyed }, hint: 'buff',
    target: (g, c) => own(g, c).filter((m) => m !== c.mon && m.onField), resolve: (g, c) => { g.stat('death', c.player); g.addMod(c.target, c.def.n.buff, true); } },
  magic: { kind: 'revive', text: '自分の墓地から共通テーマのカード1枚を手札に加える。', hint: 'card',
    target: (g, c) => graveOf(g, c.player, (i) => i.def.theme === '汎'), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：カードを1枚引く。', cond: (g, c) => c.ev.player === c.player, resolve: (g, c) => g.draw(c.player, 1) } });

def({ id: 'echomage', name: '残響の魔術師', theme: '魔', atk: 100, n: { dmg: 100, tDmg: 200 },
  monster: { kind: 'burn', text: '連鎖：自分が同じターンに2枚目の魔法を発動したとき、相手に100ダメージ。(1ターンに1度)', chain2: true, on: { MAGIC: (g, m, ev) => ev.player === m.owner && ev.n === 2 && ev.field.includes(m.uid) }, opt: true,
    resolve: (g, c) => { g.stat('chain', c.player); g.burn(opp(c), c.def.n.dmg); } },
  magic: { kind: 'draw', text: 'カードを1枚引く。', resolve: (g, c) => g.draw(c.player, 1) },
  trap: { kind: 'burn', trig: 'activate', text: '相手が魔法を発動したとき：相手に200ダメージ。',
    cond: (g, c) => c.link && c.link.kind === 'magic' && c.link.owner !== c.player, resolve: (g, c) => g.burn(opp(c), c.def.n.tDmg) } });

def({ id: 'berserker', name: '逆境の狂戦士', theme: '火', atk: 150, n: { hp: 500, bonus: 150, dmgLow: 200, dmgHigh: 100 },
  monster: { kind: 'static', statKey: 'revenge', text: '復讐：自分のHPが500以下のあいだ、このカードのATK+150。', selfBonus: (g, m) => (low(g, m.owner, m.def.n.hp) ? m.def.n.bonus : 0) },
  magic: { kind: 'burn', text: '相手に100ダメージ。自分のHPが500以下なら、代わりに200ダメージ。', resolve: (g, c) => { const lo = low(g, c.player, c.def.n.hp); if (lo) g.stat('revengeUse', c.player); g.burn(opp(c), lo ? c.def.n.dmgLow : c.def.n.dmgHigh); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：自分のHPが500以下なら、その攻撃を無効にする。',
    cond: (g, c) => oppAtk(c) && low(g, c.player, c.def.n.hp), resolve: (g, c) => { g.stat('revengeUse', c.player); c.ev.negated = true; } } });

def({ id: 'greenqueen', name: '翠森の女王', theme: '森', atk: 150, n: { per: 50, cap: 200, sMax: 150, need: 2 },
  monster: { kind: 'static', statKey: 'resonance', text: '共鳴：自分の場の、他の森のモンスター1体につき、このカードのATK+50。(最大+200)',
    selfBonus: (g, m) => Math.min(m.def.n.cap, g.p[m.owner].field.filter((x) => x !== m && x.def.theme === '森').length * m.def.n.per) },
  magic: { kind: 'search', text: 'デッキから森テーマでATK150以下のカードを1枚手札に加える。', can: (g, c) => g.deckHas(c.player, (i) => i.def.theme === '森' && i.def.atk <= c.def.n.sMax),
    resolve: (g, c) => g.search(c.player, (i) => i.def.theme === '森' && i.def.atk <= c.def.n.sMax) },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：自分の場に森のモンスターが2体以上いるなら、カードを1枚引く。',
    cond: (g, c) => oppAtk(c) && own(g, c).filter((x) => x.def.theme === '森').length >= c.def.n.need, resolve: (g, c) => g.draw(c.player, 1) } });

W3.SIX_DEFS = raw; W3.SIX_IDS = raw.map((d) => d.id);
})();
