/* v1.3 = v1.2 + 仕掛けの強化(出しすぎへの代償 / 発動しにくい仕掛けの条件緩和)。元定義は不変。
 * ・発動しにくい7枚: 冥界の門番/彷徨える墓標/封印の番人/芽吹きの妖精/紅蓮の指揮官/忘却の魔術師/魔導書の司書 の発動条件を緩和
 * ・場の枚数に反応する仕掛け: 終末の鐘守(3体以上で最大3体破壊)/均衡の裁定者(場の差が2体以上なら攻撃モンスターも破壊) */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v1_2.js') : W3.PATCH_V12;
const patch = {}; for (const k in base) patch[k] = { atk: base[k].atk, n: Object.assign({}, base[k].n), text: base[k].text };
const oppAtk = (c) => c.ev.player !== c.player;
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const strongest = (g, arr) => arr.slice().sort((a, b) => g.atk(b) - g.atk(a));
const TH = (t, max) => (i) => i.def.theme === t && i.def.atk <= max;
const SET = (id, o) => { patch[id] = patch[id] || { n: {} }; if (o.n) Object.assign(patch[id].n, o.n); if (o.trap) patch[id].trap = o.trap; };

SET('gatekeeper', { trap: { kind: 'destroy', trig: 'summon', text: '相手が特殊召喚した時：そのモンスターを破壊する。',
  cond: (g, c) => oppAtk(c) && c.ev.how === 'special', resolve: (g, c) => g.destroy(c.ev.mon, 'effect') } });
SET('tombstone', { trap: { kind: 'destroy', trig: 'summon', text: '相手が特殊召喚した時：そのモンスターを破壊して除外する。',
  cond: (g, c) => oppAtk(c) && c.ev.how === 'special', resolve: (g, c) => { const i = c.ev.mon.inst; if (g.destroy(c.ev.mon, 'effect')) g.banishInst(i); } } });
SET('warden', { trap: { kind: 'negate', trig: 'activate', text: '相手が魔法または仕掛けを発動した時：その効果を無効にする。',
  cond: (g, c) => c.link.kind === 'trap' || c.link.kind === 'magic', resolve: (g, c) => { c.link.negated = true; } } });
SET('fairy', { n: { rec: 150 }, trap: { kind: 'recruit', trig: 'destroyed', text: '自分のモンスターが破壊された時：デッキからATK150以下の森カード1枚を場に出す。',
  cond: (g, c) => c.ev.player === c.player && g.canSummon(c.player) && g.deckHas(c.player, TH('森', c.def.n.rec)),
  resolve: (g, c) => g.recruit(c.player, TH('森', c.def.n.rec)) } });
SET('commander', { trap: { kind: 'buff', trig: 'attack', text: '相手の攻撃宣言時：自分のモンスターが攻撃されるならその対象のATKをこのターン+250。ダイレクトアタックなら攻撃モンスターのATKをこのターン-250。',
  cond: (g, c) => oppAtk(c) && (!c.ev.target || c.ev.target.owner === c.player),
  resolve: (g, c) => { if (c.ev.target) g.addMod(c.ev.target, c.def.n.tBuff, false); else g.addMod(c.ev.attacker, -c.def.n.tBuff, false); } } });
SET('oblivion', { n: { tMax: 24, tMill: 3 }, trap: { kind: 'mill', trig: 'summon', text: '相手の召喚時：相手の山札が24枚以下なら、相手の山札の上から3枚を墓地へ送る。',
  cond: (g, c) => oppAtk(c) && g.p[1 - c.player].deck.length <= c.def.n.tMax, resolve: (g, c) => { g.mill(1 - c.player, c.def.n.tMill); } } });
SET('librarian', { trap: { kind: 'draw', trig: 'activate', text: '相手が魔法または仕掛けを発動した時：カードを1枚ドローする。',
  cond: (g, c) => c.link.kind === 'magic' || c.link.kind === 'trap', resolve: (g, c) => g.draw(c.player, 1) } });
SET('bellkeeper', { n: { tCount: 3, tKill: 3 }, trap: { kind: 'destroy', trig: 'summon', text: '相手の召喚後、相手の場が3体以上なら、相手のATKが高いモンスター3体を破壊する。',
  cond: (g, c) => oppAtk(c) && foe(g, c).length >= c.def.n.tCount,
  resolve: (g, c) => { for (const m of strongest(g, foe(g, c)).slice(0, c.def.n.tKill)) g.destroy(m, 'effect'); } } });
SET('arbiter', { trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：相手の場のモンスターが自分より多ければ、攻撃を無効にする。2体以上多ければ攻撃モンスターも破壊する。',
  cond: (g, c) => oppAtk(c) && foe(g, c).length > own(g, c).length,
  resolve: (g, c) => { c.ev.negated = true; if (foe(g, c).length >= own(g, c).length + 2) g.destroy(c.ev.attacker, 'effect'); } } });

/* 火種の精霊: 「相手の召喚時にATK永続-150」は、召喚のたびに確認が入りテンポが悪いため廃止。攻撃宣言時の弱体化に置き換え */
SET('spark', { trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃モンスターのATKをこのターン-150。',
  cond: (g, c) => oppAtk(c), resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.down, false) } });

if (isNode) module.exports = patch; else W3.PATCH_V13 = patch;
})();
