/* 零墓の戒律 (ゼログレイブ) (v3.4 試作): 「墓地に何も存在しないとき、彼らは完全である。」
 * 自分の墓地が0枚のとき(完全無垢)に強く、1枚でもカードが墓地へ送られると(戒律破綻)大きく弱くなる、尖ったデッキ。下級10種 + エクストラ3種。
 * 勝率の調整はしない(弱くても難しくてもよい)。新しいエンジン処理は、効果耐性の自己条件(monster.selfImmune)だけ。
 *
 * 【完全無垢の判定】自分の墓地の枚数が0枚(g.p[自分].grave.length === 0)。専用の記録・ゲージはなく、いつでも墓地の枚数を直接見る。
 *   ・ATKの上昇は selfBonus(いつも計算し直す)。墓地が増えれば下がり、0枚に戻れば自動で戻る。
 *   ・効果の条件は、「発動時」(誘発型は条件確認時と解決時)に判定する。処理の途中で条件を失った場合は、その時点で判定し直す。
 * 【裁定】
 *   ・呪文: 発動すると、解決が終わるまで手札でも墓地でもない場所(解決中)にあり、解決後に墓地へ行く。だから、墓地0枚で使えば、効果は無垢のまま働き、
 *     そのあと呪文自身が墓地へ落ちて戒律破綻になる。「呪文で墓地を空にしても、呪文自身が落ちて1枚になる」ので、浄化は召喚時の効果で行うのが確実。
 *   ・仕掛け: 発動・解決の間は無垢のまま。解決後に墓地へ送られて破綻する。伏せているだけでは破綻しない。
 *   ・合成召喚: 素材は通常の墓地移動(コスト)で墓地へ送られる(効果破壊ではない)。合成先は墓地が空になるまでは基本ATKのまま。
 *   ・召喚の破壊(戦闘・効果)も、墓地へ送られる。
 *   ・浄化: 「墓地のカードをデッキの下へ戻す」(自分で選ぶ)。戻すのは墓地の下級・呪文・仕掛けだった札(エクストラの札は戻せない=エクストラは墓地に残る)。
 *     浄化は1ターンに合計2回まで('zgpur')。浄化カード自身は、使い終わると墓地へ行く(召喚体の浄化役は場に残るので落ちない)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const ZG = (i) => !!i.def.zg && !i.def.extra;
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '零', zg: true }, o));
const graveN = (g, p) => g.p[p].grave.length;
const pure = (g, p) => g.p[p].grave.length === 0;                       // 完全無垢
const selfSummon = (g, m, ev) => ev.mon === m;
const fuse = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const pureM = (g, m) => !m.ctrl && pure(g, m.owner);                    // 場の召喚 m が無垢か(支配されていない自分の墓地)
W3.ZG_PURE = pure;
/* 浄化: 自分の墓地のカード(エクストラの札を除く)を n 枚まで、デッキの下へ戻す(戻す札は自分で選ぶ)。戻した枚数を返す。1ターン合計2回まで */
const PURCAP = 2;
const purifiable = (g, p) => (g.graveDenied(p) ? [] : g.p[p].grave.filter((i) => !i.def.extra));
const canPurify = (g, p) => g.limitUsed(p, 'zgpur') < PURCAP && purifiable(g, p).length > 0;
const purify = (g, p, n) => {
  if (!canPurify(g, p)) return 0; g.limitInc(p, 'zgpur'); let done = 0; const before = graveN(g, p);
  for (let k = 0; k < n; k++) { const l = purifiable(g, p); if (!l.length) break; const t = g.pick(p, 'card', '墓地からデッキの下に戻す札を選択', U(l)); const inst = l.find((i) => i.id === t.id) || t; g.move(inst, 'deck'); done++; g.stat('zgPurCard', p); }
  g.stat('zgPur', p); if (before > 0 && graveN(g, p) === 0) g.stat('zgRestore', p);
  g.logOn && g.L(`${g.nm(p)}：墓地の札${done}枚をデッキの下へ戻した(墓地${graveN(g, p)}枚)`); return done;
};
const buffOne = (g, c, amt, perm) => { const l = own(g, c); if (!l.length) return; const t = g.pick(c.player, 'buff', 'ATKを上げる対象を選択', l, { def: c.def, k: 'M' }); if (t) g.addMod(t, amt, !!perm); };
const killOne = (g, c, maxAtk) => { const l = foe(g, c).filter((m) => maxAtk == null || g.atk(m) <= maxAtk); if (!l.length) return false; const t = g.pick(c.player, 'debuff', '破壊する対象を選択', l, { def: c.def, k: 'M' }); if (t && g.destroy(t, 'effect')) { g.stat('zgKill', c.player); return true; } return false; };
const bonus = (key) => (g, m) => (pureM(g, m) ? m.def.n[key] : 0);

