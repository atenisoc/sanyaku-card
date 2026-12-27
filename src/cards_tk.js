/* 物の塚 v3.42(プレビュー試作): 捨てられ、忘れられた物が塚に積もる。力のないものが、積もった数だけ力になる。
 * 【塚】このテーマの札は元の攻撃力が0。召喚できるのは、自分の墓地が1枚以上で、すべて攻撃力0のときだけ。
 *       攻撃力は「自分の墓地の攻撃力0の枚数×10」(飾り)。
 * 【段】= 自分の墓地の攻撃力0の枚数 ÷ 5(切り捨て)。効果の大きさは段で決まる。段を使う効果は同名1ターンに1度。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const ownBroken = (g, c) => c.ev.player === c.player;
const Z0 = (i) => i.def.atk === 0;
const zc = (g, p) => g.p[p].grave.filter(Z0).length;
const dan = (g, p) => Math.floor(zc(g, p) / 5);
const dirty = (g, p) => g.p[p].grave.length === 0 || g.p[p].grave.some((i) => !Z0(i));
W3.TK_ZC = zc; W3.TK_DAN = dan; W3.TK_DIRTY = dirty;
const raw = [];
const CT = '【塚】墓地が1枚以上で、すべて攻撃力0のときだけ召喚できる。攻撃力は墓地の攻撃力0の枚数×10。召喚時、同じ数だけHPを回復する。\n';
const HEAL_K = 10;   // 召喚時の回復 = 墓地の攻撃力0の枚数 × HEAL_K
const bonus = (g, m) => zc(g, m.owner) * 10;
const def = (o) => { o.monster.text = CT + o.monster.text; o.monster.selfBonus = bonus; o.monster.sumHeal = (g, m) => zc(g, m.owner) * HEAL_K; raw.push(Object.assign({ theme: '塚', tk: true, atk: 0, n: {}, sumWhy: (g, p) => (g.p[p].grave.length === 0 ? '墓地が空です。先に呪文か仕掛けを1枚使うか、他の札を召喚して、墓地を作ってください' : '墓地に攻撃力0でないカードがあります(錆びた裁ち鋏で除外できます)'), sumCond: (g, p) => dirty(g, p) }, o)); };
const pickFoe = (g, c, k, label, f) => { const l = foe(g, c).filter(f || (() => true)); return l.length ? g.pick(c.player, 'debuff', label || '対象を選択', l, { def: c.def, k }) : null; };
const pickOwn = (g, c, k, label, f) => { const l = own(g, c).filter(f || (() => true)); return l.length ? g.pick(c.player, 'buff', label || '対象を選択', l, { def: c.def, k }) : null; };
const draw1 = (g, p) => { if (g.p[p].deck.length) g.draw(p, 1); };
const negAtk = (g, c) => oppAtk(c) && c.ev.attacker.onField;
/* 段を使う効果は、同名で1ターンに1度(召喚・呪文・仕掛けをまたいで数える) */
const free = (g, p, id) => g.limitUsed(p, 'tk_' + id) < 1;
const use = (g, p, id) => g.limitInc(p, 'tk_' + id);
const millOpp = (g, p, n) => { const O = g.p[1 - p]; const k = Math.min(n, O.deck.length); if (k > 0) { g.mill(1 - p, k); g.stat('tkMill', p, k); } };
const toGraveFromDeck = (g, p, f, label) => { const l = U(g.p[p].deck.filter(f)); if (!l.length) return false; const t = g.pick(p, 'card', label, l); const inst = t && g.p[p].deck.find((i) => i.id === t.id); if (inst) { g.move(inst, 'grave'); return true; } return false; };
const salvage = (g, p, f, label) => { const l = g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f)); if (!l.length) return false; const t = g.pick(p, 'card', label, l); const inst = t && g.p[p].grave.find((i) => i.id === t.id); if (inst) { g.salvageInst(p, inst); return true; } return false; };
const sweep = (g, p) => { const l = g.p[p].grave.filter((i) => !Z0(i)); for (const i of l) g.banishInst(i); if (l.length) g.stat('tkSweep', p, l.length); return l.length; };
const whyDan = (id) => (g, c) => (dan(g, c.player) < 1 ? `【段】が1以上のときだけ使えます(墓地の攻撃力0が5枚以上。今${zc(g, c.player)}枚)` : !free(g, c.player, id) ? 'この札の効果は、同名で1ターンに1度だけです' : '');
const D1 = '(同名1ターンに1度)';

