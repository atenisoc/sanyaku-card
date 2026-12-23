/* 知識の飽食 (オーバーロード) (v3.1): 相手にカードを引かせて手札を増やし、相手の手札枚数を条件にした強い効果と、山札切れで追い詰める。
 * 下級8種(ATK0〜100) + エクストラ5種。元の定義には手を入れない(opts.overload)。新しいエンジン処理はなし。
 *
 * 相手へのドロー(oDraw): 既存の g.draw(相手, n) を使う。引いたカードは相手の手札に入る。山札が足りなければ、引ける分だけ引く。
 *   山札切れの敗北は既存のルールどおり(自分のターン開始時に山札が0枚だと負け)。追加ドローで山札が0になっても、その場では負けない。
 *   ドローに反応する効果(過読の魔女・眠らぬ書記)は、「このテーマの効果で相手が引いたとき」に働く(相手自身の効果によるドローには反応しない)。反応は1ターンの上限つきで、さらにドローを呼ばないので、連鎖しない。
 * 手札枚数の条件: 相手の現在の手札枚数を、効果の発動時(誘発型は条件確認時と解決時)に判定する。5枚=過読 / 8枚=飽和 / 11枚=崩壊。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const OV = (i) => !!i.def.ov && !i.def.extra;
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '飽', ov: true }, o));
const T = (() => { const e = typeof process !== 'undefined' && process.env && process.env.OVT ? process.env.OVT.split(',').map(Number) : null; return e ? { t1: e[0], t1b: e[1], t2: e[2], t3: e[3] } : { t1: 5, t1b: 6, t2: 8, t3: 11 }; })();   // 手札の閾値(過読/飽和/崩壊)。環境変数 OVT=過読,過読(召喚),飽和,崩壊 で測定用に変更できる
W3.OV_T = T;
const hand = (g, p) => g.p[1 - p].hand.length;                 // 相手(p から見て)の手札枚数
const odeck = (g, p) => g.p[1 - p].deck.length;               // 相手の山札枚数
/* 相手に n 枚引かせる。引いた枚数を返す。反応する効果(場の過読の魔女・眠らぬ書記)を呼ぶ */
const OVK = (typeof process !== 'undefined' && process.env && process.env.OVK) ? +process.env.OVK : 1;   // 測定用: 相手に引かせる枚数の倍率
const oDraw = (g, p, n) => {
  n = Math.max(1, Math.round(n * OVK)); const k = g.draw(1 - p, n); if (!k) return 0;
  g.stat('ovDraw', p, k); g.logOn && g.L(`  ${g.nm(1 - p)}は${k}枚ドローさせられた(手札${g.p[1 - p].hand.length}枚)`);
  for (const m of g.p[p].field.slice()) if (!m.ctrl && m.def.monster.onOppDraw) m.def.monster.onOppDraw(g, m, k);
  return k;
};
const hasFoe = (g, c) => foe(g, c).length > 0;
const selfSummon = (g, m, ev) => ev.mon === m;
const capInc = (g, p, key, cap, n) => { let done = 0; for (let k = 0; k < n; k++) { if (g.limitUsed(p, key) >= cap) break; g.limitInc(p, key); done++; } return done; };
const freezeOne = (g, c) => { const t = g.pick(c.player, 'debuff', '凍結する対象を選択', foe(g, c), { def: c.def, k: 'M' }); if (t) g.freeze(t); };

