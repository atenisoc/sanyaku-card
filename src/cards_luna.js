/* 月輪の輪廻 (ルナ・サイクル) (v3.12 試作): 「墓地の"異なるカード名の数"が、月の満ち欠けを決める。」
 * 月相 = 自分の墓地の「異なるカード名の数 N」を4で割った余り(0=新月 1=上弦 2=満月 3=下弦)。エクストラ札・トークンは数えない。
 * 月相は専用の状態を持たず、墓地から毎回計算する純関数 W3.lunaPhase(g,p) だけで決める(UI・カード効果・COMで共通)。
 *   判定のタイミング: 召喚時の効果・呪文・仕掛けは「解決するとき」の墓地で判定する(呪文・仕掛けは、使った札自身がまだ墓地に落ちる前)。
 * 月輪の下級は、対応する月相のときだけ効果が働く(召喚時・呪文・仕掛けとも)。月相が違えば、体だけ出る/仕掛けは発動しない。
 * 4竜(エクストラ)は、月相が一致し、墓地の異なるカード名が一定数以上のときだけ合成召喚できる(出たあとは月相が変わっても場に残る)。
 * 新しいエンジン処理は fusionCheck の条件フック x.condFn だけ(他は既存機能)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const NAMES = ['新月', '上弦', '満月', '下弦'], ICON = ['🌑', '🌓', '🌕', '🌗'];

/* ---- 月相(純関数) ---- */
const typeSet = (g, p) => { const s = new Set(); for (const i of g.p[p].grave) if (!i.def.extra && !i.def.token) s.add(i.def.id); return s; };
const phaseOf = (g, p) => { const n = typeSet(g, p).size, ph = n % 4; return { n, ph, name: NAMES[ph], icon: ICON[ph], next: 4 - ph }; };
W3.lunaPhase = phaseOf; W3.LUNA_NAMES = NAMES; W3.LUNA_ICON = ICON;
const PH = (g, p) => phaseOf(g, p).ph;

const raw = []; const def = (o) => raw.push(Object.assign({ theme: '月', luna: true, n: {} }, o));
const lim = (g, p, key, max) => g.limitUsed(p, key) < max;
const foes = (g, p) => g.p[1 - p].field.filter((m) => !g.immune(m));
const mine = (g, p) => g.p[p].field.filter((m) => !m.ctrl && m.def.luna);
const whenAtk = (g, c) => c.ev.player !== c.player && c.ev.attacker.onField;
const graveOk = (g, p) => !g.graveDenied(p) && !g.graveLimited(p);
const fresh = (g, p) => { const t = typeSet(g, p); return g.p[p].deck.filter((i) => !i.def.extra && !t.has(i.def.id)); };   // 墓地にない名前のカード(山札)
const moonG = (g, p) => g.p[p].grave.filter((i) => i.def.luna && !i.def.extra);

/* 山札から「墓地にない名前」のカードを k 枚まで墓地へ送る(種類数が増える) */
const millFresh = (g, p, k) => {
  let n = 0;
  for (let j = 0; j < k; j++) {
    const l = U(fresh(g, p)); if (!l.length) break;
    const t = g.pick(p, 'card', '墓地へ送るカード(墓地にない名前)', l); const inst = t && g.p[p].deck.find((i) => i.id === t.id); if (!inst) break;
    g.move(inst, 'grave'); n++; g.fx({ t: 'mill', p, n: 1 }); g.logOn && g.L(`${g.nm(p)}：${inst.def.name}を山札から墓地へ(墓地にない名前)`);
  }
  if (n) g.infoN++;
  return n;
};
const salvageMoon = (g, p) => {
  const l = U(moonG(g, p)); if (!l.length || !graveOk(g, p)) return false;
  const t = g.pick(p, 'card', '手札に加える月輪のカードを選択', l); const inst = t && g.p[p].grave.find((i) => i.id === t.id); return !!(inst && g.salvageInst(p, inst));
};
const reviveMoon = (g, p, maxAtk) => g.canSummon(p) && graveOk(g, p) && !!g.revive(p, (i) => i.def.luna && !i.def.extra && i.def.atk <= maxAtk);
const reviveCan = (g, p, maxAtk) => g.canSummon(p) && graveOk(g, p) && g.p[p].grave.some((i) => i.def.luna && !i.def.extra && i.def.atk <= maxAtk && g.revivable(i));
const toDeck = (g, p, f) => {   // 墓地のカード1枚を山札に戻してシャッフル(その名前が墓地から無くなれば、種類数が1減る)
  const l = U(g.p[p].grave.filter((i) => !i.def.extra && !i.def.token && f(i))); if (!l.length || !graveOk(g, p)) return null;
  const t = g.pick(p, 'card', '山札に戻すカードを選択', l); const inst = t && g.p[p].grave.find((i) => i.id === t.id); if (!inst) return null;
  g.limitInc(p, 'grave'); g.move(inst, 'deck'); g.shuffle(g.p[p].deck); g.logOn && g.L(`${g.nm(p)}：${inst.def.name}を墓地から山札へ`); return inst;
};

