/* 掌中の幻術 (イリュージョン) (v3.10 試作): 「消える手札、現れる盤面。」
 * 手札を捨てること自体が手品になり、消えたはずの札が別の利益に変わる、手数の多いテクニカルデッキ。
 * 【新しいルールは「自分の効果で手札を捨てる」だけ】エンジンの g.discardOwn(p, n) で捨てる。捨てた札が onDiscard を持てば、その場で解決(同名1ターン1回。誘発の中の捨て札では、さらに誘発しない)。
 *   呪文として使って墓地へ行く・仕掛けとして伏せる・合成の素材・相手の効果で捨てられる、では誘発しない。
 * 【手札0枚が常に正解ではない】捨てる札が手札に必要(=手札を使い切ると、捨てる効果が使えなくなる)。空白の掌・千枚の奇術王・終幕の奇術王は、手札が減ったあとの補充と大技。
 * 下級8種(ATK0〜100) + エクストラ5種。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const TUNE = (typeof process !== 'undefined' && process.env && process.env.IL_TUNE) ? JSON.parse(process.env.IL_TUNE) : {};   // 検証用
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '幻', il: true }, o));
const ILC = (i) => !!i.def.il, ILL = (i) => !!i.def.il && !i.def.extra;       // 幻術の札(エクストラ含む) / 幻術の下級
const gravePool = (g, p, f) => (g.graveDenied(p) ? [] : g.p[p].grave.filter(f));
const lim = (g, p, key, max) => g.limitUsed(p, key) < max;
const hasHand = (g, p) => g.p[p].hand.length > 0;
const drawN = (g, p, n) => { const k = Math.min(n, g.p[p].deck.length); if (k > 0) { g.draw(p, k); g.stat('ilDraw', p, k); } };
const ownMons = (g, p) => g.p[p].field.filter((m) => !m.ctrl && m.def.il);
const foes = (g, p) => g.p[1 - p].field.filter((m) => !g.immune(m));
const foeDown = (g, p, def, amt) => { const l = foes(g, p); if (!l.length) return; const t = g.pick(p, 'debuff', 'ATKを下げる対象を選択', l, { def, k: 'M' }); if (t) g.addMod(t, -amt, false); };
const allyUp = (g, p, def, amt) => { const l = ownMons(g, p); if (!l.length) return; const t = g.pick(p, 'buff', '強化する幻術の召喚体を選択', l, { def, k: 'M' }); if (t) g.addMod(t, amt, false); };
const toBottom = (g, p) => {   // 墓地の幻術の札1枚を山札の下へ
  if (g.graveDenied(p)) return null; const l = U(g.p[p].grave.filter(ILC)); if (!l.length) return null;
  const t = g.pick(p, 'card', '山札の下に戻す札を選択', l); const inst = t && g.p[p].grave.find((i) => i.id === t.id); if (!inst) return null;
  g.detach(inst); inst.zone = 'deck'; g.p[p].deck.push(inst); g.logOn && g.L(`${g.nm(p)}：${inst.def.name}を山札の下に戻した`); return inst; };
const salvage = (g, p, f) => { if (!lim(g, p, 'ilSalv', 2) || g.graveLimited(p)) return false; const l = U(gravePool(g, p, f || ILC)); if (!l.length) return false; const t = g.pick(p, 'card', '回収する札を選択', l); if (t && g.salvageInst(p, g.p[p].grave.find((i) => i.id === t.id))) { g.limitInc(p, 'ilSalv'); g.stat('ilSalv', p); return true; } return false; };
const revive = (g, p) => { if (!lim(g, p, 'ilRev', 1) || g.graveLimited(p) || !g.canSummon(p)) return false; if (g.revive(p, ILL)) { g.limitInc(p, 'ilRev'); g.stat('ilRev', p); return true; } return false; };
const search = (g, p) => { if (g.deckHas(p, ILL)) { g.search(p, ILL); g.stat('ilSearch', p); } };
const guard1 = (g, p, def, perm) => { const l = ownMons(g, p); if (!l.length) return; const t = g.pick(p, 'buff', '守る幻術の召喚体を選択', l, { def, k: 'M' }); if (t) { if (perm) t.guard = (t.guard || 0) + 1; else t.protectUntil = g.turn; } };
const okDiscard = (g, p) => hasHand(g, p);
const okAlly = (g, p) => ownMons(g, p).length > 0;
const okFoe = (g, p) => foes(g, p).length > 0;
const okSalv = (g, p) => gravePool(g, p, ILC).length > 0 && !g.graveLimited(p) && lim(g, p, 'ilSalv', 2);
const okRevive = (g, p) => gravePool(g, p, ILL).length > 0 && g.canSummon(p) && !g.graveLimited(p) && lim(g, p, 'ilRev', 1);
const okReviveHand = (g, p) => gravePool(g, p, ILL).length > 0 && !g.graveLimited(p) && lim(g, p, 'ilSalv', 2);
const okBottom = (g, p) => !g.graveDenied(p) && g.p[p].grave.some(ILC);

const mkM = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, opt: true, on: { SUMMON: (g, m, ev) => ev.mon === m && s.ok(g, m.owner, m) }, resolve: (g, c) => { if (s.ok(g, c.player, c.mon)) s.act(g, c); } });
const mkS = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, can: (g, c) => s.ok(g, c.player), resolve: (g, c) => { if (s.ok(g, c.player)) s.act(g, c); } });
const whenAtk = (g, c) => c.ev.player !== c.player && c.ev.attacker.onField;
const mkT = (s) => ({ kind: s.kind, trig: s.trig || 'attack', text: s.text, cond: (g, c) => (s.when ? s.when(g, c) : whenAtk(g, c)) && (!s.ok || s.ok(g, c.player, c)), resolve: (g, c) => { if (!s.ok || s.ok(g, c.player, c)) s.act(g, c); } });
const low = (o) => def(Object.assign({ n: {} }, o));
const D = (txt) => `\n【自分の効果で手札から捨てられたとき】${txt}(同名1ターン1度)`;

/* ① 掌中の奇術師: 基本の「捨てる起点」 */
low({ id: 'ilmagician', name: '掌中の奇術師', atk: 50,
  monster: mkM({ kind: 'draw', ok: (g, p) => okDiscard(g, p) && g.p[p].deck.length > 0, text: '召喚時：手札を1枚捨て、カードを1枚引く。(同名1ターン1度)', act: (g, c) => { g.discardOwn(c.player, 1); drawN(g, c.player, 1); } }),
  magic: mkS({ kind: 'debuff', hint: 'debuff', ok: (g, p) => okDiscard(g, p) && okFoe(g, p), text: '手札を1枚捨て、相手の召喚体1体のATKをこのターン-100する。', act: (g, c) => { g.discardOwn(c.player, 1); foeDown(g, c.player, c.def, 100); } }),
  trap: mkT({ kind: 'debuff', ok: (g, p) => okDiscard(g, p), text: '相手の攻撃宣言時：手札を1枚捨て、攻撃してきた召喚体のATKをこのターン-150する。', act: (g, c) => { g.discardOwn(c.player, 1); g.addMod(c.ev.attacker, -150, false); } }) });
