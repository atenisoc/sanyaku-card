/* 終わらぬ戦線 (エンドレスウォー) (v3.9 試作): 「兵士は尽きない。だが、戦争も終わらない。」
 * 殲滅機竜が投入される前の、人間中心の軍隊デッキ。兵士を次々に展開し、倒されても補給で戦線を維持する。仕掛けは弱め。
 * 三すくみ: 終わらぬ戦線 → 終戦の抵抗軍(物量+限定除去) / 殲滅戦争 → 終わらぬ戦線(全敵攻撃で兵士を全て戦闘破壊) / 終戦の抵抗軍 → 殲滅戦争。
 *
 * 【集団戦術】自分の場の「兵士」(このテーマのカード。エクストラも数える)の数で強くなる。専用カウンターは作らず、場の兵士数をその場で数える動的ATK(monster.selfBonus)。
 *   前線歩兵は兵士1体につきATK+20(自身も数える)。機甲歩兵は兵士3体以上で+100、最後の突撃兵は4体以上で+100。エクストラは3〜4体以上で+100。
 *   (調整: 依頼書の初期案のATK(100/50/50/150/100/50/50/150)から、三すくみのために全員-50にした。ATK0の兵士は、集団戦術や補給で役に立つが、戦闘では弱い。)
 * 【補給線】リクルートは1体ずつ(同名1ターン1度)。回収は1ターン合計2枚まで、「破壊されたときの補充」は1ターン1体まで(無限リクルート防止)。
 * 【限定除去】戦線指揮官は、兵士2体以上のとき(初期案は4体以上。三すくみの調整で緩和)、ATK50以下の召喚体1体を効果破壊する(戦闘破壊時の遺言を持つ小型の敵を、戦闘せずに除去する)。万能の除去にはしない。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const EWC = (i) => !!i.def.ew, EWL = (i) => !!i.def.ew && !i.def.extra;   // 兵士(エクストラ含む) / 兵士の下級
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '戦', ew: true }, o));
const TUNE = (typeof process !== 'undefined' && process.env && process.env.EW_TUNE) ? JSON.parse(process.env.EW_TUNE) : {};   // 検証用
const PER = TUNE.per != null ? TUNE.per : 20;          // 前線歩兵: 兵士1体あたりのATK
const CMD_N = TUNE.cmdN != null ? TUNE.cmdN : 2;   // 戦線指揮官の除去に必要な兵士数
const KILL_MAX = TUNE.killMax != null ? TUNE.killMax : 50;   // 戦線指揮官: 破壊できる相手のATKの上限
const gravePool = (g, p, f) => (g.graveDenied(p) ? [] : g.p[p].grave.filter(f));
const lim = (g, p, key, max) => g.limitUsed(p, key) < max;
const count = (g, p) => g.p[p].field.filter((m) => !m.ctrl && m.def.ew).length;   // 場の兵士数(自身も数える)
const bonus = (need, amt) => (g, m) => (count(g, m.owner) >= need ? amt : 0);
const drawN = (g, p, n) => { const k = Math.min(n, g.p[p].deck.length); if (k > 0) { g.draw(p, k); g.stat('ewDraw', p, k); } };
const recruit = (g, p) => { if (!g.canSummon(p) || !g.deckHas(p, EWL)) return; g.recruit(p, EWL); g.stat('ewRecruit', p); };
const search = (g, p) => { if (g.deckHas(p, EWL)) { g.search(p, EWL); g.stat('ewSearch', p); } };
const salvage = (g, p) => { if (!lim(g, p, 'ewSalv', 2) || g.graveLimited(p)) return; const l = U(gravePool(g, p, EWL)); if (!l.length) return; const t = g.pick(p, 'card', '回収する兵士を選択', l); if (t && g.salvageInst(p, g.p[p].grave.find((i) => i.id === t.id))) { g.limitInc(p, 'ewSalv'); g.stat('ewSalv', p); } };
const revive = (g, p) => { if (!lim(g, p, 'ewRev', 1) || g.graveLimited(p) || !g.canSummon(p)) return; if (g.revive(p, EWL)) { g.limitInc(p, 'ewRev'); g.stat('ewRev', p); } };
const replenish = (g, p) => {   // 補充: 手札から兵士の下級1体を特殊召喚(1ターン1体)
  if (!lim(g, p, 'ewRep', 1) || !g.canSummon(p)) return; const l = U(g.p[p].hand.filter(EWL)); if (!l.length) return;
  const t = g.pick(p, 'card', '補充する兵士を選択', l); const inst = t && g.p[p].hand.find((i) => i.id === t.id); if (inst && g.summon(p, inst, 'special')) { g.limitInc(p, 'ewRep'); g.stat('ewRep', p); } };
const heal = (g, p, amt) => { const b = g.p[p].hp; g.heal(p, amt); g.stat('ewHeal', p, Math.max(0, g.p[p].hp - b)); };
const ownSoldiers = (g, p) => g.p[p].field.filter((m) => !m.ctrl && m.def.ew);
const buffOne = (g, c, amt) => { const l = ownSoldiers(g, c.player); if (!l.length) return; const t = g.pick(c.player, 'buff', '強化する兵士を選択', l, { def: c.def, k: 'M' }); if (t) g.addMod(t, amt, false); };
const buffAll = (g, c, amt) => { for (const m of ownSoldiers(g, c.player)) g.addMod(m, amt, false); };
const okRecruit = (g, p) => g.canSummon(p) && g.deckHas(p, EWL);
const okSearch = (g, p) => g.deckHas(p, EWL);
const okSalv = (g, p) => gravePool(g, p, EWL).length > 0 && !g.graveLimited(p) && lim(g, p, 'ewSalv', 2);
const okRev = (g, p) => gravePool(g, p, EWL).length > 0 && g.canSummon(p) && !g.graveLimited(p) && lim(g, p, 'ewRev', 1);
const okAlly = (g, p) => ownSoldiers(g, p).length > 0;
const okRep = (g, p) => g.canSummon(p) && lim(g, p, 'ewRep', 1) && g.p[p].hand.some(EWL);

const mkM = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, opt: true, selfBonus: s.selfBonus,
  on: s.on || { SUMMON: (g, m, ev) => ev.mon === m && s.ok(g, m.owner, m) }, resolve: (g, c) => { if (s.ok(g, c.player, c.mon)) s.act(g, c); } });
const mkS = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, can: (g, c) => s.ok(g, c.player), resolve: (g, c) => { if (s.ok(g, c.player)) s.act(g, c); } });
const lostEw = (g, c) => c.ev.player === c.player && c.ev.mon.def.ew;                                 // 自分の兵士が(戦闘でも効果でも)破壊されたとき
const lostBattle = (g, c) => lostEw(g, c) && c.ev.reason === 'battle';                                // 戦闘で破壊されたとき
const mkT = (s) => ({ kind: s.kind, trig: s.trig || 'destroyed', text: s.text, cond: (g, c) => (s.when ? s.when(g, c) : lostBattle(g, c)) && (!s.ok || s.ok(g, c.player)), resolve: (g, c) => { if (!s.ok || s.ok(g, c.player)) s.act(g, c); } });
const whenAtk = (g, c) => c.ev.player !== c.player && c.ev.attacker.onField;
const weakenAtk = (g, c, amt) => g.addMod(c.ev.attacker, -amt, false);
const low = (o) => def(Object.assign({ n: {} }, o));

/* ① 前線歩兵: 基本戦力と展開 */
low({ id: 'ewinf', name: '前線歩兵', atk: 50,
  monster: mkM({ kind: 'search', hint: 'card', selfBonus: (g, m) => PER * count(g, m.owner), ok: (g, p) => count(g, p) >= 2 && okRecruit(g, p), text: `【集団戦術】自分の場の兵士1体につき、このカードのATK+${PER}。(自身も数える)\n召喚時：自分の場に兵士が2体以上いるなら、デッキから兵士の下級1体を場に出す。(同名1ターン1度)`, act: (g, c) => recruit(g, c.player) }),
  magic: mkS({ kind: 'buff', hint: 'buff', ok: okAlly, text: '自分の兵士1体のATKをこのターン+100する。', act: (g, c) => buffOne(g, c, 100) }),
  trap: mkT({ kind: 'revive', ok: okRep, text: '自分の兵士が戦闘で破壊されたとき：手札から兵士の下級1体を場に出す。(1ターンに1体まで)', act: (g, c) => replenish(g, c.player) }) });
