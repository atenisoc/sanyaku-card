/* 低ATKで効果が強め・特殊なカード8種(v1.4)。ATK50〜150。通常の召喚では場で戦えない代わりに、効果とエクストラの素材で活きる。
 * 元の30種+拡張9種の定義には手を入れない(W3.buildCards の opts.weak で追加)。数値は v1.3 のスケール。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const selfSummon = (g, m, ev) => ev.mon === m;
const TH = (t, max = 9999) => (i) => i.def.theme === t && i.def.atk <= max;
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field, opp = (c) => 1 - c.player;
const oppAtk = (c) => c.ev.player !== c.player;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const raw = []; const def = (o) => raw.push(o);

/* ===== 火 ===== */
def({ id: 'flintboy', name: '火打ち石の少年', theme: '火', atk: 100, n: { burn: 100, buff: 150, tBurn: 150 },
  monster: { kind: 'search', text: '召喚時：デッキから火カード1枚を手札に加え、相手に100ダメージ。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true,
    resolve: (g, c) => { g.search(c.player, TH('火')); g.burn(opp(c), c.def.n.burn); } },
  magic: { kind: 'buff', text: '自分の場の火モンスター全てのATKをこのターン+150。', can: (g, c) => own(g, c).some((m) => m.def.theme === '火'),
    resolve: (g, c) => { for (const m of own(g, c)) if (m.def.theme === '火') g.addMod(m, c.def.n.buff, false); } },
  trap: { kind: 'burn', trig: 'summon', text: '相手の召喚時：相手に150ダメージ。', cond: (g, c) => oppAtk(c), resolve: (g, c) => g.burn(opp(c), c.def.n.tBurn) } });
def({ id: 'firechick', name: '火種の雛', theme: '火', atk: 50, n: { rec: 100, base: 150, per: 50, cap: 150, tBurn: 150 },
  monster: { kind: 'recruit', text: '召喚時：デッキからATK100以下の火カード1枚を場に出す。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true,
    resolve: (g, c) => g.recruit(c.player, TH('火', c.def.n.rec)) },
  magic: { kind: 'burn', text: '相手に150ダメージ。自分の墓地の火カード1枚につきさらに+50(最大+150)。',
    resolve: (g, c) => { const k = Math.min(c.def.n.cap, c.def.n.per * graveOf(g, c.player, (i) => i.def.theme === '火').length); g.burn(opp(c), c.def.n.base + k); } },
  trap: { kind: 'burn', trig: 'destroyed', text: '自分のモンスターが破壊された時：相手に150ダメージ。', cond: (g, c) => c.ev.player === c.player, resolve: (g, c) => g.burn(opp(c), c.def.n.tBurn) } });

/* ===== 森 ===== */
def({ id: 'rootwarden', name: '根守りの少女', theme: '森', atk: 100, n: { rec: 150, buff: 100 },
  monster: { kind: 'recruit', text: '召喚時：デッキからATK150以下の森カード1枚を場に出す。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true,
    resolve: (g, c) => g.recruit(c.player, TH('森', c.def.n.rec)) },
  magic: { kind: 'buff', text: '自分のモンスター1体のATKを永続+100。', hint: 'buff', target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, c.def.n.buff, true) },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：自分の場に森モンスターがいれば、攻撃を無効にする。',
    cond: (g, c) => oppAtk(c) && own(g, c).some((m) => m.def.theme === '森'), resolve: (g, c) => { c.ev.negated = true; } } });

