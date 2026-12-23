/* 仕掛け遊び (トラップトイ) (v3.9 試作): 「仕掛けは、発動するためだけに伏せるものではない。」
 * 自分の伏せ仕掛けを、回収・入替・捕食・再利用して利益を得る、上級者向けのコンボデッキ。ハロウィンの夜の、不気味で楽しい玩具の劇場。
 *
 * 【システム】新しい専用ゾーン・カウンター・イベントは作らず、既存の仕掛け管理(P.traps / setTurn)をそのまま使う。
 *   伏せ枚数 … g.p[p].traps.length をその場で数える(専用カウンターなし)。
 *   捕食     … 伏せ仕掛け1枚を g.move(inst,'grave')。選べるときは既存のカード選択UI(g.pick)で選ぶ。
 *   回収     … 伏せ仕掛け1枚を g.move(inst,'hand')。手札に戻れば、通常の3用途カードとして使える。
 *   入替     … 回収 + 既存の g.setFromDeck(デッキから仕掛けとして伏せる)。伏せ直した札は通常どおり setTurn=今ターン(次のターンから発動可能)。
 *               回収した札と同名のカードは伏せ直せない(同じカードを即座に伏せ直すだけの無限ループ防止)。
 *   発動待機 … 伏せるたびに setTurn が今ターンになる既存ルールのまま。入替・伏せ直しで待機は引き継がない。発動済みの札は limbo→墓地へ行く既存処理のまま。
 * 【ループ防止】伏せ札の操作(捕食・回収・入替)は、各プレイヤー1ターンに合計3回まで(limit 'ttOp')。同名の召喚時効果は1ターン1度(opt)。
 * 【汎用の条件特化仕掛け】巨人殺し・群集崩し・魔術師の失態・蘇生封じ・最後の一兵は、テーマに所属しない汎用カード(どのデッキでも使えるが、条件が合わないと働かない)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const TTL = (i) => !!i.def.tt && !i.def.extra;   // 仕掛け遊びの下級
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '玩', tt: true }, o));
const gdef = (o) => raw.push(Object.assign({ theme: '汎', ttg: true }, o));
const TUNE = (typeof process !== 'undefined' && process.env && process.env.TT_TUNE) ? JSON.parse(process.env.TT_TUNE) : {};   // 検証用
const OPCAP = TUNE.opcap != null ? TUNE.opcap : 3;   // 伏せ札の操作(捕食・回収・入替)の1ターン上限
const nT = (g, p) => g.p[p].traps.length;   // 伏せ枚数(自分の伏せ仕掛け)
const lim = (g, p, key, max) => g.limitUsed(p, key) < max;
const opOk = (g, p) => lim(g, p, 'ttOp', OPCAP);
const gravePool = (g, p, f) => (g.graveDenied(p) ? [] : g.p[p].grave.filter(f));
const foes = (g, p) => g.p[1 - p].field.filter((m) => !g.immune(m));
const foesAtk = (g, p) => foes(g, p).filter((m) => g.atk(m) > 0);
/* ---- 伏せ札の操作 ---- */
const pickTrap = (g, p, label, hint, skipId) => {   // 自分の伏せ仕掛け1枚を選ぶ(skipId: その名前は除く)
  const l = U(g.p[p].traps.map((t) => t.inst).filter((i) => !skipId || i.def.id !== skipId)); if (!l.length) return null;
  const x = l.length === 1 ? l[0] : g.pick(p, hint || 'ttTrap', label, l); if (!x) return null;
  return g.p[p].traps.find((t) => t.inst.id === x.id) || null; };
