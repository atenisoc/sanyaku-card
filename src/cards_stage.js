/* 三幕劇場 (v3.21 試作): 「台本は、ある汎用AIが一晩で書き上げた。幕が上がる。」
 * 1ターン(自分の直前の相手ターンを含む)のうちに、召喚(S)・呪文(M)・仕掛けの発動(T)の3役をそろえると「三色」。
 * 場の三幕劇場の召喚体が、それぞれの三色効果(monster.onFinale)を働かせる。三色は1ターンに1度。
 *   実装: Game.stageMark(ev) が flush で S/M/T を記録し、Game.roleCount(p)=幕数(0〜3)、3になると Game.finale(p)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '劇', stage: true, n: {} }, o));
const STG = (i) => !!i.def.stage && !i.def.extra;
const nAct = (g, p) => g.roleCount(p);
const foes = (g, p) => g.p[1 - p].field.filter((m) => !g.immune(m));
const topFoe = (g, p) => foes(g, p).slice().sort((a, b) => g.atk(b) - g.atk(a))[0] || null;
const ownMons = (g, p) => g.p[p].field.filter((m) => !m.ctrl);
const lim = (g, p, key, max) => g.limitUsed(p, key) < max;
const drawN = (g, p, n) => { const k = Math.min(n, g.p[p].deck.length); if (k > 0) g.draw(p, k); };
const buffOne = (g, p, d, amt) => { const l = ownMons(g, p).filter((m) => g.atk(m) + amt <= 400); if (!l.length) return; const t = l.length === 1 ? l[0] : g.pick(p, 'buff', '強化する味方を選択', l, { def: d, k: 'M' }); if (t) g.addMod(t, amt, true); };
const salv = (g, p) => { if (!lim(g, p, 'smSalv', 1) || g.graveLimited(p)) return false; const l = W3.uniqById(g.p[p].grave.filter(STG)); if (!l.length) return false; const t = g.pick(p, 'card', '回収する三幕劇場のカードを選択', l); if (t && g.salvageInst(p, t)) { g.limitInc(p, 'smSalv'); return true; } return false; };
const okSalv = (g, p) => !g.graveLimited(p) && lim(g, p, 'smSalv', 1) && g.p[p].grave.some(STG);
const okSearchM = (g, p) => g.deckHas(p, (i) => STG(i) && !!i.def.monster);

const mkM = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, opt: true,
  on: s.sum ? { SUMMON: (g, m, ev) => ev.mon === m && s.sum.ok(g, m.owner, m) } : {},
  resolve: (g, c) => { if (s.sum && s.sum.ok(g, c.player, c.mon)) s.sum.act(g, c); },
  onFinale: s.fin });
const mkS = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, can: (g, c) => s.ok(g, c.player), resolve: (g, c) => { if (s.ok(g, c.player)) s.act(g, c); } });
const whenAtk = (g, c) => c.ev.player !== c.player && c.ev.attacker.onField;
const mkT = (s) => ({ kind: s.kind, trig: s.trig || 'attack', text: s.text, hint: s.hint, cond: (g, c) => (s.when ? s.when(g, c) : whenAtk(g, c)) && (!s.ok || s.ok(g, c.player)), resolve: (g, c) => { if (!s.ok || s.ok(g, c.player)) s.act(g, c); } });
const FIN = '【三色】';

/* ---- 共通の呪文・仕掛け ---- */
const S_DRAW = () => mkS({ kind: 'draw', ok: (g, p) => g.p[p].deck.length >= 2, text: 'カードを2枚引き、手札を1枚捨てる。', act: (g, c) => { drawN(g, c.player, 2); g.discardOwn(c.player, 1); } });
const S_SEARCH = () => mkS({ kind: 'search', ok: okSearchM, text: '山札から三幕劇場の召喚体を1枚手札に加える。', act: (g, c) => { g.search(c.player, (i) => STG(i) && !!i.def.monster); } });
const S_BUFF = () => mkS({ kind: 'buff', ok: (g, p) => ownMons(g, p).some((m) => g.atk(m) + 100 <= 400), text: '自分の召喚体1体のATKを永続+100する。(ATK400まで)', act: (g, c) => buffOne(g, c.player, c.def, 100) });
const S_SNIPE = () => mkS({ kind: 'debuff', ok: (g, p) => !!topFoe(g, p), text: '相手の召喚体1体のATKを、このターン「80+40×幕数」下げる。', act: (g, c) => { const t = g.pick(c.player, 'debuff', 'ATKを下げる相手を選択', foes(g, c.player), { def: c.def, k: 'M' }); if (t) g.addMod(t, -(80 + 40 * nAct(g, c.player)), false); } });
const S_HEAL = () => mkS({ kind: 'heal', ok: () => true, text: '自分のHPを150回復し、手札が3枚以下ならカードを1枚引く。', act: (g, c) => { g.heal(c.player, 150); if (g.p[c.player].hand.length <= 3) drawN(g, c.player, 1); } });
const S_BURN = () => mkS({ kind: 'burn', ok: () => true, text: '相手に「100+25×幕数」ダメージを与える。', act: (g, c) => g.burn(1 - c.player, 100 + 25 * nAct(g, c.player)) });
const S_REVIVE = () => mkS({ kind: 'revive', ok: (g, p) => g.canSummon(p) && !g.graveDenied(p) && !g.graveLimited(p) && g.p[p].grave.some((i) => STG(i) && i.def.monster && i.def.atk <= 200 && g.revivable(i)), text: '自分の墓地から、ATK200以下の三幕劇場の召喚体を1体、特殊召喚する。(1ターン1度)', act: (g, c) => { if (lim(g, c.player, 'smRev', 1)) { g.limitInc(c.player, 'smRev'); g.revive(c.player, (i) => STG(i) && i.def.monster && i.def.atk <= 200); } } });
const S_SET = () => mkS({ kind: 'trap', ok: (g, p) => g.p[p].traps.length < 3 && g.deckHas(p, STG), text: '山札から三幕劇場のカード1枚を、仕掛けとして伏せる。(伏せは3枚まで)', act: (g, c) => { g.setFromDeck(c.player, STG); } });
const S_FREEZE = () => mkS({ kind: 'freeze', ok: (g, p) => !!topFoe(g, p), text: '相手のATK最大の召喚体を凍結する。(次の相手ターン、攻撃できない)', act: (g, c) => { const t = topFoe(g, c.player); if (t) g.freeze(t); } });
const S_SALV = () => mkS({ kind: 'salvage', ok: okSalv, text: '自分の墓地から三幕劇場のカードを1枚手札に加える。(1ターン1度)', act: (g, c) => { salv(g, c.player); } });

