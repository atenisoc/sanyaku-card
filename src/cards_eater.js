/* 「食らう」カード (v3.15 収録のみ・どのデッキにも入れていない。デッキに入れるのは後で決める)。
 * ソウルイーター: 相手モンスター1体を破壊し、そのATKと同じ効果のないトークン「◯◯の抜け殻」を相手の場に出す(相手の効果は消える)。合成素材に相手の場のトークンを使う拡張は後日。
 * パワーイーター: このターン、相手モンスター1体のATKを0にする。そのモンスターの戦闘で、持ち主は戦闘ダメージを受けない(除去用)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const foe = (g, c) => g.p[1 - c.player].field, oppAtk = (c) => c.ev.player !== c.player, selfSummon = (g, m, ev) => ev.mon === m;
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '食', n: {} }, o));
const eat = (g, victim) => {   // 破壊 → 破壊直前の現在ATKと同じ値の抜け殻(名前「◯◯の抜け殻」)を、破壊した相手の場に出す
  const p = victim.owner, atk = g.atk(victim), nm = victim.def.name; if (!g.destroy(victim, 'effect')) return false;
  if (atk > 0 && g.canSummon(p)) { const inst = g.mk('eshell', p); inst.def = Object.assign({}, inst.def, { name: nm + 'の抜け殻' }); const m = g.summon(p, inst, 'special'); if (m) g.addMod(m, atk, true); } return true;
};
def({ id: 'eshell', name: '抜け殻', atk: 0, token: true,
  monster: { kind: 'none', text: '食われた魂の抜け殻。固有の能力はない。場を離れると消える。' },
  magic: { kind: 'util', text: '(使えない)', resolve: () => {} },
  trap: { kind: 'x', trig: 'attack', text: '(使えない)', cond: () => false, resolve: () => {} } });
def({ id: 'soulater', name: 'ソウルイーター', atk: 100,
  monster: { kind: 'removal', hint: 'kill', text: '召喚時：相手のモンスター1体を破壊し、そのATKと同じ効果のない「抜け殻」を相手の場に出す。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, target: (g, c) => foe(g, c), resolve: (g, c) => eat(g, c.target) },
  magic: { kind: 'removal', hint: 'kill', text: '相手のモンスター1体を破壊し、そのATKと同じ効果のない「抜け殻」を相手の場に出す。', target: (g, c) => foe(g, c), resolve: (g, c) => eat(g, c.target) },
  trap: { kind: 'removal', trig: 'summon', text: '相手の召喚時：そのモンスターを破壊し、そのATKと同じ効果のない「抜け殻」を相手の場に出す。', cond: (g, c) => oppAtk(c) && c.ev.mon.onField, resolve: (g, c) => eat(g, c.ev.mon) } });
def({ id: 'poweater', name: 'パワーイーター', atk: 100, n: { down: 100 },
  monster: { kind: 'debuff', hint: 'debuff', text: '召喚時：相手のモンスター1体のATKを永続-100する。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.down, true) },
  magic: { kind: 'debuff', hint: 'debuff', text: 'このターン、相手のモンスター1体のATKを0にする。そのモンスターの戦闘で、その持ち主は戦闘ダメージを受けない。', target: (g, c) => foe(g, c), resolve: (g, c) => { const t = c.target; g.addMod(t, -g.atk(t), false); t.noBdT = g.turn; } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン0にする。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -g.atk(c.ev.attacker), false) } });
W3.EAT_DEFS = raw; W3.EAT_IDS = raw.map((d) => d.id);
})();