const eat = (g, p, label) => { if (!opOk(g, p)) return null; const t = pickTrap(g, p, label || '捕食する伏せ仕掛けを選択', 'ttEat'); if (!t) return null; g.limitInc(p, 'ttOp'); g.move(t.inst, 'grave'); g.stat('ttEat', p); g.logOn && g.L(`${g.nm(p)}：伏せ仕掛け「${t.inst.def.name}」を捕食(墓地へ)`); return t.inst; };
const back = (g, p, label) => { if (!opOk(g, p)) return null; const t = pickTrap(g, p, label || '手札に戻す伏せ仕掛けを選択', 'ttBack'); if (!t) return null; g.limitInc(p, 'ttOp'); g.move(t.inst, 'hand'); g.stat('ttBack', p); g.logOn && g.L(`${g.nm(p)}：伏せ仕掛け「${t.inst.def.name}」を手札へ回収`); return t.inst; };
const swap = (g, p) => {   // 入替: 1枚回収して、デッキから別の仕掛けを伏せる(同名は不可)
  if (!opOk(g, p) || !nT(g, p)) return; const t0 = pickTrap(g, p, '入れ替える伏せ仕掛けを選択', 'ttBack'); if (!t0) return; const id0 = t0.inst.def.id;
  const f = (i) => !i.def.extra && i.def.id !== id0; if (!g.deckHas(p, f)) return;
  g.limitInc(p, 'ttOp'); g.move(t0.inst, 'hand'); g.stat('ttBack', p); const ni = g.setFromDeck(p, f); if (ni) { g.stat('ttSwap', p); (g.p[p].ttSw || (g.p[p].ttSw = {}))[ni.uid] = g.turn; } };
const okEat = (g, p) => nT(g, p) >= 1 && opOk(g, p);
const okBack = (g, p) => nT(g, p) >= 1 && opOk(g, p);
const okSwap = (g, p) => nT(g, p) >= 1 && opOk(g, p) && g.p[p].deck.some((i) => !i.def.extra);
const drawN = (g, p, n) => { const k = Math.min(n, g.p[p].deck.length); if (k > 0) { g.draw(p, k); g.stat('ttDraw', p, k); } };
const weakenOne = (g, c, amt, perm, label) => { const l = foesAtk(g, c.player); if (!l.length) return; const t = g.pick(c.player, 'debuff', label || 'ATKを下げる相手を選択', l, { def: c.def, k: 'M' }); if (t) g.addMod(t, -amt, perm); };
const weakenAll = (g, p, amt, perm) => { for (const m of foes(g, p)) g.addMod(m, -amt, perm); };
const ownMons = (g, p) => g.p[p].field.filter((m) => !m.ctrl);
const buffOne = (g, c, amt) => { const l = ownMons(g, c.player); if (!l.length) return; const t = g.pick(c.player, 'buff', '強化する味方を選択', l, { def: c.def, k: 'M' }); if (t) g.addMod(t, amt, false); };
const searchTT = (g, p) => { if (g.deckHas(p, TTL)) g.search(p, TTL); };
const oppAtkEv = (g, c) => c.ev.player !== c.player && c.ev.attacker.onField;
const mkM = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, opt: true, selfBonus: s.selfBonus,
  on: s.on || { SUMMON: (g, m, ev) => ev.mon === m && s.ok(g, m.owner, m) }, resolve: (g, c) => { if (s.ok(g, c.player, c.mon)) s.act(g, c); } });
const mkS = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, can: (g, c) => s.ok(g, c.player), resolve: (g, c) => { if (s.ok(g, c.player)) s.act(g, c); } });
const mkT = (s) => ({ kind: s.kind, trig: s.trig || 'attack', text: s.text, hint: s.hint, cond: (g, c) => s.when(g, c) && (!s.ok || s.ok(g, c)), resolve: (g, c) => s.act(g, c) });
const low = (o) => def(Object.assign({ n: {} }, o));
const NO_ON = {};

/* ① 罠の捕食者: 伏せ札を食べて、ATKとドローに変える */
low({ id: 'ttpred', name: '罠の捕食者', atk: 150,
  monster: mkM({ kind: 'buff', hint: 'ttEat', ok: okEat, text: '召喚時：自分の伏せ仕掛け1枚を墓地へ送り、このカードのATKを永続+150する。その後、自分の伏せ仕掛けが2枚以上残っていれば、カードを1枚引く。(同名1ターン1度)', act: (g, c) => { if (eat(g, c.player)) { if (c.mon && c.mon.onField) g.addMod(c.mon, 150, true); if (nT(g, c.player) >= 2) drawN(g, c.player, 1); } } }),
  magic: mkS({ kind: 'debuff', hint: 'ttEat', ok: (g, p) => okEat(g, p) && foesAtk(g, p).length > 0, text: '自分の伏せ仕掛け1枚を墓地へ送り、相手の召喚体1体のATKを永続-150する。', act: (g, c) => { if (eat(g, c.player)) weakenOne(g, c, 150, true); } }),
  trap: mkT({ kind: 'debuff', when: (g, c) => oppAtkEv(g, c) && nT(g, c.player) >= 2, text: '相手の攻撃宣言時：自分の別の伏せ仕掛けが1枚以上あれば、その1枚を墓地へ送り、攻撃してきたモンスターのATKをこのターン-200する。', act: (g, c) => { if (eat(g, c.player, '捕食する別の伏せ仕掛けを選択')) g.addMod(c.ev.attacker, -200, false); } }) });

