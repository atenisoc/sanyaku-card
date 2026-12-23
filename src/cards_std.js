/* 始まりの国 (入門用スタンダード) (v3.10 試作): 「基本の攻めと守りを、一通り体験できるデッキ。」
 * 遊戯王の昔のグッドスタッフを参考に、初心者が基本的な攻防を学べる30枚。複雑なコンボ・特殊勝利条件・除外・伏せ札破壊はなし。
 * ①手札補充(歯車の見習い・荷運びの少年: 召喚時の補充は1ターンに1度、2種で共通) ②劣勢時の展開(鋼の仔竜) ③ATK操作(縮み魔導士=半分・突進の闘士=上げる)
 * ④防御の仕掛け(反応装甲の兵=攻撃してきた召喚体を破壊・追い返しの門番=手札に戻す・底なし穴の番人=ATK200以上の召喚体を破壊)
 * ⑤効果なしの高ATK(剛腕の戦士・大剣の重戦士)。 主デッキ10種×3枚 + エクストラ2種(連隊長・大将軍)。
 * 新しいルールはなし。「簡単に破壊する呪文」は採用しない(破壊は、攻撃や召喚に反応する仕掛けと、破壊された時の効果だけ)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '基', std: true, n: {} }, o));
const SD = (max) => (i) => !!i.def.std && !i.def.extra && i.def.atk <= max;       // 始まりの国の主デッキの札(ATK上限つき)
const lim = (g, p, key, max) => g.limitUsed(p, key) < max;
const foes = (g, p) => g.p[1 - p].field.filter((m) => !g.immune(m));
const own = (g, p) => g.p[p].field.filter((m) => !m.ctrl);
const whenAtk = (g, c) => c.ev.player !== c.player && c.ev.attacker.onField;
const whenSum = (g, c) => c.ev.player !== c.player && c.ev.mon.onField;
const behind = (g, p) => g.p[1 - p].field.length > g.p[p].field.length;           // 劣勢: 相手の召喚体が自分より多い
const halve = (g, m) => g.addMod(m, -Math.floor(g.atk(m) / 2), false);
const fillOk = (g, p) => lim(g, p, 'stdFill', 1);                               // 召喚時の補充(サーチ・ドロー)は、1ターンに1度(全カード共通)
const fillUse = (g, p) => g.limitInc(p, 'stdFill');
const pickFoe = (g, p, def, hint, label, f) => { const l = foes(g, p).filter(f || (() => true)); if (!l.length) return null; return g.pick(p, hint, label, l, { def, k: 'M' }); };
const pickOwn = (g, p, def, label) => { const l = own(g, p); if (!l.length) return null; return g.pick(p, 'buff', label, l, { def, k: 'M' }); };

const mkM = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, opt: true, on: { SUMMON: (g, m, ev) => ev.mon === m && s.ok(g, m.owner, m) }, resolve: (g, c) => { if (s.ok(g, c.player, c.mon)) s.act(g, c); } });
const mkS = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, can: (g, c) => s.ok(g, c.player), resolve: (g, c) => { if (s.ok(g, c.player)) s.act(g, c); } });
const mkT = (s) => ({ kind: s.kind, trig: s.trig || 'attack', text: s.text, cond: (g, c) => (s.when ? s.when(g, c) : whenAtk(g, c)) && (!s.ok || s.ok(g, c.player, c)), resolve: (g, c) => { if (!s.ok || s.ok(g, c.player, c)) s.act(g, c); } });
const none = { kind: 'none', text: '効果なし。' };

/* ① 歯車の見習い ATK50: 手札補充(サーチ) */
const searchLow = (g, p) => { if (g.deckHas(p, SD(100))) { g.search(p, SD(100)); g.stat('sdSearch', p); return true; } return false; };
def({ id: 'stdgear', name: '歯車の見習い', atk: 50,
  monster: mkM({ kind: 'search', ok: (g, p) => fillOk(g, p) && g.deckHas(p, SD(100)), text: '召喚時：デッキから始まりの国のATK100以下のカードを1枚手札に加える。(召喚時の補充は1ターンに1度)', act: (g, c) => { if (searchLow(g, c.player)) fillUse(g, c.player); } }),
  magic: mkS({ kind: 'search', ok: (g, p) => g.deckHas(p, SD(100)), text: 'デッキから始まりの国のATK100以下のカードを1枚手札に加える。', act: (g, c) => { searchLow(g, c.player); } }),
  trap: mkT({ kind: 'draw', trig: 'summon', when: whenSum, text: '相手の召喚時：カードを1枚ドローする。', act: (g, c) => { g.draw(c.player, 1); } }) });

