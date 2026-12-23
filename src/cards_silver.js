/* 水銀の覇竜 (v2.9): 水銀竜1体(エース)を何度も出して、相手の最強の召喚体を倒し、その一撃で敵軍を殲滅する。メインデッキのみ(エクストラなし)。
 * エース(svace, ATK300, 最大3枚)の召喚能力は、engine.js の汎用の仕組みで実現する:
 *   soloOath(単騎の誓約)  エースがいる間、他の召喚体は攻撃できない。エースが複数いても、攻撃できるのは1ターンに1体まで。
 *   hunt(強者への挑戦)    エースは、相手の場で現在ATKが最も高い召喚(同値なら選べる)にしか攻撃できない。相手の場が空ならダイレクトアタック。
 *   static.noTrapOnAttack(竜威の咆哮)  既存の仕組み: このカードの攻撃宣言では、相手の「攻撃時」の仕掛けは発動できない。召喚時・呪文時などの仕掛けは通常どおり。
 *   sweep(殲滅の翼)       エースが戦闘で相手の召喚体を破壊できた(相打ちではない)とき、相手の場の残りの召喚体をすべて効果破壊する。効果耐性・効果破壊耐性は尊重する。追加攻撃はない。
 * エース自身には効果破壊耐性はない。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const SV = (i) => !!i.def.sv;                      // 水銀竜テーマ(エースと下級)
const ACE = (i) => !!i.def.ace;
const SVLOW = (i) => SV(i) && !i.def.ace;
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '銀', sv: true, bHalfDmg: true }, o));
const aceOnField = (g, p) => g.p[p].field.some((m) => m.def.ace && !m.ctrl);
const deckHas = (g, p, f) => g.deckHas(p, f), graveHas = (g, p, f) => graveOf(g, p, f).length > 0;
const selfSummon = (g, m, ev) => ev.mon === m;
const topFoe = (g, c) => { const f = foe(g, c); const mx = f.reduce((q, m) => Math.max(q, g.atk(m)), -1); return f.filter((m) => g.atk(m) === mx); };

/* ===== エース ===== */
def({ id: 'svace', name: '水銀の覇竜', atk: 300, ace: true, n: { down: 100, tDown: 200 },
  monster: { kind: 'static', soloOath: true, hunt: true, static: { noTrapOnAttack: true },
    text: '①自分の他のモンスターは攻撃できない。(エースが複数いても、攻撃できるのは1ターンに1体まで)\n②相手の場でATKが最も高い召喚体にしか攻撃できない。相手の召喚体がいなければ直接攻撃できる。\n③攻撃宣言時、相手は「攻撃時」の仕掛けを発動できない。\n④戦闘で相手の召喚体を破壊したとき(相打ちを除く)、相手の場の残りの召喚体をすべて効果破壊する。\n⑤水銀竜は、召喚体との戦闘で相手に与えるダメージが半分になる。(直接攻撃は満額)',
    sweep: (g, m) => { const O = g.p[1 - m.owner]; let n = 0; for (const t of O.field.slice()) if (g.destroy(t, 'effect')) n++; g.stat('sweeps', m.owner); g.stat('sweepKill', m.owner, n); g.logOn && g.L(`  殲滅の翼: 相手の召喚 ${n}体を効果破壊`); } },
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKを永続-100する。', hint: 'debuff', target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.down, true) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-200する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tDown, false) } });

/* ===== 下級 8種 ===== */
def({ id: 'svcub', name: '水銀竜の幼体', atk: 50, n: {},
  monster: { kind: 'search', text: '召喚時：デッキから水銀の覇竜1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && deckHas(g, m.owner, ACE) }, opt: true, resolve: (g, c) => g.search(c.player, ACE) },
  magic: { kind: 'search', text: 'デッキから水銀竜の札1枚を手札に加える。', can: (g, c) => deckHas(g, c.player, SV), resolve: (g, c) => g.search(c.player, SV) },
  trap: { kind: 'revive', trig: 'destroyed', hint: 'card', text: '自分のモンスターが破壊されたとき：自分の墓地の水銀竜の札1枚を手札に加える。', cond: (g, c) => c.ev.player === c.player && graveHas(g, c.player, SV), resolve: (g, c) => { const t = g.pick(c.player, 'card', '回収する札を選択', graveOf(g, c.player, SV)); if (t) g.salvageInst(c.player, t); } } });

def({ id: 'svapostle', name: '銀鋳の使徒', atk: 100, n: {},
  monster: { kind: 'revive', hint: 'card', text: '召喚時：自分の墓地の水銀の覇竜1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && graveHas(g, m.owner, ACE) }, opt: true, target: (g, c) => graveOf(g, c.player, ACE), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  magic: { kind: 'revive', hint: 'card', text: '自分の墓地の水銀竜の札1枚を手札に加える。', can: (g, c) => graveHas(g, c.player, SV), target: (g, c) => graveOf(g, c.player, SV), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：カードを1枚引く。', cond: (g, c) => c.ev.player === c.player && g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); } } });

def({ id: 'svpriest', name: '銀炉の祈祷師', atk: 50, n: {},
  monster: { kind: 'revive', text: '召喚時：自分の場に水銀の覇竜がいなければ、自分の墓地の水銀の覇竜1体を場に出す。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.canSummon(m.owner) && !aceOnField(g, m.owner) && graveHas(g, m.owner, ACE) }, opt: true, resolve: (g, c) => { const m = g.revive(c.player, ACE); if (m) g.stat('aceRevive', c.player); } },
  magic: { kind: 'revive', hint: 'card', text: '自分の墓地の水銀の覇竜1枚を手札に加える。', can: (g, c) => graveHas(g, c.player, ACE), target: (g, c) => graveOf(g, c.player, ACE), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分の水銀の覇竜が破壊されたとき：自分の墓地の水銀竜の下級1体を場に出す。', cond: (g, c) => c.ev.player === c.player && !!c.ev.mon.def.ace && g.canSummon(c.player) && graveHas(g, c.player, SVLOW), resolve: (g, c) => { g.revive(c.player, SVLOW); } } });

def({ id: 'svguardian', name: '鏡鱗の守護者', atk: 100, n: { up: 100 },
  monster: { kind: 'buff', hint: 'buff', text: '召喚時：自分の水銀の覇竜1体のATKをこのターン+100する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && aceOnField(g, m.owner) }, opt: true, target: (g, c) => own(g, c).filter((m) => m.def.ace), resolve: (g, c) => g.addMod(c.target, c.def.n.up, false) },
  magic: { kind: 'buff', text: '自分のモンスター1体のATKをこのターン+100する。', hint: 'buff', target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, c.def.n.up, false) },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: (g, c) => oppAtk(c), resolve: (g, c) => { c.ev.negated = true; } } });

def({ id: 'sveye', name: '鏡眼の巫女', atk: 50, n: { dn: 100, down: 200 },
  monster: { kind: 'debuff', hint: 'debuff', text: '召喚時：相手のATKが最も高いモンスター1体のATKを永続-100する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.p[1 - m.owner].field.length > 0 }, opt: true, target: (g, c) => topFoe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.dn, true) },
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKを永続-200する。', hint: 'debuff', target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.down, true) },
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：その召喚体のATKを永続-200する。', cond: (g, c) => oppAtk(c) && c.ev.mon.onField, resolve: (g, c) => g.addMod(c.ev.mon, -c.def.n.down, true) } });

def({ id: 'svguide', name: '銀影の案内人', atk: 0, n: {},
  monster: { kind: 'revive', hint: 'card', text: '自分の水銀の覇竜が破壊されたとき：自分の墓地の水銀の覇竜1枚を手札に加える。(各ターン1回)', on: { DESTROYED: (g, m, ev) => ev.mon.owner === m.owner && !!ev.mon.def.ace && ev.mon.inst.zone === 'grave' && g.limitUsed(m.owner, 'svguide') < 1 }, target: (g, c) => graveOf(g, c.player, (i) => i.def.ace), resolve: (g, c) => { g.limitInc(c.player, 'svguide'); g.stat('aceBack', c.player); g.salvageInst(c.player, c.target); } },
  magic: { kind: 'search', text: 'デッキから水銀竜の札1枚を手札に加える。', can: (g, c) => deckHas(g, c.player, SV), resolve: (g, c) => g.search(c.player, SV) },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：カードを1枚引く。', cond: (g, c) => c.ev.player === c.player && g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); } } });

def({ id: 'svherald', name: '銀光の伝令', atk: 50, n: {},
  monster: { kind: 'draw', text: '召喚時：カードを1枚引き、手札1枚を捨てる。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.p[m.owner].deck.length > 0 }, opt: true, resolve: (g, c) => { if (g.draw(c.player, 1)) g.discard(c.player, 1); } },
  magic: { kind: 'draw', text: 'カードを1枚引く。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); } },
  trap: { kind: 'draw', trig: 'activate', text: '相手が呪文を発動したとき：カードを1枚引く。', cond: (g, c) => c.link.kind === 'magic' && g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); } } });

def({ id: 'svknight', name: '銀翼の騎士', atk: 150, n: { down: 100, tDown: 200, max: 150 },
  monster: { kind: 'debuff', hint: 'debuff', text: '召喚時：相手のモンスター1体のATKを永続-100する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.p[1 - m.owner].field.length > 0 }, opt: true, target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.down, true) },
  magic: { kind: 'destroy', text: '相手のATK150以下のモンスター1体を破壊する。', hint: 'debuff', target: (g, c) => foe(g, c).filter((m) => g.atk(m) <= c.def.n.max), resolve: (g, c) => { g.destroy(c.target, 'effect'); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-200する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tDown, false) } });

W3.SILVER_DEFS = raw; W3.SILVER_MAIN = raw.map((d) => d.id);
})();