const T_DOWN = () => mkT({ kind: 'debuff', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKを、このターン「80+40×幕数」下げる。', act: (g, c) => g.addMod(c.ev.attacker, -(80 + 40 * nAct(g, c.player)), false) });
const T_KILL = () => mkT({ kind: 'destroy', text: '相手の攻撃宣言時：幕数が3なら攻撃してきた召喚体を破壊する。そうでなければそのATKをこのターン200下げる。', act: (g, c) => { if (nAct(g, c.player) >= 3 && !g.immune(c.ev.attacker)) g.destroy(c.ev.attacker, 'effect'); else g.addMod(c.ev.attacker, -200, false); } });
const T_SUM = () => mkT({ kind: 'burn', trig: 'summon', when: (g, c) => c.ev.player !== c.player && c.ev.mon.onField, text: '相手の召喚時：相手に「100+25×幕数」ダメージを与える。', act: (g, c) => g.burn(1 - c.player, 100 + 25 * nAct(g, c.player)) });
const T_HEAL = () => mkT({ kind: 'heal', text: '相手の攻撃宣言時：自分のHPを200回復する。', act: (g, c) => g.heal(c.player, 200) });
const T_LOST = () => mkT({ kind: 'draw', trig: 'destroyed', when: (g, c) => c.ev.player === c.player, ok: (g, p) => g.p[p].deck.length > 0, text: '自分の召喚体が破壊されたとき：カードを1枚引く。', act: (g, c) => drawN(g, c.player, 1) });
const T_FREEZE = () => mkT({ kind: 'freeze', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン100下げ、凍結する。', act: (g, c) => { g.addMod(c.ev.attacker, -100, false); g.freeze(c.ev.attacker); } });

/* ---- 召喚体(各3枚) ---- */
def({ id: 'smprompter', name: 'プロンプター', atk: 100,
  monster: mkM({ kind: 'search', text: '召喚時：山札から三幕劇場の召喚体を1枚手札に加える。(同名1ターン1度)\n' + FIN + 'カードを1枚引く。', sum: { ok: (g, p) => okSearchM(g, p), act: (g, c) => { g.search(c.player, (i) => STG(i) && !!i.def.monster); } }, fin: (g, m) => drawN(g, m.owner, 1) }),
  magic: S_DRAW(), trap: T_DOWN() });
def({ id: 'smlead', name: '主演俳優', atk: 150,
  monster: mkM({ kind: 'buff', text: '召喚時：幕数が2以上なら、このカードのATKを永続+100する。(同名1ターン1度)\n' + FIN + '相手に150ダメージを与える。', sum: { ok: (g, p) => nAct(g, p) >= 2, act: (g, c) => g.addMod(c.mon, 100, true) }, fin: (g, m) => { g.burn(1 - m.owner, 150); } }),
  magic: S_BUFF(), trap: T_KILL() });
def({ id: 'smcritic', name: '辛口の評論家', atk: 150,
  monster: mkM({ kind: 'debuff', text: '召喚時：相手のATK最大の召喚体のATKを、このターン100下げる。(同名1ターン1度)\n' + FIN + '相手のATK最大の召喚体のATKを、永続で250下げる。', sum: { ok: (g, p) => !!topFoe(g, p), act: (g, c) => { const t = topFoe(g, c.player); if (t) g.addMod(t, -100, false); } }, fin: (g, m) => { const t = topFoe(g, m.owner); if (t) g.addMod(t, -250, true); } }),
  magic: S_SNIPE(), trap: T_SUM() });
def({ id: 'smstagehand', name: '黒子', atk: 50,
  monster: mkM({ kind: 'trap', text: '召喚時：仕掛けが2枚以下なら、山札から三幕劇場のカードを1枚、仕掛けとして伏せる。(同名1ターン1度)\n' + FIN + '自分の墓地から三幕劇場のカードを1枚手札に加える。', sum: { ok: (g, p) => g.p[p].traps.length <= 2 && g.deckHas(p, STG), act: (g, c) => { g.setFromDeck(c.player, STG); } }, fin: (g, m) => { salv(g, m.owner); } }),
  magic: S_SET(), trap: T_LOST() });
def({ id: 'smcurtain', name: '緞帳係', atk: 100,
  monster: mkM({ kind: 'freeze', text: '召喚時：相手のATK最大の召喚体を凍結する。(同名1ターン1度)\n' + FIN + '自分のHPを250回復する。', sum: { ok: (g, p) => !!topFoe(g, p), act: (g, c) => { const t = topFoe(g, c.player); if (t) g.freeze(t); } }, fin: (g, m) => { g.heal(m.owner, 250); } }),
  magic: S_FREEZE(), trap: T_FREEZE() });
def({ id: 'smaudience', name: '幻覚の観客', atk: 100,
  monster: mkM({ kind: 'burn', text: '召喚時：相手に「50×幕数」ダメージを与える。(同名1ターン1度)\n' + FIN + '相手の手札をランダムに1枚捨てさせる。', sum: { ok: () => true, act: (g, c) => g.burn(1 - c.player, 50 * Math.max(1, nAct(g, c.player))) }, fin: (g, m) => { g.discardRandom(1 - m.owner, 1); } }),
  magic: S_BURN(), trap: T_HEAL() });
def({ id: 'smdirector', name: '演出家', atk: 200,
  monster: mkM({ kind: 'revive', text: '召喚時：幕数が2以上なら、墓地のATK200以下の三幕劇場の召喚体を1体特殊召喚する。(同名1ターン1度)\n' + FIN + '自分の召喚体すべてのATKをこのターン+50する。', sum: { ok: (g, p) => nAct(g, p) >= 2 && g.canSummon(p) && !g.graveDenied(p) && !g.graveLimited(p) && g.p[p].grave.some((i) => STG(i) && i.def.monster && i.def.atk <= 200 && g.revivable(i)), act: (g, c) => { g.revive(c.player, (i) => STG(i) && i.def.monster && i.def.atk <= 200); } }, fin: (g, m) => { for (const x of ownMons(g, m.owner)) g.addMod(x, 50, false); } }),
  magic: S_REVIVE(), trap: T_DOWN() });
def({ id: 'smtemplate', name: '定型句の亡霊', atk: 100,
  monster: mkM({ kind: 'draw', text: '召喚時：手札が3枚以下なら、カードを1枚引く。(同名1ターン1度)\n' + FIN + '自分の墓地から三幕劇場の召喚体を1体、特殊召喚する。', sum: { ok: (g, p) => g.p[p].hand.length <= 3 && g.p[p].deck.length > 0, act: (g, c) => drawN(g, c.player, 1) }, fin: (g, m) => { g.revive(m.owner, (i) => STG(i) && i.def.monster && i.def.atk <= 250); } }),
  magic: S_HEAL(), trap: T_LOST() });
def({ id: 'smapology', name: '丁重な辞退', atk: 150,
  monster: mkM({ kind: 'debuff', text: '召喚時：相手の召喚体1体のATKを、このターン150下げる。(同名1ターン1度)\n' + FIN + '相手の召喚体すべてのATKを、このターン150下げる。', sum: { ok: (g, p) => !!topFoe(g, p), act: (g, c) => { const t = g.pick(c.player, 'debuff', 'ATKを下げる相手を選択', foes(g, c.player), { def: c.def, k: 'M' }); if (t) g.addMod(t, -150, false); } }, fin: (g, m) => { for (const x of foes(g, m.owner)) g.addMod(x, -150, false); } }),
  magic: S_SALV(), trap: T_KILL() });
def({ id: 'smscript', name: '台本の幻覚', atk: 150,
  monster: mkM({ kind: 'burn', text: '召喚時：相手の伏せ札の枚数×50ダメージを与える。(同名1ターン1度)\n' + FIN + '相手に「60×(相手の伏せ札+1)」ダメージを与える。', sum: { ok: (g, p) => g.p[1 - p].traps.length > 0, act: (g, c) => g.burn(1 - c.player, 50 * g.p[1 - c.player].traps.length) }, fin: (g, m) => { g.burn(1 - m.owner, 60 * (g.p[1 - m.owner].traps.length + 1)); } }),
  magic: S_SEARCH(), trap: T_SUM() });

W3.STAGE_DEFS = raw; W3.STAGE_MAIN = raw.map((d) => d.id);
})();
