/* 換装機竜「黒鋼の換装竜」 v3.30(プレビュー): 大型の機械竜が、装甲と武装(換装ユニット)を取り替えて、別の戦闘形態になる。
 * 新しい仕組みは足さない。「素体(黒鋼暴竜レグノス) + 換装ユニット → エクストラの換装形態」は、既存の合成召喚(extra.need)だけで作る。
 *  - 換装形態はそれぞれ別のカードID・名前・絵を持つ。素体1体+対応するユニット1体を素材にする(n:2, need:[素体, ユニット])。
 *  - 形態: 強襲(2回攻撃) / 斬撃(相手を弱体化して先制の打点) / 重砲(条件付き破壊+小ダメージ) / 要塞(耐性+回復)。
 *  - 最終形態「黒鋼皇竜ヴァルザード」: 素体+異なる2体(LP500を払う)。ATK350(換装形態の上限と同じ)。
 *  - 合成体は素材にできない(noReuse)・1ターンに1回(once)・ATK上限400(atkCap)。機竜テーマとは素材も効果も共有しない。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field, opp = (c) => 1 - c.player;
const oppAtk = (c) => c.ev.player !== c.player;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '換', n: {} }, o));
const BASE = (i) => i.id === 'cvbase';
const UNIT = (i) => /^cv(assault|blade|cannon|fort)$/.test(i.id);
const PARTS = (i) => BASE(i) || UNIT(i);                                     // 素体・ユニット(手札・山札・墓地の札)
const selfSummon = (g, m, ev) => ev.mon === m;
const fuseSummon = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const atkDown = (n) => ({ kind: 'debuff', trig: 'attack', text: `相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-${n}する。`, cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -n, false) });
const negAtk = () => ({ kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: (g, c) => oppAtk(c), resolve: (g, c) => { c.ev.negated = true; } });
const drawT = () => ({ kind: 'draw', trig: 'summon', text: '相手の召喚時：カードを1枚引く。', cond: (g, c) => oppAtk(c) && g.p[c.player].deck.length > 0, resolve: (g, c) => g.draw(c.player, 1) });
const buffMagic = (n) => ({ kind: 'buff', text: `自分のモンスター1体のATKをこのターン+${n}する。`, hint: 'buff', can: (g, c) => own(g, c).length > 0, target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, n, false) });

/* ================= メインデッキ: 素体 ================= */
def({ id: 'cvbase', name: '黒鋼暴竜レグノス', atk: 150,
  monster: { kind: 'none', text: '効果はない。換装形態の素材になる、基準の機械竜。' },
  magic: { kind: 'search', text: 'デッキから換装ユニット1枚を手札に加える。(1ターンに1度)', can: (g, c) => g.deckHas(c.player, UNIT) && g.limitUsed(c.player, 'cvbaseS') < 1, resolve: (g, c) => { g.limitInc(c.player, 'cvbaseS'); g.search(c.player, UNIT); } },
  trap: atkDown(200) });

/* ================= メインデッキ: 換装ユニット4種(素材にもなり、単体でも役割がある) ================= */
def({ id: 'cvassault', name: '強襲ユニット', atk: 100, n: {},
  monster: { kind: 'buff', text: '召喚時：自分のモンスター1体のATKをこのターン+150する。(同名1ターン1度) 換装: 黒鋼暴竜レグノスと合わせて「強襲機竜アサルト・レグノス」の素材になる。', hint: 'buff', on: { SUMMON: selfSummon }, opt: true, can: (g, c) => own(g, c).length > 0, target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, 150, false) },
  magic: buffMagic(200),
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：その召喚体のATKを永続-100する。', cond: (g, c) => oppAtk(c) && c.ev.mon && c.ev.mon.onField, resolve: (g, c) => g.addMod(c.ev.mon, -100, true) } });

def({ id: 'cvblade', name: '斬撃ユニット', atk: 100, n: {},
  monster: { kind: 'debuff', text: '召喚時：相手のモンスター1体のATKを永続-100する。(同名1ターン1度) 換装: 黒鋼暴竜レグノスと合わせて「斬撃機竜ブレイカー・レグノス」の素材になる。', hint: 'debuff', on: { SUMMON: selfSummon }, opt: true, can: (g, c) => foe(g, c).length > 0, target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -100, true) },
  magic: { kind: 'removal', text: '相手の基本ATK100以下のモンスター1体を破壊する。', hint: 'kill', can: (g, c) => foe(g, c).some((m) => m.def.atk <= 100), target: (g, c) => foe(g, c).filter((m) => m.def.atk <= 100), resolve: (g, c) => g.destroy(c.target, 'effect') },
  trap: atkDown(200) });

