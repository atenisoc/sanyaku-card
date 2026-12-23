/* 全滅・一掃系の仕掛けを持つカード3種(v1.4)。「出しすぎ」「攻め込みすぎ」への代償。元の定義には手を入れない(opts.wipe)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const selfSummon = (g, m, ev) => ev.mon === m;
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const raw = []; const def = (o) => raw.push(o);

def({ id: 'mirrorwall', name: '鏡面の防壁', theme: '罠', atk: 250, n: { need: 3 },
  monster: { kind: 'removal', text: '召喚時：相手のATK最小のモンスター1体を破壊する。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, hint: 'kill',
    target: (g, c) => { const e = foe(g, c).slice().sort((a, b) => g.atk(a) - g.atk(b)); return e.length ? [e[0]] : []; }, resolve: (g, c) => g.destroy(c.target, 'effect') },
  magic: { kind: 'debuff', text: '相手の場のモンスターが3体以上のとき、相手のモンスター全てのATKをこのターン-150。', can: (g, c) => foe(g, c).length >= c.def.n.need,
    resolve: (g, c) => { for (const m of foe(g, c)) g.addMod(m, -150, false); } },
  trap: { kind: 'wipe', trig: 'attack', text: '相手の攻撃宣言時：相手の場のモンスターが3体以上なら、攻撃を無効にし、相手の場のモンスターを全て破壊する。',
    cond: (g, c) => oppAtk(c) && foe(g, c).length >= c.def.n.need, resolve: (g, c) => { c.ev.negated = true; for (const m of foe(g, c).slice()) g.destroy(m, 'effect'); } } });

def({ id: 'vortex', name: '雷渦の魔女', theme: '魔', atk: 200, n: { max: 250 },
  monster: { kind: 'burn', text: '召喚時：相手に75ダメージ。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => g.burn(1 - c.player, 75) },
  magic: { kind: 'sweep', text: '相手の場のATK250以下のモンスターを全て破壊する。', can: (g, c) => foe(g, c).some((m) => m.def.atk <= c.def.n.max),
    resolve: (g, c) => { for (const m of foe(g, c).filter((x) => g.atk(x) <= c.def.n.max)) g.destroy(m, 'effect'); } },
  trap: { kind: 'wipe', trig: 'summon', text: '相手の召喚後、相手の場が3体以上なら、手札を1枚捨てる。そうしたら、相手の場のATK250以下のモンスターを全て破壊する。',
    cond: (g, c) => oppAtk(c) && foe(g, c).length >= 3 && g.p[c.player].hand.length >= 1 && foe(g, c).some((m) => g.atk(m) <= c.def.n.max),
    resolve: (g, c) => { g.discard(c.player, 1); for (const m of foe(g, c).filter((x) => g.atk(x) <= c.def.n.max)) g.destroy(m, 'effect'); } } });

def({ id: 'trapfloor', name: '奈落の罠床', theme: '罠', atk: 150, n: { n: 4 },
  monster: { kind: 'util', text: '召喚時：デッキから1枚を仕掛けとして伏せる。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => g.setFromDeck(c.player, () => true) },
  magic: { kind: 'removal', text: '相手のATK最大のモンスター1体を破壊する。', hint: 'kill', target: (g, c) => { const e = foe(g, c).slice().sort((a, b) => g.atk(b) - g.atk(a)); return e.length ? [e[0]] : []; }, resolve: (g, c) => g.destroy(c.target, 'effect') },
  trap: { kind: 'wipe', trig: 'summon', text: '相手の召喚後、相手の場が4体以上なら、相手の場のモンスターを全て手札に戻す。',
    cond: (g, c) => oppAtk(c) && foe(g, c).length >= c.def.n.n, resolve: (g, c) => { for (const m of foe(g, c).slice()) g.bounce(m); } } });

W3.WIPE_DEFS = raw; W3.WIPE_IDS = raw.map((d) => d.id);
})();