/* ① 無垢の騎士 */
def({ id: 'zgknight', name: '無垢の騎士', atk: 50, n: { up: 200, buff: 100, tdown: 100 },
  monster: { kind: 'grow', text: '自分の墓地が0枚のとき、このカードのATK+200。(墓地が1枚でもあれば、ATK50に戻る)', selfBonus: bonus('up') },
  magic: { kind: 'buff', hint: 'buff', text: '自分の墓地が0枚なら、自分のモンスター1体のATKをこのターン+100する。', can: (g, c) => pure(g, c.player) && own(g, c).length > 0, resolve: (g, c) => { if (pure(g, c.player)) buffOne(g, c, c.def.n.buff, false); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tdown, false) } });

/* ② 聖域の司祭 */
def({ id: 'zgpriest', name: '聖域の司祭', atk: 0, n: {},
  monster: { kind: 'draw', text: '召喚時：自分の墓地が0枚なら、カードを1枚引く。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && pure(g, m.owner) && g.p[m.owner].deck.length > 0 }, opt: true, resolve: (g, c) => { if (pure(g, c.player)) g.draw(c.player, 1); } },
  magic: { kind: 'draw', text: '自分の墓地が0枚なら、カードを1枚引く。', can: (g, c) => pure(g, c.player) && g.p[c.player].deck.length > 0, resolve: (g, c) => { if (pure(g, c.player)) g.draw(c.player, 1); } },
  trap: { kind: 'draw', trig: 'attack', text: '相手の攻撃宣言時：自分の墓地が0枚なら、カードを1枚引く。', cond: (g, c) => oppAtk(c) && pure(g, c.player) && g.p[c.player].deck.length > 0, resolve: (g, c) => { if (pure(g, c.player)) g.draw(c.player, 1); } } });

/* ③ 白光の守護者 */
def({ id: 'zgguard', name: '白光の守護者', atk: 100, n: {},
  monster: { kind: 'static', hint: 'guard', text: '自分の墓地が0枚のとき、このカードは相手の効果では破壊されない。(墓地が1枚でもあれば、耐性は働かない)', selfImmune: (g, m) => pureM(g, m) },
  magic: { kind: 'guard', hint: 'guard', text: '自分の墓地が0枚なら、自分のモンスター1体を、このターン効果の対象にならない(効果で破壊されない)状態にする。', can: (g, c) => pure(g, c.player) && own(g, c).length > 0, resolve: (g, c) => { if (!pure(g, c.player)) return; const l = own(g, c); const t = l.length ? g.pick(c.player, 'guard', '守る対象を選択', l, { def: c.def, k: 'M' }) : null; if (t) t.protectUntil = g.turn; } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：自分の墓地が0枚なら、その攻撃を無効にする。', cond: (g, c) => oppAtk(c) && pure(g, c.player), resolve: (g, c) => { if (pure(g, c.player)) c.ev.negated = true; } } });

/* ④ 無罪の審判者 */
def({ id: 'zgjudge', name: '無罪の審判者', atk: 50, n: { smax: 150, tmax: 200 },
  monster: { kind: 'removal', hint: 'debuff', text: '召喚時：自分の墓地が0枚なら、相手のモンスター1体を破壊する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && pure(g, m.owner) && g.p[1 - m.owner].field.length > 0 }, opt: true, target: (g, c) => foe(g, c), resolve: (g, c) => { if (pure(g, c.player)) g.destroy(c.target, 'effect'); } },
  magic: { kind: 'removal', hint: 'debuff', text: '自分の墓地が0枚なら、相手のATK150以下のモンスター1体を破壊する。', can: (g, c) => pure(g, c.player) && foe(g, c).some((m) => g.atk(m) <= c.def.n.smax), target: (g, c) => foe(g, c).filter((m) => g.atk(m) <= c.def.n.smax), resolve: (g, c) => { if (pure(g, c.player)) g.destroy(c.target, 'effect'); } },
  trap: { kind: 'destroy', trig: 'summon', text: '相手の召喚時：自分の墓地が0枚なら、そのATK200以下の召喚体を破壊する。', cond: (g, c) => oppAtk(c) && pure(g, c.player) && c.ev.mon.onField && g.atk(c.ev.mon) <= c.def.n.tmax, resolve: (g, c) => { if (pure(g, c.player)) g.destroy(c.ev.mon, 'effect'); } } });

/* ⑤ 白銀の修道女 */
def({ id: 'zgnun', name: '白銀の修道女', atk: 0, n: { buff: 100, sbuff: 150, tbuff: 150 },
  monster: { kind: 'buff', hint: 'buff', text: '召喚時：自分の墓地が0枚なら、自分の他のモンスター1体のATKを永続+100する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && pure(g, m.owner) && g.p[m.owner].field.length > 1 }, opt: true, resolve: (g, c) => { if (!pure(g, c.player)) return; const l = own(g, c).filter((m) => m !== c.mon); const t = l.length ? g.pick(c.player, 'buff', 'ATKを上げる対象を選択', l, { def: c.def, k: 'M' }) : null; if (t) g.addMod(t, c.def.n.buff, true); } },
  magic: { kind: 'buff', hint: 'buff', text: '自分の墓地が0枚なら、自分のモンスター1体のATKをこのターン+150する。', can: (g, c) => pure(g, c.player) && own(g, c).length > 0, resolve: (g, c) => { if (pure(g, c.player)) buffOne(g, c, c.def.n.sbuff, false); } },
  trap: { kind: 'buff', trig: 'attack', text: '相手の攻撃宣言時：自分の墓地が0枚なら、攻撃されるモンスターのATKをこのターン+150する。', cond: (g, c) => oppAtk(c) && pure(g, c.player) && !!c.ev.target && c.ev.target.onField, resolve: (g, c) => { if (pure(g, c.player) && c.ev.target && c.ev.target.onField) g.addMod(c.ev.target, c.def.n.tbuff, false); } } });

/* ⑥ 純白の伝令 */
def({ id: 'zgherald', name: '純白の伝令', atk: 50, n: {},
  monster: { kind: 'search', text: '召喚時：自分の墓地が0枚なら、デッキから零墓の戒律の下級1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && pure(g, m.owner) && g.deckCands(m.owner, ZG).length > 0 }, opt: true, resolve: (g, c) => { if (pure(g, c.player)) g.search(c.player, ZG); } },
  magic: { kind: 'search', text: '自分の墓地が0枚なら、デッキから零墓の戒律の下級1枚を手札に加える。', can: (g, c) => pure(g, c.player) && g.deckCands(c.player, ZG).length > 0, resolve: (g, c) => { if (pure(g, c.player)) g.search(c.player, ZG); } },
  trap: { kind: 'search', trig: 'summon', text: '相手の召喚時：自分の墓地が0枚なら、デッキから零墓の戒律の下級1枚を手札に加える。', cond: (g, c) => oppAtk(c) && pure(g, c.player) && g.deckCands(c.player, ZG).length > 0, resolve: (g, c) => { if (pure(g, c.player)) g.search(c.player, ZG); } } });

/* ⑦ 浄化の聖女: 墓地が1枚以上のときだけ使える、例外の復旧役 */
def({ id: 'zgsaint', name: '浄化の聖女', atk: 0, n: { k: 2 },
  monster: { kind: 'purify', text: '召喚時：自分の墓地が1枚以上なら、自分の墓地のカードを最大2枚、デッキの下に戻す。(浄化は1ターンに合計2回まで。エクストラの札は戻せない)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && canPurify(g, m.owner) }, opt: true, resolve: (g, c) => { purify(g, c.player, c.def.n.k); } },
  magic: { kind: 'purify', text: '自分の墓地が1枚以上なら、自分の墓地のカードを最大2枚、デッキの下に戻す。(この呪文自身は使用後に墓地へ行く)', can: (g, c) => canPurify(g, c.player), resolve: (g, c) => { purify(g, c.player, c.def.n.k); } },
  trap: { kind: 'purify', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の墓地のカードを最大2枚、デッキの下に戻す。', cond: (g, c) => c.ev.player === c.player && canPurify(g, c.player), resolve: (g, c) => { purify(g, c.player, c.def.n.k); } } });

/* ⑧ 戒律の番人 */
def({ id: 'zgwarden', name: '戒律の番人', atk: 100, n: { up: 100 },
  monster: { kind: 'grow', text: '自分の墓地が0枚のとき、このカードのATK+100。(墓地が1枚でもあれば、ATK100に戻る)', selfBonus: bonus('up') },
  magic: { kind: 'purify', text: '自分の墓地が1枚以上なら、自分の墓地のカード1枚をデッキの下に戻す。', can: (g, c) => canPurify(g, c.player), resolve: (g, c) => { purify(g, c.player, 1); } },
  trap: { kind: 'purify', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の墓地のカード1枚をデッキの下に戻す。', cond: (g, c) => c.ev.player === c.player && canPurify(g, c.player), resolve: (g, c) => { purify(g, c.player, 1); } } });

/* ⑨ 失墜の司祭: 破綻からの最低限の復旧役 */
def({ id: 'zgfallen', name: '失墜の司祭', atk: 50, n: { tdown: 100 },
  monster: { kind: 'purify', text: '召喚時：自分の墓地が1枚以上なら、自分の墓地のカード1枚をデッキの下に戻す。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && canPurify(g, m.owner) }, opt: true, resolve: (g, c) => { purify(g, c.player, 1); } },
  magic: { kind: 'purify', text: '自分の墓地が1枚以上なら、自分の墓地のカード1枚をデッキの下に戻す。', can: (g, c) => canPurify(g, c.player), resolve: (g, c) => { purify(g, c.player, 1); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tdown, false) } });

/* ⑩ 無垢の執行者 */
def({ id: 'zgexec', name: '無垢の執行者', atk: 100, n: { up: 150, buff: 150, tdown: 150 },
  monster: { kind: 'grow', text: '自分の墓地が0枚のとき、このカードのATK+150。(墓地が1枚でもあれば、ATK100に戻る)', selfBonus: bonus('up') },
  magic: { kind: 'buff', hint: 'buff', text: '自分の墓地が0枚なら、自分のモンスター1体のATKをこのターン+150する。', can: (g, c) => pure(g, c.player) && own(g, c).length > 0, resolve: (g, c) => { if (pure(g, c.player)) buffOne(g, c, c.def.n.buff, false); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：自分の墓地が0枚なら、攻撃してきたモンスターのATKをこのターン-150する。', cond: (g, c) => oppAtk(c) && pure(g, c.player) && c.ev.attacker.onField, resolve: (g, c) => { if (pure(g, c.player)) g.addMod(c.ev.attacker, -c.def.n.tdown, false); } } });

/* ===== エクストラ 3種(召喚専用) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '零', zg: true, magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (n, o) => Object.assign({ theme: '零', n, once: true, noReuse: true, atkCap: 450, exclusive: true, cap: 10 }, o || {});

xdef({ id: 'xzgqueen', name: '無垢の女王', atk: 100, extra: X(2), n: { up: 250 },
  monster: { kind: 'grow', text: '【合成: 零墓の戒律の下級2体】自分の墓地が0枚のとき、このカードのATK+250。(合成の素材が墓地へ行くので、浄化するまでは基本ATK)', selfBonus: bonus('up') } });
xdef({ id: 'xzgjudge', name: '白光の大審判', atk: 150, extra: X(3), n: { up: 200 },
  monster: { kind: 'removal', hint: 'debuff', text: '【合成: 零墓の戒律の下級3体】自分の墓地が0枚のとき、このカードのATK+200。\n【能力】自分ターンに1回、自分の墓地が0枚なら、相手のモンスター1体を破壊する。', selfBonus: bonus('up'),
    ability: { label: '墓地0枚なら、相手のモンスター1体を破壊', can: (g, m) => pureM(g, m) && g.p[1 - m.owner].field.length > 0, resolve: (g, m) => { if (!pureM(g, m)) return; const l = g.p[1 - m.owner].field; const t = g.pick(m.owner, 'debuff', '破壊する対象を選択', l, { def: m.def, k: 'M' }); if (t && g.destroy(t, 'effect')) g.stat('zgKill', m.owner); } } } });
xdef({ id: 'xzgking', name: '完全無垢の聖王', atk: 100, extra: X(3), n: { up: 300 },
  monster: { kind: 'grow', text: '【合成: 零墓の戒律の下級3体】自分の墓地が0枚のとき、このカードのATK+300、さらに相手の効果では破壊されない。(墓地が1枚でもあれば、ATK100のまま)', selfBonus: bonus('up'), selfImmune: (g, m) => pureM(g, m) } });

xdef({ id: 'xzgreset', name: '白紙の転生者', atk: 100, extra: X(3), n: { k: 5, up: 200 },
  monster: { kind: 'purify', text: '【合成: 零墓の戒律の下級3体】合成召喚時：自分の墓地のカード(エクストラの札を除く)をランダムに最大5枚、デッキの下に戻す。(素材も墓地へ行くので、5枚以内なら墓地が空になる)\n自分の墓地が0枚のとき、このカードのATK+200。', selfBonus: bonus('up'),
    on: { SUMMON: (g, m, ev) => fuse(g, m, ev) && g.p[m.owner].grave.some((i) => !i.def.extra) }, resolve: (g, c) => { const p = c.player; let n = 0; for (let k = 0; k < c.def.n.k; k++) { const l = purifiable(g, p); if (!l.length) break; const inst = l[Math.floor(g.rng() * l.length)]; g.move(inst, 'deck'); n++; g.stat('zgPurCard', p); } g.stat('zgPur', p); if (graveN(g, p) === 0) g.stat('zgRestore', p); g.logOn && g.L(`${g.nm(p)}：墓地のカード${n}枚をランダムにデッキの下へ戻した(墓地${graveN(g, p)}枚)`); } } });

/* ===== v3.9k 汎用2種 + トークン + 同名4体のエクストラ(零墓の戒律に入る。汎用札なので他のデッキにも入れられる) =====
 * 巻き戻しの書庫番: 墓地のカード2枚(エクストラを除く)を選んでデッキの下へ戻し、1枚引く。墓地が2枚ないと使えない(汎用で、そのままでは弱い)。浄化の回数制限('zgpur')は使わない。
 * 影呼びの見習い: 「無垢の影」(ATK0・効果なし・墓地へ行かない)を2体場に出す。場の空きが足りなければ空いている数だけ。
 * 無垢の大軍勢(エクストラ): 同名のモンスター4体(無垢の影4体でもよい)を素材に。素材が影なら墓地へ行かず、無垢のまま出せる。 */
const gen = (o) => raw.push(Object.assign({ theme: '汎' }, o));
const rwList = (g, p) => (g.graveDenied(p) ? [] : g.p[p].grave.filter((i) => !i.def.extra));
const rwOk = (g, p) => rwList(g, p).length >= 2 && g.p[p].deck.length >= 0;
const rewind = (g, p, src) => {
  if (!rwOk(g, p)) return 0; let n = 0;
  for (let k = 0; k < 2; k++) { const l = rwList(g, p); if (!l.length) break; const t = g.pick(p, 'card', `墓地からデッキの下に戻す札を選択(${k + 1}/2)`, U(l), src); const inst = l.find((i) => i.id === t.id) || t; g.move(inst, 'deck'); n++; }
  g.stat('gcRewind', p); g.draw(p, 1); g.logOn && g.L(`${g.nm(p)}：墓地の札${n}枚をデッキの下へ戻して1枚引いた(墓地${graveN(g, p)}枚)`); return n;
};
const mkShadows = (g, p, n) => { let k = 0; for (; k < n; k++) { if (!g.canSummon(p)) break; const m = g.summon(p, g.mk('zgtoken', p), 'special'); if (!m) break; } if (k) g.stat('gcShadow', p, k); return k; };
const RW = '自分の墓地のカード2枚をデッキの下に戻し、カードを1枚引く。(墓地が2枚ないと使えない)';
const SH = '「無垢の影」(ATK0・効果なし)を2体場に出す。(場の空きが足りなければ、空いている数だけ)';
gen({ id: 'gcrewind', name: '巻き戻しの書庫番', atk: 50, n: {},
  monster: { kind: 'draw', hint: 'card', text: '召喚時：' + RW + '(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && rwOk(g, m.owner) }, opt: true, resolve: (g, c) => { rewind(g, c.player, { def: c.def, k: 'M' }); } },
  magic: { kind: 'draw', hint: 'card', text: RW, can: (g, c) => rwOk(g, c.player), resolve: (g, c) => { rewind(g, c.player, { def: c.def, k: 'S' }); } },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：' + RW, cond: (g, c) => c.ev.player === c.player && rwOk(g, c.player), resolve: (g, c) => { rewind(g, c.player, { def: c.def, k: 'T' }); } } });
gen({ id: 'gctoken', name: '影呼びの見習い', atk: 0, n: {},
  monster: { kind: 'util', hint: 'card', text: '召喚時：' + SH + '(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.canSummon(m.owner) }, opt: true, resolve: (g, c) => { mkShadows(g, c.player, 2); } },
  magic: { kind: 'util', text: SH, can: (g, c) => g.canSummon(c.player), resolve: (g, c) => { mkShadows(g, c.player, 2); } },
  trap: { kind: 'util', trig: 'attack', text: '相手の攻撃宣言時：' + SH, cond: (g, c) => oppAtk(c) && g.canSummon(c.player), resolve: (g, c) => { mkShadows(g, c.player, 2); } } });
/* v3.19 単独カード: 墓地から自力で戻ってくる札(零墓の戒律に1枚だけ入れてある。どのカテゴリにも属さない「無所属」) */
raw.push({ id: 'gravereturner', name: '墓所の帰還者', theme: '無', atk: 300, n: {},
  monster: { kind: 'grave', text: '【墓地召喚】このカードが墓地にあるとき、自分の準備フェイズに発動できる。自分の墓地のほかのカード5枚を除外し、このカードを場に召喚する。(1ターンに1度)', graveSummon: { n: 5 } },
  magic: { kind: 'none', text: '(このカードに呪文の効果はない)', can: () => false, resolve: () => {} },
  trap: { kind: 'none', trig: 'summon', text: '(このカードに仕掛けの効果はない)', cond: () => false, resolve: () => {} } });
/* v3.20 単独カード: 墓地を食って一時的に強くなる札(零墓の戒律に2枚入れてある。どのカテゴリにも属さない「無所属」)
 * 起動能力(準備フェイズ・1ターンに1回): 自分の墓地のカード1枚(自分で選ぶ)を除外する。そのカードのATK分(最大+100)、このターンだけこのカードのATKを上げる。 */
const gfCands = (g, p) => (g.graveDenied(p) ? [] : g.p[p].grave.filter((i) => (i.def.atk || 0) > 0));
raw.push({ id: 'gravefeeder', name: '墓喰らいの徘徊者', theme: '無', atk: 150, n: { cap: 100 },
  monster: { kind: 'grave', text: '【墓喰い】自分の準備フェイズに1度、自分の墓地のカード1枚を除外して発動できる。除外したカードのATK分(最大+100)、このカードのATKをこのターンだけ上げる。',
    ability: { cost: 0, label: '墓地のカード1枚を除外し、そのATK分(最大+100)このターンATKアップ', can: (g, m) => gfCands(g, m.owner).length > 0,
      resolve: (g, m) => { const l = gfCands(g, m.owner); if (!l.length) return; const t = g.pick(m.owner, 'card', '除外する墓地のカードを選択', U(l), { def: m.def, k: 'M' }); const inst = l.find((i) => i.id === t.id) || l[0];
        const up = Math.min(inst.def.atk || 0, m.def.n.cap); g.banishInst(inst); if (m.onField) { g.addMod(m, up, false); g.stat('gfEat', m.owner, up); } } } },
  magic: { kind: 'none', text: '(このカードに呪文の効果はない)', can: () => false, resolve: () => {} },
  trap: { kind: 'none', trig: 'summon', text: '(このカードに仕掛けの効果はない)', cond: () => false, resolve: () => {} } });
raw.push({ id: 'zgtoken', name: '無垢の影', theme: '零', atk: 0, token: true, n: {},
  monster: { kind: 'none', text: '効果なし。ATK0。場を離れると消える(墓地へ行かない)。' },
  magic: { kind: 'util', text: '(使用不可)', can: () => false, resolve: () => {} },
  trap: { kind: 'x', trig: 'attack', text: '(使用不可)', cond: () => false, resolve: () => {} } });
xdef({ id: 'xzgarmy', name: '無垢の大軍勢', atk: 200, zg: true, extra: X(4, { same: true, zgt: true, atkCap: 600 }), n: { up: 300 },
  monster: { kind: 'removal', hint: 'debuff', text: '【合成: 同名のモンスター4体】合成召喚時：相手のモンスター1体を破壊する。\n自分の墓地が0枚のとき、このカードのATK+300。(素材が「無垢の影」なら墓地へ行かない)', selfBonus: bonus('up'),
    on: { SUMMON: (g, m, ev) => fuse(g, m, ev) && g.p[1 - m.owner].field.length > 0 }, resolve: (g, c) => { killOne(g, c, null); } } });

W3.ZEROGRAVE_DEFS = raw; W3.ZEROGRAVE_MAIN = raw.filter((d) => !d.extra && !d.token).map((d) => d.id); W3.ZEROGRAVE_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
