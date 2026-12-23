/* 原典を超える贋作(オーバーコピー) v3.27: 他のデッキの看板カードを、少しだけ歪んで写し取った銀黒の液体金属の生命。
 * 各贋作は「新しいカードID・別のカード名・専用カテゴリ『贋』」を持つ。原典のカテゴリは引き継がない(原典テーマの検索・蘇生・合成・特効の対象外)。
 * 効果は固定の定義(動的コピーなし)。原典の欠点(縛り・代償)は残す。原典がエクストラ専用のものは、贋作もエクストラ。
 * 贋作(ocf)=本体11種(すべて素材にできる=ocl)、支援(ocs)=設計者・媒介体・原型、エクストラ7種。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '贋', n: {} }, o));
const OCF = (i) => !!i.def.ocf && !i.def.extra;
const OCL = (i) => OCF(i) && !!i.def.ocl;
const OCP = (i) => OCF(i) || (!!i.def.ocp && !i.def.extra);
const ownF = (g, p) => g.p[p].field.filter((m) => !m.ctrl && m.def.ocf && !m.def.extra);
const foes = (g, c) => g.p[1 - c.player].field;
const foeOk = (g, c, min) => foes(g, c).filter((m) => !g.immune(m) && (min == null || g.atk(m) >= min));
const inHandOrField = (g, p, i) => g.p[p].hand.some((h) => h.def.id === i.def.id) || g.p[p].field.some((m) => m.def.id === i.def.id);
const newName = (g, p) => (i) => OCL(i) && !inHandOrField(g, p, i);
const once = (g, p, key) => { if (g.limitUsed(p, key) >= 1) return false; g.limitInc(p, key); return true; };
const draw = (g, p, n) => { const k = Math.min(n, g.p[p].deck.length); if (k > 0) g.draw(p, k); };
const summoned = (g, m, ev) => ev.mon === m;
const oppAtk = (g, c) => c.ev.player !== c.player && c.ev.attacker && c.ev.attacker.onField;
const gvOk = (g, p, f) => !g.graveDenied(p) && !g.graveLimited(p) && g.p[p].grave.some(f);
const salv = (g, p, f) => { if (!gvOk(g, p, f)) return; const l = U(g.p[p].grave.filter(f)); const t = g.pick(p, 'card', '回収する贋作を選択', l); if (t) { g.salvageInst(p, t); g.stat('ocSalv', p); } };
const srch = (g, p, f) => { if (g.deckHas(p, f)) { g.search(p, f); g.stat('ocSrch', p); } };
const ownFDestroyed = (g, c) => c.ev.player === c.player && !!c.ev.mon.def.ocf && !c.ev.mon.def.extra;
const nT = (g, p) => g.p[p].traps.length;
const OCS = (i) => !!i.def.ocs;
const lowTier = (g, p) => { const h = g.p[p].hp; return h > 800 ? 0 : h > 400 ? 1 : h > 100 ? 2 : 3; };
const pickMon = (g, c, label, l) => (l.length === 1 ? l[0] : g.pick(c.player, 'kill', label, l, { def: c.def, k: c.k || 'M' }));
const eatTrap = (g, p) => {   // 自分の伏せ仕掛け1枚を墓地へ送る(伏せ仕掛けが1枚もなければ失敗)
  const l = U(g.p[p].traps.map((t) => t.inst)); if (!l.length) return false;
  const x = l.length === 1 ? l[0] : g.pick(p, 'ttTrap', '墓地へ送る伏せ仕掛けを選択', l); if (!x) return false;
  const t = g.p[p].traps.find((q) => q.inst.id === x.id); if (!t) return false; g.move(t.inst, 'grave'); g.stat('ocEat', p); return true; };
const NONE = { kind: 'none', text: '効果はない。', hint: 'none' };

/* ===================== 贋作 本体11種 ===================== */
/* ① 傀儡の糸使い(100) → 偽りの糸使い(110): 支配。呪文の下限を原典より下げる代わりに、自身は召喚ターン攻撃不可 */
def({ id: 'ocpt', bsum: { ids: ['ptmaster'] }, name: '偽りの糸使い', atk: 110, ocf: true, oc: true, ocl: true, n: { m: 250, s: 250, t: 250 },
  monster: { kind: 'control', hint: 'control', ctl: { key: 'm', noAtk: false }, text: '召喚時：相手のATK250以上の召喚体1体を、このターンの終わりまで支配する。',
    on: { SUMMON: summoned }, target: (g, c) => foes(g, c).filter((m) => g.canControl(c.player, m, c.def.n.m)), resolve: (g, c) => g.control(c.player, c.target, { noAtk: false, minAtk: c.def.n.m }) },
  magic: { kind: 'control', hint: 'control', ctl: { key: 's', noAtk: true }, text: '相手のATK250以上の召喚体1体を、このターンの終わりまで支配する。奪った召喚体は攻撃できない。',
    target: (g, c) => foes(g, c).filter((m) => g.canControl(c.player, m, c.def.n.s)), resolve: (g, c) => g.control(c.player, c.target, { noAtk: true, minAtk: c.def.n.s }) },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手のATK250以上の召喚体が攻撃したとき：その攻撃を無効にし、次の自分のターンの間、その召喚体を支配する。',
    cond: (g, c) => oppAtk(g, c) && g.atk(c.ev.attacker) >= c.def.n.t && !g.immune(c.ev.attacker),
    resolve: (g, c) => { c.ev.negated = true; const P = g.p[c.player]; (P.pend || (P.pend = [])).push({ mon: c.ev.attacker }); g.stat('ctlPend', c.player); } } });

