/* 呪契の継承商団 (v2.8): 戦闘で破壊されると、デッキから次の仲間を呼ぶ「継承」と、自分の弱い召喚体と相手の強い召喚体を入れ替える「強制交換」を組み合わせる。
 * 下級8種(ATK0〜150) + エクストラ3種。元の定義には手を入れない(opts.legacy)。
 *
 * 継承(legacy): 召喚体の効果に legacy:true を付けた「自身が戦闘で破壊されたとき」の効果。効果破壊では働かない(ev.reason==='battle')。
 *   効果を使うのは常に「持ち主(元の所有者)」。相手に渡した(強制交換・支配された)召喚体が戦闘で破壊されても、持ち主のデッキから持ち主の場へ仲間を呼ぶ。
 *   エンジン側(collectTriggers)は、支配中の召喚体の効果は止めたまま、legacy:true の自己破壊の効果だけを持ち主側で働かせる。
 *   ループ防止: 継承で呼ぶ・回収する回数は、1ターンに合計5回まで('lgrec')。1回の破壊イベントでは1つの効果が1回だけ働く(エンジンの仕様)。
 * 強制交換: engine.exchange(p, 自分の召喚, 相手の召喚)。永続・所有権は変えない・交換した2体は合成素材にならない。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const LG = (i) => !!i.def.lg && !i.def.extra;           // 継承商団の下級
const atkLe = (n) => (i) => LG(i) && i.def.atk <= n;
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '継', lg: true }, o));
const CAP = 5;
const capLeft = (g, p) => CAP - g.limitUsed(p, 'lgrec');
const lRecruit = (g, p, f) => { if (capLeft(g, p) <= 0) return null; const m = g.recruit(p, f); if (m) { g.limitInc(p, 'lgrec'); g.stat('lgRecruit', p); g.stat('lgRecruitAtk', p, m.def.atk); } return m; };
const lSalvage = (g, p, inst) => { if (capLeft(g, p) <= 0) return false; if (g.salvageInst(p, inst)) { g.limitInc(p, 'lgrec'); return true; } return false; };
/* 継承の発動条件: 自身が戦闘で破壊された(ow=元の所有者)。呼べる枠と対象がいること */
const legacyOn = (flt) => (g, m, ev, ow) => { const p = ow == null ? m.owner : ow; return ev.mon === m && ev.reason === 'battle' && g.canSummon(p) && capLeft(g, p) > 0 && g.deckHas(p, (i) => flt(i) && i.id !== m.def.id); };
const LIGHT = (i) => LG(i) && i.def.ele === 'l', DARK = (i) => LG(i) && i.def.ele === 'd';

/* 強制交換の共通処理 */
const exMine = (g, p) => g.p[p].field.filter((m) => !m.ctrl && !m.def.token);
const exTheirs = (g, p) => g.p[1 - p].field.filter((m) => !m.ctrl && !m.def.token && !g.immune(m));
const exOK = (g, p) => { const a = exMine(g, p), b = exTheirs(g, p); if (!a.length || !b.length) return false; const give = Math.min(...a.map((m) => g.atk(m))); return b.some((m) => g.atk(m) > give); };   // 渡す最弱より強い相手がいるときだけ(損な交換はしない)
const doEx = (g, p, src) => { const b = exTheirs(g, p); if (!b.length) return false; const t = g.pick(p, 'control', '交換で受け取る相手の召喚体を選択', b, { def: src, k: 'M' }); const a = exMine(g, p); if (!t || !a.length) return false; const m = g.pick(p, 'give', '交換で渡す自分の召喚体を選択', a, { def: src, k: 'M' }); return m ? g.exchange(p, m, t) : false; };

