/* 十二刻の鐘楼 (v3.6 試作): 「時は誰にも止められない。十二の鐘が鳴るとき、運命が決まる。」
 * 自分のターンが進むほど、デッキ全体の能力が段階的に強くなる。下級8種 + エクストラ3種。
 *
 * 【刻】engine.js の g.clock(p) = min(12, 自分がこれまでに迎えたターン数)。専用のカウンターは持たず、既存のターン番号(g.turn)と先攻から計算する。
 *   自分の第1ターンで1刻・第2ターンで2刻…最大12。相手のターンでは増えない。召喚体が破壊されても・蘇生・合成しても変わらない(プレイヤー単位)。対戦ごとに新しいゲームなので0から。
 *   段階(累積): 3刻=第一の鐘 / 6刻=第二の鐘 / 9刻=第三の鐘 / 12刻=終鐘。6刻以上なら3刻の能力も使える。
 * 【ATK補正の計画】攻撃宣言時に働くATK低下は、monster.atkDecl(g, m, target) でも返す(COMの戦闘の計算用)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const CL = (i) => !!i.def.cl && !i.def.extra;
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '刻', cl: true }, o));
const ck = (g, p) => g.clock(p);
const selfSummon = (g, m, ev) => ev.mon === m;
const fuse = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const buffOne = (g, c, amt, perm, excl) => { const l = own(g, c).filter((m) => m !== excl); if (!l.length) return; const t = g.pick(c.player, 'buff', 'ATKを上げる対象を選択', l, { def: c.def, k: 'M' }); if (t) g.addMod(t, amt, !!perm); };
const weakenOne = (g, c, amt) => { const l = foe(g, c).filter((m) => !g.immune(m) && g.atk(m) > 0); if (!l.length) return; const t = g.pick(c.player, 'debuff', '弱体化する対象を選択', l, { def: c.def, k: 'M' }); if (t) g.addMod(t, -amt, false); };
const heal = (g, p, n) => g.heal(p, n);
/* 条件つきのATK(いつも計算し直す) */
const cb = (steps) => (g, m) => { if (m.ctrl) return 0; const k = ck(g, m.owner); return steps.reduce((a, [t, v]) => a + (k >= t ? v : 0), 0); };
/* 攻撃宣言時のATK低下(自分の攻撃のとき、戦闘する相手に) */
const atkDown = (g, m, ev, need, amt) => ev.attacker === m && !!ev.target && ck(g, m.owner) >= need;
/* 効果破壊耐性を1回与える(まだ受けていない召喚に) */
const grantGuard = (g, t) => { if (t && t.onField && !(t.guard > 0)) { t.guard = 1; g.stat('ckGuard', t.owner); g.logOn && g.L(`${t.def.name} に効果破壊耐性(1回)`); } };

/* ① 鐘楼の見習い */
def({ id: 'ckapprentice', name: '鐘楼の見習い', atk: 50, n: { heal: 100, up: 100, tdown: 100 },
  monster: { kind: 'heal', text: '召喚時：自分のHPを100回復する。(同名1ターン1度)\n3刻以上のとき、このカードのATK+100。', on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => heal(g, c.player, c.def.n.heal), selfBonus: cb([[3, 100]]) },
  magic: { kind: 'heal', text: '自分のHPを100回復する。', resolve: (g, c) => heal(g, c.player, c.def.n.heal) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tdown, false) } });

/* ② 針読みの魔術師 */
def({ id: 'ckmage', name: '針読みの魔術師', atk: 0, n: {},
  monster: { kind: 'search', text: '召喚時：デッキから十二刻の鐘楼の下級1枚を手札に加える。6刻以上なら、さらに自分の墓地の十二刻の鐘楼の下級1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && (g.deckCands(m.owner, CL).length > 0 || (ck(g, m.owner) >= 6 && !g.graveDenied(m.owner) && g.p[m.owner].grave.some(CL))) }, opt: true,
    resolve: (g, c) => { if (g.deckCands(c.player, CL).length) g.search(c.player, CL); if (ck(g, c.player) >= 6 && !g.graveDenied(c.player)) { const l = U(g.p[c.player].grave.filter(CL)); if (l.length) { const t = g.pick(c.player, 'card', '回収する札を選択', l); if (t) g.salvageInst(c.player, g.p[c.player].grave.find((i) => i.id === t.id) || t); } } } },
  magic: { kind: 'search', text: '3刻以上なら、デッキから十二刻の鐘楼の下級1枚を手札に加える。', can: (g, c) => ck(g, c.player) >= 3 && g.deckCands(c.player, CL).length > 0, resolve: (g, c) => { if (ck(g, c.player) >= 3) g.search(c.player, CL); } },
  trap: { kind: 'draw', trig: 'activate', text: '相手が呪文を発動したとき：6刻以上なら、カードを1枚引く。', cond: (g, c) => c.link.kind === 'magic' && c.link.owner !== c.player && ck(g, c.player) >= 6 && g.p[c.player].deck.length > 0, resolve: (g, c) => { if (ck(g, c.player) >= 6) g.draw(c.player, 1); } } });

