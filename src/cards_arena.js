/* 闘技場の連勝者 (v3.14 試作): 「勝つたびに強くなる。強くなった一体で押し切る。」
 * COMが読みやすい(場のATK・HP・手札だけで最善手が決まる)デッキ。墓地の種類や手札の枚数の読み・複雑な組み合わせは使わない。
 * 【連勝】(主デッキ全部とエクストラが持つ): 戦闘で相手の召喚体を破壊したとき、そのカードのATKを永続+100する(1体につき最大+200)。
 * ①攻防のATK操作(新人剣闘士=強化と弱体 / 闘技場の門番=相手を弱める / 闘犬=攻撃時+150 / 鉄壁の重戦士=全体+50)
 * ②手札補充(実況者=ドロー / 鍛冶師=サーチ。召喚時の補充は1ターンに1度、2種で共通) ③回復(治療師)
 * ④永続強化(勝者の旗手: 自分の召喚体1体を永続+100。連勝と同じ上限+300) ⑤蘇生(英雄の亡霊) ⑥弱った相手のとどめ(処刑人: ATK100以下を破壊)
 * 主デッキ10種×3枚 + エクストラ2種(無敗の王者・闘技場の覇者)。新しいルールはなし。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '闘', ar: true, n: {} }, o));
const AR = (max) => (i) => !!i.def.ar && !i.def.extra && i.def.atk <= max;          // 闘技場の主デッキの札(ATK上限つき)
const lim = (g, p, key, max) => g.limitUsed(p, key) < max;
const foes = (g, p) => g.p[1 - p].field.filter((m) => !g.immune(m));
const own = (g, p) => g.p[p].field.filter((m) => !m.ctrl);
const whenAtk = (g, c) => c.ev.player !== c.player && c.ev.attacker.onField;
const whenSum = (g, c) => c.ev.player !== c.player && c.ev.mon.onField;
const fillOk = (g, p) => lim(g, p, 'arFill', 1);                                   // 召喚時の補充(ドロー・サーチ)は1ターンに1度(全カード共通)
const fillUse = (g, p) => g.limitInc(p, 'arFill');
const CAPW = 200;                                                                    // 連勝・永続強化の上限(1体につき+300まで)
/* 永続強化: 連勝と同じ上限+300を共有する。上がった分を返す */
function grow(g, m, amt) { const used = m.arPlus || 0; const add = Math.min(amt, CAPW - used); if (add <= 0) return 0; m.arPlus = used + add; g.addMod(m, add, true); return add; }
const canGrow = (m) => (m.arPlus || 0) < CAPW;
const streak = (g, m) => { if (grow(g, m, 100)) g.stat('arStreak', m.owner); };
const ST = '【連勝】戦闘で相手の召喚体を破壊したとき、このカードのATKを永続+100する。(最大+200)';
const pickFoe = (g, p, def, hint, label, f) => { const l = foes(g, p).filter(f || (() => true)); if (!l.length) return null; return g.pick(p, hint, label, l, { def, k: 'M' }); };
const pickOwn = (g, p, def, label, f) => { const l = own(g, p).filter(f || (() => true)); if (!l.length) return null; return g.pick(p, 'buff', label, l, { def, k: 'M' }); };
const ownGrow = (g, p) => own(g, p).some(canGrow);

const mkM = (s) => ({ kind: s.kind, hint: s.hint, text: `${ST}\n${s.text}`, opt: true, onKill: streak, on: { SUMMON: (g, m, ev) => ev.mon === m && s.ok(g, m.owner, m) }, resolve: (g, c) => { if (s.ok(g, c.player, c.mon)) s.act(g, c); } });
const mkS = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, can: (g, c) => s.ok(g, c.player), resolve: (g, c) => { if (s.ok(g, c.player)) s.act(g, c); } });
const mkT = (s) => ({ kind: s.kind, trig: s.trig || 'attack', text: s.text, cond: (g, c) => (s.when ? s.when(g, c) : whenAtk(g, c)) && (!s.ok || s.ok(g, c.player, c)), resolve: (g, c) => { if (!s.ok || s.ok(g, c.player, c)) s.act(g, c); } });
const plain = { kind: 'none', text: ST, onKill: streak };

