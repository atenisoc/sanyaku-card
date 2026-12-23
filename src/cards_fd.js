/* 未来の前借り (フューチャーデット) (v3.9 試作): 「明日の力を、今日すべて使い切る。」
 * 自分のデッキか墓地のカードを「除外」して効果を使い、除外が増えるほど召喚体が強くなる短期決戦デッキ。山札を燃料にするので、尽きる前に勝負を決める。
 *
 * 【ATK】メイン召喚体は基本ATK0。ATKは「自分の除外ゾーンのカード枚数×10(最大400)」。専用カウンターは作らず、除外ゾーン(g.p[p].banish)の現在枚数を、
 *   動的ATK(monster.selfBonus)で直接数える。除外カードが戻ることはないので、枚数が減ることはない(減っても自動で再計算される)。相手の除外は数えない。
 * 【除外コスト】効果を使うために払う。払えないときは発動できない(空振りしない)。
 *   BD(n) デッキ上からn枚を、上から順に表向き除外する。選べない。除外したカードは、回収・蘇生の対象にならない(除外ゾーンから戻る仕組みは作らない)。
 *   BG(n) 自分の墓地からn枚を選んで除外する。BGK(n)は、除外したあとも、回収・蘇生できる下級が墓地に残る選び方だけを認める(蘇生対象と除外コストが同じカードにならない)。
 * 【山札切れ】新しい敗北ルールは作らない。既存の「ターン開始に引けなければ敗北」のまま。山札0枚でも、次のターン開始までは行動できる。
 *   召喚時に自動で発動する効果のうち、山札を除外するものは、山札が4枚以下のときは発動しない(事故防止)。呪文・仕掛けは自分で選ぶので制限なし(COMは山札残量を見て選ぶ)。
 * 【回収は1ターンに2枚まで】墓地の下級を手札に戻す効果(回収)は、合計で1ターンに2枚まで。無限回収コンボは作れない。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const oppAtk = (c) => c.ev.player !== c.player;
const FDC = (i) => !!i.def.fd, FDL = (i) => !!i.def.fd && !i.def.extra;   // テーマのカード / テーマの下級
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '借', fd: true }, o));
const gravePool = (g, p, f) => (g.graveDenied(p) ? [] : g.p[p].grave.filter(f || (() => true)));
const BAN = (g, p) => g.p[p].banish.length;
W3.fdBanish = BAN;
const FLOOR = 4;   // 召喚時に自動で発動する「デッキ除外」は、山札がこの枚数以下なら発動しない

/* ---- 除外コスト ---- */
const BD = (n, auto) => ({ dn: n, can: (g, p) => g.p[p].deck.length >= n && (!auto || g.p[p].deck.length > FLOOR),
  pay: (g, p) => { if (g.p[p].deck.length < n) return false; g.banishTop(p, n, '未来の前借り'); g.stat('fdDeck', p, n); return true; } });
const pickGrave = (g, p, l, label) => { const t = g.pick(p, 'banishOwn', label, U(l)); return t && g.p[p].grave.find((i) => i.id === t.id && l.includes(i)); };
const BG = (n) => ({ can: (g, p, x) => gravePool(g, p).length >= n, pay: (g, p) => {
  if (gravePool(g, p).length < n) return false;
  for (let k = 0; k < n; k++) { const l = gravePool(g, p); const inst = l.length ? pickGrave(g, p, l, '除外する墓地のカードを選択') : null; if (!inst) return false; g.banishInst(inst); }
  g.stat('fdGrave', p, n); return true; } });
/* 除外したあとも、墓地に下級が1枚以上残るように選ぶ(蘇生・回収の対象と、コストが同じカードにならない) */
const BGK = (n) => ({ can: (g, p) => gravePool(g, p, FDL).length >= 1 && gravePool(g, p).length >= n + 1, pay: (g, p) => {
  if (!(gravePool(g, p, FDL).length >= 1 && gravePool(g, p).length >= n + 1)) return false;
  for (let k = 0; k < n; k++) {
    const keep = (i) => gravePool(g, p, FDL).filter((x) => x !== i).length >= 1;
    const l = gravePool(g, p).filter(keep); const inst = l.length ? pickGrave(g, p, l, '除外する墓地のカードを選択') : null; if (!inst || !keep(inst)) return false; g.banishInst(inst); }
  g.stat('fdGrave', p, n); return true; } });
