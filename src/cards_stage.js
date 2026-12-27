/* 三幕劇場 (v3.21 試作 → v3.26 作り直し): 「台本は Claude Code が一晩で書いた。照明は三色。幕が上がる。」
 * 召喚(金)・呪文(青)・仕掛けを伏せる(紫)のたびに、その色のカウンターが1つたまる。上限なし・ターンをまたいで残る。
 * 金・青・紫を1つずつ(1セット)払うと、場の劇団員1体の【上演】を使える(起動効果。1体につき1ターン1回。セットがあるかぎり別の劇団員も使える)。
 * 灯数 = カウンターが1つ以上ある色の数(0〜3)。【照明替え】= いちばん多い色が3つ以上あれば、2つ消して、いちばん少ない色を1つ増やす。
 *   実装: Game.stageAdd / stageSets / stageLit / stagePay / stageRelight(engine.js)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '劇', stage: true, n: {} }, o));
const STG = (i) => !!i.def.stage && !i.def.extra;
const nAct = (g, p) => g.stageLit(p);
const foes = (g, p) => g.p[1 - p].field.filter((m) => !g.immune(m));
const topFoe = (g, p) => foes(g, p).slice().sort((a, b) => g.atk(b) - g.atk(a))[0] || null;
const ownMons = (g, p) => g.p[p].field.filter((m) => !m.ctrl);
const lim = (g, p, key, max) => g.limitUsed(p, key) < max;
const drawN = (g, p, n) => { const k = Math.min(n, g.p[p].deck.length); if (k > 0) g.draw(p, k); };
const buffOne = (g, p, d, amt) => { const l = ownMons(g, p).filter((m) => g.atk(m) + amt <= 400); if (!l.length) return; const t = l.length === 1 ? l[0] : g.pick(p, 'buff', '強化する味方を選択', l, { def: d, k: 'M' }); if (t) g.addMod(t, amt, true); };
const salv = (g, p) => { if (!lim(g, p, 'smSalv', 1) || g.graveLimited(p)) return false; const l = W3.uniqById(g.p[p].grave.filter(STG)); if (!l.length) return false; const t = g.pick(p, 'card', '回収する三幕劇場のカードを選択', l); if (t && g.salvageInst(p, t)) { g.limitInc(p, 'smSalv'); return true; } return false; };
const okSalv = (g, p) => !g.graveLimited(p) && lim(g, p, 'smSalv', 1) && g.p[p].grave.some(STG);
const okSearchM = (g, p) => g.deckHas(p, (i) => STG(i) && !!i.def.monster);

W3.smRelightOk = (g, p) => { const c = g.stageCnt(p); const v = [c.S, c.M, c.T]; return Math.max(...v) >= 3 && Math.max(...v) > Math.min(...v); };
const mkM = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, opt: true,
  on: s.sum ? { SUMMON: (g, m, ev) => ev.mon === m && s.sum.ok(g, m.owner, m) } : {},
  resolve: (g, c) => { if (s.sum && s.sum.ok(g, c.player, c.mon)) s.sum.act(g, c); },
  ability: { label: '【上演】' + s.finLabel, can: (g, m) => g.stageSets(m.owner) >= 1 && (!s.finOk || s.finOk(g, m.owner, m)), resolve: (g, m) => { if (s.finOk && !s.finOk(g, m.owner, m)) return; if (!g.stagePay(m.owner)) return; g.logOn && g.L(`${g.nm(m.owner)}：> 上演(金・青・紫を1つずつ消費)`); s.fin(g, m); W3.smAfterPlay(g, m); } } });
const mkS = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, can: (g, c) => s.ok(g, c.player), resolve: (g, c) => { if (s.ok(g, c.player)) s.act(g, c); } });
const whenAtk = (g, c) => c.ev.player !== c.player && c.ev.attacker.onField;
const mkT = (s) => ({ kind: s.kind, trig: s.trig || 'attack', text: s.text, hint: s.hint, cond: (g, c) => (s.when ? s.when(g, c) : whenAtk(g, c)) && (!s.ok || s.ok(g, c.player)), resolve: (g, c) => { if (!s.ok || s.ok(g, c.player)) s.act(g, c); } });
const FIN = '【上演】(金・青・紫を1つずつ払う。1ターン1回)';
const revOk = (g, p, mx) => g.canSummon(p) && !g.graveDenied(p) && !g.graveLimited(p) && g.p[p].grave.some((i) => STG(i) && i.def.monster && i.def.atk <= mx && g.revivable(i));

/* ---- 共通の呪文・仕掛け ---- */
const S_DRAW = () => mkS({ kind: 'draw', ok: (g, p) => g.p[p].deck.length >= 2, text: 'カードを2枚引き、手札を1枚捨てる。', act: (g, c) => { drawN(g, c.player, 2); g.discardOwn(c.player, 1); } });
const S_SEARCH = () => mkS({ kind: 'search', ok: okSearchM, text: '山札から三幕劇場の召喚体を1枚手札に加える。', act: (g, c) => { g.search(c.player, (i) => STG(i) && !!i.def.monster); } });
const S_BUFF = () => mkS({ kind: 'buff', ok: (g, p) => ownMons(g, p).some((m) => g.atk(m) + 100 <= 400), text: '自分の召喚体1体のATKを永続+100する。(ATK400まで)', act: (g, c) => buffOne(g, c.player, c.def, 100) });
const S_SNIPE = () => mkS({ kind: 'debuff', ok: (g, p) => !!topFoe(g, p), text: '相手の召喚体1体のATKを、このターン「80+40×灯数」下げる。', act: (g, c) => { const t = g.pick(c.player, 'debuff', 'ATKを下げる相手を選択', foes(g, c.player), { def: c.def, k: 'M' }); if (t) g.addMod(t, -(80 + 40 * nAct(g, c.player)), false); } });
const S_HEAL = () => mkS({ kind: 'heal', ok: () => true, text: '自分のHPを150回復し、手札が3枚以下ならカードを1枚引く。', act: (g, c) => { g.heal(c.player, 150); if (g.p[c.player].hand.length <= 3) drawN(g, c.player, 1); } });
const S_BURN = () => mkS({ kind: 'burn', ok: () => true, text: '相手に「100+25×灯数」ダメージを与える。', act: (g, c) => g.burn(1 - c.player, 100 + 25 * nAct(g, c.player)) });
const S_REVIVE = () => mkS({ kind: 'revive', ok: (g, p) => g.canSummon(p) && !g.graveDenied(p) && !g.graveLimited(p) && g.p[p].grave.some((i) => STG(i) && i.def.monster && i.def.atk <= 200 && g.revivable(i)), text: '自分の墓地から、ATK200以下の三幕劇場の召喚体を1体、特殊召喚する。(1ターン1度)', act: (g, c) => { if (lim(g, c.player, 'smRev', 1)) { g.limitInc(c.player, 'smRev'); g.revive(c.player, (i) => STG(i) && i.def.monster && i.def.atk <= 200); } } });
const S_SET = () => mkS({ kind: 'trap', ok: (g, p) => g.p[p].traps.length < 3 && g.deckHas(p, STG), text: '山札から三幕劇場のカード1枚を、仕掛けとして伏せる。(伏せは3枚まで)', act: (g, c) => { g.setFromDeck(c.player, STG); } });
const S_FREEZE = () => mkS({ kind: 'freeze', ok: (g, p) => !!topFoe(g, p) || W3.smRelightOk(g, p), text: '相手のATK最大の召喚体を凍結する。(次の相手ターン、攻撃できない)\n【照明替え】いちばん多い色が3つ以上なら、2つ消して、いちばん少ない色を1つ増やす。', act: (g, c) => { const t = topFoe(g, c.player); if (t) g.freeze(t); g.stageRelight(c.player); } });
const S_SALV = () => mkS({ kind: 'salvage', ok: okSalv, text: '自分の墓地から三幕劇場のカードを1枚手札に加える。(1ターン1度)', act: (g, c) => { salv(g, c.player); } });

