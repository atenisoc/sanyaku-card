/* 3WAYカードゲーム カード定義 v1.0 (元バージョン。調整案は balance_v1_1.js に別管理)
 *
 * 全カード共通: モンスター(召喚)/魔法(手札から発動)/罠(セット)の3用途を持つ。
 * 墓地・デッキ・手札では全カードが「カード」であり、"モンスター"に限定する条件は存在しない
 * (全カードがATKを持つため)。テーマは 火/森/墓/魔/罠/汎。
 *
 * ★ 既存10種の効果はご依頼書に記載がなかったため、名前・テーマから整合性のある案を作成した。
 *   追加20種も同様に本ファイルで定義。数値は def.n に集約(バランス調整用)。
 * 共通ルール補足(依頼書に明記なし→本実装で確定):
 *  - 効果による追加ドローはデッキ切れでも敗北しない(ターン開始時のドローのみ敗北)
 *  - HP回復は初期HP(1000)を超えない
 *  - 「1ターンに1度」は同名カードで共有(名前単位)
 *  - 攻撃宣言後に攻撃対象が消えた/ダイレクト攻撃時に相手の場が変化した場合、その攻撃は中断される
 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);

/* ---- ヘルパ ---- */
const TH = (t, max = 9999) => (i) => i.def.theme === t && i.def.atk <= max;
const ANY = (max = 9999) => (i) => i.def.atk <= max;
const selfSummon = (g, m, ev) => ev.mon === m;
const selfDestroyed = (g, m, ev) => ev.mon === m;
const enemy = (g, c) => g.p[1 - c.player].field;
const own = (g, c) => g.p[c.player].field;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const opp = (c) => 1 - c.player;
const oppAtk = (c) => c.ev.player !== c.player;   // イベントを起こしたのが相手

const raw = [];
const def = (o) => raw.push(o);

/* ================= 火 ================= */
def({ id: 'spark', name: '火種の精霊', theme: '火', atk: 300, n: { search: 500, down: 300 },
  monster: { kind: 'search', text: '召喚時：デッキから火テーマでATK500以下のカードを1枚手札に加える。(同名1ターン1度)',
    on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => g.search(c.player, TH('火', c.def.n.search)) },
  magic: { kind: 'search', text: 'デッキから火テーマのカードを1枚手札に加える。',
    can: (g, c) => g.deckHas(c.player, TH('火')), resolve: (g, c) => g.search(c.player, TH('火')) },
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：そのモンスターのATKを永続-300。',
    cond: (g, c) => oppAtk(c) && c.ev.mon.onField, resolve: (g, c) => g.addMod(c.ev.mon, -c.def.n.down, true) } });

def({ id: 'dragon', name: '炎竜', theme: '火', atk: 700, n: { mMax: 500, sMax: 400, tMax: 600 },
  monster: { kind: 'removal', text: '召喚時：相手のATK500以下のモンスター1体を破壊する。', hint: 'kill',
    on: { SUMMON: selfSummon }, target: (g, c) => enemy(g, c).filter((m) => g.atk(m) <= c.def.n.mMax),
    resolve: (g, c) => g.destroy(c.target, 'effect') },
  magic: { kind: 'removal', text: '相手のATK400以下のモンスター1体を破壊する。', hint: 'kill',
    target: (g, c) => enemy(g, c).filter((m) => g.atk(m) <= c.def.n.sMax), resolve: (g, c) => g.destroy(c.target, 'effect') },
  trap: { kind: 'destroy', trig: 'attack', text: '相手の攻撃宣言時：攻撃モンスターのATKが600以下なら、攻撃を無効にしそれを破壊する。',
    cond: (g, c) => oppAtk(c) && g.atk(c.ev.attacker) <= c.def.n.tMax,
    resolve: (g, c) => { c.ev.negated = true; if (g.atk(c.ev.attacker) <= c.def.n.tMax) g.destroy(c.ev.attacker, 'effect'); } } });

def({ id: 'commander', name: '紅蓮の指揮官', theme: '火', atk: 400, n: { aura: 200, buff: 200, tBuff: 500 },
  monster: { kind: 'static', text: '場にいる限り、自分の他の火モンスターのATKを+200する。',
    aura: (g, t, s) => (t.owner === s.owner && t.def.theme === '火' ? s.def.n.aura : 0) },
  magic: { kind: 'buff', text: '自分のモンスター全てのATKをこのターン+200する。',
    can: (g, c) => own(g, c).length > 0, resolve: (g, c) => { for (const m of own(g, c).slice()) g.addMod(m, c.def.n.buff, false); } },
  trap: { kind: 'buff', trig: 'attack', text: '相手が自分のモンスターを攻撃した時：その攻撃対象のATKをこのターン+500。',
    cond: (g, c) => oppAtk(c) && c.ev.target && c.ev.target.owner === c.player, resolve: (g, c) => g.addMod(c.ev.target, c.def.n.tBuff, false) } });

