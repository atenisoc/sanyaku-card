/* 並行世界の調停者(ワールド・バランサー) v3.38(プレビュー試作): Ｓ・Ｕに触れてしまった者たち。
 * 墓地を「この世界」、除外を「もう一つの世界」と見立て、両方の重さをつり合わせているあいだだけ、この世界に形を保っていられる。
 * 【均衡】: 自分の墓地と除外ゾーンの枚数が同じで、どちらも1枚以上あること。条件が付くのは召喚の効果だけ。
 * エクストラ「並行世界の調停者」: 【均衡】かつ両方5枚以上で合成。合成召喚時、相手の墓地と除外の枚数をつり合わせる(多い方から差の分を相手の山札の下へ)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const ownBroken = (g, c) => c.ev.player === c.player;
const raw = [];
const def = (o) => raw.push(Object.assign({ theme: '均', wb: true, n: {} }, o));
const WB = (i) => !!i.def.wb && !i.def.extra;
const GN = (g, p) => g.p[p].grave.length, BN = (g, p) => g.p[p].banish.length;
const bal = (g, p) => { const a = GN(g, p), b = BN(g, p); return a === b && a >= 1; };
W3.WB_BAL = bal;
const BAL = '【均衡】';
const sumBal = (g, m, ev) => ev.mon === m && bal(g, m.owner);
const pickFoe = (g, c, k, label, f) => { const l = foe(g, c).filter(f || (() => true)); return l.length ? g.pick(c.player, 'debuff', label || '対象を選択', l, { def: c.def, k }) : null; };
const pickOwn = (g, c, k, label, f) => { const l = own(g, c).filter(f || (() => true)); return l.length ? g.pick(c.player, 'buff', label || '対象を選択', l, { def: c.def, k }) : null; };
const draw1 = (g, p) => { if (g.p[p].deck.length) g.draw(p, 1); };
const note = (g, p, s) => { g.logOn && g.L(`${g.nm(p)}：${s}　(墓地${GN(g, p)}・除外${BN(g, p)}${bal(g, p) ? '　均衡' : ''})`); };
/* 墓地の札1枚を除外 */
const g2b = (g, p, src) => { if (g.graveDenied(p)) return false; const l = U(g.p[p].grave); if (!l.length) return false; const t = l.length === 1 ? l[0] : g.pick(p, 'card', '除外する墓地の札を選択', l, src); const i = t && g.p[p].grave.find((x) => x.id === t.id); if (!i) return false; g.banishInst(i); g.stat('wbMove', p); note(g, p, `${i.def.name}をもう一つの世界へ`); return true; };
/* 除外の札1枚を墓地へ */
const b2g = (g, p, src) => { const l = U(g.p[p].banish); if (!l.length) return false; const t = l.length === 1 ? l[0] : g.pick(p, 'card', '墓地へ戻す除外の札を選択', l, src); const i = t && g.p[p].banish.find((x) => x.id === t.id); if (!i) return false; g.move(i, 'grave'); g.stat('wbMove', p); note(g, p, `${i.def.name}をこの世界へ`); return true; };
/* 山札の上から1枚を墓地、1枚を除外 */
const topBoth = (g, p) => { if (g.p[p].deck.length) g.milled(p, 1); if (g.p[p].deck.length) g.banishTop(p, 1, '二つの世界へ'); note(g, p, '山札を二つの世界へ'); };
/* 少ない方へ、山札の上からn枚(固定)を送る */
const tilt = (g, p, n) => { const d = GN(g, p) - BN(g, p); const k = d === 0 ? 0 : Math.min(n, g.p[p].deck.length); if (k <= 0) return 0; if (d > 0) g.banishTop(p, k, '秤を傾ける'); else g.milled(p, k); g.stat('wbTilt', p); note(g, p, `秤を傾けた(${k}枚)`); return k; };
/* 呪文・仕掛け用: 山札の上からn枚(固定)を、少ない方へ送る。この札自身が解決後に墓地へ行く分も数える */
const EQ_N = 2;
const eqSelf = (g, p, n) => { const d = GN(g, p) + 1 - BN(g, p); const k = d === 0 ? 0 : Math.min(n, g.p[p].deck.length); if (k <= 0) return 0; if (d > 0) g.banishTop(p, k, '天秤をつり合わせる'); else g.milled(p, k); g.stat('wbEq', p); note(g, p, `天秤をつり合わせた(${k}枚)`); return k; };
const EQT = '山札の上から' + EQ_N + '枚を、自分の墓地と除外のうち少ない方へ送る。(このカードが墓地へ行く1枚も数えて比べる)';
const eqMagic = () => ({ kind: 'util', wbeq: true, text: EQT, can: (g, c) => g.p[c.player].deck.length > 0 && GN(g, c.player) + 1 !== BN(g, c.player), resolve: (g, c) => { eqSelf(g, c.player, EQ_N); } });
const negAtk = (g, c) => oppAtk(c) && c.ev.attacker.onField;
const oppSum = (g, c) => oppAtk(c) && c.ev.mon.onField;
const dn = (g, c, n) => { if (c.ev.mon.onField) g.addMod(c.ev.mon, -n, false); };
const NM = '\n(【均衡】= 自分の墓地と除外の枚数が同じで、どちらも1枚以上)';

