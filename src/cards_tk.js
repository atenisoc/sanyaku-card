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
const CT = '【塚】墓地が1枚以上で、すべて攻撃力0のときだけ召喚できる。攻撃力は墓地の攻撃力0の枚数×10。\n';
const bonus = (g, m) => zc(g, m.owner) * 10;
const def = (o) => { o.monster.text = CT + o.monster.text; o.monster.selfBonus = bonus; raw.push(Object.assign({ theme: '塚', tk: true, atk: 0, n: {}, sumWhy: (g, p) => (g.p[p].grave.length === 0 ? '墓地が空です。先に呪文か仕掛けを1枚使うか、他の札を召喚して、墓地を作ってください' : '墓地に攻撃力0でないカードがあります(錆びた裁ち鋏で除外できます)'), sumCond: (g, p) => dirty(g, p) }, o)); };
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
  extra: { theme: '塚', n: 1, noReuse: true, exclusive: true, matFn: MAT, condFn: (g, p) => (dan(g, p) >= 1 ? null : '【段】が1以上(墓地の攻撃力0が5枚以上)必要') },
  monster: { kind: 'burn', selfBonus: bonus, text: '【合成: 物の塚の下級 1体／段1以上】\n祠に、ひとりでに灯りがともる。神が現れる前の気配。攻撃力は墓地の攻撃力0の枚数×10。\n合成召喚時：自分の山札の上から3枚を墓地へ送る。\n自分のターン終了時：相手に【段】×50のダメージ。', on: { SUMMON: (g, m, ev) => onEx(g, m, ev) && g.p[m.owner].deck.length > 3 }, resolve: (g, c) => { g.mill(c.player, 3); },
    endHarm: (g, m) => { const d = dan(g, m.owner); if (d > 0) { g.damage(1 - m.owner, d * 50); g.stat('tkLamp', m.owner); } } } });
raw.push({ id: 'xtkgod', name: '忘れ塚の神', theme: '塚', tk: true, atk: 0, n: {}, magic: NO_MAGIC, trap: NO_TRAP,
  extra: { theme: '塚', n: 1, noReuse: true, exclusive: true, matFn: MAT, condFn: (g, p) => (dan(g, p) >= 3 ? null : '【段】が3以上(墓地の攻撃力0が15枚以上)必要') },
  monster: { kind: 'mill', selfBonus: bonus, text: '【合成: 物の塚の下級 1体／段3以上】\n名を忘れられ、自らも塚に来た神。いまは、来るものすべてを迎え入れる。攻撃力は墓地の攻撃力0の枚数×10。\nこのカードは戦闘では破壊されない。\n1ターンに1度：相手の山札の上から【段】の枚数を、墓地へ迎える。', on: { SUMMON: onEx }, resolve: (g, c) => { if (c.mon && c.mon.onField) c.mon.bimmTo = 1e9; },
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
W3.TK_DEFS = raw; W3.TK_IDS = raw.map((d) => d.id);
/* 新規8種×2 + 呪いの共鳴6 + 終焉の輪廻4 + 人類の知識4(すべて攻撃力0) */
W3.TK_MAIN = ['tkbowl', 'tkbowl', 'tkkey', 'tkkey', 'tkbell', 'tkbell', 'tkwatch', 'tkwatch', 'tkglove', 'tkglove', 'tkscissors', 'tkscissors', 'tkcamera', 'tkcamera', 'tkfox', 'tkfox',
  'crblood', 'crblood', 'crbreak', 'crbreak', 'crvanish', 'crvanish', 'wlsapling', 'wlsapling', 'wlspore', 'wlspore', 'khpress', 'khpress', 'khcable', 'khcable'];
})();