/* ② 入替え玩具: 伏せ札を入れ替える */
low({ id: 'ttswap', name: '入替え玩具', atk: 50,
  monster: mkM({ kind: 'search', hint: 'card', ok: okSwap, text: '召喚時：自分の伏せ仕掛け1枚を手札に戻し、デッキから、それとは別の名前のカード1枚を仕掛けとして伏せる。(伏せ直した仕掛けは、次のターンから発動できる)(同名1ターン1度)', act: (g, c) => swap(g, c.player) }),
  magic: mkS({ kind: 'util', hint: 'ttBack', ok: okBack, text: '自分の伏せ仕掛け1枚を手札に戻す。', act: (g, c) => back(g, c.player) }),
  trap: mkT({ kind: 'debuff', trig: 'summon', when: (g, c) => c.ev.player !== c.player && c.ev.mon.onField && nT(g, c.player) >= 2, text: '相手の召喚時：自分の別の伏せ仕掛け1枚を手札に戻し、その召喚体のATKを永続-100する。', act: (g, c) => { if (back(g, c.player, '手札に戻す別の伏せ仕掛けを選択')) g.addMod(c.ev.mon, -100, true); } }) });

/* ③ 仕掛け遊びの道化師: 伏せ枚数が多いほど強い */
low({ id: 'ttclown', name: '仕掛け遊びの道化師', atk: 100,
  monster: mkM({ kind: 'debuff', hint: 'debuff', ok: (g, p) => nT(g, p) >= 3 && foesAtk(g, p).length > 0, text: '召喚時：自分の伏せ仕掛けが3枚以上なら、相手の召喚体1体のATKを永続-200する。(同名1ターン1度)', act: (g, c) => weakenOne(g, c, 200, true) }),
  magic: mkS({ kind: 'buff', hint: 'buff', ok: (g, p) => ownMons(g, p).length > 0, text: '自分の召喚体1体のATKを、このターン、自分の伏せ仕掛けの枚数×50上げる。(最大+200)', act: (g, c) => buffOne(g, c, Math.min(200, 50 * nT(g, c.player))) }),
  trap: mkT({ kind: 'debuff', when: (g, c) => oppAtkEv(g, c) && nT(g, c.player) >= 2, text: '相手の攻撃宣言時：自分の伏せ仕掛けが2枚以上(このカードを含む)なら、攻撃してきたモンスターのATKをこのターン-150する。', act: (g, c) => g.addMod(c.ev.attacker, -150, false) }) });

/* ④ 伏札の収集家: 手札と伏せ札の行き来 */
low({ id: 'ttcollect', name: '伏札の収集家', atk: 100,
  monster: mkM({ kind: 'draw', ok: (g, p) => nT(g, p) >= 2 && g.p[p].deck.length > 0, text: '召喚時：自分の伏せ仕掛けが2枚以上なら、カードを1枚引く。(同名1ターン1度)', act: (g, c) => drawN(g, c.player, 1) }),
  magic: mkS({ kind: 'util', hint: 'ttBack', ok: okBack, text: '自分の伏せ仕掛け1枚を手札に戻す。', act: (g, c) => back(g, c.player) }),
  trap: mkT({ kind: 'draw', when: (g, c) => oppAtkEv(g, c) && nT(g, c.player) >= 2 && c.player >= 0 && g.p[c.player].deck.length > 0, text: '相手の攻撃宣言時：自分の伏せ仕掛けが2枚以上(このカードを含む)なら、カードを1枚引く。(攻撃は止めない)', act: (g, c) => drawN(g, c.player, 1) }) });