/* 墓地のカードn枚を除外して払う(既存の「未来の前借り」「嘆きの小亡霊」と同じ形)。払えたら true */
const canPay = (g, p, n) => !g.graveDenied(p) && g.p[p].grave.length >= n;
const pay = (g, p, n, src) => { if (!canPay(g, p, n)) return false; for (let k = 0; k < n; k++) { const l = U(g.p[p].grave); const t = l.length === 1 ? l[0] : g.pick(p, 'card', `除外する墓地の札を選択(あと${n - k}枚)`, l, src); const i = (t && g.p[p].grave.find((x) => x.id === t.id)) || g.p[p].grave[0]; g.banishInst(i); } g.stat('wbPay', p, n); note(g, p, `墓地の${n}枚を、もう一つの世界へ差し出した`); return true; };
const C1 = '自分の墓地のカード1枚を除外し、', C2 = '自分の墓地のカード2枚を除外し、';
/* 呪文(コスト付き): wbd = [墓地の増減, 除外の増減](この呪文が墓地へ行く1枚も含む) */
const cS = (n, kind, text, can, act, hint) => ({ kind, hint, wbd: [1 - n, n], text: (n === 1 ? C1 : C2) + text, can: (g, c) => canPay(g, c.player, n) && (!can || can(g, c)), resolve: (g, c) => { if (pay(g, c.player, n, { def: c.def, k: 'S' })) act(g, c); } });
const cT = (n, kind, trig, text, cond, act, hint) => ({ kind, trig, hint, text: text[0] + (n === 1 ? C1 : C2) + text[1], cond: (g, c) => cond(g, c) && canPay(g, c.player, n), resolve: (g, c) => { if (pay(g, c.player, n, { def: c.def, k: 'T' })) act(g, c); } });
const hasFoe = (g, c) => foe(g, c).length > 0, hasOwn = (g, c) => own(g, c).length > 0, hasDeck = (g, c) => g.p[c.player].deck.length > 0;

def({ id: 'wbapp', name: '天秤の見習い', atk: 150,
  monster: { kind: 'draw', text: '召喚時：' + BAL + 'なら、カードを1枚引く。', on: { SUMMON: sumBal }, opt: true, resolve: (g, c) => draw1(g, c.player) },
  magic: cS(1, 'draw', 'カードを1枚引く。', hasDeck, (g, c) => draw1(g, c.player)),
  trap: cT(1, 'debuff', 'summon', ['相手の召喚時：', 'その召喚体のATKをこのターン-200する。'], oppSum, (g, c) => dn(g, c, 200)) });
def({ id: 'wbscribe', name: '境界の書記', atk: 100,
  monster: { kind: 'search', text: '召喚時：' + BAL + 'なら、デッキから調停者の下級1枚を手札に加える。', on: { SUMMON: (g, m, ev) => sumBal(g, m, ev) && g.deckHas(m.owner, WB) }, opt: true, resolve: (g, c) => { g.search(c.player, WB); } },
  magic: { kind: 'draw', wbd: [1, 1], text: '山札の上から1枚を除外し、カードを1枚引く。', can: (g, c) => g.p[c.player].deck.length > 1, resolve: (g, c) => { g.banishTop(c.player, 1, '境界の書記'); draw1(g, c.player); note(g, c.player, '境界を書き写した'); } },
  trap: cT(1, 'draw', 'destroyed', ['自分のモンスターが破壊されたとき：', 'カードを1枚引く。'], (g, c) => ownBroken(g, c) && g.p[c.player].deck.length > 0, (g, c) => draw1(g, c.player)) });
