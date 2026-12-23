/* カウンター型(仕掛けで迎え撃つ)のカード4枚(v1.6)。元の定義には手を入れない(opts.counter)。数値は v1.5 のスケール。
 * 新効果(どれも「召喚として場にいる間」の能力。エンジンの呼び出し口は engine.js の afterTrap / ambush):
 *   迎撃成長  counter_growth : 自分の仕掛けの効果が解決されるたび、このカードのATK+50(最大+200・場を離れるとリセット)   → 影罠の技師
 *   待ち伏せ  ambush_wait    : 相手ターン終了時、自分の仕掛けがそのターンに1枚も発動していなければ、1枚ドロー(1ターンに最大1回)  → 沈黙の予言者
 *   迎撃ダメージ             : 相手ターン中、自分の仕掛けが解決されるたび相手に50ダメージ(1ターン100まで・同名共有)        → 鎖盾の守護者
 *   連環      counter_chain  : 同じ相手ターンに自分の仕掛けが2枚解決されたとき(2枚目の解決後)、相手に150ダメージ(1ターンに1回)  → 報復の暗殺者
 *   仕掛け回収 trap_recycle  : 呪文で、墓地の罠テーマのカードを1枚手札に加える(既存の salvageInst を再利用。往復で何度も回らないよう1ターン1度) → 影罠の技師 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field, opp = (c) => 1 - c.player;
const oppAtk = (c) => c.ev.player !== c.player;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const raw = []; const def = (o) => raw.push(o);

def({ id: 'shadowtech', name: '影罠の技師', theme: '罠', atk: 100, n: { step: 50, cap: 200 },
  monster: { kind: 'grow', statKey: 'cgrow', text: '迎撃成長：自分の仕掛けの効果が解決されるたび、このカードのATK+50。(最大+200・場を離れると元に戻る)',
    selfBonus: (g, m) => m.cgrow || 0,
    counter: (g, m) => { const b = m.cgrow || 0; m.cgrow = Math.min(m.def.n.cap, b + m.def.n.step); if (m.cgrow > b) { g.stat('cgrow', m.owner); g.stat('cgrowAtk', m.owner, m.cgrow - b); g.logOn && g.L(`${m.def.name} が迎撃成長 ATK+${m.cgrow - b} → ${g.atk(m)}`); } } },
  magic: { kind: 'revive', text: '自分の墓地の罠テーマのカード1枚を手札に加える。(1ターンに1度)', hint: 'card', can: (g, c) => g.limitUsed(c.player, 'recycle') < 1,   // 往復(A→B→A…)で何度も回るのを防ぐ。既存の墓地回収には通常の回数制限がないため、この効果だけ1ターン1度(同名共有)
    target: (g, c) => graveOf(g, c.player, (i) => i.def.theme === '罠'), resolve: (g, c) => { g.limitInc(c.player, 'recycle'); if (g.salvageInst(c.player, c.target)) g.stat('recycle', c.player); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: (g, c) => oppAtk(c), resolve: (g, c) => { c.ev.negated = true; } } });

def({ id: 'silentseer', name: '沈黙の予言者', theme: '魔', atk: 100, n: { aDraw: 1 },
  monster: { kind: 'draw', ambush: true, text: '待ち伏せ：相手ターン終了時、そのターンに自分の仕掛けが1枚も発動していなければ、カードを1枚引く。(1ターンに最大1回)' },
  magic: { kind: 'draw', text: 'カードを1枚引く。', resolve: (g, c) => g.draw(c.player, 1) },
  trap: { kind: 'negate', trig: 'activate', text: '相手が魔法を発動したとき：その効果を無効にする。', cond: (g, c) => c.link.kind === 'magic', resolve: (g, c) => { c.link.negated = true; } } });

def({ id: 'chainguard', name: '鎖盾の守護者', theme: '罠', atk: 200, n: { dmg: 50, perTurn: 2, buff: 100, tDown: 200 },
  monster: { kind: 'burn', text: '相手ターン中、自分の仕掛けの効果が解決されるたび、相手に50ダメージ。(1ターンに100まで)',
    counter: (g, m) => { if (g.active === m.owner || g.limitUsed(m.owner, 'chainguard') >= m.def.n.perTurn) return; g.limitInc(m.owner, 'chainguard'); g.stat('guardDmg', m.owner, m.def.n.dmg); g.burn(1 - m.owner, m.def.n.dmg); } },
  magic: { kind: 'buff', text: '自分のモンスター1体のATKを永続+100する。', hint: 'buff', target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, c.def.n.buff, true) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKを永続-200する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tDown, true) } });

def({ id: 'avenger', name: '報復の暗殺者', theme: '罠', atk: 150, n: { dmg: 150, down: 100 },
  monster: { kind: 'burn', comboKey: 'avenger', text: '連環：同じ相手ターンに自分の仕掛けの効果が2枚解決されたとき、相手に150ダメージ。(1ターンに1度)',
    counter: (g, m, info) => { if (info.n !== 2 || g.active === m.owner || g.limitUsed(m.owner, 'avenger') >= 1) return; g.limitInc(m.owner, 'avenger'); g.stat('chainDmg', m.owner, m.def.n.dmg); g.stat('chain2', m.owner); g.burn(1 - m.owner, m.def.n.dmg); } },
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKを永続-100する。', hint: 'debuff', target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.down, true) },
  trap: { kind: 'bounce', trig: 'summon', text: '相手の召喚時：そのモンスターを持ち主の手札に戻す。', cond: (g, c) => oppAtk(c) && c.ev.mon.onField, resolve: (g, c) => g.bounce(c.ev.mon) } });

W3.COUNTER_DEFS = raw; W3.COUNTER_IDS = raw.map((d) => d.id);
})();
