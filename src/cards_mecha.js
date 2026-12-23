/* 機竜テーマ (v1.7): メインデッキ用8枚 + エクストラ用5枚。元の定義には手を入れない(opts.mecha)。数値は v1.6 のスケール。
 * コンセプト: 下級機竜は弱い。場に並べて合成して初めて強くなる。
 * 合成のルール(エンジン側 engine.js の fusionCheck / fusionSummon / applyMatBonus):
 *  - 素材: 自分の場の機竜2〜4体を墓地へ送る(破壊ではない)。合成体(エクストラの札)は素材にできない(noReuse)。
 *  - 必須パーツ(extra.need): v3.20 すべての合成先で機竜ベースが必須(バスティオン=ベース+アーマー、ゼノン=ベース+ブレード)。必須の札が場になければ合成できない(他は機竜なら何でもよい)。
 *  - 合成召喚体は1ターンに1回(extra.once)。合成したターンも攻撃できる。
 *  - 素材ボーナス(monster.matBonus): 素材にした札ごとに1回だけ。atk=合成先のATK+(永続) / guard=効果破壊耐性1回(最大 extra.guardMax=2) / salvage=合成後に、素材にしなかった機竜1枚を墓地から手札へ。
 *  - 有効ATKの上限: エクストラ機竜は400(extra.atkCap)。既存カード全体の上限は変えない。
 *  - 合成体が破壊されたら墓地へ。墓地からの蘇生は可能(ただし「合成時」の効果は、エクストラからの合成召喚のときだけ働く。オメガの自壊は蘇生しても働く)。手札に戻る効果ではエクストラデッキへ戻る。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field, opp = (c) => 1 - c.player;
const oppAtk = (c) => c.ev.player !== c.player;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const MECH = (max) => (i) => i.def.theme === '機' && (max == null || i.def.atk <= max);
const selfSummon = (g, m, ev) => ev.mon === m;
const fuseSummon = (g, m, ev) => ev.mon === m && ev.from === 'extra';   // 「合成時」: エクストラからの合成召喚のときだけ
const raw = []; const def = (o) => raw.push(o);

/* ================= メインデッキ: 下級機竜 ================= */
def({ id: 'mcore', name: '機竜コア', theme: '機', atk: 50, n: {},
  monster: { kind: 'recruit', text: '召喚時：デッキから「機竜ベース」1体を場に出す。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => g.recruit(c.player, (i) => i.id === 'mbase') },
  magic: { kind: 'draw', text: 'カードを1枚引く。', resolve: (g, c) => g.draw(c.player, 1) },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：カードを1枚引く。', cond: (g, c) => oppAtk(c), resolve: (g, c) => g.draw(c.player, 1) } });

def({ id: 'mblade', name: '機竜ブレード', theme: '機', atk: 100, n: { buff: 100, down: 200 },
  monster: { kind: 'static', text: '合成素材：このカードを素材にした合成先のATK+50。', matBonus: { atk: 50 } },
  magic: { kind: 'buff', text: '自分のモンスター1体のATKをこのターン+100する。', hint: 'buff', target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, c.def.n.buff, false) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-200する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.down, false) } });

def({ id: 'marmor', name: '機竜アーマー', theme: '機', atk: 100, n: { buff: 100 },
  monster: { kind: 'static', text: '合成素材：このカードを素材にした合成先に、効果で破壊されない耐性を1回与える。', matBonus: { guard: 1 } },
  magic: { kind: 'buff', text: '自分のモンスター1体のATKをこのターン+100する。', hint: 'buff', target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, c.def.n.buff, false) },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: (g, c) => oppAtk(c), resolve: (g, c) => { c.ev.negated = true; } } });

