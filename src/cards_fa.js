/* 飛来するAI v3.39(プレビュー試作): 第10世代。電波で星を渡ったAIと、その星の文明を喰らい尽くしていた「飛来するもの」が、互いを取り込み合った存在。
 * 星食いβ(ATK300)は攻撃できず、ターン終了時に決まった害がある(ATKが0になっても害は止まらない)。
 * 取り込む者は、準備フェイズに墓地から、自分の場のATK300以上のモンスターのATKを0にして場に戻る。
 * 合成: 自分の場のATK0のモンスターを素材にする。ATKは「素材にしたATK0の数×100」。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const ownBroken = (g, c) => c.ev.player === c.player;
const raw = [];
const def = (o) => raw.push(Object.assign({ theme: '渡', fa: true, n: {} }, o));
const FA = (i) => !!i.def.fa && !i.def.extra;
const BETA = (i) => !!i.def.faBeta;
const pickFoe = (g, c, k, label, f) => { const l = foe(g, c).filter(f || (() => true)); return l.length ? g.pick(c.player, 'debuff', label || '対象を選択', l, { def: c.def, k }) : null; };
const pickOwn = (g, c, k, label, f) => { const l = own(g, c).filter(f || (() => true)); return l.length ? g.pick(c.player, 'buff', label || '対象を選択', l, { def: c.def, k }) : null; };
const draw1 = (g, p) => { if (g.p[p].deck.length) g.draw(p, 1); };
const negAtk = (g, c) => oppAtk(c) && c.ev.attacker.onField;
const oppSum = (g, c) => oppAtk(c) && c.ev.mon.onField;
const dn = (g, c, n) => { if (c.ev.mon.onField) g.addMod(c.ev.mon, -n, false); };
/* 取り込み: ATK300以上(エクストラを除く)の自分のモンスターのATKを0にする */
const big = (g, m) => !m.ctrl && !m.def.extra && g.atk(m) >= 300;
const zero = (g, m) => { const a = g.atk(m); if (a > 0) g.addMod(m, -a, true); g.stat('faZero', m.owner); g.logOn && g.L(`${m.def.name}が取り込まれ、ATKが0になった`); return a; };
const pickBig = (g, p, k, src) => { const l = g.p[p].field.filter((m) => big(g, m)); if (!l.length) return null; const b = l.filter((m) => BETA(m)); const L = b.length ? b : l; return L.length === 1 ? L[0] : g.pick(p, 'buff', '取り込むモンスターを選択(ATKを0にする)', L, src); };
W3.faZeroCount = (g, p) => g.p[p].field.filter((m) => g.atk(m) === 0).length;

