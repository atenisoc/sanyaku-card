/* 魂狩りの記録 (ソウルハンター) (v3.5 試作): 「狩った魂は消えない。その戦歴が、次の狩人を強くする。」
 * 自分の召喚体が「戦闘」で相手の召喚体を破壊した累計数(討伐数)を、プレイヤーごとに記録し、その数で札の能力が段階的に解放される。下級8種 + エクストラ3種。
 *
 * 【討伐数】engine.js: g.p[p].kills(対戦開始時0・対戦中は累積・減らない・蘇生しても減らない・次の対戦へは引き継がない)。
 *   戦闘破壊のたびに +1(攻撃側でも防御側でも、実際に倒した側の持ち主に)。相打ちは双方に+1。
 *   数えないもの: 効果破壊・呪文/仕掛けによる破壊・自壊・合成素材として墓地へ送ること・同士討ち(自分の召喚どうし)。1回の戦闘破壊は1回だけ数える(destroy() が成功したときに1度だけ呼ぶ)。
 *   段階: 1=初討伐(サーチ・回収) / 3=熟練狩人(弱体化・妨害) / 5=伝説の狩人 / 8=神狩り。
 * 【ATK補正の計画】攻撃宣言時に働くATK補正(見習い狩人の+100、首狩りの-150など)は、monster.atkDecl(g, m, target) でも返す。COMが戦闘前に勝てるかを計算するときに使う。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const HN = (i) => !!i.def.hn && !i.def.extra;
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '狩', hn: true }, o));
const kc = (g, p) => g.p[p].kills || 0;
W3.HN_KILLS = kc;
const graveHN = (g, p) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(HN)));
const selfSummon = (g, m, ev) => ev.mon === m;
const buffOne = (g, c, amt, perm) => { const l = own(g, c); if (!l.length) return; const t = g.pick(c.player, 'buff', 'ATKを上げる対象を選択', l, { def: c.def, k: 'M' }); if (t) g.addMod(t, amt, !!perm); };
const weakenOne = (g, c, amt) => { const l = foe(g, c).filter((m) => !g.immune(m) && g.atk(m) > 0); if (!l.length) return; const t = g.pick(c.player, 'debuff', '弱体化する対象を選択', l, { def: c.def, k: 'M' }); if (t) g.addMod(t, -amt, false); };
const salvageHN = (g, c) => { const l = graveHN(g, c.player); if (!l.length) return null; const t = g.pick(c.player, 'card', '回収する狩人を選択', l); return t ? (g.salvageInst(c.player, g.p[c.player].grave.find((i) => i.id === t.id) || t) ? t : null) : null; };
/* 攻撃宣言時の補正(ATTACK を自分が起こしたとき) */
const onAtk = (g, m, ev) => ev.attacker === m;

/* ① 見習い狩人 */
def({ id: 'hnrookie', name: '見習い狩人', atk: 100, n: { self: 100, buff: 100, tdown: 100 },
  monster: { kind: 'buff', text: '攻撃宣言時：このターン、このカードのATK+100。(討伐数に関係なく使える)', on: { ATTACK: onAtk }, resolve: (g, c) => { if (c.mon && c.mon.onField) g.addMod(c.mon, c.def.n.self, false); }, atkDecl: (g, m, tgt) => ({ self: m.def.n.self, foe: 0 }) },
  magic: { kind: 'buff', hint: 'buff', text: '自分のモンスター1体のATKをこのターン+100する。', can: (g, c) => own(g, c).length > 0, resolve: (g, c) => buffOne(g, c, c.def.n.buff, false) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tdown, false) } });