/* ===== 下級 8種 ===== */
def({ id: 'lgcub', name: '継承の幼獣', atk: 50, ele: 'n', n: {},
  monster: { kind: 'recruit', legacy: true, text: '【継承】このカードが戦闘で破壊されたとき：デッキからATK100以下の別名の継承商団1体を場に出す。(効果破壊では働かない。相手に渡していても、持ち主が使う。継承は1ターンに合計5回まで)', on: { DESTROYED: legacyOn(atkLe(100)) }, resolve: (g, c) => { lRecruit(g, c.player, (i) => atkLe(100)(i) && i.id !== c.def.id); } },
  magic: { kind: 'search', text: 'デッキからATK100以下の継承商団1枚を手札に加える。', can: (g, c) => g.deckHas(c.player, atkLe(100)), resolve: (g, c) => g.search(c.player, atkLe(100)) },
  trap: { kind: 'recruit', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：デッキからATK100以下の継承商団1体を場に出す。', cond: (g, c) => c.ev.player === c.player && g.canSummon(c.player) && capLeft(g, c.player) > 0 && g.deckHas(c.player, atkLe(100)), resolve: (g, c) => { lRecruit(g, c.player, atkLe(100)); } } });

def({ id: 'lglight', name: '光導の使徒', atk: 100, ele: 'l', n: { down: 100 },
  monster: { kind: 'recruit', legacy: true, text: '【継承】このカードが戦闘で破壊されたとき：デッキから別名の光の継承商団1体を場に出す。', on: { DESTROYED: legacyOn(LIGHT) }, resolve: (g, c) => { lRecruit(g, c.player, (i) => LIGHT(i) && i.id !== c.def.id); } },
  magic: { kind: 'draw', text: 'カードを1枚引く。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.down, false) } });

def({ id: 'lgdark', name: '闇渡りの使徒', atk: 100, ele: 'd', n: { down: 100 },
  monster: { kind: 'recruit', legacy: true, text: '【継承】このカードが戦闘で破壊されたとき：デッキから別名の闇の継承商団1体を場に出す。', on: { DESTROYED: legacyOn(DARK) }, resolve: (g, c) => { lRecruit(g, c.player, (i) => DARK(i) && i.id !== c.def.id); } },
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKを永続-100する。', hint: 'debuff', target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.down, true) },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：カードを1枚引く。', cond: (g, c) => oppAtk(c) && g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); } } });

def({ id: 'lgknight', name: '継承の騎士', atk: 150, ele: 'd', n: { up: 100, down: 200 },
  monster: { kind: 'recruit', legacy: true, text: '【継承】このカードが戦闘で破壊されたとき：デッキから別名のATK150以下の継承商団1体を場に出す。', on: { DESTROYED: legacyOn(atkLe(150)) }, resolve: (g, c) => { lRecruit(g, c.player, (i) => atkLe(150)(i) && i.id !== c.def.id); } },
  magic: { kind: 'buff', text: '自分のモンスター1体のATKをこのターン+100する。', hint: 'buff', target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, c.def.n.up, false) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-200する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.down, false) } });

def({ id: 'lgfairy', name: '迷子の妖精', atk: 0, ele: 'l', n: { up: 50 },
  monster: { kind: 'buff', text: 'このカードが継承などでデッキから特殊召喚されたとき：自分の他のモンスター1体のATKを永続+50する。', hint: 'buff', on: { SUMMON: (g, m, ev) => ev.mon === m && ev.from === 'deck' }, target: (g, c) => own(g, c).filter((x) => x !== c.mon), resolve: (g, c) => g.addMod(c.target, c.def.n.up, true) },
  magic: { kind: 'draw', text: 'カードを1枚引き、手札1枚を捨てる。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => { if (g.draw(c.player, 1)) g.discard(c.player, 1); } },
  trap: { kind: 'heal', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分のHPを100回復する。', cond: (g, c) => c.ev.player === c.player, resolve: (g, c) => g.heal(c.player, 100) } });

def({ id: 'lgjester', name: '交換の道化師', atk: 50, ele: 'd', n: { down: 100 },
  monster: { kind: 'steal', text: '召喚時：自分のモンスター1体と相手のモンスター1体を交換する(永続。持ち主は変わらない)。渡す最弱の自分のモンスターより、ATKが高い相手のモンスターがいるときだけ。', hint: 'control', on: { SUMMON: (g, m, ev) => ev.mon === m && exOK(g, m.owner) }, opt: true, resolve: (g, c) => { doEx(g, c.player, c.def); } },
  magic: { kind: 'steal', text: '自分のモンスター1体と相手のモンスター1体を交換する(永続。持ち主は変わらない)。', can: (g, c) => exOK(g, c.player), resolve: (g, c) => { doEx(g, c.player, c.def); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にし、攻撃してきたモンスターのATKをこのターン-100する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => { c.ev.negated = true; g.addMod(c.ev.attacker, -c.def.n.down, false); } } });

def({ id: 'lgmiko', name: '魂継ぎの巫女', atk: 50, ele: 'l', n: {},
  monster: { kind: 'revive', legacy: true, hint: 'card', text: '【継承】このカードが戦闘で破壊されたとき：自分の墓地の継承商団の下級1枚を手札に加える。', on: { DESTROYED: (g, m, ev, ow) => ev.mon === m && ev.reason === 'battle' && capLeft(g, ow == null ? m.owner : ow) > 0 && graveOf(g, ow == null ? m.owner : ow, (i) => LG(i) && i.id !== m.def.id).length > 0 }, target: (g, c) => graveOf(g, c.player, (i) => LG(i) && i.id !== c.def.id), resolve: (g, c) => { lSalvage(g, c.player, c.target); } },
  magic: { kind: 'revive', hint: 'card', text: '自分の墓地の継承商団1枚を手札に加える。', can: (g, c) => graveOf(g, c.player, LG).length > 0, target: (g, c) => graveOf(g, c.player, LG), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：カードを1枚引く。', cond: (g, c) => c.ev.player === c.player && g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); } } });

def({ id: 'lgguard', name: '輪廻の守護者', atk: 100, ele: 'l', n: { heal: 100 },
  monster: { kind: 'recruit', legacy: true, text: '【継承】このカードが戦闘で破壊されたとき：デッキからATK100以下の別名の継承商団1体を場に出し、自分のHPを100回復する。', on: { DESTROYED: legacyOn(atkLe(100)) }, resolve: (g, c) => { if (lRecruit(g, c.player, (i) => atkLe(100)(i) && i.id !== c.def.id)) g.heal(c.player, c.def.n.heal); } },
  magic: { kind: 'heal', text: '自分のHPを200回復する。', resolve: (g, c) => g.heal(c.player, 200) },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: (g, c) => oppAtk(c), resolve: (g, c) => { c.ev.negated = true; } } });

/* ===== エクストラ 3種 (合成召喚: 継承商団の下級2体) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '継', magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (n, o) => Object.assign({ theme: '継', n, once: true, noReuse: true, atkCap: 400, exclusive: true, cap: 10 }, o || {});
const fuseSummon = (g, m, ev) => ev.mon === m && ev.from === 'extra';

xdef({ id: 'xlgreg', name: '継承王レガシア', atk: 250, extra: X(2), n: {},
  monster: { kind: 'recruit', text: '【合成: 継承商団の下級2体】合成召喚時：デッキから継承商団の下級1体を場に出す。', on: { SUMMON: (g, m, ev) => fuseSummon(g, m, ev) && g.canSummon(m.owner) && capLeft(g, m.owner) > 0 && g.deckHas(m.owner, LG) }, resolve: (g, c) => { lRecruit(g, c.player, LG); } } });

xdef({ id: 'xlgtrans', name: '交換魔王トランザ', atk: 200, extra: X(2), n: {},
  monster: { kind: 'steal', hint: 'control', text: '【合成: 継承商団の下級2体】合成召喚時：自分のモンスター1体と相手のモンスター1体を交換する(永続。持ち主は変わらない)。', on: { SUMMON: (g, m, ev) => fuseSummon(g, m, ev) && exOK(g, m.owner) }, resolve: (g, c) => { doEx(g, c.player, c.def); } } });

xdef({ id: 'xlgeter', name: '輪廻獣エテルナ', atk: 200, extra: X(2), n: { heal: 100 },
  monster: { kind: 'heal', text: '【合成: 継承商団の下級2体】自分のモンスターが戦闘で破壊されたとき：自分のHPを100回復する。(1ターンに1回)', on: { DESTROYED: (g, m, ev) => ev.reason === 'battle' && ev.mon.inst.owner === m.owner && g.limitUsed(m.owner, 'lgeter') < 1 }, resolve: (g, c) => { g.limitInc(c.player, 'lgeter'); g.stat('lgHeal', c.player); g.heal(c.player, c.def.n.heal); } } });

W3.LEGACY_DEFS = raw; W3.LEGACY_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.LEGACY_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
