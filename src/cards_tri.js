/* 新デッキ3種 (v3.9 試作):
 *   逆 矛盾する世界(パラドックス) : 「弱くなるほど強くなる。失うほど得をする。矛盾こそが真実。」 場・手札・HP・ATKが相手より劣っているときに効果が開く。
 *   閃 一閃の剣豪(いっせん)       : 「一太刀にすべてを賭ける。」 自分ターンの「最初の攻撃」だけがとても強い。止められると弱い。
 *   墨 墨影の妖(すみかげ)         : 「墨から生まれ、墨へ還る。」 墓地の妖怪を一時だけ蘇生して戦わせ、ターン終了時に墓地へ戻す。
 *
 * 【エンジンに足した最小限の仕組み(src/engine.js)】
 *   ・最初の攻撃: プレイヤーごとに、そのターンの攻撃宣言の数(P.atkDecl)を持つ。1回目の宣言を行った召喚体は、その攻撃が終わるまで m.inFirst=true。
 *       g.isFirst(m) = 攻撃中の最初の攻撃か、または自分の攻撃フェイズでまだ誰も攻撃宣言していない(COM・表示の予告用)。2体目以降・2回目以降の攻撃は対象外。止められた(無効)攻撃も1回目として数える。
 *       monster.onFirst(g, atk, tgt) = 最初の攻撃の戦闘の直前に働く。monster.static.noTrapFirst = 最初の攻撃の宣言時、相手は仕掛けを発動できない。
 *   ・戦闘破壊の追加効果: m.onKillX(g, killer, victim) があれば、戦闘で相手を破壊したときに呼ぶ(墨喰いの妖神が、一時蘇生させた妖怪に付ける)。
 *   ・一時蘇生: 既存の特殊召喚(reviveInst)と、既存の「自壊」(sdTurn=そのターン終了時。destroyの理由は'self')を使う。蘇生した召喚体にだけ m.smTemp を付ける。
 *       合成素材として墓地へ送られたものは場にいないので、ターン終了時の自壊は起きない(二重破壊なし)。除外された妖怪は墓地にないので蘇生できない。
 *   ・パラドックスの条件は、今ある公開情報(召喚体数=場のモンスター数、手札枚数、HP、現在ATK)の比較だけ。ATK計算を反転させたりはしない。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field, opp = (c) => 1 - c.player;
const oppAtk = (c) => c.ev.player !== c.player;
const selfSummon = (g, m, ev) => ev.mon === m;
const fuse = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const nO = (g, p) => g.p[p].field.length, nF = (g, p) => g.p[1 - p].field.length;
const handLess = (g, p) => g.p[p].hand.length < g.p[1 - p].hand.length;
const hpLess = (g, p) => g.p[p].hp < g.p[1 - p].hp;
const monLess = (g, p) => nO(g, p) < nF(g, p);
const foeWeak = (g, p) => g.p[1 - p].field.some((m) => !g.immune(m) && g.atk(m) > 0);
const canDraw = (g, p) => g.p[p].deck.length > 0;
const negate = (g, c) => { c.ev.negated = true; };
const raw = []; const def = (o) => raw.push(o);

/* ---- 共通の部品 ---- */
const weakenFoe = (g, c, amt, perm, k) => { const l = foe(g, c).filter((m) => !g.immune(m) && g.atk(m) > 0); if (!l.length) return false; const t = g.pick(c.player, 'debuff', '弱体化する対象を選択', l, { def: c.def, k: k || 'M' }); if (!t) return false; g.addMod(t, -amt, !!perm); return true; };
const buffOwn = (g, c, amt, perm, excl, k) => { const l = own(g, c).filter((m) => m !== excl); if (!l.length) return false; const t = g.pick(c.player, 'buff', 'ATKを上げる対象を選択', l, { def: c.def, k: k || 'S' }); if (!t) return false; g.addMod(t, amt, !!perm); return true; };
const lowerOwn = (g, c, amt) => { const l = own(g, c); if (!l.length) return null; const t = g.pick(c.player, 'sacrifice', 'ATKを下げる自分のモンスターを選択', l, { def: c.def, k: 'S' }); if (!t) return null; g.addMod(t, -amt, false); return t; };
const destroyFoe = (g, c, k, excl) => { const l = foe(g, c).filter((m) => !g.immune(m) && m !== excl); if (!l.length) return false; const t = g.pick(c.player, 'kill', '破壊する対象を選択', l, { def: c.def, k: k || 'M' }); return !!(t && g.destroy(t, 'effect')); };
const drawN = (g, p, n) => { const k = Math.min(n, g.p[p].deck.length); if (k > 0) g.draw(p, k); };

