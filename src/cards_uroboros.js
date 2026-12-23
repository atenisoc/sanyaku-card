/* 永劫輪廻 (ウロボロス) (v3.3 試作): 墓地の「輪廻」カードをデッキの下に戻して(コスト)、戻した枚数に応じた強い効果を使う。
 * 下級8種 + エクストラ3種。新しいエンジン処理はなし(既存の g.mill / g.move / g.revive / g.bounce / g.destroy)。
 * 「戻す」(rewind): 自分の墓地の輪廻の下級(エクストラの札は戻せない)を、指定枚数、デッキの一番下へ移動する。墓地に必要枚数がなければ発動できない(can/条件で判定)。
 *   戻すのは先に払うコスト。そのあとで効果を適用する。蘇生など墓地から使う効果は、戻したあとの墓地から選ぶので、戻したカードと蘇生するカードは必ず別のカード(必要枚数は戻す枚数+1)。
 *   デッキの下に戻すので、戻したカード自身がすぐ手札に戻ることはない(無限ループなし)。ドローを伴う効果は1ターンに2回まで('urdraw')。
 *   墓地から戻したときの共通の自動誘発は実装していない(試作のため簡略化)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const UR = (i) => !!i.def.ur && !i.def.extra;
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '蛇', ur: true }, o));
const gr = (g, p) => (g.graveDenied(p) ? [] : g.p[p].grave.filter(UR));           // 戻せる札(墓地の輪廻の下級)
const grN = (g, p) => gr(g, p).length;
const deckOk = (g, p) => g.p[p].deck.length >= 1;
/* 墓地の輪廻の下級を n 枚、デッキの下へ戻す(戻す札は自分で選ぶ)。戻せたら true */
const rewind = (g, p, n) => {
  if (grN(g, p) < n) return false;
  for (let k = 0; k < n; k++) { const t = g.pick(p, 'card', 'デッキの下に戻す輪廻の札を選択', U(gr(g, p))); const inst = gr(g, p).find((i) => i.id === t.id) || t; g.move(inst, 'deck'); g.stat('urRewind', p); }
  g.stat('urRewindEv', p); return true;
};
const drawCap = (g, p) => g.limitUsed(p, 'urdraw') < 2 && g.p[p].deck.length > 0;
const urDraw = (g, p, n) => { if (!drawCap(g, p)) return 0; g.limitInc(p, 'urdraw'); return g.draw(p, n); };
const lowsInGrave = (g, p, n, except) => gr(g, p).length >= n;
const selfSummon = (g, m, ev) => ev.mon === m;
const minDeck = (g, p, n) => g.p[p].deck.length > n;
const weakenAll = (g, c, k, v) => { for (let i = 0; i < k; i++) { const f = foe(g, c).filter((m) => !g.immune(m) && g.atk(m) > 0); if (!f.length) break; const t = g.pick(c.player, 'debuff', '弱体化する対象を選択', f, { def: c.def, k: 'M' }); if (t) g.addMod(t, -v, true); } };
const killOne = (g, c) => { const f = foe(g, c); if (!f.length) return false; const t = g.pick(c.player, 'debuff', '破壊する対象を選択', f, { def: c.def, k: 'M' }); if (t && g.destroy(t, 'effect')) { g.stat('urKill', c.player); return true; } return false; };
const reviveLow = (g, c) => { const m = g.revive(c.player, UR); if (m) g.stat('urRevive', c.player); return m; };

