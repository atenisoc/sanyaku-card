/* 昇格の王国 (v2.4): チェスがモチーフ。ATK10のポーンで相手に直接攻撃してダメージを与えると、クイーンに昇格する。
 * メインデッキ用11枚(ポーン2・ナイト2・ビショップ2・ルーク2・キング・戴冠の司祭 +ナイト/ビショップ/ルークは白黒ペア) + エクストラ用1枚(クイーン)。
 * 元の定義には手を入れない(opts.chess)。
 * 新しい処理(engine.js):
 *   promote(a, pawn)      ポーン(def.pawn)が相手プレイヤーへの直接攻撃で実際にHPダメージを与えたとき、ポーンを墓地へ送り(破壊ではなくコスト)、エクストラのクイーンを場に出す。クイーンは攻撃済み。
 *                         エクストラにクイーンがいない・召喚できないときは、昇格せず、ポーンの直接攻撃のダメージだけ。
 *   returnToExtra(p, q)   墓地のクイーンをエクストラデッキに戻す(戴冠の司祭)。エクストラや場にすでにクイーンがいるときは戻さない(同時に1枚だけ)。
 *   graveEnter(inst)      キング(def.king)が墓地へ送られたとき、自分に200ダメージ(1ターンに1回まで。墓地の中で動いても重複しない)。
 *   turnStartAbilities    クイーンの固有能力は、自分のターン開始時に働く(自分のデッキにキングが入っていて、墓地にないときだけ)。
 * クイーンの再利用: エクストラ帰還(戴冠の司祭)。コストは、自分の墓地のポーン2枚の除外。ポーンは有限なので、無限には回らない。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const PAWN = (i) => !!i.def.pawn;
const selfSummon = (g, m, ev) => ev.mon === m;
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '王' }, o));
const hasPawnDeck = (g, p) => g.deckHas(p, PAWN);
const hasPawnGrave = (g, p) => graveOf(g, p, PAWN).length > 0;

const bounceUpTo = (g, c, n) => { for (let k = 0; k < n; k++) { const f = foe(g, c); if (!f.length) break; const t = g.pick(c.player, 'debuff', '手札に戻すモンスターを選択', f, { def: c.def, k: 'S' }); g.bounce(t); } };   // 最大n体: 選んだ順に戻す
const banishPawns = (g, p, n) => { for (let k = 0; k < n; k++) { const t = g.pick(p, 'card', '除外するポーンを選択', graveOf(g, p, PAWN)); if (!t) return false; g.banishInst(t); } return true; };
const queenInGrave = (g, p) => graveOf(g, p, (i) => i.def.queen)[0] || null;
const canCrown = (g, p, n) => !!queenInGrave(g, p) && graveOf(g, p, PAWN).length >= (n || 2) && !g.p[p].extra.some((i) => i.def.queen) && !g.p[p].field.some((m) => m.def.queen);
/* ===== ポーン (ATK10・直接攻撃で昇格) ===== */
def({ id: 'chpw', name: '白のポーン', atk: 10, pawn: true, n: {},
  monster: { kind: 'recruit', text: '召喚時：デッキから別のポーン1体を場に出す。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => ev.mon === m && g.canSummon(m.owner) && g.deckHas(m.owner, (i) => PAWN(i) && i.id !== m.def.id) }, opt: true, resolve: (g, c) => g.recruit(c.player, (i) => PAWN(i) && i.id !== c.def.id) },
  magic: { kind: 'search', text: 'デッキからポーン1枚を手札に加える。', can: (g, c) => hasPawnDeck(g, c.player), resolve: (g, c) => g.search(c.player, PAWN) },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：自分の場にポーンがいるなら、その攻撃を無効にする。', cond: (g, c) => oppAtk(c) && own(g, c).some((m) => m.def.pawn), resolve: (g, c) => { c.ev.negated = true; } } });

def({ id: 'chpb', name: '黒のポーン', atk: 10, pawn: true, n: {},
  monster: { kind: 'revive', text: '召喚時：自分の墓地のポーン1枚を手札に加える。(同名1ターン1度)', hint: 'card', on: { SUMMON: (g, m, ev) => ev.mon === m && hasPawnGrave(g, m.owner) }, opt: true, target: (g, c) => graveOf(g, c.player, PAWN), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  magic: { kind: 'revive', text: '自分の墓地のポーン1体を場に出す。', can: (g, c) => g.canSummon(c.player) && hasPawnGrave(g, c.player), resolve: (g, c) => g.revive(c.player, PAWN) },
  trap: { kind: 'revive', trig: 'attack', text: '相手の攻撃宣言時：自分の墓地のポーン1体を場に出す。', cond: (g, c) => oppAtk(c) && g.canSummon(c.player) && hasPawnGrave(g, c.player), resolve: (g, c) => g.revive(c.player, PAWN) } });

/* ===== ナイト (ATK100) ===== */
def({ id: 'chnw', name: '白のナイト', atk: 100, n: { down: 100, tDown: 200 },
  monster: { kind: 'bounce', text: '召喚時：自分の場にポーンがいるなら、相手のモンスター1体を持ち主の手札に戻す。(同名1ターン1度)', hint: 'debuff', on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[m.owner].field.some((x) => x.def.pawn) }, opt: true, target: (g, c) => foe(g, c), resolve: (g, c) => g.bounce(c.target) },
  magic: { kind: 'bounce', text: '自分の場にポーンがいるなら、相手のモンスター最大2体を持ち主の手札に戻す。', can: (g, c) => own(g, c).some((m) => m.def.pawn) && foe(g, c).length > 0, resolve: (g, c) => bounceUpTo(g, c, 2) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-200する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tDown, false) } });

def({ id: 'chnb', name: '黒のナイト', atk: 100, n: { down: 150 },
  monster: { kind: 'freeze', text: '召喚時：相手のモンスター1体を凍結する(次の相手ターン攻撃不可)。(同名1ターン1度)', hint: 'debuff', on: { SUMMON: selfSummon }, opt: true, target: (g, c) => foe(g, c), resolve: (g, c) => g.freeze(c.target) },
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKを永続-150する。', hint: 'debuff', target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.down, true) },
  trap: { kind: 'freeze', trig: 'summon', text: '相手の召喚時：そのモンスターを凍結する(次の自分ターン攻撃不可)。', cond: (g, c) => oppAtk(c) && c.ev.mon.onField, resolve: (g, c) => g.freeze(c.ev.mon) } });

/* ===== ビショップ (ATK100) ===== */
def({ id: 'chbw', name: '白のビショップ', atk: 100, n: { down: 150 },
  monster: { kind: 'search', text: '召喚時：デッキからポーン1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => ev.mon === m && hasPawnDeck(g, m.owner) }, opt: true, resolve: (g, c) => g.search(c.player, PAWN) },
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKを永続-150する。', hint: 'debuff', target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.down, true) },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：攻撃の対象が自分のポーンなら、その攻撃を無効にする。', cond: (g, c) => oppAtk(c) && !!c.ev.target && !!c.ev.target.def.pawn, resolve: (g, c) => { c.ev.negated = true; } } });

def({ id: 'chbb', name: '黒のビショップ', atk: 100, n: { max: 100 },
  monster: { kind: 'revive', text: '召喚時：自分の墓地のポーン1枚を手札に加える。その後、自分の墓地にクイーンがいて、墓地にまだポーンがいるなら、ポーン1枚を除外して、そのクイーンをエクストラデッキに戻す。(同名1ターン1度)', hint: 'card', on: { SUMMON: (g, m, ev) => ev.mon === m && hasPawnGrave(g, m.owner) }, opt: true, target: (g, c) => graveOf(g, c.player, PAWN), resolve: (g, c) => { g.salvageInst(c.player, c.target); const q = queenInGrave(g, c.player); if (q && canCrown(g, c.player, 1) && banishPawns(g, c.player, 1)) g.returnToExtra(c.player, q); } },
  magic: { kind: 'destroy', text: '相手のATK100以下のモンスター1体を破壊する。', hint: 'debuff', target: (g, c) => foe(g, c).filter((m) => g.atk(m) <= c.def.n.max), resolve: (g, c) => { g.destroy(c.target, 'effect'); } },
  trap: { kind: 'negate', trig: 'activate', text: '相手が呪文を発動したとき：その効果を無効にする。', cond: (g, c) => c.link.kind === 'magic', resolve: (g, c) => { c.link.negated = true; } } });

/* ===== ルーク (ATK150) ===== */
def({ id: 'chrw', name: '白のルーク', atk: 150, n: { heal: 200 },
  monster: { kind: 'static', text: '召喚時：自分の場のポーン全てに、効果で破壊されない耐性を1回与える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[m.owner].field.some((x) => x.def.pawn && !(x.guard > 0)) }, opt: true, resolve: (g, c) => { for (const m of own(g, c)) if (m.def.pawn && !(m.guard > 0)) m.guard = 1; } },
  magic: { kind: 'heal', text: '自分のHPを200回復する。', resolve: (g, c) => g.heal(c.player, c.def.n.heal) },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: (g, c) => oppAtk(c), resolve: (g, c) => { c.ev.negated = true; } } });

def({ id: 'chrb', name: '黒のルーク', atk: 150, n: { down: 100, tDown: 250 },
  monster: { kind: 'bounce', text: '召喚時：自分の場にポーンがいるなら、相手のモンスター1体を持ち主の手札に戻す。(同名1ターン1度)', hint: 'debuff', on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[m.owner].field.some((x) => x.def.pawn) }, opt: true, target: (g, c) => foe(g, c), resolve: (g, c) => g.bounce(c.target) },
  magic: { kind: 'bounce', text: '自分の場にポーンがいるなら、相手のモンスター最大2体を持ち主の手札に戻す。', can: (g, c) => own(g, c).some((m) => m.def.pawn) && foe(g, c).length > 0, resolve: (g, c) => bounceUpTo(g, c, 2) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-250する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tDown, false) } });

