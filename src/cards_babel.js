/* 出る杭を打つ者 (コミュニスト／仮) (v3.10 試作): 「相手を強くしてから、引きずり下ろす。」
 * 【新しいルールは「制裁」だけ】相手の場にATK300以上の召喚体がいるとき、両方の場のATK300以上の召喚体を、全て持ち主の手札に戻す(破壊ではない。再び召喚できる)。
 *   自分のATK300以上も戻る。ATK300未満(エースの下界の王=290)は戻らない。効果を受けない召喚体は戻らない。1ターンに1度(両方の効果で共通)。
 * 相手のATKを上げる札(偽りの栄誉・天への階段・高慢の祝福・塔上の勲章)は、そのターンだけ相手を強くする。制裁できる札が手札にあるときだけ使える(強くしたまま制裁できないのを防ぐ)。
 * 下級8種 + エース(下界の王) + エクストラ2種。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '塔', bb: true }, o));
const LINE = 300;                                                        // 制裁の線(ATK300以上)
const BBL = (i) => !!i.def.bb && !i.def.extra && i.def.atk <= 100;         // 塔の下級(エースを除く)
const gravePool = (g, p, f) => (g.graveDenied(p) ? [] : g.p[p].grave.filter(f));
const lim = (g, p, key, max) => g.limitUsed(p, key) < max;
const foes = (g, p) => g.p[1 - p].field.filter((m) => !g.immune(m));
const ownBB = (g, p) => g.p[p].field.filter((m) => !m.ctrl && m.def.bb);
const bigFoe = (g, p) => foes(g, p).filter((m) => g.atk(m) >= LINE);
const okSanc = (g, p) => lim(g, p, 'bbSanc', 1) && bigFoe(g, p).length > 0;           // 制裁できる: 今ターン未使用で、相手にATK300以上がいる
/* 制裁: 両方の場のATK300以上(効果を受けないものは除く)を、持ち主の手札へ。戻した数を返す */
function sanction(g, p) {
  if (!okSanc(g, p)) return 0;
  g.limitInc(p, 'bbSanc'); g.stat('bbSanc', p);
  const all = g.p[0].field.concat(g.p[1].field).filter((m) => g.atk(m) >= LINE && !g.immune(m));
  let n = 0; for (const m of all) if (g.bounce(m)) n++;
  g.stat('bbBack', p, n); g.logOn && g.L(`${g.nm(p)}：制裁！ATK${LINE}以上の召喚${n}体が手札に戻った`);
  return n;
}
/* 制裁の用意: 手札に制裁できる札(鎖引きの民=呪文 / 鐘守の老人・下界の王=召喚)があるか。相手を強くする札は、これがあるときだけ使える */
const sancReady = (g, p) => lim(g, p, 'bbSanc', 1) && g.p[p].hand.some((i) => i.def.id === 'bbreturn' || ((i.def.id === 'bbbell' || i.def.id === 'bbking') && g.canSummon(p)));
const lows = (g, p) => g.p[p].hand.filter((i) => BBL(i) && i.def.id !== 'bbhonor');
const drawN = (g, p, n) => { const k = Math.min(n, g.p[p].deck.length); if (k > 0) { g.draw(p, k); g.stat('bbDraw', p, k); } };
const search = (g, p, f) => { if (g.deckHas(p, f)) { g.search(p, f); g.stat('bbSearch', p); return true; } return false; };
const salvage = (g, p, f) => { if (!lim(g, p, 'bbSalv', 2) || g.graveLimited(p)) return false; const l = U(gravePool(g, p, f || BBL)); if (!l.length) return false; const t = g.pick(p, 'card', '回収する札を選択', l); if (t && g.salvageInst(p, g.p[p].grave.find((i) => i.id === t.id))) { g.limitInc(p, 'bbSalv'); g.stat('bbSalv', p); return true; } return false; };
const okSalv = (g, p) => gravePool(g, p, BBL).length > 0 && !g.graveLimited(p) && lim(g, p, 'bbSalv', 2);
const foeDown = (g, p, def, amt) => { const l = foes(g, p); if (!l.length) return; const t = g.pick(p, 'debuff', 'ATKを下げる対象を選択', l, { def, k: 'M' }); if (t) g.addMod(t, -amt, false); };
const allyUp = (g, p, def, amt) => { const l = ownBB(g, p); if (!l.length) return; const t = g.pick(p, 'buff', '強化する塔の召喚体を選択', l, { def, k: 'M' }); if (t) g.addMod(t, amt, false); };
/* 相手を強くする: そのターンだけ。強化の結果ATK300以上になる相手がいるときだけ(制裁の用意があるときだけ) */
const raiseList = (g, p, amt) => foes(g, p).filter((m) => g.atk(m) < LINE && g.atk(m) + amt >= LINE);
const okRaise = (g, p, amt) => sancReady(g, p) && raiseList(g, p, amt).length > 0;
const raise1 = (g, p, def, amt, set) => { const l = set ? foes(g, p).filter((m) => g.atk(m) < LINE) : raiseList(g, p, amt); if (!l.length) return false; const t = g.pick(p, 'debuff', '強くする(あとで制裁する)相手の召喚体を選択', l, { def, k: 'M' }); if (!t) return false; g.addMod(t, set ? LINE - g.atk(t) : amt, false); g.stat('bbRaise', p); return true; };
const okRaiseSet = (g, p) => sancReady(g, p) && foes(g, p).some((m) => g.atk(m) < LINE);
const okRaiseAll = (g, p, amt) => sancReady(g, p) && raiseList(g, p, amt).length > 0;
const raiseAll = (g, p, amt) => { for (const m of foes(g, p)) g.addMod(m, amt, false); g.stat('bbRaise', p); };