/* ② 小悪魔の玩具師(150) → 模倣の玩具師(160): 伏せ仕掛けを墓地へ送って妨害 */
def({ id: 'octy', bsum: { ids: ['tttoy'] }, name: '模倣の玩具師', atk: 160, ocf: true, oc: true, ocl: true, n: { dn: 150 },
  monster: { kind: 'debuff', hint: 'debuff', opt: true, text: '召喚時：自分の伏せ仕掛け1枚を墓地へ送り、相手の召喚体1体のATKを永続-150する。(同名1ターン1度)',
    on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && nT(g, m.owner) > 0 && foes(g, { player: m.owner }).length > 0 }, target: (g, c) => foeOk(g, c),
    resolve: (g, c) => { if (!eatTrap(g, c.player)) return; if (c.target && c.target.onField && !g.immune(c.target)) g.addMod(c.target, -c.def.n.dn, true); } },
  magic: { kind: 'search', hint: 'search', text: '自分の伏せ仕掛け1枚を墓地へ送り、デッキから贋作1枚を手札に加える。', can: (g, c) => nT(g, c.player) > 0 && g.deckHas(c.player, OCF), resolve: (g, c) => { if (eatTrap(g, c.player)) srch(g, c.player, OCF); } },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：自分の伏せ仕掛けが3枚以上(このカードを含む)なら、その攻撃を無効にする。', cond: (g, c) => oppAtk(g, c) && nT(g, c.player) >= 3, resolve: (g, c) => { c.ev.negated = true; } } });

/* ③ 機竜ベース(200) → 偽装機竜ベース(210): 効果なし。偽・三頭機竜の必須素材 */
def({ id: 'ocmb', bsum: { ids: ['mbase'] }, name: '偽装機竜ベース', atk: 210, ocf: true, oc: true, ocl: true, n: { buff: 100, down: 200 },
  monster: { kind: 'none', hint: 'none', text: '効果はない。' },
  magic: { kind: 'buff', hint: 'buff', text: '自分のモンスター1体のATKをこのターン+100する。', can: (g, c) => g.p[c.player].field.length > 0, target: (g, c) => g.p[c.player].field, resolve: (g, c) => { if (c.target && c.target.onField) g.addMod(c.target, c.def.n.buff, false); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-200する。', cond: (g, c) => oppAtk(g, c), resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.down, false) } });

/* ④ 黒猫の使い魔(100) → 偽りの使い魔(110) */
def({ id: 'occat', bsum: { ids: ['wcat'] }, name: '偽りの使い魔', atk: 110, ocf: true, oc: true, ocl: true, n: { maxAtk: 110 },
  monster: { kind: 'search', hint: 'search', text: '召喚時：デッキからATK110以下の贋のカード1枚を手札に加える。',
    on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && g.deckHas(m.owner, (i) => i.def.oc && i.def.atk <= m.def.n.maxAtk) }, resolve: (g, c) => srch(g, c.player, (i) => i.def.oc && !i.def.extra && i.def.atk <= c.def.n.maxAtk) },
  magic: { kind: 'draw', text: 'カードを1枚引く。', resolve: (g, c) => draw(g, c.player, 1) },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：カードを1枚引き、1枚捨てる。', cond: (g, c) => c.ev.player !== c.player, resolve: (g, c) => { draw(g, c.player, 1); if (g.p[c.player].hand.length) g.discard(c.player, 1); } } });

/* ⑤ 均衡の裁定者(10) → 偽りの裁定者(20): 相手の召喚は1ターン3体まで */
def({ id: 'ocar', bsum: { ids: ['arbiter'] }, name: '偽りの裁定者', atk: 20, ocf: true, oc: true, ocl: true, n: { cap: 3, maxKill: 2 },
  monster: { kind: 'static', static: { summonCap: 3 }, text: '場にいる限り、相手は1ターンに3体までしかモンスターを場に出せない。' },
  magic: { kind: 'removal', hint: 'kill', text: '相手の場のモンスターが自分より多い場合、その差の数(最大2体)だけ、相手のATKの低いモンスターを破壊する。', can: (g, c) => foes(g, c).length > g.p[c.player].field.length,
    resolve: (g, c) => { const k = Math.min(c.def.n.maxKill, foes(g, c).length - g.p[c.player].field.length); for (const m of foes(g, c).slice().sort((a, b) => g.atk(a) - g.atk(b)).slice(0, Math.max(0, k))) g.destroy(m, 'effect'); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：相手の場のモンスターが自分より多ければ、攻撃を無効にする。', cond: (g, c) => oppAtk(g, c) && foes(g, c).length > g.p[c.player].field.length, resolve: (g, c) => { c.ev.negated = true; } } });

/* ⑥ 終末の鐘守(10) → 偽りの鐘守(20) */
def({ id: 'ocbl', bsum: { ids: ['bellkeeper'] }, name: '偽りの鐘守', atk: 20, ocf: true, oc: true, ocl: true, n: { tCount: 3, tKill: 2, sGap: 1 },
  monster: { kind: 'removal', hint: 'kill', text: '召喚時：自分の場の他のモンスターが相手より少ないなら、相手のATK最小のモンスター1体を破壊する。',
    on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && g.p[m.owner].field.length - 1 < g.p[1 - m.owner].field.length },
    resolve: (g, c) => { const l = foeOk(g, c).sort((a, b) => g.atk(a) - g.atk(b)); if (l.length) g.destroy(l[0], 'effect'); } },
  magic: { kind: 'wipe', hint: 'kill', text: '手札を1枚捨てて発動できる。相手の場のモンスターが自分より多いとき、双方の場のモンスターを全て破壊する。(効果破壊・プレイヤーダメージなし)',
    can: (g, c) => g.p[c.player].hand.length > 0 && foes(g, c).length >= g.p[c.player].field.length + c.def.n.sGap,
    resolve: (g, c) => { if (!g.p[c.player].hand.length) return; g.discard(c.player, 1); for (const m of foes(g, c).slice()) g.destroy(m, 'effect'); for (const m of g.p[c.player].field.slice()) g.destroy(m, 'effect'); } },
  trap: { kind: 'removal', trig: 'summon', text: '相手の召喚後、相手の場が3体以上なら、相手のATKが高いモンスター2体を破壊する。', cond: (g, c) => c.ev.player !== c.player && foes(g, c).length >= c.def.n.tCount,
    resolve: (g, c) => { for (const m of foes(g, c).filter((x) => !g.immune(x)).sort((a, b) => g.atk(b) - g.atk(a)).slice(0, c.def.n.tKill)) g.destroy(m, 'effect'); } } });

/* ⑦ MOTHER・中央演算母体(0) → 中央演算の模造(10): 贋の呪文のたびにLPを払って1枚ドロー/回収 */
def({ id: 'ocai', bsum: { ids: ['aimother'] }, name: '中央演算の模造', atk: 10, ocf: true, oc: true, ocl: true, n: { lp: 50, mlp: 150, tlp: 100 },
  monster: { kind: 'draw', hint: 'draw', opt: true, text: '統括：自分が呪文を使うたび、LP50を払って、次から1つ選ぶ。①1枚ドロー ②墓地の贋作の下級1枚を手札に加える。(1ターンに1回まで)',
    on: { MAGIC: (g, m, ev) => ev.player === m.owner && !m.ctrl && g.hasLP(m.owner, 50) && (g.p[m.owner].deck.length > 0 || gvOk(g, m.owner, OCL)) },
    resolve: (g, c) => { const p = c.player; const items = []; if (g.p[p].deck.length) items.push({ key: 'draw', modeLabel: '1枚ドロー' }); if (gvOk(g, p, OCL)) items.push({ key: 'salv', modeLabel: '墓地の贋作の下級を回収' }); if (!items.length || !g.hasLP(p, c.def.n.lp)) return;
      for (const it of items) it.toString = () => it.modeLabel; const pk = items.length === 1 ? items[0] : g.pick(p, 'witchMode', '中央演算の模造の効果を選択', items, { def: c.def, k: 'M' }); if (!pk) return;
      g.loseHp(p, c.def.n.lp); if (pk.key === 'draw') draw(g, p, 1); else salv(g, p, OCL); } },
  magic: { kind: 'revive', hint: 'card', text: 'LP150を払って、自分の墓地から名前の異なる贋作の下級を3体まで場に出す。', can: (g, c) => g.hasLP(c.player, c.def.n.mlp) && gvOk(g, c.player, OCL) && g.canSummon(c.player),
    resolve: (g, c) => { const p = c.player; if (!g.hasLP(p, c.def.n.mlp)) return; g.loseHp(p, c.def.n.mlp); const used = new Set(); for (let k = 0; k < 3; k++) { if (!g.canSummon(p)) break; const m = g.revive(p, (i) => OCL(i) && !used.has(i.def.id)); if (!m) break; used.add(m.def.id); g.stat('ocRevive', p); } } },
  trap: { kind: 'negate', trig: 'activate', text: '相手が魔法を発動したとき：自分の場に贋作が2体以上いて、LP100を払えるなら、その効果を無効にする。', cond: (g, c) => c.link.kind === 'magic' && ownF(g, c.player).length >= 2 && g.hasLP(c.player, c.def.n.tlp), resolve: (g, c) => { g.loseHp(c.player, c.def.n.tlp); c.link.negated = true; } } });

/* ⑧ 管理者MOTHER(0) → 管理者の模造(10): 場の贋作を除外して効果を発動 */
const sacrable = (g, p, self) => g.p[p].field.filter((m) => !m.ctrl && m.def.ocf && !m.def.extra && m !== self);
const sac = (g, p, self, label) => { const l = sacrable(g, p, self); if (!l.length) return false; const t = l.length === 1 ? l[0] : g.pick(p, 'kill', label, l); if (!t) return false; g.banishInst(t); g.stat('ocSac', p); return true; };
def({ id: 'ocsd', bsum: { ids: ['sdking'] }, name: '管理者の模造', atk: 10, ocf: true, oc: true, ocl: true, n: {},
  monster: { kind: 'search', hint: 'search', opt: true, text: '召喚時：デッキから贋作の下級1枚を手札に加える。(同名1ターン1度)\n【能力】自分ターンに1回、自分の場の他の贋作1体を除外して、カードを1枚引く。',
    on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && g.deckHas(m.owner, OCL) }, resolve: (g, c) => srch(g, c.player, OCL),
    ability: { label: '場の贋作1体を除外して1枚ドロー', can: (g, m) => sacrable(g, m.owner, m).length > 0 && g.limitUsed(m.owner, 'ocsdA') < 1 && g.p[m.owner].deck.length > 0, resolve: (g, m) => { if (g.limitUsed(m.owner, 'ocsdA') >= 1) return; if (sac(g, m.owner, m, '除外する贋作を選択')) { g.limitInc(m.owner, 'ocsdA'); draw(g, m.owner, 1); } } } },
  magic: { kind: 'draw', hint: 'draw', text: '自分の場の贋作1体を除外して、カードを2枚引く。', can: (g, c) => sacrable(g, c.player).length > 0 && g.p[c.player].deck.length > 0, resolve: (g, c) => { if (sac(g, c.player, null, '除外する贋作を選択')) draw(g, c.player, 2); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：自分の場の贋作1体を除外して、その攻撃を無効にする。', cond: (g, c) => oppAtk(g, c) && sacrable(g, c.player).length > 0, resolve: (g, c) => { if (sac(g, c.player, null, '除外する贋作を選択')) c.ev.negated = true; } } });

/* ⑨ 終焉の案内人(0) → 終焉の模倣者(10): 除外ゾーンの枚数×10がATK(最大400) */
const gravePay = (g, p, k) => { const l = g.p[p].grave.slice(); if (g.graveDenied(p) || l.length < k) return false; return true; };
const banishGrave = (g, p, k) => { for (let i = 0; i < k; i++) { const l = g.p[p].grave.filter((x) => !OCL(x) || g.p[p].grave.filter(OCL).length > 1 || true); const t = l.slice().sort((a, b) => (OCL(a) ? 1 : 0) - (OCL(b) ? 1 : 0))[0]; if (!t) return false; g.banishInst(t); } return true; };
def({ id: 'ocfd', bsum: { ids: ['fdguide'] }, name: '終焉の模倣者', atk: 10, ocf: true, oc: true, ocl: true, n: { per: 10, max: 400 },
  monster: { kind: 'revive', hint: 'card', opt: true, selfBonus: (g, m) => (m.ctrl ? 0 : Math.min(m.def.n.max, g.p[m.owner].banish.length * m.def.n.per)),
    text: '【除外参照】このカードのATKは、自分の除外ゾーンのカード枚数×10になる。(最大400)\n召喚時：デッキの上から1枚を除外し、自分の墓地の贋作の下級1枚を手札に加える。(同名1ターン1度)',
    on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && g.p[m.owner].deck.length > 0 && gvOk(g, m.owner, OCL) }, resolve: (g, c) => { g.banishTop(c.player, 1, '終焉の模倣者'); salv(g, c.player, OCL); } },
  magic: { kind: 'revive', hint: 'card', text: '自分の墓地のカード2枚を除外し、墓地の贋作の下級1枚を手札に加える。(除外するのは贋作以外を優先)', can: (g, c) => !g.graveDenied(c.player) && g.p[c.player].grave.length >= 3 && gvOk(g, c.player, OCL),
    resolve: (g, c) => { const p = c.player; const keep = U(g.p[p].grave.filter(OCL)); const t = keep.length ? g.pick(p, 'card', '回収する贋作を選択', keep) : null; if (!t) return; const rest = g.p[p].grave.filter((x) => x !== t).sort((a, b) => (OCL(a) ? 1 : 0) - (OCL(b) ? 1 : 0)); if (rest.length < 2) return; g.banishInst(rest[0]); g.banishInst(rest[1]); g.salvageInst(p, t); g.stat('ocSalv', p); } },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分の召喚体が破壊されたとき：自分の墓地のカード1枚を除外し、墓地の贋作の下級1枚を手札に加える。', cond: (g, c) => c.ev.player === c.player && !g.graveDenied(c.player) && g.p[c.player].grave.length >= 2 && gvOk(g, c.player, OCL),
    resolve: (g, c) => { const p = c.player; const keep = U(g.p[p].grave.filter(OCL)); const t = keep.length ? g.pick(p, 'card', '回収する贋作を選択', keep) : null; if (!t) return; const rest = g.p[p].grave.filter((x) => x !== t).sort((a, b) => (OCL(a) ? 1 : 0) - (OCL(b) ? 1 : 0)); if (!rest.length) return; g.banishInst(rest[0]); g.salvageInst(p, t); g.stat('ocSalv', p); } } });

/* ⑩ 大剣の重戦士(250) → 偽大剣の重戦士(260): 効果なし */
def({ id: 'ocgt', bsum: { ids: ['stdgiant'] }, name: '偽大剣の重戦士', atk: 260, ocf: true, oc: true, ocl: true, n: {},
  monster: { kind: 'none', hint: 'none', text: '効果はない。' },
  magic: { kind: 'buff', hint: 'buff', text: '自分の召喚体1体のATKをこのターン+100する。', can: (g, c) => g.p[c.player].field.length > 0, target: (g, c) => g.p[c.player].field, resolve: (g, c) => { if (c.target && c.target.onField) g.addMod(c.target, 100, false); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手のATK150以下の召喚体が攻撃宣言したとき：その攻撃を無効にする。', cond: (g, c) => oppAtk(g, c) && g.atk(c.ev.attacker) <= 150, resolve: (g, c) => { c.ev.negated = true; } } });

/* ⑪ 無垢なる継承機(0) → 無垢なる模造機(10): 墓地の贋作の下級の種類数でATKが上がる(継承の写し) */
def({ id: 'ochs', bsum: { ids: ['hsandroid'] }, name: '無垢なる模造機', atk: 10, ocf: true, oc: true, ocl: true, n: { per: 60, max: 300 },
  monster: { kind: 'grow', hint: 'grow', selfBonus: (g, m) => (m.ctrl || g.graveDenied(m.owner) ? 0 : Math.min(m.def.n.max, new Set(g.p[m.owner].grave.filter(OCL).map((i) => i.def.id)).size * m.def.n.per)),
    text: '【模造の継承】自分の墓地の名前の異なる贋作の下級1種類につき、ATK+60。(最大+300)' },
  magic: { kind: 'revive', hint: 'card', text: '自分の墓地の贋作の下級1枚を手札に加える。', can: (g, c) => gvOk(g, c.player, OCL), resolve: (g, c) => salv(g, c.player, OCL) },
  trap: { kind: 'buff', trig: 'attack', text: '相手の攻撃宣言時：自分の贋作1体のATKをこのターン+100する。', cond: (g, c) => c.ev.player !== c.player && ownF(g, c.player).length > 0, resolve: (g, c) => { const l = ownF(g, c.player); if (!l.length) return; const t = l.length === 1 ? l[0] : g.pick(c.player, 'buff', '強化する贋作を選択', l); if (t) g.addMod(t, 100, false); } } });

/* ===================== 支援 3種(贋作の下級を探す・回収・手札交換) ===================== */
def({ id: 'ocdesigner', name: '贋作の設計者', atk: 50, oc: true, ocs: true,
  monster: { kind: 'search', hint: 'search', opt: true, text: '召喚時：デッキから、手札・場にない別名の贋作の下級1枚を手札に加える。(同名1ターン1度)',
    on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && g.deckHas(m.owner, (i) => newName(g, m.owner)(i)) }, resolve: (g, c) => srch(g, c.player, (i) => newName(g, c.player)(i)) },
  magic: { kind: 'search', hint: 'search', text: 'デッキから贋作または面影1枚を手札に加える。(1ターンに1度)', can: (g, c) => g.deckHas(c.player, OCP) && g.limitUsed(c.player, 'ocdsS') < 1, resolve: (g, c) => { g.limitInc(c.player, 'ocdsS'); srch(g, c.player, OCP); } },
  trap: { kind: 'search', trig: 'destroyed', text: '自分の贋作が破壊されたとき：デッキから、手札・場にない別名の贋作の下級1枚を手札に加える。(1ターンに1度)', cond: (g, c) => ownFDestroyed(g, c) && g.deckHas(c.player, (i) => newName(g, c.player)(i)) && g.limitUsed(c.player, 'ocdsT') < 1, resolve: (g, c) => { g.limitInc(c.player, 'ocdsT'); srch(g, c.player, (i) => newName(g, c.player)(i)); } } });
def({ id: 'ocprototype', name: '偽装する原型', atk: 100, oc: true, ocs: true,
  monster: { kind: 'draw', hint: 'draw', opt: true, text: '召喚時：カードを1枚引き、手札を1枚をデッキに戻す。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && g.p[m.owner].deck.length > 0 },
    resolve: (g, c) => { draw(g, c.player, 1); backOne(g, c.player); } },
  magic: { kind: 'bounce', hint: 'bounce', text: '自分の贋作1体を手札に戻し、カードを1枚引く。', can: (g, c) => ownF(g, c.player).length > 0 && g.p[c.player].deck.length > 0, target: (g, c) => ownF(g, c.player), resolve: (g, c) => { if (c.target && c.target.onField) { g.bounce(c.target); draw(g, c.player, 1); } } },
  trap: { kind: 'buff', trig: 'attack', text: '相手の攻撃宣言時：自分の贋作1体のATKをこのターン+100する。', cond: (g, c) => c.ev.player !== c.player && ownF(g, c.player).length > 0, resolve: (g, c) => { const l = ownF(g, c.player); if (!l.length) return; const t = l.length === 1 ? l[0] : g.pick(c.player, 'buff', '強化する贋作を選択', l); if (t) g.addMod(t, 100, false); } } });

/* ===================== エクストラ 7種(贋作の下級を素材にする。召喚専用) ===================== */
const noM = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const noT = { kind: 'none', trig: 'summon', text: '(この札は召喚専用)', cond: () => false, resolve: () => {} };
const X = (o) => def(Object.assign({ magic: noM, trap: noT, oc: true }, o));
const fused = (g, m, ev) => ev.mon === m;
const EX = (pid, o) => Object.assign({ bsum: { ids: [pid] }, ocx: true }, o || {});   // v3.29 エクストラだった7枚は通常デッキの札。手札から召喚するとき、山札の面影(同一人物)を1枚除外する
const nOwnF = (g, p) => g.p[p].field.filter((m) => !m.ctrl && m.def.ocf && !m.def.extra).length;

/* ① 万象の聖騎士(250): 効果なし → 万象の贋騎士(260): 素材はATK160以下の贋作3体 */
X({ id: 'xocpaladin', name: '万象の贋騎士', atk: 260, bsum: { ids: ['ocppal'] }, ocx: true, monster: { kind: 'none', hint: 'none', text: '効果はない。' } });
/* ② 三頭機竜トリニティ(300) → 三頭の偽竜(310): 偽装機竜ベース必須 */
X({ id: 'xoctrinity', name: '三頭の偽竜', atk: 280, bsum: { ids: ['mbase'] }, ocx: true, n: { maxHit: 100 },
  monster: { kind: 'removal', hint: 'kill', text: '召喚時：相手のATK100以下のモンスター1体を破壊する。',
    on: { SUMMON: (g, m, ev) => fused(g, m, ev) && foeOk(g, { player: m.owner }).some((x) => g.atk(x) <= 100) }, target: (g, c) => foeOk(g, c).filter((x) => g.atk(x) <= 100), resolve: (g, c) => { if (c.target) g.destroy(c.target, 'effect'); } } });
/* ③ 白黒の女王レギナ(280) → 虚像の女王(290): ターン開始時に相手1体ATK-100(条件: デッキに偽装機竜ベースがあり、墓地にない) */
const baseInDeck = (g, p) => g.decks[p].some((id) => id === 'ocmb'); const baseInGrave = (g, p) => g.p[p].grave.some((i) => i.def.id === 'ocmb');
X({ id: 'xocqueen', name: '虚像の女王', atk: 290, bsum: { ids: ['ocpqueen'] }, ocx: true, n: { down: 100 },
  monster: { kind: 'debuff', hint: 'debuff', text: '自分の場に贋作が1体以上いるなら、自分のターンの開始時に、相手のモンスター1体のATKをそのターンだけ-100する。',
    turnStart: (g, m) => { if (nOwnF(g, m.owner) < 1) return; const f = g.p[1 - m.owner].field.filter((x) => !g.immune(x)); if (!f.length) return; const t = f.length === 1 ? f[0] : g.pick(m.owner, 'debuff', '対象を選択', f, { def: m.def, k: 'M' }); if (t) g.addMod(t, -m.def.n.down, false); } } });
/* ④ 終端演算体MOTHER(100) → 終端の模造体(110): 管理者の模造必須。除外枚数でATK上昇 */
X({ id: 'xocsdlone', name: '終端の模造体', atk: 110, bsum: { ids: ['sdking'] }, ocx: true, n: { per: 50, max: 190, alone: 100 },
  monster: { kind: 'static', hint: 'grow', text: '自分の除外ゾーン1枚につき、このカードのATK+50。自分の場にこのカード以外のモンスターがいないとき、さらにATK+100。(合計で最大+190、ATK300まで)',
    selfBonus: (g, m) => (m.ctrl ? 0 : Math.min(m.def.n.max, g.p[m.owner].banish.length * m.def.n.per + (g.p[m.owner].field.every((x) => x === m) ? m.def.n.alone : 0))) } });
/* ⑤ 殲滅機竜(300) → 殲滅の偽竜(310): 原典の欠点(単騎・代償・全員攻撃)をそのまま持つ */
const ANN = (W3.ANN_DEFS || []).find((d) => d.id === 'xannihil');
if (ANN) X({ id: 'xocannihil', name: '殲滅の偽竜', atk: 260, bsum: { ids: ['anhead'] }, ocx: true, n: {},
  monster: Object.assign({}, ANN.monster, { endDrain: null, trapImmune: false, on: { SUMMON: (g, m, ev) => ev.mon === m },
    resolve: (g, c) => { const P = g.p[c.player]; for (const x of P.field.slice()) if (x !== c.mon && !x.ctrl) { g.sendCost(x); g.stat('annSend', c.player); } },   // 原典の代償(HPとデッキを半分にする)は持たない。孤立だけ残す
    onKill: (g, m) => { g.stat('annKill', m.owner); if (g.atk(m) < 300) g.addMod(m, 20, true); },
    text: '召喚時、自分の他の召喚体は墓地へ送る。\nこのカードが場にいる時、自分は召喚できない。相手の召喚体全てに1体ずつ攻撃する。召喚体がいなければ直接攻撃できる。\n戦闘で相手の召喚体を破壊するたび、ATK永続+20。(最大300)' }) });
/* ⑥ 前線の大隊長(200) → 偽りの大隊長(210): 贋作3体以上でATK+100 / 合成時に贋作の下級を回収 */
X({ id: 'xocewcaptain', name: '偽りの大隊長', atk: 210, bsum: { ids: ['ocpcap'] }, ocx: true, n: {},
  monster: { kind: 'revive', hint: 'card', text: '【集団戦術】自分の場に贋作が3体以上いるなら、このカードのATK+100。\n召喚時：自分の墓地の贋作の下級1枚を手札に加える。', selfBonus: (g, m) => (!m.ctrl && nOwnF(g, m.owner) >= 3 ? 100 : 0),
    on: { SUMMON: (g, m, ev) => fused(g, m, ev) && gvOk(g, m.owner, OCL) }, resolve: (g, c) => salv(g, c.player, OCL) } });
/* ⑦ 満月の極光竜(400) → 偽りの極光竜(410): 墓地に異なる名前10種以上のときだけ合成できる */
const distinctGrave = (g, p) => (g.graveDenied(p) ? 0 : new Set(g.p[p].grave.map((i) => i.def.id)).size);
X({ id: 'xocfull', name: '偽りの極光竜', atk: 300, bsum: { ids: ['ocpaur'] }, ocx: true, sumCond: (g, p) => distinctGrave(g, p) < 8, n: { guard: 1 },
  monster: { kind: 'debuff', hint: 'debuff', text: '召喚時：相手の召喚体全てのATKをこのターン-100する。召喚時から、効果破壊耐性1回を持つ。',
    on: { SUMMON: (g, m, ev) => fused(g, m, ev) && foes(g, { player: m.owner }).length > 0 }, resolve: (g, c) => { for (const m of foes(g, c)) g.addMod(m, -100, false); } } });


/* ===================== v3.28 面影(エクストラの贋作の除外元)7種+調律師(潤滑油) ===================== */
/* 面影: エクストラの贋作と同じ人物を写した下級。エクストラの贋作を出すときに山札から除外される。普通の下級より少し弱い */
const ocBuffOne = (g, c, v) => { const l = g.p[c.player].field.filter((m) => m !== c.src); const t = l.length ? (l.length === 1 ? l[0] : g.pick(c.player, 'buff', '強化する召喚体を選択', l, { def: c.def, k: 'M' })) : null; if (t && t.onField) g.addMod(t, v, false); };
const PERS = (id, name, atk, o) => def(Object.assign({ id, name, atk, oc: true, ocp: true, n: {} }, o));
const foeDown = (v) => (g, c) => { const t = c.target; if (t && t.onField && !g.immune(t)) g.addMod(t, -v, false); };
const atkDown = (v) => ({ kind: 'debuff', trig: 'attack', text: `相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-${v}する。`, cond: (g, c) => oppAtk(g, c), resolve: (g, c) => g.addMod(c.ev.attacker, -v, false) });
PERS('ocpcap', '大隊長の面影', 100, {
  monster: { kind: 'buff', hint: 'buff', opt: true, text: '召喚時：自分の場の他のモンスター1体のATKをこのターン+100する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && g.p[m.owner].field.length > 1 }, resolve: (g, c) => ocBuffOne(g, c, 100) },
  magic: { kind: 'buff', hint: 'buff', text: '自分の召喚体1体のATKをこのターン+100する。', can: (g, c) => g.p[c.player].field.length > 0, target: (g, c) => g.p[c.player].field, resolve: (g, c) => { if (c.target && c.target.onField) g.addMod(c.target, 100, false); } },
  trap: atkDown(100) });
PERS('ocpqueen', 'レギナの面影', 50, {
  monster: { kind: 'debuff', hint: 'debuff', opt: true, text: '召喚時：相手の召喚体1体のATKをこのターン-100する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && foes(g, { player: m.owner }).length > 0 }, target: (g, c) => foeOk(g, c), resolve: foeDown(100) },
  magic: { kind: 'debuff', hint: 'debuff', text: '相手の召喚体1体のATKをこのターン-100する。', can: (g, c) => foeOk(g, c).length > 0, target: (g, c) => foeOk(g, c), resolve: foeDown(100) },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：手札が4枚以下なら、カードを1枚引く。', cond: (g, c) => c.ev.player !== c.player && g.p[c.player].hand.length <= 4, resolve: (g, c) => draw(g, c.player, 1) } });
PERS('ocppal', '聖騎士の面影', 100, { n: { guard: 1 },
  monster: { kind: 'guard', hint: 'guard', text: '召喚時から、効果破壊耐性1回を持つ。' },
  magic: { kind: 'heal', hint: 'heal', text: '自分のHPを200回復する。', resolve: (g, c) => g.heal(c.player, 200) },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手のATK150以下の召喚体が攻撃宣言したとき：その攻撃を無効にする。', cond: (g, c) => oppAtk(g, c) && g.atk(c.ev.attacker) <= 150, resolve: (g, c) => { c.ev.negated = true; } } });
PERS('ocpaur', '極光竜の面影', 50, {
  monster: { kind: 'salvage', hint: 'salvage', opt: true, text: '召喚時：自分の墓地の贋作の下級1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && gvOk(g, m.owner, OCL) }, resolve: (g, c) => salv(g, c.player, OCL) },
  magic: { kind: 'salvage', hint: 'salvage', text: '自分の墓地の贋作の下級1枚を手札に加える。(1ターンに1度)', can: (g, c) => gvOk(g, c.player, OCL) && g.limitUsed(c.player, 'ocpaS') < 1, resolve: (g, c) => { g.limitInc(c.player, 'ocpaS'); salv(g, c.player, OCL); } },
  trap: atkDown(100) });
/* 調律師(潤滑油): 引いて、1枚を山札に戻す。戻す札に原典を選べば、贋作の除外コストになる */
const backOne = (g, p) => { const h = U(g.p[p].hand); if (!h.length) return; const t = h.length === 1 ? h[0] : g.pick(p, 'ocback', '山札に戻す手札を選択', h); if (!t) return; const real = g.p[p].hand.find((i) => i.id === t.id) || t; g.move(real, 'deck'); g.shuffle(g.p[p].deck); g.stat('ocBack', p); };
const tune = (g, p, n) => { draw(g, p, n); backOne(g, p); };
def({ id: 'octuner', name: '模倣の調律師', atk: 50, oc: true, ocs: true, n: {},
  monster: { kind: 'draw', hint: 'draw', opt: true, text: '召喚時：カードを2枚引き、手札1枚を山札に戻す。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && g.p[m.owner].deck.length >= 2 }, resolve: (g, c) => tune(g, c.player, 2) },
  magic: { kind: 'draw', hint: 'draw', text: 'カードを2枚引き、手札1枚を山札に戻す。(1ターンに1度)', can: (g, c) => g.p[c.player].deck.length >= 2 && g.limitUsed(c.player, 'octunS') < 1, resolve: (g, c) => { g.limitInc(c.player, 'octunS'); tune(g, c.player, 2); } },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：カードを1枚引き、手札1枚を山札に戻す。(1ターンに1度)', cond: (g, c) => c.ev.player !== c.player && g.p[c.player].deck.length >= 1 && g.limitUsed(c.player, 'octunT') < 1, resolve: (g, c) => { g.limitInc(c.player, 'octunT'); tune(g, c.player, 1); } } });

/* v3.28 除外召喚の説明文: 贋作本体の召喚欄の先頭に、山札から除外する原典を書く */
{ const ON = { ptmaster: '傀儡の糸使い', tttoy: '小悪魔の玩具師', mbase: '機竜ベース', wcat: '黒猫の使い魔', arbiter: '均衡の裁定者', bellkeeper: '終末の鐘守', aimother: 'MOTHER・中央演算母体', sdking: '管理者MOTHER', fdguide: '終焉の案内人', stdgiant: '大剣の重戦士', hsandroid: '無垢なる継承機', anhead: '破損頭部機竜' }; for (const d of raw) if (d.ocp) ON[d.id] = d.name;
  for (const d of raw) if (d.bsum && d.monster) d.monster.text = `【除外召喚】${d.bsum.zone === 'hand' ? '手札' : '山札'}の「${d.bsum.ids.map((i) => ON[i]).join('」「')}」を1枚除外して召喚する。` + (d.sumCond ? '墓地の異なるカード名が8種類以上のときだけ。' : '') + (d.monster.kind === 'none' ? '効果はない。' : '\n' + d.monster.text.replace(/^\n/, '')); }

W3.OC_DEFS = raw; W3.OC_IDS = raw.map((d) => d.id);
W3.OC_MAIN = ['ocpt', 'octy', 'ocmb', 'occat', 'ocar', 'ocbl', 'ocai', 'ocsd', 'ocfd', 'ocgt', 'ochs']; W3.OC_SUP = ['ocdesigner', 'ocprototype', 'octuner']; W3.OC_PERS = ['ocpcap', 'ocpqueen', 'ocppal', 'ocpaur'];
W3.OC_EXTRA = raw.filter((d) => d.ocx).map((d) => d.id);
})();