const canAll = (cs, g, p, x) => cs.every((c) => c.can(g, p, x));
const payAll = (cs, g, p, x) => { for (const c of cs) if (!c.pay(g, p, x)) return false; return true; };
const ready = (s, g, p, x) => canAll(s.costs, g, p, x) && (!s.ok || s.ok(g, p, x));

/* ---- 利益の部品 ---- */
const foeOk = (g, p) => g.p[1 - p].field.some((m) => !g.immune(m));
const foeAtkOk = (g, p) => g.p[1 - p].field.some((m) => !g.immune(m) && g.atk(m) > 0);
const weaken = (g, p, d, amt, perm) => { const l = g.p[1 - p].field.filter((m) => !g.immune(m) && g.atk(m) > 0); if (!l.length) return; const t = g.pick(p, 'debuff', '弱体化する対象を選択', l, { def: d, k: 'M' }); if (t) g.addMod(t, -amt, !!perm); };
const killFoe = (g, p, d) => { const l = g.p[1 - p].field.filter((m) => !g.immune(m)); if (!l.length) return; const t = g.pick(p, 'kill', '破壊する対象を選択', l, { def: d, k: 'M' }); if (t && g.destroy(t, 'effect')) g.stat('fdKill', p); };
const drawN = (g, p, n) => { const k = Math.min(n, g.p[p].deck.length); if (k > 0) { g.draw(p, k); g.stat('fdDraw', p, k); } };
const salvLeft = (g, p) => g.limitUsed(p, 'fdSalv') < 2;
const okDraw = (n) => (g, p) => g.p[p].deck.length >= n;   // コストの分は別に確かめる。引ける枚数が残っているときだけ
const okSalv = (g, p) => gravePool(g, p, FDL).length > 0 && !g.graveLimited(p) && salvLeft(g, p);
const okRev = (g, p) => gravePool(g, p, FDL).length > 0 && g.canSummon(p) && !g.graveLimited(p);
const okRec = (g, p) => g.canSummon(p) && g.deckHas(p, FDL);
const salvage = (g, p) => { if (!salvLeft(g, p)) return; const l = U(gravePool(g, p, FDL)); if (!l.length) return; const t = g.pick(p, 'card', '回収するテーマ下級を選択', l); if (t && g.salvageInst(p, g.p[p].grave.find((i) => i.id === t.id))) { g.limitInc(p, 'fdSalv'); g.stat('fdSalv', p); } };
const revive = (g, p) => { if (g.revive(p, FDL)) g.stat('fdRev', p); };
const recruit = (g, p) => { if (!g.deckHas(p, FDL)) return; g.recruit(p, FDL); g.stat('fdRec', p); };
const discardOne = (g, p) => { const l = U(g.p[p].hand); if (!l.length) return; const t = g.pick(p, 'discard', '捨てるカードを選択', l); const inst = t && g.p[p].hand.find((i) => i.id === t.id); if (inst) { g.move(inst, 'grave'); g.logOn && g.L(`${g.nm(p)}：${inst.def.name}を捨てた`); } };
const A = (f) => (g, c) => f(g, c.player);   // (g, プレイヤー)の部品を、効果の(g, c)の形にする
const negate = (g, c) => { c.ev.negated = true; };
const whenAtk = (g, c) => oppAtk(c) && c.ev.attacker.onField;
const selfBonus = (g, m) => Math.min(400, g.p[m.owner].banish.length * 10);
const ATKTXT = '【除外参照】このカードのATKは、自分の除外ゾーンのカード枚数×10になる。(最大400)\n';

/* ---- 3用途の組み立て(costs=払う除外コスト) ---- */
const mkM = (s) => ({ kind: s.kind, hint: s.hint, text: ATKTXT + s.text, opt: true, selfBonus,
  on: { SUMMON: (g, m, ev) => ev.mon === m && ready(s, g, m.owner, { mon: m }) },
  resolve: (g, c) => { if (!ready(s, g, c.player, { mon: c.mon }) || !payAll(s.costs, g, c.player, { mon: c.mon })) return; s.act(g, c); } });
const mkS = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, can: (g, c) => ready(s, g, c.player, { src: c.src }),
  resolve: (g, c) => { if (!ready(s, g, c.player, {}) || !payAll(s.costs, g, c.player, {})) return; s.act(g, c); } });