/* ===== キング (デッキに1枚。墓地へ送られると自分に200ダメージ・クイーンの固有能力が止まる) ===== */
def({ id: 'chking', name: '白王アルフォンス', atk: 50, king: true, n: { pen: 200 },
  monster: { kind: 'search', text: '召喚時：デッキからポーン1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => ev.mon === m && hasPawnDeck(g, m.owner) }, opt: true, resolve: (g, c) => g.search(c.player, PAWN) },
  magic: { kind: 'revive', text: '自分の墓地のポーン1枚を手札に加える。\n【キング】墓地へ送られたとき、自分に200ダメージ(1ターンに1回まで)。墓地にある間、自分のクイーンの固有能力は止まる。', hint: 'card', target: (g, c) => graveOf(g, c.player, PAWN), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の墓地のポーン1体を場に出す。\n【キング】墓地へ送られたとき、自分に200ダメージ。', cond: (g, c) => c.ev.player === c.player && g.canSummon(c.player) && hasPawnGrave(g, c.player), resolve: (g, c) => g.revive(c.player, PAWN) } });

/* ===== 戴冠の司祭: クイーンの再利用(墓地のポーン2枚を除外して、墓地のクイーンをエクストラデッキに戻す) ===== */
def({ id: 'chpriest', name: '戴冠の司祭', atk: 50, n: { cost: 2 },
  monster: { kind: 'revive', text: '召喚時：自分の墓地のポーン2枚を除外して、自分の墓地のクイーン1枚をエクストラデッキに戻す。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => ev.mon === m && canCrown(g, m.owner) }, opt: true,
    resolve: (g, c) => { if (!canCrown(g, c.player)) return; const q = queenInGrave(g, c.player); if (banishPawns(g, c.player, c.def.n.cost)) g.returnToExtra(c.player, q); } },
  magic: { kind: 'revive', text: '自分の墓地のポーン1枚を手札に加える。', hint: 'card', target: (g, c) => graveOf(g, c.player, PAWN), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分のクイーンが破壊されたとき：自分の墓地のポーン2枚を除外して、そのクイーンをエクストラデッキに戻す。', cond: (g, c) => c.ev.player === c.player && !!c.ev.mon.def.queen && c.ev.mon.inst.zone === 'grave' && canCrown(g, c.player),
    resolve: (g, c) => { const q = c.ev.mon.inst; if (q.zone === 'grave' && canCrown(g, c.player) && banishPawns(g, c.player, c.def.n.cost)) g.returnToExtra(c.player, q); } } });

/* ===== エクストラ: クイーン (ポーンの直接攻撃が成功したときだけ出る) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
def({ id: 'chqueen', name: '白黒の女王レギナ', atk: 300, queen: true, extra: { theme: '王', n: 1, promo: true, once: false, noReuse: true, atkCap: 400, exclusive: true }, n: { down: 100 }, magic: NO_MAGIC, trap: NO_TRAP,
  monster: { kind: 'debuff', text: '【昇格】自分のポーンが相手に直接攻撃してHPにダメージを与えたとき、そのポーンと入れ替わりで出る。\n自分のデッキにキングが入っていて、そのキングが自分の墓地にないなら、自分のターンの開始時に、相手のモンスター1体のATKをそのターンだけ-100する。',
    turnStart: (g, m) => { if (!g.kingInDeck(m.owner) || g.kingInGrave(m.owner)) return; const f = g.p[1 - m.owner].field; if (!f.length) return; const t = g.pick(m.owner, 'debuff', '対象を選択', f, { def: m.def, k: 'M' }); g.addMod(t, -m.def.n.down, false); g.stat('queenDebuff', m.owner); g.logOn && g.L(`${m.def.name}：${t.def.name}のATKを-${m.def.n.down}(このターン)`); } } });

W3.CHESS_DEFS = raw; W3.CHESS_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.CHESS_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