def({ id: 'mboost', name: '機竜ブースター', theme: '機', atk: 50, n: { max: 100 },
  monster: { kind: 'recruit', text: '召喚時：デッキから基本ATK100以下の機竜1体を場に出す。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => g.recruit(c.player, MECH(c.def.n.max)) },
  magic: { kind: 'search', text: 'デッキから機竜のカードを1枚手札に加える。', can: (g, c) => g.deckHas(c.player, MECH()), resolve: (g, c) => g.search(c.player, MECH()) },
  trap: { kind: 'recruit', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：デッキから基本ATK100以下の機竜1体を場に出す。',
    cond: (g, c) => c.ev.player === c.player && g.canSummon(c.player) && g.deckHas(c.player, MECH(c.def.n.max)), resolve: (g, c) => g.recruit(c.player, MECH(c.def.n.max)) } });

def({ id: 'mrepair', name: '機竜リペア', theme: '機', atk: 50, n: { max: 100 },
  monster: { kind: 'revive', text: '召喚時：自分の墓地の機竜のカード1枚を手札に加える。(同名1ターン1度) 合成素材：合成後、素材にしなかった機竜1枚を墓地から手札に加える。', hint: 'card', matBonus: { salvage: 1 },
    on: { SUMMON: selfSummon }, opt: true, target: (g, c) => graveOf(g, c.player, MECH()), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  magic: { kind: 'revive', text: '自分の墓地の基本ATK100以下の機竜1体を場に出す。', can: (g, c) => g.canSummon(c.player) && graveOf(g, c.player, MECH(c.def.n.max)).length > 0, resolve: (g, c) => g.revive(c.player, MECH(c.def.n.max)) },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の墓地の基本ATK100以下の機竜1体を場に出す。',
    cond: (g, c) => c.ev.player === c.player && g.canSummon(c.player) && graveOf(g, c.player, MECH(c.def.n.max)).length > 0, resolve: (g, c) => g.revive(c.player, MECH(c.def.n.max)) } });

def({ id: 'mhack', name: '機竜ハッカー', theme: '機', atk: 100, n: { down: 100, sDown: 200 },
  monster: { kind: 'debuff', text: '召喚時：相手のモンスター1体のATKを永続-100する。(同名1ターン1度)', hint: 'debuff', on: { SUMMON: selfSummon }, opt: true, target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.down, true) },
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKを永続-200する。', hint: 'debuff', target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.sDown, true) },
  trap: { kind: 'negate', trig: 'activate', text: '相手が魔法を発動したとき：その効果を無効にする。', cond: (g, c) => c.link.kind === 'magic', resolve: (g, c) => { c.link.negated = true; } } });

def({ id: 'mreact', name: '機竜リアクター', theme: '機', atk: 50, n: { dmg: 200 },
  monster: { kind: 'static', text: '合成素材：このカードを素材にした合成先のATK+50。', matBonus: { atk: 50 } },
  magic: { kind: 'search', text: 'デッキから機竜のカードを1枚手札に加える。', can: (g, c) => g.deckHas(c.player, MECH()), resolve: (g, c) => g.search(c.player, MECH()) },
  trap: { kind: 'burn', trig: 'summon', text: '相手の召喚時：相手に200ダメージ。', cond: (g, c) => oppAtk(c), resolve: (g, c) => g.burn(opp(c), c.def.n.dmg) } });

def({ id: 'mproto', name: '機竜プロト', theme: '機', atk: 150, n: { max: 150, down: 200 },
  monster: { kind: 'static', text: '合成素材：このカードを素材にした合成先のATK+50。', matBonus: { atk: 50 } },
  magic: { kind: 'removal', text: '相手の基本ATK150以下のモンスター1体を破壊する。', hint: 'kill', target: (g, c) => foe(g, c).filter((m) => m.def.atk <= c.def.n.max), resolve: (g, c) => g.destroy(c.target, 'effect') },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-200する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.down, false) } });

def({ id: 'mbase', name: '機竜ベース', theme: '機', atk: 200, n: { buff: 100, down: 200 },
  monster: { kind: 'static', text: '効果はない。すべての合成機竜の必須素材となる、基準の機竜。' },
  magic: { kind: 'buff', text: '自分のモンスター1体のATKをこのターン+100する。', hint: 'buff', target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, c.def.n.buff, false) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-200する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.down, false) } });

const BASEF = (i) => i.id === 'mbase';

/* v3.21: 機竜ベース必須化に伴う、墓地のベースの回収・蘇生要員(枠埋めの汎用カードの代わり) */
def({ id: 'mgarage', name: '機竜ガレージ', theme: '機', atk: 50, n: {},
  monster: { kind: 'revive', text: '召喚時：自分の墓地の「機竜ベース」1枚を手札に加える。(同名1ターン1度)', hint: 'card', on: { SUMMON: selfSummon }, opt: true,
    can: (g, c) => graveOf(g, c.player, BASEF).length > 0, target: (g, c) => graveOf(g, c.player, BASEF), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  magic: { kind: 'revive', text: '自分の墓地の「機竜ベース」1体を場に出す。', can: (g, c) => g.canSummon(c.player) && graveOf(g, c.player, BASEF).length > 0, resolve: (g, c) => g.revive(c.player, BASEF) },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の墓地の「機竜ベース」1枚を手札に加える。',
    hint: 'card', cond: (g, c) => c.ev.player === c.player && graveOf(g, c.player, BASEF).length > 0, target: (g, c) => graveOf(g, c.player, BASEF), resolve: (g, c) => g.salvageInst(c.player, c.target) } });