/* ① 輪廻の種子 */
def({ id: 'urseed', name: '輪廻の種子', atk: 0, n: {},
  monster: { kind: 'selfmill', text: '召喚時：自分の山札の上から1枚を墓地へ送る。(山札が6枚以上のときのみ。同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.p[m.owner].deck.length >= 6 }, opt: true, resolve: (g, c) => { g.mill(c.player, 1); } },
  magic: { kind: 'selfmill', text: '自分の山札の上から2枚を墓地へ送る。(山札が7枚以上のときのみ)', can: (g, c) => g.p[c.player].deck.length >= 7, resolve: (g, c) => { g.mill(c.player, 2); } },
  trap: { kind: 'selfmill', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の山札の上から1枚を墓地へ送る。(山札が6枚以上のときのみ)', cond: (g, c) => c.ev.player === c.player && g.p[c.player].deck.length >= 6, resolve: (g, c) => { g.mill(c.player, 1); } } });

/* ② 還流の巫女 */
def({ id: 'urflow', name: '還流の巫女', atk: 50, n: { down: 200, tdown: 200 },
  monster: { kind: 'heal', text: '召喚時：自分の墓地の輪廻1枚をデッキの下に戻し、自分のHPを100回復する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && grN(g, m.owner) >= 1 }, opt: true, resolve: (g, c) => { if (rewind(g, c.player, 1)) g.heal(c.player, 100); } },
  magic: { kind: 'debuff', hint: 'debuff', text: '自分の墓地の輪廻2枚をデッキの下に戻し、相手のモンスター1体のATKを永続-200する。', can: (g, c) => grN(g, c.player) >= 2 && foe(g, c).length > 0, target: (g, c) => foe(g, c), resolve: (g, c) => { if (rewind(g, c.player, 2)) g.addMod(c.target, -c.def.n.down, true); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：自分の墓地の輪廻1枚をデッキの下に戻し、攻撃してきたモンスターのATKをこのターン-200する。', cond: (g, c) => oppAtk(c) && grN(g, c.player) >= 1 && c.ev.attacker.onField, resolve: (g, c) => { if (rewind(g, c.player, 1)) g.addMod(c.ev.attacker, -c.def.n.tdown, false); } } });

/* ③ 再生の芽吹き */
def({ id: 'urbud', name: '再生の芽吹き', atk: 0, n: {},
  monster: { kind: 'revive', text: '召喚時：自分の墓地の輪廻2枚をデッキの下に戻し、そのあと自分の墓地の輪廻の下級1体を場に出す。(墓地に3枚以上必要。同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.canSummon(m.owner) && grN(g, m.owner) >= 3 }, opt: true, resolve: (g, c) => { if (rewind(g, c.player, 2)) reviveLow(g, c); } },
  magic: { kind: 'revive', text: '自分の墓地の輪廻2枚をデッキの下に戻し、そのあと自分の墓地の輪廻の下級1体を場に出す。(墓地に3枚以上必要)', can: (g, c) => g.canSummon(c.player) && grN(g, c.player) >= 3, resolve: (g, c) => { if (rewind(g, c.player, 2)) reviveLow(g, c); } },
  trap: { kind: 'revive', trig: 'destroyed', hint: 'card', text: '自分のモンスターが破壊されたとき：自分の墓地の輪廻1枚をデッキの下に戻し、そのあと墓地の輪廻の下級1枚を手札に加える。(墓地に2枚以上必要)', cond: (g, c) => c.ev.player === c.player && grN(g, c.player) >= 2, resolve: (g, c) => { if (rewind(g, c.player, 1)) { const t = g.pick(c.player, 'card', '回収する札を選択', U(gr(g, c.player))); if (t) g.salvageInst(c.player, g.p[c.player].grave.find((i) => i.id === t.id) || t); } } } });

/* ④ 逆流の使徒 */
def({ id: 'urreflux', name: '逆流の使徒', atk: 100, n: { tdown: 100 },
  monster: { kind: 'bounce', hint: 'debuff', text: '召喚時：自分の墓地の輪廻2枚をデッキの下に戻し、相手のモンスター1体を持ち主の手札に戻す。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && grN(g, m.owner) >= 2 && g.p[1 - m.owner].field.length > 0 }, opt: true, target: (g, c) => foe(g, c), resolve: (g, c) => { if (rewind(g, c.player, 2)) { g.bounce(c.target); g.stat('urBounce', c.player); } } },
  magic: { kind: 'bounce', hint: 'debuff', text: '自分の墓地の輪廻2枚をデッキの下に戻し、相手のモンスター1体を持ち主の手札に戻す。', can: (g, c) => grN(g, c.player) >= 2 && foe(g, c).length > 0, target: (g, c) => foe(g, c), resolve: (g, c) => { if (rewind(g, c.player, 2)) { g.bounce(c.target); g.stat('urBounce', c.player); } } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tdown, false) } });

/* ⑤ 永劫の司書 */
def({ id: 'urlib', name: '永劫の司書', atk: 0, n: {},
  monster: { kind: 'draw', text: '召喚時：自分の墓地の輪廻1枚をデッキの下に戻し、カードを1枚引く。(同名1ターン1度。ドローを伴う輪廻の効果は1ターンに2回まで)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && grN(g, m.owner) >= 1 && drawCap(g, m.owner) }, opt: true, resolve: (g, c) => { if (rewind(g, c.player, 1)) urDraw(g, c.player, 1); } },
  magic: { kind: 'draw', text: '自分の墓地の輪廻2枚をデッキの下に戻し、カードを1枚引く。(ドローを伴う輪廻の効果は1ターンに2回まで)', can: (g, c) => grN(g, c.player) >= 2 && drawCap(g, c.player), resolve: (g, c) => { if (rewind(g, c.player, 2)) urDraw(g, c.player, 1); } },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の墓地の輪廻1枚をデッキの下に戻し、カードを1枚引く。', cond: (g, c) => c.ev.player === c.player && grN(g, c.player) >= 1 && drawCap(g, c.player), resolve: (g, c) => { if (rewind(g, c.player, 1)) urDraw(g, c.player, 1); } } });

/* ⑥ 輪転の守護者 */
def({ id: 'urguard', name: '輪転の守護者', atk: 100, n: { up: 100 },
  monster: { kind: 'static', hint: 'guard', text: '召喚時：自分の墓地の輪廻2枚をデッキの下に戻し、自分のモンスター1体に効果で破壊されない耐性を1回与える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && grN(g, m.owner) >= 2 && g.p[m.owner].field.some((x) => !(x.guard > 0)) }, opt: true, resolve: (g, c) => { if (rewind(g, c.player, 2)) { const l = own(g, c).filter((x) => !(x.guard > 0)); const t = l.length ? g.pick(c.player, 'guard', '耐性を与える対象を選択', l, { def: c.def, k: 'M' }) : null; if (t) t.guard = (t.guard || 0) + 1; } } },
  magic: { kind: 'buff', hint: 'buff', text: '自分の墓地の輪廻1枚をデッキの下に戻し、自分のモンスター1体のATKをこのターン+100する。', can: (g, c) => grN(g, c.player) >= 1 && own(g, c).length > 0, target: (g, c) => own(g, c), resolve: (g, c) => { if (rewind(g, c.player, 1)) g.addMod(c.target, c.def.n.up, false); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：自分の墓地の輪廻2枚をデッキの下に戻し、その攻撃を無効にする。', cond: (g, c) => oppAtk(c) && grN(g, c.player) >= 2, resolve: (g, c) => { if (rewind(g, c.player, 2)) c.ev.negated = true; } } });

/* ⑦ 再帰の魂 */
def({ id: 'ursoul', name: '再帰の魂', atk: 50, n: { down: 200 },
  monster: { kind: 'removal', hint: 'debuff', text: '召喚時：自分の墓地の輪廻3枚をデッキの下に戻し、相手のモンスター1体を破壊する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && grN(g, m.owner) >= 3 && g.p[1 - m.owner].field.length > 0 }, opt: true, resolve: (g, c) => { if (rewind(g, c.player, 3)) killOne(g, c); } },
  magic: { kind: 'removal', hint: 'debuff', text: '自分の墓地の輪廻3枚をデッキの下に戻し、相手のモンスター1体を破壊する。', can: (g, c) => grN(g, c.player) >= 3 && foe(g, c).length > 0, resolve: (g, c) => { if (rewind(g, c.player, 3)) killOne(g, c); } },
  trap: { kind: 'debuff', trig: 'destroyed', hint: 'debuff', text: '自分のモンスターが破壊されたとき：自分の墓地の輪廻2枚をデッキの下に戻し、相手のモンスター1体のATKを永続-200する。', cond: (g, c) => c.ev.player === c.player && grN(g, c.player) >= 2 && foe(g, c).length > 0, resolve: (g, c) => { if (rewind(g, c.player, 2)) weakenAll(g, c, 1, c.def.n.down); } } });

/* ⑧ 終わらぬ命 */
def({ id: 'urlife', name: '終わらぬ命', atk: 0, n: {},
  monster: { kind: 'heal', text: '召喚時：自分の墓地の輪廻2枚をデッキの下に戻し、自分のHPを150回復する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && grN(g, m.owner) >= 2 }, opt: true, resolve: (g, c) => { if (rewind(g, c.player, 2)) g.heal(c.player, 150); } },
  magic: { kind: 'heal', text: '自分の墓地の輪廻3枚をデッキの下に戻し、自分のHPを200回復し、カードを1枚引く。(ドローを伴う輪廻の効果は1ターンに2回まで)', can: (g, c) => grN(g, c.player) >= 3, resolve: (g, c) => { if (rewind(g, c.player, 3)) { g.heal(c.player, 200); urDraw(g, c.player, 1); } } },
  trap: { kind: 'heal', trig: 'attack', text: '相手の攻撃宣言時：自分の墓地の輪廻2枚をデッキの下に戻し、自分のHPを100回復する。', cond: (g, c) => oppAtk(c) && grN(g, c.player) >= 2, resolve: (g, c) => { if (rewind(g, c.player, 2)) g.heal(c.player, 100); } } });

/* ===== エクストラ 3種 ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '蛇', ur: true, magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (n, o) => Object.assign({ theme: '蛇', n, once: true, noReuse: true, atkCap: 400, exclusive: true, cap: 10 }, o || {});
const fuse = (g, m, ev) => ev.mon === m && ev.from === 'extra';

xdef({ id: 'xurspirit', name: '小輪の精霊', atk: 100, extra: X(2), n: {},
  monster: { kind: 'revive', text: '【合成: 輪廻の下級2体】合成召喚時：自分の墓地の輪廻2枚をデッキの下に戻すと、そのあと自分の墓地の輪廻の下級1体を場に出す。(墓地に3枚以上必要)', on: { SUMMON: (g, m, ev) => fuse(g, m, ev) && g.canSummon(m.owner) && grN(g, m.owner) >= 3 }, resolve: (g, c) => { if (rewind(g, c.player, 2)) reviveLow(g, c); } } });
xdef({ id: 'xursaint', name: '輪廻の聖女', atk: 150, extra: X(2), n: { down: 150 },
  monster: { kind: 'debuff', hint: 'debuff', text: '【合成: 輪廻の下級2体】合成召喚時：自分の墓地の輪廻3枚をデッキの下に戻すと、相手のモンスターを最大2体まで、ATKを永続-150する。', on: { SUMMON: (g, m, ev) => fuse(g, m, ev) && grN(g, m.owner) >= 3 && g.p[1 - m.owner].field.length > 0 }, resolve: (g, c) => { if (rewind(g, c.player, 3)) weakenAll(g, c, 2, c.def.n.down); } } });
xdef({ id: 'xuruboros', name: '永劫輪転の蛇神ウロボロス', atk: 300, extra: X(3), n: {},
  monster: { kind: 'removal', hint: 'debuff', text: '【合成: 輪廻の下級3体】合成召喚時：自分の墓地の輪廻4枚をデッキの下に戻すと、相手のモンスターを最大2体まで効果破壊する。(墓地に4枚以上必要)', on: { SUMMON: (g, m, ev) => fuse(g, m, ev) && grN(g, m.owner) >= 4 && g.p[1 - m.owner].field.length > 0 }, resolve: (g, c) => { if (rewind(g, c.player, 4)) { g.stat('urUro', c.player); for (let k = 0; k < 2; k++) if (!killOne(g, c)) break; } } } });

W3.UROBOROS_DEFS = raw; W3.UROBOROS_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.UROBOROS_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