const mkT = (s) => ({ kind: s.kind, trig: s.trig, text: s.text, cond: (g, c) => s.when(g, c) && ready(s, g, c.player, {}),
  resolve: (g, c) => { if (!ready(s, g, c.player, {}) || !payAll(s.costs, g, c.player, {})) return; s.act(g, c); } });
const low = (o) => def(Object.assign({ atk: 0, n: {} }, o));
const ownDeckN = (x) => x;   // 読みやすさのための印

/* ① 未来の探索者: ドローは控えめ(山札を1枚燃やして1枚引く) */
low({ id: 'fdscout', name: '未来の探索者',
  monster: mkM({ kind: 'draw', costs: [BD(1, true)], ok: (g, p) => g.p[p].deck.length >= 2, text: '召喚時：デッキの上から1枚を除外し、カードを1枚引く。(同名1ターン1度)', act: (g, c) => drawN(g, c.player, 1) }),
  magic: mkS({ kind: 'draw', costs: [BD(1)], ok: (g, p) => g.p[p].deck.length >= 2, text: 'デッキの上から1枚を除外し、カードを1枚引く。', act: (g, c) => drawN(g, c.player, 1) }),
  trap: mkT({ kind: 'draw', trig: 'summon', costs: [BG(1)], when: (g, c) => oppAtk(c) && c.ev.mon.onField, ok: (g, p) => g.p[p].deck.length >= 1, text: '相手の召喚時：自分の墓地のカード1枚を除外し、カードを1枚引く。', act: (g, c) => drawN(g, c.player, 1) }) });
/* ② 消失の召集者: 山札を2枚燃やして、デッキの下級を呼ぶ */
low({ id: 'fdsummoner', name: '消失の召集者',
  monster: mkM({ kind: 'search', hint: 'card', costs: [BD(2, true)], ok: okRec, text: '召喚時：デッキの上から2枚を除外し、デッキからテーマ下級1体を場に出す。(同名1ターン1度)', act: A(recruit) }),
  magic: mkS({ kind: 'search', hint: 'card', costs: [BD(2)], ok: okRec, text: 'デッキの上から2枚を除外し、デッキからテーマ下級1体を場に出す。', act: A(recruit) }),
  trap: mkT({ kind: 'revive', trig: 'destroyed', costs: [BGK(1)], when: (g, c) => c.ev.player === c.player, ok: okSalv, text: '自分の召喚体が破壊されたとき：自分の墓地のカード1枚を除外し、墓地のテーマ下級1枚を手札に加える。', act: A(salvage) }) });
/* ③ 灰燼の再生者: 墓地を燃やして蘇生 */
low({ id: 'fdreviver', name: '灰燼の再生者',
  monster: mkM({ kind: 'revive', costs: [BGK(1)], ok: okRev, text: '召喚時：自分の墓地のカード1枚を除外し、墓地の別のテーマ下級1体を場に出す。(同名1ターン1度)', act: A(revive) }),
  magic: mkS({ kind: 'revive', costs: [BGK(2)], ok: okRev, text: '自分の墓地のカード2枚を除外し、墓地の別のテーマ下級1体を場に出す。', act: A(revive) }),
  trap: mkT({ kind: 'revive', trig: 'destroyed', costs: [BGK(1)], when: (g, c) => c.ev.player === c.player, ok: okSalv, text: '自分の召喚体が破壊されたとき：自分の墓地のカード1枚を除外し、墓地のテーマ下級1枚を手札に加える。', act: A(salvage) }) });
/* ④ 命運の交換人: 手札の入れ替え(ドローではない) */
low({ id: 'fdtrader', name: '命運の交換人',
  monster: mkM({ kind: 'draw', costs: [BD(1, true)], ok: (g, p) => g.p[p].deck.length >= 2 && g.p[p].hand.length >= 1, text: '召喚時：デッキの上から1枚を除外し、手札1枚を捨てて、カードを1枚引く。(同名1ターン1度)', act: (g, c) => { discardOne(g, c.player); drawN(g, c.player, 1); } }),
  magic: mkS({ kind: 'draw', costs: [BD(1)], ok: (g, p) => g.p[p].deck.length >= 2, text: 'デッキの上から1枚を除外し、カードを1枚引く。その後、手札1枚を捨てる。', act: (g, c) => { drawN(g, c.player, 1); discardOne(g, c.player); } }),
  trap: mkT({ kind: 'draw', trig: 'activate', costs: [BG(1)], when: (g, c) => c.link.kind === 'magic' && c.link.owner !== c.player, ok: (g, p) => g.p[p].deck.length >= 1, text: '相手が呪文を発動したとき：自分の墓地のカード1枚を除外し、カードを1枚引いて、手札1枚を捨てる。', act: (g, c) => { drawN(g, c.player, 1); discardOne(g, c.player); } }) });