/* 月相つきの効果(召喚時)。月相が合うときだけ。 */
const mkL = (ph, s) => ({ kind: s.kind, hint: s.hint, text: s.text, opt: true,
  on: { SUMMON: (g, m, ev) => ev.mon === m && PH(g, m.owner) === ph && (!s.ok || s.ok(g, m.owner, m)) },
  resolve: (g, c) => { if (PH(g, c.player) === ph && (!s.ok || s.ok(g, c.player, c.mon))) s.act(g, c); } });
const mkS = (ph, s) => ({ kind: s.kind, hint: s.hint, text: s.text, can: (g, c) => (ph == null || PH(g, c.player) === ph) && (!s.ok || s.ok(g, c.player)), resolve: (g, c) => { if ((ph == null || PH(g, c.player) === ph) && (!s.ok || s.ok(g, c.player))) s.act(g, c); } });
const mkT = (ph, s) => ({ kind: s.kind, trig: s.trig || 'attack', text: s.text, cond: (g, c) => (s.when || whenAtk)(g, c) && (ph == null || PH(g, c.player) === ph), resolve: (g, c) => { if (ph == null || PH(g, c.player) === ph) s.act(g, c); } });
/* 仕掛けは月相に関係なく使えるが、自分の月相のときだけ強くなる(月相がずれても丸腰にならない) */
const mkT2 = (ph, s) => ({ kind: s.kind, trig: 'attack', text: s.text, cond: (g, c) => whenAtk(g, c) && (!s.ok || s.ok(g, c)), resolve: (g, c) => { (PH(g, c.player) === ph ? s.strong : s.weak)(g, c); } });
const pickMine = (g, p, def0, hint, label) => { const l = mine(g, p); if (!l.length) return null; return g.pick(p, hint, label, l, { def: def0, k: 'M' }); };
const pickFoe = (g, p, def0, hint, label) => { const l = foes(g, p); if (!l.length) return null; return g.pick(p, hint, label, l, { def: def0, k: 'M' }); };
const whenAtkMax = (n) => (g, c) => whenAtk(g, c) && g.atk(c.ev.attacker) <= n;
const T_DEB = (n) => (g, c) => g.addMod(c.ev.attacker, -n, false);
const T_NEG = (maxAtk) => (g, c) => { if (g.atk(c.ev.attacker) <= maxAtk) c.ev.negated = true; };