/* ③ 歯車の守護兵 */
def({ id: 'ckguard', name: '歯車の守護兵', atk: 100, n: { up: 100, buff: 100, tdown: 150 },
  monster: { kind: 'static', hint: 'guard', text: '3刻以上のとき、このカードのATK+100。\n9刻以上なら、このカードは効果破壊耐性1回を得る。', selfBonus: cb([[3, 100]]),
    on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && ck(g, m.owner) >= 9 && !(m.guard > 0) }, resolve: (g, c) => { if (c.mon && ck(g, c.player) >= 9 && !c.mon.ckg) { c.mon.ckg = true; grantGuard(g, c.mon); } },
    turnStart: (g, m) => { if (ck(g, m.owner) >= 9 && !m.ckg) { m.ckg = true; grantGuard(g, m); } } },
  magic: { kind: 'buff', hint: 'buff', text: '自分のモンスター1体のATKをこのターン+100する。', can: (g, c) => own(g, c).length > 0, resolve: (g, c) => buffOne(g, c, c.def.n.buff, false) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-150する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tdown, false) } });

/* ④ 鐘打ちの司祭 */
def({ id: 'ckpriest', name: '鐘打ちの司祭', atk: 50, n: { heal: 100, sheal: 150, theal: 100, up: 100 },
  monster: { kind: 'heal', text: '召喚時：自分のHPを100回復する。6刻以上ならさらにカードを1枚引く。12刻なら、さらに自分のモンスター全てのATKをこのターン+100する。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true,
    resolve: (g, c) => { const k = ck(g, c.player); heal(g, c.player, c.def.n.heal); if (k >= 6 && g.p[c.player].deck.length > 0) g.draw(c.player, 1); if (k >= 12) for (const m of own(g, c)) g.addMod(m, c.def.n.up, false); } },
  magic: { kind: 'heal', text: '自分のHPを150回復する。', resolve: (g, c) => heal(g, c.player, c.def.n.sheal) },
  trap: { kind: 'heal', trig: 'attack', text: '相手の攻撃宣言時：自分のHPを100回復する。', cond: (g, c) => oppAtk(c), resolve: (g, c) => heal(g, c.player, c.def.n.theal) } });

/* ⑤ 時告げの執行人 */
def({ id: 'ckexec', name: '時告げの執行人', atk: 150, n: { d6: 100, d9: 200, burn: 100, down: 100, tdown: 150 },
  monster: { kind: 'debuff', text: '攻撃宣言時：6刻以上なら戦闘する相手のATKをこのターン-100する。9刻以上なら-200する。\n12刻のとき、戦闘で相手の召喚体を破壊したら、相手に100ダメージ。',
    on: { ATTACK: (g, m, ev) => atkDown(g, m, ev, 6, 0) }, resolve: (g, c) => { const t = c.ev.target, k = ck(g, c.player); if (t && t.onField && k >= 6) g.addMod(t, -(k >= 9 ? c.def.n.d9 : c.def.n.d6), false); },
    atkDecl: (g, m, tgt) => { const k = ck(g, m.owner); return { self: 0, foe: tgt && k >= 6 ? (k >= 9 ? m.def.n.d9 : m.def.n.d6) : 0 }; },
    onKill: (g, m, victim) => { if (ck(g, m.owner) >= 12) { g.burn(1 - m.owner, m.def.n.burn); g.stat('ckBurn', m.owner); } } },
  magic: { kind: 'debuff', hint: 'debuff', text: '相手のモンスター1体のATKをこのターン-100する。', can: (g, c) => foe(g, c).length > 0, resolve: (g, c) => weakenOne(g, c, c.def.n.down) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-150する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tdown, false) } });

/* ⑥ 長針の騎士 */
def({ id: 'ckknight', name: '長針の騎士', atk: 100, n: { d9: 100, buff: 150, tdown: 100 },
  monster: { kind: 'grow', text: '3刻以上のときATK+100、6刻以上のときさらにATK+50。\n9刻以上なら、攻撃宣言時に戦闘する相手のATKをこのターン-100する。', selfBonus: cb([[3, 100], [6, 50]]),
    on: { ATTACK: (g, m, ev) => atkDown(g, m, ev, 9, 0) }, resolve: (g, c) => { const t = c.ev.target; if (t && t.onField && ck(g, c.player) >= 9) g.addMod(t, -c.def.n.d9, false); },
    atkDecl: (g, m, tgt) => ({ self: 0, foe: tgt && ck(g, m.owner) >= 9 ? m.def.n.d9 : 0 }) },
  magic: { kind: 'buff', hint: 'buff', text: '自分のモンスター1体のATKをこのターン+150する。', can: (g, c) => own(g, c).length > 0, resolve: (g, c) => buffOne(g, c, c.def.n.buff, false) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tdown, false) } });