/* ===== 墓 ===== */
def({ id: 'wailghost', name: '嘆きの小亡霊', theme: '墓', atk: 50, n: { sal: 150, ex: 2 },
  monster: { kind: 'revive', text: '召喚時：墓地のATK150以下のカード1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, hint: 'card',
    target: (g, c) => graveOf(g, c.player, (i) => i !== c.src && i.def.atk <= c.def.n.sal), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  magic: { kind: 'removal', text: '自分の墓地のカード2枚を除外し、相手のモンスター1体を破壊する。', hint: 'kill',
    can: (g, c) => g.p[c.player].grave.length >= c.def.n.ex && !g.graveDenied(c.player), target: (g, c) => foe(g, c),
    resolve: (g, c) => { for (let k = 0; k < c.def.n.ex; k++) { const i = g.p[c.player].grave[0]; if (i) g.banishInst(i); } g.destroy(c.target, 'effect'); } },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊された時：カードを1枚ドローする。', cond: (g, c) => c.ev.player === c.player, resolve: (g, c) => g.draw(c.player, 1) } });

/* ===== 魔 ===== */
def({ id: 'mirrorjester', name: '影写しの道化', theme: '魔', atk: 100, n: { disc: 1, sDisc: 2 },
  monster: { kind: 'removal', text: '召喚時：相手の手札をランダムに1枚捨てさせ、カードを1枚ドローする。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true,
    resolve: (g, c) => { g.discardRandom(opp(c), c.def.n.disc); g.draw(c.player, 1); } },
  magic: { kind: 'removal', text: '相手の手札が自分より多いとき、相手の手札をランダムに2枚捨てさせる。', can: (g, c) => g.p[1 - c.player].hand.length > g.p[c.player].hand.length,
    resolve: (g, c) => g.discardRandom(opp(c), c.def.n.sDisc) },
  trap: { kind: 'negate', trig: 'activate', text: '相手が魔法を発動した時：その効果を無効にし、カードを1枚ドローする。', cond: (g, c) => c.link.kind === 'magic',
    resolve: (g, c) => { c.link.negated = true; g.draw(c.player, 1); } } });

/* ===== 罠 ===== */
def({ id: 'trapimp', name: '小さな罠師', theme: '罠', atk: 50, n: { max: 100, tBurn: 100 },
  monster: { kind: 'util', text: '召喚時：デッキから1枚を仕掛けとして伏せる。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => g.setFromDeck(c.player, () => true) },
  magic: { kind: 'search', text: '自分の場にモンスターがいないとき、デッキからATK100以下のカードを2枚手札に加える。', can: (g, c) => !own(g, c).length && g.deckHas(c.player, (i) => i.def.atk <= c.def.n.max),
    resolve: (g, c) => { g.search(c.player, (i) => i.def.atk <= c.def.n.max); g.search(c.player, (i) => i.def.atk <= c.def.n.max); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：攻撃を無効にし、相手に100ダメージ。', cond: (g, c) => oppAtk(c), resolve: (g, c) => { c.ev.negated = true; g.burn(opp(c), c.def.n.tBurn); } } });

/* ===== 汎 ===== */
def({ id: 'luckyrat', name: '幸運の鼠', theme: '汎', atk: 50, n: { down: 200 },
  monster: { kind: 'draw', text: '召喚時と、このカードが破壊された時：カードを1枚ドローする。', on: { SUMMON: selfSummon, DESTROYED: (g, m, ev) => ev.mon === m }, resolve: (g, c) => g.draw(c.player, 1) },
  magic: { kind: 'draw', text: '手札を全てランダムに捨て、捨てた枚数と同じ枚数ドローする。', can: (g, c) => g.p[c.player].hand.length >= 1,
    resolve: (g, c) => { const n = g.p[c.player].hand.length; g.discardRandom(c.player, n); g.draw(c.player, n); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃モンスターのATKをこのターン-200。', cond: (g, c) => oppAtk(c), resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.down, false) } });
def({ id: 'shieldbearer', name: '臆病な盾持ち', theme: '汎', atk: 150, n: { heal: 300, sMax: 500, down: 100 },
  monster: { kind: 'heal', text: '召喚時：自分のHPを300回復する。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => g.heal(c.player, c.def.n.heal) },
  magic: { kind: 'heal', text: '自分のHPが相手より低いとき、自分のHPを相手と同じになるまで回復する(最大500)。', can: (g, c) => g.p[c.player].hp < g.p[1 - c.player].hp,
    resolve: (g, c) => g.heal(c.player, Math.min(c.def.n.sMax, g.p[1 - c.player].hp - g.p[c.player].hp)) },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手のダイレクトアタック宣言時：攻撃を無効にし、攻撃モンスターのATKを永続-100。', cond: (g, c) => oppAtk(c) && !c.ev.target,
    resolve: (g, c) => { c.ev.negated = true; g.addMod(c.ev.attacker, -c.def.n.down, true); } } });

W3.WEAK_DEFS = raw;
W3.WEAK_IDS = raw.map((d) => d.id);
})();