/* ⑤ 断絶の守護者 */
const guardAlly = (g, c) => { const l = g.p[c.player].field.filter((m) => !m.ctrl); if (!l.length) return; const t = g.pick(c.player, 'buff', '守る味方を選択', l, { def: c.def, k: 'M' }); if (t) { t.guard = (t.guard || 0) + 1; g.stat('fdGuard', c.player); } };
const buffAlly = (g, c) => { const l = g.p[c.player].field.filter((m) => !m.ctrl); if (!l.length) return; const t = g.pick(c.player, 'buff', '強化する味方を選択', l, { def: c.def, k: 'M' }); if (t) g.addMod(t, 100, false); };
low({ id: 'fdguard', name: '断絶の守護者',
  monster: mkM({ kind: 'buff', hint: 'buff', costs: [BG(1)], ok: (g, p) => g.p[p].field.length >= 2, text: '召喚時：自分の墓地のカード1枚を除外し、自分のモンスター1体に、効果で破壊されない耐性(1回)を与える。(同名1ターン1度)', act: guardAlly }),
  magic: mkS({ kind: 'buff', hint: 'buff', costs: [BD(1)], ok: (g, p) => g.p[p].field.length >= 1, text: 'デッキの上から1枚を除外し、自分のモンスター1体のATKをこのターン+100する。', act: buffAlly }),
  trap: mkT({ kind: 'negateAttack', trig: 'attack', costs: [BG(1)], when: whenAtk, text: '相手の攻撃宣言時：自分の墓地のカード1枚を除外し、その攻撃を無効にする。', act: negate }) });
/* ⑥ 焚書の魔術師 */
low({ id: 'fdburner', name: '焚書の魔術師',
  monster: mkM({ kind: 'debuff', hint: 'debuff', costs: [BD(2, true)], ok: foeAtkOk, text: '召喚時：デッキの上から2枚を除外し、相手のモンスター1体のATKをこのターン-200する。(同名1ターン1度)', act: (g, c) => weaken(g, c.player, c.def, 200, false) }),
  magic: mkS({ kind: 'debuff', hint: 'debuff', costs: [BD(1)], ok: foeAtkOk, text: 'デッキの上から1枚を除外し、相手のモンスター1体のATKをこのターン-150する。', act: (g, c) => weaken(g, c.player, c.def, 150, false) }),
  trap: mkT({ kind: 'debuff', trig: 'attack', costs: [BG(1)], when: whenAtk, text: '相手の攻撃宣言時：自分の墓地のカード1枚を除外し、攻撃してきたモンスターのATKをこのターン-150する。', act: (g, c) => g.addMod(c.ev.attacker, -150, false) }) });
/* ⑦ 消失の執行人 */
low({ id: 'fdexecutor', name: '消失の執行人',
  monster: mkM({ kind: 'removal', hint: 'kill', costs: [BG(2)], ok: foeOk, text: '召喚時：自分の墓地のカード2枚を除外し、相手のモンスター1体を破壊する。(同名1ターン1度)', act: (g, c) => killFoe(g, c.player, c.def) }),
  magic: mkS({ kind: 'removal', hint: 'kill', costs: [BD(2)], ok: foeOk, text: 'デッキの上から2枚を除外し、相手のモンスター1体を破壊する。', act: (g, c) => killFoe(g, c.player, c.def) }),
  trap: mkT({ kind: 'removal', trig: 'summon', costs: [BG(2)], when: (g, c) => oppAtk(c) && c.ev.mon.onField && !g.immune(c.ev.mon), text: '相手の召喚時：自分の墓地のカード2枚を除外し、その召喚体を破壊する。', act: (g, c) => { if (g.destroy(c.ev.mon, 'effect')) g.stat('fdKill', c.player); } }) });