/* ② 魂の記録官 */
def({ id: 'hnrecorder', name: '魂の記録官', atk: 0, n: {},
  monster: { kind: 'revive', hint: 'card', text: '召喚時：討伐数が1以上なら、自分の墓地の魂狩りの下級1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && kc(g, m.owner) >= 1 && graveHN(g, m.owner).length > 0 }, opt: true, resolve: (g, c) => { if (kc(g, c.player) >= 1) salvageHN(g, c); } },
  magic: { kind: 'draw', text: '討伐数が1以上なら、カードを1枚引く。', can: (g, c) => kc(g, c.player) >= 1 && g.p[c.player].deck.length > 0, resolve: (g, c) => { if (kc(g, c.player) >= 1) g.draw(c.player, 1); } },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：討伐数が1以上なら、カードを1枚引く。', cond: (g, c) => c.ev.player === c.player && kc(g, c.player) >= 1 && g.p[c.player].deck.length > 0, resolve: (g, c) => { if (kc(g, c.player) >= 1) g.draw(c.player, 1); } } });

/* ③ 連狩の射手 */
def({ id: 'hnarcher', name: '連狩の射手', atk: 100, n: { up: 100, down: 100, tdown: 150 },
  monster: { kind: 'grow', text: '討伐数が1以上のとき、このカードのATK+100。', selfBonus: (g, m) => (!m.ctrl && kc(g, m.owner) >= 1 ? m.def.n.up : 0) },
  magic: { kind: 'debuff', hint: 'debuff', text: '相手のモンスター1体のATKをこのターン-100する。', can: (g, c) => foe(g, c).length > 0, resolve: (g, c) => weakenOne(g, c, c.def.n.down) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-150する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tdown, false) } });

/* ④ 首狩りの執行者 */
def({ id: 'hnexec', name: '首狩りの執行者', atk: 150, n: { down: 150, sdown: 200 },
  monster: { kind: 'debuff', text: '攻撃宣言時：討伐数が3以上なら、戦闘する相手のATKをこのターン-150する。', on: { ATTACK: (g, m, ev) => ev.attacker === m && !!ev.target && kc(g, m.owner) >= 3 }, resolve: (g, c) => { const t = c.ev.target; if (kc(g, c.player) >= 3 && t && t.onField) g.addMod(t, -c.def.n.down, false); }, atkDecl: (g, m, tgt) => ({ self: 0, foe: kc(g, m.owner) >= 3 && tgt ? m.def.n.down : 0 }) },
  magic: { kind: 'debuff', hint: 'debuff', text: '討伐数が3以上なら、相手のモンスター1体のATKをこのターン-200する。', can: (g, c) => kc(g, c.player) >= 3 && foe(g, c).length > 0, resolve: (g, c) => { if (kc(g, c.player) >= 3) weakenOne(g, c, c.def.n.sdown); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：討伐数が3以上なら、その攻撃を無効にする。', cond: (g, c) => oppAtk(c) && kc(g, c.player) >= 3, resolve: (g, c) => { if (kc(g, c.player) >= 3) c.ev.negated = true; } } });

/* ⑤ 狩猟の軍師 */
def({ id: 'hnstrategist', name: '狩猟の軍師', atk: 50, n: { buff: 100, tdown: 150 },
  monster: { kind: 'search', text: '召喚時：討伐数が1以上なら、デッキから魂狩りの下級1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && kc(g, m.owner) >= 1 && g.deckCands(m.owner, HN).length > 0 }, opt: true, resolve: (g, c) => { if (kc(g, c.player) >= 1) g.search(c.player, HN); } },
  magic: { kind: 'buff', hint: 'buff', text: '自分のモンスター1体のATKをこのターン+100する。', can: (g, c) => own(g, c).length > 0, resolve: (g, c) => buffOne(g, c, c.def.n.buff, false) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：討伐数が3以上なら、攻撃してきたモンスターのATKをこのターン-150する。', cond: (g, c) => oppAtk(c) && kc(g, c.player) >= 3 && c.ev.attacker.onField, resolve: (g, c) => { if (kc(g, c.player) >= 3) g.addMod(c.ev.attacker, -c.def.n.tdown, false); } } });

/* ⑥ 骨面の追跡者 */
def({ id: 'hntracker', name: '骨面の追跡者', atk: 100, n: {},
  monster: { kind: 'revive', text: '召喚時：討伐数が3以上なら、自分の墓地の魂狩りの下級1体を場に出す。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && kc(g, m.owner) >= 3 && g.canSummon(m.owner) && graveHN(g, m.owner).length > 0 }, opt: true, resolve: (g, c) => { if (kc(g, c.player) >= 3) { const m = g.revive(c.player, HN); if (m) g.stat('hnRevive', c.player); } } },
  magic: { kind: 'revive', hint: 'card', text: '討伐数が1以上なら、自分の墓地の魂狩りの下級1枚を手札に加える。', can: (g, c) => kc(g, c.player) >= 1 && graveHN(g, c.player).length > 0, resolve: (g, c) => { if (kc(g, c.player) >= 1) salvageHN(g, c); } },
  trap: { kind: 'revive', trig: 'destroyed', hint: 'card', text: '自分のモンスターが破壊されたとき：討伐数が3以上なら、自分の墓地の魂狩りの下級1枚を手札に加える。', cond: (g, c) => c.ev.player === c.player && kc(g, c.player) >= 3 && graveHN(g, c.player).length > 0, resolve: (g, c) => { if (kc(g, c.player) >= 3) salvageHN(g, c); } } });

/* ⑦ 勲章の収集者 */
def({ id: 'hncollector', name: '勲章の収集者', atk: 50, n: { heal: 100 },
  monster: { kind: 'draw', text: '召喚時：討伐数が1以上ならカードを1枚引く。討伐数が5以上なら、さらに自分のHPを100回復する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && kc(g, m.owner) >= 1 && g.p[m.owner].deck.length > 0 }, opt: true, resolve: (g, c) => { const k = kc(g, c.player); if (k >= 1) g.draw(c.player, 1); if (k >= 5) g.heal(c.player, c.def.n.heal); } },
  magic: { kind: 'draw', text: '討伐数が3以上なら、カードを1枚引き、自分のHPを100回復する。', can: (g, c) => kc(g, c.player) >= 3 && g.p[c.player].deck.length > 0, resolve: (g, c) => { if (kc(g, c.player) >= 3) { g.draw(c.player, 1); g.heal(c.player, c.def.n.heal); } } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：討伐数が5以上なら、その攻撃を無効にする。', cond: (g, c) => oppAtk(c) && kc(g, c.player) >= 5, resolve: (g, c) => { if (kc(g, c.player) >= 5) c.ev.negated = true; } } });

/* ⑧ 神狩りの後継者 */
def({ id: 'hnheir', name: '神狩りの後継者', atk: 150, n: { up3: 100, up5: 100, buff: 150 },
  monster: { kind: 'grow', text: '討伐数が3以上ならATK+100、5以上ならさらにATK+100。(最大ATK350)', selfBonus: (g, m) => { if (m.ctrl) return 0; const k = kc(g, m.owner); return (k >= 3 ? m.def.n.up3 : 0) + (k >= 5 ? m.def.n.up5 : 0); } },
  magic: { kind: 'removal', hint: 'debuff', text: '討伐数が5以上なら、相手のモンスター1体を破壊する。', can: (g, c) => kc(g, c.player) >= 5 && foe(g, c).length > 0, target: (g, c) => foe(g, c), resolve: (g, c) => { if (kc(g, c.player) >= 5) g.destroy(c.target, 'effect'); } },
  trap: { kind: 'buff', trig: 'attack', text: '相手の攻撃宣言時：討伐数が3以上なら、攻撃されている自分のモンスターのATKをこのターン+150する。', cond: (g, c) => oppAtk(c) && kc(g, c.player) >= 3 && !!c.ev.target && c.ev.target.onField, resolve: (g, c) => { if (kc(g, c.player) >= 3 && c.ev.target && c.ev.target.onField) g.addMod(c.ev.target, c.def.n.buff, false); } } });

/* ===== エクストラ 3種(召喚専用) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '狩', hn: true, magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (n, o) => Object.assign({ theme: '狩', n, once: true, noReuse: true, atkCap: 450, exclusive: true, cap: 10 }, o || {});

xdef({ id: 'xhnpack', name: '百魂の追跡者', atk: 200, extra: X(2), n: { down: 150 },
  monster: { kind: 'debuff', text: '【合成: 魂狩りの下級2体】攻撃宣言時：討伐数が3以上なら、戦闘する相手のATKをこのターン-150する。', on: { ATTACK: (g, m, ev) => ev.attacker === m && !!ev.target && kc(g, m.owner) >= 3 }, resolve: (g, c) => { const t = c.ev.target; if (kc(g, c.player) >= 3 && t && t.onField) g.addMod(t, -c.def.n.down, false); }, atkDecl: (g, m, tgt) => ({ self: 0, foe: kc(g, m.owner) >= 3 && tgt ? m.def.n.down : 0 }) } });
xdef({ id: 'xhnking', name: '魂狩りの王', atk: 300, extra: X(3), n: {},
  monster: { kind: 'removal', text: '【合成: 魂狩りの下級3体】戦闘で相手の召喚体を破壊したとき：討伐数が5以上なら、相手の残りの召喚体1体を効果で破壊する。(追加の破壊では討伐数は増えない)', onKill: (g, m, victim) => { if (kc(g, m.owner) < 5) return; const l = g.p[1 - m.owner].field.filter((x) => x !== victim); if (!l.length) return; const t = g.pick(m.owner, 'debuff', '追加で破壊する対象を選択', l, { def: m.def, k: 'M' }); if (t && g.destroy(t, 'effect')) g.stat('hnExtraKill', m.owner); } } });
xdef({ id: 'xhngod', name: '終焉の神狩人', atk: 350, extra: X(3), n: { down: 200 },
  monster: { kind: 'debuff', text: '【合成: 魂狩りの下級3体】戦闘で相手の召喚体を破壊したとき：討伐数が8以上なら、相手の残りの召喚体すべてのATKを永続-200する。', onKill: (g, m, victim) => { if (kc(g, m.owner) < 8) return; for (const x of g.p[1 - m.owner].field.slice()) { if (x === victim || g.immune(x)) continue; g.addMod(x, -m.def.n.down, true); } g.stat('hnGodKill', m.owner); } } });

W3.HUNTER_DEFS = raw; W3.HUNTER_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.HUNTER_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