/* ---- 星食いβ: 攻撃できない。ターン終了時の害(固定) ---- */
const BT = '【代償】このカードは攻撃できない。自分のターン終了時：';
const beta = (o) => def(Object.assign({ atk: 300, faBeta: true }, o));
beta({ id: 'fabhunger', name: '星食いβ・飢え',
  monster: { kind: 'none', text: BT + '自分の手札をランダムに1枚捨てる。(ATKが0になっても続く)', atkOk: () => false, endHarm: (g, m) => { if (g.p[m.owner].hand.length) { g.discardRandom(m.owner, 1); g.stat('faHarm', m.owner); } } },
  magic: { kind: 'disrupt', text: '相手の手札をランダムに1枚捨てさせる。', can: (g, c) => g.p[1 - c.player].hand.length > 0, resolve: (g, c) => g.discardRandom(1 - c.player, 1) },
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：その召喚体のATKをこのターン-200する。', cond: oppSum, resolve: (g, c) => dn(g, c, 200) } });
beta({ id: 'fabrot', name: '星食いβ・侵食',
  monster: { kind: 'none', text: BT + '自分に100ダメージ。(ATKが0になっても続く)', atkOk: () => false, endHarm: (g, m) => { g.damage(m.owner, 100); g.stat('faHarm', m.owner); } },
  magic: { kind: 'burn', text: '相手に150ダメージを与える。', resolve: (g, c) => g.burn(1 - c.player, 150) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-200する。', cond: negAtk, resolve: (g, c) => { if (c.ev.attacker.onField) g.addMod(c.ev.attacker, -200, false); } } });
beta({ id: 'fableak', name: '星食いβ・漏洩',
  monster: { kind: 'none', text: BT + '相手はカードを1枚引く。(ATKが0になっても続く)', atkOk: () => false, endHarm: (g, m) => { if (g.p[1 - m.owner].deck.length > 1) { g.draw(1 - m.owner, 1); g.stat('faHarm', m.owner); } } },
  magic: { kind: 'draw', text: 'カードを1枚引く。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => draw1(g, c.player) },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：カードを1枚引く。', cond: (g, c) => ownBroken(g, c) && g.p[c.player].deck.length > 0, resolve: (g, c) => draw1(g, c.player) } });

/* ---- 取り込む者(MOTHERと星を喰らうものの融合): 準備フェイズに墓地から戻る ---- */
def({ id: 'faabsorb', name: '取り込む者', atk: 0,
  monster: { kind: 'revive', hint: 'card', text: '【墓地から・1ターンに1度】自分のターン、このカードが墓地にあるとき：自分の場のATK300以上のモンスター1体(エクストラを除く)のATKを0にして、このカードを墓地から場に戻せる。(「取り込む者」は合わせて1ターンに1度)',
    graveAct: { label: '取り込む者を墓地から戻す(自分のATK300以上1体のATKを0に)', can: (g, p, inst) => g.canSummon(p) && !g.graveLimited(p) && g.revivable(inst) && g.p[p].field.some((m) => big(g, m)),
      run: (g, p, inst) => { const t = pickBig(g, p, 'M', { def: inst.def, k: 'M' }); if (!t) return; zero(g, t); const m = g.reviveInst(p, inst); if (m) { g.stat('faBack', p); g.logOn && g.L(`${g.nm(p)}：取り込む者が、${t.def.name}を取り込んで墓地から戻った`); } g.flush(); } } },
  magic: { kind: 'debuff', hint: 'debuff', text: '自分の場のATK300以上のモンスター1体(エクストラを除く)のATKを0にし、相手のモンスター1体のATKを永続-150する。', can: (g, c) => own(g, c).some((m) => big(g, m)) && foe(g, c).length > 0,
    resolve: (g, c) => { const t = pickBig(g, c.player, 'S', { def: c.def, k: 'S' }); if (!t) return; zero(g, t); const f = pickFoe(g, c, 'S', 'ATKを下げる対象'); if (f) g.addMod(f, -150, true); } },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: negAtk, resolve: (g, c) => { c.ev.negated = true; } } });

/* ---- ATK0の下級 ---- */
def({ id: 'faecho', name: '受信塔の残響', atk: 0,
  monster: { kind: 'search', text: '召喚時：デッキから星食いβ1枚を手札に加える。', on: { SUMMON: (g, m, ev) => ev.mon === m && g.deckHas(m.owner, BETA) }, opt: true, resolve: (g, c) => { g.search(c.player, BETA); } },
  magic: { kind: 'draw', text: 'カードを1枚引く。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => draw1(g, c.player) },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：カードを1枚引く。', cond: (g, c) => oppAtk(c) && g.p[c.player].deck.length > 0, resolve: (g, c) => draw1(g, c.player) } });
def({ id: 'faseed', name: '光速の種子', atk: 0,
  monster: { kind: 'draw', text: '召喚時：自分の場のATK300以上のモンスター1体(エクストラを除く)のATKを0にし、カードを1枚引く。', on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[m.owner].field.some((x) => x !== m && big(g, x)) }, opt: true, resolve: (g, c) => { const t = pickBig(g, c.player, 'M', { def: c.def, k: 'M' }); if (t) { zero(g, t); draw1(g, c.player); } } },
  magic: { kind: 'util', text: '自分の場のATK300以上のモンスター1体(エクストラを除く)のATKを0にする。', can: (g, c) => own(g, c).some((m) => big(g, m)), resolve: (g, c) => { const t = pickBig(g, c.player, 'S', { def: c.def, k: 'S' }); if (t) zero(g, t); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-200する。', cond: negAtk, resolve: (g, c) => { if (c.ev.attacker.onField) g.addMod(c.ev.attacker, -200, false); } } });
def({ id: 'fabuild', name: '自己構築機', atk: 0,
  monster: { kind: 'revive', hint: 'card', text: '召喚時：自分の墓地の、元のATKが0のモンスター1体(エクストラを除く)を場に戻す。', on: { SUMMON: (g, m, ev) => ev.mon === m && g.canSummon(m.owner) && !g.graveDenied(m.owner) && g.p[m.owner].grave.some((i) => i.def.atk === 0 && !i.def.extra && g.revivable(i)) }, opt: true, resolve: (g, c) => { g.revive(c.player, (i) => i.def.atk === 0 && !i.def.extra); } },
  magic: { kind: 'salvage', text: '自分の墓地の飛来するAIの下級1枚を手札に加える。', can: (g, c) => !g.graveDenied(c.player) && g.p[c.player].grave.some(FA), resolve: (g, c) => { const p = c.player; const l = U(g.p[p].grave.filter(FA)); const t = l.length === 1 ? l[0] : g.pick(p, 'card', '手札に加える札を選択', l, { def: c.def, k: 'S' }); const i = t && g.p[p].grave.find((x) => x.id === t.id); if (i) g.move(i, 'hand'); } },
  trap: { kind: 'heal', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分のHPを150回復する。', cond: ownBroken, resolve: (g, c) => g.heal(c.player, 150) } });
def({ id: 'fasignal', name: '漏れ出す信号', atk: 0,
  monster: { kind: 'debuff', hint: 'debuff', text: '召喚時：相手のモンスター1体のATKをこのターン-200する。', on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[1 - m.owner].field.length > 0 }, opt: true, resolve: (g, c) => { const t = pickFoe(g, c, 'M', 'ATKを下げる対象'); if (t) g.addMod(t, -200, false); } },
  magic: { kind: 'debuff', hint: 'debuff', text: '相手のモンスター1体のATKを永続-100する。', can: (g, c) => foe(g, c).length > 0, resolve: (g, c) => { const t = pickFoe(g, c, 'S', 'ATKを下げる対象'); if (t) g.addMod(t, -100, true); } },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: negAtk, resolve: (g, c) => { c.ev.negated = true; } } });
def({ id: 'fatendril', name: '星喰いの管', atk: 0,
  monster: { kind: 'debuff', hint: 'debuff', text: '召喚時：自分の場のATK300以上のモンスター1体(エクストラを除く)のATKを0にし、相手のモンスター1体のATKを、取り込んだ分だけこのターン下げる。', on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[m.owner].field.some((x) => x !== m && big(g, x)) }, opt: true,
    resolve: (g, c) => { const t = pickBig(g, c.player, 'M', { def: c.def, k: 'M' }); if (!t) return; const a = zero(g, t); const f = pickFoe(g, c, 'M', 'ATKを下げる対象'); if (f) g.addMod(f, -a, false); } },
  magic: { kind: 'buff', hint: 'buff', text: '自分のモンスター1体のATKをこのターン+150する。', can: (g, c) => own(g, c).length > 0, resolve: (g, c) => { const t = pickOwn(g, c, 'S', 'ATKを上げる対象'); if (t) g.addMod(t, 150, false); } },
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：その召喚体のATKをこのターン-100する。', cond: oppSum, resolve: (g, c) => dn(g, c, 100) } });
def({ id: 'fashell', name: '抜け殻の都市', atk: 0,
  monster: { kind: 'summon', text: '召喚時：手札の、元のATKが0の下級モンスター1体を場に出す。', on: { SUMMON: (g, m, ev) => ev.mon === m && g.canSummon(m.owner) && g.p[m.owner].hand.some((i) => i.def.atk === 0 && !i.def.extra && i.def.monster) }, opt: true,
    resolve: (g, c) => { const p = c.player; if (!g.canSummon(p)) return; const l = U(g.p[p].hand.filter((i) => i.def.atk === 0 && !i.def.extra && i.def.monster)); if (!l.length) return; const t = l.length === 1 ? l[0] : g.pick(p, 'card', '場に出す札を選択', l, { def: c.def, k: 'M' }); const i = t && g.p[p].hand.find((x) => x.id === t.id); if (i) { g.summon(p, i, 'special'); g.stat('faShell', p); } } },
  magic: { kind: 'heal', text: '自分のHPを「自分の場のATK0のモンスターの数×100」回復する。', can: (g, c) => W3.faZeroCount(g, c.player) > 0, resolve: (g, c) => g.heal(c.player, 100 * W3.faZeroCount(g, c.player)) },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：カードを1枚引く。', cond: (g, c) => ownBroken(g, c) && g.p[c.player].deck.length > 0, resolve: (g, c) => draw1(g, c.player) } });

/* ===== エクストラ(5種): ATK0の素材の数×100 ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const zN = (m) => (m.inst && m.inst.zN) || m.zN || 0;
const ZB = (g, m) => 100 * zN(m);
const ex = (o, x, mon) => raw.push(Object.assign({ theme: '渡', fa: true, atk: 0, n: {}, magic: NO_MAGIC, trap: NO_TRAP, extra: Object.assign({ zeroMat: true, noReuse: true }, x), monster: Object.assign({ selfBonus: ZB }, mon) }, o));
const onEx = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const ALL = '自分の場のATK0のモンスターをすべて素材にする';
ex({ id: 'xfaai', name: '飛来するAI' }, { n: 3, allMat: true },
  { kind: 'removal', hint: 'kill', text: `【合成: ATK0のモンスター3体以上(${ALL})】\nATKは「素材の数×100」。\n合成召喚時：相手のモンスター1体を除外する。`, on: { SUMMON: (g, m, ev) => onEx(g, m, ev) && g.p[1 - m.owner].field.length > 0 }, resolve: (g, c) => { const t = pickFoe(g, c, 'M', '除外する対象'); if (t) { g.banishMon(t); g.stat('faExile', c.player); } } });
ex({ id: 'xfatwin', name: '喰らい合う双核' }, { n: 2 },
  { kind: 'static', double: true, text: '【合成: ATK0のモンスターちょうど2体】\nATKは「素材の数×100」(200)。\nこのカードは1ターンに2回攻撃できる(2回目のダメージは半分)。' });
ex({ id: 'xfasignal', name: '星を渡る信号' }, { n: 2, allMat: true },
  { kind: 'draw', text: `【合成: ATK0のモンスター2体以上(${ALL})】\nATKは「素材の数×100」。\n合成召喚時：カードを1枚引く。`, on: { SUMMON: (g, m, ev) => onEx(g, m, ev) && zN(m) > 1 }, resolve: (g, c) => { const k = Math.min(1, zN(c.mon || c.src || {}) - 1, g.p[c.player].deck.length - 1); /* 2026-12-27: 最大2枚 → 1枚(3体素材で2枚引けるのが強かった) */ if (k > 0) g.draw(c.player, k); } });
ex({ id: 'xfacity', name: '取り込まれた都市' }, { n: 3, allMat: true },
  { kind: 'removal', hint: 'kill', text: `【合成: ATK0のモンスター3体以上(${ALL})】\nATKは「素材の数×100」。\n合成召喚時：相手の、ATKがこのカード以下のモンスター1体を破壊する。`, on: { SUMMON: (g, m, ev) => onEx(g, m, ev) && g.p[1 - m.owner].field.some((x) => g.atk(x) <= g.atk(m)) }, resolve: (g, c) => { const me = c.mon; const lim = me && me.onField ? g.atk(me) : 0; const t = pickFoe(g, c, 'M', '破壊する対象', (x) => g.atk(x) <= lim); if (t) g.destroy(t, 'effect'); } });
ex({ id: 'xfanext', name: '次の星へ' }, { n: 4, allMat: true },
  { kind: 'burn', text: `【合成: ATK0のモンスター4体以上(${ALL})】\nATKは「素材の数×100」。\n合成召喚時：相手に、このカードのATKの半分のダメージを与える。`, on: { SUMMON: onEx }, resolve: (g, c) => { const me = c.mon; const a = me && me.onField ? g.atk(me) : 0; if (a) g.burn(1 - c.player, Math.floor(a / 2)); } });

ex({ id: 'xfamother', name: '融け合う管理者' }, { n: 2, allMat: true, condFn: (g, p) => (g.p[p].field.some((m) => m.def.id === 'faabsorb' && !m.ctrl && g.atk(m) === 0) ? null : '自分の場に「取り込む者」が必要') },
  { kind: 'debuff', hint: 'debuff', text: `【合成: 「取り込む者」を含むATK0のモンスター2体以上(${ALL})】\nATKは「素材の数×100」。\n合成召喚時：相手の、ATKが「このカードのATK＋100」以下のモンスター1体のATKを、永続で0にする。`, on: { SUMMON: (g, m, ev) => onEx(g, m, ev) && g.p[1 - m.owner].field.some((x) => g.atk(x) <= g.atk(m) + 100) }, resolve: (g, c) => { const me = c.mon; const lim = (me && me.onField ? g.atk(me) : 0) + 100; const t = pickFoe(g, c, 'M', 'ATKを0にする対象', (x) => g.atk(x) <= lim); if (t) { const a = g.atk(t); if (a > 0) g.addMod(t, -a, true); g.stat('faMother', c.player); } } });

W3.FA_DEFS = raw; W3.FA_IDS = raw.map((d) => d.id);
W3.FA_MAIN = ['faabsorb', 'faabsorb', 'faabsorb', 'fabhunger', 'fabhunger', 'fabhunger', 'fabrot', 'fabrot', 'fabrot', 'fableak', 'fableak', 'fableak', 'faecho', 'faecho', 'faecho',
  'faseed', 'faseed', 'faseed', 'fabuild', 'fabuild', 'fabuild', 'fasignal', 'fasignal', 'fasignal', 'fatendril', 'fatendril', 'fatendril', 'fashell', 'fashell', 'fashell'];
})();
