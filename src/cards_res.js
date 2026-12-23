/* AI資源カード群 (v3.9j 試作): 「世界を守るため、世界を使い尽くす。」
 * 機械文明の資源(蓄電池・冷却水・半導体・特殊合金・交換部品・廃棄部品)。人物ではなく、設備・物質・部品そのものが主役。ATKは全て0。
 * 資源を消費するほど今は有利になるが、手札・場・墓地・除外の資源が減り、後の選択肢が狭くなる。
 *
 * 【システム】新しい資源カウンター・ゲージは作らない。電力カウンターとも連動しない(テーマは「資」。AIテーマ(電)ではないので、電力のルールは付かない)。
 *   消費 … 手札の資源を捨てる / 墓地の資源を除外する(g.banishInst)。どちらも既存のゾーン移動だけ。
 *   資源カード … カード定義の res フラグで数える。
 * 【ループ防止】墓地の資源を手札や場へ戻す効果は、1枚につき1回(戻した実体に rr 印が付き、二度と戻せない)・1ターンに合計1枚まで(limit 'resSalv')。
 *   墓地から除外した資源は戻らない。同名の召喚時効果は1ターン1度(opt)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const isRes = (i) => !!i.def.res && !i.def.extra;
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '資', res: true, atk: 0 }, o));
const selfSummon = (g, m, ev) => ev.mon === m;
const handRes = (g, p) => U(g.p[p].hand.filter(isRes));
const graveResAll = (g, p) => (g.graveDenied(p) ? [] : g.p[p].grave.filter(isRes));
const graveRes = (g, p, f) => U(graveResAll(g, p).filter(f || (() => true)));
const reuseOk = (g, p) => g.limitUsed(p, 'resSalv') < 1;
const reusable = (g, p) => (reuseOk(g, p) ? graveRes(g, p, (i) => !i.rr) : []);   // 戻せる墓地の資源(1枚1回・1ターン1枚)
const nOf = (g, p) => graveResAll(g, p).length;
const exile = (g, p, n, d, k) => {   // 墓地の資源を除外して消費する(戻らない)。足りなければ何もしない
  if (nOf(g, p) < n) return false;
  for (let i = 0; i < n; i++) { const l = graveRes(g, p); const t = l.length === 1 ? l[0] : g.pick(p, 'card', '除外する資源を選択', l, { def: d, k }); const inst = g.p[p].grave.find((x) => x.id === t.id) || t; g.banishInst(inst); }
  g.stat('resExile', p, n); return true;
};
const dropHand = (g, p, d, k) => {   // 手札の資源1枚を捨てて消費する
  const l = handRes(g, p); if (!l.length) return false;
  const t = l.length === 1 ? l[0] : g.pick(p, 'discard', '捨てる資源を選択', l, { def: d, k }); const inst = g.p[p].hand.find((x) => x.id === t.id) || t;
  g.move(inst, 'grave'); g.stat('resDrop', p); return true;
};
const takeBack = (g, p, t) => { const inst = g.p[p].grave.find((x) => x.id === t.id && !x.rr); if (!inst) return false; if (!g.salvageInst(p, inst)) return false; inst.rr = true; g.limitInc(p, 'resSalv'); g.stat('resBack', p); return true; };
const reviveRes = (g, p, t) => { const inst = g.p[p].grave.find((x) => x.id === t.id && !x.rr); if (!inst) return false; inst.rr = true; g.limitInc(p, 'resSalv'); const m = g.reviveInst(p, inst); if (m) g.stat('resBack', p); return !!m; };
const searchRes = (g, p) => { if (g.deckHas(p, isRes)) { g.search(p, isRes); g.stat('resSearch', p); } };
const buffOne = (g, c, amt) => { const l = own(g, c); if (!l.length) return; const t = g.pick(c.player, 'buff', 'ATKを上げる対象を選択', l, { def: c.def, k: 'M' }); if (t) g.addMod(t, amt, false); };
const others = (g, c) => own(g, c).filter((m) => m !== c.mon);

/* ① 蓄電池(エネルギー供給) */
def({ id: 'resbattery', name: '蓄電池', n: { b: 100, s: 250, t: 150 },
  monster: { kind: 'buff', hint: 'buff', text: '召喚時：自分のモンスター1体のATKをこのターン+100する。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, target: (g, c) => others(g, c), resolve: (g, c) => g.addMod(c.target, c.def.n.b, false) },
  magic: { kind: 'buff', hint: 'buff', text: '自分の墓地の資源1枚を除外して、自分のモンスター1体のATKをこのターン+250する。', can: (g, c) => nOf(g, c.player) >= 1 && own(g, c).length > 0, target: (g, c) => own(g, c), resolve: (g, c) => { if (exile(g, c.player, 1, c.def, 'S')) g.addMod(c.target, c.def.n.s, false); } },
  trap: { kind: 'buff', trig: 'attack', text: '相手の攻撃宣言時：自分のモンスター1体のATKをこのターン+150する。', cond: (g, c) => oppAtk(c) && g.p[c.player].field.length > 0, resolve: (g, c) => { const l = g.p[c.player].field; const t = g.pick(c.player, 'buff', 'ATKを上げる対象を選択', l, { def: c.def, k: 'T' }); if (t) g.addMod(t, c.def.n.t, false); } } });

/* ② 冷却水(冷却・保護) */
def({ id: 'rescoolant', name: '冷却水', n: { h: 100, sh: 200, th: 150 },
  monster: { kind: 'heal', text: '召喚時：自分のHPを100回復する。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => g.heal(c.player, c.def.n.h) },
  magic: { kind: 'heal', text: '手札の資源1枚を捨てて、自分のHPを200回復し、自分のモンスター1体に効果破壊耐性(1回)を与える。', can: (g, c) => handRes(g, c.player).length > 0, resolve: (g, c) => { if (!dropHand(g, c.player, c.def, 'S')) return; g.heal(c.player, c.def.n.sh); const l = own(g, c); if (l.length) { const t = g.pick(c.player, 'buff', '耐性を与える対象を選択', l, { def: c.def, k: 'S' }); if (t) t.guard = Math.max(t.guard || 0, 1); } } },
  trap: { kind: 'heal', trig: 'attack', text: '相手の攻撃宣言時：自分のHPを150回復し、自分のモンスター1体に効果破壊耐性(1回)を与える。', cond: (g, c) => oppAtk(c), resolve: (g, c) => { g.heal(c.player, c.def.n.th); const l = g.p[c.player].field; if (l.length) { const t = g.pick(c.player, 'buff', '耐性を与える対象を選択', l, { def: c.def, k: 'T' }); if (t) t.guard = Math.max(t.guard || 0, 1); } } } });

/* ③ 半導体(制御・電子部品) */
def({ id: 'ressemi', name: '半導体', n: {},
  monster: { kind: 'search', hint: 'card', text: '召喚時：デッキから資源カード1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.deckHas(m.owner, isRes) }, opt: true, resolve: (g, c) => searchRes(g, c.player) },
  magic: { kind: 'draw', text: 'カードを1枚引く。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => g.draw(c.player, 1) },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：カードを1枚引く。', cond: (g, c) => c.ev.player === c.player && g.p[c.player].deck.length > 0, resolve: (g, c) => g.draw(c.player, 1) } });

/* ④ 特殊合金(構造材) */
def({ id: 'resalloy', name: '特殊合金', n: { b: 100, d: 100 },
  monster: { kind: 'buff', hint: 'buff', text: '召喚時：自分のモンスター1体に戦闘破壊耐性(1回)を与える。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, target: (g, c) => others(g, c), resolve: (g, c) => { c.target.bguard = Math.max(c.target.bguard || 0, 1); } },
  magic: { kind: 'buff', hint: 'buff', text: '自分のモンスター1体のATKをこのターン+100する。', can: (g, c) => own(g, c).length > 0, target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, c.def.n.b, false) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.d, false) } });

/* ⑤ 交換部品(修理) */
def({ id: 'resparts', name: '交換部品', n: {},
  monster: { kind: 'revive', hint: 'card', text: '召喚時：自分の墓地の資源1枚を手札に加える。(同名1ターン1度。1枚につき1回・1ターンに合計1枚まで)', on: { SUMMON: selfSummon }, opt: true, target: (g, c) => reusable(g, c.player), resolve: (g, c) => takeBack(g, c.player, c.target) },
  magic: { kind: 'revive', text: '自分の墓地の資源1体を場に出す。(1枚につき1回・1ターンに合計1枚まで)', can: (g, c) => g.canSummon(c.player) && reusable(g, c.player).length > 0, resolve: (g, c) => { const l = reusable(g, c.player); if (!l.length) return; const t = g.pick(c.player, 'card', '場に出す資源を選択', l, { def: c.def, k: 'S' }); if (t) reviveRes(g, c.player, t); } },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の墓地の資源1枚を手札に加える。(1枚につき1回・1ターンに合計1枚まで)', cond: (g, c) => c.ev.player === c.player && reusable(g, c.player).length > 0, resolve: (g, c) => { const l = reusable(g, c.player); if (!l.length) return; const t = g.pick(c.player, 'card', '手札に加える資源を選択', l, { def: c.def, k: 'T' }); if (t) takeBack(g, c.player, t); } } });

/* ⑥ 廃棄部品(最後の再生資源) */
def({ id: 'resscrap', name: '廃棄部品', n: { x: 2, y: 2 },
  monster: { kind: 'draw', text: '召喚時：手札の資源1枚を捨てて、カードを1枚引く。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && handRes(g, m.owner).length > 0 && g.p[m.owner].deck.length > 0 }, opt: true, resolve: (g, c) => { if (dropHand(g, c.player, c.def, 'M')) g.draw(c.player, 1); } },
  magic: { kind: 'search', text: '自分の墓地の資源2枚を除外して、デッキから資源カード1枚を手札に加える。', can: (g, c) => nOf(g, c.player) >= 2 && g.deckHas(c.player, isRes), resolve: (g, c) => { if (exile(g, c.player, c.def.n.x, c.def, 'S')) searchRes(g, c.player); } },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の墓地の資源2枚を除外して、その破壊されたモンスターを手札に加える。', cond: (g, c) => c.ev.player === c.player && nOf(g, c.player) >= 2 && c.ev.mon.inst.zone === 'grave' && !c.ev.mon.inst.def.token && !c.ev.mon.inst.def.extra, resolve: (g, c) => { const i = c.ev.mon.inst; if (i.zone !== 'grave' || nOf(g, c.player) < c.def.n.y) return; if (exile(g, c.player, c.def.n.y, c.def, 'T') && i.zone === 'grave') { g.move(i, 'hand'); if (isRes(i)) i.rr = true; g.stat('resBack', c.player); } } } });

/* ⑦ 終端演算体MOTHER(専用エクストラ・召喚専用): 使い尽くされた世界に、ただ稼働している管理者。強化も、ATKの暴力もない。 */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const mainIds = raw.map((d) => d.id);
raw.push({ id: 'xresmother', name: '終端演算体MOTHER', theme: '資', res: true, atk: 200, magic: NO_MAGIC, trap: NO_TRAP, extra: { theme: '資', res: true, n: 3, distinct: true, noReuse: true, cap: 10 }, n: {},
  monster: { kind: 'draw', text: '【合成: 資源3種(カード名が異なる資源3体)】\n合成召喚時：自分の墓地の資源を全て除外し、カードを1枚引く。(資源が墓地になければ何もしない)', on: { SUMMON: (g, m, ev) => ev.mon === m && ev.from === 'extra' && nOf(g, m.owner) >= 1 }, resolve: (g, c) => { const l = graveResAll(g, c.player).slice(); for (const inst of l) g.banishInst(inst); g.stat('resExile', c.player, l.length); g.draw(c.player, 1); } } });

W3.RES_ON = !!W3.RES_ON;   // 保留中(false): カード・デッキはゲームに入らない。コードとテストは残してある
W3.RES_DEFS = W3.RES_ON ? raw : []; W3.RES_ALL = raw; W3.RES_MAIN = mainIds;
})();