/* ② 荷運びの少年 ATK10: 手札補充(ドロー) */
def({ id: 'stdporter', name: '荷運びの少年', atk: 10,
  monster: mkM({ kind: 'draw', ok: (g, p) => fillOk(g, p) && g.p[p].deck.length > 0, text: '召喚時：カードを1枚ドローする。(召喚時の補充は1ターンに1度)', act: (g, c) => { fillUse(g, c.player); g.draw(c.player, 1); } }),
  magic: mkS({ kind: 'draw', ok: (g, p) => g.p[p].deck.length > 0, text: 'カードを2枚ドローし、手札を1枚捨てる。', act: (g, c) => { g.draw(c.player, 2); g.discard(c.player, 1); } }),
  trap: mkT({ kind: 'debuff', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン-150する。', act: (g, c) => g.addMod(c.ev.attacker, -150, false) }) });

/* ③ 鋼の仔竜 ATK150: 劣勢時の展開 */
const handSD = (g, p) => g.p[p].hand.filter((i) => !!i.def.std && !i.def.extra && i.def.atk <= 200);
def({ id: 'stdwhelp', name: '鋼の仔竜', atk: 150,
  monster: mkM({ kind: 'recruit', hint: 'card', ok: (g, p) => behind(g, p) && g.canSummon(p) && handSD(g, p).length > 0, text: '召喚時：相手の召喚体が自分より多いなら、手札から始まりの国のATK200以下の召喚体1体を場に出してもよい。(同名1ターン1度)',
    act: (g, c) => { const p = c.player, l = U(handSD(g, p)); if (!l.length) return; const t = g.pick(p, 'card', '場に出す札を選択', l); const inst = t && g.p[p].hand.find((i) => i.id === t.id); if (inst && g.summon(p, inst, 'special')) g.stat('sdWhelp', p); } }),
  magic: mkS({ kind: 'recruit', hint: 'card', ok: (g, p) => behind(g, p) && g.canSummon(p) && g.deckHas(p, SD(150)) && lim(g, p, 'stdRec', 1), text: '相手の召喚体が自分より多いなら、デッキから始まりの国のATK150以下の召喚体1体を場に出す。(1ターンに1度)',
    act: (g, c) => { if (g.recruit(c.player, SD(150))) { g.limitInc(c.player, 'stdRec'); g.stat('sdWhelp', c.player); } } }),
  trap: mkT({ kind: 'negate', when: (g, c) => whenAtk(g, c) && !c.ev.target, text: '相手がダイレクトアタックを宣言したとき：その攻撃を無効にする。', act: (g, c) => { c.ev.negated = true; } }) });

/* ④ 縮み魔導士 ATK50: ATKを半分にする(収縮) */
def({ id: 'stdshrink', name: '縮み魔導士', atk: 50,
  monster: mkM({ kind: 'debuff', hint: 'debuff', ok: (g, p) => foes(g, p).some((m) => g.atk(m) >= 50), text: '召喚時：相手の召喚体1体のATKをこのターン半分にする。(端数切り捨て。同名1ターン1度)', act: (g, c) => { const t = pickFoe(g, c.player, c.def, 'debuff', 'ATKを半分にする相手の召喚体を選択'); if (t) halve(g, t); } }),
  magic: mkS({ kind: 'debuff', hint: 'debuff', ok: (g, p) => foes(g, p).length > 0, text: '相手の召喚体1体のATKをこのターン半分にする。(端数切り捨て)', act: (g, c) => { const t = pickFoe(g, c.player, c.def, 'debuff', 'ATKを半分にする相手の召喚体を選択'); if (t) halve(g, t); } }),
  trap: mkT({ kind: 'debuff', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン半分にする。(端数切り捨て)', act: (g, c) => halve(g, c.ev.attacker) }) });

/* ⑤ 突進の闘士 ATK100: ATKを上げる(突進) */
def({ id: 'stdrush', name: '突進の闘士', atk: 100,
  monster: { kind: 'buff', text: 'このカードの攻撃宣言時：このカードのATKをこのターン+150する。', on: { ATTACK: (g, m, ev) => ev.attacker === m }, resolve: (g, c) => g.addMod(c.mon, 150, false) },
  magic: mkS({ kind: 'buff', hint: 'buff', ok: (g, p) => own(g, p).length > 0, text: '自分の召喚体1体のATKをこのターン+200する。', act: (g, c) => { const t = pickOwn(g, c.player, c.def, '強化する召喚体を選択'); if (t) g.addMod(t, 200, false); } }),
  trap: mkT({ kind: 'buff', when: (g, c) => c.ev.player !== c.player && c.ev.target && c.ev.target.owner === c.player && c.ev.target.onField, text: '相手が自分の召喚体を攻撃したとき：攻撃を受ける召喚体のATKをこのターン+200する。', act: (g, c) => g.addMod(c.ev.target, 200, false) }) });

/* ⑥ 反応装甲の兵 ATK100: 攻撃してきた召喚体を破壊(炸裂装甲) */
def({ id: 'stdarmor', name: '反応装甲の兵', atk: 100,
  monster: { kind: 'removal', hint: 'kill', text: 'このカードが破壊されたとき：相手のATK200以下の召喚体1体を破壊する。', on: { DESTROYED: (g, m, ev) => ev.mon === m }, target: (g, c) => foes(g, c.player).filter((m) => g.atk(m) <= 200), resolve: (g, c) => g.destroy(c.target, 'effect') },
  magic: mkS({ kind: 'buff', hint: 'buff', ok: (g, p) => own(g, p).length > 0, text: '自分の召喚体1体は、次の相手ターン終了時まで、効果では破壊されない。', act: (g, c) => { const t = pickOwn(g, c.player, c.def, '守る召喚体を選択'); if (t) t.protectUntil = g.turn + 1; } }),
  trap: mkT({ kind: 'destroy', text: '相手の攻撃宣言時：攻撃してきた召喚体を破壊する。', act: (g, c) => { c.ev.negated = true; g.destroy(c.ev.attacker, 'effect'); } }) });

/* ⑦ 追い返しの門番 ATK50: 手札に戻す(強制脱出) */
def({ id: 'stdgate', name: '追い返しの門番', atk: 50,
  monster: mkM({ kind: 'bounce', hint: 'kill', ok: (g, p) => foes(g, p).length > 0, text: '召喚時：相手の召喚体1体を持ち主の手札に戻す。(同名1ターン1度)', act: (g, c) => { const t = pickFoe(g, c.player, c.def, 'kill', '手札に戻す相手の召喚体を選択'); if (t) g.bounce(t); } }),
  magic: mkS({ kind: 'bounce', hint: 'kill', ok: (g, p) => foes(g, p).length > 0, text: '相手の召喚体1体を持ち主の手札に戻す。', act: (g, c) => { const t = pickFoe(g, c.player, c.def, 'kill', '手札に戻す相手の召喚体を選択'); if (t) g.bounce(t); } }),
  trap: mkT({ kind: 'bounce', text: '相手の攻撃宣言時：攻撃を無効にし、攻撃してきた召喚体を持ち主の手札に戻す。', act: (g, c) => { c.ev.negated = true; if (!g.immune(c.ev.attacker)) g.bounce(c.ev.attacker); } }) });

/* ⑧ 底なし穴の番人 ATK100: ATK200以上の召喚体を破壊(奈落) */
const salvageSD = (g, p) => { if (!lim(g, p, 'stdSalv', 1) || g.graveLimited(p) || g.graveDenied(p)) return false; const l = U(g.p[p].grave.filter((i) => !!i.def.std && !i.def.extra)); if (!l.length) return false; const t = g.pick(p, 'card', '回収する札を選択', l); if (t && g.salvageInst(p, g.p[p].grave.find((i) => i.id === t.id))) { g.limitInc(p, 'stdSalv'); g.stat('sdSalv', p); return true; } return false; };
def({ id: 'stdpit', name: '底なし穴の番人', atk: 100,
  monster: mkM({ kind: 'removal', hint: 'kill', ok: (g, p) => foes(g, p).some((m) => g.atk(m) <= 50), text: '召喚時：相手のATK50以下の召喚体1体を破壊する。(同名1ターン1度)', act: (g, c) => { const t = pickFoe(g, c.player, c.def, 'kill', '破壊する相手の召喚体を選択', (m) => g.atk(m) <= 50); if (t) g.destroy(t, 'effect'); } }),
  magic: mkS({ kind: 'revive', ok: (g, p) => !g.graveLimited(p) && !g.graveDenied(p) && lim(g, p, 'stdSalv', 1) && g.p[p].grave.some((i) => !!i.def.std && !i.def.extra), text: '自分の墓地の始まりの国のカード1枚を手札に加える。(1ターンに1度)', act: (g, c) => { salvageSD(g, c.player); } }),
  trap: mkT({ kind: 'destroy', trig: 'summon', when: (g, c) => whenSum(g, c) && g.atk(c.ev.mon) >= 200, text: '相手がATK200以上の召喚を行ったとき：その召喚体を破壊する。', act: (g, c) => { if (c.ev.mon.onField && g.atk(c.ev.mon) >= 200) g.destroy(c.ev.mon, 'effect'); } }) });

/* ⑨ 剛腕の戦士 ATK200: 効果なしの高ATK */
def({ id: 'stdbrute', name: '剛腕の戦士', atk: 200,
  monster: none,
  magic: mkS({ kind: 'buff', ok: (g, p) => own(g, p).length > 0, text: '自分の召喚体全てのATKをこのターン+50する。', act: (g, c) => { for (const m of own(g, c.player)) g.addMod(m, 50, false); } }),
  trap: mkT({ kind: 'negate', when: (g, c) => whenAtk(g, c) && g.atk(c.ev.attacker) <= 100, text: '相手のATK100以下の召喚体が攻撃宣言したとき：その攻撃を無効にする。', act: (g, c) => { c.ev.negated = true; } }) });

/* ⑩ 大剣の重戦士 ATK250: 効果なしの高ATK */
def({ id: 'stdgiant', name: '大剣の重戦士', atk: 250,
  monster: none,
  magic: mkS({ kind: 'buff', hint: 'buff', ok: (g, p) => own(g, p).length > 0, text: '自分の召喚体1体のATKをこのターン+100する。', act: (g, c) => { const t = pickOwn(g, c.player, c.def, '強化する召喚体を選択'); if (t) g.addMod(t, 100, false); } }),
  trap: mkT({ kind: 'negate', when: (g, c) => whenAtk(g, c) && g.atk(c.ev.attacker) <= 150, text: '相手のATK150以下の召喚体が攻撃宣言したとき：その攻撃を無効にする。', act: (g, c) => { c.ev.negated = true; } }) });

/* ===== エクストラ2種(召喚専用。簡明) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '基', std: true, magic: NO_MAGIC, trap: NO_TRAP, n: {} }, o));
const X = (n) => ({ theme: '基', n, noReuse: true, exclusive: true, cap: 10 });
const fuseOn = (g, m, ev) => ev.mon === m && ev.from === 'extra';
xdef({ id: 'xstdcaptain', name: '連隊長', atk: 230, extra: X(2),
  monster: { kind: 'draw', text: '【合成: 始まりの国の召喚体2体】\n合成召喚時：カードを1枚ドローする。', on: { SUMMON: fuseOn }, resolve: (g, c) => { if (g.p[c.player].deck.length > 0) g.draw(c.player, 1); } } });
xdef({ id: 'xstdgeneral', name: '大将軍', atk: 290, extra: X(3),
  monster: { kind: 'none', text: '【合成: 始まりの国の召喚体3体】\n効果なし。' } });


/* ===== チュートリアル用(はじめての一戦): 召喚は効果なし、呪文と仕掛けも1行で分かるものだけ。札絵は始まりの国のものを借りる。 ===== */
const tdef = (o) => raw.push(Object.assign({ theme: '基', std: false, tut: true, n: {} }, o));
const T_DRAW = mkS({ kind: 'draw', ok: (g, p) => g.p[p].deck.length > 0, text: 'カードを1枚ドローする。', act: (g, c) => { g.draw(c.player, 1); } });
const T_PLUS = mkS({ kind: 'buff', hint: 'buff', ok: (g, p) => own(g, p).length > 0, text: '自分の召喚体1体のATKをこのターン+100する。', act: (g, c) => { const t = pickOwn(g, c.player, c.def, '強化する召喚体を選択'); if (t) g.addMod(t, 100, false); } });
const T_BURN = mkS({ kind: 'burn', ok: () => true, text: '相手に100ダメージを与える。', act: (g, c) => { g.burn(1 - c.player, 100); } });
const T_WEAK = mkT({ kind: 'debuff', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン−100する。', act: (g, c) => g.addMod(c.ev.attacker, -100, false) });
const T_NEG = mkT({ kind: 'negate', text: '相手の攻撃宣言時：その攻撃を無効にする。', act: (g, c) => { c.ev.negated = true; } });
const T_KILL = mkT({ kind: 'destroy', text: '相手の攻撃宣言時：攻撃してきた召喚体を破壊する。', act: (g, c) => { c.ev.negated = true; g.destroy(c.ev.attacker, 'effect'); } });
const T_SHOT = mkT({ kind: 'burn', trig: 'summon', when: whenSum, text: '相手の召喚時：相手に100ダメージを与える。', act: (g, c) => { g.burn(1 - c.player, 100); } });
const T_DRAWT = mkT({ kind: 'draw', trig: 'summon', when: whenSum, text: '相手の召喚時：カードを1枚ドローする。', act: (g, c) => { g.draw(c.player, 1); } });
const T_HALF = mkT({ kind: 'debuff', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン半分にする。', act: (g, c) => halve(g, c.ev.attacker) });
tdef({ id: 'tutsword', name: '見習い剣士', atk: 100, artId: 'stdshrink', monster: none, magic: T_DRAW, trap: T_WEAK });
tdef({ id: 'tutshield', name: '盾持ちの兵', atk: 100, artId: 'stdarmor', monster: none, magic: T_PLUS, trap: T_NEG });
tdef({ id: 'tutarcher', name: '弓兵', atk: 50, artId: 'stdgear', monster: none, magic: T_BURN, trap: T_SHOT });
tdef({ id: 'tutknight', name: '騎士', atk: 150, artId: 'stdrush', monster: none, magic: T_DRAW, trap: T_KILL });
tdef({ id: 'tutbrute', name: '大剣の戦士', atk: 200, artId: 'stdgiant', monster: none, magic: T_BURN, trap: T_NEG });
tdef({ id: 'tutmage', name: '見習い魔導士', atk: 50, artId: 'stdporter', monster: none, magic: T_DRAW, trap: T_WEAK });
tdef({ id: 'tutgiant', name: '巨人', atk: 250, artId: 'stdbrute', monster: none, magic: T_BURN, trap: T_KILL });
tdef({ id: 'tutscout', name: '斥候', atk: 50, artId: 'stdgate', monster: none, magic: T_DRAW, trap: T_DRAWT });
tdef({ id: 'tutguard', name: '守りの兵', atk: 100, artId: 'stdpit', monster: none, magic: T_PLUS, trap: T_HALF });
tdef({ id: 'tutlord', name: '将軍', atk: 300, artId: 'stdgiant', monster: none, magic: T_PLUS, trap: T_NEG });
W3.TUT_IDS = ['tutsword', 'tutshield', 'tutarcher', 'tutknight', 'tutbrute', 'tutmage', 'tutgiant', 'tutscout', 'tutguard', 'tutlord'];

W3.__stdDef = (id) => raw.find((d) => d.id === id);
W3.STD_DEFS = raw; W3.STD_MAIN = raw.filter((d) => !d.extra && d.std).map((d) => d.id); W3.STD_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