/* ---- 下級(8種) ---- */
def({ id: 'tkbowl', name: '欠けた茶碗',
  monster: { kind: 'selfmill', text: '召喚時：自分の山札の上から2枚を墓地へ送る。', on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[m.owner].deck.length > 2 }, opt: true, resolve: (g, c) => { g.mill(c.player, 2); } },
  magic: { kind: 'selfmill', text: 'デッキから攻撃力0のカード1枚を選んで墓地へ送る。', can: (g, c) => g.deckHas(c.player, Z0), resolve: (g, c) => { toGraveFromDeck(g, c.player, Z0, '墓地へ送る攻撃力0のカードを選択'); } },
  trap: { kind: 'selfmill', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の山札の上から2枚を墓地へ送る。', cond: (g, c) => ownBroken(g, c) && g.p[c.player].deck.length > 2, resolve: (g, c) => { g.mill(c.player, 2); } } });
def({ id: 'tkkey', name: '持ち主のない鍵',
  monster: { kind: 'mill', text: '召喚時：相手の山札の上から【段】の枚数を墓地へ送る。' + D1, on: { SUMMON: (g, m, ev) => ev.mon === m && dan(g, m.owner) > 0 && free(g, m.owner, 'tkkey') }, opt: true, resolve: (g, c) => { use(g, c.player, 'tkkey'); millOpp(g, c.player, dan(g, c.player)); } },
  magic: { kind: 'mill', text: '相手の山札の上から【段】の枚数を墓地へ送る。' + D1, why: whyDan('tkkey'), can: (g, c) => dan(g, c.player) > 0 && free(g, c.player, 'tkkey') && g.p[1 - c.player].deck.length > 0, resolve: (g, c) => { use(g, c.player, 'tkkey'); millOpp(g, c.player, dan(g, c.player)); } },
  trap: { kind: 'mill', trig: 'summon', text: '相手の召喚時：相手の山札の上から1枚を墓地へ送る。', cond: (g, c) => oppAtk(c) && g.p[1 - c.player].deck.length > 0, resolve: (g, c) => { millOpp(g, c.player, 1); } } });
def({ id: 'tkbell', name: '割れた風鈴',
  monster: { kind: 'burn', text: '召喚時：相手に【段】×50のダメージ。' + D1, on: { SUMMON: (g, m, ev) => ev.mon === m && dan(g, m.owner) > 0 && free(g, m.owner, 'tkbell') }, opt: true, resolve: (g, c) => { use(g, c.player, 'tkbell'); g.damage(1 - c.player, dan(g, c.player) * 50); } },
  magic: { kind: 'burn', text: '相手に【段】×50のダメージ。' + D1, why: whyDan('tkbell'), can: (g, c) => dan(g, c.player) > 0 && free(g, c.player, 'tkbell'), resolve: (g, c) => { use(g, c.player, 'tkbell'); g.damage(1 - c.player, dan(g, c.player) * 50); } },
  trap: { kind: 'burn', trig: 'attack', text: '相手の攻撃宣言時：相手に【段】×50のダメージ。' + D1, cond: (g, c) => negAtk(g, c) && dan(g, c.player) > 0 && free(g, c.player, 'tkbell'), resolve: (g, c) => { use(g, c.player, 'tkbell'); g.damage(1 - c.player, dan(g, c.player) * 50); } } });
def({ id: 'tkwatch', name: '止まった懐中時計',
  monster: { kind: 'debuff', hint: 'debuff', text: '召喚時：相手のモンスター1体の攻撃力を、このターン【段】×50下げる。', on: { SUMMON: (g, m, ev) => ev.mon === m && dan(g, m.owner) > 0 && g.p[1 - m.owner].field.length > 0 }, opt: true, resolve: (g, c) => { const t = pickFoe(g, c, 'M', '攻撃力を下げる対象'); if (t) g.addMod(t, -dan(g, c.player) * 50, false); } },
  magic: { kind: 'freeze', hint: 'debuff', text: '相手のモンスター1体を凍結する。(次の相手ターン、攻撃できない)', can: (g, c) => foe(g, c).length > 0, resolve: (g, c) => { const t = pickFoe(g, c, 'S', '凍結する対象'); if (t) g.freeze(t); } },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: negAtk, resolve: (g, c) => { c.ev.negated = true; } } });
def({ id: 'tkglove', name: '片方だけの手袋',
  monster: { kind: 'draw', text: '召喚時：カードを1枚引く。', on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[m.owner].deck.length > 1 }, opt: true, resolve: (g, c) => draw1(g, c.player) },
  magic: { kind: 'draw', text: 'カードを2枚引き、そのあと手札を1枚墓地へ送る。', can: (g, c) => g.p[c.player].deck.length > 2, resolve: (g, c) => { g.draw(c.player, 2); if (g.p[c.player].hand.length) g.discard(c.player, 1); } },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：カードを1枚引く。', cond: (g, c) => ownBroken(g, c) && g.p[c.player].deck.length > 1, resolve: (g, c) => draw1(g, c.player) } });
/* 掃除役: この札だけは、墓地が汚れていても召喚できる */
raw.push({ id: 'tkscissors', name: '錆びた裁ち鋏', theme: '塚', tk: true, atk: 0, n: {},
  monster: { kind: 'purify', selfBonus: bonus, text: '【塚】攻撃力は墓地の攻撃力0の枚数×10。(この札は、墓地が汚れていても召喚できる)\n召喚時：自分の墓地の「攻撃力0でないカード」をすべて除外する。', on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[m.owner].grave.some((i) => !Z0(i)) }, resolve: (g, c) => { sweep(g, c.player); } },
  magic: { kind: 'purify', text: '自分の墓地の「攻撃力0でないカード」をすべて除外する。そのあと、カードを1枚引く。', can: (g, c) => g.p[c.player].grave.some((i) => !Z0(i)) || g.p[c.player].deck.length > 1, resolve: (g, c) => { sweep(g, c.player); draw1(g, c.player); } },
  trap: { kind: 'purify', trig: 'summon', text: '相手の召喚時：相手の墓地のカードを2枚まで除外する。', cond: (g, c) => oppAtk(c) && g.p[1 - c.player].grave.length > 0, resolve: (g, c) => { const G = g.p[1 - c.player].grave; for (let k = 0; k < 2 && G.length; k++) g.banishInst(G[G.length - 1]); } } });
def({ id: 'tkcamera', name: '古い写真機',
  monster: { kind: 'salvage', hint: 'card', text: '召喚時：自分の墓地の攻撃力0のカード1枚を手札に加える。', on: { SUMMON: (g, m, ev) => ev.mon === m && !g.graveDenied(m.owner) && g.p[m.owner].grave.some(Z0) }, opt: true, resolve: (g, c) => { salvage(g, c.player, Z0, '手札に加える攻撃力0のカードを選択'); } },
  magic: { kind: 'salvage', hint: 'card', text: '自分の墓地の攻撃力0のカード1枚を手札に加える。', can: (g, c) => !g.graveDenied(c.player) && g.p[c.player].grave.some(Z0), resolve: (g, c) => { salvage(g, c.player, Z0, '手札に加える攻撃力0のカードを選択'); } },
  trap: { kind: 'bounce', trig: 'attack', text: '相手の攻撃宣言時：攻撃された自分のモンスターを手札に戻す。(攻撃は空振りになる)', cond: (g, c) => negAtk(g, c) && !!c.ev.target && c.ev.target.onField && c.ev.target.owner === c.player, resolve: (g, c) => { if (c.ev.target && c.ev.target.onField) { g.bounce(c.ev.target); c.ev.negated = true; } } } });
def({ id: 'tkfox', name: '塚守の狐面',
  monster: { kind: 'guard', text: '召喚時：次の相手ターンの終わりまで、このカードは戦闘で破壊されない。', on: { SUMMON: (g, m, ev) => ev.mon === m }, resolve: (g, c) => { if (c.mon && c.mon.onField) c.mon.bimmTo = g.turn + 1; } },
  magic: { kind: 'guard', hint: 'buff', text: '自分のモンスター1体を選ぶ。次の相手ターンの終わりまで、戦闘で破壊されない。', can: (g, c) => own(g, c).length > 0, resolve: (g, c) => { const t = pickOwn(g, c, 'S', '守る対象'); if (t) t.bimmTo = g.turn + 1; } },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にし、自分の山札の上から1枚を墓地へ送る。', cond: negAtk, resolve: (g, c) => { c.ev.negated = true; if (g.p[c.player].deck.length > 1) g.mill(c.player, 1); } } });

/* ===== エクストラ(2種): 塚が高くなると現れる ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const onEx = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const MAT = (g, m) => !!m.def.tk && !m.def.extra;
raw.push({ id: 'xtklamp', name: '塚の灯', theme: '塚', tk: true, atk: 0, n: {}, magic: NO_MAGIC, trap: NO_TRAP,
  extra: { theme: '塚', n: 2, noReuse: true, exclusive: true, matFn: MAT, condFn: (g, p) => (dan(g, p) >= 1 ? null : '【段】が1以上(墓地の攻撃力0が5枚以上)必要') },
  monster: { kind: 'burn', selfBonus: bonus, text: '【合成: 物の塚の下級 2体／段1以上】\n祠に、ひとりでに灯りがともる。神が現れる前の気配。攻撃力は墓地の攻撃力0の枚数×10。\n合成召喚時：自分の山札の上から3枚を墓地へ送る。\n自分のターン終了時：相手に【段】×50のダメージ。', on: { SUMMON: (g, m, ev) => onEx(g, m, ev) && g.p[m.owner].deck.length > 3 }, resolve: (g, c) => { g.mill(c.player, 3); },
    endHarm: (g, m) => { const d = dan(g, m.owner); if (d > 0) { g.damage(1 - m.owner, d * 50); g.stat('tkLamp', m.owner); } } } });
raw.push({ id: 'xtkgod', name: '忘れ塚の神', theme: '塚', tk: true, atk: 0, n: {}, magic: NO_MAGIC, trap: NO_TRAP,
  extra: { theme: '塚', n: 2, noReuse: true, exclusive: true, matFn: MAT, condFn: (g, p) => (dan(g, p) >= 3 ? null : '【段】が3以上(墓地の攻撃力0が15枚以上)必要') },
  monster: { kind: 'mill', selfBonus: bonus, text: '【合成: 物の塚の下級 2体／段3以上】\n名を忘れられ、自らも塚に来た神。いまは、来るものすべてを迎え入れる。攻撃力は墓地の攻撃力0の枚数×10。\n召喚時：カードを1枚ドローする。\nこのカードは戦闘では破壊されない。\n1ターンに1度：相手の山札の上から【段】の枚数を、墓地へ迎える。', on: { SUMMON: onEx }, resolve: (g, c) => { if (c.mon && c.mon.onField) c.mon.bimmTo = 1e9; draw1(g, c.player); },
    ability: { label: '【迎え】相手の山札の上から【段】の枚数を墓地へ', can: (g, m) => dan(g, m.owner) > 0 && g.p[1 - m.owner].deck.length > 0, resolve: (g, m) => { millOpp(g, m.owner, dan(g, m.owner)); g.stat('tkGod', m.owner); } } } });

/* COMの使い方(公開情報だけで判断) */
W3.tkScore = (g, p, o, d) => {
  const P = g.p[p], O = g.p[1 - p], D = dan(g, p), n = zc(g, p), id = d.id;
  if (o.act === 'fusion') return id === 'xtkgod' ? 135 : (P.field.some((m) => m.def.id === 'xtklamp') ? 20 : 112);
  const lows = P.field.filter((m) => m.def.tk && !m.def.extra).length;
  if (o.act === 'summon') {
    if (id === 'tkkey') return D > 0 && free(g, p, 'tkkey') ? 82 + D * 8 : 46;
    if (id === 'tkbell') return D > 0 && free(g, p, 'tkbell') ? 60 + D * 6 : 44;
    if (id === 'tkbowl') return P.deck.length > 8 ? 78 : 30;
    if (id === 'tkglove') return 66;
    if (id === 'tkcamera') return 52;
    if (id === 'tkfox') return 58 + (O.field.length ? 10 : 0);
    if (id === 'tkwatch') return 50 + (D > 0 && O.field.length ? 14 : 0);
    if (id === 'tkscissors') return P.grave.some((i) => !Z0(i)) ? 120 : 42;
    return null;
  }
  if (o.act === 'magic') {
    if (id === 'tkscissors') return P.grave.some((i) => !Z0(i)) ? 125 : 12;
    if (id === 'tkbowl') return P.grave.length === 0 ? 115 : (n % 5 === 4 ? 70 : 34);
    if (id === 'tkkey') return D >= 2 && lows > 0 && !g.canSummon(p) ? 60 + D * 6 : (D >= 3 ? 40 : 8);
    if (id === 'tkbell') return D >= 3 && O.hp <= D * 50 ? 200 : 10;
    return null;
  }
  return null;
};
/* ---- 水銀の巡礼者(プレビュー試作・制限カード=デッキに1枚): 何度倒しても、流れ戻ってくる追手。物の塚とは無関係(専用デッキができたら別ファイルへ移す) ---- */
raw.push({ id: 'mqpilgrim', name: '水銀の巡礼者', theme: '汎', atk: 150, n: {}, limit1: true,
  monster: { kind: 'revive', directAtk: true,
    text: 'このカードの攻撃は、相手の場にモンスターがいても、必ずダイレクトアタックになる。\n【墓地から・1ターンに1度】自分の準備フェイズ、このカードが墓地にあるとき：手札を1枚墓地へ送り、このカードを墓地から場に戻せる。',
    graveAct: { label: '水銀の巡礼者を墓地から戻す(手札1枚を墓地へ)', can: (g, p, inst) => g.canSummon(p) && !g.graveLimited(p) && g.revivable(inst) && g.p[p].hand.length > 0,
      run: (g, p, inst) => { g.discardOwn(p, 1); const m = g.reviveInst(p, inst); if (m) { g.stat('mqBack', p); g.logOn && g.L(`${g.nm(p)}：水銀の巡礼者が、墓地から流れ戻った`); } g.flush(); } } },
  magic: { kind: 'burn', text: '相手に100ダメージを与える。', resolve: (g, c) => g.burn(1 - c.player, 100) },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：カードを1枚引く。', cond: (g, c) => ownBroken(g, c) && g.p[c.player].deck.length > 0, resolve: (g, c) => draw1(g, c.player) } });
/* ---- 水銀の盾(プレビュー試作): 水銀の巡礼者の仲間。守り用。戦闘で1度だけ破壊されず、戦闘ダメージも通さない ---- */
raw.push({ id: 'mqshield', name: '水銀の盾', theme: '汎', atk: 100, n: {},
  monster: { kind: 'wall', noBDmg: 9900000 /* 回数*100000+量。量0=無制限。true だと「1点だけ防ぐ」になる(不具合の原因だった) */, text: 'このカードは、戦闘では1度だけ破壊されない。\nこのカードが戦闘するとき、自分は戦闘ダメージを受けない。', on: { SUMMON: (g, m, ev) => ev.mon === m }, resolve: (g, c) => { if (c.mon && c.mon.onField) c.mon.bguard = (c.mon.bguard || 0) + 1; } },
  magic: { kind: 'heal', text: '自分のHPを150回復する。', resolve: (g, c) => g.heal(c.player, 150) },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: negAtk, resolve: (g, c) => { c.ev.negated = true; } } });
/* ---- 水銀の巡礼者を「墓地へ送る」仲間3種(プレビュー試作)。手札に加えるサーチは趣旨に合わないので作らない(ユーザー指示): 墓地に落とせば、次の準備フェイズに流れ戻る ---- */
const mqFind = (g, p, zones) => { for (const z of zones) { const i = g.p[p][z].find((x) => x.def.id === 'mqpilgrim'); if (i) return i; } return null; };
const mqSend = (g, p, zones) => { const i = mqFind(g, p, zones); if (!i) return false; const from = i.zone; g.move(i, 'grave'); g.stat('mqSend', p); g.logOn && g.L(`${g.nm(p)}：水銀の巡礼者が、${from === 'deck' ? '山札' : '除外'}から墓地へ流れ着いた`); return true; };
const mqHas = (zones) => (g, p) => !!mqFind(g, p, zones);
raw.push({ id: 'mqdrop', name: '水銀のしずく', theme: '汎', atk: 50, n: {},
  monster: { kind: 'tutor', text: '召喚時：自分の山札から「水銀の巡礼者」1枚を墓地へ送る。', on: { SUMMON: (g, m, ev) => ev.mon === m && mqHas(['deck'])(g, m.owner) }, resolve: (g, c) => mqSend(g, c.player, ['deck']) },
  magic: { kind: 'tutor', text: '自分の山札か除外から「水銀の巡礼者」1枚を墓地へ送る。', can: (g, c) => mqHas(['deck', 'banish'])(g, c.player), resolve: (g, c) => mqSend(g, c.player, ['deck', 'banish']) },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：カードを1枚引く。', cond: (g, c) => ownBroken(g, c) && g.p[c.player].deck.length > 0, resolve: (g, c) => draw1(g, c.player) } });
raw.push({ id: 'mqpool', name: '銀の水たまり', theme: '汎', atk: 100, n: {},
  monster: { kind: 'tutor', text: 'このカードが破壊されたとき：自分の山札か除外から「水銀の巡礼者」1枚を墓地へ送る。', on: { DESTROYED: (g, m, ev) => ev.mon === m && mqHas(['deck', 'banish'])(g, m.owner) }, resolve: (g, c) => mqSend(g, c.player, ['deck', 'banish']) },
  magic: { kind: 'tutor', text: '除外されている自分の「水銀の巡礼者」1枚を墓地へ戻す。', can: (g, c) => mqHas(['banish'])(g, c.player), resolve: (g, c) => mqSend(g, c.player, ['banish']) },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: negAtk, resolve: (g, c) => { c.ev.negated = true; } } });
raw.push({ id: 'mqrain', name: '流れ集う雨', theme: '汎', atk: 0, n: {},
  monster: { kind: 'loot', text: '召喚時：カードを1枚引き、その後、手札を1枚墓地へ送る。', on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[m.owner].deck.length > 0 }, resolve: (g, c) => { draw1(g, c.player); if (g.p[c.player].hand.length) g.discardOwn(c.player, 1); } },
  magic: { kind: 'selfmill', text: '自分の山札の上から3枚を墓地へ送る。', can: (g, c) => g.p[c.player].deck.length > 3, resolve: (g, c) => g.mill(c.player, 3) },
  trap: { kind: 'selfmill', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の山札の上から2枚を墓地へ送る。', cond: (g, c) => ownBroken(g, c) && g.p[c.player].deck.length > 2, resolve: (g, c) => g.mill(c.player, 2) } });
/* ---- 水銀の返し波(プレビュー試作): 大きな壁を立てる代わりに、仕掛けで守る。場にただ1体の召喚体を攻撃で倒されたときだけ使える(限定) + 1枚引く ---- */
raw.push({ id: 'mqwave', name: '水銀の返し波', theme: '汎', atk: 100, n: {},
  monster: { kind: 'none', text: '効果なし。' },
  magic: { kind: 'loot', text: '手札を1枚墓地へ送り、カードを1枚引く。', can: (g, c) => g.p[c.player].hand.length > 1 && g.p[c.player].deck.length > 0, resolve: (g, c) => { if (!g.p[c.player].hand.length) return; g.discardOwn(c.player, 1); draw1(g, c.player); } },
  trap: { kind: 'removal', trig: 'destroyed', hint: 'kill', text: '相手の攻撃で、自分の場にただ1体だけいたモンスターが戦闘で破壊されたとき：攻撃してきたモンスターを破壊し、カードを1枚引く。',
    cond: (g, c) => ownBroken(g, c) && c.ev.reason === 'battle' && !!c.ev.by && c.ev.by.onField && g.p[c.player].field.length === 0,
    resolve: (g, c) => { const a = c.ev.by; if (a && a.onField) g.destroy(a, 'effect'); draw1(g, c.player); g.stat('mqWave', c.player); } } });
/* ---- 果たし状の使者(2026-12-26 プレビュー試作・ユーザー案): 召喚すると、相手の山札でいちばん強い札を相手の場に呼び出してしまう。単体では損。破壊・奪取・攻撃力の書き換えなどと組み合わせる札。どのデッキにも入れていない(デッキ構築用) ---- */
const dlTop = (g, q) => { const D = g.p[q].deck.filter((i) => !i.def.extra && !i.def.god); if (!D.length) return []; const mx = Math.max.apply(null, D.map((i) => i.def.atk || 0)); return D.filter((i) => (i.def.atk || 0) === mx); };
raw.push({ id: 'duelletter', name: '果たし状の使者', theme: '汎', atk: 300, n: {},
  monster: { kind: 'gift', text: '召喚時：相手の山札から、攻撃力が最も高いカード1枚を、相手の場に特殊召喚する。(同じ攻撃力が複数あるときは、その中からランダム)', on: { SUMMON: (g, m, ev) => ev.mon === m && g.canSummon(1 - m.owner) && dlTop(g, 1 - m.owner).length > 0 },
    resolve: (g, c) => { const q = 1 - c.player; if (!g.canSummon(q)) return; const t = dlTop(g, q); if (!t.length) return; g.infoN++; const inst = t[Math.floor(g.rng() * t.length)]; if (g.summon(q, inst, 'special')) { g.shuffle(g.p[q].deck); g.stat('dlGift', c.player); } } },
  magic: { kind: 'draw', text: 'カードを1枚ドローする。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => { draw1(g, c.player); } },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: negAtk, resolve: (g, c) => { c.ev.negated = true; } } });
/* ==== Zero(仮)(2026-12-26 プレビュー試作・ユーザー案) ====
 * 共通効果【空】: 召喚時、自分の手札と仕掛けが両方0枚なら〇〇。最後の1枚を召喚すると、その札はもう手札に無いので条件を満たす。
 * ドロー・サーチは手札が戻るので、出す順番を考えるデッキ。呪文=使い切りの利益(手札を減らす)、エクストラ=下級2体で合成(手札を使わない)。テーマは共通(汎)。 */
const zz = (g, p) => g.p[p].hand.length === 0 && g.p[p].traps.length === 0;
const ZH = (i) => !!i.def.zh && !i.def.extra;
const zOn = (extra) => ({ SUMMON: (g, m, ev) => ev.mon === m && zz(g, m.owner) && (!extra || extra(g, m)) });
const zFoe = (g, c) => g.p[1 - c.player].field.slice();
const KU = '【空】召喚時、自分の手札と仕掛けが両方0枚なら：';
const zdef = (o) => raw.push(Object.assign({ theme: '汎', zh: true, n: {} }, o));
zdef({ id: 'zhblade', name: '空手の斬り手', atk: 150,
  monster: { kind: 'removal', hint: 'kill', opt: true, text: KU + '相手の召喚体1体を破壊する。', on: zOn((g, m) => g.p[1 - m.owner].field.length > 0), target: zFoe, resolve: (g, c) => { if (c.target) { g.destroy(c.target, 'effect'); g.stat('zhKu', c.player); } } },
  magic: { kind: 'burn', text: '相手に100ダメージを与える。', can: () => true, resolve: (g, c) => { g.burn(1 - c.player, 100); } },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: negAtk, resolve: (g, c) => { c.ev.negated = true; } } });
zdef({ id: 'zhpush', name: '空手の払い手', atk: 100,
  monster: { kind: 'bounce', hint: 'debuff', opt: true, text: KU + '相手の召喚体1体を持ち主の手札に戻す。', on: zOn((g, m) => g.p[1 - m.owner].field.length > 0), target: zFoe, resolve: (g, c) => { if (c.target && g.bounce(c.target)) g.stat('zhKu', c.player); } },
  magic: { kind: 'loot', text: 'カードを1枚ドローし、手札を1枚捨てる。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => { draw1(g, c.player); if (g.p[c.player].hand.length) g.discardOwn(c.player, 1); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン-100する。', cond: negAtk, resolve: (g, c) => g.addMod(c.ev.attacker, -100, false) } });
zdef({ id: 'zhdraw', name: '空手の読み手', atk: 50,
  monster: { kind: 'draw', text: KU + 'カードを2枚ドローする。', on: zOn((g, m) => g.p[m.owner].deck.length > 0), resolve: (g, c) => { g.draw(c.player, 2); g.stat('zhKu', c.player); } },
  magic: { kind: 'draw', text: 'カードを1枚ドローする。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => { draw1(g, c.player); } },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分の召喚体が破壊されたとき：カードを1枚ドローする。', cond: (g, c) => ownBroken(g, c) && g.p[c.player].deck.length > 0, resolve: (g, c) => { draw1(g, c.player); } } });
zdef({ id: 'zhseek', name: '空手の探し手', atk: 50,
  monster: { kind: 'search', text: KU + 'デッキから【空】を持つカード1枚を手札に加える。', on: zOn((g, m) => g.deckHas(m.owner, ZH)), resolve: (g, c) => { if (g.search(c.player, ZH)) g.stat('zhKu', c.player); } },
  magic: { kind: 'burn', text: '手札をすべて捨て、捨てた枚数×50のダメージを相手に与える。', can: (g, c) => g.p[c.player].hand.length > 1, resolve: (g, c) => { const n = g.p[c.player].hand.length; if (!n) return; g.discardOwn(c.player, n); g.burn(1 - c.player, n * 50); } },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: negAtk, resolve: (g, c) => { c.ev.negated = true; } } });
zdef({ id: 'zhfist', name: '空手の打ち手', atk: 200,
  monster: { kind: 'buff', text: KU + 'このカードのATKをこのターン+150する。', on: zOn(), resolve: (g, c) => { if (c.mon && c.mon.onField) { g.addMod(c.mon, 150, false); g.stat('zhKu', c.player); } } },
  magic: { kind: 'buff', hint: 'buff', text: '自分の召喚体1体のATKをこのターン+100する。', can: (g, c) => g.p[c.player].field.length > 0, target: (g, c) => g.p[c.player].field.slice(), resolve: (g, c) => g.addMod(c.target, 100, false) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン-100する。', cond: negAtk, resolve: (g, c) => g.addMod(c.ev.attacker, -100, false) } });
zdef({ id: 'zhheal', name: '空手の癒し手', atk: 100,
  monster: { kind: 'heal', text: KU + '自分のHPを200回復する。', on: zOn(), resolve: (g, c) => { g.heal(c.player, 200); g.stat('zhKu', c.player); } },
  magic: { kind: 'heal', text: '自分のHPを100回復する。', resolve: (g, c) => g.heal(c.player, 100) },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: negAtk, resolve: (g, c) => { c.ev.negated = true; } } });
zdef({ id: 'zhburn', name: '空手の射手', atk: 100,
  monster: { kind: 'burn', text: KU + '相手に100ダメージを与える。', on: zOn(), resolve: (g, c) => { g.burn(1 - c.player, 100); g.stat('zhKu', c.player); } },
  magic: { kind: 'debuff', hint: 'debuff', text: '相手の召喚体1体のATKをこのターン-150する。', can: (g, c) => g.p[1 - c.player].field.length > 0, target: zFoe, resolve: (g, c) => g.addMod(c.target, -150, false) },
  trap: { kind: 'burn', trig: 'attack', text: '相手の攻撃宣言時：相手に100ダメージを与える。', cond: (g, c) => c.ev.player !== c.player, resolve: (g, c) => { g.burn(1 - c.player, 100); } } });
zdef({ id: 'zhcall', name: '空手の呼び手', atk: 50,
  monster: { kind: 'revive', hint: 'card', text: KU + '自分の墓地の【空】を持つカード1体を特殊召喚する。', on: zOn((g, m) => g.canSummon(m.owner) && !g.graveDenied(m.owner) && g.p[m.owner].grave.some((i) => ZH(i) && g.revivable(i))), resolve: (g, c) => { if (g.revive(c.player, ZH)) g.stat('zhKu', c.player); } },
  magic: { kind: 'loot', text: '手札を1枚捨て、カードを2枚ドローする。', can: (g, c) => g.p[c.player].hand.length > 1 && g.p[c.player].deck.length > 0, resolve: (g, c) => { if (g.p[c.player].hand.length) g.discardOwn(c.player, 1); g.draw(c.player, 2); } },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分の召喚体が破壊されたとき：カードを1枚ドローする。', cond: (g, c) => ownBroken(g, c) && g.p[c.player].deck.length > 0, resolve: (g, c) => { draw1(g, c.player); } } });
/* エクストラ: 手札も仕掛けも無い間だけ強い。合成は手札を使わない */
raw.push({ id: 'xzhvoid', name: '無手の極み', theme: '汎', zh: true, atk: 250, n: {}, magic: NO_MAGIC, trap: NO_TRAP,
  extra: { theme: '汎', n: 2, noReuse: true, exclusive: true, matFn: (g, m) => !!m.def.zh && !m.def.extra },
  monster: { kind: 'wall', text: '【合成: 【空】を持つ下級 2体】\n自分の手札と仕掛けが両方0枚の間、このカードは戦闘では破壊されない。',
    bImmIf: (g, m) => zz(g, m.owner) } });   /* 試作1: ATK300+100 では勝率80%、ATK250+100 で61%。ATK上昇を外した */
W3.ZH_MAIN = [].concat(...['zhblade', 'zhpush', 'zhdraw', 'zhseek', 'zhfist', 'zhheal', 'zhburn', 'zhcall', 'merchant', 'herald'].map((i) => [i, i, i]));
/* COMの使い方: 仕掛けは伏せない。手札が2枚なら片方を呪文で使い切り、最後の1枚を召喚して【空】を使う。ドロー・サーチは最後に回す */
W3.ZH_AI = (g, p, o) => {
  const d = o.inst && o.inst.def; if (!d) return null; const P = g.p[p], O = g.p[1 - p];
  if (!P.deck.concat(P.hand, P.grave, P.field.map((m) => m.inst)).some((i) => i && i.def && i.def.zh)) return null;   // Zero のデッキのときだけ
  if (d.id === 'xzhvoid') { if (o.act !== 'fusion') return null; const lows = P.field.filter((m) => m.def.zh && !m.def.extra).length; const top = Math.max(0, ...O.field.map((m) => g.atk(m))); return lows >= 3 || (lows >= 2 && top >= 250) ? 82 : -30; }
  if (o.act === 'setTrap') return -60;
  if (!d.zh) return null;
  const h = P.hand.length, noTrap = P.traps.length === 0, foes = O.field.length;
  const pay = { zhblade: foes ? 30 : 0, zhpush: foes ? 24 : 0, zhburn: 18, zhfist: 16, zhheal: P.hp <= 600 ? 20 : 8, zhcall: P.grave.some((i) => i.def.zh && !i.def.extra) ? 22 : 0, zhdraw: 26, zhseek: 20 }[d.id] || 0;
  if (o.act === 'summon') { if (!noTrap) return null; if (h === 1) return 70 + pay; if (h === 2) return 30 + pay; return (d.id === 'zhdraw' || d.id === 'zhseek') ? 20 : 46 + pay / 3; }
  if (o.act === 'magic') { if (h === 2 && noTrap) return 64 - pay; return null; }
  return null;
};
/* 水銀の巡礼者まわりのCOMの使い方(HARD以上の本線の採点に割り込む。null=通常の採点へ)。
 * 巡礼者は呪文・仕掛けにせず召喚する(墓地へ落ちても戻れるが、手札1枚を払うより直接出す方が得)／しずくは巡礼者が山札にいる間は召喚で使う／
 * 永続の攻撃力強化は、巡礼者が場にいるときに使う(デッキに巡礼者がいて、まだ場にいないなら温存)。 */
W3.MQ_AI = (g, p, o) => {
  const P = g.p[p], d = o.inst && o.inst.def; if (!d) return null;
  const has = (z) => P[z].some((i) => i.def.id === 'mqpilgrim'), onF = P.field.some((m) => m.def.id === 'mqpilgrim' && !m.ctrl);
  if (d.id === 'mqpilgrim') { if (o.act === 'summon') return 88; if (o.act === 'magic' || o.act === 'setTrap') return -60; return null; }
  if (d.id === 'mqdrop') { if (o.act === 'summon' && has('deck')) return 84; if (o.act === 'magic') return has('banish') ? 70 : has('deck') && !g.canSummon(p) ? 60 : -5; return null; }
  if (d.id === 'mqpool' && o.act === 'magic') return has('banish') ? 72 : -40;
  if (d.id === 'duelletter' && o.act === 'summon') { const t = dlTop(g, 1 - p); const mx = t.length ? (t[0].def.atk || 0) : 0; return !t.length || !g.canSummon(1 - p) ? 70 : mx < 300 ? 55 : -45; }   // 果たし状の使者: 自分(300)より強い札を呼んでしまうなら、COMは召喚しない(呪文・仕掛けとして使う)
  if (d.id === 'mqwave') { if (o.act === 'setTrap') return 74; if (o.act === 'summon') return P.field.length ? -20 : 10; if (o.act === 'magic') return has('hand') && !onF && !has('grave') ? -30 : 18; return null; }
  if (d.id === 'mqrain' && o.act === 'magic') return has('deck') && P.deck.length > 8 ? 30 : -10;
  const mine = has('deck') || has('hand') || has('grave') || onF;
  if (mine && o.act === 'magic' && d.magic && d.magic.kind === 'buff' && /永続/.test(d.magic.text || '')) return onF ? 80 : -15;
  return null;
};
/* 構築デッキ「水銀の巡礼」(プレビュー試作・30枚): 巡礼者1 + 墓地へ送る仲間9 + 盾3 + 永続強化7 + 捨てて得する幻術5 + 返し波3(v3.24案: 星食いβ・漏洩と差し替え) + 回復2 */
W3.MQ_MAIN = ['mqpilgrim', 'mqdrop', 'mqdrop', 'mqdrop', 'mqpool', 'mqpool', 'mqpool', 'mqrain', 'mqrain', 'mqrain', 'mqshield', 'mqshield', 'mqshield',
  'sapling', 'sapling', 'sapling', 'bloodblade', 'bloodblade', 'golem', 'golem', 'ilassist', 'ilassist', 'ilassist', 'ilflip', 'ilflip', 'mqwave', 'mqwave', 'mqwave', 'chrw', 'chrw'];
W3.TK_DEFS = raw; W3.TK_IDS = raw.map((d) => d.id);
/* 新規8種×2 + 呪いの共鳴6 + 終焉の輪廻4 + 人類の知識4(すべて攻撃力0) */
W3.TK_MAIN = ['tkbowl', 'tkbowl', 'tkkey', 'tkkey', 'tkbell', 'tkbell', 'tkwatch', 'tkwatch', 'tkglove', 'tkglove', 'tkscissors', 'tkscissors', 'tkcamera', 'tkcamera', 'tkfox', 'tkfox',
  'crblood', 'crblood', 'crbreak', 'crbreak', 'crvanish', 'crvanish', 'wlsapling', 'wlsapling', 'wlspore', 'wlspore', 'khpress', 'khpress', 'khcable', 'khcable'];
})();
