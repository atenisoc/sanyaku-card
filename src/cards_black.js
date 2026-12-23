/* 黄金の覇竜 (v3.0): 水銀の覇竜と対になる。黄金竜1体(エース)が、相手の最弱の召喚から狩り、倒すたびに成長・敵全体を弱体化・連撃する。メインデッキのみ(エクストラなし)。
 * 水銀の覇竜(cards_silver.js)の処理を再利用: soloOath(単騎の誓約)。新規: huntLow(弱者への執着=最低ATKの召喚体にしか攻撃できない)、afterKill(戦闘で相手の召喚体を破壊したあとの効果)。
 *   黄金の侵食: 戦闘で破壊できたとき、相手の場の残りの召喚体すべてのATKを永続-100。
 *   血の成長:   同じとき、自身のATKを永続+50(累計+150まで。基本250なので最大400)。蘇生・再召喚でリセット。
 *   金翼の連撃: 同じとき、1ターンに1回だけ追加攻撃できる(相手の召喚体に対してのみ。直接攻撃には追加攻撃はない)。追加攻撃も最低ATKの召喚体にしか攻撃できない。
 * 仕掛けは封じない・効果破壊耐性もない。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const BK = (i) => !!i.def.bk;
const ACE = (i) => !!i.def.ace;
const BKLOW = (i) => BK(i) && !i.def.ace;
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '黒', bk: true }, o));
const aceOnField = (g, p) => g.p[p].field.some((m) => m.def.ace && !m.ctrl);
const deckHas = (g, p, f) => g.deckHas(p, f), graveHas = (g, p, f) => graveOf(g, p, f).length > 0;
const selfSummon = (g, m, ev) => ev.mon === m;
const foeAny = (g, m) => g.p[1 - m.owner].field.length > 0;

/* ===== エース ===== */
def({ id: 'bkace', name: '黄金の覇竜', atk: 250, ace: true, n: { down: 100, tDown: 200, grow: 50, cap: 150, erode: 100 },
  monster: { kind: 'static', soloOath: true, huntLow: true,
    text: '・自分の他の召喚体は攻撃できない。(攻撃は毎ターン1体まで)\n・相手の場でATKが最も低い召喚体にしか攻撃できない。相手の召喚体がいなければ直接攻撃できる。\n戦闘で相手の召喚体を破壊したとき:\n・相手の残りの召喚体すべてのATKを永続-100する。\n・自分のATKを永続+50する。(累計+150まで)\n・1ターンに1回、もう一度攻撃できる。(召喚体にのみ。直接攻撃の追加はなし)',
    afterKill: (g, m) => {
      const P = m.owner, d = m.def.n;
      let er = 0; for (const t of g.p[1 - P].field.slice()) if (!g.immune(t) && g.atk(t) > 0) { const real = Math.min(d.erode, g.atk(t)); g.addMod(t, -d.erode, true); er += real; } if (er) g.stat('bkErode', P, er);
      const gr = Math.min(d.grow, d.cap - (m.bgrow || 0)); if (gr > 0) { g.addMod(m, gr, true); m.bgrow = (m.bgrow || 0) + gr; g.stat('bkGrow', P, gr); }
      g.stat('bkKill', P);
      if (m.exUsed !== g.turn && g.p[1 - P].field.length > 0) { m.exUsed = g.turn; m.attacked = false; m.attackN = 0; m.exOnly = g.turn; g.stat('bkExtra', P); g.logOn && g.L(`  金翼の連撃: ${m.def.name} がもう一度攻撃できる`); }
    } },
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKを永続-100する。', hint: 'low', target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.down, true) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-200する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tDown, false) } });

/* ===== 下級 8種 ===== */
def({ id: 'bkcub', name: '黄金の幼体', atk: 50, n: {},
  monster: { kind: 'recruit', text: '召喚時：デッキから黄金の覇竜を召喚する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && deckHas(g, m.owner, ACE) }, opt: true, resolve: (g, c) => g.recruit(c.player, ACE) },
  magic: { kind: 'search', text: 'デッキから黄金竜の札1枚を手札に加える。', can: (g, c) => deckHas(g, c.player, BK), resolve: (g, c) => g.search(c.player, BK) },
  trap: { kind: 'revive', trig: 'destroyed', hint: 'card', text: '自分のモンスターが破壊されたとき：自分の墓地の黄金竜の札1枚を手札に加える。', cond: (g, c) => c.ev.player === c.player && graveHas(g, c.player, BK), resolve: (g, c) => { const t = g.pick(c.player, 'card', '回収する札を選択', graveOf(g, c.player, BK)); if (t) g.salvageInst(c.player, t); } } });

def({ id: 'bkapostle', name: '緋翼の使徒', atk: 100, n: {},
  monster: { kind: 'revive', hint: 'card', text: '召喚時：自分の墓地の黄金の覇竜1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && graveHas(g, m.owner, ACE) }, opt: true, target: (g, c) => graveOf(g, c.player, ACE), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  magic: { kind: 'revive', hint: 'card', text: '自分の墓地の黄金竜の札1枚を手札に加える。', can: (g, c) => graveHas(g, c.player, BK), target: (g, c) => graveOf(g, c.player, BK), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：カードを1枚引く。', cond: (g, c) => c.ev.player === c.player && g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); } } });

def({ id: 'bkpriest', name: '黄金の祈祷師', atk: 50, n: {},
  monster: { kind: 'revive', text: '召喚時：自分の場に黄金の覇竜がいなければ、自分の墓地の黄金の覇竜1体を場に出す。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.canSummon(m.owner) && !aceOnField(g, m.owner) && graveHas(g, m.owner, ACE) }, opt: true, resolve: (g, c) => { const m = g.revive(c.player, ACE); if (m) g.stat('aceRevive', c.player); } },
  magic: { kind: 'revive', hint: 'card', text: '自分の墓地の黄金の覇竜1枚を手札に加える。', can: (g, c) => graveHas(g, c.player, ACE), target: (g, c) => graveOf(g, c.player, ACE), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分の黄金の覇竜が破壊されたとき：自分の墓地の黄金竜の下級1体を場に出す。', cond: (g, c) => c.ev.player === c.player && !!c.ev.mon.def.ace && g.canSummon(c.player) && graveHas(g, c.player, BKLOW), resolve: (g, c) => { g.revive(c.player, BKLOW); } } });

def({ id: 'bkguardian', name: '金鱗の守護者', atk: 100, n: {},
  monster: { kind: 'static', hint: 'guard', text: '召喚時：自分の黄金の覇竜1体に、戦闘では破壊されない耐性を1回与える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.p[m.owner].field.some((x) => x.def.ace && !x.ctrl && !(x.bguard > 0)) }, opt: true, resolve: (g, c) => { const l = own(g, c).filter((x) => x.def.ace && !x.ctrl && !(x.bguard > 0)); const t = l.length ? g.pick(c.player, 'guard', '耐性を与える対象を選択', l, { def: c.def, k: 'M' }) : null; if (t) t.bguard = (t.bguard || 0) + 1; } },
  magic: { kind: 'buff', text: '自分のモンスター1体のATKをこのターン+100する。', hint: 'buff', target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, 100, false) },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: (g, c) => oppAtk(c), resolve: (g, c) => { c.ev.negated = true; } } });

def({ id: 'bkeye', name: '緋眼の巫女', atk: 50, n: { dn: 100, down: 200 },
  monster: { kind: 'debuff', hint: 'low', text: '召喚時：相手のATKが最も低いモンスター1体のATKを永続-100する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && foeAny(g, m) }, opt: true, target: (g, c) => { const f = foe(g, c); const mn = Math.min(...f.map((x) => g.atk(x))); return f.filter((x) => g.atk(x) === mn); }, resolve: (g, c) => g.addMod(c.target, -c.def.n.dn, true) },
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKを永続-200する。', hint: 'low', target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.down, true) },
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：その召喚体のATKを永続-200する。', cond: (g, c) => oppAtk(c) && c.ev.mon.onField, resolve: (g, c) => g.addMod(c.ev.mon, -c.def.n.down, true) } });

def({ id: 'bkguide', name: '黄金竜魂の案内人', atk: 0, n: {},
  monster: { kind: 'revive', hint: 'card', text: '自分の黄金の覇竜が破壊されたとき：自分の墓地の黄金の覇竜1枚を手札に加える。(各ターン1回)', on: { DESTROYED: (g, m, ev) => ev.mon.owner === m.owner && !!ev.mon.def.ace && ev.mon.inst.zone === 'grave' && g.limitUsed(m.owner, 'bkguide') < 1 }, target: (g, c) => graveOf(g, c.player, ACE), resolve: (g, c) => { g.limitInc(c.player, 'bkguide'); g.stat('aceBack', c.player); g.salvageInst(c.player, c.target); } },
  magic: { kind: 'search', text: 'デッキから黄金竜の札1枚を手札に加える。', can: (g, c) => deckHas(g, c.player, BK), resolve: (g, c) => g.search(c.player, BK) },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：カードを1枚引く。', cond: (g, c) => c.ev.player === c.player && g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); } } });

def({ id: 'bkherald', name: '黄金の伝令', atk: 50, n: {},
  monster: { kind: 'draw', text: '召喚時：カードを1枚引き、手札1枚を捨てる。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.p[m.owner].deck.length > 0 }, opt: true, resolve: (g, c) => { if (g.draw(c.player, 1)) g.discard(c.player, 1); } },
  magic: { kind: 'search', text: 'デッキから黄金竜の札1枚を手札に加える。', can: (g, c) => deckHas(g, c.player, BK), resolve: (g, c) => g.search(c.player, BK) },
  trap: { kind: 'draw', trig: 'activate', text: '相手が呪文を発動したとき：カードを1枚引く。', cond: (g, c) => c.link.kind === 'magic' && g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); } } });

def({ id: 'bkknight', name: '金翼の騎士', atk: 150, n: { down: 100, big: 150, tDown: 200 },
  monster: { kind: 'debuff', hint: 'low', text: '召喚時：相手のモンスター1体のATKを永続-100する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && foeAny(g, m) }, opt: true, target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.down, true) },
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKを永続-150する。', hint: 'low', target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.big, true) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-200する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tDown, false) } });

W3.BLACK_DEFS = raw; W3.BLACK_MAIN = raw.map((d) => d.id);
})();
