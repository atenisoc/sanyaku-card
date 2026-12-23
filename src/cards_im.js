/* 免疫の記憶(イミューン・メモリー) v3.25: 形を持たない異形の生命群。「一度倒された敵には、同じ方法では負けない。」
 * 【適応】免疫下級が、相手の召喚体との戦闘で破壊されると、その戦闘相手のカテゴリ(=カードのテーマ)を解析して、プレイヤーの「抗体」として記憶する。(抗体は1種類・新しく解析すると上書き)
 *   効果破壊・自壊・除外・バウンスでは解析しない。汎用/基本/無テーマの相手は、カテゴリを持たないので解析できない。
 * 抗体と同じカテゴリの相手にだけ、特効(ATK増加・戦闘ダメージ0・ドロー・回収・弱体化)が働く。抗体がなければ、下級はATK0〜100の弱い札。
 * 抗体は P.ab(テーマ1文字)だけ。判定は戦闘・効果の使用時にだけ行う(全カード走査なし)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '免', im: true, n: {} }, o));
const IML = (i) => i.def.theme === '免' && !i.def.extra;                 // 免疫の下級(手札・山札・墓地の札)
const ownIm = (g, p) => g.p[p].field.filter((m) => !m.ctrl && m.def.im && !m.def.extra);
const abOf = (g, p) => g.p[p].ab || null;
const matchP = (g, p, t) => { const ab = abOf(g, p); return !!ab && !!t && g.imCat(t) === ab; };   // プレイヤー側の抗体が、相手の召喚体t(または攻撃体)と一致するか
const foesMatch = (g, p) => g.p[1 - p].field.filter((m) => matchP(g, p, m));
const summoned = (g, m, ev) => ev.mon === m;
const draw = (g, p, n) => { const k = Math.min(n, g.p[p].deck.length); if (k > 0) g.draw(p, k); };
const hasSalv = (g, p) => !g.graveDenied(p) && !g.graveLimited(p) && g.p[p].grave.some(IML);
const salv = (g, p) => { if (!hasSalv(g, p)) return; const l = U(g.p[p].grave.filter(IML)); const t = g.pick(p, 'card', '回収する免疫の下級を選択', l); if (t) g.salvageInst(p, t); };
const hasSrch = (g, p, mx) => g.deckHas(p, (i) => IML(i) && (mx == null || i.def.atk <= mx));
const srch = (g, p, mx) => g.search(p, (i) => IML(i) && (mx == null || i.def.atk <= mx));
const hasRev = (g, p) => g.canSummon(p) && !g.graveDenied(p) && !g.graveLimited(p) && g.p[p].grave.some((i) => IML(i) && g.revivable(i));
const ADAPT = '【適応】このカードが相手の召喚体との戦闘で破壊されたとき、戦闘相手のカテゴリを解析し、抗体として記憶する。';
const once = (g, p, key) => { if (g.limitUsed(p, key) >= 1) return false; g.limitInc(p, key); return true; };
const nothing = { on: { SUMMON: () => false } };
/* ---- モンスター(召喚)の部品。先頭に必ず【適応】 ---- */
const M = {
  core: () => ({ kind: 'draw', hint: 'draw', text: ADAPT + '召喚時：自分に抗体がなければ、カードを1枚引く。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && !abOf(g, m.owner) && g.p[m.owner].deck.length > 0 }, opt: true, resolve: (g, c) => draw(g, c.player, 1) }),
  bite: (v) => Object.assign({ kind: 'adapt', imAtk: v, text: ADAPT + `抗体一致の相手との戦闘時、このカードのATK+${v}。` }, nothing),
  veil: () => Object.assign({ kind: 'guard', imGuard: true, text: ADAPT + '抗体一致の相手と戦闘するとき、自分が受ける戦闘ダメージは0。' }, nothing),
  split: () => Object.assign({ kind: 'draw', text: ADAPT + '抗体一致の相手を戦闘破壊したとき、カードを1枚引く。(同名1ターン1度)', onKill: (g, k, v) => { if (!g.imMatch(k, v) || g.p[k.owner].deck.length === 0 || !once(g, k.owner, 'imK_' + k.def.id)) return; g.stat('imDraw', k.owner); draw(g, k.owner, 1); } }, nothing),
  recall: () => ({ kind: 'salvage', hint: 'salvage', text: ADAPT + '抗体一致の相手が召喚されたとき、自分の墓地の免疫の下級1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => ev.player !== m.owner && g.imMatch(m, ev.mon) && hasSalv(g, m.owner) }, opt: true, resolve: (g, c) => salv(g, c.player) }),
  sup: () => ({ kind: 'debuff', hint: 'debuff', text: ADAPT + '召喚時：抗体一致の相手1体のATKを永続-100する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && foesMatch(g, m.owner).length > 0 }, opt: true, target: (g, c) => foesMatch(g, c.player), resolve: (g, c) => { if (c.target && c.target.onField) g.addMod(c.target, -100, true); } }),
  regen: () => Object.assign({ kind: 'salvage', text: ADAPT + '抗体一致の相手と戦闘したあと、このカードが場に残っていれば、自分の墓地の免疫の下級1枚を手札に加える。(同名1ターン1度)', imAfter: (g, m) => { if (hasSalv(g, m.owner)) { g.stat('imRegen', m.owner); salv(g, m.owner); } } }, nothing),
  base: (v) => Object.assign({ kind: 'adapt', imAtk: v, text: ADAPT + `抗体一致の相手との戦闘時だけ、このカードのATK+${v}。` }, nothing),
  fission: () => ({ kind: 'recruit', hint: 'recruit', text: ADAPT + '召喚時：デッキから、このカードとは別名の免疫の下級1体を場に出す。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && g.canSummon(m.owner) && g.deckHas(m.owner, (i) => IML(i) && i.def.id !== m.def.id) }, opt: true, resolve: (g, c) => { g.recruit(c.player, (i) => IML(i) && i.def.id !== c.def.id); } }),
  guide: () => ({ kind: 'salvage', hint: 'salvage', text: ADAPT + '召喚時：自分の墓地の免疫の下級1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && hasSalv(g, m.owner) }, opt: true, resolve: (g, c) => salv(g, c.player) }),
};
/* ---- 呪文 ---- */
const S = {
  core: { kind: 'search', hint: 'search', text: 'デッキから免疫の下級1枚を手札に加える。', can: (g, c) => hasSrch(g, c.player), resolve: (g, c) => srch(g, c.player) },
  bite: { kind: 'buff', hint: 'buff', text: '自分の免疫の下級1体のATKをこのターン+100する。', can: (g, c) => ownIm(g, c.player).length > 0, target: (g, c) => ownIm(g, c.player), resolve: (g, c) => { if (c.target && c.target.onField) g.addMod(c.target, 100, false); } },
  veil: { kind: 'guard', text: '自分の免疫の下級1体は、効果で1回だけ破壊されない。', can: (g, c) => ownIm(g, c.player).length > 0, target: (g, c) => ownIm(g, c.player), resolve: (g, c) => { if (c.target && c.target.onField) c.target.guard = (c.target.guard || 0) + 1; } },
  split: { kind: 'debuff', hint: 'debuff', text: '相手の召喚体1体のATKをこのターン-100する。抗体一致ならさらに-100。', can: (g, c) => g.p[1 - c.player].field.length > 0, target: (g, c) => g.p[1 - c.player].field, resolve: (g, c) => { const t = c.target; if (!t || !t.onField) return; g.addMod(t, -100, false); if (matchP(g, c.player, t)) g.addMod(t, -100, false); } },
  recall: { kind: 'salvage', hint: 'salvage', text: '自分の墓地の免疫の下級1枚を手札に加える。', can: (g, c) => hasSalv(g, c.player), resolve: (g, c) => salv(g, c.player) },
  sup: { kind: 'debuff', hint: 'debuff', text: '抗体一致の相手1体のATKを永続-150する。', can: (g, c) => foesMatch(g, c.player).length > 0, target: (g, c) => foesMatch(g, c.player), resolve: (g, c) => { if (c.target && c.target.onField) g.addMod(c.target, -150, true); } },
  regen: { kind: 'revive', hint: 'revive', text: '自分の墓地の免疫の下級1体を場に出す。(同名1ターン1度)', can: (g, c) => hasRev(g, c.player) && g.limitUsed(c.player, 'imS_' + c.def.id) < 1, resolve: (g, c) => { g.limitInc(c.player, 'imS_' + c.def.id); g.revive(c.player, IML); } },
  base: { kind: 'search', hint: 'search', text: 'デッキから免疫の下級1枚を手札に加える。', can: (g, c) => hasSrch(g, c.player), resolve: (g, c) => srch(g, c.player) },
  fission: { kind: 'search', hint: 'search', text: 'デッキからATK100以下の免疫の下級1枚を手札に加える。', can: (g, c) => hasSrch(g, c.player, 100), resolve: (g, c) => srch(g, c.player, 100) },
  guide: { kind: 'draw', hint: 'draw', text: '自分の免疫の下級1体を手札に戻し、カードを1枚引く。', can: (g, c) => ownIm(g, c.player).length > 0 && g.p[c.player].deck.length > 0, target: (g, c) => ownIm(g, c.player), resolve: (g, c) => { if (c.target && c.target.onField) g.bounce(c.target); draw(g, c.player, 1); } },
};
/* ---- 仕掛け ---- */
const oppAtk = (g, c) => c.ev.player !== c.player && c.ev.attacker && c.ev.attacker.onField;
const ownImDestroyed = (g, c, battleOnly) => c.ev.player === c.player && c.ev.mon.def.im && !c.ev.mon.def.extra && (!battleOnly || c.ev.reason === 'battle');
const T = {
  core: { kind: 'draw', trig: 'destroyed', text: '自分の免疫の下級が戦闘で破壊されたとき：カードを1枚引く。', cond: (g, c) => ownImDestroyed(g, c, true) && g.p[c.player].deck.length > 0, resolve: (g, c) => draw(g, c.player, 1) },
  bite: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃モンスターのATKをこのターン-100する。', cond: (g, c) => oppAtk(g, c), resolve: (g, c) => g.addMod(c.ev.attacker, -100, false) },
  veil: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：攻撃モンスターが抗体一致なら、攻撃を無効にする。', cond: (g, c) => oppAtk(g, c) && matchP(g, c.player, c.ev.attacker), resolve: (g, c) => { c.ev.negated = true; } },
  split: { kind: 'debuff', trig: 'attack', text: '抗体一致の相手が攻撃したとき：そのATKをこのターン-150する。', cond: (g, c) => oppAtk(g, c) && matchP(g, c.player, c.ev.attacker), resolve: (g, c) => g.addMod(c.ev.attacker, -150, false) },
  recall: { kind: 'draw', trig: 'summon', text: '抗体一致の相手が召喚されたとき：カードを1枚引く。', cond: (g, c) => c.ev.player !== c.player && c.ev.mon.onField && matchP(g, c.player, c.ev.mon) && g.p[c.player].deck.length > 0, resolve: (g, c) => draw(g, c.player, 1) },
  sup: { kind: 'debuff', trig: 'attack', text: '抗体一致の相手が攻撃したとき：そのATKをこのターン-200する。', cond: (g, c) => oppAtk(g, c) && matchP(g, c.player, c.ev.attacker), resolve: (g, c) => g.addMod(c.ev.attacker, -200, false) },
  regen: { kind: 'salvage', trig: 'destroyed', text: '自分の免疫の下級が戦闘で破壊されたとき：自分の墓地の免疫の下級1枚を手札に加える。', cond: (g, c) => ownImDestroyed(g, c, true) && hasSalv(g, c.player), resolve: (g, c) => salv(g, c.player) },
  base: { kind: 'salvage', trig: 'destroyed', text: '自分の免疫の下級が破壊されたとき：自分の墓地の免疫の下級1枚を手札に加える。', cond: (g, c) => ownImDestroyed(g, c, false) && hasSalv(g, c.player), resolve: (g, c) => salv(g, c.player) },
  fission: { kind: 'recruit', trig: 'destroyed', text: '自分の免疫の下級が戦闘で破壊されたとき：手札の免疫の下級1体を場に出す。(1ターン1度)', cond: (g, c) => ownImDestroyed(g, c, true) && g.canSummon(c.player) && g.p[c.player].hand.some(IML) && g.limitUsed(c.player, 'imT_fis') < 1, resolve: (g, c) => { if (!g.canSummon(c.player)) return; const l = U(g.p[c.player].hand.filter(IML)); if (!l.length) return; const t = g.pick(c.player, 'card', '場に出す免疫の下級を選択', l); if (!t) return; g.limitInc(c.player, 'imT_fis'); const inst = g.p[c.player].hand.find((i) => i.id === t.id); if (inst) g.summon(c.player, inst, 'special'); } },
  guide: { kind: 'buff', trig: 'attack', text: '相手の攻撃宣言時：自分の免疫の下級1体のATKをこのターン+100する。', cond: (g, c) => c.ev.player !== c.player && ownIm(g, c.player).length > 0, resolve: (g, c) => { const l = ownIm(g, c.player); if (!l.length) return; const t = l.length === 1 ? l[0] : g.pick(c.player, 'buff', 'ATKを上げる免疫の下級を選択', l); if (t && t.onField) g.addMod(t, 100, false); } },
};
/* ---- 免疫の下級10種(各3枚) ---- */
def({ id: 'imcore', name: '原初の抗体核', atk: 0, monster: M.core(), magic: S.core, trap: T.core });
def({ id: 'imbite', name: '無貌の捕食体', atk: 50, monster: M.bite(200), magic: S.bite, trap: T.bite });
def({ id: 'imveil', name: '透明な防衛膜', atk: 50, monster: M.veil(), magic: S.veil, trap: T.veil });
def({ id: 'imsplit', name: '分解する細胞群', atk: 100, monster: M.split(), magic: S.split, trap: T.split });
def({ id: 'imrecall', name: '記憶する核', atk: 0, monster: M.recall(), magic: S.recall, trap: T.recall });
def({ id: 'imsup', name: '抑制の触手', atk: 50, monster: M.sup(), magic: S.sup, trap: T.sup });
def({ id: 'imregen', name: '再生する残滓', atk: 50, monster: M.regen(), magic: S.regen, trap: T.regen });
def({ id: 'imbase', name: '変異の母細胞', atk: 100, monster: M.base(100), magic: S.base, trap: T.base });
def({ id: 'imfission', name: '異形の分裂体', atk: 0, monster: M.fission(), magic: S.fission, trap: T.fission });
def({ id: 'imguide', name: '群体の案内核', atk: 50, monster: M.guide(), magic: S.guide, trap: T.guide });
/* ---- エクストラ3種(抗体一致のときだけ強い) ---- */
const noM = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const noT = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const X = (o) => def(Object.assign({ im: false, magic: noM, trap: noT }, o));
X({ id: 'ximadapt', name: '適応する免疫塊', atk: 200, extra: { theme: '免', n: 2, noReuse: true, cap: 10 },
  monster: Object.assign({ kind: 'adapt', imAtk: 200, text: '【合成: 免疫の下級2体】抗体一致の相手と戦闘するとき、このカードのATK+200。(最大400)' }, nothing) });
X({ id: 'ximmother', name: '記憶を継ぐ母体', atk: 200, extra: { theme: '免', n: 2, noReuse: true, cap: 10 },
  monster: Object.assign({ kind: 'salvage', text: '【合成: 免疫の下級2体】抗体一致の相手を戦闘破壊したとき、自分の墓地の免疫の下級1枚を手札に加える。(1ターン1度)', onKill: (g, k, v) => { if (!g.imMatch(k, v) || !hasSalv(g, k.owner) || !once(g, k.owner, 'imK_' + k.def.id)) return; g.stat('imMother', k.owner); salv(g, k.owner); } }, nothing) });
X({ id: 'ximzero', name: '終局抗体ゼロ', atk: 250, extra: { theme: '免', n: 3, noReuse: true, cap: 10 },
  monster: Object.assign({ kind: 'adapt', imAtk: 150, text: '【合成: 免疫の下級3体】抗体一致の相手と戦闘するとき、このカードのATK+150。(最大400) 抗体一致の相手を戦闘破壊したとき、カードを1枚引く。(1ターン1度)', onKill: (g, k, v) => { if (!g.imMatch(k, v) || g.p[k.owner].deck.length === 0 || !once(g, k.owner, 'imK_' + k.def.id)) return; g.stat('imDraw', k.owner); draw(g, k.owner, 1); } }, nothing) });
W3.IM_DEFS = raw; W3.IM_IDS = raw.map((d) => d.id);
})();
