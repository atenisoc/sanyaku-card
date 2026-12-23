/* 再起動の継承機 v3.35(プレビュー試作): 沈黙の防衛網の人類が、廃棄された継承機を再起動して戦う。
 * 共通【再起動】: 墓地から特殊召喚されるたび、そのカードのATKが永続で+100(最大+300)。壊されても、強くなって帰ってくる。
 * 下級は、墓地からの蘇生・墓地への準備・蘇生したときの追加効果を分け合う。エクストラの継承機も、蘇生すればさらに強くなる。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '再', rb: true, n: {} }, o));
const RB = (i) => i.def.theme === '再';
const RBL = (i) => i.def.theme === '再' && !i.def.extra;
const RBM = (i) => i.def.theme === '再' && !i.def.token;
const REB = '【再起動】墓地から特殊召喚されるたび、このカードのATKが永続で+100(最大+200)。';
const rbBonus = (g, m) => 100 * Math.min(2, (m.inst && m.inst.rbN) || 0);
const fromHand = (g, m, ev) => ev.mon === m && ev.from !== 'grave';
const fromGrave = (g, m, ev) => ev.mon === m && ev.from === 'grave';
const canRevL = (g, p) => !g.graveDenied(p) && g.canSummon(p) && graveOf(g, p, (i) => RBL(i) && g.revivable(i)).length > 0;
const canRevM = (g, p) => !g.graveDenied(p) && g.canSummon(p) && graveOf(g, p, (i) => RBM(i) && g.revivable(i)).length > 0;
const mon = (o) => Object.assign({ selfBonus: rbBonus, opt: true }, o);

/* ---- 下級5種(各3枚) ---- */
def({ id: 'rbtech', name: '再起動の整備兵', atk: 50,
  monster: mon({ kind: 'revive', hint: 'card', text: '召喚時(手札から)：自分の墓地の再起動の下級1体を特殊召喚する。\n' + REB, on: { SUMMON: fromHand }, can: (g, c) => canRevL(g, c.player), resolve: (g, c) => { g.revive(c.player, RBL); } }),
  magic: { kind: 'revive', hint: 'card', text: '自分の墓地の再起動の下級1体を特殊召喚する。', can: (g, c) => canRevL(g, c.player), resolve: (g, c) => { g.revive(c.player, RBL); } },
  trap: { kind: 'util', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：デッキから再起動の下級1枚を墓地へ送る。', cond: (g, c) => c.ev.player === c.player && g.deckHas(c.player, RBL),
    resolve: (g, c) => { const p = c.player; const l = U(g.p[p].deck.filter(RBL)); if (!l.length) return; const t = g.pick(p, 'card', '墓地へ送る再起動の下級を選択', l); const inst = t && g.p[p].deck.find((i) => i.id === t.id); if (inst) g.move(inst, 'grave'); } } });