/* ② 戦場の衛生兵: 戦線維持 */
low({ id: 'ewmedic', name: '戦場の衛生兵', atk: 0,
  monster: mkM({ kind: 'revive', hint: 'card', ok: (g, p, m) => true, on: { DESTROYED: (g, m, ev) => ev.mon !== m && ev.reason === 'battle' && ev.mon.owner === m.owner && ev.mon.def.ew && gravePool(g, m.owner, EWL).length > 0 && lim(g, m.owner, 'ewSalv', 2) && g.limitUsed(m.owner, 'ewMed') < 1 },
    text: '自分の兵士が戦闘で破壊されたとき：自分の墓地の兵士の下級1枚を手札に加える。(このカードが場にいる間、自分のターンでも相手のターンでも、1ターンに1回)', act: (g, c) => { if (g.limitUsed(c.player, 'ewMed') < 1) { g.limitInc(c.player, 'ewMed'); salvage(g, c.player); } } }),
  magic: mkS({ kind: 'heal', ok: () => true, text: '自分のHPを100回復する。', act: (g, c) => heal(g, c.player, 100) }),
  trap: mkT({ kind: 'heal', text: '自分の兵士が戦闘で破壊されたとき：自分のHPを100回復する。', act: (g, c) => heal(g, c.player, 100) }) });