const mkM = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, opt: true, on: { SUMMON: (g, m, ev) => ev.mon === m && s.ok(g, m.owner, m) }, resolve: (g, c) => { if (s.ok(g, c.player, c.mon)) s.act(g, c); } });
const mkS = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, can: (g, c) => s.ok(g, c.player), resolve: (g, c) => { if (s.ok(g, c.player)) s.act(g, c); } });
const whenAtk = (g, c) => c.ev.player !== c.player && c.ev.attacker.onField;
const mkT = (s) => ({ kind: s.kind, trig: s.trig || 'attack', text: s.text, cond: (g, c) => (s.when ? s.when(g, c) : whenAtk(g, c)) && (!s.ok || s.ok(g, c.player, c)), resolve: (g, c) => { if (!s.ok || s.ok(g, c.player, c)) s.act(g, c); } });
const low = (o) => def(Object.assign({ n: {} }, o));
const SANC = '制裁(相手の場にATK300以上の召喚体がいるとき、両方の場のATK300以上の召喚体を全て持ち主の手札に戻す。1ターンに1度)';
const READY = '(手札に制裁できる札があるときだけ)';
const atkDown = (amt, txt) => mkT({ kind: 'debuff', text: `相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン-${amt}する。${txt || ''}`, act: (g, c) => g.addMod(c.ev.attacker, -amt, false) });

/* ① 杭打ちの見習い: 下級のサーチ・回収 */
low({ id: 'bbmason', name: '杭打ちの見習い', atk: 50,
  monster: mkM({ kind: 'search', hint: 'card', ok: (g, p) => g.deckHas(p, BBL), text: '召喚時：デッキから塔の下級(ATK100以下)1枚を手札に加える。(同名1ターン1度)', act: (g, c) => search(g, c.player, BBL) }),
  magic: mkS({ kind: 'revive', hint: 'card', ok: okSalv, text: '自分の墓地の塔の下級1枚を手札に加える。(1ターンに2枚まで)', act: (g, c) => salvage(g, c.player) }),
  trap: atkDown(100) });
/* ② 足枷の職人: ドロー */
low({ id: 'bbcarrier', name: '足枷の職人', atk: 0,
  monster: mkM({ kind: 'draw', ok: (g, p) => g.p[p].hand.length <= 3 && g.p[p].deck.length > 0, text: '召喚時：自分の手札が3枚以下なら、カードを1枚引く。(同名1ターン1度)', act: (g, c) => drawN(g, c.player, 1) }),
  magic: mkS({ kind: 'draw', ok: (g, p) => g.p[p].hand.length > 0 && g.p[p].deck.length > 0, text: '手札を1枚捨て、カードを1枚引く。', act: (g, c) => { g.discardOwn(c.player, 1); drawN(g, c.player, 1); } }),
  trap: mkT({ kind: 'draw', ok: (g, p) => g.p[p].hand.length <= 2 && g.p[p].deck.length > 0, text: '相手の攻撃宣言時：自分の手札が2枚以下なら、カードを1枚引く。', act: (g, c) => drawN(g, c.player, 1) }) });