def({ id: 'rbsapper', name: '再起動の工兵', atk: 50,
  monster: mon({ kind: 'draw', text: '召喚時(手札から)：デッキから再起動の下級1枚を墓地へ送り、カードを1枚引く。\n' + REB, on: { SUMMON: fromHand }, can: (g, c) => g.deckHas(c.player, RBL) && g.p[c.player].deck.length > 1,
    resolve: (g, c) => { const p = c.player; const l = U(g.p[p].deck.filter(RBL)); if (!l.length) return; const t = g.pick(p, 'card', '墓地へ送る再起動の下級を選択', l); const inst = t && g.p[p].deck.find((i) => i.id === t.id); if (inst) g.move(inst, 'grave'); g.draw(p, 1); } }),
  magic: { kind: 'search', text: 'デッキから再起動の下級1枚を手札に加える。', can: (g, c) => g.deckHas(c.player, RBL), resolve: (g, c) => { g.search(c.player, RBL); } },
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：その召喚体のATKをこのターン-100する。', cond: (g, c) => oppAtk(c) && c.ev.mon.onField, resolve: (g, c) => g.addMod(c.ev.mon, -100, false) } });
def({ id: 'rbmedic', name: '再起動の衛生兵', atk: 50,
  monster: mon({ kind: 'draw', text: '召喚時(手札から)：カードを1枚引き、手札を1枚墓地へ送る。\n' + REB, on: { SUMMON: fromHand }, can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => { const p = c.player; g.draw(p, 1); if (g.p[p].hand.length) g.discard(p, 1); } }),
  magic: { kind: 'revive', hint: 'card', text: '自分の墓地の再起動の下級1枚を手札に加える。', can: (g, c) => graveOf(g, c.player, RBL).length > 0, target: (g, c) => graveOf(g, c.player, RBL), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  trap: { kind: 'heal', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分のHPを100回復する。', cond: (g, c) => c.ev.player === c.player, resolve: (g, c) => { g.heal(c.player, 100); } } });
def({ id: 'rbguard', name: '再起動の防衛兵', atk: 100,
  monster: mon({ kind: 'debuff', hint: 'debuff', text: '墓地から特殊召喚されたとき：相手のモンスター1体のATKをこのターン-200する。\n' + REB, on: { SUMMON: fromGrave }, can: (g, c) => foe(g, c).length > 0, target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -200, false) }),
  magic: { kind: 'debuff', hint: 'debuff', text: '相手のモンスター1体のATKをこのターン-100する。', can: (g, c) => foe(g, c).length > 0, target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -100, false) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -100, false) } });
def({ id: 'rbcaptain', name: '再起動の隊長', atk: 100,
  monster: mon({ kind: 'buff', text: '墓地から特殊召喚されたとき：自分の場の他の再起動のモンスター全てのATKを、このターン+100する。\n' + REB, on: { SUMMON: fromGrave }, can: (g, c) => own(g, c).some((x) => x !== c.mon && x.def.theme === '再'),
    resolve: (g, c) => { for (const x of own(g, c)) if (x !== c.mon && x.def.theme === '再') g.addMod(x, 100, false); } }),
  magic: { kind: 'buff', hint: 'buff', text: '自分のモンスター1体のATKをこのターン+100する。', can: (g, c) => own(g, c).length > 0, target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, 100, false) },
  trap: { kind: 'revive', trig: 'destroyed', hint: 'card', text: '自分のモンスターが破壊されたとき：自分の墓地の再起動の下級1体を特殊召喚する。', cond: (g, c) => c.ev.player === c.player && canRevL(g, c.player), resolve: (g, c) => { g.revive(c.player, RBL); } } });

/* ---- エクストラ: 継承機 ---- */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const fuseOn = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const graveRB = (g, p) => (g.graveDenied(p) ? [] : g.p[p].grave.filter(RBM));
raw.push({ id: 'xrbsemi', name: '半起動の継承機', theme: '再', rb: true, atk: 100, n: {}, magic: NO_MAGIC, trap: NO_TRAP, extra: { theme: '再', maxAtk: 100, n: 2, noReuse: true, exclusive: true, cap: 10, atkCap: 500 },
  monster: { kind: 'revive', text: '【合成: 再起動の下級2体】\n合成召喚時：自分の墓地の再起動の下級1体を特殊召喚する。\n自分の墓地の再起動の札1枚につき、このカードのATK+10(最大+100)。\n' + REB, opt: true, on: { SUMMON: fuseOn }, can: (g, c) => canRevL(g, c.player), resolve: (g, c) => { g.revive(c.player, RBL); },
    selfBonus: (g, m) => rbBonus(g, m) + 10 * Math.min(10, graveRB(g, m.owner).length) } });
raw.push({ id: 'xrbfull', name: '全起動の継承機', theme: '再', rb: true, atk: 200, n: {}, magic: NO_MAGIC, trap: NO_TRAP,
  extra: { theme: '再', maxAtk: 100, n: 3, noReuse: true, exclusive: true, cap: 10, atkCap: 700, condFn: (g, p) => (graveRB(g, p).length >= 4 ? null : `墓地の再起動の札が4枚以上必要(いま${graveRB(g, p).length}枚)`) },
  monster: { kind: 'revive', text: '【合成: 再起動の下級3体＋墓地の再起動の札4枚以上】\n合成召喚時：自分の墓地の再起動の下級1体を特殊召喚する。\n' + REB, opt: true, on: { SUMMON: fuseOn }, can: (g, c) => canRevL(g, c.player),
    resolve: (g, c) => { g.revive(c.player, RBL); }, selfBonus: rbBonus } });

W3.RB_DEFS = raw; W3.RB_IDS = raw.map((d) => d.id);
})();