def({ id: 'wbgate', name: '二つの世界の門番', atk: 200,
  monster: { kind: 'debuff', hint: 'debuff', text: '召喚時：' + BAL + 'なら、相手のモンスター1体のATKを永続-150する。', on: { SUMMON: (g, m, ev) => sumBal(g, m, ev) && g.p[1 - m.owner].field.length > 0 }, opt: true, resolve: (g, c) => { const t = pickFoe(g, c, 'M', 'ATKを下げる対象'); if (t) g.addMod(t, -150, true); } },
  magic: cS(1, 'debuff', '相手のモンスター1体のATKをこのターン-150する。', hasFoe, (g, c) => { const t = pickFoe(g, c, 'S', 'ATKを下げる対象'); if (t) g.addMod(t, -150, false); }, 'debuff'),
  trap: cT(1, 'negate', 'attack', ['相手の攻撃宣言時：', 'その攻撃を無効にする。'], negAtk, (g, c) => { c.ev.negated = true; }) });
def({ id: 'wbobs', name: '揺らぐ観測者', atk: 50,
  monster: { kind: 'static', hint: 'grow', text: BAL + 'のあいだ、このカードのATKは「自分の墓地の枚数×30」上がる(最大+300)。', selfBonus: (g, m) => (bal(g, m.owner) ? Math.min(300, 30 * GN(g, m.owner)) : 0) },
  magic: eqMagic(),
  trap: cT(1, 'draw', 'summon', ['相手の召喚時：', 'カードを1枚引く。'], (g, c) => oppAtk(c) && g.p[c.player].deck.length > 0, (g, c) => draw1(g, c.player)) });