/* ⑦ 短針の聖女 */
def({ id: 'cksaint', name: '短針の聖女', atk: 0, n: { heal: 100, sheal: 150, buff: 100 },
  monster: { kind: 'heal', text: '召喚時：自分のHPを100回復する。3刻以上なら、さらに自分の他のモンスター1体のATKをこのターン+100する。9刻以上なら、さらに自分の他のモンスター1体に効果破壊耐性を1回与える。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true,
    resolve: (g, c) => { const k = ck(g, c.player); heal(g, c.player, c.def.n.heal); if (k >= 3) buffOne(g, c, c.def.n.buff, false, c.mon); if (k >= 9) { const l = own(g, c).filter((m) => m !== c.mon && !(m.guard > 0)); if (l.length) { const t = g.pick(c.player, 'guard', '耐性を与える対象を選択', l, { def: c.def, k: 'M' }); grantGuard(g, t); } } } },
  magic: { kind: 'heal', text: '自分のHPを150回復する。', resolve: (g, c) => heal(g, c.player, c.def.n.sheal) },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：9刻以上なら、その攻撃を無効にする。', cond: (g, c) => oppAtk(c) && ck(g, c.player) >= 9, resolve: (g, c) => { if (ck(g, c.player) >= 9) c.ev.negated = true; } } });

/* ⑧ 終刻の伝令 */
def({ id: 'ckherald', name: '終刻の伝令', atk: 50, n: { d9: 100, up: 100, tdown: 150 },
  monster: { kind: 'draw', text: '召喚時：6刻以上ならカードを1枚引く。9刻以上なら、さらに相手のモンスター1体のATKをこのターン-100する。12刻なら、さらに自分の他のモンスター1体のATKをこのターン+100する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && ck(g, m.owner) >= 6 }, opt: true,
    resolve: (g, c) => { const k = ck(g, c.player); if (k >= 6 && g.p[c.player].deck.length > 0) g.draw(c.player, 1); if (k >= 9) weakenOne(g, c, c.def.n.d9); if (k >= 12) buffOne(g, c, c.def.n.up, false, c.mon); } },
  magic: { kind: 'draw', text: 'カードを1枚引く。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); } },
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：9刻以上なら、その召喚体のATKを永続-150する。', cond: (g, c) => oppAtk(c) && ck(g, c.player) >= 9 && c.ev.mon.onField, resolve: (g, c) => { if (ck(g, c.player) >= 9) g.addMod(c.ev.mon, -c.def.n.tdown, true); } } });

/* ===== エクストラ 3種(召喚専用) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '刻', cl: true, magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (n, o) => Object.assign({ theme: '刻', n, once: true, noReuse: true, atkCap: 500, exclusive: true, cap: 10 }, o || {});

xdef({ id: 'xcksix', name: '六刻の鐘衛兵', atk: 200, extra: X(2), n: { d9: 100 },
  monster: { kind: 'grow', text: '【合成: 十二刻の鐘楼の下級2体】6刻以上のとき、このカードのATK+100。\n9刻以上なら、攻撃宣言時に戦闘する相手のATKをこのターン-100する。', selfBonus: cb([[6, 100]]),
    on: { ATTACK: (g, m, ev) => atkDown(g, m, ev, 9, 0) }, resolve: (g, c) => { const t = c.ev.target; if (t && t.onField && ck(g, c.player) >= 9) g.addMod(t, -c.def.n.d9, false); },
    atkDecl: (g, m, tgt) => ({ self: 0, foe: tgt && ck(g, m.owner) >= 9 ? m.def.n.d9 : 0 }) } });
xdef({ id: 'xcknine', name: '九刻の審判官', atk: 250, extra: X(2), n: {},
  monster: { kind: 'removal', hint: 'debuff', text: '【合成: 十二刻の鐘楼の下級2体】6刻以上のとき、このカードのATK+50。\n合成召喚したとき、9刻以上なら、相手のモンスター1体を破壊する。(9刻より前に合成してもよいが、この破壊は働かない)', selfBonus: cb([[6, 50]]),
    on: { SUMMON: (g, m, ev) => fuse(g, m, ev) && ck(g, m.owner) >= 9 && g.p[1 - m.owner].field.length > 0 }, target: (g, c) => foe(g, c), resolve: (g, c) => { if (ck(g, c.player) >= 9) { g.destroy(c.target, 'effect'); g.stat('ckJudge', c.player); } } } });
xdef({ id: 'xckking', name: '終鐘の王', atk: 300, extra: X(3), n: { down: 200 },
  monster: { kind: 'debuff', text: '【合成: 十二刻の鐘楼の下級3体】9刻以上のときATK+50、12刻のときさらにATK+50(ATK400)。\n【能力】12刻のとき、自分ターンに1回、相手のモンスター全てのATKをこのターン-200する。', selfBonus: cb([[9, 50], [12, 50]]),
    ability: { label: '相手のモンスター全てのATKをこのターン-200', can: (g, m) => ck(g, m.owner) >= 12 && g.p[1 - m.owner].field.some((x) => !g.immune(x) && g.atk(x) > 0), resolve: (g, m) => { if (ck(g, m.owner) < 12) return; for (const x of g.p[1 - m.owner].field.slice()) if (!g.immune(x)) g.addMod(x, -m.def.n.down, false); g.stat('ckBell', m.owner); } } } });

W3.CLOCK_DEFS = raw; W3.CLOCK_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.CLOCK_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