/* ② 消える助手: 捨てられると場に出る展開要員 */
low({ id: 'ilassist', name: '消える助手', atk: 0,
  monster: Object.assign(mkM({ kind: 'search', ok: (g, p) => okBottom(g, p), text: '召喚時：自分の墓地の幻術の札1枚を山札の下に戻す。(同名1ターン1度)' + D('このカードを場に出す。'), act: (g, c) => { toBottom(g, c.player); } }), {}),
  onDiscard: (g, p, inst) => { if (inst.zone === 'grave' && g.canSummon(p)) g.summon(p, inst, 'special'); },
  magic: mkS({ kind: 'buff', hint: 'buff', ok: okAlly, text: '自分の幻術の召喚体1体のATKをこのターン+100する。', act: (g, c) => allyUp(g, c.player, c.def, 100) }),
  trap: mkT({ kind: 'buff', ok: okAlly, text: '相手の攻撃宣言時：自分の幻術の召喚体1体のATKをこのターン+100する。', act: (g, c) => allyUp(g, c.player, c.def, 100) }) });
/* ③ 帽子の白兎: 回収 */
low({ id: 'ilrabbit', name: '帽子の白兎', atk: 50,
  monster: mkM({ kind: 'revive', hint: 'card', ok: okSalv, text: '召喚時：自分の墓地の幻術の札1枚を手札に加える。(同名1ターン1度)' + D('自分の墓地の幻術の札1枚を手札に加える。'), act: (g, c) => salvage(g, c.player) }),
  onDiscard: (g, p) => { salvage(g, p); },
  magic: mkS({ kind: 'revive', hint: 'card', ok: okSalv, text: '自分の墓地の幻術の札1枚を手札に加える。', act: (g, c) => salvage(g, c.player) }),
  trap: mkT({ kind: 'debuff', ok: (g, p) => okBottom(g, p) && okFoe(g, p), text: '相手の攻撃宣言時：自分の墓地の幻術の札1枚を山札の下に戻し、相手の召喚体1体のATKをこのターン-100する。', act: (g, c) => { if (toBottom(g, c.player)) foeDown(g, c.player, c.def, 100); } }) });