/* ⑤ 小悪魔の玩具師: 伏せ札を代償に、相手を妨害する */
low({ id: 'tttoy', name: '小悪魔の玩具師', atk: 150,
  monster: mkM({ kind: 'debuff', hint: 'ttEat', ok: (g, p) => okEat(g, p) && foesAtk(g, p).length > 0, text: '召喚時：自分の伏せ仕掛け1枚を墓地へ送り、相手の召喚体1体のATKを永続-150する。(同名1ターン1度)', act: (g, c) => { if (eat(g, c.player)) weakenOne(g, c, 150, true); } }),
  magic: mkS({ kind: 'search', hint: 'ttEat', ok: (g, p) => okEat(g, p) && g.deckHas(p, TTL), text: '自分の伏せ仕掛け1枚を墓地へ送り、デッキから仕掛け遊びの下級1枚を手札に加える。', act: (g, c) => { if (eat(g, c.player)) searchTT(g, c.player); } }),
  trap: mkT({ kind: 'negate', when: (g, c) => oppAtkEv(g, c) && nT(g, c.player) >= 3, text: '相手の攻撃宣言時：自分の伏せ仕掛けが3枚以上(このカードを含む)なら、その攻撃を無効にする。', act: (g, c) => { c.ev.negated = true; } }) });

/* ⑥ 偽装の人形: 伏せ札が多いと大きくなる */
low({ id: 'ttdoll', name: '偽装の人形', atk: 150,
  monster: mkM({ kind: 'static', hint: 'grow', selfBonus: (g, m) => (nT(g, m.owner) >= 3 ? 150 : 0), on: NO_ON, ok: () => false, text: '自分の伏せ仕掛けが3枚以上いる間、このカードのATK+150。', act: () => {} }),
  magic: mkS({ kind: 'buff', hint: 'ttBack', ok: (g, p) => okBack(g, p) && ownMons(g, p).length > 0, text: '自分の伏せ仕掛け1枚を手札に戻し、自分の召喚体1体のATKをこのターン+100する。', act: (g, c) => { if (back(g, c.player)) buffOne(g, c, 100); } }),
  trap: mkT({ kind: 'debuff', when: (g, c) => oppAtkEv(g, c) && nT(g, c.player) >= 3, text: '相手の攻撃宣言時：自分の伏せ仕掛けが3枚以上(このカードを含む)なら、攻撃してきたモンスターのATKをこのターン-150する。', act: (g, c) => g.addMod(c.ev.attacker, -150, false) }) });

/* ===== 汎用の条件特化仕掛け(テーマ所属なし。条件が合わないと働かない) ===== */
const gl = (o) => gdef(Object.assign({ n: {} }, o));
gl({ id: 'ttgiant', name: '巨人殺し', atk: 50,
  monster: mkM({ kind: 'debuff', hint: 'debuff', ok: (g, p) => foes(g, p).some((m) => g.atk(m) >= 350), text: '召喚時：相手の場にATK350以上の召喚体がいるなら、その1体のATKをこのターン-100する。(同名1ターン1度)', act: (g, c) => { const l = foes(g, c.player).filter((m) => g.atk(m) >= 350); const t = l.length > 1 ? g.pick(c.player, 'debuff', 'ATKを下げる相手を選択', l, { def: c.def, k: 'M' }) : l[0]; if (t) g.addMod(t, -100, false); } }),
  magic: mkS({ kind: 'debuff', hint: 'debuff', ok: (g, p) => foes(g, p).some((m) => g.atk(m) >= 300), text: '相手のATK300以上の召喚体1体のATKをこのターン-150する。', act: (g, c) => { const l = foes(g, c.player).filter((m) => g.atk(m) >= 300); const t = l.length > 1 ? g.pick(c.player, 'debuff', 'ATKを下げる相手を選択', l, { def: c.def, k: 'M' }) : l[0]; if (t) g.addMod(t, -150, false); } }),
  trap: mkT({ kind: 'destroy', when: (g, c) => oppAtkEv(g, c) && g.atk(c.ev.attacker) >= 350 && !g.immune(c.ev.attacker), text: '相手のATK350以上の召喚体が攻撃宣言したとき：その召喚体を効果で破壊する。', act: (g, c) => { if (c.ev.attacker.onField) g.destroy(c.ev.attacker, 'effect'); } }) });