def({ id: 'heir', name: '爆炎の継承者', theme: '火', atk: 500, n: { mBurn: 300, sBase: 200, sPer: 100, sCap: 300, tBurn: 400 },
  monster: { kind: 'burn', text: 'このカードが破壊された時、相手に300ダメージ。',
    on: { DESTROYED: selfDestroyed }, resolve: (g, c) => g.burn(1 - c.player, c.def.n.mBurn) },
  magic: { kind: 'burn', text: '相手に200ダメージ。自分の墓地の火カード1枚につきさらに+100(最大+300)。',
    resolve: (g, c) => { const k = g.p[c.player].grave.filter((i) => i.def.theme === '火').length; g.burn(1 - c.player, c.def.n.sBase + Math.min(c.def.n.sCap, k * c.def.n.sPer)); } },
  trap: { kind: 'burn', trig: 'destroyed', text: '自分のモンスターが破壊された時：相手に400ダメージ。',
    cond: (g, c) => c.ev.player === c.player, resolve: (g, c) => g.burn(1 - c.player, c.def.n.tBurn) } });

def({ id: 'phoenix', name: '不死鳥', theme: '火', atk: 600, n: {},
  monster: { kind: 'revive', text: '破壊された時：墓地からこのカードを手札に戻す。(1ターン1度)',
    on: { DESTROYED: selfDestroyed }, opt: true, resolve: (g, c) => g.salvageInst(c.player, c.src) },
  magic: { kind: 'revive', text: '自分の墓地の火カード1枚を場に出す。', hint: 'revive',
    target: (g, c) => graveOf(g, c.player, TH('火')),
    can: (g, c) => g.canSummon(c.player), resolve: (g, c) => g.reviveInst(c.player, c.target) },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分の火モンスターが破壊された時：それを墓地から手札に戻す。',
    cond: (g, c) => c.ev.player === c.player && c.ev.mon.def.theme === '火' && !g.graveDenied(c.player),
    resolve: (g, c) => g.salvageInst(c.player, c.ev.mon.inst) } });

def({ id: 'thunder', name: '雷霆の精霊', theme: '火', atk: 500, n: { burn: 150, down: 300 },
  monster: { kind: 'burn', text: '攻撃宣言時：相手に150ダメージ。',
    on: { ATTACK: (g, m, ev) => ev.attacker === m }, resolve: (g, c) => g.burn(1 - c.player, c.def.n.burn) },
  magic: { kind: 'debuff', text: '相手のモンスター全てのATKをこのターン-300する。',
    can: (g, c) => enemy(g, c).length > 0, resolve: (g, c) => { for (const m of enemy(g, c).slice()) g.addMod(m, -c.def.n.down, false); } },
  trap: { kind: 'negate', trig: 'activate', text: '相手が魔法を発動した時：その効果を無効にする。',
    cond: (g, c) => c.link.kind === 'magic', resolve: (g, c) => { c.link.negated = true; } } });

/* ================= 森 ================= */
def({ id: 'hunter', name: '森の狩人', theme: '森', atk: 300, n: { down: 400 },
  monster: { kind: 'draw', text: '召喚時：カードを1枚ドローする。(同名1ターン1度)',
    on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => g.draw(c.player, 1) },
  magic: { kind: 'draw', text: 'カードを2枚ドローし、手札を1枚捨てる。', resolve: (g, c) => { g.draw(c.player, 2); g.discard(c.player, 1); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃モンスターのATKをこのターン-400。',
    cond: (g, c) => oppAtk(c), resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.down, false) } });

def({ id: 'guide', name: '森の案内人', theme: '森', atk: 200, n: { search: 500, rec: 400 },
  monster: { kind: 'search', text: '召喚時：デッキから森テーマでATK500以下のカードを1枚手札に加える。(同名1ターン1度)',
    on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => g.search(c.player, TH('森', c.def.n.search)) },
  magic: { kind: 'revive', text: '自分の墓地の森カード1枚を手札に加える。', hint: 'card',
    target: (g, c) => graveOf(g, c.player, TH('森')), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  trap: { kind: 'recruit', trig: 'summon', text: '相手の召喚時：デッキからATK400以下の森カード1枚を場に出す。',
    cond: (g, c) => oppAtk(c) && g.canSummon(c.player) && g.deckHas(c.player, TH('森', c.def.n.rec)),
    resolve: (g, c) => g.recruit(c.player, TH('森', c.def.n.rec)) } });

def({ id: 'fairy', name: '芽吹きの妖精', theme: '森', atk: 100, n: { rec: 300, buff: 400 },
  monster: { kind: 'recruit', text: '召喚時：デッキからATK300以下の森カード1枚を場に出す。(同名1ターン1度)',
    on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => g.recruit(c.player, TH('森', c.def.n.rec)) },
  magic: { kind: 'buff', text: '自分のモンスター1体のATKを永続+400。', hint: 'buff',
    target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, c.def.n.buff, true) },
  trap: { kind: 'recruit', trig: 'destroyed', text: '自分の森モンスターが破壊された時：デッキからATK300以下の森カード1枚を場に出す。',
    cond: (g, c) => c.ev.player === c.player && c.ev.mon.def.theme === '森' && g.canSummon(c.player) && g.deckHas(c.player, TH('森', c.def.n.rec)),
    resolve: (g, c) => g.recruit(c.player, TH('森', c.def.n.rec)) } });