/* ① 新人剣闘士 ATK200: 素直な戦力。強化と弱体 */
def({ id: 'arnovice', name: '新人剣闘士', atk: 100,
  monster: plain,
  magic: mkS({ kind: 'buff', hint: 'buff', ok: (g, p) => own(g, p).length > 0, text: '自分の召喚体1体のATKをこのターン+150する。', act: (g, c) => { const t = pickOwn(g, c.player, c.def, '強化する召喚体を選択'); if (t) g.addMod(t, 150, false); } }),
  trap: mkT({ kind: 'debuff', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン-150する。', act: (g, c) => g.addMod(c.ev.attacker, -150, false) }) });

/* ② 闘技場の門番 ATK150: 相手を弱める */
def({ id: 'arguard', name: '闘技場の門番', atk: 100,
  monster: mkM({ kind: 'debuff', hint: 'debuff', ok: (g, p) => foes(g, p).some((m) => g.atk(m) > 0), text: '召喚時：相手の召喚体1体のATKをこのターン-200する。(同名1ターン1度)', act: (g, c) => { const t = pickFoe(g, c.player, c.def, 'debuff', 'ATKを下げる相手の召喚体を選択', (m) => g.atk(m) > 0); if (t) g.addMod(t, -200, false); } }),
  magic: mkS({ kind: 'debuff', hint: 'debuff', ok: (g, p) => foes(g, p).some((m) => g.atk(m) > 0), text: '相手の召喚体1体のATKをこのターン-200する。', act: (g, c) => { const t = pickFoe(g, c.player, c.def, 'debuff', 'ATKを下げる相手の召喚体を選択', (m) => g.atk(m) > 0); if (t) g.addMod(t, -200, false); } }),
  trap: mkT({ kind: 'negate', when: (g, c) => whenAtk(g, c) && !c.ev.target, text: '相手がダイレクトアタックを宣言したとき：その攻撃を無効にする。', act: (g, c) => { c.ev.negated = true; } }) });

/* ③ 実況者 ATK50: ドロー */
def({ id: 'arcomm', name: '実況者', atk: 50,
  monster: mkM({ kind: 'draw', ok: (g, p) => fillOk(g, p) && g.p[p].deck.length > 0, text: '召喚時：カードを1枚ドローする。(召喚時の補充は1ターンに1度)', act: (g, c) => { fillUse(g, c.player); g.draw(c.player, 1); } }),
  magic: mkS({ kind: 'draw', ok: (g, p) => g.p[p].deck.length > 0, text: 'カードを2枚ドローし、手札を1枚捨てる。', act: (g, c) => { g.draw(c.player, 2); g.discard(c.player, 1); } }),
  trap: mkT({ kind: 'draw', trig: 'summon', when: whenSum, text: '相手の召喚時：カードを1枚ドローする。', act: (g, c) => { g.draw(c.player, 1); } }) });

/* ④ 鍛冶師 ATK50: サーチ。呪文は永続強化 */
def({ id: 'arsmith', name: '闘技場の鍛冶師', atk: 50,
  monster: mkM({ kind: 'search', ok: (g, p) => fillOk(g, p) && g.deckHas(p, (i) => !!i.def.ar && !i.def.extra && i.def.atk >= 150), text: '召喚時：デッキから闘技場のATK150以上のカードを1枚手札に加える。(召喚時の補充は1ターンに1度)', act: (g, c) => { if (g.search(c.player, (i) => !!i.def.ar && !i.def.extra && i.def.atk >= 150)) { fillUse(g, c.player); g.stat('arSearch', c.player); } } }),
  magic: mkS({ kind: 'buff', hint: 'buff', ok: (g, p) => ownGrow(g, p), text: '自分の召喚体1体のATKを永続+100する。(1体につき最大+200)', act: (g, c) => { const t = pickOwn(g, c.player, c.def, '強化する召喚体を選択', canGrow); if (t) grow(g, t, 100); } }),
  trap: mkT({ kind: 'buff', when: (g, c) => c.ev.player !== c.player && c.ev.target && c.ev.target.owner === c.player && c.ev.target.onField, text: '相手が自分の召喚体を攻撃したとき：攻撃を受ける召喚体のATKをこのターン+200する。', act: (g, c) => g.addMod(c.ev.target, 200, false) }) });

/* ⑤ 闘犬 ATK150: 攻撃時に強い */
def({ id: 'arhound', name: '闘犬', atk: 100,
  monster: { kind: 'buff', text: `${ST}\nこのカードの攻撃宣言時：このカードのATKをこのターン+100する。`, onKill: streak, on: { ATTACK: (g, m, ev) => ev.attacker === m }, resolve: (g, c) => g.addMod(c.mon, 100, false) },
  magic: mkS({ kind: 'buff', hint: 'buff', ok: (g, p) => own(g, p).length > 0, text: '自分の召喚体1体のATKをこのターン+200する。', act: (g, c) => { const t = pickOwn(g, c.player, c.def, '強化する召喚体を選択'); if (t) g.addMod(t, 200, false); } }),
  trap: mkT({ kind: 'destroy', when: (g, c) => whenAtk(g, c) && g.atk(c.ev.attacker) <= 200 && !g.immune(c.ev.attacker), text: '相手のATK200以下の召喚体が攻撃宣言したとき：その召喚体を破壊する。', act: (g, c) => { c.ev.negated = true; g.destroy(c.ev.attacker, 'effect'); } }) });

/* ⑥ 治療師 ATK50: 回復 */
def({ id: 'arhealer', name: '闘技場の治療師', atk: 50,
  monster: mkM({ kind: 'heal', ok: (g, p) => g.p[p].hp < 1000, text: '召喚時：自分のHPを100回復する。(同名1ターン1度)', act: (g, c) => g.heal(c.player, 100) }),
  magic: mkS({ kind: 'heal', ok: (g, p) => g.p[p].hp < 1000, text: '自分のHPを150回復する。', act: (g, c) => g.heal(c.player, 150) }),
  trap: mkT({ kind: 'heal', ok: (g, p) => g.p[p].hp < 1000, text: '相手の攻撃宣言時：自分のHPを150回復する。', act: (g, c) => g.heal(c.player, 150) }) });

/* ⑦ 英雄の亡霊 ATK100: 破壊されたら仲間を呼ぶ */
const ghostPool = (g, p, max, except) => (g.graveDenied(p) || g.graveLimited(p) ? [] : g.p[p].grave.filter((i) => AR(max)(i) && i.def.id !== except));
def({ id: 'arghost', name: '英雄の亡霊', atk: 50,
  monster: { kind: 'revive', text: `${ST}\nこのカードが破壊されたとき：自分の墓地の闘技場のATK200以下の召喚体(このカード以外)1体を場に出す。`, onKill: streak,
    on: { DESTROYED: (g, m, ev) => ev.mon === m && g.canSummon(m.owner) && ghostPool(g, m.owner, 200, m.def.id).length > 0 },
    resolve: (g, c) => { g.revive(c.player, (i) => AR(200)(i) && i.def.id !== c.def.id); } },
  magic: mkS({ kind: 'revive', ok: (g, p) => g.canSummon(p) && ghostPool(g, p, 250).length > 0, text: '自分の墓地の闘技場のATK250以下の召喚体1体を場に出す。', act: (g, c) => { g.revive(c.player, AR(250)); } }),
  trap: mkT({ kind: 'draw', trig: 'destroyed', when: (g, c) => c.ev.player === c.player, ok: (g, p) => g.p[p].deck.length > 0, text: '自分の召喚体が破壊されたとき：カードを1枚ドローする。', act: (g, c) => { g.draw(c.player, 1); } }) });

/* ⑧ 勝者の旗手 ATK100: 永続強化 */
def({ id: 'arbanner', name: '勝者の旗手', atk: 50,
  monster: mkM({ kind: 'buff', hint: 'buff', ok: (g, p) => ownGrow(g, p), text: '召喚時：自分の召喚体1体のATKを永続+100する。(1体につき最大+200。同名1ターン1度)', act: (g, c) => { const t = pickOwn(g, c.player, c.def, '強化する召喚体を選択', canGrow); if (t) grow(g, t, 100); } }),
  magic: mkS({ kind: 'buff', hint: 'buff', ok: (g, p) => ownGrow(g, p), text: '自分の召喚体1体のATKを永続+100する。(1体につき最大+200)', act: (g, c) => { const t = pickOwn(g, c.player, c.def, '強化する召喚体を選択', canGrow); if (t) grow(g, t, 100); } }),
  trap: mkT({ kind: 'buff', trig: 'summon', when: whenSum, ok: (g, p) => ownGrow(g, p), text: '相手の召喚時：自分の召喚体1体のATKを永続+50する。(1体につき最大+200)', act: (g, c) => { const t = pickOwn(g, c.player, c.def, '強化する召喚体を選択', canGrow); if (t) grow(g, t, 50); } }) });

/* ⑨ 鉄壁の重戦士 ATK250: 高ATKの壁 */
def({ id: 'arbrute', name: '鉄壁の重戦士', atk: 150,
  monster: plain,
  magic: mkS({ kind: 'buff', ok: (g, p) => own(g, p).length > 0, text: '自分の召喚体全てのATKをこのターン+50する。', act: (g, c) => { for (const m of own(g, c.player)) g.addMod(m, 50, false); } }),
  trap: mkT({ kind: 'negate', when: (g, c) => whenAtk(g, c) && g.atk(c.ev.attacker) <= 150, text: '相手のATK150以下の召喚体が攻撃宣言したとき：その攻撃を無効にする。', act: (g, c) => { c.ev.negated = true; } }) });

/* ⑩ 処刑人 ATK200: 弱った相手にとどめ */
const weakFoe = (g, p) => foes(g, p).filter((m) => g.atk(m) <= 100);
def({ id: 'arexec', name: '闘技場の処刑人', atk: 100,
  monster: mkM({ kind: 'removal', hint: 'kill', ok: (g, p) => weakFoe(g, p).length > 0, text: '召喚時：相手のATK100以下の召喚体1体を破壊する。(同名1ターン1度)', act: (g, c) => { const t = pickFoe(g, c.player, c.def, 'kill', '破壊する相手の召喚体を選択', (m) => g.atk(m) <= 100); if (t) g.destroy(t, 'effect'); } }),
  magic: mkS({ kind: 'removal', hint: 'kill', ok: (g, p) => weakFoe(g, p).length > 0, text: '相手のATK100以下の召喚体1体を破壊する。', act: (g, c) => { const t = pickFoe(g, c.player, c.def, 'kill', '破壊する相手の召喚体を選択', (m) => g.atk(m) <= 100); if (t) g.destroy(t, 'effect'); } }),
  trap: mkT({ kind: 'destroy', trig: 'summon', when: (g, c) => whenSum(g, c) && g.atk(c.ev.mon) <= 100 && !g.immune(c.ev.mon), text: '相手がATK100以下の召喚を行ったとき：その召喚体を破壊する。', act: (g, c) => { if (c.ev.mon.onField && g.atk(c.ev.mon) <= 100) g.destroy(c.ev.mon, 'effect'); } }) });

/* ===== エクストラ2種(召喚専用) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '闘', ar: true, magic: NO_MAGIC, trap: NO_TRAP, n: {} }, o));
const X = (n) => ({ theme: '闘', n, noReuse: true, exclusive: true, cap: 10 });
const fuseOn = (g, m, ev) => ev.mon === m && ev.from === 'extra';
xdef({ id: 'xarchamp', name: '無敗の王者', atk: 150, extra: X(2),
  monster: { kind: 'buff', text: `【合成: 闘技場の召喚体2体】\n${ST}\n合成召喚時：自分の闘技場の召喚体全てのATKを永続+50する。(1体につき最大+200)`, onKill: streak, on: { SUMMON: fuseOn },
    resolve: (g, c) => { for (const m of own(g, c.player)) if (m.def.ar) grow(g, m, 50); } } });
xdef({ id: 'xarlord', name: '闘技場の覇者', atk: 200, extra: X(3),
  monster: { kind: 'buff', text: `【合成: 闘技場の召喚体3体】\n${ST}\nこのカードの攻撃宣言時：このカードのATKをこのターン+100する。\nこのカードが戦闘で相手の召喚体を破壊したとき：相手に100ダメージを与える。`,
    onKill: (g, m) => { streak(g, m); g.burn(1 - m.owner, 100); }, on: { ATTACK: (g, m, ev) => ev.attacker === m }, resolve: (g, c) => g.addMod(c.mon, 100, false) } });

W3.AR_ON = !!W3.AR_ON;   // 非公開中(false): カード・デッキはゲームに入らない。コード・テスト・シミュレーションは残してある(W3.AR_ON=true で公開)
W3.AR_ALL = raw; W3.AR_DEFS = W3.AR_ON ? raw : []; W3.AR_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.AR_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