gl({ id: 'tthorde', name: '群集崩し', atk: 50,
  monster: mkM({ kind: 'debuff', ok: (g, p) => foes(g, p).length >= 3, text: '召喚時：相手の場の召喚体が3体以上なら、相手の召喚体全てのATKをこのターン-50する。(同名1ターン1度)', act: (g, c) => weakenAll(g, c.player, 50, false) }),
  magic: mkS({ kind: 'debuff', ok: (g, p) => foes(g, p).length >= 3, text: '相手の場の召喚体が3体以上なら、相手の召喚体全てのATKをこのターン-100する。', act: (g, c) => weakenAll(g, c.player, 100, false) }),
  trap: mkT({ kind: 'debuff', trig: 'summon', when: (g, c) => c.ev.player !== c.player && c.ev.mon.onField && g.p[1 - c.player].field.length >= 4, text: '相手の召喚後、相手の場の召喚体が4体以上なら：相手の召喚体全てのATKを永続-150する。', act: (g, c) => weakenAll(g, c.player, 150, true) }) });
gl({ id: 'ttmage', name: '魔術師の失態', atk: 50,
  monster: mkM({ kind: 'util', ok: (g, p) => g.p[1 - p].hand.length >= 5, text: '召喚時：相手の手札が5枚以上なら、相手は手札を1枚捨てる。(同名1ターン1度)', act: (g, c) => g.discard(1 - c.player, 1) }),
  magic: mkS({ kind: 'util', ok: (g, p) => g.p[1 - p].hand.length >= 4, text: '相手の手札が4枚以上なら、相手は手札を1枚捨てる。', act: (g, c) => g.discard(1 - c.player, 1) }),
  trap: mkT({ kind: 'negate', trig: 'activate', when: (g, c) => c.link.kind === 'magic' && c.link.owner !== c.player && g.p[1 - c.player].magics >= 2, text: '相手が、同じターンに2枚目以降の呪文を発動したとき：その呪文を無効にする。', act: (g, c) => { c.link.negated = true; } }) });
gl({ id: 'ttrevive', name: '蘇生封じ', atk: 50,
  monster: mkM({ kind: 'util', ok: (g, p) => gravePool(g, 1 - p, (i) => !i.def.extra && !i.def.token && i.def.atk > 0).length > 0, text: '召喚時：相手の墓地の召喚体のうち、基本ATKが最も高い1体を除外する。(同名1ターン1度)', act: (g, c) => { let b = null; for (const i of gravePool(g, 1 - c.player, (x) => !x.def.extra && !x.def.token)) if (!b || i.def.atk > b.def.atk) b = i; if (b) g.banishInst(b); } }),
  magic: mkS({ kind: 'util', ok: (g, p) => gravePool(g, 1 - p, (i) => !i.def.extra && !i.def.token && i.def.atk > 0).length > 0, text: '相手の墓地の召喚体のうち、基本ATKが最も高い1体を除外する。', act: (g, c) => { let b = null; for (const i of gravePool(g, 1 - c.player, (x) => !x.def.extra && !x.def.token)) if (!b || i.def.atk > b.def.atk) b = i; if (b) g.banishInst(b); } }),
  trap: mkT({ kind: 'banish', trig: 'summon', when: (g, c) => c.ev.player !== c.player && c.ev.from === 'grave' && c.ev.mon.onField && !g.immune(c.ev.mon), text: '相手が墓地から召喚体を蘇生したとき：その召喚体を除外する。', act: (g, c) => { if (c.ev.mon.onField) g.banishMon(c.ev.mon); } }) });
gl({ id: 'ttlast', name: '最後の一兵', atk: 100,
  monster: mkM({ kind: 'debuff', ok: (g, p) => foesAtk(g, p).length === 1 && g.p[1 - p].field.length === 1, text: '召喚時：相手の場の召喚体が1体だけなら、そのATKをこのターン-100する。(同名1ターン1度)', act: (g, c) => weakenAll(g, c.player, 100, false) }),
  magic: mkS({ kind: 'debuff', ok: (g, p) => foesAtk(g, p).length === 1 && g.p[1 - p].field.length === 1, text: '相手の場の召喚体が1体だけなら、そのATKをこのターン-200する。', act: (g, c) => weakenAll(g, c.player, 200, false) }),
  trap: mkT({ kind: 'debuff', trig: 'destroyed', when: (g, c) => c.ev.player !== c.player && g.p[1 - c.player].field.length === 1 && !g.immune(g.p[1 - c.player].field[0]), text: '相手の召喚体が破壊され、相手の場の召喚体が1体だけになったとき：その召喚体のATKを永続-300する。', act: (g, c) => { const m = g.p[1 - c.player].field[0]; if (m) g.addMod(m, -300, true); } }) });