/* ⑧ 終焉の案内人 */
low({ id: 'fdguide', name: '終焉の案内人',
  monster: mkM({ kind: 'revive', hint: 'card', costs: [BD(1, true)], ok: okSalv, text: '召喚時：デッキの上から1枚を除外し、自分の墓地のテーマ下級1枚を手札に加える。(同名1ターン1度)', act: A(salvage) }),
  magic: mkS({ kind: 'revive', hint: 'card', costs: [BGK(2)], ok: okSalv, text: '自分の墓地のカード2枚を除外し、墓地の別のテーマ下級1枚を手札に加える。', act: A(salvage) }),
  trap: mkT({ kind: 'revive', trig: 'destroyed', costs: [BGK(1)], when: (g, c) => c.ev.player === c.player, ok: okSalv, text: '自分の召喚体が破壊されたとき：自分の墓地のカード1枚を除外し、墓地のテーマ下級1枚を手札に加える。', act: A(salvage) }) });

/* ===== エクストラ4種(召喚専用)。素材はテーマ下級。ATKは除外枚数で段階的に上がる(動的ATK) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '借', fd: true, magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (n) => ({ theme: '借', n, once: true, noReuse: true, atkCap: 400, exclusive: true, cap: 10 });
const fuseOn = (cond) => (g, m, ev) => ev.mon === m && ev.from === 'extra' && cond(g, m);
const steps = (base, th) => (g, m) => { const b = BAN(g, m.owner); let a = 0; for (const [n, up] of th) if (b >= n) a = up; return a; };   // th=[[除外枚数, 加算]]を昇順で
xdef({ id: 'xfdmech', name: '消費の機兵', atk: 150, extra: X(2), n: {},
  monster: { kind: 'static', hint: 'grow', text: '【合成: 未来の前借りの下級2体】自分の除外ゾーンが5枚以上ならATK250、10枚以上ならATK300になる。', selfBonus: steps(150, [[5, 100], [10, 150]]) } });
xdef({ id: 'xfdking', name: '焼却の騎士王', atk: 200, extra: X(2), n: {},
  monster: { kind: 'removal', hint: 'kill', text: '【合成: 未来の前借りの下級2体】自分の除外ゾーンが10枚以上ならATK300になる。\n【焼却】自分ターンに1回、デッキの上から2枚を除外して、相手の召喚体1体を破壊する。(山札が3枚以下のときは使えない)', selfBonus: steps(200, [[10, 100]]),
    ability: { label: '【焼却】デッキ上2枚を除外して、相手の召喚体1体を破壊', can: (g, m) => g.p[m.owner].deck.length > 2 && foeOk(g, m.owner), resolve: (g, m) => { if (!BD(2).pay(g, m.owner, {})) return; g.stat('fdBurn', m.owner); killFoe(g, m.owner, m.def); } } } });
xdef({ id: 'xfdqueen', name: '消失の女王', atk: 250, extra: X(3), n: { down: 150 },
  monster: { kind: 'debuff', text: '【合成: 未来の前借りの下級3体】自分の除外ゾーンが10枚以上ならATK300、15枚以上ならATK350になる。\n合成召喚時、自分の除外ゾーンが15枚以上なら、相手の召喚体全てのATKをこのターン-150する。', selfBonus: steps(250, [[10, 50], [15, 100]]),
    on: { SUMMON: fuseOn((g, m) => BAN(g, m.owner) >= 15) }, resolve: (g, c) => { g.stat('fdAwake', c.player); for (const x of g.p[1 - c.player].field.slice()) if (!g.immune(x)) g.addMod(x, -c.def.n.down, false); } } });
xdef({ id: 'xfdcreditor', name: '終焉の債権者', atk: 300, extra: X(3), n: { dmg: 100 },
  monster: { kind: 'burn', text: '【合成: 未来の前借りの下級3体】自分の除外ゾーンが15枚以上ならATK400になる。\n合成召喚時、自分の除外ゾーンが15枚以上なら、相手に100ダメージを与える。', selfBonus: steps(300, [[15, 100]]),
    on: { SUMMON: fuseOn((g, m) => BAN(g, m.owner) >= 15) }, resolve: (g, c) => { g.stat('fdAwake', c.player); g.burn(1 - c.player, c.def.n.dmg); } } });

/* ===== 汎用の「除外参照」4種(テーマ外のデッキでも使える。自分では除外を増やさない) ===== */
const gdef = (o) => raw.push(Object.assign({ theme: '汎', fdref: true, n: {} }, o));
const gm = (kind, text, min, act, hint) => ({ kind, hint, text, opt: true, on: { SUMMON: (g, m, ev) => ev.mon === m && BAN(g, m.owner) >= min }, resolve: (g, c) => { if (BAN(g, c.player) >= min) act(g, c); } });
const gs = (kind, text, min, act, ok, hint) => ({ kind, hint, text, can: (g, c) => BAN(g, c.player) >= min && (!ok || ok(g, c.player)), resolve: (g, c) => { if (BAN(g, c.player) >= min) act(g, c); } });
const gt = (kind, trig, text, min, when, act) => ({ kind, trig, text, cond: (g, c) => BAN(g, c.player) >= min && when(g, c), resolve: (g, c) => { if (BAN(g, c.player) >= min) act(g, c); } });
gdef({ id: 'fdobserver', name: '虚無の観測者', atk: 50,
  monster: gm('draw', '召喚時：自分の除外ゾーンが10枚以上なら、カードを1枚引く。(同名1ターン1度)', 10, (g, c) => { if (g.p[c.player].deck.length) g.draw(c.player, 1); }),
  magic: gs('heal', '自分の除外ゾーンが10枚以上なら、自分のHPを100回復する。', 10, (g, c) => g.heal(c.player, 100)),
  trap: gt('debuff', 'attack', '相手の攻撃宣言時：自分の除外ゾーンが10枚以上なら、攻撃してきたモンスターのATKをこのターン-100する。', 10, whenAtk, (g, c) => g.addMod(c.ev.attacker, -100, false)) });