def({ id: 'ancient', name: '古樹の守護者', theme: '森', atk: 600, n: { buff: 100 },
  monster: { kind: 'static', text: '場にいる限り、自分の他の森モンスターは相手の効果では破壊されない。',
    protect: (g, t, s) => t.owner === s.owner && t.def.theme === '森' },
  magic: { kind: 'buff', text: '自分のモンスター全てのATKを永続+100。', can: (g, c) => own(g, c).length > 0,
    resolve: (g, c) => { for (const m of own(g, c).slice()) g.addMod(m, c.def.n.buff, true); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：自分の場に森モンスターがいれば攻撃を無効にする。',
    cond: (g, c) => oppAtk(c) && own(g, c).some((m) => m.def.theme === '森'), resolve: (g, c) => { c.ev.negated = true; } } });

def({ id: 'sanctuary', name: '聖域の守護者', theme: '森', atk: 500, n: { heal: 300 },
  monster: { kind: 'static', text: '場にいる限り、自分は効果ダメージを受けない。', static: { noEffectDmg: true } },
  magic: { kind: 'heal', text: '自分のHPを300回復する。', can: (g, c) => g.p[c.player].hp < 1000, resolve: (g, c) => g.heal(c.player, c.def.n.heal) },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手のダイレクトアタック宣言時：その攻撃を無効にする。',
    cond: (g, c) => oppAtk(c) && !c.ev.target, resolve: (g, c) => { c.ev.negated = true; } } });

/* ================= 墓地 ================= */
def({ id: 'skeleton', name: '骸骨兵', theme: '墓', atk: 200, n: { sMax: 400, tMax: 300 },
  monster: { kind: 'revive', text: '召喚時：自分の墓地の墓カード1枚を手札に加える。(同名1ターン1度)',
    on: { SUMMON: selfSummon }, opt: true, hint: 'card', target: (g, c) => graveOf(g, c.player, TH('墓')), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  magic: { kind: 'revive', text: '自分の墓地のATK400以下のカード1枚を場に出す。', hint: 'revive',
    target: (g, c) => graveOf(g, c.player, ANY(c.def.n.sMax)), can: (g, c) => g.canSummon(c.player), resolve: (g, c) => g.reviveInst(c.player, c.target) },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分のモンスターが破壊された時：墓地のATK300以下のカード1枚を場に出す。', hint: 'revive',
    cond: (g, c) => c.ev.player === c.player && g.canSummon(c.player),
    target: (g, c) => graveOf(g, c.player, ANY(c.def.n.tMax)), resolve: (g, c) => g.reviveInst(c.player, c.target) } });