/* ===== エクストラ4種(召喚専用) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '玩', tt: true, magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (n) => ({ theme: '玩', n, noReuse: true, atkCap: 400, exclusive: true, cap: 10 });
const fuseOn = (g, m, ev) => ev.mon === m && ev.from === 'extra';
xdef({ id: 'xttking', name: '罠喰いの王', atk: 250, extra: X(2), n: {},
  monster: { kind: 'kill', text: '【合成: 仕掛け遊びの下級2体】\n【起動】自分ターンに1回：自分の伏せ仕掛け1枚を墓地へ送り、相手の召喚体1体を破壊する。(伏せ札を失う)',
    ability: { cost: 0, label: '伏せ仕掛け1枚を墓地へ送り、相手の召喚体1体を破壊', can: (g, m) => okEat(g, m.owner) && foes(g, m.owner).length > 0, resolve: (g, m) => { const p = m.owner; const l = foes(g, p); if (!l.length || !okEat(g, p)) return; const t = g.pick(p, 'kill', '破壊する相手を選択', l, { def: m.def, k: 'M' }); if (!t || !eat(g, p)) return; g.destroy(t, 'effect'); g.stat('ttKing', p); } } } });
xdef({ id: 'xtttoyking', name: '千変の玩具王', atk: 200, extra: X(2), n: {},
  monster: { kind: 'static', text: '【合成: 仕掛け遊びの下級2体】\n自分の伏せ仕掛けが3枚以上いる間、このカードのATK+150。(伏せ札が減ると、強化も失われる)\n合成召喚時：自分の伏せ仕掛けが2枚以上なら、カードを1枚引く。', selfBonus: (g, m) => (nT(g, m.owner) >= 3 ? 150 : 0), on: { SUMMON: (g, m, ev) => fuseOn(g, m, ev) && nT(g, m.owner) >= 2 && g.p[m.owner].deck.length > 0 }, opt: true, resolve: (g, c) => drawN(g, c.player, 1) } });
xdef({ id: 'xttruler', name: '仕掛けの支配者', atk: 250, extra: X(2), n: {},
  monster: { kind: 'debuff', text: '【合成: 仕掛け遊びの下級2体】\n【起動】自分ターンに1回：自分の伏せ仕掛け2枚を手札に戻し、相手の召喚体最大2体のATKを永続-200する。',
    ability: { cost: 0, label: '伏せ仕掛け2枚を手札に戻し、相手の召喚体最大2体のATKを永続-200', can: (g, m) => nT(g, m.owner) >= 2 && lim(g, m.owner, 'ttOp', OPCAP - 1) && foesAtk(g, m.owner).length > 0, resolve: (g, m) => { const p = m.owner; if (nT(g, p) < 2 || !lim(g, p, 'ttOp', OPCAP - 1)) return; if (!back(g, p)) return; if (!back(g, p)) return; g.stat('ttRuler', p); const done = new Set(); for (let k = 0; k < 2; k++) { const l = foesAtk(g, p).filter((x) => !done.has(x.uid)); if (!l.length) break; const t = g.pick(p, 'debuff', 'ATKを下げる相手を選択', l, { def: m.def, k: 'M' }); if (t) { done.add(t.uid); g.addMod(t, -200, true); } } } } } });
xdef({ id: 'xtthallow', name: 'ハロウィンの道化王', atk: 200, extra: X(2), n: {},
  monster: { kind: 'kill', text: '【合成: 仕掛け遊びの下級2体】\n合成召喚時：自分の伏せ仕掛けが3枚以上なら、相手の召喚体1体を破壊し、カードを1枚引く。', on: { SUMMON: (g, m, ev) => fuseOn(g, m, ev) && nT(g, m.owner) >= 3 && foes(g, m.owner).length > 0 }, opt: true, resolve: (g, c) => { const p = c.player; if (nT(g, p) < 3) return; const l = foes(g, p); if (!l.length) return; const t = g.pick(p, 'kill', '破壊する相手を選択', l, { def: c.def, k: 'M' }); if (t) { g.destroy(t, 'effect'); g.stat('ttHallow', p); drawN(g, p, 1); } } } });

W3.TT_DEFS = raw; W3.TT_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.TT_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