/* ====================================================================== 逆: 矛盾する世界 ====================================================================== */
const PD = (i) => i.def.theme === '逆' && !i.def.extra;
const pdd = (o) => def(Object.assign({ theme: '逆', pd: true }, o));
const less3 = (g, p) => (monLess(g, p) ? 1 : 0) + (handLess(g, p) ? 1 : 0) + (hpLess(g, p) ? 1 : 0);
const pdMat = (g, p) => g.p[p].field.filter((m) => m.def.pd && !m.def.extra).length;

/* ① 逆さまの住人 */
pdd({ id: 'pdupside', name: '逆さまの住人', atk: 50, n: { up: 150, own: 100, down: 200 },
  monster: { kind: 'static', hint: 'buff', text: '相手の召喚体数が自分より多い間、このカードのATK+150。', selfBonus: (g, m) => (!m.ctrl && monLess(g, m.owner) ? m.def.n.up : 0) },
  magic: { kind: 'debuff', hint: 'debuff', text: '自分のモンスター1体のATKをこのターン-100し、相手のモンスター1体のATKをこのターン-200する。', can: (g, c) => own(g, c).length > 0 && foeWeak(g, c.player),
    resolve: (g, c) => { if (!lowerOwn(g, c, c.def.n.own)) return; weakenFoe(g, c, c.def.n.down, false, 'S'); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：自分の召喚体数が相手より少なければ、その攻撃を無効にする。', cond: (g, c) => oppAtk(c) && monLess(g, c.player), resolve: negate } });
/* ② 反転の道化師 */
pdd({ id: 'pdjester', name: '反転の道化師', atk: 100, n: { own: 100, down: 150, tdown: 150 },
  monster: { kind: 'draw', text: '召喚時：自分の手札が相手より少なければ、カードを1枚引く。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && handLess(g, m.owner) && canDraw(g, m.owner) }, opt: true, resolve: (g, c) => { if (handLess(g, c.player)) drawN(g, c.player, 1); } },
  magic: { kind: 'debuff', hint: 'debuff', text: '自分のモンスター1体のATKをこのターン-100し、相手のモンスター1体のATKをこのターン-150する。', can: (g, c) => own(g, c).length > 0 && foeWeak(g, c.player),
    resolve: (g, c) => { if (!lowerOwn(g, c, c.def.n.own)) return; weakenFoe(g, c, c.def.n.down, false, 'S'); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：自分のモンスターのATKが攻撃モンスターより低ければ(自分の場の最大ATKで比べる)、攻撃モンスターのATKをこのターン-150する。',
    cond: (g, c) => oppAtk(c) && c.ev.attacker.onField && own(g, c).length > 0 && own(g, c).reduce((a, m) => Math.max(a, g.atk(m)), 0) < g.atk(c.ev.attacker), resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tdown, false) } });
/* ③ 砕けた論理 */
pdd({ id: 'pdlogic', name: '砕けた論理', atk: 0, n: { down: 200 },
  monster: { kind: 'draw', text: '召喚時：自分の場にATK0のモンスターが2体以上(このカードを含む)いれば、カードを1枚引く。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.p[m.owner].field.filter((x) => g.atk(x) === 0).length >= 2 && canDraw(g, m.owner) }, opt: true,
    resolve: (g, c) => { if (own(g, c).filter((x) => g.atk(x) === 0).length >= 2) drawN(g, c.player, 1); } },
  magic: { kind: 'debuff', hint: 'debuff', text: '自分のモンスター1体のATKをこのターン0にし、相手のモンスター1体のATKをこのターン-200する。', can: (g, c) => own(g, c).length > 0 && foeWeak(g, c.player),
    resolve: (g, c) => { const l = own(g, c); const t = g.pick(c.player, 'sacrifice', 'ATKを0にする自分のモンスターを選択', l, { def: c.def, k: 'S' }); if (!t) return; if (g.atk(t) > 0) g.addMod(t, -g.atk(t), false); weakenFoe(g, c, c.def.n.down, false, 'S'); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：攻撃対象が自分のATK0のモンスターなら、その攻撃を無効にする。', cond: (g, c) => oppAtk(c) && !!c.ev.target && c.ev.target.owner === c.player && g.atk(c.ev.target) === 0, resolve: negate } });
/* ④ 不可能の証人 */
pdd({ id: 'pdwitness', name: '不可能の証人', atk: 50, n: { down: 150, tdown: 150 },
  monster: { kind: 'debuff', hint: 'debuff', text: '召喚時：相手の召喚体数が3体以上なら、相手のモンスター1体のATKをこのターン-150する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && nF(g, m.owner) >= 3 && foeWeak(g, m.owner) }, opt: true,
    resolve: (g, c) => { if (nF(g, c.player) >= 3) weakenFoe(g, c, c.def.n.down, false); } },
  magic: { kind: 'draw', text: '自分の場のモンスターが相手より少なければ、カードを1枚引く。', can: (g, c) => monLess(g, c.player) && canDraw(g, c.player), resolve: (g, c) => { if (monLess(g, c.player)) drawN(g, c.player, 1); } },
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：相手の召喚体数が自分を上回っていれば、その召喚体のATKを永続-150する。', cond: (g, c) => oppAtk(c) && c.ev.mon.onField && monLess(g, c.player), resolve: (g, c) => g.addMod(c.ev.mon, -c.def.n.tdown, true) } });
/* ⑤ 裏返しの聖女 */
pdd({ id: 'pdsaint', name: '裏返しの聖女', atk: 0, n: { heal: 150, down: 200 },
  monster: { kind: 'heal', text: '召喚時：自分のHPが相手より少なければ、自分のHPを150回復する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && hpLess(g, m.owner) }, opt: true, resolve: (g, c) => { if (hpLess(g, c.player)) g.heal(c.player, c.def.n.heal); } },
  magic: { kind: 'debuff', hint: 'debuff', text: '自分の場にATK0のモンスターがいれば、相手のモンスター1体のATKをこのターン-200する。', can: (g, c) => own(g, c).some((m) => g.atk(m) === 0) && foeWeak(g, c.player), resolve: (g, c) => { if (own(g, c).some((m) => g.atk(m) === 0)) weakenFoe(g, c, c.def.n.down, false, 'S'); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：自分のHPが相手より少なければ、その攻撃を無効にする。', cond: (g, c) => oppAtk(c) && hpLess(g, c.player), resolve: negate } });
/* ⑥ 矛盾の騎士 */
const knightOn = (g, m, ev) => ev.target && ((ev.attacker === m && g.atk(m) < g.atk(ev.target)) || (ev.target === m && ev.attacker.owner !== m.owner && g.atk(m) < g.atk(ev.attacker)));
pdd({ id: 'pdknight', name: '矛盾の騎士', atk: 150, n: { up: 150, own: 100, tdown: 200 },
  monster: { kind: 'buff', text: '戦闘するとき、自分のATKが戦闘相手のATKより低ければ、その戦闘の間だけこのカードのATK+150。(攻撃宣言時・攻撃されたとき)', on: { ATTACK: knightOn },
    resolve: (g, c) => { const m = c.mon; if (m.onField && knightOn(g, m, c.ev)) { m.bmod = (m.bmod || 0) + c.def.n.up; g.stat('pdKnight', c.player); } },
    atkDecl: (g, m, tgt) => ({ self: tgt && g.atk(m) < g.atk(tgt) ? m.def.n.up : 0, foe: 0 }) },
  magic: { kind: 'draw', text: '自分のモンスター1体のATKをこのターン-100し、カードを1枚引く。', can: (g, c) => own(g, c).length > 0 && canDraw(g, c.player), resolve: (g, c) => { if (lowerOwn(g, c, c.def.n.own)) drawN(g, c.player, 1); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：自分の召喚体数が相手より少なければ、攻撃モンスターのATKをこのターン-200する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField && monLess(g, c.player), resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tdown, false) } });
/* ⑦ 無限の階段 */
pdd({ id: 'pdstairs', name: '無限の階段', atk: 0, n: {},
  monster: { kind: 'search', hint: 'card', text: '召喚時：相手の手札が自分より2枚以上多ければ、デッキから矛盾する世界のカード1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.p[1 - m.owner].hand.length >= g.p[m.owner].hand.length + 2 && g.deckHas(m.owner, PD) }, opt: true,
    resolve: (g, c) => { if (g.p[1 - c.player].hand.length >= g.p[c.player].hand.length + 2 && g.deckHas(c.player, PD)) g.search(c.player, PD); } },
  magic: { kind: 'draw', text: '自分の場のモンスターが2体以下なら、カードを1枚引く。', can: (g, c) => own(g, c).length <= 2 && canDraw(g, c.player), resolve: (g, c) => { if (own(g, c).length <= 2) drawN(g, c.player, 1); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：自分の場のモンスターが1体以下なら、その攻撃を無効にする。', cond: (g, c) => oppAtk(c) && own(g, c).length <= 1, resolve: negate } });
/* ⑧ 存在しない王 */
pdd({ id: 'pdking', name: '存在しない王', atk: 100, n: { up: 150, down: 200 },
  monster: { kind: 'static', hint: 'buff', text: '自分の召喚体数が相手より少ない間、このカードのATK+150。', selfBonus: (g, m) => (!m.ctrl && monLess(g, m.owner) ? m.def.n.up : 0) },
  magic: { kind: 'removal', hint: 'debuff', text: '自分のモンスター1体を破壊し、相手のモンスター1体のATKをこのターン-200する。', can: (g, c) => own(g, c).length > 0 && foeWeak(g, c.player),
    resolve: (g, c) => { const t = g.pick(c.player, 'sacrifice', '破壊する自分のモンスターを選択', own(g, c), { def: c.def, k: 'S' }); if (!t || !g.destroy(t, 'effect')) return; weakenFoe(g, c, c.def.n.down, false, 'S'); } },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：相手の召喚体数が自分より多ければ、カードを1枚引く。', cond: (g, c) => c.ev.player === c.player && nF(g, c.player) > nO(g, c.player) && canDraw(g, c.player), resolve: (g, c) => { if (nF(g, c.player) > nO(g, c.player)) drawN(g, c.player, 1); } } });

/* ---- 矛盾する世界のエクストラ 3種(召喚専用) ---- */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const X = (th, n, o) => Object.assign({ theme: th, n, once: true, noReuse: true, atkCap: 450, exclusive: true, cap: 10 }, o || {});
const xdef = (th, o) => raw.push(Object.assign({ theme: th, magic: NO_MAGIC, trap: NO_TRAP }, o));
xdef('逆', { id: 'xpdlord', name: '逆理の支配者', atk: 150, pd: true, extra: X('逆', 2), n: { up: 150 },
  monster: { kind: 'static', hint: 'buff', text: '【合成: 矛盾する世界の下級2体】自分の召喚体数が相手より少ない間、このカードのATK+150。', selfBonus: (g, m) => (!m.ctrl && monLess(g, m.owner) ? m.def.n.up : 0) } });
xdef('逆', { id: 'xpdobserver', name: '不条理の観測者', atk: 200, pd: true, extra: X('逆', 2), n: { down: 200, gap: 3 },
  monster: { kind: 'debuff', hint: 'debuff', text: '【合成: 矛盾する世界の下級2体】【能力】自分ターンに1回、相手の手札が自分より3枚以上多いとき、相手のモンスター1体のATKをこのターン-200する。',
    ability: { label: '相手のモンスター1体のATKをこのターン-200', can: (g, m) => g.p[1 - m.owner].hand.length >= g.p[m.owner].hand.length + m.def.n.gap && foeWeak(g, m.owner),
      resolve: (g, m) => { if (g.p[1 - m.owner].hand.length >= g.p[m.owner].hand.length + m.def.n.gap) { weakenFoe(g, { player: m.owner, def: m.def }, m.def.n.down, false); g.stat('pdObs', m.owner); } } } } });
xdef('逆', { id: 'xpdcreator', name: '矛盾世界の創造主', atk: 250, pd: true, extra: X('逆', 3), n: { up: 150 },
  monster: { kind: 'removal', hint: 'kill', text: '【合成: 矛盾する世界の下級3体】自分のHP・手札枚数・召喚数のうち2項目以上が相手より少ない間、このカードのATK+150。\n【能力】3項目すべてが相手より少ないとき、自分ターンに1回、相手のモンスター1体を破壊する。',
    selfBonus: (g, m) => (!m.ctrl && less3(g, m.owner) >= 2 ? m.def.n.up : 0),
    ability: { label: '相手のモンスター1体を破壊する(HP・手札・召喚数が全て相手より少ないとき)', can: (g, m) => less3(g, m.owner) >= 3 && g.p[1 - m.owner].field.some((x) => !g.immune(x)),
      resolve: (g, m) => { if (less3(g, m.owner) >= 3 && destroyFoe(g, { player: m.owner, def: m.def }, 'M')) g.stat('pdCreate', m.owner); } } } });

/* ====================================================================== 閃: 一閃の剣豪 ====================================================================== */
const IK = (i) => i.def.theme === '閃' && !i.def.extra;
const ikd = (o) => def(Object.assign({ theme: '閃', ik: true }, o));
const firstN = (g, m) => (!m.ctrl && g.isFirst(m) ? m.def.n.first : 0);
const firstKill = (fn) => (g, m, v) => { if (m.inFirst) fn(g, m, v); };
const atkDown = (n) => (g, c) => g.addMod(c.ev.attacker, -n, false);
const trapDown = (txt) => ({ kind: 'debuff', trig: 'attack', text: txt, cond: (g, c) => oppAtk(c) && c.ev.attacker.onField });
const tBuff = (amt) => ({ kind: 'buff', hint: 'buff', text: `自分のモンスター1体のATKをこのターン+${amt}する。`, can: (g, c) => own(g, c).length > 0, resolve: (g, c) => buffOwn(g, c, amt, false) });
const tFoeDown = (amt) => ({ kind: 'debuff', hint: 'debuff', text: `相手のモンスター1体のATKをこのターン-${amt}する。`, can: (g, c) => foeWeak(g, c.player), resolve: (g, c) => weakenFoe(g, c, amt, false, 'S') });
const FT = '自分ターンの最初の攻撃';

/* ① 見習い剣士 */
ikd({ id: 'ikapprentice', name: '見習い剣士', atk: 100, n: { first: 150, buff: 100, tdown: 100 },
  monster: { kind: 'static', hint: 'buff', text: `${FT}のとき、このカードのATK+150。`, selfBonus: firstN },
  magic: tBuff(100), trap: Object.assign(trapDown('相手の攻撃宣言時：攻撃モンスターのATKをこのターン-100する。'), { resolve: atkDown(100) }) });
/* ② 居合の達人 */
ikd({ id: 'ikiai', name: '居合の達人', atk: 150, n: { first: 200, buff: 150, tdown: 150 },
  monster: { kind: 'static', hint: 'buff', text: `${FT}のとき、このカードのATK+200。`, selfBonus: firstN },
  magic: tBuff(150), trap: Object.assign(trapDown('相手の攻撃宣言時：攻撃モンスターのATKをこのターン-150する。'), { resolve: atkDown(150) }) });
/* ③ 抜刀の浪人 */
ikd({ id: 'ikronin', name: '抜刀の浪人', atk: 100, n: { down: 100, tdown: 100 },
  monster: { kind: 'draw', text: `${FT}で相手のモンスターを戦闘破壊したとき、カードを1枚引く。`, onKill: firstKill((g, m) => { if (canDraw(g, m.owner)) { drawN(g, m.owner, 1); g.stat('ikFx', m.owner); } }) },
  magic: tFoeDown(100), trap: Object.assign(trapDown('相手の攻撃宣言時：攻撃モンスターのATKをこのターン-100する。'), { resolve: atkDown(100) }) });
/* ④ 心眼の剣士 */
ikd({ id: 'ikinsight', name: '心眼の剣士', atk: 100, n: { down: 150, buff: 100, tdown: 150 },
  monster: { kind: 'debuff', text: `${FT}のとき、戦闘する相手のATKを、その戦闘の間だけ-150する。`, onFirst: (g, m, tgt) => { if (tgt && tgt.onField && !g.immune(tgt)) { tgt.bmod = (tgt.bmod || 0) - m.def.n.down; g.stat('ikFx', m.owner); } },
    atkDecl: (g, m, tgt) => ({ self: 0, foe: tgt && g.isFirst(m) ? m.def.n.down : 0 }) },
  magic: tBuff(100), trap: Object.assign(trapDown('相手の攻撃宣言時：攻撃モンスターのATKをこのターン-150する。'), { resolve: atkDown(150) }) });
/* ⑤ 静寂の師範 */
ikd({ id: 'ikmaster', name: '静寂の師範', atk: 50, n: { aura: 100 },
  monster: { kind: 'static', hint: 'buff', text: `自分の他のモンスターが${FT}をするとき、そのモンスターのATK+100。`, aura: (g, m, f) => (!m.ctrl && g.isFirst(m) ? f.def.n.aura : 0) },
  magic: { kind: 'search', hint: 'card', text: 'デッキから一閃の剣豪のカード1枚を手札に加える。', can: (g, c) => g.deckHas(c.player, IK), resolve: (g, c) => { if (g.deckHas(c.player, IK)) g.search(c.player, IK); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: (g, c) => oppAtk(c), resolve: negate } });
/* ⑥ 一刀の守護者 */
ikd({ id: 'ikguard', name: '一刀の守護者', atk: 150, n: { heal: 150, buff: 100, tdown: 150 },
  monster: { kind: 'heal', text: `${FT}で相手のモンスターを戦闘破壊したとき、自分のHPを150回復する。`, onKill: firstKill((g, m) => { g.heal(m.owner, m.def.n.heal); g.stat('ikFx', m.owner); }) },
  magic: tBuff(100), trap: Object.assign(trapDown('相手の攻撃宣言時：攻撃モンスターのATKをこのターン-150する。'), { resolve: atkDown(150) }) });
/* ⑦ 断空の剣士 */
ikd({ id: 'ikvoid', name: '断空の剣士', atk: 200, n: { down: 150 },
  monster: { kind: 'static', hint: 'guard', text: `${FT}の宣言時、相手は仕掛けを発動できない。`, static: { noTrapFirst: true } },
  magic: tFoeDown(150), trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: (g, c) => oppAtk(c), resolve: negate } });
/* ⑧ 無刀の老剣士 */
ikd({ id: 'ikmuto', name: '無刀の老剣士', atk: 0, n: { first: 300, buff: 150, tdown: 200 },
  monster: { kind: 'static', hint: 'buff', text: `${FT}のとき、このカードはATK300として戦闘する。(ふだんはATK0)`, selfBonus: firstN },
  magic: tBuff(150), trap: Object.assign(trapDown('相手の攻撃宣言時：攻撃モンスターのATKをこのターン-200する。'), { resolve: atkDown(200) }) });

/* ---- 一閃の剣豪のエクストラ 3種(召喚専用) ---- */
xdef('閃', { id: 'xikmeijin', name: '一閃の名人', atk: 200, ik: true, extra: X('閃', 2), n: { first: 150, burn: 100 },
  monster: { kind: 'burn', text: `【合成: 一閃の剣豪の下級2体】${FT}のとき、ATK+150。\nその攻撃で相手のモンスターを戦闘破壊したとき、相手に100ダメージ。`, selfBonus: firstN,
    onKill: firstKill((g, m) => { g.burn(1 - m.owner, m.def.n.burn); g.stat('ikFx', m.owner); }) } });
xdef('閃', { id: 'xiksei', name: '無双の剣聖', atk: 250, ik: true, extra: X('閃', 3), n: { first: 150 },
  monster: { kind: 'removal', text: `【合成: 一閃の剣豪の下級3体】${FT}のとき、ATK400として戦闘する。\nその攻撃で相手のモンスターを戦闘破壊したとき、相手のモンスター1体を追加で破壊する。`, selfBonus: firstN,
    onKill: firstKill((g, m, v) => { const l = g.p[1 - m.owner].field.filter((x) => !g.immune(x) && x !== v); if (!l.length) return; const t = g.pick(m.owner, 'kill', '追加で破壊する対象を選択', l, { def: m.def, k: 'M' }); if (t && g.destroy(t, 'effect')) g.stat('ikFx', m.owner); }) } });
xdef('閃', { id: 'xikshin', name: '終刀の剣神', atk: 300, ik: true, extra: X('閃', 3), n: { first: 100, heal: 200 },
  monster: { kind: 'heal', text: `【合成: 一閃の剣豪の下級3体】${FT}のとき、ATK400として戦闘する。\nその攻撃で相手のモンスターを戦闘破壊したとき、自分のHPを200回復する。`, selfBonus: firstN,
    onKill: firstKill((g, m) => { g.heal(m.owner, m.def.n.heal); g.stat('ikFx', m.owner); }) } });

/* ====================================================================== 墨: 墨影の妖 ====================================================================== */
const SM = (i) => !!i.def.sm && !i.def.extra;
const smd = (o) => def(Object.assign({ theme: '墨', sm: true }, o));
const smPool = (g, p) => (g.graveDenied(p) ? [] : g.p[p].grave.filter(SM));
const canTemp = (g, p) => smPool(g, p).length > 0 && g.canSummon(p) && !g.graveLimited(p);
const okSalv = (g, p) => smPool(g, p).length > 0 && !g.graveLimited(p);
const fromGrave = (g, m, ev) => ev.mon === m && ev.from === 'grave';
/* 墓地の妖怪下級1体を一時蘇生: 自分ターン終了時に破壊(既存の自壊)。蘇生した召喚体にだけ smTemp を付ける */
const tempRevive = (g, p, src) => {
  if (!g.canSummon(p) || g.graveLimited(p)) return null; const l = U(smPool(g, p)); if (!l.length) return null;
  const t = g.pick(p, 'card', '一時蘇生する妖怪を選択', l, src); const inst = t && g.p[p].grave.find((i) => i.id === t.id && SM(i)); if (!inst) return null;
  const m = g.reviveInst(p, inst); if (!m) return null;
  m.smTemp = true; m.sdTurn = g.active === p ? g.turn : g.turn + 1; g.stat('smRev', p); g.logOn && g.L(`${inst.def.name}を一時蘇生(自分ターン終了時に破壊)`); return m;
};
const salvageSm = (g, p, src) => { const l = U(smPool(g, p)); if (!l.length || g.graveLimited(p)) return false; const t = g.pick(p, 'card', '回収する妖怪を選択', l, src); const inst = t && g.p[p].grave.find((i) => i.id === t.id && SM(i)); return !!(inst && g.salvageInst(p, inst)); };
const rv = (fn) => (g, c) => { g.stat('smFx', c.player); fn(g, c); };
const milled = (n) => (g, c) => { g.milled(c.player, n); };
const mMill = (n) => ({ kind: 'selfmill', text: `自分の山札の上から${n}枚を墓地へ送る。`, can: (g, c) => g.p[c.player].deck.length > n + 3, resolve: milled(n) });
const mRevive = { kind: 'revive', hint: 'card', text: '自分の墓地の墨影の妖の下級1体を一時蘇生する。(自分ターン終了時に破壊される)', can: (g, c) => canTemp(g, c.player), resolve: (g, c) => { tempRevive(g, c.player, { def: c.def, k: 'S' }); } };
const tSalv = (txt) => ({ kind: 'revive', hint: 'card', trig: 'destroyed', text: txt, cond: (g, c) => c.ev.player === c.player && okSalv(g, c.player), resolve: (g, c) => { salvageSm(g, c.player, { def: c.def, k: 'T' }); } });

/* ① 墨狐 */
smd({ id: 'smfox', name: '墨狐', atk: 100, n: { down: 150 },
  monster: { kind: 'debuff', hint: 'debuff', text: '墓地から蘇生されたとき：相手のモンスター1体のATKをこのターン-150する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => fromGrave(g, m, ev) && foeWeak(g, m.owner) }, opt: true, resolve: rv((g, c) => weakenFoe(g, c, c.def.n.down, false)) },
  magic: mMill(1), trap: tSalv('自分のモンスターが破壊されたとき：自分の墓地の墨影の妖の下級1枚を手札に加える。') });
/* ② 影法師 */
smd({ id: 'smshade', name: '影法師', atk: 50, n: {},
  monster: { kind: 'draw', text: '墓地から蘇生されたとき：カードを1枚引く。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => fromGrave(g, m, ev) && canDraw(g, m.owner) }, opt: true, resolve: rv((g, c) => drawN(g, c.player, 1)) },
  magic: mRevive, trap: tSalv('自分のモンスターが破壊されたとき：自分の墓地の墨影の妖の下級1枚を手札に加える。') });
/* ③ 墨鬼 */
smd({ id: 'smoni', name: '墨鬼', atk: 200, n: { up: 100, down: 100, tdown: 150 },
  monster: { kind: 'buff', text: '墓地から蘇生されたとき：このカードのATKをこのターン+100する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => fromGrave(g, m, ev) }, opt: true, resolve: rv((g, c) => g.addMod(c.mon, c.def.n.up, false)) },
  magic: tFoeDown(100), trap: Object.assign(trapDown('相手の攻撃宣言時：攻撃モンスターのATKをこのターン-150する。'), { resolve: atkDown(150) }) });
/* ④ 霧女 */
smd({ id: 'smmist', name: '霧女', atk: 50, n: { down: 200 },
  monster: { kind: 'debuff', hint: 'debuff', text: '墓地から蘇生されたとき：相手のモンスター1体のATKをこのターン-200する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => fromGrave(g, m, ev) && foeWeak(g, m.owner) }, opt: true, resolve: rv((g, c) => weakenFoe(g, c, c.def.n.down, false)) },
  magic: mMill(1), trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: (g, c) => oppAtk(c), resolve: negate } });
/* ⑤ 墨蛇 */
smd({ id: 'smsnake', name: '墨蛇', atk: 100, n: { burn: 100 },
  monster: { kind: 'burn', text: '墓地から蘇生されたとき：相手に100ダメージ。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => fromGrave(g, m, ev) }, opt: true, resolve: rv((g, c) => g.burn(opp(c), c.def.n.burn)) },
  magic: mRevive, trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが自壊したとき(一時蘇生のターン終了時の破壊など)：カードを1枚引く。', cond: (g, c) => c.ev.player === c.player && c.ev.reason === 'self' && canDraw(g, c.player), resolve: (g, c) => drawN(g, c.player, 1) } });
/* ⑥ 黒羽天狗 */
smd({ id: 'smtengu', name: '黒羽天狗', atk: 150, n: { up: 150, tdown: 150 },
  monster: { kind: 'buff', text: '墓地から蘇生されたとき：このカードのATKをこのターン+150する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => fromGrave(g, m, ev) }, opt: true, resolve: rv((g, c) => g.addMod(c.mon, c.def.n.up, false)) },
  magic: { kind: 'revive', hint: 'card', text: '自分の墓地の墨影の妖の下級1枚を手札に加える。', can: (g, c) => okSalv(g, c.player), resolve: (g, c) => { salvageSm(g, c.player, { def: c.def, k: 'S' }); } },
  trap: Object.assign(trapDown('相手の攻撃宣言時：攻撃モンスターのATKをこのターン-150する。'), { resolve: atkDown(150) }) });
/* ⑦ 墨の巫女 */
smd({ id: 'smmiko', name: '墨の巫女', atk: 0, n: {},
  monster: { kind: 'revive', hint: 'card', text: '召喚時：自分の墓地の墨影の妖の下級1体を一時蘇生する。(自分ターン終了時に破壊される)(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && canTemp(g, m.owner) }, opt: true, resolve: (g, c) => { tempRevive(g, c.player, { def: c.def, k: 'M' }); } },
  magic: mMill(2), trap: tSalv('自分のモンスターが破壊されたとき：自分の墓地の墨影の妖の下級1枚を手札に加える。') });
/* ⑧ 消えかけの妖 */
smd({ id: 'smfade', name: '消えかけの妖', atk: 100, n: { down: 100 },
  monster: { kind: 'revive', hint: 'card', text: '墓地から蘇生されたとき：自分の墓地の墨影の妖の下級1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => fromGrave(g, m, ev) && okSalv(g, m.owner) }, opt: true, resolve: rv((g, c) => { salvageSm(g, c.player, { def: c.def, k: 'M' }); }) },
  magic: mRevive, trap: { kind: 'debuff', hint: 'debuff', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：相手のモンスター1体のATKをこのターン-100する。', cond: (g, c) => c.ev.player === c.player && foeWeak(g, c.player), resolve: (g, c) => { weakenFoe(g, c, c.def.n.down, false, 'T'); } } });

/* ---- 墨影の妖のエクストラ 3種(召喚専用) ---- */
const smAb = (label, mark) => ({ label, can: (g, m) => canTemp(g, m.owner),
  resolve: (g, m) => { const r = tempRevive(g, m.owner, { def: m.def, k: 'M' }); if (r && mark) r.onKillX = (gg, k) => { if (k.onField) { gg.burn(1 - k.owner, m.def.n.burn); gg.stat('smGod', k.owner); } }; } });
xdef('墨', { id: 'xsmtengu', name: '墨界の大天狗', atk: 200, sm: true, extra: X('墨', 2), n: {},
  monster: { kind: 'revive', hint: 'card', text: '【合成: 墨影の妖の下級2体】合成召喚したとき、自分の墓地の墨影の妖の下級1体を一時蘇生する。(蘇生した妖怪は自分ターン終了時に破壊される)',
    on: { SUMMON: (g, m, ev) => fuse(g, m, ev) && canTemp(g, m.owner) }, resolve: (g, c) => { tempRevive(g, c.player, { def: c.def, k: 'M' }); } } });
xdef('墨', { id: 'xsmking', name: '百鬼の墨王', atk: 300, sm: true, extra: X('墨', 3), n: {},
  monster: { kind: 'revive', text: '【合成: 墨影の妖の下級3体】【能力】自分ターンに1回、自分の墓地の墨影の妖の下級1体を一時蘇生する。(蘇生した妖怪は自分ターン終了時に破壊される)',
    ability: smAb('墓地の妖怪1体を一時蘇生', false) } });
xdef('墨', { id: 'xsmgod', name: '墨喰いの妖神', atk: 350, sm: true, extra: X('墨', 3), n: { burn: 100 },
  monster: { kind: 'revive', text: '【合成: 墨影の妖の下級3体】【能力】自分ターンに1回、自分の墓地の墨影の妖の下級1体を一時蘇生する。その妖怪が戦闘で相手のモンスターを破壊したとき、相手に100ダメージ。(蘇生した妖怪は自分ターン終了時に破壊される)',
    ability: smAb('墓地の妖怪1体を一時蘇生(戦闘破壊で相手に100ダメージ)', true) } });

W3.TRI_DEFS = raw;
W3.PD_MAIN = raw.filter((d) => d.pd && !d.extra).map((d) => d.id); W3.PD_EXTRA = raw.filter((d) => d.pd && d.extra).map((d) => d.id);
W3.IK_MAIN = raw.filter((d) => d.ik && !d.extra).map((d) => d.id); W3.IK_EXTRA = raw.filter((d) => d.ik && d.extra).map((d) => d.id);
W3.SM_MAIN = raw.filter((d) => d.sm && !d.extra).map((d) => d.id); W3.SM_EXTRA = raw.filter((d) => d.sm && d.extra).map((d) => d.id);
})();