/* ===== 下級 8種 ===== */
def({ id: 'ovgift', name: '贈書の司書', atk: 0, n: {},
  monster: { kind: 'oppdraw', text: '召喚時：相手に2枚ドローさせ、自分のHPを100回復する。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => { oDraw(g, c.player, 2); g.heal(c.player, 100); } },
  magic: { kind: 'oppdraw', text: '相手に2枚ドローさせる。', resolve: (g, c) => { oDraw(g, c.player, 2); } },
  trap: { kind: 'oppdraw', trig: 'summon', text: '相手の召喚時：相手に1枚ドローさせる。', cond: (g, c) => oppAtk(c), resolve: (g, c) => { oDraw(g, c.player, 1); } } });

def({ id: 'ovcourier', name: '禁書の配達人', atk: 50, n: {},
  monster: { kind: 'oppdraw', text: '召喚時：相手に1枚ドローさせ、自分も1枚引く。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => { oDraw(g, c.player, 1); g.draw(c.player, 1); } },
  magic: { kind: 'oppdraw', text: '相手に2枚ドローさせ、自分は1枚引く。', resolve: (g, c) => { oDraw(g, c.player, 2); g.draw(c.player, 1); } },
  trap: { kind: 'oppdraw', trig: 'activate', text: '相手が呪文を発動したとき：相手に1枚ドローさせる。', cond: (g, c) => c.link.kind === 'magic', resolve: (g, c) => { oDraw(g, c.player, 1); } } });

def({ id: 'ovwitch', name: '過読の魔女', atk: 0, n: { dmg: 50, cap: 2 },
  monster: { kind: 'burn', text: '自分の効果で相手がカードを引いたとき：1枚につき相手に50ダメージを与える。(自分のターン中も含め、1ターンに合計100まで)',
    onOppDraw: (g, m, k) => { const n = capInc(g, m.owner, 'ovwitch', m.def.n.cap, k); if (n) { g.stat('ovBurn', m.owner, n * m.def.n.dmg); g.burn(1 - m.owner, n * m.def.n.dmg); } } },
  magic: { kind: 'oppdraw', text: '相手に2枚ドローさせる。その後、相手の手札が8枚以上なら、相手に100ダメージを与える。', resolve: (g, c) => { oDraw(g, c.player, 2); if (g.p[1 - c.player].hand.length >= T.t2) { g.stat('ovBurn', c.player, 100); g.burn(1 - c.player, 100); } } },
  trap: { kind: 'oppdraw', trig: 'activate', text: '相手が呪文を発動したとき：相手に1枚ドローさせ、相手に50ダメージを与える。', cond: (g, c) => c.link.kind === 'magic', resolve: (g, c) => { oDraw(g, c.player, 1); g.stat('ovBurn', c.player, 50); g.burn(1 - c.player, 50); } } });

def({ id: 'ovcollector', name: '知識の徴収官', atk: 50, n: { a: 100, b: 200 },
  monster: { kind: 'debuff', hint: 'debuff', text: '召喚時：相手の手札が6枚以上なら、相手のモンスター1体のATKを永続-100する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.p[1 - m.owner].hand.length >= T.t1b }, opt: true, target: (g, c) => foe(g, c), resolve: (g, c) => { if (hand(g, c.player) >= T.t1b) { g.stat('ovCond', c.player); g.addMod(c.target, -c.def.n.a, true); } } },
  magic: { kind: 'debuff', hint: 'debuff', text: '相手の手札が8枚以上のとき：相手のモンスター1体のATKを永続-200する。', can: (g, c) => hand(g, c.player) >= T.t2, target: (g, c) => foe(g, c), resolve: (g, c) => { g.stat('ovCond', c.player); g.addMod(c.target, -c.def.n.b, true); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：相手の手札が5枚以上なら、その攻撃を無効にする。', cond: (g, c) => oppAtk(c) && hand(g, c.player) >= T.t1, resolve: (g, c) => { c.ev.negated = true; g.stat('ovCond', c.player); } } });

def({ id: 'oveditor', name: '忘却の編集者', atk: 0, n: { down: 100 },
  monster: { kind: 'oppdraw', hint: 'debuff', text: '召喚時：相手に1枚ドローさせ、相手のモンスター1体を凍結する(次の相手ターン攻撃不可)。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => { oDraw(g, c.player, 1); if (foe(g, c).length) freezeOne(g, c); } },
  magic: { kind: 'oppdraw', hint: 'debuff', text: '相手に2枚ドローさせ、相手のモンスター1体のATKを永続-100する。', resolve: (g, c) => { oDraw(g, c.player, 2); const t = foe(g, c).length ? g.pick(c.player, 'debuff', '対象を選択', foe(g, c), { def: c.def, k: 'S' }) : null; if (t) g.addMod(t, -c.def.n.down, true); } },
  trap: { kind: 'oppdraw', trig: 'summon', text: '相手の召喚時：相手に1枚ドローさせ、その召喚体のATKを永続-100する。', cond: (g, c) => oppAtk(c) && c.ev.mon.onField, resolve: (g, c) => { oDraw(g, c.player, 1); if (c.ev.mon.onField) g.addMod(c.ev.mon, -c.def.n.down, true); } } });

def({ id: 'ovscribe', name: '眠らぬ書記', atk: 0, n: { heal: 50, cap: 4 },
  monster: { kind: 'heal', text: '自分の効果で相手がカードを引いたとき：1枚につき自分のHPを50回復する。(1ターンに合計200まで)',
    onOppDraw: (g, m, k) => { const n = capInc(g, m.owner, 'ovscribe', m.def.n.cap, k); if (n) { g.stat('ovHeal', m.owner, n * m.def.n.heal); g.heal(m.owner, n * m.def.n.heal); } } },
  magic: { kind: 'oppdraw', text: '相手に2枚ドローさせ、自分のHPを100回復する。', resolve: (g, c) => { oDraw(g, c.player, 2); g.heal(c.player, 100); } },
  trap: { kind: 'oppdraw', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にし、相手に1枚ドローさせ、自分のHPを100回復する。', cond: (g, c) => oppAtk(c), resolve: (g, c) => { c.ev.negated = true; oDraw(g, c.player, 1); g.heal(c.player, 100); } } });

def({ id: 'ovbinder', name: '禁書の装丁師', atk: 100, n: { per: 50, cap: 200, big: 200 },
  monster: { kind: 'grow', statKey: 'ovbind', text: '相手の手札2枚につき、このカードのATK+50する。(最大+200。今の相手の手札枚数で、常に計算し直す)', selfBonus: (g, m) => Math.min(m.def.n.cap, Math.floor(g.p[1 - m.owner].hand.length / 2) * m.def.n.per) },
  magic: { kind: 'oppdraw', text: '相手に2枚ドローさせる。', resolve: (g, c) => { oDraw(g, c.player, 2); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：相手の手札が8枚以上なら、攻撃してきたモンスターのATKをこのターン-200する。', cond: (g, c) => oppAtk(c) && hand(g, c.player) >= T.t2 && c.ev.attacker.onField, resolve: (g, c) => { g.stat('ovCond', c.player); g.addMod(c.ev.attacker, -c.def.n.big, false); } } });

def({ id: 'ovlast', name: '終末の司書', atk: 0, n: { low: 5 },
  monster: { kind: 'oppdraw', text: '召喚時：相手の山札が5枚以下なら、相手に1枚ドローさせる。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.p[1 - m.owner].deck.length <= m.def.n.low }, opt: true, resolve: (g, c) => { g.stat('ovLast', c.player); oDraw(g, c.player, 1); } },
  magic: { kind: 'oppdraw', text: '相手の山札が5枚以下なら相手に2枚、それ以外なら1枚ドローさせる。', resolve: (g, c) => { if (odeck(g, c.player) <= c.def.n.low) g.stat('ovLast', c.player); oDraw(g, c.player, odeck(g, c.player) <= c.def.n.low ? 2 : 1); } },
  trap: { kind: 'oppdraw', trig: 'activate', text: '相手が呪文を発動したとき：相手の山札が5枚以下なら、相手に1枚ドローさせる。', cond: (g, c) => c.link.kind === 'magic' && odeck(g, c.player) <= c.def.n.low, resolve: (g, c) => { g.stat('ovLast', c.player); oDraw(g, c.player, 1); } } });

/* ===== エクストラ 5種 ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '飽', ov: true, magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (n, o) => Object.assign({ theme: '飽', n, once: true, noReuse: true, atkCap: 400, exclusive: true, cap: 10 }, o || {});
const fuse = (g, m, ev) => ev.mon === m && ev.from === 'extra';

xdef({ id: 'xovliber', name: '過読の司書リベル', atk: 100, extra: X(2), n: { heal: 200 },
  monster: { kind: 'heal', text: '【合成: 飽食の下級2体】合成召喚時：相手の手札が5枚以上なら、自分は1枚引き、HPを200回復する。', on: { SUMMON: (g, m, ev) => fuse(g, m, ev) && g.p[1 - m.owner].hand.length >= T.t1 }, resolve: (g, c) => { g.stat('ovCond', c.player); g.draw(c.player, 1); g.heal(c.player, c.def.n.heal); } } });

xdef({ id: 'xovakasha', name: '飽食の女王アカシア', atk: 200, extra: X(2), n: { k: 2 },
  monster: { kind: 'bounce', hint: 'debuff', text: '【合成: 飽食の下級2体】合成召喚時：相手の手札が8枚以上なら、相手のモンスターを最大2体まで持ち主の手札に戻す。', on: { SUMMON: (g, m, ev) => fuse(g, m, ev) && g.p[1 - m.owner].hand.length >= T.t2 && g.p[1 - m.owner].field.length > 0 },
    resolve: (g, c) => { g.stat('ovCond', c.player); for (let k = 0; k < c.def.n.k; k++) { const f = foe(g, c); if (!f.length) break; const t = g.pick(c.player, 'debuff', '手札に戻す対象を選択', f, { def: c.def, k: 'M' }); if (t && g.bounce(t)) g.stat('ovBounce', c.player); } } } });

xdef({ id: 'xovgrimoire', name: '禁書魔獣グリモア', atk: 200, extra: X(3), n: { down: 150 },
  monster: { kind: 'debuff', text: '【合成: 飽食の下級3体】合成召喚時：相手の手札が8枚以上なら、相手のモンスター全てのATKを永続-150する。', on: { SUMMON: (g, m, ev) => fuse(g, m, ev) && g.p[1 - m.owner].hand.length >= T.t2 && g.p[1 - m.owner].field.length > 0 },
    resolve: (g, c) => { g.stat('ovCond', c.player); for (const t of foe(g, c).slice()) if (!g.immune(t)) g.addMod(t, -c.def.n.down, true); } } });

xdef({ id: 'xovobserver', name: '終頁の観測者', atk: 100, extra: X(2), n: { low: 5, k: 2 },
  monster: { kind: 'oppdraw', text: '【合成: 飽食の下級2体】合成召喚時：相手の山札が5枚以下なら、相手に最大2枚ドローさせる。', on: { SUMMON: (g, m, ev) => fuse(g, m, ev) && g.p[1 - m.owner].deck.length <= m.def.n.low }, resolve: (g, c) => { g.stat('ovLast', c.player); oDraw(g, c.player, c.def.n.k); } } });

xdef({ id: 'xovangel', name: '知識崩壊の天使', atk: 250, extra: X(3), n: { k: 2, draw: 2 },
  monster: { kind: 'removal', hint: 'debuff', text: '【合成: 飽食の下級3体】合成召喚時：相手の手札が11枚以上なら、相手のモンスターを最大2体破壊し、相手に2枚ドローさせる。', on: { SUMMON: (g, m, ev) => fuse(g, m, ev) && g.p[1 - m.owner].hand.length >= T.t3 },
    resolve: (g, c) => { g.stat('ovCond', c.player); g.stat('ovAngel', c.player); for (let k = 0; k < c.def.n.k; k++) { const f = foe(g, c); if (!f.length) break; const t = g.pick(c.player, 'debuff', '破壊する対象を選択', f, { def: c.def, k: 'M' }); if (t) g.destroy(t, 'effect'); } oDraw(g, c.player, c.def.n.draw); } } });

W3.OVERLOAD_DEFS = raw; W3.OVERLOAD_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.OVERLOAD_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