/* ③ 補給部隊: 手札・後続の確保 */
low({ id: 'ewsupply', name: '補給部隊', atk: 0,
  monster: mkM({ kind: 'draw', ok: (g, p) => g.p[p].deck.length > 0 && g.p[p].hand.length <= 3, text: '召喚時：自分の手札が3枚以下なら、カードを1枚引く。(同名1ターン1度)', act: (g, c) => drawN(g, c.player, 1) }),
  magic: mkS({ kind: 'search', hint: 'card', ok: okSearch, text: 'デッキから兵士の下級1枚を手札に加える。', act: (g, c) => search(g, c.player) }),
  trap: mkT({ kind: 'revive', when: lostEw, ok: okRep, text: '自分の兵士が破壊されたとき：手札から兵士の下級1体を場に出す。(1ターンに1体まで)', act: (g, c) => replenish(g, c.player) }) });
/* ④ 機甲歩兵: 主力アタッカー */
low({ id: 'ewarmor', name: '機甲歩兵', atk: 50,
  monster: mkM({ kind: 'static', hint: 'grow', selfBonus: bonus(3, 100), on: {}, ok: () => false, text: '【集団戦術】自分の場に兵士が3体以上いるなら、このカードのATK+100。', act: () => {} }),
  magic: mkS({ kind: 'buff', hint: 'buff', ok: okAlly, text: '自分の兵士1体のATKをこのターン+100する。', act: (g, c) => buffOne(g, c, 100) }),
  trap: mkT({ kind: 'debuff', trig: 'attack', when: whenAtk, text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100する。', act: (g, c) => weakenAtk(g, c, 100) }) });
/* ⑤ 戦線指揮官: 集団戦術と対小型除去 */
const smallFoe = (g, p) => g.p[1 - p].field.filter((m) => !g.immune(m) && g.atk(m) <= KILL_MAX);
low({ id: 'ewcmd', name: '戦線指揮官', atk: 50,
  monster: mkM({ kind: 'removal', hint: 'kill', ok: (g, p) => count(g, p) >= CMD_N && smallFoe(g, p).length > 0, text: `召喚時：自分の場に兵士が${CMD_N}体以上いるなら、相手のATK${KILL_MAX}以下の召喚体1体を破壊する。(同名1ターン1度)`, act: (g, c) => { const l = smallFoe(g, c.player); if (!l.length) return; const t = g.pick(c.player, 'kill', '破壊する対象を選択', l, { def: c.def, k: 'M' }); if (t && g.destroy(t, 'effect')) g.stat('ewKill', c.player); } }),
  magic: mkS({ kind: 'buff', hint: 'buff', ok: okAlly, text: '自分の兵士全てのATKをこのターン+50する。', act: (g, c) => buffAll(g, c, 50) }),
  trap: mkT({ kind: 'revive', hint: 'card', ok: okSalv, text: '自分の兵士が戦闘で破壊されたとき：自分の墓地の兵士の下級1枚を手札に加える。', act: (g, c) => salvage(g, c.player) }) });
/* ⑥ 徴兵官: 再展開 */
low({ id: 'ewdraft', name: '徴兵官', atk: 0,
  monster: mkM({ kind: 'revive', ok: (g, p) => count(g, p) <= 3 && okRev(g, p), text: '召喚時：自分の場の兵士が3体以下なら、自分の墓地の兵士の下級1体を場に出す。(同名1ターン1度)', act: (g, c) => revive(g, c.player) }),
  magic: mkS({ kind: 'revive', hint: 'card', ok: okSalv, text: '自分の墓地の兵士の下級1枚を手札に加える。', act: (g, c) => salvage(g, c.player) }),
  trap: mkT({ kind: 'revive', hint: 'card', when: lostEw, ok: okSalv, text: '自分の兵士が破壊されたとき：自分の墓地の兵士の下級1枚を手札に加える。', act: (g, c) => salvage(g, c.player) }) });
/* ⑦ 戦場の通信兵: 増援の確保 */
low({ id: 'ewradio', name: '戦場の通信兵', atk: 0,
  monster: mkM({ kind: 'search', hint: 'card', ok: okSearch, text: '召喚時：デッキから兵士の下級1枚を手札に加える。(同名1ターン1度)', act: (g, c) => search(g, c.player) }),
  magic: mkS({ kind: 'search', hint: 'card', ok: okSearch, text: 'デッキから兵士の下級1枚を手札に加える。', act: (g, c) => search(g, c.player) }),
  trap: mkT({ kind: 'draw', ok: (g, p) => g.p[p].deck.length > 0, text: '自分の兵士が戦闘で破壊されたとき：カードを1枚引く。', act: (g, c) => drawN(g, c.player, 1) }) });
/* ⑧ 最後の突撃兵: 大量展開後の攻撃 */
low({ id: 'ewcharge', name: '最後の突撃兵', atk: 50,
  monster: mkM({ kind: 'static', hint: 'grow', selfBonus: bonus(4, 100), on: {}, ok: () => false, text: '【集団戦術】自分の場に兵士が4体以上いるなら、このカードのATK+100。', act: () => {} }),
  magic: mkS({ kind: 'buff', hint: 'buff', ok: okAlly, text: '自分の兵士1体のATKをこのターン+150する。', act: (g, c) => buffOne(g, c, 150) }),
  trap: mkT({ kind: 'debuff', trig: 'attack', when: whenAtk, text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100する。', act: (g, c) => weakenAtk(g, c, 100) }) });

/* ===== エクストラ3種(軍の指揮官・部隊。召喚専用) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '戦', ew: true, magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (n) => ({ theme: '戦', n, noReuse: true, atkCap: 400, exclusive: true, cap: 10 });
const fuseOn = (g, m, ev) => ev.mon === m && ev.from === 'extra';
xdef({ id: 'xewcaptain', name: '前線の大隊長', atk: 200, extra: X(2), n: {},
  monster: { kind: 'revive', text: '【合成: 兵士の下級2体】【集団戦術】自分の場に兵士が3体以上いるなら、このカードのATK+100。\n合成召喚時：自分の墓地の兵士の下級1枚を手札に加える。', selfBonus: bonus(3, 100), on: { SUMMON: fuseOn }, resolve: (g, c) => salvage(g, c.player) } });
xdef({ id: 'xewdivision', name: '鉄血の機甲師団', atk: 250, extra: X(3), n: {},
  monster: { kind: 'revive', text: '【合成: 兵士の下級3体】【集団戦術】自分の場に兵士が4体以上いるなら、このカードのATK+100。\n合成召喚時：自分の墓地の兵士の下級1体を場に出す。', selfBonus: bonus(4, 100), on: { SUMMON: fuseOn }, resolve: (g, c) => revive(g, c.player) } });
xdef({ id: 'xewhq', name: '終わらぬ戦争の総司令', atk: 300, extra: X(3), n: {},
  monster: { kind: 'search', text: '【合成: 兵士の下級3体】【集団戦術】自分の場に兵士が4体以上いるなら、このカードのATK+100。(最大400)\n合成召喚時：デッキから兵士の下級1枚を手札に加える。', selfBonus: bonus(4, 100), on: { SUMMON: fuseOn }, resolve: (g, c) => search(g, c.player) } });

xdef({ id: 'xewpurge', name: '終戦の大掃討', atk: 300, extra: Object.assign(X(3), { lock: true, maxHp: 400 }), n: {},
  monster: { kind: 'removal', text: '【合成: 兵士の下級3体】【自分のHPが400以下のときだけ召喚できる】\n合成召喚時：このカード以外の、場のモンスターを全て破壊する。(自分の場も含む)\nこのカードを合成召喚したら、このターンは、エクストラから召喚できない。', on: { SUMMON: fuseOn },
    resolve: (g, c) => { for (const q of [0, 1]) for (const m of g.p[q].field.slice()) if (m !== c.mon && m.onField) g.destroy(m, 'effect'); g.stat('ewPurge', c.player); } } });
xdef({ id: 'xewtruce', name: '終戦協定', atk: 200, extra: X(3), n: {},
  monster: { kind: 'freeze', text: '【合成: 兵士の下級3体】\n合成召喚時：お互いのHPを100回復する。お互いの場のモンスターを(このカード以外)全て凍結する。(次の自分のターンは攻撃できない)\nそのあと、このターンは、これ以上召喚できない。', on: { SUMMON: fuseOn },
    resolve: (g, c) => { g.heal(c.player, 100); g.heal(1 - c.player, 100); for (const q of [0, 1]) for (const m of g.p[q].field.slice()) if (m !== c.mon && m.onField) g.freeze(m); g.p[c.player].noSum = g.turn; g.stat('ewTruce', c.player); } } });
xdef({ id: 'xewrest', name: '束の間の仮眠', atk: 100, extra: X(2), n: { heal: 200 },
  monster: { kind: 'heal', text: '【合成: 兵士の下級2体】\n合成召喚時：自分のHPを200回復し、カードを1枚引く。', on: { SUMMON: fuseOn },
    resolve: (g, c) => { g.heal(c.player, c.def.n.heal); drawN(g, c.player, 1); g.stat('ewRest', c.player); } } });
xdef({ id: 'xewmeet', name: '居眠りの作戦会議', atk: 50, extra: X(3), n: {},
  monster: { kind: 'draw', text: '【合成: 兵士の下級3体】\n合成召喚時：お互いのプレイヤーは、手札を1枚捨て、カードを1枚引く。(手札がなければ引くだけ)', on: { SUMMON: fuseOn },
    resolve: (g, c) => { for (const q of [c.player, 1 - c.player]) { if (g.p[q].hand.length) g.discard(q, 1); drawN(g, q, 1); } g.stat('ewMeet', c.player); } } });
W3.EW_DEFS = raw; W3.EW_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.EW_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