def({ id: 'cvcannon', name: '重砲ユニット', atk: 100, n: {},
  monster: { kind: 'burn', text: '召喚時：相手に100ダメージ。(同名1ターン1度) 換装: 黒鋼暴竜レグノスと合わせて「重砲機竜バスター・レグノス」の素材になる。', on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => g.burn(opp(c), 100) },
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKを永続-200する。', hint: 'debuff', can: (g, c) => foe(g, c).length > 0, target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -200, true) },
  trap: { kind: 'burn', trig: 'summon', text: '相手の召喚時：相手に200ダメージ。', cond: (g, c) => oppAtk(c), resolve: (g, c) => g.burn(opp(c), 200) } });

def({ id: 'cvfort', name: '要塞ユニット', atk: 150, n: {},
  monster: { kind: 'none', text: '効果はない。換装: 黒鋼暴竜レグノスと合わせて「要塞機竜フォートレス・レグノス」の素材になる。' },
  magic: { kind: 'buff', text: '自分のモンスター1体のATKをこのターン+100する。', hint: 'buff', can: (g, c) => own(g, c).length > 0, target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, 100, false) },
  trap: negAtk() });

/* ================= メインデッキ: 支援5種 ================= */
def({ id: 'cvmech', name: '換装整備士', atk: 50,
  monster: { kind: 'recruit', text: '召喚時：デッキから「黒鋼暴竜レグノス」1体を場に出す。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, can: (g, c) => g.canSummon(c.player) && g.deckHas(c.player, BASE), resolve: (g, c) => g.recruit(c.player, BASE) },
  magic: { kind: 'search', text: 'デッキから「黒鋼暴竜レグノス」1枚を手札に加える。', can: (g, c) => g.deckHas(c.player, BASE), resolve: (g, c) => g.search(c.player, BASE) },
  trap: drawT() });

def({ id: 'cvdepot', name: '換装補給兵', atk: 50,
  monster: { kind: 'search', text: '召喚時：デッキから換装ユニット1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, can: (g, c) => g.deckHas(c.player, UNIT), resolve: (g, c) => g.search(c.player, UNIT) },
  magic: { kind: 'search', text: 'デッキから換装ユニット1枚を手札に加える。', can: (g, c) => g.deckHas(c.player, UNIT), resolve: (g, c) => g.search(c.player, UNIT) },
  trap: { kind: 'search', trig: 'summon', text: '相手の召喚時：デッキから換装ユニット1枚を手札に加える。', cond: (g, c) => oppAtk(c) && g.deckHas(c.player, UNIT), resolve: (g, c) => g.search(c.player, UNIT) } });

def({ id: 'cvsalvage', name: '換装回収班', atk: 50,
  monster: { kind: 'revive', text: '召喚時：自分の墓地の「黒鋼暴竜レグノス」か換装ユニット1枚を手札に加える。(同名1ターン1度)', hint: 'card', on: { SUMMON: selfSummon }, opt: true, can: (g, c) => graveOf(g, c.player, PARTS).length > 0, target: (g, c) => graveOf(g, c.player, PARTS), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  magic: { kind: 'revive', text: '自分の墓地の「黒鋼暴竜レグノス」1体を場に出す。', can: (g, c) => g.canSummon(c.player) && graveOf(g, c.player, BASE).length > 0, resolve: (g, c) => g.revive(c.player, BASE) },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の墓地の「黒鋼暴竜レグノス」か換装ユニット1枚を手札に加える。', hint: 'card',
    cond: (g, c) => c.ev.player === c.player && graveOf(g, c.player, PARTS).length > 0, target: (g, c) => graveOf(g, c.player, PARTS), resolve: (g, c) => g.salvageInst(c.player, c.target) } });

def({ id: 'cvtactic', name: '換装戦術士', atk: 100,
  monster: { kind: 'buff', text: '召喚時：自分のモンスター1体のATKを永続+100する。(同名1ターン1度)', hint: 'buff', on: { SUMMON: selfSummon }, opt: true, can: (g, c) => own(g, c).length > 0, target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, 100, true) },
  magic: buffMagic(150),
  trap: atkDown(200) });

def({ id: 'cvguard', name: '換装防衛手', atk: 100,
  monster: { kind: 'draw', text: '召喚時：カードを1枚引く。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => g.draw(c.player, 1) },
  magic: { kind: 'draw', text: 'カードを1枚引く。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => g.draw(c.player, 1) },
  trap: negAtk() });

/* ================= エクストラ: 換装形態4種 + 最終形態 (召喚専用) ================= */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '換', magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (n, o) => Object.assign({ theme: '換', n, once: true, noReuse: true, atkCap: 400 }, o || {});

xdef({ id: 'xcvassault', name: '強襲機竜アサルト・レグノス', atk: 250, extra: X(2, { need: ['cvbase', 'cvassault'] }), n: {},
  monster: { kind: 'static', double: true, text: '【換装: 黒鋼暴竜レグノス+強襲ユニット】1ターンに2回攻撃できる。ただし2回目の戦闘で相手に与えるダメージは半分。' } });

xdef({ id: 'xcvblade', name: '斬撃機竜ブレイカー・レグノス', atk: 250, extra: X(2, { need: ['cvbase', 'cvblade'] }), n: { down: 200, first: 100 },
  monster: { kind: 'debuff', hint: 'debuff', text: '【換装: 黒鋼暴竜レグノス+斬撃ユニット】換装時：相手のモンスター1体のATKを永続-200する。自分のターン、最初の攻撃のあいだATK+100。(最大400)',
    on: { SUMMON: fuseSummon }, can: (g, c) => foe(g, c).length > 0, target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.down, true),
    selfBonus: (g, m) => (g.active === m.owner && (m.attackN || 0) <= 1 ? m.def.n.first : 0) } });

xdef({ id: 'xcvcannon', name: '重砲機竜バスター・レグノス', atk: 250, extra: X(2, { need: ['cvbase', 'cvcannon'] }), n: { max: 100, dmg: 100 },
  monster: { kind: 'removal', hint: 'kill', text: '【換装: 黒鋼暴竜レグノス+重砲ユニット】換装時：相手の基本ATK100以下のモンスター1体を破壊し、相手に100ダメージ。',
    on: { SUMMON: fuseSummon }, can: (g, c) => foe(g, c).some((m) => m.def.atk <= c.def.n.max), target: (g, c) => foe(g, c).filter((m) => m.def.atk <= c.def.n.max), resolve: (g, c) => { g.destroy(c.target, 'effect'); g.burn(opp(c), c.def.n.dmg); } } });

xdef({ id: 'xcvfort', name: '要塞機竜フォートレス・レグノス', atk: 200, extra: X(2, { need: ['cvbase', 'cvfort'] }), n: { guard: 1, heal: 200 },
  monster: { kind: 'heal', text: '【換装: 黒鋼暴竜レグノス+要塞ユニット】換装時：自分のHPを200回復する。効果で破壊されない耐性を1回持つ。',
    on: { SUMMON: fuseSummon }, resolve: (g, c) => g.heal(c.player, c.def.n.heal) } });

xdef({ id: 'xcvfinal', name: '黒鋼皇竜ヴァルザード', atk: 350, extra: X(3, { need: ['cvbase'], distinct: true, payLP: 500 }), n: {},
  monster: { kind: 'removal', hint: 'kill', text: '【換装: 黒鋼暴竜レグノス+異なる名前の換装系2体・LP500を払う】換装時：相手のモンスターのうち、現在ATKが最も高い1体を破壊する。',
    on: { SUMMON: fuseSummon }, can: (g, c) => foe(g, c).length > 0,
    resolve: (g, c) => { const l = foe(g, c); if (!l.length) return; const mx = Math.max(...l.map((m) => g.atk(m))); const t = l.filter((m) => g.atk(m) === mx); g.destroy(t.length === 1 ? t[0] : g.pick(c.player, 'kill', '破壊する相手のモンスターを選択', t, { def: c.def, k: 'M' }), 'effect'); } } });

/* ================= 継ぎ接ぎ(傀儡支配用の汎用エクストラ・v3.31) =================
 * 素材は「テーマ(カテゴリ)の異なるモンスター」。一時支配中の相手の召喚体も素材にできる(素材になった相手の召喚体は、持ち主の墓地へ行く)。
 * 想定: 傀儡の糸使いなどで相手の大型を今ターン支配 → そのまま素材にして合成する。合成体は素材にできない。 */
const PX = (n) => ({ theme: null, n, diffTheme: true, ctrlOk: true, noReuse: true, pup: true });
xdef({ id: 'xpatch2', name: '継ぎ接ぎの二重体', theme: '汎', atk: 100, extra: PX(2), n: {},
  monster: { kind: 'static', text: '【合成: カテゴリ(テーマ)の異なるモンスター2体】効果なし。支配中の相手のモンスターも素材にできる。', on: {}, resolve: () => {} } });
xdef({ id: 'xpatch3', name: '継ぎ接ぎの三重体', theme: '汎', atk: 150, extra: PX(3), n: {},
  monster: { kind: 'draw', hint: 'draw', text: '【合成: カテゴリ(テーマ)の異なるモンスター3体】召喚時：カードを1枚引く。支配中の相手のモンスターも素材にできる。',
    on: { SUMMON: (g, m, ev) => fuseSummon(g, m, ev) && g.p[m.owner].deck.length > 0 }, resolve: (g, c) => g.draw(c.player, 1) } });

W3.CT_DEFS = raw; W3.CT_IDS = raw.map((d) => d.id); W3.CT_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.CT_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