def({ id: 'collector', name: '魂の収集者', theme: '墓', atk: 300, n: { grow: 100 },
  monster: { kind: 'grow', text: '場にいる限り、他のモンスターが破壊されるたびこのカードのATKが永続+100。',
    on: { DESTROYED: (g, m, ev) => m.onField && ev.mon !== m }, resolve: (g, c) => g.addMod(c.mon, c.def.n.grow, true) },
  magic: { kind: 'revive', text: '自分の墓地のカード1枚を手札に加える。', hint: 'card',
    target: (g, c) => graveOf(g, c.player), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  trap: { kind: 'draw', trig: 'destroyed', text: '相手のモンスターが破壊された時：カードを1枚ドローする。',
    cond: (g, c) => c.ev.player !== c.player, resolve: (g, c) => g.draw(c.player, 1) } });

def({ id: 'gatekeeper', name: '冥界の門番', theme: '墓', atk: 500, n: {},
  monster: { kind: 'static', text: '場にいる限り、相手は墓地からカードを特殊召喚・手札に加えられない。', static: { denyGrave: true } },
  magic: { kind: 'util', text: '相手の墓地のカードを全て除外する。', can: (g, c) => g.p[opp(c)].grave.length > 0,
    resolve: (g, c) => { for (const i of g.p[opp(c)].grave.slice()) g.banishInst(i); } },
  trap: { kind: 'destroy', trig: 'summon', text: '相手が墓地からカードを特殊召喚した時：そのモンスターを破壊する。',
    cond: (g, c) => oppAtk(c) && c.ev.from === 'grave', resolve: (g, c) => g.destroy(c.ev.mon, 'effect') } });

def({ id: 'lich', name: '死霊の王', theme: '墓', atk: 800, n: { need: 3, rMax: 500, tNeed: 3 },
  monster: { kind: 'revive', text: '召喚時：自分の墓地にカードが3枚以上あれば、ATK500以下のカード1枚を墓地から場に出す。',
    on: { SUMMON: selfSummon }, resolve: (g, c) => { if (g.p[c.player].grave.length >= c.def.n.need) g.revive(c.player, ANY(c.def.n.rMax)); } },
  magic: { kind: 'removal', text: '自分の墓地のカード2枚を除外し、相手のモンスター1体を破壊する。', hint: 'kill',
    target: (g, c) => enemy(g, c).slice(), can: (g, c) => g.p[c.player].grave.length >= 2,
    resolve: (g, c) => { if (g.p[c.player].grave.length < 2) return; for (let k = 0; k < 2; k++) { const gr = g.p[c.player].grave; const pk = g.pick(c.player, 'banishOwn', '除外する墓地のカード', U(gr)); g.banishInst(gr.find((i) => i.id === pk.id)); } g.destroy(c.target, 'effect'); } },
  trap: { kind: 'destroy', trig: 'attack', text: '相手の攻撃宣言時：自分の墓地にカードが3枚以上あれば、攻撃を無効にし攻撃モンスターを破壊する。',
    cond: (g, c) => oppAtk(c) && g.p[c.player].grave.length >= c.def.n.tNeed,
    resolve: (g, c) => { c.ev.negated = true; g.destroy(c.ev.attacker, 'effect'); } } });

def({ id: 'gravekeeper', name: '墓守の王', theme: '墓', atk: 600, n: { per: 100, cap: 300, tPer: 100, tCap: 500 },
  monster: { kind: 'static', text: '場にいる限り、自分の墓地のカード2枚につきこのカードのATK+100(最大+300)。',
    selfBonus: (g, m) => Math.min(m.def.n.cap, Math.floor(g.p[m.owner].grave.length / 2) * m.def.n.per) },
  magic: { kind: 'revive', text: '自分の墓地のカード1枚を場に出す。そのATKは元の半分になる。', hint: 'revive',
    target: (g, c) => graveOf(g, c.player), can: (g, c) => g.canSummon(c.player),
    resolve: (g, c) => { const t = c.target; const m = g.reviveInst(c.player, t); if (m) g.addMod(m, -Math.floor(m.def.atk / 2), true); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃モンスターのATKをこのターン、自分の墓地のカード1枚につき-100(最大-500)。',
    cond: (g, c) => oppAtk(c) && g.p[c.player].grave.length > 0,
    resolve: (g, c) => g.addMod(c.ev.attacker, -Math.min(c.def.n.tCap, g.p[c.player].grave.length * c.def.n.tPer), false) } });

/* ================= 魔法連鎖 ================= */
def({ id: 'librarian', name: '魔導書の司書', theme: '魔', atk: 200, n: { search: 400 },
  monster: { kind: 'search', text: '召喚時：デッキから魔テーマでATK400以下のカードを1枚手札に加える。(同名1ターン1度)',
    on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => g.search(c.player, TH('魔', c.def.n.search)) },
  magic: { kind: 'draw', text: 'カードを1枚ドローする。このターン他に魔法を発動していれば、さらに1枚ドローする。',
    resolve: (g, c) => { g.draw(c.player, 1); if (g.p[c.player].magics >= 2) g.draw(c.player, 1); } },
  trap: { kind: 'draw', trig: 'activate', text: '相手が魔法を発動した時：カードを1枚ドローする。',
    cond: (g, c) => c.link.kind === 'magic', resolve: (g, c) => g.draw(c.player, 1) } });

def({ id: 'chainer', name: '連鎖の魔術師', theme: '魔', atk: 400, n: { mBurn: 100, sPer: 100, tBurn: 300, mLimit: 99, sCapN: 99 },
  monster: { kind: 'burn', text: '場にいる限り、自分が魔法を発動するたび相手に100ダメージ。(v1.1では1ターンに2回まで)',
    on: { MAGIC: (g, m, ev) => m.onField && ev.player === m.owner && g.limitUsed(m.owner, 'chainer') < m.def.n.mLimit },
    resolve: (g, c) => { g.limitInc(c.player, 'chainer'); g.burn(1 - c.player, c.def.n.mBurn); } },
  magic: { kind: 'burn', text: '相手に、このターン自分が発動した魔法の数×100ダメージ(このカードを含む)。(v1.1では数は最大3まで)',
    resolve: (g, c) => g.burn(1 - c.player, Math.min(c.def.n.sCapN, g.p[c.player].magics) * c.def.n.sPer) },
  trap: { kind: 'burn', trig: 'activate', text: '相手が効果を発動した時：相手に300ダメージ。',
    cond: (g, c) => true, resolve: (g, c) => g.burn(1 - c.player, c.def.n.tBurn) } });

def({ id: 'echo', name: '反響の賢者', theme: '魔', atk: 300, n: {},
  monster: { kind: 'draw', text: '場にいる限り、自分が魔法を発動するたび(1ターン1度)カードを1枚ドローする。',
    on: { MAGIC: (g, m, ev) => m.onField && ev.player === m.owner }, opt: true, resolve: (g, c) => g.draw(c.player, 1) },
  magic: { kind: 'copy', text: '自分の墓地の魔法として使用済みのカード(反響の賢者以外)1枚の魔法効果をコピーして発動し、そのカードを除外する。', hint: 'card',
    target: (g, c) => graveOf(g, c.player, (i) => i.lastUse === 'magic' && i.id !== 'echo' && g.magicUsable(c.player, i)),
    resolve: (g, c) => { const t = c.target; if (g.copyMagic(c.player, t)) g.banishInst(t); } },
  trap: { kind: 'copy', trig: 'activate', text: '相手が魔法(反響の賢者以外)を発動した時：その魔法と同じ効果を自分も発動する。',
    cond: (g, c) => c.link.kind === 'magic' && c.link.src.id !== 'echo' && g.magicUsable(c.player, c.link.src),
    resolve: (g, c) => g.copyMagic(c.player, c.link.src) } });

def({ id: 'ice', name: '氷の魔導士', theme: '魔', atk: 400, n: { down: 200 },
  monster: { kind: 'freeze', text: '召喚時：相手のモンスター1体を凍結する(次の相手ターン攻撃不可)。', hint: 'kill',
    on: { SUMMON: selfSummon }, target: (g, c) => enemy(g, c).slice(), resolve: (g, c) => g.freeze(c.target) },
  magic: { kind: 'freeze', text: '相手のモンスター全てを凍結する(次の相手ターン攻撃不可)。', can: (g, c) => enemy(g, c).length > 0,
    resolve: (g, c) => { for (const m of enemy(g, c).slice()) g.freeze(m); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：攻撃を無効にし、攻撃モンスターのATKを永続-200。',
    cond: (g, c) => oppAtk(c), resolve: (g, c) => { c.ev.negated = true; g.addMod(c.ev.attacker, -c.def.n.down, true); } } });

def({ id: 'wither', name: '衰弱の魔剣士', theme: '魔', atk: 500, n: { mDown: 300, sDown: 400, tDown: 500 },
  monster: { kind: 'debuff', text: '攻撃宣言時：攻撃対象のモンスターのATKを永続-300。',
    on: { ATTACK: (g, m, ev) => ev.attacker === m && !!ev.target }, resolve: (g, c) => g.addMod(c.ev.target, -c.def.n.mDown, true) },
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKを永続-400。', hint: 'kill',
    target: (g, c) => enemy(g, c).slice(), resolve: (g, c) => g.addMod(c.target, -c.def.n.sDown, true) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃モンスターのATKをこのターン-500。',
    cond: (g, c) => oppAtk(c), resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tDown, false) } });

/* ================= 罠 ================= */
def({ id: 'apprentice', name: '罠師の弟子', theme: '罠', atk: 200, n: { search: 9999, tMax: 500 },
  monster: { kind: 'search', text: '召喚時：デッキから罠テーマのカードを1枚手札に加える。(同名1ターン1度)',
    on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => g.search(c.player, TH('罠', c.def.n.search)) },
  magic: { kind: 'search', text: 'デッキから罠テーマのカード1枚を、直接罠としてセットする。', can: (g, c) => g.deckHas(c.player, TH('罠')),
    resolve: (g, c) => g.setFromDeck(c.player, TH('罠')) },
  trap: { kind: 'destroy', trig: 'summon', text: '相手の召喚時：そのモンスターのATKが500以下なら破壊する。',
    cond: (g, c) => oppAtk(c) && g.atk(c.ev.mon) <= c.def.n.tMax, resolve: (g, c) => { if (g.atk(c.ev.mon) <= c.def.n.tMax) g.destroy(c.ev.mon, 'effect'); } } });

def({ id: 'captain', name: '伏兵の隊長', theme: '罠', atk: 500, n: { mBurn: 200, rec: 400 },
  monster: { kind: 'burn', text: '場にいる限り、自分が罠を発動するたび相手に200ダメージ。',
    on: { TRAPACT: (g, m, ev) => m.onField && ev.player === m.owner }, resolve: (g, c) => g.burn(1 - c.player, c.def.n.mBurn) },
  magic: { kind: 'revive', text: '自分の墓地の罠として使用済みのカード1枚を手札に加える。', hint: 'card',
    target: (g, c) => graveOf(g, c.player, (i) => i.lastUse === 'trap'), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  trap: { kind: 'recruit', trig: 'attack', text: '相手の攻撃宣言時：攻撃を無効にし、デッキからATK400以下のカード1枚を場に出す。',
    cond: (g, c) => oppAtk(c), resolve: (g, c) => { c.ev.negated = true; g.recruit(c.player, ANY(c.def.n.rec)); } } });

def({ id: 'warden', name: '封印の番人', theme: '罠', atk: 400, n: { tax: 200 },
  monster: { kind: 'static', text: '場にいる限り、相手が罠を発動するたび、その相手は200ダメージを受ける。', static: { trapTax: 200 } },
  magic: { kind: 'util', text: '相手のセットされている罠を全て破壊する。', can: (g, c) => g.p[opp(c)].traps.length > 0,
    resolve: (g, c) => { for (const t of g.p[opp(c)].traps.slice()) { g.move(t.inst, 'grave'); g.L && g.logOn && g.L('セット罠を破壊'); } } },
  trap: { kind: 'negate', trig: 'activate', text: '相手が罠を発動した時：その効果を無効にする。',
    cond: (g, c) => c.link.kind === 'trap', resolve: (g, c) => { c.link.negated = true; } } });

def({ id: 'assassin', name: '影の暗殺者', theme: '罠', atk: 600, n: { sMax: 300 },
  monster: { kind: 'static', text: 'このカードの攻撃宣言時、相手は罠を発動できない。', static: { noTrapOnAttack: true } },
  magic: { kind: 'removal', text: '相手のATK300以下のモンスター1体を破壊する。', hint: 'kill',
    target: (g, c) => enemy(g, c).filter((m) => g.atk(m) <= c.def.n.sMax), resolve: (g, c) => g.destroy(c.target, 'effect') },
  trap: { kind: 'bounce', trig: 'summon', text: '相手の召喚時：そのモンスターを持ち主の手札に戻す。',
    cond: (g, c) => oppAtk(c) && c.ev.mon.onField, resolve: (g, c) => g.bounce(c.ev.mon) } });

/* ================= 汎用 ================= */
def({ id: 'merchant', name: '流浪の商人', theme: '汎', atk: 200, n: {},
  monster: { kind: 'draw', text: '召喚時：カードを1枚ドローし、手札を1枚捨てる。(同名1ターン1度)',
    on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => { g.draw(c.player, 1); g.discard(c.player, 1); } },
  magic: { kind: 'draw', text: 'LP50を払い、手札を1枚捨て、カードを2枚ドローする。', can: (g, c) => g.p[c.player].hand.length >= 1 && g.hasLP(c.player, 50),
    resolve: (g, c) => { if (!g.payLP(c.player, 50)) return; g.discard(c.player, 1); g.draw(c.player, 2); } },   // v3.35 墓地肥やしがコストなしだったので、LP50を払う
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：カードを1枚ドローする。', cond: (g, c) => oppAtk(c), resolve: (g, c) => g.draw(c.player, 1) } });

def({ id: 'herald', name: '戦場の伝令', theme: '汎', atk: 300, n: { rec: 300, buff: 200, down: 300 },
  monster: { kind: 'recruit', text: '召喚時：デッキからATK300以下のカード1枚を場に出す。(同名1ターン1度)',
    on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => g.recruit(c.player, ANY(c.def.n.rec)) },
  magic: { kind: 'buff', text: '自分のモンスター全てのATKをこのターン+200する。', can: (g, c) => own(g, c).length > 0,
    resolve: (g, c) => { for (const m of own(g, c).slice()) g.addMod(m, c.def.n.buff, false); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃モンスターのATKをこのターン-300。',
    cond: (g, c) => oppAtk(c), resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.down, false) } });

def({ id: 'traveler', name: '次元の旅人', theme: '汎', atk: 400, n: {},
  monster: { kind: 'util', text: '召喚時：相手の墓地のカード1枚を除外し、カードを1枚ドローする。(同名1ターン1度)',
    on: { SUMMON: selfSummon }, opt: true,
    resolve: (g, c) => { const gr = g.p[1 - c.player].grave; if (!gr.length) return; const pk = g.pick(c.player, 'banish', '除外する相手の墓地のカード', U(gr)); g.banishInst(gr.find((i) => i.id === pk.id)); g.draw(c.player, 1); } },
  magic: { kind: 'util', text: '自分のモンスター1体を手札に戻し、カードを1枚ドローする。', hint: 'selfBounce',
    target: (g, c) => own(g, c).slice(), resolve: (g, c) => { if (g.bounce(c.target)) g.draw(c.player, 1); } },
  trap: { kind: 'bounce', trig: 'attack', text: '相手の攻撃宣言時：攻撃を無効にし、攻撃モンスターを持ち主の手札に戻す。',
    cond: (g, c) => oppAtk(c), resolve: (g, c) => { c.ev.negated = true; g.bounce(c.ev.attacker); } } });

def({ id: 'arbiter', name: '均衡の裁定者', theme: '汎', atk: 500, n: { cap: 3, maxKill: 2 },
  monster: { kind: 'static', text: '場にいる限り、相手は1ターンに3体までしかモンスターを場に出せない。', static: { summonCap: 3 } },
  magic: { kind: 'removal', text: '相手の場のモンスターが自分より多い場合、その差の数(最大2体)だけ、相手のATKの低いモンスターを破壊する。',
    can: (g, c) => enemy(g, c).length > own(g, c).length,
    resolve: (g, c) => { const k = Math.min(c.def.n.maxKill, enemy(g, c).length - own(g, c).length); const ts = enemy(g, c).slice().sort((a, b) => g.atk(a) - g.atk(b)).slice(0, Math.max(0, k)); for (const m of ts) g.destroy(m, 'effect'); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：相手の場のモンスターが自分より多ければ、攻撃を無効にする。',
    cond: (g, c) => oppAtk(c) && g.p[1 - c.player].field.length > own(g, c).length, resolve: (g, c) => { c.ev.negated = true; } } });

def({ id: 'golem', name: '岩石巨人', theme: '汎', atk: 700, n: { buff: 200, per: 150 },
  monster: { kind: 'static', text: 'このカードは相手の効果では破壊されない。', static: { effectImmune: true } },
  magic: { kind: 'buff', text: '自分のモンスター1体のATKを永続+200し、次の相手ターン終了時まで効果では破壊されない。', hint: 'buff',
    target: (g, c) => own(g, c).slice(), resolve: (g, c) => { g.addMod(c.target, c.def.n.buff, true); c.target.protectUntil = g.turn + 1; } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃モンスターのATKをこのターン、自分のモンスター数×150下げる。',
    cond: (g, c) => oppAtk(c) && own(g, c).length > 0, resolve: (g, c) => g.addMod(c.ev.attacker, -own(g, c).length * c.def.n.per, false) } });

/* ---- 組み立て ---- */
W3.BASE_DEFS = raw;
W3.THEME_ORDER = ['火', '森', '墓', '魔', '罠', '汎', '機', '傀', '女', '電', '盤', '輪', '神', '伏', '王', '寄', '形', '答', '継', '銀', '黒', '飽', '写', '蛇', '零', '狩', '刻', '砂', '呪', '逆', '閃', '墨', '骸', '借', '殲', '抵', '戦', '玩', '茶', '食', '屍', '資', '幻', '塔', '基', '玻', '月', '闘', '次', '反', '無', '札', '劇', '郵', '贈', '英', '爆', '免', '贋', '換', '融', '狂', '瓶', '盾', '黎', '蠱', '再', '監', '喰', '知', '均', '渡', '暴', '欲', '塚']   // v3.24 爆=巨星の最期 v3.22 札=トランプ兵 劇=三幕劇場 郵=漂流郵便局 贈=虚偽の贈り物 (抜けていると、デッキ構築・カード一覧にそのテーマの札が出ない);
/** パッチ形式: { id: { atk?: number, n?: {key:value} } } を適用したカードセットを返す(元定義は不変) */
/* 調整後の数値を説明文に反映する。元のn値→調整後n値の対応表で、文中の数字を置換する(同じ元値が別の値に対応する場合は置換しない) */
W3.syncText = function (d, nd, p) {
  const m = {}, bad = {};
  for (const k in d.n) { const b = d.n[k], q = nd.n[k]; if (typeof b !== 'number' || typeof q !== 'number' || b === q) continue; if (m[b] != null && m[b] !== q) bad[b] = 1; m[b] = q; }
  for (const b in bad) delete m[b];
  const rep = (t) => (typeof t === 'string' ? t.replace(/\d+/g, (x) => (m[x] != null ? String(m[x]) : x)) : t);
  const tx = p.text || {};
  for (const k of ['monster', 'magic', 'trap']) { const own = p[k] && p[k].text; nd[k] = Object.assign({}, nd[k], { text: own || tx[k] || rep(d[k].text) }); }
};
W3.buildCards = function (patch, label, opts) {
  const map = {}, list = [];
  const defsAll = raw.concat(opts && opts.ext && W3.EXT_DEFS ? W3.EXT_DEFS : [], opts && opts.weak && W3.WEAK_DEFS ? W3.WEAK_DEFS : [], opts && opts.late && W3.LATE_DEFS ? W3.LATE_DEFS : [], opts && opts.wipe && W3.WIPE_DEFS ? W3.WIPE_DEFS : [], opts && opts.extra && W3.EXTRA_DEFS ? W3.EXTRA_DEFS : [], opts && opts.six && W3.SIX_DEFS ? W3.SIX_DEFS : [], opts && opts.counter && W3.COUNTER_DEFS ? W3.COUNTER_DEFS : [], opts && opts.mecha && W3.MECHA_DEFS ? W3.MECHA_DEFS : [], opts && opts.puppet && W3.PUPPET_DEFS ? W3.PUPPET_DEFS : [], opts && opts.witch && W3.WITCH_DEFS ? W3.WITCH_DEFS : [], opts && opts.ai && W3.AI_DEFS ? W3.AI_DEFS : [], opts && opts.board && W3.BOARD_DEFS ? W3.BOARD_DEFS : [], opts && opts.wheel && W3.WHEEL_DEFS ? W3.WHEEL_DEFS : [], opts && opts.wheel && W3.GODS_DEFS ? W3.GODS_DEFS : [], opts && opts.maze && W3.MAZE_DEFS ? W3.MAZE_DEFS : [], opts && opts.chess && W3.CHESS_DEFS ? W3.CHESS_DEFS : [], opts && opts.garden && W3.GARDEN_DEFS ? W3.GARDEN_DEFS : [], opts && opts.dolls && W3.DOLLS_DEFS ? W3.DOLLS_DEFS : [], opts && opts.answer && W3.ANSWER_DEFS ? W3.ANSWER_DEFS : [], opts && opts.legacy && W3.LEGACY_DEFS ? W3.LEGACY_DEFS : [], opts && opts.silver && W3.SILVER_DEFS ? W3.SILVER_DEFS : [], opts && opts.black && W3.BLACK_DEFS ? W3.BLACK_DEFS : [], opts && opts.overload && W3.OVERLOAD_DEFS ? W3.OVERLOAD_DEFS : [], opts && opts.copycat && W3.COPYCAT_DEFS ? W3.COPYCAT_DEFS : [], opts && opts.uroboros && W3.UROBOROS_DEFS ? W3.UROBOROS_DEFS : [], opts && opts.zerograve && W3.ZEROGRAVE_DEFS ? W3.ZEROGRAVE_DEFS : [], opts && opts.hunter && W3.HUNTER_DEFS ? W3.HUNTER_DEFS : [], opts && opts.clock && W3.CLOCK_DEFS ? W3.CLOCK_DEFS : [], opts && opts.sand && W3.SAND_DEFS ? W3.SAND_DEFS : [], opts && opts.curse && W3.CURSE_DEFS ? W3.CURSE_DEFS : [], opts && opts.tri && W3.TRI_DEFS ? W3.TRI_DEFS : [], opts && opts.tri && W3.KG_DEFS ? W3.KG_DEFS : [], opts && opts.tri && W3.FD_DEFS ? W3.FD_DEFS : [], opts && opts.tri && W3.ANN_DEFS ? W3.ANN_DEFS : [], opts && opts.tri && W3.RS_DEFS ? W3.RS_DEFS : [], opts && opts.tri && W3.EW_DEFS ? W3.EW_DEFS : [], opts && opts.tri && W3.TT_DEFS ? W3.TT_DEFS : [], opts && opts.tri && W3.TEA_DEFS ? W3.TEA_DEFS : [], opts && opts.tri && W3.STAGE_DEFS ? W3.STAGE_DEFS : [], opts && opts.tri && W3.TRUMP_DEFS ? W3.TRUMP_DEFS : [], opts && opts.tri && W3.POST_DEFS ? W3.POST_DEFS : [], opts && opts.tri && W3.HS_DEFS ? W3.HS_DEFS : [], opts && opts.tri && W3.VAL_DEFS ? W3.VAL_DEFS : [], opts && opts.tri && W3.ME_DEFS ? W3.ME_DEFS : [], opts && opts.tri && W3.IL_DEFS ? W3.IL_DEFS : [], opts && opts.tri && W3.UNION_DEFS ? W3.UNION_DEFS : [], opts && opts.tri && W3.NC_DEFS ? W3.NC_DEFS : [], opts && opts.tri && W3.RES_DEFS ? W3.RES_DEFS : [], opts && opts.tri && W3.BB_DEFS ? W3.BB_DEFS : [], opts && opts.tri && W3.STD_DEFS ? W3.STD_DEFS : [], opts && opts.tri && W3.EG_DEFS ? W3.EG_DEFS : [], opts && opts.tri && W3.LUNA_DEFS ? W3.LUNA_DEFS : [], opts && opts.tri && W3.AR_DEFS ? W3.AR_DEFS : [], opts && opts.tri && W3.EAT_DEFS ? W3.EAT_DEFS : [], opts && opts.tri && W3.DIM_DEFS ? W3.DIM_DEFS : [], opts && opts.tri && W3.SB_DEFS ? W3.SB_DEFS : [], opts && opts.tri && W3.IM_DEFS ? W3.IM_DEFS : [], opts && opts.tri && W3.OC_DEFS ? W3.OC_DEFS : [], opts && opts.tri && W3.CT_DEFS ? W3.CT_DEFS : [], opts && opts.tri && W3.LQ_DEFS ? W3.LQ_DEFS : [], opts && opts.tri && W3.BS_DEFS ? W3.BS_DEFS : [], opts && opts.tri && W3.SH_DEFS ? W3.SH_DEFS : [], opts && opts.tri && W3.PT_DEFS ? W3.PT_DEFS : [], opts && opts.tri && W3.KD_DEFS ? W3.KD_DEFS : [], opts && opts.tri && W3.RB_DEFS ? W3.RB_DEFS : [], opts && opts.tri && W3.AG_DEFS ? W3.AG_DEFS : [], opts && opts.tri && W3.KX_DEFS ? W3.KX_DEFS : [], opts && opts.tri && W3.WB_DEFS ? W3.WB_DEFS : [], opts && opts.tri && W3.FA_DEFS ? W3.FA_DEFS : [], opts && opts.tri && W3.RW_DEFS ? W3.RW_DEFS : [], opts && opts.tri && W3.RN_DEFS ? W3.RN_DEFS : [], opts && opts.tri && W3.TK_DEFS ? W3.TK_DEFS : []);
  for (const d of defsAll) {
    const p = (patch && patch[d.id]) || {};
    if (p.retired) continue;   // 廃止カード(v3.9 No.061 戦場の伝令): 札の一覧にも出ない
    const nd = Object.assign({}, d, { atk: p.atk != null ? p.atk : d.atk, n: Object.assign({}, d.n, p.n || {}) });
    if (p.theme) nd.theme = p.theme;   // v3.19 カテゴリの移し替え(汎用→無所属)
    if (p.extra && d.extra) nd.extra = Object.assign({}, d.extra, p.extra);   // エクストラ札の素材条件の調整
    for (const k of ['monster', 'magic', 'trap']) if (p[k]) nd[k] = Object.assign({}, d[k], p[k]);   // v1.3/v1.4: 各用途の条件/効果の差し替え
    if (p.n || p.trap || p.magic || p.monster || p.extra) { W3.syncText(d, nd, p); }                      // 説明文の数値を実際の値に合わせる
    map[d.id] = nd; list.push(nd);
  }
  if (opts && opts.tri && W3.applyShortText) W3.applyShortText(map);   // v3.9c 説明文の短縮(効果以外の補足を削る)
  return { map, list, label: label || 'v1.0' };
};
})();