def({ id: 'wbmirror', name: '対岸の写し身', atk: 150,
  monster: { kind: 'revive', hint: 'card', text: '召喚時：' + BAL + 'なら、自分の墓地の調停者の下級1体を特殊召喚する。', on: { SUMMON: (g, m, ev) => sumBal(g, m, ev) && g.canSummon(m.owner) && !g.graveDenied(m.owner) && g.p[m.owner].grave.some((i) => WB(i) && g.revivable(i)) }, opt: true, resolve: (g, c) => { g.revive(c.player, WB); } },
  magic: { kind: 'util', wbd: [2, -1], text: '自分の除外の札1枚を墓地へ戻す。(除外が多すぎるときの戻し)', can: (g, c) => g.p[c.player].banish.length > 0, resolve: (g, c) => { b2g(g, c.player, { def: c.def, k: 'S' }); } },
  trap: { kind: 'util', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：山札の上から1枚を除外する。', cond: (g, c) => ownBroken(g, c) && g.p[c.player].deck.length > 0, resolve: (g, c) => { g.banishTop(c.player, 1, '対岸へ'); } } });
def({ id: 'wbtilt', name: '秤を傾ける者', atk: 150,
  monster: { kind: 'util', text: '召喚時：山札の上から2枚を、自分の墓地と除外のうち少ない方へ送る。(条件なし。同じ枚数のときは何もしない)', on: { SUMMON: (g, m, ev) => ev.mon === m && GN(g, m.owner) !== BN(g, m.owner) && g.p[m.owner].deck.length > 0 }, opt: true, resolve: (g, c) => { tilt(g, c.player, 2); } },
  magic: { kind: 'draw', wbd: [1, 0], text: 'カードを1枚引き、そのあと手札1枚を、自分の墓地と除外のうち少ない方へ送る。', can: (g, c) => g.p[c.player].deck.length > 0,
    resolve: (g, c) => { const p = c.player; draw1(g, p); const H = g.p[p].hand; if (!H.length) return; const u = U(H); const t = u.length === 1 ? u[0] : g.pick(p, 'card', '送る手札を選択', u, { def: c.def, k: 'S', discard: true }); const i = t && H.find((x) => x.id === t.id); if (!i) return; if (BN(g, p) < GN(g, p) + 1) g.banishInst(i); else g.move(i, 'grave'); note(g, p, '手札を秤に載せた'); } },
  trap: cT(1, 'debuff', 'attack', ['相手の攻撃宣言時：', '攻撃してきたモンスターのATKをこのターン-200する。'], negAtk, (g, c) => { if (c.ev.attacker.onField) g.addMod(c.ev.attacker, -200, false); }) });
def({ id: 'wbtravel', name: '世界をまたぐ旅人', atk: 200,
  monster: { kind: 'removal', hint: 'kill', text: '召喚時：' + BAL + 'で、墓地と除外がどちらも4枚以上なら、相手のモンスター1体を除外する。', on: { SUMMON: (g, m, ev) => sumBal(g, m, ev) && GN(g, m.owner) >= 4 && g.p[1 - m.owner].field.length > 0 }, opt: true, resolve: (g, c) => { const t = pickFoe(g, c, 'M', '除外する対象'); if (t) { g.banishMon(t); g.stat('wbExile', c.player); } } },
  magic: cS(2, 'removal', '相手のATK200以下のモンスター1体を破壊する。', (g, c) => foe(g, c).some((m) => g.atk(m) <= 200), (g, c) => { const t = pickFoe(g, c, 'S', '破壊する対象', (m) => g.atk(m) <= 200); if (t) g.destroy(t, 'effect'); }, 'kill'),
  trap: cT(1, 'freeze', 'summon', ['相手の召喚時：', 'その召喚体を凍結する。(次の相手ターン、攻撃できない)'], oppSum, (g, c) => { if (c.ev.mon.onField) g.freeze(c.ev.mon); }, 'debuff') });
def({ id: 'wbtouched', name: 'Ｓ・Ｕに触れた者', atk: 100,
  monster: { kind: 'salvage', hint: 'card', text: '召喚時：' + BAL + 'なら、自分の除外の札1枚を手札に加える。', on: { SUMMON: (g, m, ev) => sumBal(g, m, ev) && g.p[m.owner].banish.some((i) => !i.def.extra && !i.def.token) }, opt: true,
    resolve: (g, c) => { const p = c.player; const l = U(g.p[p].banish.filter((i) => !i.def.extra && !i.def.token)); if (!l.length) return; const t = g.pick(p, 'card', '手札に加える除外の札を選択', l, { def: c.def, k: 'M' }); const i = t && g.p[p].banish.find((x) => x.id === t.id); if (i) { g.move(i, 'hand'); g.stat('wbBack', p); } } },
  magic: cS(2, 'draw', 'カードを2枚引く。', (g, c) => g.p[c.player].deck.length > 1, (g, c) => g.draw(c.player, 2)),
  trap: cT(1, 'negate', 'attack', ['相手の攻撃宣言時：', 'その攻撃を無効にする。'], negAtk, (g, c) => { c.ev.negated = true; }) });
def({ id: 'wbguard', name: '均衡の守り手', atk: 200,
  monster: { kind: 'buff', hint: 'buff', text: '召喚時：' + BAL + 'なら、次の相手ターンの終わりまで、自分のモンスターは戦闘で破壊されない。', on: { SUMMON: sumBal }, opt: true, resolve: (g, c) => { for (const m of own(g, c)) m.bimmTo = g.turn + 1; g.stat('wbGuard', c.player); } },
  magic: cS(1, 'buff', '自分のモンスター1体のATKをこのターン+150する。', hasOwn, (g, c) => { const t = pickOwn(g, c, 'S', 'ATKを上げる対象'); if (t) g.addMod(t, 150, false); }, 'buff'),
  trap: cT(1, 'heal', 'destroyed', ['自分のモンスターが破壊されたとき：', '自分のHPを200回復する。'], ownBroken, (g, c) => g.heal(c.player, 200)) });
def({ id: 'wbbroken', name: '崩れた天秤', atk: 250,
  monster: { kind: 'none', text: '【代償】' + BAL + 'でないとき、このカードは攻撃できない。', atkOk: (g, m) => bal(g, m.owner) },
  magic: cS(1, 'burn', '相手に150ダメージを与える。', null, (g, c) => g.burn(1 - c.player, 150)),
  trap: cT(1, 'debuff', 'summon', ['相手の召喚時：', 'その召喚体のATKをこのターン-200する。'], oppSum, (g, c) => dn(g, c, 200)) });

/* ===== エクストラ ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const ARBN = 5;
raw.push({ id: 'xwbarb', name: '並行世界の調停者', theme: '均', wb: true, atk: 0, n: {}, magic: NO_MAGIC, trap: NO_TRAP,
  extra: { theme: '均', n: 2, noReuse: true, atkCap: 400, condFn: (g, p) => (bal(g, p) && GN(g, p) >= ARBN ? null : `【均衡】で、墓地と除外がどちらも${ARBN}枚以上必要(いま墓地${GN(g, p)}・除外${BN(g, p)})`) },
  monster: { kind: 'disrupt', text: '【合成: ' + BAL + 'かつ墓地と除外が' + ARBN + '枚以上＋調停者 2体】\nATKは「自分の墓地の枚数×40」(最大400)。\n合成召喚時：相手の墓地と除外の枚数をつり合わせる。多い方から、差の分の札を相手の山札の下へ戻す。',
    selfBonus: (g, m) => Math.min(400, 40 * GN(g, m.owner)),
    on: { SUMMON: (g, m, ev) => ev.mon === m && ev.from === 'extra' },
    resolve: (g, c) => { const o = 1 - c.player, O = g.p[o]; const d = O.grave.length - O.banish.length; if (!d) return; const src = d > 0 ? O.grave : O.banish; const k = Math.abs(d); for (let j = 0; j < k && src.length; j++) { const i = src[src.length - 1]; g.move(i, 'deck'); } g.stat('wbArb', c.player, k); g.logOn && g.L(`${g.nm(c.player)}：並行世界の調停者が、相手の${d > 0 ? '墓地' : '除外'}から${k}枚を山札の下へ戻した`); } } });
raw.push({ id: 'xwbshadow', name: '対の世界の影', theme: '均', wb: true, atk: 250, n: {}, magic: NO_MAGIC, trap: NO_TRAP,
  extra: { theme: '均', n: 2, noReuse: true },
  monster: { kind: 'static', hint: 'grow', text: '【合成: 調停者 2体】\n' + BAL + 'のあいだ、このカードのATK+100。', selfBonus: (g, m) => (bal(g, m.owner) ? 100 : 0) } });

for (const d of raw) if (!d.extra && d.monster && !/【均衡】=/.test(d.monster.text) && /【均衡】/.test(d.monster.text)) d.monster.text += NM;

/* COM用: 用途ごとの「秤が近づくか」の加点 */
W3.wbScore = (g, p, o, d) => {
  const P = g.p[p], G = GN(g, p), B = BN(g, p), diff = Math.abs(G - B), b0 = bal(g, p);
  const isBalMon = (i) => WB(i) && /召喚時：【均衡】/.test(i.def.monster.text || '');
  const balMons = P.hand.filter((i) => i !== o.inst && isBalMon(i));
  const eqFix = P.hand.some((i) => i !== o.inst && WB(i) && i.def.magic.wbeq && Math.abs(G + 1 - B) === EQ_N && P.deck.length > 1);
  if (o.act === 'summon') {
    if (isBalMon(o.inst)) return b0 ? 45 : (eqFix ? -80 : -10);
    if (d.id === 'wbtilt') { if (G === B) return -15; const nd = Math.abs(diff - 2); return nd === 0 ? (balMons.length ? 50 : 20) : nd < diff ? 10 : -10; }
    if (d.id === 'wbobs') return b0 ? 20 : 0;
    return b0 && balMons.length ? -20 : 0;
  }
  if (o.act === 'magic' && d.magic.wbeq) { const dd = G + 1 - B, nd = Math.abs(Math.abs(dd) - Math.min(EQ_N, P.deck.length)); return (nd === 0 ? (balMons.length ? 70 : 15) : nd < diff ? 5 : -10) - (P.deck.length < 6 ? 30 : 0); }
  if (o.act === 'magic' && d.magic.wbd) { const [dg, db] = d.magic.wbd; const nd = Math.abs((G + dg) - (B + db)); return (nd === 0 && G + dg >= 1 && balMons.length ? 60 : 0) + (nd < diff ? 8 : nd > diff ? -10 : 0) - (b0 && balMons.length ? 40 : 0); }
  if (o.act === 'magic' && b0 && balMons.length) return -40;   // 均衡を崩す前に、召喚を先に
  return 0;
};

W3.WB_DEFS = raw; W3.WB_IDS = raw.map((d) => d.id);
W3.WB_MAIN = ['wbapp', 'wbapp', 'wbscribe', 'wbscribe', 'wbgate', 'wbgate', 'wbobs', 'wbobs', 'wbobs', 'wbmirror', 'wbmirror', 'wbtilt', 'wbtilt', 'wbtilt', 'wbtravel', 'wbtravel', 'wbtouched', 'wbtouched', 'wbguard', 'wbguard', 'wbbroken', 'wbbroken',   // 調停者 22枚
  'fdexecutor', 'fdexecutor', 'fdguard', 'fdguard', 'fdburner', 'fdburner', 'wailghost', 'wailghost'];   // 既存: 未来の前借り・嘆きの小亡霊(墓地や山札を除外して払う札)
})();
