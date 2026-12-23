/* 巨星の最期(スター・ブレイカー) v3.24: 黒衣の破壊司祭団。「一撃目で爆弾を刻み、二撃目で起爆する。」
 * 【爆装】相手の召喚体に付く目印(m.bomb)。場を離れれば、その召喚体ごと消える。
 * 【一撃目】「爆装突撃」を持つ召喚体が攻撃すると、戦闘の代わりに、攻撃対象へ爆装を施し、自分は自壊する(戦闘ダメージ・戦闘破壊なし)。
 * 【二撃目=起爆】爆装した相手1体を効果で破壊し、破壊できたとき、その元々のATK分の効果ダメージを相手に与える。(耐性で破壊できなければダメージなし・爆装は残る)
 * 起爆する側は生き残る。強いほど爆発が大きい。エクストラは起爆・爆装の補助だけ(無条件の高ATK・直接攻撃・汎用バーンはなし)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '爆', sb: true, n: {} }, o));
const SBL = (i) => i.def.theme === '爆' && !i.def.extra;           // 爆装の下級
const markable = (g, p) => g.p[1 - p].field.filter((m) => !m.bomb && !g.immune(m));
const marked = (g, p) => g.p[1 - p].field.filter((m) => m.bomb);
const handOk = (g, p) => g.p[p].hand.length > 0;
const summoned = (g, m, ev) => ev.mon === m;
const nmark = (g, p) => marked(g, p).length;
/* ---- 効果の部品 ---- */
const mark = (g, c, t) => { if (t && t.onField) g.bombMark(c.player, t); };
const blast = (g, c, t) => { if (t && t.onField && t.bomb) g.bombBlast(c.player, t); };
const draw = (g, p, n) => { const k = Math.min(n, g.p[p].deck.length); if (k > 0) g.draw(p, k); };
const salv = (g, p) => { if (g.graveDenied(p) || g.graveLimited(p)) return; const l = U(g.p[p].grave.filter(SBL)); if (!l.length) return; const t = g.pick(p, 'card', '回収する破壊司祭団のカードを選択', l); if (t) g.salvageInst(p, t); };
const srch = (g, p) => g.search(p, SBL);
const hasSalv = (g, p) => !g.graveDenied(p) && !g.graveLimited(p) && g.p[p].grave.some(SBL);
const hasSrch = (g, p) => g.deckHas(p, SBL);
const rev = (g, p) => { g.revive(p, (i) => SBL(i) && i.def.atk <= 100); };
const hasRev = (g, p) => g.canSummon(p) && !g.graveDenied(p) && !g.graveLimited(p) && g.p[p].grave.some((i) => SBL(i) && i.def.atk <= 100);
/* 部品: 召喚時(monster) / 呪文(magic) / 仕掛け(trap) の三役 */
const M = {
  strike: (extra) => Object.assign({ kind: 'bomb', hint: 'bombMark', bombStrike: true, text: '【爆装突撃】このカードが相手の召喚体を攻撃するとき、戦闘の代わりに、その召喚体へ爆装を施し、このカードは自壊する。(戦闘ダメージなし)' }, extra || {}),
  onMark: (cost) => ({ kind: 'bomb', hint: 'bombMark', text: `召喚時：${cost ? '手札を1枚捨てて、' : ''}相手1体に爆装を施す。(同名1ターン1度)`, on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && markable(g, m.owner).length > 0 && (!cost || handOk(g, m.owner)) }, opt: true, target: (g, c) => markable(g, c.player), resolve: (g, c) => { if (cost) { if (!handOk(g, c.player)) return; g.discardOwn(c.player, 1); } mark(g, c, c.target); } }),
  onBlast: () => ({ kind: 'bomb', hint: 'bombBlast', text: '召喚時：爆装した相手1体を起爆する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && nmark(g, m.owner) > 0 }, opt: true, target: (g, c) => marked(g, c.player), resolve: (g, c) => blast(g, c, c.target) }),
  onSalv: () => ({ kind: 'salvage', hint: 'salvage', text: '召喚時：自分の墓地の破壊司祭団1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && hasSalv(g, m.owner) }, opt: true, resolve: (g, c) => salv(g, c.player) }),
  onRev: () => ({ kind: 'revive', hint: 'revive', text: '召喚時：自分の墓地のATK100以下の破壊司祭団1体を場に出す。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && hasRev(g, m.owner) }, opt: true, resolve: (g, c) => rev(g, c.player) }),
  onDraw: (n) => ({ kind: 'draw', hint: 'draw', text: `召喚時：カードを${n}枚引く。(同名1ターン1度)`, on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && g.p[m.owner].deck.length > 0 }, opt: true, resolve: (g, c) => draw(g, c.player, n) }),
  onSrch: () => ({ kind: 'search', hint: 'search', text: '召喚時：デッキから破壊司祭団1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && hasSrch(g, m.owner) }, opt: true, resolve: (g, c) => srch(g, c.player) }),
  onGuard: () => ({ kind: 'guard', text: '召喚時：このカードは効果で1回だけ破壊されない。', on: { SUMMON: summoned }, opt: true, resolve: (g, c) => { const m = c.mon || c.self; if (m && m.onField) m.guard = (m.guard || 0) + 1; } }),
};
const S = {   // 呪文
  mark: { kind: 'bomb', hint: 'bombMark', text: '手札を1枚捨てて、相手1体に爆装を施す。', can: (g, c) => handOk(g, c.player) && markable(g, c.player).length > 0, target: (g, c) => markable(g, c.player), resolve: (g, c) => { if (!handOk(g, c.player)) return; g.discardOwn(c.player, 1); mark(g, c, c.target); } },
  blast: { kind: 'bomb', hint: 'bombBlast', text: '爆装した相手1体を起爆する。', can: (g, c) => nmark(g, c.player) > 0, target: (g, c) => marked(g, c.player), resolve: (g, c) => blast(g, c, c.target) },
  srch: { kind: 'search', hint: 'search', text: 'デッキから破壊司祭団1枚を手札に加える。', can: (g, c) => hasSrch(g, c.player), resolve: (g, c) => srch(g, c.player) },
  salv: { kind: 'salvage', hint: 'salvage', text: '手札を1枚捨てて、自分の墓地の破壊司祭団2枚を手札に加える。', can: (g, c) => handOk(g, c.player) && g.p[c.player].grave.filter(SBL).length >= 2 && !g.graveDenied(c.player) && !g.graveLimited(c.player), resolve: (g, c) => { if (!handOk(g, c.player)) return; g.discardOwn(c.player, 1); salv(g, c.player); salv(g, c.player); } },
  rev: { kind: 'revive', hint: 'revive', text: '自分の墓地のATK100以下の破壊司祭団1体を場に出す。', can: (g, c) => hasRev(g, c.player), resolve: (g, c) => rev(g, c.player) },
  draw: { kind: 'draw', hint: 'draw', text: '手札を1枚捨てて、カードを2枚引く。', can: (g, c) => handOk(g, c.player) && g.p[c.player].deck.length > 1, resolve: (g, c) => { if (!handOk(g, c.player)) return; g.discardOwn(c.player, 1); draw(g, c.player, 2); } },
  guard: { kind: 'guard', text: '自分の召喚体1体は、このターン効果で破壊されない。', can: (g, c) => g.p[c.player].field.some((m) => !m.ctrl), target: (g, c) => g.p[c.player].field.filter((m) => !m.ctrl), resolve: (g, c) => { if (c.target && c.target.onField) c.target.protectUntil = Math.max(c.target.protectUntil || 0, g.turn); } },
};
const T = {   // 仕掛け
  mark: { kind: 'bomb', trig: 'summon', text: '相手の召喚時：その召喚体に爆装を施す。', cond: (g, c) => c.ev.player !== c.player && c.ev.mon.onField && !c.ev.mon.bomb && !g.immune(c.ev.mon), resolve: (g, c) => mark(g, c, c.ev.mon) },
  blast: { kind: 'bomb', trig: 'attack', text: '相手の攻撃宣言時：爆装した相手1体を起爆する。', cond: (g, c) => c.ev.player !== c.player && nmark(g, c.player) > 0, resolve: (g, c) => { const l = marked(g, c.player); if (!l.length) return; const t = l.length === 1 ? l[0] : g.pick(c.player, 'bombBlast', '起爆する召喚体を選択', l); blast(g, c, t); } },
  guard: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: (g, c) => c.ev.player !== c.player && c.ev.attacker.onField, resolve: (g, c) => { c.ev.negated = true; } },
  rev: { kind: 'revive', trig: 'destroyed', text: '自分の召喚体が破壊されたとき：自分の墓地のATK100以下の破壊司祭団1体を場に出す。', cond: (g, c) => c.ev.player === c.player && hasRev(g, c.player), resolve: (g, c) => rev(g, c.player) },
  salv: { kind: 'salvage', trig: 'destroyed', text: '自分の召喚体が破壊されたとき：自分の墓地の破壊司祭団1枚を手札に加える。', cond: (g, c) => c.ev.player === c.player && hasSalv(g, c.player), resolve: (g, c) => salv(g, c.player) },
};
/* ---- 下級10種 ---- */
def({ id: 'sbscout', name: '爆刻の斥候', atk: 100, monster: M.strike(), magic: S.mark, trap: T.mark });
def({ id: 'sbfuse', name: '深紅の導火線修道士', atk: 100, monster: M.strike(), magic: S.srch, trap: T.guard });
def({ id: 'sbpriest', name: '黒衣の破壊司祭', atk: 200, monster: M.onMark(true), magic: S.blast, trap: T.blast });
def({ id: 'sbexec', name: '起爆の執行者', atk: 100, monster: M.onBlast(), magic: S.blast, trap: T.blast });
def({ id: 'sbmech', name: '呪具の整備師', atk: 100, monster: M.onSalv(), magic: S.salv, trap: T.salv });
def({ id: 'sbhealer', name: '黒煙の治療師', atk: 100, monster: M.onRev(), magic: S.rev, trap: T.rev });
def({ id: 'sbradio', name: '地下聖堂の通信士', atk: 100, monster: M.onDraw(1), magic: S.draw, trap: T.mark });
def({ id: 'sbhigh', name: '反逆の大司祭', atk: 200, monster: Object.assign(M.onBlast(), { text: '召喚時：爆装した相手1体を起爆する。爆装した相手がいなければ、相手1体に爆装を施す。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && (nmark(g, m.owner) > 0 || markable(g, m.owner).length > 0) }, target: (g, c) => (nmark(g, c.player) > 0 ? marked(g, c.player) : markable(g, c.player)), resolve: (g, c) => { if (c.target && c.target.bomb) blast(g, c, c.target); else mark(g, c, c.target); } }), magic: S.draw, trap: T.blast });
def({ id: 'sbguard', name: '封爆の守衛', atk: 200, monster: M.onGuard(), magic: S.guard, trap: T.guard });
def({ id: 'sbconf', name: '赦しの告解師', atk: 100, monster: M.onSrch(), magic: S.srch, trap: T.salv });
/* ---- エクストラ4種(補助だけ) ---- */
const noM = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const noT = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const fused = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const X = (o) => def(Object.assign({ magic: noM, trap: noT }, o));
X({ id: 'xsbhigh', name: '巨星を討つ大司祭', atk: 200, extra: { theme: '爆', n: 3, noReuse: true, cap: 10 },
  monster: { kind: 'bomb', hint: 'bombBlast', text: '【合成: 破壊司祭団3体】合成召喚時：爆装した相手1体を起爆する。', on: { SUMMON: (g, m, ev) => fused(g, m, ev) && nmark(g, m.owner) > 0 }, target: (g, c) => marked(g, c.player), resolve: (g, c) => blast(g, c, c.target) } });
X({ id: 'xsbinq', name: '黒衣の大審問官', atk: 100, extra: { theme: '爆', n: 2, noReuse: true, cap: 10 },
  monster: { kind: 'bomb', hint: 'bombMark', text: '【合成: 破壊司祭団2体】合成召喚時：相手の召喚体を2体まで選び、爆装を施す。', on: { SUMMON: (g, m, ev) => fused(g, m, ev) && markable(g, m.owner).length > 0 }, resolve: (g, c) => { for (let k = 0; k < 2; k++) { const l = markable(g, c.player); if (!l.length) break; const t = l.length === 1 ? l[0] : g.pick(c.player, 'bombMark', '爆装を施す召喚体を選択', l); mark(g, c, t); } } } });
X({ id: 'xsbseal', name: '封爆の執行機関', atk: 100, extra: { theme: '爆', n: 3, noReuse: true, cap: 10 },
  monster: { kind: 'bomb', text: '【合成: 破壊司祭団3体】このカードが場にいる間、自分の起爆の効果ダメージ+200。', blastBonus: 200, on: { SUMMON: () => false } } });
X({ id: 'xsblast', name: '最後の破壊聖者', atk: 100, extra: { theme: '爆', n: 2, need: ['sbhigh'], noReuse: true, cap: 10 },
  monster: M.strike({ text: '【合成: 「反逆の大司祭」を含む破壊司祭団2体】【爆装突撃】相手の召喚体を攻撃するとき、戦闘の代わりに爆装を施し、このカードは自壊する。合成召喚時：相手1体に爆装を施す。', on: { SUMMON: (g, m, ev) => fused(g, m, ev) && markable(g, m.owner).length > 0 }, target: (g, c) => markable(g, c.player), resolve: (g, c) => mark(g, c, c.target) }) });
W3.SB_DEFS = raw; W3.SB_IDS = raw.map((d) => d.id);
})();