gdef({ id: 'fdrecorder', name: '消失の記録者', atk: 100,
  monster: gm('debuff', '召喚時：自分の除外ゾーンが8枚以上なら、相手のモンスター1体のATKをこのターン-150する。(同名1ターン1度)', 8, (g, c) => weaken(g, c.player, c.def, 150, false), 'debuff'),
  magic: gs('debuff', '自分の除外ゾーンが8枚以上なら、相手のモンスター1体のATKをこのターン-150する。', 8, (g, c) => weaken(g, c.player, c.def, 150, false), foeAtkOk, 'debuff'),
  trap: gt('debuff', 'attack', '相手の攻撃宣言時：自分の除外ゾーンが8枚以上なら、攻撃してきたモンスターのATKをこのターン-150する。', 8, whenAtk, (g, c) => g.addMod(c.ev.attacker, -150, false)) });
gdef({ id: 'fdbarrier', name: '虚空の隔壁', atk: 100,
  monster: gm('buff', '召喚時：自分の除外ゾーンが10枚以上なら、自分のモンスター1体に、効果で破壊されない耐性(1回)を与える。(同名1ターン1度)', 10, guardAlly, 'buff'),
  magic: gs('buff', '自分の除外ゾーンが10枚以上なら、自分のモンスター1体のATKをこのターン+100する。', 10, buffAlly, (g, p) => g.p[p].field.length >= 1, 'buff'),
  trap: gt('negateAttack', 'attack', '相手の攻撃宣言時：自分の除外ゾーンが10枚以上なら、その攻撃を無効にする。', 10, whenAtk, negate) });
gdef({ id: 'fdblank', name: '空白の執行者', atk: 150,
  monster: gm('removal', '召喚時：自分の除外ゾーンが15枚以上なら、相手のモンスター1体を破壊する。(同名1ターン1度)', 15, (g, c) => killFoe(g, c.player, c.def), 'kill'),
  magic: gs('debuff', '自分の除外ゾーンが15枚以上なら、相手のモンスター1体のATKをこのターン-200する。', 15, (g, c) => weaken(g, c.player, c.def, 200, false), foeAtkOk, 'debuff'),
  trap: gt('removal', 'attack', '相手の攻撃宣言時：自分の除外ゾーンが15枚以上なら、攻撃してきたモンスターを破壊する。', 15, (g, c) => whenAtk(g, c) && !g.immune(c.ev.attacker), (g, c) => { g.destroy(c.ev.attacker, 'effect'); }) });

W3.FD_DEFS = raw; W3.FD_MAIN = raw.filter((d) => !d.extra && d.fd && d.theme === '借').map((d) => d.id); W3.FD_EXTRA = raw.filter((d) => d.extra).map((d) => d.id); W3.FD_GEN = raw.filter((d) => d.fdref).map((d) => d.id);
})();
