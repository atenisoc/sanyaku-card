/* 捕食庭園 (v2.5): 相手の召喚体のATKを吸い取って「養分」を貯め、その養分で自分の召喚体を育てる・増やす・回復する・ドローする。
 * 下級9種(ATK0〜100) + エクストラ3種。元の定義には手を入れない(opts.garden)。
 *
 * 養分(engine.js): 養分を持つのは、このテーマの札が入っているデッキだけ(初期0・最大6・ターンをまたいで保持・0になっても負けない)。
 *   吸収(drain/absorb): 相手の召喚体のATKを下げる。実際に下がった量(ATK0未満には下がらない)だけを参照し、「吸収」のときだけ、実際の低下量100につき養分1(端数切り捨て)。
 *     耐性で下げられなければ養分は得られない。「ATK低下」(養分なし)の効果もあり、どちらも ATK を永続で下げる(相手の召喚体は場に残る)。
 *   起動能力(monster.ability): 場にいる自分のモンスターの、自分ターンに1回の能力。養分を払うものがある。準備フェイズに画面のボタンで使う。
 * 相手の操作権は奪わない(傀儡支配と違う)。自分の墓地の枚数にも依存しない(墓地進化と違う)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field, opp = (c) => 1 - c.player;
const oppAtk = (c) => c.ev.player !== c.player;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const LOW = (i) => i.def.theme === '寄' && !i.def.extra;
const selfSummon = (g, m, ev) => ev.mon === m;
const absorbable = (g, c) => foe(g, c).filter((m) => g.atk(m) > 0);
const ENV = (typeof process !== 'undefined' && process.env && process.env.GD) ? JSON.parse(process.env.GD) : {};   // 実験用: 例 GD='{"abs":150}'
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '寄' }, o, { atk: o.atk + (ENV.atkAdd || 0) }));
const PCOST = ENV.pcost != null ? ENV.pcost : 1;   // 毒液の花弁の仕掛け(攻撃無効)の養分
const ABS = ENV.abs != null ? ENV.abs : 200;   // 吸収量(固定200: 元案は100。100では弱すぎたため。docs/GARDEN_v2.5.md)

/* ① 寄生の胞子: 基本の養分源 */
def({ id: 'psspore', name: '寄生の胞子', atk: 0, n: { abs: ABS },
  monster: { kind: 'debuff', text: '召喚時：相手のモンスター1体のATKを200吸収する。(実際に下がった量100につき養分+1) (同名1ターン1度)', hint: 'debuff', on: { SUMMON: selfSummon }, opt: true, target: absorbable, resolve: (g, c) => g.absorb(c.player, c.target, c.def.n.abs) },
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKを200吸収する。(実際に下がった量100につき養分+1)', hint: 'debuff', target: absorbable, resolve: (g, c) => g.absorb(c.player, c.target, c.def.n.abs) },
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：その召喚体のATKを200吸収する。(実際に下がった量100につき養分+1)', cond: (g, c) => oppAtk(c) && c.ev.mon.onField && g.atk(c.ev.mon) > 0, resolve: (g, c) => g.absorb(c.player, c.ev.mon, c.def.n.abs) } });

/* ② 吸血の蔦: 養分で自分が育つ */
def({ id: 'psvine', name: '吸血の蔦', atk: 50, n: { cost: 1, step: 50, cap: 150, abs: ABS },
  monster: { kind: 'grow', statKey: 'vgrow', text: '【能力】自分ターンに1回、養分1を消費して、このカードのATKを永続+50する。(累計+150まで・場を離れると元に戻る)', selfBonus: (g, m) => m.vgrow || 0,
    ability: { cost: 1, label: 'このカードのATK+50(永続・累計+150まで)', can: (g, m) => (m.vgrow || 0) < m.def.n.cap, resolve: (g, m) => { m.vgrow = Math.min(m.def.n.cap, (m.vgrow || 0) + m.def.n.step); g.stat('vineGrow', m.owner, m.def.n.step); g.fx({ t: 'mod', uid: m.uid, amt: m.def.n.step }); } } },
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKを200吸収する。(実際に下がった量100につき養分+1)', hint: 'debuff', target: absorbable, resolve: (g, c) => g.absorb(c.player, c.target, c.def.n.abs) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKを200吸収する。(実際に下がった量100につき養分+1)', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField && g.atk(c.ev.attacker) > 0, resolve: (g, c) => g.absorb(c.player, c.ev.attacker, c.def.n.abs) } });

/* ③ 腐蝕の花: 相手の展開から利益を得る */
def({ id: 'psflower', name: '腐蝕の花', atk: 0, n: { abs: ABS },
  monster: { kind: 'debuff', text: '相手が召喚したとき：その召喚体のATKを200吸収する。(実際に下がった量100につき養分+1) (1ターンに1度)', on: { SUMMON: (g, m, ev) => ev.player !== m.owner && ev.mon.onField && g.atk(ev.mon) > 0 }, opt: true, resolve: (g, c) => g.absorb(c.player, c.ev.mon, c.def.n.abs) },
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKを永続-200する。(養分は得られない)', hint: 'debuff', target: absorbable, resolve: (g, c) => g.drain(c.player, c.target, c.def.n.abs, false) },
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：その召喚体のATKを200吸収する。(実際に下がった量100につき養分+1)', cond: (g, c) => oppAtk(c) && c.ev.mon.onField && g.atk(c.ev.mon) > 0, resolve: (g, c) => g.absorb(c.player, c.ev.mon, c.def.n.abs) } });

/* ④ 捕食の幼芽: 展開 */
def({ id: 'psbud', name: '捕食の幼芽', atk: 50, n: { cost: 2, rcost: 1 },
  monster: { kind: 'recruit', text: '【能力】自分ターンに1回、養分2を消費して、手札の捕食庭園の下級1体を場に出す。',
    ability: { cost: 2, label: '手札の捕食庭園の下級1体を特殊召喚', can: (g, m) => g.canSummon(m.owner) && g.p[m.owner].hand.some(LOW), resolve: (g, m) => { const l = U(g.p[m.owner].hand.filter(LOW)); const t = g.pick(m.owner, 'card', '場に出すカードを選択', l); if (t) g.summon(m.owner, t, 'special'); } } },
  magic: { kind: 'search', text: 'デッキから捕食庭園の下級1枚を手札に加える。', can: (g, c) => g.deckHas(c.player, LOW), resolve: (g, c) => g.search(c.player, LOW) },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：養分1を消費して、自分の墓地の捕食庭園の下級1体を場に出す。', cond: (g, c) => c.ev.player === c.player && g.hasNut(c.player, 1) && g.canSummon(c.player) && graveOf(g, c.player, LOW).length > 0, resolve: (g, c) => { if (g.payNut(c.player, c.def.n.rcost)) g.revive(c.player, LOW); } } });

/* ⑤ 毒液の花弁: 防御と小ダメージ */
def({ id: 'pspetal', name: '毒液の花弁', atk: 0, n: { cost: 2, dmg: 100, abs: ABS },
  monster: { kind: 'burn', text: '【能力】自分ターンに1回、養分2を消費して、相手に100ダメージを与える。',
    ability: { cost: 2, label: '相手に100ダメージ', resolve: (g, m) => g.burn(1 - m.owner, m.def.n.dmg) } },
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKを200吸収する。(実際に下がった量100につき養分+1)', hint: 'debuff', target: absorbable, resolve: (g, c) => g.absorb(c.player, c.target, c.def.n.abs) },
  trap: { kind: 'negateAttack', trig: 'attack', text: `相手の攻撃宣言時：養分${PCOST}を消費して、その攻撃を無効にする。`, cond: (g, c) => oppAtk(c) && g.hasNut(c.player, PCOST), resolve: (g, c) => { if (g.payNut(c.player, PCOST)) c.ev.negated = true; } } });

/* ⑥ 菌糸の使徒: 手札維持 */
def({ id: 'psfungus', name: '菌糸の使徒', atk: 0, n: { cost: 2 },
  monster: { kind: 'draw', text: '【能力】自分ターンに1回、養分2を消費して、カードを1枚引く。',
    ability: { cost: 2, label: 'カードを1枚引く', can: (g, m) => g.p[m.owner].deck.length > 0, resolve: (g, m) => { g.draw(m.owner, 1); } } },
  magic: { kind: 'revive', text: '自分の墓地の捕食庭園の下級1枚を手札に加える。', hint: 'card', target: (g, c) => graveOf(g, c.player, LOW), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  trap: { kind: 'draw', trig: 'activate', text: '相手が呪文を発動したとき：カードを1枚引く。', cond: (g, c) => c.link.kind === 'magic', resolve: (g, c) => { g.draw(c.player, 1); } } });

/* ⑦ 根喰いの魔女: 相手の戦力を利用して戦う */
def({ id: 'pswitch', name: '根喰いの魔女', atk: 100, n: { abs: ABS, up: 50 },
  monster: { kind: 'debuff', text: '【能力】自分ターンに1回、相手のATK100以上のモンスター1体のATKを200吸収し(実際に下がった量100につき養分+1)、このカードのATKをこのターンだけ+50する。',
    ability: { cost: 0, label: '相手のATK100以上の1体から100吸収・自身ATK+50(ターン終了まで)', can: (g, m) => g.p[1 - m.owner].field.some((x) => g.atk(x) >= 100), resolve: (g, m) => { const l = g.p[1 - m.owner].field.filter((x) => g.atk(x) >= 100); const t = g.pick(m.owner, 'debuff', '吸収する対象を選択', l, { def: m.def, k: 'M' }); if (t && g.absorb(m.owner, t, m.def.n.abs) > 0) g.addMod(m, m.def.n.up, false); } } },
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKを永続-200し(養分は得られない)、自分のモンスター1体のATKを永続+50する。', hint: 'debuff', target: absorbable, resolve: (g, c) => { g.drain(c.player, c.target, c.def.n.abs, false); const o = own(g, c); if (o.length) { const t = g.pick(c.player, 'buff', '強化するモンスターを選択', o, { def: c.def, k: 'S' }); g.addMod(t, c.def.n.up, true); } } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKを200吸収する。(実際に下がった量100につき養分+1)', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField && g.atk(c.ev.attacker) > 0, resolve: (g, c) => g.absorb(c.player, c.ev.attacker, c.def.n.abs) } });

/* ⑧ 共生の妖精: 持久戦 */
def({ id: 'psfairy', name: '共生の妖精', atk: 50, n: { cost: 1, heal: 100, heal2: 200 },
  monster: { kind: 'heal', text: '【能力】自分ターンに1回、養分1を消費して、自分のHPを100回復する。',
    ability: { cost: 1, label: '自分のHPを100回復', can: (g, m) => g.p[m.owner].hp < W3.CFG.HP, resolve: (g, m) => g.heal(m.owner, m.def.n.heal) } },
  magic: { kind: 'heal', text: '自分のHPを200回復する。', resolve: (g, c) => g.heal(c.player, c.def.n.heal2) },
  trap: { kind: 'heal', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：養分1を消費して、自分のHPを100回復する。', cond: (g, c) => c.ev.player === c.player && g.hasNut(c.player, 1), resolve: (g, c) => { if (g.payNut(c.player, 1)) g.heal(c.player, c.def.n.heal); } } });

/* ⑨ 花葬の司祭: 弱体化からの除去 */
def({ id: 'pspriest', name: '花葬の司祭', atk: 0, n: { max: 150, down: ABS },
  monster: { kind: 'static', text: '相手のATKが下がっているモンスターが破壊されたとき：養分+1。(1ターンに1度)', on: { DESTROYED: (g, m, ev) => ev.mon.owner !== m.owner && !!ev.mon.drained }, opt: true, resolve: (g, c) => { g.gainNut(c.player, 1); } },
  magic: { kind: 'destroy', text: '相手のATK150以下のモンスター1体を破壊する。', hint: 'debuff', target: (g, c) => foe(g, c).filter((m) => g.atk(m) <= c.def.n.max), resolve: (g, c) => { g.destroy(c.target, 'effect'); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKを永続-200する。(養分は得られない)', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField && g.atk(c.ev.attacker) > 0, resolve: (g, c) => g.drain(c.player, c.ev.attacker, c.def.n.down, false) } });

/* ================= エクストラ: 捕食植物 (合成召喚) ================= */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '寄', magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (n, o) => Object.assign({ theme: '寄', n, once: true, noReuse: true, atkCap: 350, exclusive: true }, o || {});
const nutOf = (g, m) => g.p[m.owner].nut || 0;

xdef({ id: 'xpsvenora', name: '捕食花竜ヴェノーラ', atk: 150, extra: X(2), n: {},
  monster: { kind: 'grow', statKey: 'venora', text: '【合成: 捕食庭園の下級2体】自分の養分1につき、このカードのATK+50。(最大350・養分を使うとATKも下がる)', selfBonus: (g, m) => nutOf(g, m) * 50 } });

xdef({ id: 'xpsmeria', name: '寄生女王メリア', atk: 200, extra: X(2), n: { heal: 100, cap: 2 },
  monster: { kind: 'heal', text: '【合成: 捕食庭園の下級2体】自分の吸収で、相手のATKが100以上下がったとき：自分のHPを100回復する。(1ターンに200まで)',
    onAbsorb: (g, m, real) => { if (real < 100 || g.limitUsed(m.owner, 'meria') >= m.def.n.cap) return; g.limitInc(m.owner, 'meria'); g.stat('meriaHeal', m.owner, m.def.n.heal); g.heal(m.owner, m.def.n.heal); } } });

xdef({ id: 'xpsyugnes', name: '飢餓樹ユグネス', atk: 250, extra: X(3, { atkCap: 400 }), n: { cost: 3, bonus: 100 },
  monster: { kind: 'removal', statKey: 'yugnes', text: '【合成: 捕食庭園の下級3体】自分の養分が4以上なら、このカードのATK+100。(最大400)\n【能力】自分ターンに1回、養分3を消費して、相手のモンスター1体を破壊する。',
    selfBonus: (g, m) => (nutOf(g, m) >= 4 ? m.def.n.bonus : 0),
    ability: { cost: 3, label: '相手のモンスター1体を破壊', can: (g, m) => g.p[1 - m.owner].field.length > 0, resolve: (g, m) => { const l = g.p[1 - m.owner].field; const t = g.pick(m.owner, 'debuff', '破壊する対象を選択', l, { def: m.def, k: 'M' }); if (t) g.destroy(t, 'effect'); } } } });

W3.GARDEN_DEFS = raw; W3.GARDEN_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.GARDEN_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
