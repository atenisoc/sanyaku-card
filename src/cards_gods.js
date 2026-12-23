/* 三神竜 (v2.2に同梱): 使徒9種 + 神竜3種(ハイランダー)。既存カードの定義には手を入れない(opts.wheel と一緒に組み込む)。
 * コンセプト: 使徒はATK0〜100でとても弱い。使徒3体を捧げる「神降臨」で、手札の神竜1体を場に出す(1ターンに1回)。
 * 実装: 機竜(v1.7)の合成召喚の仕組みを再利用。神竜は def.god = {theme:'神', n:3, maxAtk:100, once:true} を持ち、
 *   手札にある間だけ「合成召喚」と同じ画面(神降臨)で出せる。召喚・呪文・仕掛けとしては使えない。素材は破壊ではなくコストとして墓地へ送る。
 *   エンジン追加: 神竜は手札からでないと場に出ない(蘇生・リクルート不可) / 戦闘破壊を防ぐ回数 n.bguard / 山札の神竜は同名1枚まで(validateDeck)。
 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const selfSummon = (g, m, ev) => ev.mon === m;
const isG = (i) => i.def.theme === '神';
const LOW = (i) => isG(i) && !i.def.god && i.def.atk <= 100;
const lowsOnField = (g, p) => g.p[p].field.filter((m) => isG(m) && !m.def.god);
const godInHand = (g, p) => g.p[p].hand.some((i) => i.def.god);
const myLowDestroyed = (g, m, ev) => ev.mon.owner === m.owner && ev.mon !== m && !ev.mon.def.god && isG(ev.mon);
const loot = (g, p) => { g.draw(p, 1); g.discard(p, 1); };
const raw = []; const def = (o) => raw.push(o);
const graveLows = (g, p) => g.p[p].grave.filter(LOW).length;
const SB = { per: 25, cap: 100 };   // 捧げた使徒が神竜の力になる: 墓地の使徒1体につきATK+25(最大+100)
const godBonus = (g, m) => Math.min(SB.cap, SB.per * graveLows(g, m.owner));

// ---- 使徒 ----
def({ id: 'gmiko', name: '天啓の巫女', theme: '神', atk: 0, n: {},
  monster: { kind: 'search', text: '召喚時：自分の山札から神竜1枚を手札に加える。', on: { SUMMON: selfSummon }, resolve: (g, c) => { g.search(c.player, (i) => i.def.god); } },
  magic: { kind: 'draw', text: 'カードを1枚引き、1枚捨てる。', resolve: (g, c) => loot(g, c.player) },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：カードを1枚引き、1枚捨てる。', cond: (g, c) => oppAtk(c), resolve: (g, c) => loot(g, c.player) } });

def({ id: 'galtar', name: '祭壇の奉仕者', theme: '神', atk: 50, n: { mx: 50, tmx: 100, smx: 0 },
  monster: { kind: 'recruit', text: '召喚時：自分の手札に神竜がいるなら、自分の山札からATK0の使徒1体を場に出す。(神降臨の素材を揃える)', on: { SUMMON: (g, m, ev) => ev.mon === m && godInHand(g, m.owner) }, resolve: (g, c) => { g.recruit(c.player, (i) => LOW(i) && i.def.atk <= c.def.n.smx); } },
  magic: { kind: 'search', text: '自分の場の使徒が3体未満のとき、自分の山札からATK100以下の使徒1体を手札に加える。(神降臨の素材が足りないとき)', can: (g, c) => lowsOnField(g, c.player).length < 3 && g.deckCands(c.player, LOW).length > 0, resolve: (g, c) => { g.search(c.player, LOW); } },
  trap: { kind: 'recruit', trig: 'destroyed', text: '自分の使徒が破壊されたとき：自分の山札からATK50以下の使徒1体を場に出す。', cond: (g, c) => c.ev.mon.owner === c.player && isG(c.ev.mon) && !c.ev.mon.def.god && g.canSummon(c.player) && g.deckCands(c.player, (i) => LOW(i) && i.def.atk <= c.def.n.mx).length > 0,
    resolve: (g, c) => { g.recruit(c.player, (i) => LOW(i) && i.def.atk <= c.def.n.mx); } } });

def({ id: 'gpuppet', name: '供犠の人形', theme: '神', atk: 0, n: {},
  monster: { kind: 'salvage', text: '召喚時：自分の墓地のATK100以下の使徒1体を手札に加える。', on: { SUMMON: selfSummon }, target: (g, c) => g.deckLikeGrave(c.player, LOW), hint: 'card', resolve: (g, c) => { g.salvageInst(c.player, c.target); } },
  magic: { kind: 'revive', text: '自分の墓地のATK100以下の使徒1体を場に出す。', hint: 'card', can: (g, c) => g.canSummon(c.player), target: (g, c) => g.deckLikeGrave(c.player, LOW), resolve: (g, c) => { g.reviveInst(c.player, c.target); } },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分の召喚体が破壊されたとき：自分の墓地のATK100以下の使徒1体を場に出す。', hint: 'card', cond: (g, c) => c.ev.mon.owner === c.player && g.canSummon(c.player), target: (g, c) => g.deckLikeGrave(c.player, LOW), resolve: (g, c) => { g.reviveInst(c.player, c.target); } } });

def({ id: 'gguard', name: '神域の守り手', theme: '神', atk: 100, n: { up: 100, tup: 200 },
  monster: { kind: 'buff', hint: 'buff', text: '召喚時：自分の場の他の使徒1体のATKを永続+100する。', on: { SUMMON: selfSummon }, target: (g, c) => lowsOnField(g, c.player).filter((m) => m !== c.mon), resolve: (g, c) => g.addMod(c.target, c.def.n.up, true) },
  magic: { kind: 'guard', hint: 'buff', text: '自分の場の使徒1体に、効果による破壊を1回防ぐ耐性を与える。', target: (g, c) => lowsOnField(g, c.player), resolve: (g, c) => { c.target.guard = Math.max(c.target.guard || 0, 1); } },
  trap: { kind: 'buff', trig: 'attack', text: '相手の攻撃宣言時：その攻撃対象の自分の使徒のATKを永続+200する。', cond: (g, c) => oppAtk(c) && c.ev.target && c.ev.target.owner === c.player && isG(c.ev.target) && c.ev.target.onField, resolve: (g, c) => g.addMod(c.ev.target, c.def.n.tup, true) } });

def({ id: 'gscribe', name: '祈りの書記', theme: '神', atk: 50, n: {},
  monster: { kind: 'draw', text: '召喚時：カードを1枚引き、1枚捨てる。', on: { SUMMON: selfSummon }, resolve: (g, c) => loot(g, c.player) },
  magic: { kind: 'draw', text: 'カードを1枚引く。', resolve: (g, c) => { g.draw(c.player, 1); } },
  trap: { kind: 'draw', trig: 'activate', text: '相手が魔法を発動したとき：カードを1枚引く。', cond: (g, c) => c.link.kind === 'magic', resolve: (g, c) => { g.draw(c.player, 1); } } });

def({ id: 'gstar', name: '星読みの巫官', theme: '神', atk: 50, n: { heal: 100 },
  monster: { kind: 'heal', text: '召喚時：自分の手札に神竜がいるなら、HPを100回復する。', on: { SUMMON: (g, m, ev) => ev.mon === m && godInHand(g, m.owner) }, resolve: (g, c) => { g.heal(c.player, c.def.n.heal); } },
  magic: { kind: 'draw', text: '自分の手札に神竜がいなければ、カードを1枚引く。いればHPを100回復する。', resolve: (g, c) => { if (godInHand(g, c.player)) g.heal(c.player, c.def.n.heal); else g.draw(c.player, 1); } },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分の召喚体が破壊されたとき：カードを1枚引く。', cond: (g, c) => c.ev.mon.owner === c.player, resolve: (g, c) => { g.draw(c.player, 1); } } });

def({ id: 'goracle', name: '神託の衛士', theme: '神', atk: 100, n: { down: 100, kill: 150, tdown: 200 },
  monster: { kind: 'debuff', hint: 'debuff', text: '召喚時：相手の召喚体1体のATKを永続-100する。', on: { SUMMON: selfSummon }, target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.down, true) },
  magic: { kind: 'removal', hint: 'kill', text: '相手のATK150以下の召喚体1体を破壊する。', target: (g, c) => foe(g, c).filter((m) => g.atk(m) <= c.def.n.kill), resolve: (g, c) => { g.destroy(c.target, 'effect'); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKを-200する。', cond: (g, c) => oppAtk(c) && c.ev.attacker && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tdown, false) } });

def({ id: 'gsummoner', name: '降神の祭司', theme: '神', atk: 50, n: { need: 2 },
  monster: { kind: 'draw', text: '召喚時：自分の場に使徒が3体以上いるなら、カードを1枚引く。', on: { SUMMON: (g, m, ev) => ev.mon === m && lowsOnField(g, m.owner).length >= 3 }, resolve: (g, c) => { g.draw(c.player, 1); } },
  magic: { kind: 'search', text: '自分の場に使徒が2体以上いて、手札に神竜がいなければ、山札から神竜1枚を手札に加える。', can: (g, c) => lowsOnField(g, c.player).length >= c.def.n.need && !godInHand(g, c.player) && g.deckCands(c.player, (i) => i.def.god).length > 0, resolve: (g, c) => { g.search(c.player, (i) => i.def.god); } },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：自分の場に使徒が2体以上いるなら、カードを1枚引く。', cond: (g, c) => oppAtk(c) && lowsOnField(g, c.player).length >= c.def.n.need, resolve: (g, c) => { g.draw(c.player, 1); } } });

def({ id: 'goffering', name: '供物の案内者', theme: '神', atk: 0, n: { mx: 50 },
  monster: { kind: 'revive', hint: 'card', text: '召喚時：自分の場の使徒が他に2体以下なら、自分の墓地のATK50以下の使徒1体を場に出す。(神降臨の素材を補う)', on: { SUMMON: (g, m, ev) => ev.mon === m && lowsOnField(g, m.owner).length <= 3 }, target: (g, c) => (g.canSummon(c.player) ? g.deckLikeGrave(c.player, (i) => LOW(i) && i.def.atk <= c.def.n.mx) : []), resolve: (g, c) => { g.reviveInst(c.player, c.target); } },
  magic: { kind: 'salvage', text: '自分の墓地の使徒1体を手札に加える。', hint: 'card', target: (g, c) => g.deckLikeGrave(c.player, LOW), resolve: (g, c) => { g.salvageInst(c.player, c.target); } },
  trap: { kind: 'recruit', trig: 'destroyed', text: '自分の召喚体が破壊されたとき：自分の山札からATK50以下の使徒1体を場に出す。', cond: (g, c) => c.ev.mon.owner === c.player && g.canSummon(c.player) && g.deckCands(c.player, (i) => LOW(i) && i.def.atk <= c.def.n.mx).length > 0, resolve: (g, c) => { g.recruit(c.player, (i) => LOW(i) && i.def.atk <= c.def.n.mx); } } });

// ---- 神竜(ハイランダー・手札から神降臨) ----
const GOD = { theme: '神', n: 3, maxAtk: 100, once: true };
const godDef = (o) => def(Object.assign({ theme: '神', god: GOD }, o));

godDef({ id: 'gastrazel', name: '天穹神竜アストラゼル', atk: 400, n: { down: 100, tdown: 100, cap: 2, guard: 2 },
  monster: { kind: 'debuff', statKey: 'gAstra', selfBonus: godBonus,
    text: '【神降臨: 手札から出す。場の使徒3体を捧げる】降臨時：相手の召喚体すべてのATKを永続-100し、カードを1枚引く。　場にいる間、相手が召喚するたび、その召喚体のATKを永続-100する。(1ターンに2回まで)　効果による破壊を2回まで防ぐ。　自分の墓地の使徒1体につき、このカードのATK+25。(最大+100)',
    on: { SUMMON: (g, m, ev) => ev.mon === m || (ev.mon.owner !== m.owner && ev.mon.onField && g.limitUsed(m.owner, 'gastra') < m.def.n.cap) },
    resolve: (g, c) => { if (c.ev.mon === c.mon) { for (const m of foe(g, c).slice()) g.addMod(m, -c.def.n.down, true); g.draw(c.player, 1); } else { if (c.ev.mon.onField) { g.addMod(c.ev.mon, -c.def.n.tdown, true); g.limitInc(c.player, 'gastra'); } } } } });

godDef({ id: 'gleviathanos', name: '深淵神竜レヴィアノス', atk: 375, n: { draw: 2, bguard: 2 },
  monster: { kind: 'draw', statKey: 'gLevi', selfBonus: godBonus,
    text: '【神降臨: 手札から出す。場の使徒3体を捧げる】降臨時：カードを2枚引く。　場にいる間、自分の使徒が破壊されるたび、カードを1枚引く。(1ターンに1回)　戦闘による破壊を2回まで防ぐ。　自分の墓地の使徒1体につき、このカードのATK+25。(最大+100)',
    on: { SUMMON: selfSummon, DESTROYED: myLowDestroyed }, opt: false,
    resolve: (g, c) => { if (c.ev.type === 'SUMMON') g.draw(c.player, c.def.n.draw); else if (g.limitUsed(c.player, 'glevi') < 1) { g.limitInc(c.player, 'glevi'); g.draw(c.player, 1); } } } });

godDef({ id: 'ggeiselk', name: '地殻神竜ガイゼルク', atk: 425, n: { bguard: 2 },
  monster: { kind: 'removal', hint: 'kill', statKey: 'gGeis', selfBonus: godBonus, static: { noTrapOnAttack: true },
    text: '【神降臨: 手札から出す。場の使徒3体を捧げる】降臨時：相手の召喚体1体を破壊し、カードを1枚引く。　このカードが攻撃を宣言したとき、相手は仕掛けを発動できない。　戦闘による破壊を2回まで防ぐ。　自分の墓地の使徒1体につき、このカードのATK+25。(最大+100)',
    on: { SUMMON: selfSummon }, target: (g, c) => foe(g, c), resolve: (g, c) => { g.destroy(c.target, 'effect'); g.draw(c.player, 1); } } });

// 神竜の呪文・仕掛け用途: なし(神降臨専用。エクストラの札と同じ扱い)
const NO_MAGIC = { kind: 'none', text: '(神竜は神降臨専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(神竜は神降臨専用)', cond: () => false, resolve: () => {} };
for (const d of raw) if (d.god) { d.magic = NO_MAGIC; d.trap = NO_TRAP; }

W3.GODS_DEFS = raw; W3.GODS_IDS = raw.map((d) => d.id); W3.GODS_LOW = raw.filter((d) => !d.god).map((d) => d.id); W3.GODS_GODS = raw.filter((d) => d.god).map((d) => d.id);
})();