const T_DOWN = () => mkT({ kind: 'debuff', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKを、このターン「80+40×灯数」下げる。', act: (g, c) => g.addMod(c.ev.attacker, -(80 + 40 * nAct(g, c.player)), false) });
const T_KILL = () => mkT({ kind: 'destroy', text: '相手の攻撃宣言時：灯数が3なら攻撃してきた召喚体を破壊する。そうでなければそのATKをこのターン200下げる。', act: (g, c) => { if (nAct(g, c.player) >= 3 && !g.immune(c.ev.attacker)) g.destroy(c.ev.attacker, 'effect'); else g.addMod(c.ev.attacker, -200, false); } });
const T_SUM = () => mkT({ kind: 'burn', trig: 'summon', when: (g, c) => c.ev.player !== c.player && c.ev.mon.onField, text: '相手の召喚時：相手に「100+25×灯数」ダメージを与える。', act: (g, c) => g.burn(1 - c.player, 100 + 25 * nAct(g, c.player)) });
const T_HEAL = () => mkT({ kind: 'heal', text: '相手の攻撃宣言時：自分のHPを200回復する。', act: (g, c) => g.heal(c.player, 200) });
const T_LOST = () => mkT({ kind: 'draw', trig: 'destroyed', when: (g, c) => c.ev.player === c.player, ok: (g, p) => g.p[p].deck.length > 0, text: '自分の召喚体が破壊されたとき：カードを1枚引く。', act: (g, c) => drawN(g, c.player, 1) });
const T_FREEZE = () => mkT({ kind: 'freeze', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン100下げ、凍結する。', act: (g, c) => { g.addMod(c.ev.attacker, -100, false); g.freeze(c.ev.attacker); } });

/* ---- 召喚体(各3枚) ---- */
def({ id: 'smprompter', name: 'プロンプター', atk: 100,
  monster: mkM({ kind: 'search', text: '召喚時：山札から三幕劇場の召喚体を1枚手札に加える。(同名1ターン1度)\n' + FIN + 'カードを1枚引く。', sum: { ok: (g, p) => okSearchM(g, p), act: (g, c) => { g.search(c.player, (i) => STG(i) && !!i.def.monster); } }, finLabel: 'カードを1枚引く', finOk: (g, p) => g.p[p].deck.length > 0, fin: (g, m) => drawN(g, m.owner, 1) }),
  magic: S_DRAW(), trap: T_DOWN() });
def({ id: 'smlead', name: '主演俳優', atk: 150,
  monster: mkM({ kind: 'buff', text: '召喚時：灯数が2以上なら、このカードのATKを永続+100する。(同名1ターン1度)\n' + FIN + '相手に150ダメージを与える。', sum: { ok: (g, p) => nAct(g, p) >= 2, act: (g, c) => g.addMod(c.mon, 100, true) }, finLabel: '相手に150ダメージ', fin: (g, m) => { g.burn(1 - m.owner, 150); } }),
  magic: S_BUFF(), trap: T_KILL() });
def({ id: 'smcritic', name: '辛口の評論家', atk: 100,
  monster: mkM({ kind: 'debuff', text: FIN + '相手のATK最大の召喚体のATKを、永続で200下げる。', finLabel: '相手のATK最大の召喚体を永続-200', finOk: (g, p) => !!topFoe(g, p), fin: (g, m) => { const t = topFoe(g, m.owner); if (t) g.addMod(t, -200, true); } }),
  magic: S_SNIPE(), trap: T_SUM() });
def({ id: 'smstagehand', name: '黒子', atk: 50,
  monster: mkM({ kind: 'trap', text: '召喚時：仕掛けが2枚以下なら、山札から三幕劇場のカードを1枚、仕掛けとして伏せる(紫+1)。そのあと【照明替え】。(同名1ターン1度)\n' + FIN + '自分の墓地から三幕劇場のカードを1枚手札に加える。', sum: { ok: (g, p) => (g.p[p].traps.length <= 2 && g.deckHas(p, STG)) || W3.smRelightOk(g, p), act: (g, c) => { if (g.p[c.player].traps.length <= 2 && g.deckHas(c.player, STG)) g.setFromDeck(c.player, STG); g.stageRelight(c.player); } }, finLabel: '墓地の三幕劇場のカードを1枚手札に', finOk: (g, p) => okSalv(g, p), fin: (g, m) => { salv(g, m.owner); } }),
  magic: S_SET(), trap: T_LOST() });
def({ id: 'smcurtain', name: '緞帳係', atk: 100,
  monster: mkM({ kind: 'freeze', text: FIN + '自分のHPを250回復する。', finLabel: '自分のHPを250回復', fin: (g, m) => { g.heal(m.owner, 250); } }),
  magic: S_FREEZE(), trap: T_FREEZE() });
def({ id: 'smaudience', name: '幻覚の観客', atk: 100,
  monster: mkM({ kind: 'burn', text: FIN + '相手の手札をランダムに1枚捨てさせる。', finLabel: '相手の手札をランダムに1枚捨てさせる', finOk: (g, p) => g.p[1 - p].hand.length > 0, fin: (g, m) => { g.discardRandom(1 - m.owner, 1); } }),
  magic: S_BURN(), trap: T_HEAL() });
def({ id: 'smdirector', name: '演出家', atk: 150,
  monster: mkM({ kind: 'revive', text: FIN + '自分の召喚体すべてのATKをこのターン+50する。', finLabel: '自分の召喚体すべてのATKをこのターン+50', fin: (g, m) => { for (const x of ownMons(g, m.owner)) g.addMod(x, 50, false); } }),
  magic: S_REVIVE(), trap: T_DOWN() });
def({ id: 'smtemplate', name: '定型句の亡霊', atk: 100,
  monster: mkM({ kind: 'draw', text: FIN + '自分の墓地からATK150以下の三幕劇場の召喚体を1体、特殊召喚する。', finLabel: '墓地のATK150以下の劇団員を1体、特殊召喚', finOk: (g, p) => revOk(g, p, 150), fin: (g, m) => { g.revive(m.owner, (i) => STG(i) && i.def.monster && i.def.atk <= 150); } }),
  magic: S_HEAL(), trap: T_LOST() });
def({ id: 'smapology', name: '丁重な辞退', atk: 100,
  monster: mkM({ kind: 'debuff', text: FIN + '相手の召喚体すべてのATKを、このターン150下げる。', finLabel: '相手の召喚体すべてのATKをこのターン-150', finOk: (g, p) => foes(g, p).length > 0, fin: (g, m) => { for (const x of foes(g, m.owner)) g.addMod(x, -150, false); } }),
  magic: S_SALV(), trap: T_KILL() });
def({ id: 'smscript', name: '台本の幻覚', atk: 100,
  monster: mkM({ kind: 'burn', text: FIN + '相手に「50×(相手の伏せ札+1)」ダメージを与える。', finLabel: '相手に「50×(相手の伏せ札+1)」ダメージ', fin: (g, m) => { g.burn(1 - m.owner, 50 * (g.p[1 - m.owner].traps.length + 1)); } }),
  magic: S_SEARCH(), trap: T_SUM() });

W3.STAGE_MAIN = raw.map((d) => d.id);
/* ---- エクストラ(v3.26): 黒幕。素材は劇団員だけ、効果もカウンターと上演にしか働かないので、ほかのデッキへの出張はできない ---- */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const XMAT = (g, m) => !!m.def.stage && !m.def.extra;
const lowKey = (g, p) => { const c = g.stageCnt(p); let k = 'S'; for (const x of ['M', 'T']) if (c[x] < c[k]) k = x; return k; };
const FINALE_BURN = 50;
W3.smAfterPlay = (g, m) => { if (g.over) return; const p = m.owner; if (g.p[p].field.some((x) => !x.ctrl && x.def.id === 'xsmfinale')) { g.logOn && g.L(`${g.nm(p)}：終幕の演出者 — 上演のたびに${FINALE_BURN}ダメージ`); g.burn(1 - p, FINALE_BURN); } };
raw.push({ id: 'xsmpuller', name: '糸を引く者', theme: '劇', stage: true, atk: 150, n: {}, magic: NO_MAGIC, trap: NO_TRAP,
  extra: { theme: '劇', n: 2, noReuse: true, exclusive: true, matFn: XMAT },
  monster: { kind: 'buff', opt: false, text: '【合成: 三幕劇場の劇団員 2体】\n合成召喚時：金・青・紫のカウンターを1つずつ得る。\n自分のターン開始時：いちばん少ない色のカウンターを1つ得る。',
    on: { SUMMON: (g, m, ev) => ev.mon === m }, resolve: (g, c) => { const p = c.mon.owner; for (const k of ['S', 'M', 'T']) g.stageAdd(p, k); g.logOn && g.L(`${g.nm(p)}：糸を引く者 — 金・青・紫を1つずつ得る`); },
    turnStart: (g, m) => { const k = lowKey(g, m.owner); g.stageAdd(m.owner, k); g.logOn && g.L(`${g.nm(m.owner)}：糸を引く者 — ${{ S: '金', M: '青', T: '紫' }[k]}を1つ得る`); } } });
raw.push({ id: 'xsmfinale', name: '終幕の演出者', theme: '劇', stage: true, atk: 250, n: {}, magic: NO_MAGIC, trap: NO_TRAP,
  extra: { theme: '劇', n: 3, noReuse: true, exclusive: true, matFn: XMAT },
  monster: { kind: 'destroy', text: '【合成: 三幕劇場の劇団員 3体】\n自分の劇団員が【上演】を使うたび、相手に' + FINALE_BURN + 'ダメージを与える。\n' + FIN + '相手のATK最大の召喚体を破壊する。',
    ability: { label: '【上演】相手のATK最大の召喚体を破壊', can: (g, m) => g.stageSets(m.owner) >= 1 && !!topFoe(g, m.owner), resolve: (g, m) => { const t = topFoe(g, m.owner); if (!t || !g.stagePay(m.owner)) return; g.logOn && g.L(`${g.nm(m.owner)}：> 上演(金・青・紫を1つずつ消費)`); g.destroy(t, 'effect'); W3.smAfterPlay(g, m); } } } });
W3.STAGE_DEFS = raw;
})();