/* ③ 鐘守の老人: 制裁(召喚時)・攻撃してきたATK300以上を制裁(仕掛け) */
low({ id: 'bbbell', name: '鐘守の老人', atk: 10,
  monster: mkM({ kind: 'bounce', hint: 'kill', ok: okSanc, text: `召喚時：${SANC}を行う。(同名1ターン1度)`, act: (g, c) => sanction(g, c.player) }),
  magic: mkS({ kind: 'buff', hint: 'buff', ok: (g, p) => ownBB(g, p).length > 0, text: '自分の塔の召喚体1体のATKをこのターン+50する。', act: (g, c) => allyUp(g, c.player, c.def, 50) }),
  trap: mkT({ kind: 'bounce', ok: (g, p, c) => okSanc(g, p) && g.atk(c.ev.attacker) >= LINE, text: `相手のATK300以上の召喚体が攻撃宣言したとき：${SANC}を行う。`, act: (g, c) => sanction(g, c.player) }) });
/* ④ 表彰係: 偽りの栄誉 / 塔上の勲章 */
low({ id: 'bbhonor', name: '表彰係', atk: 0,
  monster: mkM({ kind: 'debuff', hint: 'debuff', ok: (g, p) => okRaise(g, p, 150), text: `召喚時：${READY}ATK150〜299の相手の召喚体1体のATKをこのターン+150する。(同名1ターン1度)`, act: (g, c) => raise1(g, c.player, c.def, 150) }),
  magic: mkS({ kind: 'debuff', hint: 'debuff', ok: (g, p) => okRaise(g, p, 100) && g.p[p].deck.length > 0, text: `${READY}ATK200〜299の相手の召喚体1体のATKをこのターン+100し、カードを1枚引く。`, act: (g, c) => { if (raise1(g, c.player, c.def, 100)) drawN(g, c.player, 1); } }),
  trap: atkDown(100) });
/* ⑤ 塔の監督官: 天への階段 */
low({ id: 'bbstair', name: '塔の監督官', atk: 50,
  monster: mkM({ kind: 'debuff', hint: 'debuff', ok: okRaiseSet, text: `召喚時：${READY}ATK300未満の相手の召喚体1体のATKを、このターン300にする。(同名1ターン1度)`, act: (g, c) => raise1(g, c.player, c.def, 0, true) }),
  magic: mkS({ kind: 'debuff', hint: 'debuff', ok: okRaiseSet, text: `${READY}ATK300未満の相手の召喚体1体のATKを、このターン300にする。`, act: (g, c) => raise1(g, c.player, c.def, 0, true) }),
  trap: mkT({ kind: 'guard', ok: (g, p) => g.p[p].field.length < g.p[1 - p].field.length, text: '相手の攻撃宣言時：自分の場の召喚体が相手より少なければ、その攻撃を無効にする。', act: (g, c) => { c.ev.negated = true; } }) });
/* ⑥ 指差しの告発者: 高慢の祝福 */
low({ id: 'bbbless', name: '指差しの告発者', atk: 0,
  monster: mkM({ kind: 'debuff', ok: (g, p) => okRaiseAll(g, p, 50), text: `召喚時：${READY}相手の召喚体全てのATKをこのターン+50する。(同名1ターン1度)`, act: (g, c) => raiseAll(g, c.player, 50) }),
  magic: mkS({ kind: 'debuff', ok: (g, p) => okRaiseAll(g, p, 50), text: `${READY}相手の召喚体全てのATKをこのターン+50する。`, act: (g, c) => raiseAll(g, c.player, 50) }),
  trap: atkDown(150) });
/* ⑦ 鎖引きの民: 地上への帰還(制裁・呪文) / 大物の召喚体に応じる仕掛け */
low({ id: 'bbreturn', name: '鎖引きの民', atk: 100,
  monster: mkM({ kind: 'revive', hint: 'card', ok: okSalv, text: '召喚時：自分の墓地の塔の下級1枚を手札に加える。(同名1ターン1度)', act: (g, c) => salvage(g, c.player) }),
  magic: mkS({ kind: 'bounce', hint: 'kill', ok: okSanc, text: `地上への帰還：${SANC}を行う。`, act: (g, c) => sanction(g, c.player) }),
  trap: mkT({ kind: 'bounce', trig: 'summon', when: (g, c) => c.ev.player !== c.player && c.ev.mon.onField && g.atk(c.ev.mon) >= LINE, ok: (g, p) => okSanc(g, p), text: `相手がATK300以上の召喚体を出したとき：${SANC}を行う。`, act: (g, c) => sanction(g, c.player) }) });