/* ④ 裏返るカード: 妨害 */
low({ id: 'ilflip', name: '裏返るカード', atk: 0,
  monster: mkM({ kind: 'debuff', hint: 'debuff', ok: okFoe, text: '召喚時：相手の召喚体1体のATKをこのターン-100する。(同名1ターン1度)' + D('相手の召喚体1体のATKをこのターン-150する。'), act: (g, c) => foeDown(g, c.player, c.def, 100) }),
  onDiscard: (g, p, inst) => { if (okFoe(g, p)) foeDown(g, p, inst.def, 150); },
  magic: mkS({ kind: 'debuff', hint: 'debuff', ok: okFoe, text: '相手の召喚体1体のATKをこのターン-150する。', act: (g, c) => foeDown(g, c.player, c.def, 150) }),
  trap: mkT({ kind: 'debuff', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン-200する。', act: (g, c) => g.addMod(c.ev.attacker, -200, false) }) });
/* ⑤ 煙幕の番人: 防御 */
low({ id: 'ilsmoke', name: '煙幕の番人', atk: 100,
  monster: mkM({ kind: 'guard', hint: 'buff', ok: okAlly, text: '召喚時：自分の幻術の召喚体1体に、効果破壊耐性(1回)を与える。(同名1ターン1度)' + D('自分の幻術の召喚体1体に、効果破壊耐性(1回)を与える。'), act: (g, c) => guard1(g, c.player, c.def, true) }),
  onDiscard: (g, p, inst) => { if (okAlly(g, p)) guard1(g, p, inst.def, true); },
  magic: mkS({ kind: 'guard', hint: 'buff', ok: okAlly, text: '自分の幻術の召喚体1体は、このターン効果を受けない。', act: (g, c) => guard1(g, c.player, c.def, false) }),
  trap: mkT({ kind: 'guard', ok: (g, p, c) => okAlly(g, p), text: '相手の攻撃宣言時：自分の幻術の召喚体1体は、このターン効果を受けない。(戦闘では破壊されうる)', act: (g, c) => guard1(g, c.player, c.def, false) }) });
/* ⑥ 手品箱の管理人: サーチ */
low({ id: 'ilcase', name: '手品箱の管理人', atk: 50,
  monster: mkM({ kind: 'search', hint: 'card', ok: (g, p) => okDiscard(g, p) && g.deckHas(p, ILL), text: '召喚時：手札を1枚捨て、デッキから幻術の下級1枚を手札に加える。(同名1ターン1度)', act: (g, c) => { g.discardOwn(c.player, 1); search(g, c.player); } }),
  magic: mkS({ kind: 'draw', ok: (g, p) => okDiscard(g, p) && g.p[p].deck.length > 0, text: '手札を1枚捨て、カードを1枚引く。', act: (g, c) => { g.discardOwn(c.player, 1); drawN(g, c.player, 1); } }),
  trap: mkT({ kind: 'revive', trig: 'summon', when: (g, c) => c.ev.player !== c.player, ok: (g, p) => okDiscard(g, p) && okSalv(g, p), text: '相手が召喚したとき：手札を1枚捨て、自分の墓地の幻術の札1枚を手札に加える。', act: (g, c) => { g.discardOwn(c.player, 1); salvage(g, c.player); } }) });
/* ⑦ 幕間の使い魔: 再展開 */
low({ id: 'ilfamiliar', name: '幕間の使い魔', atk: 0,
  monster: mkM({ kind: 'revive', hint: 'card', ok: okReviveHand, text: '召喚時：自分の墓地の幻術の下級1体を手札に加える。(同名1ターン1度)' + D('自分の墓地の幻術の下級1体を場に出す。'), act: (g, c) => salvage(g, c.player, ILL) }),
  onDiscard: (g, p) => { revive(g, p); },
  magic: mkS({ kind: 'revive', hint: 'card', ok: okRevive, text: '自分の墓地の幻術の下級1体を場に出す。(1ターンに1体まで)', act: (g, c) => revive(g, c.player) }),
  trap: mkT({ kind: 'revive', hint: 'card', ok: okReviveHand, text: '相手の攻撃宣言時：自分の墓地の幻術の下級1体を手札に加える。', act: (g, c) => salvage(g, c.player, ILL) }) });
/* ⑧ 空白の掌: 手札の補充(象徴) */
low({ id: 'ilpalm', name: '空白の掌', atk: 0,
  monster: mkM({ kind: 'draw', ok: (g, p) => !hasHand(g, p) && g.p[p].deck.length > 0, text: '召喚時：自分の手札が0枚なら、カードを2枚引く。(同名1ターン1度)' + D('自分の手札が0枚なら、カードを1枚引く。'), act: (g, c) => drawN(g, c.player, 2) }),
  onDiscard: (g, p) => { if (!hasHand(g, p)) drawN(g, p, 1); },
  magic: mkS({ kind: 'draw', ok: (g, p) => !hasHand(g, p) && g.p[p].deck.length > 0, text: '自分の手札が0枚なら、カードを2枚引く。', act: (g, c) => drawN(g, c.player, 2) }),
  trap: mkT({ kind: 'draw', ok: (g, p) => !hasHand(g, p) && g.p[p].deck.length > 0, text: '相手の攻撃宣言時：自分の手札が0枚なら、カードを1枚引く。', act: (g, c) => drawN(g, c.player, 1) }) });

/* ===== エクストラ5種(奇術王たち。召喚専用) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '幻', il: true, magic: NO_MAGIC, trap: NO_TRAP, n: {} }, o));
const X = (n) => ({ theme: '幻', n, noReuse: true, atkCap: 400, exclusive: true, cap: 10 });
const fuseOn = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const K = (k, d) => (TUNE[k] != null ? TUNE[k] : d);
xdef({ id: 'xilthousand', name: '千枚の奇術王', atk: K('thAtk', 280), extra: X(2),
  monster: { kind: 'draw', text: '【合成: 幻術の下級2体】\n合成召喚時：自分の手札が2枚以下なら、手札が2枚になるまでカードを引く。', on: { SUMMON: fuseOn },
    resolve: (g, c) => { const need = 2 - g.p[c.player].hand.length; if (need > 0) drawN(g, c.player, need); g.stat('ilThousand', c.player); } } });
xdef({ id: 'xilmirror', name: '鏡裏の奇術師', atk: K('miAtk', 300), extra: X(2),
  monster: { kind: 'debuff', hint: 'debuff', text: '【合成: 幻術の下級2体】\n合成召喚時：手札を1枚捨てて(捨てられなければ使えない)、相手の召喚体1体のATKをこのターン-200する。', on: { SUMMON: (g, m, ev) => fuseOn(g, m, ev) && okDiscard(g, m.owner) && okFoe(g, m.owner) },
    resolve: (g, c) => { if (!okDiscard(g, c.player)) return; g.discardOwn(c.player, 1); foeDown(g, c.player, c.def, 200); g.stat('ilMirror', c.player); } } });
xdef({ id: 'xilfinale', name: '終幕の奇術王', atk: K('fiAtk', 350), extra: X(3),
  monster: { kind: 'removal', hint: 'kill', text: '【合成: 幻術の下級3体】\n合成召喚時：自分の手札が0枚なら、相手の召喚体1体を破壊する。手札が1枚以上なら、自分の墓地の幻術の下級1体を場に出す。', on: { SUMMON: fuseOn },
    resolve: (g, c) => { const p = c.player; if (!hasHand(g, p)) { const l = foes(g, p); if (l.length) { const t = g.pick(p, 'kill', '破壊する対象を選択', l, { def: c.def, k: 'M' }); if (t) g.destroy(t, 'effect'); } } else revive(g, p); g.stat('ilFinale', p); } } });
xdef({ id: 'xilfaceless', name: '無貌の幻術師', atk: K('faAtk', 260), extra: X(2),
  onFieldDiscard: (g, p, m) => { allyUp(g, p, m.def, 100); },
  monster: { kind: 'static', hint: 'grow', text: '【合成: 幻術の下級2体】\n自分の効果で手札を捨てたとき、自分の幻術の召喚体1体のATKをこのターン+100する。(1ターンに1度)', on: {}, resolve: () => {} } });
xdef({ id: 'xilvoid', name: '空白より出づる王', atk: K('voAtk', 350), extra: X(3),
  monster: { kind: 'revive', hint: 'card', text: '【合成: 幻術の下級3体】\n合成召喚時：自分の手札が0枚なら、自分の墓地の幻術の札1枚を手札に加える。手札が1枚以上なら、手札を1枚捨てて、自分の墓地の幻術の下級1体を場に出す。', on: { SUMMON: fuseOn },
    resolve: (g, c) => { const p = c.player; if (!hasHand(g, p)) salvage(g, p); else if (okRevive(g, p)) { g.discardOwn(p, 1); revive(g, p); } g.stat('ilVoid', p); } } });
W3.IL_DEFS = raw; W3.IL_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.IL_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