/* ① 月影の兎 ATK30 [新月]: 墓地にない名前を山札から墓地へ(月相を進める) */
def({ id: 'lrabbit', name: '月影の兎', atk: 100, lunaPh: 0,
  monster: mkL(0, { kind: 'mill', ok: (g, p) => fresh(g, p).length > 0, text: '召喚時：【新月】のとき、山札から「墓地にない名前」のカード1枚を墓地へ送る。(同名1ターン1度)', act: (g, c) => { millFresh(g, c.player, 1); } }),
  magic: mkS(0, { kind: 'mill', hint: 'mill', ok: (g, p) => g.p[p].hand.some((i) => i.def.luna), text: '【新月】のとき、手札の月輪のカード1枚を墓地へ送り、カードを1枚引く。', act: (g, c) => { const l = U(g.p[c.player].hand.filter((i) => i.def.luna)); if (!l.length) return; const t = g.pick(c.player, 'discard', '墓地へ送る月輪のカード', l); const inst = t && g.p[c.player].hand.find((i) => i.id === t.id); if (inst) { g.move(inst, 'grave'); g.draw(c.player, 1); } } }),
  trap: mkT2(0, { kind: 'debuff', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン-100する。【新月】のときは、さらに山札から「墓地にない名前」のカード1枚を墓地へ送る。', weak: T_DEB(100), strong: (g, c) => { g.addMod(c.ev.attacker, -100, false); millFresh(g, c.player, 1); } }) });

/* ② 半月の銀狼 ATK60 [上弦]: 月輪1体を永続強化 */
def({ id: 'lwolf', name: '半月の銀狼', atk: 100, lunaPh: 1,
  monster: mkL(1, { kind: 'buff', ok: (g, p) => mine(g, p).length > 0, text: '召喚時：【上弦】のとき、自分の月輪の召喚体1体のATKを永続+200する。(同名1ターン1度)', act: (g, c) => { const t = pickMine(g, c.player, c.def, 'buff', 'ATKを上げる月輪の召喚体を選択'); if (t) g.addMod(t, 200, true); } }),
  magic: mkS(1, { kind: 'buff', hint: 'buff', ok: (g, p) => mine(g, p).length > 0, text: '【上弦】のとき、自分の月輪の召喚体1体のATKをこのターン+200する。', act: (g, c) => { const t = pickMine(g, c.player, c.def, 'buff', 'ATKを上げる月輪の召喚体を選択'); if (t) g.addMod(t, 200, false); } }),
  trap: mkT2(1, { kind: 'negate', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン-100する。【上弦】のときは、ATK200以下なら攻撃を無効にする。', weak: T_DEB(100), strong: (g, c) => { if (g.atk(c.ev.attacker) <= 200) c.ev.negated = true; else g.addMod(c.ev.attacker, -100, false); } }) });

/* ③ 満月の白鹿 ATK70 [満月]: 攻撃の補助 */
const deerFoes = (g, p) => foes(g, p).filter((m) => g.atk(m) <= 300);
def({ id: 'ldeer', name: '満月の白鹿', atk: 100, lunaPh: 2,
  monster: mkL(2, { kind: 'removal', hint: 'kill', ok: (g, p) => deerFoes(g, p).length > 0, text: '召喚時：【満月】のとき、相手のATK300以下の召喚体1体を破壊する。(同名1ターン1度)', act: (g, c) => { const l = deerFoes(g, c.player); if (!l.length) return; const t = g.pick(c.player, 'kill', '破壊する召喚体を選択', l, { def: c.def, k: 'M' }); if (t) g.destroy(t, 'effect'); } }),
  magic: mkS(2, { kind: 'buff', hint: 'buff', ok: (g, p) => mine(g, p).length > 0, text: '【満月】のとき、自分の月輪の召喚体全てのATKをこのターン+200する。', act: (g, c) => { for (const m of mine(g, c.player)) g.addMod(m, 200, false); } }),
  trap: mkT2(2, { kind: 'debuff', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン-100する。【満月】のときは-250する。', weak: T_DEB(100), strong: T_DEB(250) }) });

/* ④ 欠月の銀蛾 ATK40 [下弦]: 回収して月相を戻す */
def({ id: 'lmoth', name: '欠月の銀蛾', atk: 100, lunaPh: 3,
  monster: mkL(3, { kind: 'salvage', ok: (g, p) => graveOk(g, p) && moonG(g, p).length > 0, text: '召喚時：【下弦】のとき、自分の墓地の月輪のカード1枚を手札に加える。(同名1ターン1度)', act: (g, c) => { salvageMoon(g, c.player); } }),
  magic: mkS(3, { kind: 'revive', hint: 'revive', ok: (g, p) => reviveCan(g, p, 100), text: '【下弦】のとき、自分の墓地のATK100以下の月輪の召喚体1体を場に出す。', act: (g, c) => { reviveMoon(g, c.player, 100); } }),
  trap: mkT2(3, { kind: 'negate', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン-100する。【下弦】のときは、ATK150以下なら攻撃を無効にする。', weak: T_DEB(100), strong: (g, c) => { if (g.atk(c.ev.attacker) <= 150) c.ev.negated = true; else g.addMod(c.ev.attacker, -100, false); } }) });

/* ⑤ 月読みの巫女 ATK50 [全般]: 月相に応じた小さな補助 */
const MIKO = (big) => (g, c) => {
  const p = c.player, ph = PH(g, p);
  if (ph === 0) g.mill(p, big ? 2 : 1);
  else if (ph === 1) { const t = pickMine(g, p, c.def, 'buff', 'ATKを上げる月輪の召喚体を選択'); if (t) g.addMod(t, big ? 100 : 50, false); }
  else if (ph === 2) { const t = pickFoe(g, p, c.def, 'bounce', '手札に戻す召喚体を選択'); if (t) g.bounce(t); }
  else salvageMoon(g, p);
};
const MIKO_T = '【新月】山札の上から1枚を墓地へ送る／【上弦】自分の月輪の召喚体1体ATK+50(このターン)／【満月】相手の召喚体1体を手札に戻す／【下弦】自分の墓地の月輪のカード1枚を手札に加える';
def({ id: 'lmiko', name: '月読みの巫女', atk: 100, lunaPh: -1,
  monster: { kind: 'buff', text: `召喚時：現在の月相に応じて、1つ選ぶ。${MIKO_T}。(同名1ターン1度)`, opt: true, on: { SUMMON: (g, m, ev) => ev.mon === m }, resolve: (g, c) => MIKO(false)(g, c) },
  magic: mkS(null, { kind: 'buff', hint: 'buff', text: '現在の月相に応じて、効果が変わる。【新月】山札の上から2枚を墓地へ送る／【上弦】自分の月輪の召喚体1体ATK+100(このターン)／【満月】相手の召喚体1体を手札に戻す／【下弦】自分の墓地の月輪のカード1枚を手札に加える', ok: (g, p) => { const ph = PH(g, p); return ph === 0 ? g.p[p].deck.length > 1 : ph === 1 ? mine(g, p).length > 0 : ph === 2 ? foes(g, p).length > 0 : graveOk(g, p) && moonG(g, p).length > 0; }, act: MIKO(true) }),
  trap: mkT(null, { kind: 'debuff', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン-100する。', act: T_DEB(100) }) });

/* ⑥ 月時計の梟 ATK30 [全般]: 墓地→山札で種類数を調整 */
def({ id: 'lowl', name: '月時計の梟', atk: 100, lunaPh: -1,
  monster: { kind: 'salvage', text: '召喚時：自分の墓地のカード1枚を山札に戻してシャッフルする。(その名前のカードが墓地に無くなれば、墓地の種類数が1減る)(同名1ターン1度)', opt: true,
    on: { SUMMON: (g, m, ev) => ev.mon === m && graveOk(g, m.owner) && g.p[m.owner].grave.some((i) => !i.def.extra && !i.def.token) }, resolve: (g, c) => { toDeck(g, c.player, () => true); } },
  magic: mkS(null, { kind: 'salvage', hint: 'salvage', ok: (g, p) => lim(g, p, 'lunaOwl', 1) && graveOk(g, p) && moonG(g, p).length > 0 && g.p[p].deck.length > 0, text: '自分の墓地の月輪のカード1枚を山札に戻してシャッフルし、カードを1枚引く。(1ターンに1度)', act: (g, c) => { if (toDeck(g, c.player, (i) => i.def.luna)) { g.limitInc(c.player, 'lunaOwl'); g.draw(c.player, 1); } } }),
  trap: mkT(null, { kind: 'debuff', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン-100する。', act: T_DEB(100) }) });

/* ⑦ 月光の渡し守 ATK40 [全般]: 手札と墓地の交換 */
const swap = (g, p, onlyMoon) => {
  const h = U(g.p[p].hand); if (!h.length || !graveOk(g, p)) return false;
  const th = g.pick(p, 'discard', '墓地へ送る手札を選択', h); const hi = th && g.p[p].hand.find((i) => i.id === th.id); if (!hi) return false;
  const l = U(g.p[p].grave.filter((i) => !i.def.extra && !i.def.token && (!onlyMoon || i.def.luna))); if (!l.length) return false;
  const tg = g.pick(p, 'card', '手札に加える墓地のカードを選択', l); const gi = tg && g.p[p].grave.find((i) => i.id === tg.id); if (!gi) return false;
  g.move(hi, 'grave'); g.salvageInst(p, gi); return true;
};
def({ id: 'lferry', name: '月光の渡し守', atk: 100, lunaPh: -1,
  monster: { kind: 'salvage', text: '召喚時：手札1枚を墓地へ送り、自分の墓地のカード1枚を手札に加える。(墓地の種類数が変わりうる)(同名1ターン1度)', opt: true,
    on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[m.owner].hand.length > 0 && graveOk(g, m.owner) && g.p[m.owner].grave.some((i) => !i.def.extra && !i.def.token) }, resolve: (g, c) => { swap(g, c.player, false); } },
  magic: mkS(null, { kind: 'salvage', hint: 'salvage', ok: (g, p) => lim(g, p, 'lunaFerry', 1) && g.p[p].hand.length >= 2 && graveOk(g, p) && moonG(g, p).length > 0, text: '手札1枚を墓地へ送り、自分の墓地の月輪のカード1枚を手札に加える。(1ターンに1度)', act: (g, c) => { if (swap(g, c.player, true)) g.limitInc(c.player, 'lunaFerry'); } }),
  trap: mkT(null, { kind: 'debuff', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン-100する。', act: T_DEB(100) }) });

/* ===== エクストラ: 月の4竜(合成召喚専用) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '月', luna: true, magic: NO_MAGIC, trap: NO_TRAP, n: {} }, o));
const LUNA_MIN = { 0: 8, 1: 9, 2: 10, 3: 11 };
const X = (n, ph) => ({ theme: '月', n, noReuse: true, exclusive: true, cap: 10, lunaPh: ph, condFn: (g, p) => { const q = phaseOf(g, p); if (q.ph !== ph) return `月相が${NAMES[ph]}のときだけ召喚できる(今は${q.name})`; if (q.n < LUNA_MIN[ph]) return `墓地の異なるカード名が${LUNA_MIN[ph]}種類以上必要(${q.n}種類)`; return null; } });
const fuseOn = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const COND = (ph) => `【合成: 月輪の召喚体2体 / 墓地の異なるカード名${LUNA_MIN[ph]}種類以上で、月相が${NAMES[ph]}のときだけ】`;

xdef({ id: 'xlnew', name: '無月の虚竜', atk: 300, extra: X(2, 0),
  monster: { kind: 'mill', text: `${COND(0)}\n合成召喚時：山札から「墓地にない名前」のカードを2枚まで墓地へ送る。`, on: { SUMMON: (g, m, ev) => fuseOn(g, m, ev) && fresh(g, m.owner).length > 0 }, resolve: (g, c) => { millFresh(g, c.player, 2); } } });
xdef({ id: 'xlhalf', name: '弦月の翔竜', atk: 350, extra: X(2, 1), n: { bguard: 1 },
  monster: { kind: 'buff', text: `${COND(1)}\n合成召喚時：自分の他の月輪の召喚体全てのATKを永続+100する。召喚時から、戦闘破壊耐性1回を持つ。`, on: { SUMMON: (g, m, ev) => fuseOn(g, m, ev) && mine(g, m.owner).some((x) => x !== m) }, resolve: (g, c) => { for (const m of mine(g, c.player)) if (m !== c.mon) g.addMod(m, 100, true); } } });
xdef({ id: 'xlfull', name: '満月の極光竜', atk: 400, extra: X(2, 2), n: { guard: 1 },
  monster: { kind: 'debuff', text: `${COND(2)}\n合成召喚時：相手の召喚体全てのATKをこのターン-200する。召喚時から、効果破壊耐性1回を持つ。`, on: { SUMMON: (g, m, ev) => fuseOn(g, m, ev) && foes(g, m.owner).length > 0 }, resolve: (g, c) => { for (const m of foes(g, c.player)) g.addMod(m, -200, false); } } });
xdef({ id: 'xlwane', name: '残月の還竜', atk: 350, extra: X(2, 3),
  monster: { kind: 'revive', text: `${COND(3)}\n合成召喚時：自分の墓地の月輪のカード1枚を手札に加え、さらに墓地のATK100以下の月輪の召喚体1体を場に出す。`, on: { SUMMON: (g, m, ev) => fuseOn(g, m, ev) && graveOk(g, m.owner) && moonG(g, m.owner).length > 0 },
    resolve: (g, c) => { salvageMoon(g, c.player); reviveMoon(g, c.player, 100); } } });

W3.LUNA_DEFS = raw; W3.LUNA_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.LUNA_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