/* ⑧ 鉤縄の石工: 体・守り */
low({ id: 'bbrebel', name: '鉤縄の石工', atk: 100,
  monster: mkM({ kind: 'guard', hint: 'buff', ok: (g, p, m) => ownBB(g, p).length >= 2, text: '召喚時：自分の場に他の塔の召喚体がいるなら、自分の塔の召喚体1体に効果破壊耐性(1回)を与える。(同名1ターン1度)', act: (g, c) => { const l = ownBB(g, c.player); const t = g.pick(c.player, 'buff', '守る塔の召喚体を選択', l, { def: c.def, k: 'M' }); if (t) t.guard = (t.guard || 0) + 1; } }),
  magic: mkS({ kind: 'buff', hint: 'buff', ok: (g, p) => ownBB(g, p).some((m) => g.atk(m) + 50 < LINE), text: '自分のATK250以下の塔の召喚体1体のATKをこのターン+50する。', act: (g, c) => { const l = ownBB(g, c.player).filter((m) => g.atk(m) + 50 < LINE); const t = l.length && g.pick(c.player, 'buff', '強化する塔の召喚体を選択', l, { def: c.def, k: 'M' }); if (t) g.addMod(t, 50, false); } }),
  trap: atkDown(200) });
/* v3.14 下界の王: ATK290のまま、自分の墓地に塔のカードがないと攻撃できない(足を引っ張る側。塔の下級が倒れて初めて王が動ける) */
const lead = (mon) => { mon.needGraveTheme = '塔'; mon.text += '\n【沈黙の王】自分の墓地に塔のカードがないと、このカードは攻撃できない。'; return mon; };
/* ⑨ 下界の王(エース): ATK290。制裁に巻き込まれない。常にATKが上がる効果は持たない */
def({ id: 'bbking', name: '下界の王', atk: 290, n: {},
  monster: lead(mkM({ kind: 'bounce', hint: 'kill', ok: (g, p) => okSanc(g, p) || (g.canSummon(p) && lows(g, p).length > 0 && g.p[1 - p].field.length > g.p[p].field.length), text: `召喚時：${SANC}を行ってもよい。その後、相手の場の召喚体が自分より多いなら、手札の塔の下級1体を場に出す。(同名1ターン1度)`,
    act: (g, c) => { const p = c.player; sanction(g, p); if (g.canSummon(p) && g.p[1 - p].field.length > g.p[p].field.length) { const l = U(lows(g, p)); if (l.length) { const t = g.pick(p, 'card', '場に出す塔の下級を選択', l); const inst = t && g.p[p].hand.find((i) => i.id === t.id); if (inst) g.summon(p, inst, 'special'); } } } })),
  magic: mkS({ kind: 'recruit', hint: 'card', ok: (g, p) => g.canSummon(p) && g.deckHas(p, BBL) && lim(g, p, 'bbRec', 1), text: 'デッキから塔の下級1体を場に出す。(1ターンに1度)', act: (g, c) => { if (g.recruit(c.player, BBL)) { g.limitInc(c.player, 'bbRec'); g.stat('bbRecruit', c.player); } } }),
  trap: mkT({ kind: 'bounce', ok: (g, p, c) => g.atk(c.ev.attacker) >= LINE && !g.immune(c.ev.attacker), text: '相手のATK300以上の召喚体が攻撃宣言したとき：その攻撃を無効にし、その召喚体を持ち主の手札に戻す。', act: (g, c) => { c.ev.negated = true; g.bounce(c.ev.attacker); } }) });

/* ===== エクストラ2種(召喚専用。ATK300未満=制裁に巻き込まれない) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '塔', bb: true, magic: NO_MAGIC, trap: NO_TRAP, n: {} }, o));
const X = (n) => ({ theme: '塔', n, noReuse: true, atkCap: 290, exclusive: true, cap: 10 });
const fuseOn = (g, m, ev) => ev.mon === m && ev.from === 'extra';
xdef({ id: 'xbbspeaker', name: '群衆の代表', atk: 240, extra: X(2),
  monster: { kind: 'revive', hint: 'card', text: '【合成: 塔の下級2体】\n合成召喚時：自分の墓地の塔の下級1枚を手札に加える。', on: { SUMMON: (g, m, ev) => fuseOn(g, m, ev) && okSalv(g, m.owner) },
    resolve: (g, c) => { salvage(g, c.player); } } });
xdef({ id: 'xbbarchitect', name: '追放執行人', atk: 280, extra: X(3),
  monster: { kind: 'debuff', hint: 'debuff', text: '【合成: 塔の下級3体】\n合成召喚時：カードを1枚引き、相手の召喚体1体のATKをこのターン-100する。', on: { SUMMON: fuseOn },
    resolve: (g, c) => { drawN(g, c.player, 1); foeDown(g, c.player, c.def, 100); } } });

W3.BB_DEFS = raw; W3.BB_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.BB_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
W3.bbSanction = sanction; W3.bbOkSanc = okSanc; W3.bbSancReady = sancReady; W3.bbRaiseList = raiseList;
})();
