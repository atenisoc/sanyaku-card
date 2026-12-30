/* 神を超える写身 (コピーキャット) (v3.2): 自分の強さは持たない。戦闘のとき、相手の現在ATK+10になって倒す、対大型エースのデッキ。
 * エース(ccace, ATK0, 最大3枚) + 下級8種 + エクストラ5種。元の定義には手を入れない(opts.copycat)。
 * 超越模倣(engine.mimicAtk): 戦闘の計算のときだけ、自身のATKが戦闘相手の現在ATK+10になる(攻撃するときも、攻撃されるときも)。コピーするのはATKだけ。永続の強化ではなく、戦闘が終われば元のATK。
 *   戦闘破壊耐性・効果耐性は通常どおり有効。ダイレクトアタックは基本ATK0のまま。ATK上限400は無視(計算だけ)。
 * 2026-12-29: エース(ccace)だけ方式を変更。場に出たとき、相手の場で最も高いATK+10で固定(mimic.def='snap'・engine.summon)。写した相手の絵で表示(m.mimicOf)。エクストラの2枚(min/solo)は従来の戦闘時+10のまま。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const CC = (i) => !!i.def.cc;
const ACE = (i) => !!i.def.ace;
const CCLOW = (i) => CC(i) && !i.def.extra && !i.def.ace;
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '写', cc: true }, o));
const deckHas = (g, p, f) => g.deckHas(p, f), graveHas = (g, p, f) => graveOf(g, p, f).length > 0;
const selfSummon = (g, m, ev) => ev.mon === m;
const bigFoe = (g, p, min) => g.p[1 - p].field.some((m) => g.atk(m) >= (min || 300));
const maxFoe = (g, p) => g.p[1 - p].field.reduce((q, m) => Math.max(q, g.atk(m)), 0);
const aceOnField = (g, p) => g.p[p].field.some((m) => m.def.ace && !m.ctrl);
const salv = (g, c) => g.salvageInst(c.player, c.target);

/* ===== エース ===== */
def({ id: 'ccace', name: '神を超える写身', atk: 0, ace: true, n: { down: 50, tDown: 100 },
  monster: { kind: 'static', mimic: { def: 'snap' },   // 2026-12-29 戦闘のたびに相手+10(受けでも勝つ)が強すぎたため、「場に出たときの相手の最高ATK+10で固定」へ
    text: '【超越模倣】このカードが場に出たとき、相手の場でATKが最も高い召喚体のATK+10が、このカードのATKになる。(その時点の値で固定。あとから出た、より強い相手には負ける。相手の場が空なら10)\n(ATKだけを写す。効果や耐性は写さない。墓地から戻ったときは、そのときの相手で決まり直す)' },
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKを永続-50する。', hint: 'debuff', target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.down, true) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tDown, false) } });

/* ===== 下級 8種 ===== */
def({ id: 'ccdrop', name: '微小写液', atk: 0, n: {},
  monster: { kind: 'search', text: '召喚時：デッキから神を超える写身1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && deckHas(g, m.owner, ACE) }, opt: true, resolve: (g, c) => g.search(c.player, ACE) },
  magic: { kind: 'search', text: 'デッキから写身の札1枚を手札に加える。', can: (g, c) => deckHas(g, c.player, CC), resolve: (g, c) => g.search(c.player, CC) },
  trap: { kind: 'revive', trig: 'destroyed', hint: 'card', text: '自分のモンスターが破壊されたとき：自分の墓地の写身の札1枚を手札に加える。', cond: (g, c) => c.ev.player === c.player && graveHas(g, c.player, CC), resolve: (g, c) => { const t = g.pick(c.player, 'card', '回収する札を選択', graveOf(g, c.player, CC)); if (t) g.salvageInst(c.player, t); } } });

def({ id: 'ccshadow', name: '輪郭なき模倣者', atk: 0, n: { cap: 200 },
  monster: { kind: 'buff', text: '召喚時：相手の最高ATKの半分(最大200)だけ、このカードのATKをこのターン上げる。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.p[1 - m.owner].field.length > 0 }, opt: true, resolve: (g, c) => { const v = Math.min(c.def.n.cap, Math.floor(maxFoe(g, c.player) / 100) * 50); if (v > 0) g.addMod(c.mon, v, false); } },
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKを永続-50する。', hint: 'debuff', target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -50, true) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -100, false) } });

def({ id: 'ccculture', name: '鏡面培養体', atk: 50, n: {},
  monster: { kind: 'revive', hint: 'card', text: '召喚時：自分の墓地の神を超える写身1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && graveHas(g, m.owner, ACE) }, opt: true, target: (g, c) => graveOf(g, c.player, ACE), resolve: salv },
  magic: { kind: 'revive', text: '自分の墓地の神を超える写身1体を場に出す。', can: (g, c) => g.canSummon(c.player) && graveHas(g, c.player, ACE), resolve: (g, c) => { const m = g.revive(c.player, ACE); if (m) g.stat('aceRevive', c.player); } },
  trap: { kind: 'revive', trig: 'destroyed', hint: 'card', text: '自分の神を超える写身が破壊されたとき：自分の墓地の神を超える写身1枚を手札に加える。', cond: (g, c) => c.ev.player === c.player && !!c.ev.mon.def.ace && graveHas(g, c.player, ACE), resolve: (g, c) => { const t = g.pick(c.player, 'card', '回収する札を選択', graveOf(g, c.player, ACE)); if (t) g.salvageInst(c.player, t); } } });

def({ id: 'ccsilver', name: '流銀の案内体', atk: 0, n: {},
  monster: { kind: 'revive', hint: 'card', text: '召喚時：自分の墓地の写身の札1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && graveHas(g, m.owner, (i) => CC(i) && i.id !== m.def.id) }, opt: true, target: (g, c) => graveOf(g, c.player, (i) => CC(i) && i.id !== c.def.id), resolve: salv },
  magic: { kind: 'draw', text: 'カードを1枚引き、手札1枚を捨てる。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => { if (g.draw(c.player, 1)) g.discard(c.player, 1); } },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：カードを1枚引く。', cond: (g, c) => oppAtk(c) && g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); } } });

def({ id: 'ccvat', name: '擬態槽の管理者', atk: 50, n: {},
  monster: { kind: 'search', text: '召喚時：デッキから神を超える写身1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && deckHas(g, m.owner, ACE) }, opt: true, resolve: (g, c) => g.search(c.player, ACE) },
  magic: { kind: 'recruit', text: 'デッキからATK0の写身の下級1体を場に出す。', can: (g, c) => g.canSummon(c.player) && deckHas(g, c.player, (i) => CCLOW(i) && i.def.atk === 0), resolve: (g, c) => { g.recruit(c.player, (i) => CCLOW(i) && i.def.atk === 0); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -100, false) } });

def({ id: 'ccmembrane', name: '反射膜の守護体', atk: 100, n: { down: 100 },
  monster: { kind: 'debuff', hint: 'debuff', text: '召喚時：相手のATKが最も高いモンスター1体のATKを永続-50する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.p[1 - m.owner].field.length > 0 }, opt: true, target: (g, c) => { const mx = maxFoe(g, c.player); return foe(g, c).filter((m) => g.atk(m) === mx); }, resolve: (g, c) => g.addMod(c.target, -50, true) },
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKを永続-100する。', hint: 'debuff', target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.down, true) },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: (g, c) => oppAtk(c), resolve: (g, c) => { c.ev.negated = true; } } });

def({ id: 'ccremnant', name: '残滓回収体', atk: 0, n: {},
  monster: { kind: 'revive', hint: 'card', text: '自分の神を超える写身が破壊されたとき：自分の墓地の神を超える写身1枚を手札に加える。(各ターン1回)', on: { DESTROYED: (g, m, ev) => ev.mon.owner === m.owner && !!ev.mon.def.ace && ev.mon.inst.zone === 'grave' && g.limitUsed(m.owner, 'ccrem') < 1 }, target: (g, c) => graveOf(g, c.player, ACE), resolve: (g, c) => { g.limitInc(c.player, 'ccrem'); g.stat('aceBack', c.player); g.salvageInst(c.player, c.target); } },
  magic: { kind: 'revive', text: '自分の場に神を超える写身がいなければ、自分の墓地の神を超える写身1体を場に出す。', can: (g, c) => g.canSummon(c.player) && !aceOnField(g, c.player) && graveHas(g, c.player, ACE), resolve: (g, c) => { const m = g.revive(c.player, ACE); if (m) g.stat('aceRevive', c.player); } },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：カードを1枚引く。', cond: (g, c) => c.ev.player === c.player && g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); } } });

def({ id: 'ccobserver', name: '流形の観測者', atk: 50, n: {},
  monster: { kind: 'draw', text: '召喚時：相手の場にATK300以上のモンスターがいるなら、カードを1枚引く。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && bigFoe(g, m.owner) && g.p[m.owner].deck.length > 0 }, opt: true, resolve: (g, c) => { g.draw(c.player, 1); } },
  magic: { kind: 'draw', text: '相手の場にATK300以上のモンスターがいるとき：カードを1枚引く。', can: (g, c) => bigFoe(g, c.player) && g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); } },
  trap: { kind: 'draw', trig: 'summon', text: '相手がATK300以上のモンスターを召喚したとき：カードを1枚引く。', cond: (g, c) => oppAtk(c) && g.atk(c.ev.mon) >= 300 && g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); } } });

/* ===== エクストラ 5種 (合成: 写身の下級2体) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '写', cc: true, magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (n, o) => Object.assign({ theme: '写', n, once: true, noReuse: true, atkCap: 400, exclusive: true, cap: 10 }, o || {});
const fuse = (g, m, ev) => ev.mon === m && ev.from === 'extra';

xdef({ id: 'xccportrait', name: '偽神の肖像', atk: 0, extra: X(2), n: {},
  monster: { kind: 'static', mimic: { min: 300 }, text: '【合成: 写身の下級2体】このカードが、ATK300以上の相手の召喚体と戦闘するとき、戦闘の計算のときだけ、このカードのATKが戦闘相手の現在ATK+10になる。' } });
xdef({ id: 'xccmimic', name: '万象の模倣者', atk: 50, extra: X(2), n: { down: 100 },
  monster: { kind: 'debuff', hint: 'debuff', text: '【合成: 写身の下級2体】合成召喚時：相手のATKが最も高いモンスター1体のATKを永続-100する。', on: { SUMMON: (g, m, ev) => fuse(g, m, ev) && g.p[1 - m.owner].field.length > 0 }, target: (g, c) => { const mx = maxFoe(g, c.player); return foe(g, c).filter((m) => g.atk(m) === mx); }, resolve: (g, c) => g.addMod(c.target, -c.def.n.down, true) } });
xdef({ id: 'xccrebel', name: '鏡界の反逆者', atk: 100, extra: X(2), n: { cap: 300 },
  monster: { kind: 'grow', statKey: 'ccrebel', text: '【合成: 写身の下級2体】相手のモンスターの中で、強化されて元のATKより上がっているものの上昇分(最大の1体分、最大+300)だけ、このカードのATKが上がる。', selfBonus: (g, m) => { if (m.__rb) return 0; m.__rb = true; try { return Math.min(m.def.n.cap, g.p[1 - m.owner].field.reduce((q, x) => Math.max(q, g.atk(x) - x.def.atk), 0)); } finally { m.__rb = false; } } } });   // 相互参照(相手のATKが自分のATKを参照する札)での無限ループを防ぐ
xdef({ id: 'xccforger', name: '千貌の贋作者', atk: 50, extra: X(2), n: { per: 50, cap: 250 },
  monster: { kind: 'grow', statKey: 'ccforger', text: '【合成: 写身の下級2体】相手のモンスター1体につき、このカードのATK+50する。(最大+250)', selfBonus: (g, m) => Math.min(m.def.n.cap, g.p[1 - m.owner].field.length * m.def.n.per) } });
xdef({ id: 'xccgod', name: '終末の写神', atk: 100, extra: X(2), n: {},
  monster: { kind: 'static', mimic: { solo: true }, text: '【合成: 写身の下級2体】相手の場のモンスターが1体だけのとき、そのモンスターと戦闘するなら、戦闘の計算のときだけ、このカードのATKが戦闘相手の現在ATK+10になる。' } });

W3.COPYCAT_DEFS = raw; W3.COPYCAT_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.COPYCAT_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