def({ id: 'mreboot', name: '機竜リブート', theme: '機', atk: 100, n: {},
  monster: { kind: 'revive', text: '召喚時：自分の墓地の「機竜ベース」1体を場に出す。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true,
    can: (g, c) => g.canSummon(c.player) && graveOf(g, c.player, BASEF).length > 0, resolve: (g, c) => g.revive(c.player, BASEF) },
  magic: { kind: 'revive', text: '自分の墓地の「機竜ベース」1枚を手札に加える。', hint: 'card', can: (g, c) => graveOf(g, c.player, BASEF).length > 0, target: (g, c) => graveOf(g, c.player, BASEF), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の墓地の「機竜ベース」1体を場に出す。',
    cond: (g, c) => c.ev.player === c.player && g.canSummon(c.player) && graveOf(g, c.player, BASEF).length > 0, resolve: (g, c) => g.revive(c.player, BASEF) } });

/* ================= エクストラデッキ: 合成機竜 (召喚専用) ================= */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '機', magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (n, o) => Object.assign({ theme: '機', n, once: true, noReuse: true, atkCap: 400 }, o || {});

xdef({ id: 'xvice', name: '双刃機竜ヴァイス', atk: 250, extra: X(2, { need: ['mbase'] }), n: {},
  monster: { kind: 'static', double: true, text: '【合成: 機竜2体(機竜ベース必須)】1ターンに2回攻撃できる。ただし2回目の戦闘で相手に与えるダメージは半分。' } });

xdef({ id: 'xbastion', name: '装甲機竜バスティオン', atk: 250, extra: X(2, { need: ['mbase', 'marmor'] }), n: { down: 100, guard: 1 },
  monster: { kind: 'debuff', hint: 'debuff', text: '【合成: 機竜ベース+機竜アーマー】合成時：相手のモンスター1体のATKを永続-100する。効果で破壊されない耐性を1回持つ。',
    on: { SUMMON: fuseSummon }, target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.down, true) } });

xdef({ id: 'xzenon', name: '雷砲機竜ゼノン', atk: 250, extra: X(2, { need: ['mbase', 'mblade'] }), n: { dmg: 150, down: 100 },
  monster: { kind: 'burn', text: '【合成: 機竜ベース+機竜ブレード】合成時：相手に150ダメージ。相手の召喚時、その召喚体のATKを永続-100する。(1ターンに1度)',
    on: { SUMMON: (g, m, ev) => (ev.mon === m && ev.from === 'extra') || (ev.mon !== m && ev.player !== m.owner) }, opt: true,
    resolve: (g, c) => { if (c.ev.mon === c.mon) g.burn(1 - c.player, c.def.n.dmg); else if (c.ev.mon.onField) g.addMod(c.ev.mon, -c.def.n.down, true); } } });

xdef({ id: 'xtrinity', name: '三頭機竜トリニティ', atk: 300, extra: X(3, { need: ['mbase'] }), n: { first: 100 },
  monster: { kind: 'removal', hint: 'kill', text: '【合成: 機竜3体(機竜ベース必須)】合成時：相手のモンスター1体を破壊する。自分のターン、最初の攻撃のあいだATK+100。(最大400)',
    on: { SUMMON: fuseSummon }, target: (g, c) => foe(g, c), resolve: (g, c) => g.destroy(c.target, 'effect'),
    selfBonus: (g, m) => (g.active === m.owner && (m.attackN || 0) <= 1 ? m.def.n.first : 0) } });

xdef({ id: 'xomega', name: '究極機竜オメガ', atk: 350, extra: X(4, { need: ['mbase'] }), n: { sd: 1, kills: 2 },
  monster: { kind: 'removal', text: '【合成: 機竜4体(機竜ベース必須)】合成時：相手のモンスターを2体まで破壊する。次の自分のターンの終了時に自壊する。',
    on: { SUMMON: fuseSummon }, resolve: (g, c) => { for (let k = 0; k < c.def.n.kills; k++) { const l = foe(g, c); if (!l.length) break; g.destroy(g.pick(c.player, 'kill', `破壊する相手のモンスターを選択(${k + 1}/${c.def.n.kills})`, l, { def: c.def, k: 'M' }), 'effect'); } } } });

W3.MECHA_DEFS = raw; W3.MECHA_IDS = raw.map((d) => d.id); W3.MECHA_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.MECHA_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
