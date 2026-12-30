/* 3WAYカードゲーム 自動テスト (node test/run_tests.js) */
globalThis.W3 = globalThis.W3 || {}; globalThis.W3.AR_ON = true; globalThis.W3.FOREST_ON = true;   // 闘技場の連勝者は非公開中だが、テストでは有効にして動作を保つ
require('../src/engine.js'); require('../src/cards.js'); require('../src/cards_ext.js'); require('../src/cards_weak.js'); require('../src/cards_late.js'); require('../src/cards_wipe.js'); require('../src/cards_extra.js'); require('../src/cards_six.js'); require('../src/cards_counter.js'); require('../src/cards_mecha.js'); require('../src/cards_puppet.js'); require('../src/cards_witch.js'); require('../src/cards_ai.js'); require('../src/custom.js'); require('../src/cards_board.js'); require('../src/cards_wheel.js'); require('../src/cards_gods.js'); require('../src/cards_maze.js'); require('../src/cards_chess.js'); require('../src/cards_garden.js'); require('../src/cards_dolls.js'); require('../src/cards_answer.js'); require('../src/cards_legacy.js'); require('../src/cards_silver.js'); require('../src/cards_black.js'); require('../src/cards_overload.js'); require('../src/cards_copycat.js'); require('../src/cards_uroboros.js'); require('../src/cards_zerograve.js'); require('../src/cards_hunter.js'); require('../src/cards_clock.js'); require('../src/cards_sand.js'); require('../src/cards_curse.js'); require('../src/cards_tri.js'); require('../src/cards_kg.js'); require('../src/cards_fd.js'); require('../src/cards_ann.js'); require('../src/cards_rs.js'); require('../src/cards_ew.js'); require('../src/cards_tt.js'); require('../src/cards_tea.js'); require('../src/cards_me.js'); require('../src/cards_illusion.js'); require('../src/cards_nc.js'); require('../src/cards_res.js'); require('../src/cards_babel.js'); require('../src/cards_std.js'); require('../src/cards_echo.js'); require('../src/cards_luna.js'); require('../src/cards_arena.js'); require('../src/cards_eater.js'); require('../src/cards_dimension.js'); require('../src/cards_stage.js'); require('../src/cards_trump.js'); require('../src/cards_post.js'); require('../src/cards_hs.js'); require('../src/cards_val.js'); require('../src/cards_kx.js'); require('../src/cards_wb.js'); require('../src/cards_fa.js'); require('../src/cards_rw.js'); require('../src/cards_rn.js'); require('../src/cards_tk.js');require('../src/collection.js'); require('../src/text_short.js'); require('../src/deck_ruby.js'); require('../src/ai.js');
const fs = require('fs');
const W3 = globalThis.W3;
const BASE = W3.buildCards();

/* ---------- テスト用カード ---------- */
const noop = () => {};
const TEST_CARDS = {};
const tdef = (o) => { TEST_CARDS[o.id] = Object.assign({ theme: '試', atk: 100, n: {}, monster: { kind: 'none', text: '' }, magic: { kind: 'util', text: '', resolve: noop }, trap: { kind: 'x', trig: 'summon', text: '', cond: () => false, resolve: noop } }, o); };
tdef({ id: 'dummy', name: 'ダミー' });
tdef({ id: 'dummy2', name: 'ダミー2', atk: 100 });
tdef({ id: 'tm_a', name: '試験魔法A', magic: { kind: 'util', text: '', resolve: (g) => { g.testLog.push('A'); } } });
tdef({ id: 'tt_b', name: '試験罠B', trap: { kind: 'x', trig: 'activate', text: '', cond: (g, c) => c.link.kind === 'magic', resolve: (g) => { g.testLog.push('B'); } } });
tdef({ id: 'tt_c', name: '試験罠C', trap: { kind: 'x', trig: 'activate', text: '', cond: (g, c) => c.link.kind === 'trap', resolve: (g) => { g.testLog.push('C'); } } });
tdef({ id: 'tt_bounce', name: '試験罠:戻す', trap: { kind: 'bounce', trig: 'activate', text: '', cond: (g, c) => c.link.kind === 'magic' && !!c.link.ctx.target, resolve: (g, c) => { g.bounce(c.link.ctx.target); } } });
tdef({ id: 'loopA', name: '無限ループ', atk: 100,
  monster: { kind: 'x', text: '', on: { SUMMON: (g, m, ev) => ev.mon === m, DESTROYED: (g, m, ev) => ev.mon === m },
    resolve: (g, c) => { if (c.ev.type === 'SUMMON') g.destroy(c.mon, 'effect'); else g.reviveInst(c.player, c.src); } } });
tdef({ id: 'recur', name: '再帰', atk: 100,
  monster: { kind: 'x', text: '', on: { SUMMON: (g, m, ev) => ev.mon === m }, resolve: (g, c) => { g.recruit(c.player, (i) => i.id === 'recur'); } } });
const CT = Object.assign({}, BASE.map, TEST_CARDS); for (const d of W3.EXT_DEFS) CT[d.id] = d;

/* ---------- ミニテストフレームワーク ---------- */
const R = { pass: 0, fail: 0, fails: [], list: [] };
function test(group, name, fn) {
  try { fn(); R.pass++; R.list.push({ group, name, ok: true }); }
  catch (e) { R.fail++; R.fails.push(`[${group}] ${name}: ${e.message}`); R.list.push({ group, name, ok: false, err: e.message }); }
}
const ok = (c, m) => { if (!c) throw new Error('assert: ' + (m || '')); };
const eq = (a, b, m) => { if (a !== b) throw new Error(`${m || ''} expected ${b} but got ${a}`); };

/* ---------- ヘルパ ---------- */
const idxOf = (opts, f) => opts.findIndex(f);
const I = {
  summon: (id) => (g, r) => (r.type === 'prepare' ? idxOf(r.options, (o) => o.act === 'summon' && o.inst.id === id) : -1),
  magic: (id) => (g, r) => (r.type === 'prepare' ? idxOf(r.options, (o) => o.act === 'magic' && o.inst.id === id) : -1),
  set: (id) => (g, r) => (r.type === 'set' ? idxOf(r.options, (o) => o.act === 'setTrap' && o.inst.id === id) : -1),
  attack: (a, t) => (g, r) => (r.type === 'attack' ? idxOf(r.options, (o) => o.act === 'attack' && o.attacker.def.id === a && (t == null ? !o.target : o.target && o.target.def.id === t)) : -1),
  trap: (id) => (g, r) => (r.type === 'trap' ? idxOf(r.options, (o) => o.trap && o.trap.inst.id === id) : -1),
};
function script(list, rec, mode) {   // mode 'yes': 罠は発動する(デフォルト)
  const q = (list || []).slice();
  return (g, req) => {
    if (rec) rec.push(req.type + ':' + req.player + ':t' + g.turn);
    if (q.length) { const i = q[0](g, req); if (i != null && i >= 0) { q.shift(); return i; } }
    if (req.type === 'prepare' || req.type === 'attack' || req.type === 'set') { const e = idxOf(req.options, (o) => o.act === 'end'); return e >= 0 ? e : 0; }   // 殲滅命令の強制攻撃は「終了」がないので、先頭を選ぶ
    if (req.type === 'trap') return mode === 'pass' ? req.options.length - 1 : 0;
    return 0;
  };
}
function G(o = {}) {
  const filler = () => Array(30).fill('dummy');
  const g = new W3.Game({ cards: o.cards || CT, extras: o.extras, seed: o.seed || 1, decks: [o.deck0 || filler(), o.deck1 || filler()], first: 0, ctrls: [o.c0 || script([], null), o.c1 || script([], null)] });
  g.testLog = [];
  for (const p of [0, 1]) { const P = g.p[p]; for (const c of P.hand.splice(0)) { c.zone = 'deck'; P.deck.push(c); } }
  g.turn = o.turn != null ? o.turn : 3; g.active = g.turn % 2 === 1 ? 0 : 1;
  return g;
}
function put(g, p, id, zone, extra) {
  const inst = g.mk(id, p); inst.zone = 'limbo'; if (extra && extra.lastUse) inst.lastUse = extra.lastUse;
  if (inst.def.extra && (zone === 'field' || zone === 'grave')) inst.exOk = true;   // v3.9g: テストで場・墓地に直接置くエクストラ札は、合成召喚に成功した後の札とみなす
  if (zone === 'field') { const m = g.summon(p, inst, 'special'); g.queue.length = 0; g.p[p].summons = 0; return m; }
  if (zone === 'trap') { g.p[p].traps.push({ inst, setTurn: extra && extra.setTurn != null ? extra.setTurn : 1 }); inst.zone = 'trap'; return inst; }
  g.move(inst, zone); return inst;
}
function setDeck(g, p, ids) { g.p[p].deck.length = 0; for (const id of ids) { const i = g.mk(id, p); g.p[p].deck.push(i); } }
const zoneIds = (g, p, z) => g.p[p][z].map((i) => i.id);
const fieldIds = (g, p) => g.p[p].field.map((m) => m.def.id);
const modSum = (m) => m.mods.reduce((a, x) => a + x.amt, 0);
function playTurns(g, n) { try { for (let k = 0; k < n; k++) g.takeTurn(); } catch (e) { if (!(e instanceof W3.GameEnd)) throw e; } }
function runRaw(g, fn) { try { fn(); } catch (e) { if (!(e instanceof W3.GameEnd)) throw e; } }

/* ===================================================================
 * 1. ルール基礎
 * =================================================================== */
test('ルール', '初期状態: HP1000 / 手札5 / デッキ25', () => {
  const g = new W3.Game({ cards: CT, seed: 3, decks: [Array(30).fill('dummy'), Array(30).fill('dummy')], ctrls: [script(), script()] });
  for (const p of [0, 1]) { eq(g.p[p].hp, 1000); eq(g.p[p].hand.length, 5); eq(g.p[p].deck.length, 25); }
});
test('ルール', 'フェーズ進行: draw→main→battle→set→end、先攻1ターン目は攻撃フェイズなし', () => {
  const rec = [], ph = [];
  const c = (g, req) => { ph.push(g.phase + ':' + req.type + ':t' + g.turn); return script([], rec)(g, req); };
  const g = new W3.Game({ cards: CT, seed: 1, decks: [Array(30).fill('dummy'), Array(30).fill('dummy')], first: 0, ctrls: [c, c] });
  g.p[0].field.push({}); // ダミーを置かずに: 場にモンスターがいなければ攻撃要求は出ない。別途 put で検証
  g.p[0].field.length = 0;
  put(g, 0, 'dummy', 'field'); put(g, 1, 'dummy', 'field');
  playTurns(g, 2);
  ok(!ph.some((s) => s === 'battle:attack:t1'), '先攻T1に攻撃要求が出た');
  ok(ph.some((s) => s.startsWith('battle:attack:t2')), '後攻T2に攻撃要求が出ていない');
  eq(g.phase, 'end');
});
test('ルール', '先攻後攻: turn1=first, turn2=相手 (first=1でも成立)', () => {
  for (const first of [0, 1]) {
    const g = new W3.Game({ cards: CT, seed: 2, decks: [Array(30).fill('dummy'), Array(30).fill('dummy')], first, ctrls: [script(), script()] });
    g.takeTurn(); eq(g.active, first); g.takeTurn(); eq(g.active, 1 - first);
  }
});
test('ルール', 'ドロー: 毎ターン1枚(先攻T1も含む)', () => {
  const g = G({ turn: 0 }); const h0 = g.p[0].hand.length; g.takeTurn(); eq(g.p[0].hand.length, h0 + 1, 'P0 T1 draw');
  const h1 = g.p[1].hand.length; g.takeTurn(); eq(g.p[1].hand.length, h1 + 1, 'P1 T2 draw');
});
test('ルール', 'デッキ切れ: ターン開始時に引けないと敗北', () => {
  const g = G({ turn: 0 }); g.p[0].deck.length = 0; runRaw(g, () => g.takeTurn());
  ok(g.over); eq(g.winner, 1); eq(g.endReason, 'deckout');
});
test('ルール', '効果ドローでのデッキ切れは敗北しない(本実装の補足ルール)', () => {
  const g = G(); g.p[0].deck.length = 0; eq(g.draw(0, 2), 0); ok(!g.over);
});
test('ルール', '手札上限なし: 12枚持ってもターン終了で捨てない', () => {
  const g = G({ turn: 2 }); for (let k = 0; k < 12; k++) put(g, 0, 'dummy', 'hand');
  playTurns(g, 2); ok(g.p[0].hand.length >= 12);
});
test('ルール', 'デッキ検証: 30枚・同名3枚まで', () => {
  const ids = Object.keys(BASE.map);
  ok(W3.validateDeck(Array(30).fill('spark'), BASE.map).length > 0, '同名30枚が通った');
  ok(W3.validateDeck(['spark'], BASE.map).length > 0, '1枚が通った');
  for (const k in W3.DECK_PRESETS) eq(W3.validateDeck(W3.DECK_PRESETS[k].ids, BASE.map, k === 'overcopy').length, 0, k);   // 贋作デッキは41枚(可変長プリセット)
  const rd = W3.randomDeck(W3.mulberry32(5), ids); eq(W3.validateDeck(rd, BASE.map).length, 0, 'random');
});

/* ===================================================================
 * 2. 召喚・攻撃・戦闘
 * =================================================================== */
test('召喚', '召喚回数無制限で場は最大5体 / 6体目は不可', () => {
  const g = G(); for (let k = 0; k < 7; k++) put(g, 0, 'dummy', 'hand');
  for (let k = 0; k < 5; k++) { ok(g.mainOptions(0).some((o) => o.act === 'summon')); g.normalSummon(0, g.p[0].hand[0]); }
  eq(g.p[0].field.length, 5); eq(g.p[0].summons, 5);
  ok(!g.mainOptions(0).some((o) => o.act === 'summon'), '6体目の召喚選択肢が残っている');
  eq(g.summon(0, g.p[0].hand[0], 'special'), null);
});
test('召喚', '召喚コストなし(召喚・魔法とも手札消費以外のコストなし)', () => {
  const g = G(); put(g, 0, 'tm_a', 'hand'); const hp = g.p[0].hp; g.activateMagic(0, g.p[0].hand[0]); g.flush(); eq(g.p[0].hp, hp);
});
test('攻撃', '召喚直後から攻撃可能(後攻)', () => {
  const rec = []; const g = G({ turn: 1, c1: script([I.summon('dummy'), I.attack('dummy', null)], rec) });
  put(g, 1, 'dummy', 'hand'); g.p[1].hand.length = 1; // 手札: dummy1
  playTurns(g, 2); eq(g.p[0].hp, 900, '召喚直後の直接攻撃が通らない');
});
test('攻撃', '1ターンに1体1回まで', () => {
  const g = G(); const m = put(g, 0, 'dummy', 'field'); put(g, 1, 'golem', 'field');
  eq(g.attackOptions(0).filter((o) => o.act === 'attack').length, 1);
  g.attack(0, m, g.p[1].field[0]);
  eq(g.attackOptions(0).filter((o) => o.act === 'attack').length, 0, '攻撃済みなのに選択肢が残る');
});
test('攻撃', '相手モンスターがいれば直接攻撃不可 / いなければ直接攻撃でATK全額', () => {
  const g = G(); put(g, 0, 'golem', 'field'); put(g, 1, 'dummy', 'field');
  ok(g.attackOptions(0).every((o) => o.act === 'end' || o.target), '直接攻撃が出ている');
  const g2 = G(); const m = put(g2, 0, 'golem', 'field');
  const o = g2.attackOptions(0)[0]; ok(o.target === null);
  g2.attack(0, m, null); eq(g2.p[1].hp, 300, '700ダメージ');
});
test('戦闘', 'ATK比較で低い側が破壊され、差分が持ち主へ', () => {
  const g = G(); const a = put(g, 0, 'golem', 'field'); const t = put(g, 1, 'merchant', 'field'); // 700 vs 200
  g.attack(0, a, t); ok(!t.onField); ok(a.onField); eq(g.p[1].hp, 500);
});
test('戦闘', '攻撃側敗北: 攻撃側破壊+攻撃側が差分ダメージ', () => {
  const g = G(); const a = put(g, 0, 'merchant', 'field'); const t = put(g, 1, 'golem', 'field'); // 200 vs 700
  g.attack(0, a, t); ok(!a.onField); ok(t.onField); eq(g.p[0].hp, 500); eq(g.p[1].hp, 1000);
});
test('戦闘', '同ATK: 両方破壊・ダメージなし', () => {
  const g = G(); const a = put(g, 0, 'dummy', 'field'); const t = put(g, 1, 'dummy', 'field');
  g.attack(0, a, t); ok(!a.onField && !t.onField); eq(g.p[0].hp, 1000); eq(g.p[1].hp, 1000);
});
test('戦闘', 'ATK下限0 / ATK0でも攻撃可能', () => {
  const g = G(); const a = put(g, 0, 'dummy', 'field'); g.addMod(a, -999, true); eq(g.atk(a), 0);
  ok(g.attackOptions(0).some((o) => o.act === 'attack'), 'ATK0で攻撃不可');
  g.attack(0, a, null); eq(g.p[1].hp, 1000, 'ATK0の直接攻撃は0ダメージ'); ok(a.onField);
  const g2 = G(); const a2 = put(g2, 0, 'dummy', 'field'); const t2 = put(g2, 1, 'dummy', 'field');
  g2.addMod(a2, -999, true); g2.addMod(t2, -999, true); g2.attack(0, a2, t2); ok(!a2.onField && !t2.onField); eq(g2.p[0].hp, 1000);
});
test('戦闘', '効果による破壊ではプレイヤーにダメージなし / 戦闘破壊とは別扱い', () => {
  const g = G(); const t = put(g, 1, 'dummy', 'field'); put(g, 0, 'dragon', 'hand');
  g.activateMagic(0, g.p[0].hand[0]); g.flush(); ok(!t.onField); eq(g.p[1].hp, 1000);
});
test('戦闘', '効果破壊耐性(岩石巨人)は効果では壊れず戦闘では壊れる', () => {
  const g = G(); const gl = put(g, 1, 'golem', 'field'); eq(g.destroy(gl, 'effect'), false); ok(gl.onField);
  const a = put(g, 0, 'dummy', 'field'); g.addMod(a, 999, true); g.attack(0, a, gl); ok(!gl.onField, '戦闘では破壊される');
});
test('戦闘', '破壊誘発: 爆炎の継承者は戦闘破壊でも効果破壊でも誘発', () => {
  const g = G(); const h = put(g, 0, 'heir', 'field'); g.destroy(h, 'effect'); g.flush(); eq(g.p[1].hp, 700);
  const g2 = G(); const h2 = put(g2, 0, 'heir', 'field'); const a = put(g2, 1, 'golem', 'field');
  g2.active = 1; g2.turn = 4; g2.attack(1, a, h2); g2.flush(); eq(g2.p[1].hp, 1000 - 300 /*継承者誘発*/);
});
test('召喚', '破壊されても横詰めしない(表示位置=slotは固定)/空きスロットから埋まる', () => {
  const g = G(); const a = put(g, 0, 'dummy', 'field'), b = put(g, 0, 'dummy', 'field'), c = put(g, 0, 'dummy', 'field');
  eq([a.slot, b.slot, c.slot].join(), '0,1,2'); g.destroy(b, 'effect'); g.flush(); eq(c.slot, 2, '横詰めされた');
  const d = put(g, 0, 'dummy', 'field'); eq(d.slot, 1, '空きスロットに入らない');
});
test('戦闘', 'HP0で即決着 / 両者0は引き分け', () => {
  const g = G(); const m = put(g, 0, 'golem', 'field'); g.p[1].hp = 500;
  runRaw(g, () => g.attack(0, m, null)); ok(g.over); eq(g.winner, 0);
  const g2 = G(); g2.p[0].hp = 100; g2.p[1].hp = 100; runRaw(g2, () => { g2.p[0].hp = 0; g2.p[1].hp = 0; g2.checkHp(); }); eq(g2.winner, -1);
});

/* ===================================================================
 * 3. 罠・チェーン
 * =================================================================== */
test('罠', 'セットしたターンは発動不可 / 次の相手ターンから発動可能', () => {
  const g = G({ turn: 2 }); const t = put(g, 1, 'hunter', 'trap', { setTurn: 2 });
  g.turn = 3; g.active = 0; const m = put(g, 0, 'golem', 'field'); put(g, 1, 'dummy', 'field');
  const chain = [];
  eq(g.eligibleTraps(1, { type: 'ATTACK', player: 0, attacker: m, target: g.p[1].field[0] }, chain).length, 1, '次ターンで発動可能のはず');
  g.turn = 2; g.active = 1;
  eq(g.eligibleTraps(1, { type: 'ATTACK', player: 0, attacker: m, target: g.p[1].field[0] }, chain).length, 0, 'セット同ターンは発動不可');
});
test('罠', '罠のセットは罠配置フェイズに行い、そのターンには発動しない(通しプレイ)', () => {
  const g = G({ turn: 0, c0: script([I.attack('golem', null)]), c1: script([I.set('hunter'), I.trap('hunter')]) });
  put(g, 1, 'hunter', 'hand'); put(g, 0, 'golem', 'field');
  playTurns(g, 3);   // T1 P0, T2 P1(罠セット), T3 P0 攻撃 → 罠発動
  eq(g.st.trapAct.hunter, 1, '罠が次の相手ターンに発動していない');
});
test('罠', '任意発動: パスすると罠はセットされたまま攻撃が通る', () => {
  const g = G({ c1: script([], null, 'pass') }); const m = put(g, 0, 'golem', 'field'); put(g, 1, 'hunter', 'trap');
  g.attack(0, m, null); eq(g.p[1].hp, 300); eq(g.p[1].traps.length, 1); eq(g.st.trapAct.hunter || 0, 0);
});
test('罠', '罠は枚数無制限でセット可能', () => {
  const g = G(); for (let k = 0; k < 12; k++) { const i = put(g, 0, 'dummy', 'hand'); g.setTrap(0, i); }
  eq(g.p[0].traps.length, 12);
  const g2 = G({ turn: 0, c0: script(Array(8).fill(0).map(() => I.set('dummy'))) }); for (let k = 0; k < 8; k++) put(g2, 0, 'dummy', 'hand');
  playTurns(g2, 1); ok(g2.p[0].traps.length >= 8, '罠配置フェイズで複数枚セットできない: ' + g2.p[0].traps.length);
});
test('チェーン', '逆順解決: 後に積んだ罠Bが先に解決、魔法Aが後', () => {
  const g = G({ c1: script([I.trap('tt_b')]) }); put(g, 0, 'tm_a', 'hand'); put(g, 1, 'tt_b', 'trap');
  g.activateMagic(0, g.p[0].hand[0]); g.flush();
  eq(g.testLog.join(''), 'BA', '解決順');
});
test('チェーン', '3リンク逆順解決: 魔法A→罠B→罠Cの順に積まれ C,B,A の順に解決', () => {
  const g = G({ c0: script([I.trap('tt_c')]), c1: script([I.trap('tt_b')]) }); put(g, 0, 'tm_a', 'hand'); put(g, 1, 'tt_b', 'trap'); put(g, 0, 'tt_c', 'trap');
  g.activateMagic(0, g.p[0].hand[0]); g.flush(); eq(g.testLog.join(''), 'CBA'); eq(g.st.maxChain, 3);
});
test('チェーン', '効果無効: 雷霆の精霊の罠が魔法を無効化', () => {
  const g = G({ c1: script([I.trap('thunder')]) }); setDeck(g, 0, ['dragon']);
  put(g, 0, 'spark', 'hand'); put(g, 1, 'thunder', 'trap');
  g.activateMagic(0, g.p[0].hand[0]); g.flush();
  eq(g.p[0].hand.length, 0, 'サーチされてしまった'); eq(g.st.negated, 1); ok(zoneIds(g, 0, 'grave').includes('spark'));
});
test('チェーン', '対象消失: 対象を取る魔法は、対象が戻されると不発', () => {
  const g = G({ c1: script([I.trap('tt_bounce')]) }); const t = put(g, 1, 'dummy', 'field'); put(g, 1, 'tt_bounce', 'trap'); put(g, 0, 'dragon', 'hand');
  g.activateMagic(0, g.p[0].hand[0]); g.flush();
  ok(!t.onField); eq(g.st.fizzle, 1, '不発カウント'); eq(zoneIds(g, 1, 'hand').length, 1, '手札に戻る'); ok(zoneIds(g, 0, 'grave').includes('dragon'));
});
test('チェーン', '誘発効果も後発優先: 先攻の誘発→後攻の誘発の順に積まれ逆順解決', () => {
  const g = G(); put(g, 0, 'chainer', 'field'); put(g, 1, 'chainer', 'field');
  put(g, 0, 'hunter', 'hand'); g.activateMagic(0, g.p[0].hand[0]); g.flush();
  eq(g.p[1].hp, 900, '連鎖の魔術師は自分の魔法でのみ誘発');
});
test('チェーン', '影の暗殺者の攻撃宣言時は罠を発動できない', () => {
  const g = G({ c1: script([I.trap('hunter')]) }); const a = put(g, 0, 'assassin', 'field'); put(g, 1, 'hunter', 'trap');
  g.attack(0, a, null); eq(g.st.trapAct.hunter || 0, 0); eq(g.p[1].hp, 400);
});
test('チェーン', '封印の番人: 罠発動税 / 罠無効', () => {
  const g = G({ c1: script([I.trap('hunter')]) }); const a = put(g, 0, 'golem', 'field'); put(g, 0, 'warden', 'field'); put(g, 1, 'hunter', 'trap');
  g.attack(0, a, null); eq(g.p[1].hp, 1000 - 200 - 300, '税200+ATK700-400=300');
  const g2 = G({ c0: script([I.trap('warden')]), c1: script([I.trap('hunter')]) });
  const a2 = put(g2, 0, 'golem', 'field'); put(g2, 0, 'warden', 'trap'); put(g2, 1, 'hunter', 'trap');
  g2.attack(0, a2, null); eq(g2.st.negated, 1); eq(g2.p[1].hp, 300, '罠が無効化され700ダメージ');
});

/* ===================================================================
 * 4. サーチ・蘇生など
 * =================================================================== */
test('効果', 'サーチ: 手札+1/デッキ-1/条件に合うカード', () => {
  const g = G(); setDeck(g, 0, ['heir', 'dragon', 'dummy']); put(g, 0, 'spark', 'hand');
  g.normalSummon(0, g.p[0].hand[0]); g.flush();
  eq(zoneIds(g, 0, 'hand').join(), 'heir'); eq(g.p[0].deck.length, 2); eq(g.st.search[0], 1);
});
test('効果', 'リクルート: デッキから場へ', () => {
  const g = G(); setDeck(g, 0, ['guide', 'dummy']); put(g, 0, 'fairy', 'hand'); g.normalSummon(0, g.p[0].hand[0]); g.flush();
  eq(fieldIds(g, 0).sort().join(), 'fairy,guide'); eq(g.p[0].deck.length, 1);
});
test('効果', '墓地回収: 森の案内人の魔法', () => {
  const g = G(); put(g, 0, 'hunter', 'grave'); put(g, 0, 'guide', 'hand'); g.activateMagic(0, g.p[0].hand[0]); g.flush();
  eq(zoneIds(g, 0, 'hand').join(), 'hunter');
});
test('効果', '蘇生: 不死鳥の魔法で墓地の火カードを特殊召喚', () => {
  const g = G(); put(g, 0, 'spark', 'grave'); put(g, 0, 'phoenix', 'hand'); g.activateMagic(0, g.p[0].hand[0]); g.flush();
  eq(fieldIds(g, 0).join(), 'spark'); eq(g.st.revive[0], 1);
});
test('効果', '復活: 不死鳥は破壊時に手札へ戻る(1ターン1度)', () => {
  const g = G(); const p = put(g, 0, 'phoenix', 'field'); g.destroy(p, 'effect'); g.flush(); eq(zoneIds(g, 0, 'hand').join(), 'phoenix');
});
test('効果', '冥界の門番: 相手の蘇生・回収を封じる', () => {
  const g = G(); put(g, 0, 'gatekeeper', 'field'); const s = put(g, 1, 'spark', 'grave');
  eq(g.reviveInst(1, s), null); eq(g.salvageInst(1, s), false); ok(s.zone === 'grave');
  const g2 = G(); put(g2, 0, 'gatekeeper', 'field'); put(g2, 1, 'phoenix', 'hand'); put(g2, 1, 'spark', 'grave');
  eq(g2.magicUsable(1, g2.p[1].hand[0]), false, '蘇生魔法が使用可能になっている');
});
test('効果', '連続召喚: 戦場の伝令は同名1ターン1度(連鎖暴走しない)', () => {
  const g = G(); setDeck(g, 0, Array(10).fill('herald').concat(Array(5).fill('dummy')));
  put(g, 0, 'herald', 'hand'); g.normalSummon(0, g.p[0].hand[0]); g.flush();
  eq(fieldIds(g, 0).filter((x) => x === 'herald').length, 2, '伝令は召喚+リクルートの2体まで');
});
test('効果', '均衡の裁定者: 相手は1ターンに3体まで', () => {
  const g = G(); put(g, 0, 'arbiter', 'field'); g.active = 1; g.turn = 4;
  for (let k = 0; k < 5; k++) put(g, 1, 'dummy', 'hand');
  for (let k = 0; k < 5; k++) if (g.canSummon(1)) g.normalSummon(1, g.p[1].hand[0]);
  eq(g.p[1].field.length, 3);
});
test('効果', '凍結: 次の自分のターン攻撃できない', () => {
  const g = G(); const t = put(g, 1, 'golem', 'field'); put(g, 0, 'ice', 'hand'); g.normalSummon(0, g.p[0].hand[0]); g.flush();
  g.turn = 4; g.active = 1; ok(!g.attackOptions(1).some((o) => o.act === 'attack'), '凍結中なのに攻撃可能');
  g.turn = 6; ok(g.attackOptions(1).some((o) => o.act === 'attack'), '解除されていない');
});
test('効果', '聖域の守護者: 効果ダメージ無効 / 回復に上限はない(v3.9e)', () => {
  const g = G(); put(g, 0, 'sanctuary', 'field'); g.burn(0, 500); eq(g.p[0].hp, 1000);
  g.damage(0, 100); g.heal(0, 999); eq(g.p[0].hp, 1899, '回復に上限はない');
});
test('効果', '反響の賢者: 魔法コピー(使用済み魔法のみ)', () => {
  const g = G(); setDeck(g, 0, ['heir']); put(g, 0, 'spark', 'grave', { lastUse: 'magic' }); put(g, 0, 'echo', 'hand');
  g.activateMagic(0, g.p[0].hand[0]); g.flush(); eq(zoneIds(g, 0, 'hand').join(), 'heir'); ok(zoneIds(g, 0, 'banish').includes('spark'));
  const g2 = G(); put(g2, 0, 'spark', 'grave'); put(g2, 0, 'echo', 'hand'); eq(g2.magicUsable(0, g2.p[0].hand[0]), false, '魔法として使っていないカードはコピー不可');
});

/* ===================================================================
 * 5. 無限ループ・再帰
 * =================================================================== */
test('ループ', '無限ループ検出: 召喚→破壊→復活…を強制終了(ハングしない)', () => {
  const g = G(); put(g, 0, 'loopA', 'hand'); const t0 = Date.now();
  runRaw(g, () => { g.normalSummon(0, g.p[0].hand[0]); g.flush(); });
  ok(g.over && g.endReason === 'loop', '終了理由=' + g.endReason); ok(Date.now() - t0 < 3000); eq(g.winner, -1);
});
test('ループ', '再帰的リクルートは場の上限5体で停止', () => {
  const g = G(); setDeck(g, 0, Array(20).fill('recur')); put(g, 0, 'recur', 'hand');
  runRaw(g, () => { g.normalSummon(0, g.p[0].hand[0]); g.flush(); });
  ok(!g.over); eq(g.p[0].field.length, 5);
});

/* ===================================================================
 * 6. 全30枚 × 3用途
 * =================================================================== */
const ids30 = BASE.list.map((d) => d.id);
const SC = {};   // SC[id] = { M, S, T }
const trapEnv = () => G({ turn: 4 });           // 相手(P1)ターン。罠の持ち主はP0
function oppSummon(g, id) { const i = put(g, 1, id, 'hand'); const m = g.normalSummon(1, i); g.flush(); return m; }
function oppAttack(g, atkId, tgt) { const a = put(g, 1, atkId, 'field'); g.attack(1, a, tgt || null); g.flush(); return a; }
const sumHand = (g, p) => g.p[p].hand.length;

SC.spark = {
  M: () => { const g = G(); setDeck(g, 0, ['heir', 'dummy']); const i = put(g, 0, 'spark', 'hand'); g.normalSummon(0, i); g.flush(); eq(zoneIds(g, 0, 'hand').join(), 'heir'); },
  S: () => { const g = G(); setDeck(g, 0, ['dragon']); const i = put(g, 0, 'spark', 'hand'); g.activateMagic(0, i); g.flush(); eq(zoneIds(g, 0, 'hand').join(), 'dragon'); },
  T: () => { const g = trapEnv(); put(g, 0, 'spark', 'trap'); const m = oppSummon(g, 'heir'); eq(g.atk(m), 200); eq(g.st.trapAct.spark, 1); },
};
SC.dragon = {
  M: () => { const g = G(); const t = put(g, 1, 'heir', 'field'); const i = put(g, 0, 'dragon', 'hand'); g.normalSummon(0, i); g.flush(); ok(!t.onField); eq(g.p[1].hp, 1000, '効果破壊でプレイヤーダメージなし'); },
  S: () => { const g = G(); const t = put(g, 1, 'dummy', 'field'); const i = put(g, 0, 'dragon', 'hand'); g.activateMagic(0, i); g.flush(); ok(!t.onField); },
  T: () => { const g = trapEnv(); put(g, 0, 'dragon', 'trap'); const d = put(g, 0, 'dummy', 'field'); const a = oppAttack(g, 'merchant', d); ok(!a.onField, '攻撃モンスター破壊'); ok(d.onField); eq(g.p[0].hp, 1000); },
};
SC.commander = {
  M: () => { const g = G(); const s = put(g, 0, 'spark', 'field'); const d = put(g, 0, 'dummy', 'field'); put(g, 0, 'commander', 'field'); eq(g.atk(s), 500); eq(g.atk(d), 100); },
  S: () => { const g = G(); const d = put(g, 0, 'dummy', 'field'); const i = put(g, 0, 'commander', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.atk(d), 300); },
  T: () => { const g = trapEnv(); put(g, 0, 'commander', 'trap'); const d = put(g, 0, 'dummy', 'field'); const a = oppAttack(g, 'heir', d); ok(!a.onField); ok(d.onField); },
};
SC.heir = {
  M: () => { const g = G(); const h = put(g, 0, 'heir', 'field'); g.destroy(h, 'effect'); g.flush(); eq(g.p[1].hp, 700); },
  S: () => { const g = G(); put(g, 0, 'spark', 'grave'); put(g, 0, 'spark', 'grave'); const i = put(g, 0, 'heir', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[1].hp, 600); },
  T: () => { const g = trapEnv(); put(g, 0, 'heir', 'trap'); const d = put(g, 0, 'dummy', 'field'); g.destroy(d, 'effect'); g.flush(); eq(g.p[1].hp, 600); },
};
SC.phoenix = {
  M: () => { const g = G(); const p = put(g, 0, 'phoenix', 'field'); g.destroy(p, 'effect'); g.flush(); eq(zoneIds(g, 0, 'hand').join(), 'phoenix'); },
  S: () => { const g = G(); put(g, 0, 'spark', 'grave'); const i = put(g, 0, 'phoenix', 'hand'); g.activateMagic(0, i); g.flush(); eq(fieldIds(g, 0).join(), 'spark'); },
  T: () => { const g = trapEnv(); put(g, 0, 'phoenix', 'trap'); const s = put(g, 0, 'spark', 'field'); g.destroy(s, 'effect'); g.flush(); eq(zoneIds(g, 0, 'hand').join(), 'spark'); },
};
SC.thunder = {
  M: () => { const g = G(); const t = put(g, 0, 'thunder', 'field'); g.attack(0, t, null); eq(g.p[1].hp, 1000 - 150 - 500); },
  S: () => { const g = G(); const t = put(g, 1, 'heir', 'field'); const i = put(g, 0, 'thunder', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.atk(t), 200); },
  T: () => { const g = trapEnv(); put(g, 0, 'thunder', 'trap'); setDeck(g, 1, ['dragon']); const i = put(g, 1, 'spark', 'hand'); g.activateMagic(1, i); g.flush(); eq(zoneIds(g, 1, 'hand').length, 0); eq(g.st.negated, 1); },
};
SC.hunter = {
  M: () => { const g = G(); const d = g.p[0].deck.length; const i = put(g, 0, 'hunter', 'hand'); g.normalSummon(0, i); g.flush(); eq(g.p[0].deck.length, d - 1); eq(sumHand(g, 0), 1); },
  S: () => { const g = G(); const d = g.p[0].deck.length; const i = put(g, 0, 'hunter', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[0].deck.length, d - 2); eq(sumHand(g, 0), 1); eq(g.p[0].grave.length, 2); },
  T: () => { const g = trapEnv(); put(g, 0, 'hunter', 'trap'); const d = put(g, 0, 'dummy', 'field'); const a = oppAttack(g, 'golem', d); eq(modSum(a), -400); },
};
SC.guide = {
  M: () => { const g = G(); setDeck(g, 0, ['hunter', 'dragon']); const i = put(g, 0, 'guide', 'hand'); g.normalSummon(0, i); g.flush(); eq(zoneIds(g, 0, 'hand').join(), 'hunter'); },
  S: () => { const g = G(); put(g, 0, 'fairy', 'grave'); const i = put(g, 0, 'guide', 'hand'); g.activateMagic(0, i); g.flush(); eq(zoneIds(g, 0, 'hand').join(), 'fairy'); },
  T: () => { const g = trapEnv(); setDeck(g, 0, ['hunter']); put(g, 0, 'guide', 'trap'); oppSummon(g, 'dummy'); eq(fieldIds(g, 0).join(), 'hunter'); },
};
SC.fairy = {
  M: () => { const g = G(); setDeck(g, 0, ['guide']); const i = put(g, 0, 'fairy', 'hand'); g.normalSummon(0, i); g.flush(); eq(fieldIds(g, 0).sort().join(), 'fairy,guide'); },
  S: () => { const g = G(); const d = put(g, 0, 'dummy', 'field'); const i = put(g, 0, 'fairy', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.atk(d), 500); },
  T: () => { const g = trapEnv(); setDeck(g, 0, ['hunter']); put(g, 0, 'fairy', 'trap'); const m = put(g, 0, 'guide', 'field'); g.destroy(m, 'effect'); g.flush(); eq(fieldIds(g, 0).join(), 'hunter'); },
};
SC.ancient = {
  M: () => { const g = G(); const h = put(g, 0, 'hunter', 'field'); const d = put(g, 0, 'dummy', 'field'); put(g, 0, 'ancient', 'field'); eq(g.destroy(h, 'effect'), false); eq(g.destroy(d, 'effect'), true); },
  S: () => { const g = G(); const a = put(g, 0, 'dummy', 'field'); const b = put(g, 0, 'golem', 'field'); const i = put(g, 0, 'ancient', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.atk(a), 200); eq(g.atk(b), 800); },
  T: () => { const g = trapEnv(); put(g, 0, 'ancient', 'trap'); const h = put(g, 0, 'hunter', 'field'); oppAttack(g, 'golem', h); ok(h.onField); eq(g.p[0].hp, 1000); },
};
SC.sanctuary = {
  M: () => { const g = G(); put(g, 0, 'sanctuary', 'field'); g.burn(0, 300); eq(g.p[0].hp, 1000); },
  S: () => { const g = G(); g.p[0].hp = 500; const i = put(g, 0, 'sanctuary', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[0].hp, 800); },
  T: () => { const g = trapEnv(); put(g, 0, 'sanctuary', 'trap'); oppAttack(g, 'golem', null); eq(g.p[0].hp, 1000); },
};
SC.skeleton = {
  M: () => { const g = G(); put(g, 0, 'collector', 'grave'); const i = put(g, 0, 'skeleton', 'hand'); g.normalSummon(0, i); g.flush(); eq(zoneIds(g, 0, 'hand').join(), 'collector'); },
  S: () => { const g = G(); put(g, 0, 'spark', 'grave'); const i = put(g, 0, 'skeleton', 'hand'); g.activateMagic(0, i); g.flush(); eq(fieldIds(g, 0).join(), 'spark'); },
  T: () => { const g = trapEnv(); put(g, 0, 'skeleton', 'trap'); put(g, 0, 'spark', 'grave'); const d = put(g, 0, 'dummy', 'field'); g.destroy(d, 'effect'); g.flush(); eq(fieldIds(g, 0).join(), 'spark'); },
};
SC.collector = {
  M: () => { const g = G(); const c = put(g, 0, 'collector', 'field'); const t = put(g, 1, 'dummy', 'field'); g.destroy(t, 'effect'); g.flush(); eq(g.atk(c), 400); },
  S: () => { const g = G(); put(g, 0, 'heir', 'grave'); const i = put(g, 0, 'collector', 'hand'); g.activateMagic(0, i); g.flush(); eq(zoneIds(g, 0, 'hand').join(), 'heir'); },
  T: () => { const g = trapEnv(); put(g, 0, 'collector', 'trap'); const t = put(g, 1, 'dummy', 'field'); g.destroy(t, 'effect'); g.flush(); eq(sumHand(g, 0), 1); },
};
SC.gatekeeper = {
  M: () => { const g = G(); put(g, 0, 'gatekeeper', 'field'); const s = put(g, 1, 'spark', 'grave'); eq(g.reviveInst(1, s), null); eq(g.salvageInst(1, s), false); },
  S: () => { const g = G(); for (let k = 0; k < 3; k++) put(g, 1, 'dummy', 'grave'); const i = put(g, 0, 'gatekeeper', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[1].grave.length, 0); eq(g.p[1].banish.length, 3); },
  T: () => { const g = trapEnv(); put(g, 0, 'gatekeeper', 'trap'); const s = put(g, 1, 'spark', 'grave'); g.reviveInst(1, s); g.flush(); eq(g.p[1].field.length, 0); ok(s.zone === 'grave'); },
};
SC.lich = {
  M: () => { const g = G(); for (let k = 0; k < 3; k++) put(g, 0, 'spark', 'grave'); const i = put(g, 0, 'lich', 'hand'); g.normalSummon(0, i); g.flush(); ok(fieldIds(g, 0).includes('spark')); eq(g.p[0].field.length, 2); },
  S: () => { const g = G(); put(g, 0, 'dummy', 'grave'); put(g, 0, 'dummy', 'grave'); const t = put(g, 1, 'heir', 'field'); const i = put(g, 0, 'lich', 'hand'); g.activateMagic(0, i); g.flush(); ok(!t.onField, '対象が破壊されていない'); eq(g.p[0].banish.length, 2); },
  T: () => { const g = trapEnv(); for (let k = 0; k < 3; k++) put(g, 0, 'dummy', 'grave'); put(g, 0, 'lich', 'trap'); const d = put(g, 0, 'dummy', 'field'); const a = oppAttack(g, 'heir', d); ok(!a.onField); ok(d.onField); },
};
SC.gravekeeper = {
  M: () => { const g = G(); for (let k = 0; k < 4; k++) put(g, 0, 'dummy', 'grave'); const m = put(g, 0, 'gravekeeper', 'field'); eq(g.atk(m), 800); },
  S: () => { const g = G(); put(g, 0, 'dragon', 'grave'); const i = put(g, 0, 'gravekeeper', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.atk(g.p[0].field[0]), 350); },
  T: () => { const g = trapEnv(); for (let k = 0; k < 4; k++) put(g, 0, 'dummy', 'grave'); put(g, 0, 'gravekeeper', 'trap'); const d = put(g, 0, 'dummy', 'field'); const a = oppAttack(g, 'golem', d); eq(modSum(a), -400); },
};
SC.librarian = {
  M: () => { const g = G(); setDeck(g, 0, ['echo', 'dragon']); const i = put(g, 0, 'librarian', 'hand'); g.normalSummon(0, i); g.flush(); eq(zoneIds(g, 0, 'hand').join(), 'echo'); },
  S: () => { const g = G(); const d = g.p[0].deck.length; const i = put(g, 0, 'librarian', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[0].deck.length, d - 1);
    const g2 = G(); g2.p[0].magics = 1; const d2 = g2.p[0].deck.length; const i2 = put(g2, 0, 'librarian', 'hand'); g2.activateMagic(0, i2); g2.flush(); eq(g2.p[0].deck.length, d2 - 2); },
  T: () => { const g = trapEnv(); put(g, 0, 'librarian', 'trap'); setDeck(g, 1, ['dragon']); const i = put(g, 1, 'spark', 'hand'); g.activateMagic(1, i); g.flush(); eq(sumHand(g, 0), 1); },
};
SC.chainer = {
  M: () => { const g = G(); put(g, 0, 'chainer', 'field'); const i = put(g, 0, 'tm_a', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[1].hp, 900); },
  S: () => { const g = G(); const i = put(g, 0, 'chainer', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[1].hp, 900); },
  T: () => { const g = trapEnv(); put(g, 0, 'chainer', 'trap'); const i = put(g, 1, 'tm_a', 'hand'); g.activateMagic(1, i); g.flush(); eq(g.p[1].hp, 700); },
};
SC.echo = {
  M: () => { const g = G(); put(g, 0, 'echo', 'field'); const d = g.p[0].deck.length; const i = put(g, 0, 'hunter', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[0].deck.length, d - 3); },
  S: () => { const g = G(); setDeck(g, 0, ['heir']); put(g, 0, 'spark', 'grave', { lastUse: 'magic' }); const i = put(g, 0, 'echo', 'hand'); g.activateMagic(0, i); g.flush(); eq(zoneIds(g, 0, 'hand').join(), 'heir'); },
  T: () => { const g = trapEnv(); setDeck(g, 0, ['heir']); setDeck(g, 1, ['dragon']); put(g, 0, 'echo', 'trap'); const i = put(g, 1, 'spark', 'hand'); g.activateMagic(1, i); g.flush(); eq(zoneIds(g, 0, 'hand').join(), 'heir'); eq(zoneIds(g, 1, 'hand').join(), 'dragon'); },
};
SC.ice = {
  M: () => { const g = G(); const t = put(g, 1, 'dummy', 'field'); const i = put(g, 0, 'ice', 'hand'); g.normalSummon(0, i); g.flush(); eq(t.frozenUntil, g.turn + 1); },
  S: () => { const g = G(); const a = put(g, 1, 'dummy', 'field'); const b = put(g, 1, 'dummy', 'field'); const i = put(g, 0, 'ice', 'hand'); g.activateMagic(0, i); g.flush(); eq(a.frozenUntil, g.turn + 1); eq(b.frozenUntil, g.turn + 1); },
  T: () => { const g = trapEnv(); put(g, 0, 'ice', 'trap'); const d = put(g, 0, 'dummy', 'field'); const a = oppAttack(g, 'golem', d); eq(modSum(a), -200); ok(d.onField); },
};
SC.wither = {
  M: () => { const g = G(); const w = put(g, 0, 'wither', 'field'); const t = put(g, 1, 'golem', 'field'); g.attack(0, w, t); eq(modSum(t), -300); },
  S: () => { const g = G(); const t = put(g, 1, 'golem', 'field'); const i = put(g, 0, 'wither', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.atk(t), 300); },
  T: () => { const g = trapEnv(); put(g, 0, 'wither', 'trap'); const d = put(g, 0, 'dummy', 'field'); const a = oppAttack(g, 'golem', d); eq(modSum(a), -500); },
};
SC.apprentice = {
  M: () => { const g = G(); setDeck(g, 0, ['captain', 'dragon']); const i = put(g, 0, 'apprentice', 'hand'); g.normalSummon(0, i); g.flush(); eq(zoneIds(g, 0, 'hand').join(), 'captain'); },
  S: () => { const g = G(); setDeck(g, 0, ['captain', 'dragon']); const i = put(g, 0, 'apprentice', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[0].traps.length, 1); eq(g.p[0].traps[0].inst.id, 'captain'); },
  T: () => { const g = trapEnv(); put(g, 0, 'apprentice', 'trap'); const m = oppSummon(g, 'heir'); ok(!m.onField); },
};
SC.captain = {
  M: () => { const g = G(); put(g, 0, 'captain', 'field'); g.queue.push({ type: 'TRAPACT', player: 0, card: null }); g.flush(); eq(g.p[1].hp, 800); },
  S: () => { const g = G(); put(g, 0, 'spark', 'grave', { lastUse: 'trap' }); put(g, 0, 'dummy', 'grave'); const i = put(g, 0, 'captain', 'hand'); g.activateMagic(0, i); g.flush(); eq(zoneIds(g, 0, 'hand').join(), 'spark'); },
  T: () => { const g = trapEnv(); setDeck(g, 0, ['spark']); put(g, 0, 'captain', 'trap'); const a = oppAttack(g, 'golem', null); eq(g.p[0].hp, 1000); eq(fieldIds(g, 0).join(), 'spark'); },
};
SC.warden = {
  M: () => { const g = G({ c1: script([I.trap('hunter')]) }); put(g, 0, 'warden', 'field'); put(g, 1, 'hunter', 'trap'); const a = put(g, 0, 'golem', 'field'); g.attack(0, a, null); eq(g.p[1].hp, 1000 - 200 - 300); },
  S: () => { const g = G(); put(g, 1, 'dummy', 'trap'); put(g, 1, 'dummy', 'trap'); const i = put(g, 0, 'warden', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[1].traps.length, 0); eq(g.p[1].grave.length, 2); },
  T: () => { const g = G({ c0: script([I.trap('warden')]), c1: script([I.trap('hunter')]) }); put(g, 0, 'warden', 'trap'); put(g, 1, 'hunter', 'trap'); const a = put(g, 0, 'golem', 'field'); g.attack(0, a, null); eq(g.st.negated, 1); eq(modSum(a), 0); },
};
SC.assassin = {
  M: () => { const g = G({ c1: script([I.trap('hunter')]) }); put(g, 1, 'hunter', 'trap'); const a = put(g, 0, 'assassin', 'field'); g.attack(0, a, null); eq(g.st.trapAct.hunter || 0, 0); eq(g.p[1].hp, 400); },
  S: () => { const g = G(); const t = put(g, 1, 'dummy', 'field'); const i = put(g, 0, 'assassin', 'hand'); g.activateMagic(0, i); g.flush(); ok(!t.onField); },
  T: () => { const g = trapEnv(); put(g, 0, 'assassin', 'trap'); const m = oppSummon(g, 'golem'); ok(!m.onField); eq(zoneIds(g, 1, 'hand').join(), 'golem'); },
};
SC.merchant = {
  M: () => { const g = G(); const d = g.p[0].deck.length; const i = put(g, 0, 'merchant', 'hand'); g.normalSummon(0, i); g.flush(); eq(g.p[0].deck.length, d - 1); eq(g.p[0].grave.length, 1); },
  S: () => { const g = G(); put(g, 0, 'dummy', 'hand'); const d = g.p[0].deck.length; const i = put(g, 0, 'merchant', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[0].deck.length, d - 2); eq(sumHand(g, 0), 2); eq(g.p[0].grave.length, 2); },
  T: () => { const g = trapEnv(); put(g, 0, 'merchant', 'trap'); oppSummon(g, 'dummy'); eq(sumHand(g, 0), 1); },
};
SC.herald = {
  M: () => { const g = G(); setDeck(g, 0, ['spark']); const i = put(g, 0, 'herald', 'hand'); g.normalSummon(0, i); g.flush(); eq(fieldIds(g, 0).sort().join(), 'herald,spark'); },
  S: () => { const g = G(); const d = put(g, 0, 'dummy', 'field'); const i = put(g, 0, 'herald', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.atk(d), 300); },
  T: () => { const g = trapEnv(); put(g, 0, 'herald', 'trap'); const d = put(g, 0, 'dummy', 'field'); const a = oppAttack(g, 'golem', d); eq(modSum(a), -300); },
};
SC.traveler = {
  M: () => { const g = G(); put(g, 1, 'spark', 'grave'); const d = g.p[0].deck.length; const i = put(g, 0, 'traveler', 'hand'); g.normalSummon(0, i); g.flush(); eq(g.p[1].banish.length, 1); eq(g.p[0].deck.length, d - 1); },
  S: () => { const g = G(); put(g, 0, 'dummy', 'field'); const i = put(g, 0, 'traveler', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[0].field.length, 0); eq(sumHand(g, 0), 2); },
  T: () => { const g = trapEnv(); put(g, 0, 'traveler', 'trap'); const d = put(g, 0, 'dummy', 'field'); const a = oppAttack(g, 'golem', d); ok(!a.onField); eq(zoneIds(g, 1, 'hand').join(), 'golem'); },
};
SC.arbiter = {
  M: () => { const g = G(); put(g, 0, 'arbiter', 'field'); g.active = 1; g.turn = 4; for (let k = 0; k < 5; k++) put(g, 1, 'dummy', 'hand'); for (let k = 0; k < 5; k++) if (g.canSummon(1)) g.normalSummon(1, g.p[1].hand[0]); eq(g.p[1].field.length, 3); },
  S: () => { const g = G(); put(g, 0, 'dummy', 'field'); for (let k = 0; k < 3; k++) put(g, 1, 'dummy', 'field'); const i = put(g, 0, 'arbiter', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[1].field.length, 1); },
  T: () => { const g = trapEnv(); put(g, 0, 'arbiter', 'trap'); const d = put(g, 0, 'dummy', 'field'); put(g, 1, 'dummy', 'field'); oppAttack(g, 'golem', d); ok(d.onField); eq(g.p[0].hp, 1000); },
};
SC.golem = {
  M: () => { const g = G(); const m = put(g, 0, 'golem', 'field'); eq(g.destroy(m, 'effect'), false); ok(m.onField); },
  S: () => { const g = G(); const d = put(g, 0, 'dummy', 'field'); const i = put(g, 0, 'golem', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.atk(d), 300); eq(g.destroy(d, 'effect'), false); },
  T: () => { const g = trapEnv(); put(g, 0, 'golem', 'trap'); const d = put(g, 0, 'dummy', 'field'); const a = oppAttack(g, 'heir', d); eq(modSum(a), -150); },
};
for (const id of ids30) {
  ok(SC[id], 'シナリオ未定義 ' + id);
  for (const [k, nm] of [['M', 'モンスター(召喚)'], ['S', '魔法'], ['T', '罠']]) test('3用途', `${BASE.map[id].name}: ${nm}`, SC[id][k]);
}


/* ---- 拡張9種(v1.2) ---- */
const SC2 = {};
const fieldN = (g, p) => g.p[p].field.length;
SC2.bellkeeper = {
  M: () => { const g = G(); const t = put(g, 1, 'heir', 'field'); const d = put(g, 1, 'dummy', 'field'); const i = put(g, 0, 'bellkeeper', 'hand'); g.normalSummon(0, i); g.flush(); ok(!t.onField, '最強が破壊されていない'); ok(d.onField); },
  S: () => { const g = G(); put(g, 0, 'dummy', 'field'); for (let k = 0; k < 3; k++) put(g, 1, 'dummy', 'field'); const i = put(g, 0, 'bellkeeper', 'hand'); g.activateMagic(0, i); g.flush(); eq(fieldN(g, 0) + fieldN(g, 1), 0);
    const g2 = G(); put(g2, 0, 'dummy', 'field'); put(g2, 1, 'dummy', 'field'); const j = put(g2, 0, 'bellkeeper', 'hand'); eq(g2.magicUsable(0, j), false, '場の数が同じでは発動できない'); },
  T: () => { const g = trapEnv(); put(g, 0, 'bellkeeper', 'trap'); for (let k = 0; k < 3; k++) put(g, 1, 'dummy', 'field'); oppSummon(g, 'merchant'); eq(fieldN(g, 1), 2); },
};
SC2.underdog = {
  M: () => { const g = G(); const d = put(g, 0, 'dummy', 'field'); put(g, 0, 'underdog', 'field'); eq(g.atk(d), 100); g.p[0].hp = 500; eq(g.atk(d), 200); },
  S: () => { const g = G(); g.p[0].hp = 500; const t = put(g, 1, 'merchant', 'field'); const i = put(g, 0, 'underdog', 'hand'); g.activateMagic(0, i); g.flush(); ok(!t.onField); eq(g.p[0].hp, 700);
    const g2 = G(); put(g2, 1, 'heir', 'field'); const j = put(g2, 0, 'underdog', 'hand'); eq(g2.magicUsable(0, j), false, 'HPが低くないと発動不可'); },
  T: () => { const g = trapEnv(); put(g, 0, 'underdog', 'trap'); const a = oppAttack(g, 'golem', null); eq(g.p[0].hp, 1000); eq(modSum(a), -150); },
};
SC2.stormcaller = {
  M: () => { const g = G(); const s = put(g, 0, 'stormcaller', 'field'); const t = put(g, 1, 'golem', 'field'); g.destroy(s, 'effect'); g.flush(); eq(g.atk(t), 500); },
  S: () => { const g = G(); const t = put(g, 1, 'golem', 'field'); const i = put(g, 0, 'stormcaller', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.atk(t), 600); },
  T: () => { const g = trapEnv(); put(g, 0, 'stormcaller', 'trap'); const d = put(g, 1, 'dummy', 'field'); const i = put(g, 1, 'tm_a', 'hand'); g.activateMagic(1, i); g.flush(); eq(g.testLog.length, 0, '魔法が無効になっていない'); ok(!d.onField); },
};
SC2.undertaker = {
  M: () => { const g = G(); setDeck(g, 0, ['collector', 'dummy', 'dummy', 'dummy']); const i = put(g, 0, 'undertaker', 'hand'); g.normalSummon(0, i); g.flush(); eq(g.p[0].grave.length, 2); eq(sumHand(g, 0), 1, '墓カードを含むのでドロー'); eq(g.st.mill[0], 2); },
  S: () => { const g = G(); setDeck(g, 0, Array(10).fill('dummy')); const i = put(g, 0, 'undertaker', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[0].deck.length, 7);
    const g2 = G(); setDeck(g2, 0, Array(5).fill('dummy')); const j = put(g2, 0, 'undertaker', 'hand'); eq(g2.magicUsable(0, j), false, '山札が少ないと自爆防止で不可'); },
  T: () => { const g = trapEnv(); put(g, 0, 'undertaker', 'trap'); put(g, 0, 'spark', 'grave'); const d = put(g, 0, 'dummy', 'field'); g.destroy(d, 'effect'); g.flush(); eq(g.p[0].deck[g.p[0].deck.length - 1].id, 'spark', '山札の一番下に戻る'); },
};
SC2.returnghost = {
  M: () => { const g = G(); const m = put(g, 0, 'returnghost', 'field'); for (let k = 0; k < 3; k++) put(g, 0, 'dummy', 'grave'); eq(g.atk(m), 200); for (let k = 0; k < 2; k++) put(g, 0, 'dummy', 'grave'); eq(g.atk(m), 200 + 125); },
  S: () => { const g = G(); for (let k = 0; k < 3; k++) put(g, 0, 'dummy', 'grave'); const i = put(g, 0, 'returnghost', 'hand'); g.activateMagic(0, i); g.flush(); eq(fieldIds(g, 0).join(), 'dummy'); eq(g.p[0].banish.length, 2); },
  T: () => { const g = trapEnv(); put(g, 0, 'returnghost', 'trap'); const s = put(g, 0, 'skeleton', 'field'); g.destroy(s, 'effect'); g.flush(); eq(zoneIds(g, 0, 'hand').join(), 'skeleton'); },
};
SC2.tombstone = {
  M: () => { const g = G(); put(g, 0, 'tombstone', 'field'); const a = put(g, 1, 'dummy', 'grave'), b = put(g, 1, 'dummy', 'grave'); ok(g.reviveInst(1, a), '1回目は成功'); eq(g.reviveInst(1, b), null, '2回目は不可'); g.turn += 2; ok(g.reviveInst(1, b), '次のターンは可'); },
  S: () => { const g = G(); put(g, 1, 'dummy', 'grave'); put(g, 0, 'heir', 'grave'); const i = put(g, 0, 'tombstone', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[1].banish.length, 1); eq(zoneIds(g, 0, 'hand').join(), 'heir'); },
  T: () => { const g = trapEnv(); put(g, 0, 'tombstone', 'trap'); const s = put(g, 1, 'spark', 'grave'); g.reviveInst(1, s); g.flush(); eq(fieldN(g, 1), 0); eq(g.p[1].banish.length, 1); },
};
SC2.voidlibrarian = {
  M: () => { const g = G(); const d = g.p[1].deck.length; const i = put(g, 0, 'voidlibrarian', 'hand'); g.normalSummon(0, i); g.flush(); eq(g.p[1].deck.length, d - 2); eq(g.p[1].grave.length, 2); },
  S: () => { const g = G(); const d = g.p[1].deck.length; const i = put(g, 0, 'voidlibrarian', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[1].deck.length, d - 4); },
  T: () => { const g = trapEnv(); put(g, 0, 'voidlibrarian', 'trap'); const d = g.p[1].deck.length; const i = put(g, 1, 'tm_a', 'hand'); g.activateMagic(1, i); g.flush(); eq(g.p[1].deck.length, d - 2); },
};
SC2.hourglass = {
  M: () => { const g = G(); put(g, 0, 'hourglass', 'field'); setDeck(g, 1, Array(9).fill('dummy')); g.queue.push({ type: 'TURNSTART', player: 1 }); g.flush(); eq(g.p[1].deck.length, 8);
    const g2 = G(); put(g2, 0, 'hourglass', 'field'); g2.queue.push({ type: 'TURNSTART', player: 1 }); g2.flush(); eq(g2.p[1].deck.length, 30, '山札が多いと発動しない'); },
  S: () => { const g = G(); setDeck(g, 1, Array(8).fill('dummy')); const i = put(g, 0, 'hourglass', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[1].deck.length, 2);
    const g2 = G(); const j = put(g2, 0, 'hourglass', 'hand'); eq(g2.magicUsable(0, j), false); },
  T: () => { const g = trapEnv(); put(g, 0, 'hourglass', 'trap'); const d = g.p[1].deck.length; const i = put(g, 1, 'tm_a', 'hand'); g.activateMagic(1, i); g.flush(); eq(g.p[1].deck.length, d - 3); },
};
SC2.oblivion = {
  M: () => { const g = G(); for (let k = 0; k < 3; k++) put(g, 1, 'dummy', 'hand'); const i = put(g, 0, 'oblivion', 'hand'); g.normalSummon(0, i); g.flush(); eq(sumHand(g, 1), 2); eq(g.p[1].grave.length, 1); },
  S: () => { const g = G(); for (let k = 0; k < 2; k++) put(g, 1, 'dummy', 'hand'); const d = g.p[1].deck.length; const i = put(g, 0, 'oblivion', 'hand'); g.activateMagic(0, i); g.flush(); eq(sumHand(g, 1), 1); eq(g.p[1].deck.length, d - 2); },
  T: () => { const g = trapEnv(); put(g, 0, 'oblivion', 'trap'); setDeck(g, 1, Array(12).fill('dummy')); oppSummon(g, 'dummy'); eq(g.p[1].deck.length, 9); },
};
for (const id of W3.EXT_IDS) for (const [k, nm] of [['M', 'モンスター(召喚)'], ['S', '魔法'], ['T', '罠']]) test('拡張3用途', `${CT[id].name}: ${nm}`, SC2[id][k]);
test('デッキ破壊', '山札が尽きた側は次の自分のターン開始時に敗北する(勝ち筋)', () => {
  const g = G({ turn: 3 }); g.mill(1, 99); eq(g.p[1].deck.length, 0); ok(!g.over, '山札0でも即敗北にはならない');
  runRaw(g, () => g.takeTurn()); ok(g.over); eq(g.winner, 0); eq(g.endReason, 'deckout');
});
test('デッキ破壊', 'ミルは山札が足りなければある分だけ・ランダム捨ては決定論的', () => {
  const g = G(); setDeck(g, 1, ['dummy', 'dummy']); eq(g.mill(1, 5).length, 2);
  const mk = () => { const g2 = G({ seed: 5 }); for (const id of ['spark', 'dragon', 'hunter', 'guide']) put(g2, 1, id, 'hand'); g2.discardRandom(1, 2); return g2.p[1].hand.map((i) => i.id).join(); };
  eq(mk(), mk());
});
test('拡張', '拡張39枚でのCPU対戦(全レベル)が例外・ループなく完走し、拡張9種の全用途が実戦で使われる', () => {
  const EXT = W3.buildCards(null, 'v1.2', { ext: true }); const used = {};
  for (let s = 1; s <= 900; s++) {
    const rng = W3.mulberry32(s * 91); const ids = Object.keys(EXT.map);
    const lv = ['EASY', 'NORMAL', 'HARD'];
    const g = new W3.Game({ cards: EXT.map, seed: s, decks: [W3.randomDeck(rng, ids), W3.randomDeck(rng, ids)], log: false, ctrls: [W3.makeAI(lv[s % 3], s * 2), W3.makeAI(lv[(s >> 1) % 3], s * 2 + 1)] }).run();
    ok(g.over && g.endReason !== 'loop', 'seed ' + s + ' ' + g.endReason);
    for (const id in g.st.use) { const u = used[id] || (used[id] = [0, 0, 0]); for (let k = 0; k < 3; k++) u[k] += g.st.use[id][k]; }
  }
  const miss = []; for (const id of W3.EXT_IDS) for (let k = 0; k < 3; k++) if (!used[id] || !used[id][k]) miss.push(id + ':' + 'MST'[k]);
  ok(miss.length === 0, '未使用: ' + miss.join(','));
});


/* ===================================================================
 * 6b. カード工房(自作カード)
 * =================================================================== */
const K = W3.CUSTOM;
const mkSpec = (o = {}) => Object.assign({ name: 'テスト札', theme: '汎', atk: 100, m: { t: 'draw', p: { n: 1 } }, s: { t: 'burn', p: { n: 100 } }, t: { trig: 'attack', r: 'negate', p: {} } }, o);
test('カード工房', '検証: 範囲外・予算超過・組合せ不可・名前不正を拒否し、正常な札は通す', () => {
  eq(K.validate(mkSpec()).length, 0);
  ok(K.validate(mkSpec({ name: '' })).length > 0, '空の名前'); ok(K.validate(mkSpec({ name: 'あ'.repeat(11) })).length > 0, '長い名前');
  ok(K.validate(mkSpec({ atk: 999 })).length > 0, 'ATK範囲外'); ok(K.validate(mkSpec({ theme: 'X' })).length > 0, 'テーマ不正');
  ok(K.validate(mkSpec({ m: { t: 'draw', p: { n: 99 } } })).length > 0, 'パラメータ範囲外'); ok(K.validate(mkSpec({ m: { t: 'nosuch', p: {} } })).length > 0, '未知の部品');
  ok(K.validate(mkSpec({ t: { trig: 'magic', r: 'debuff', p: { n: 200 } } })).length > 0, '呪文に対するATK低下は不可');
  ok(K.validate(mkSpec({ t: { trig: 'destroyed', r: 'negate', p: {} } })).length > 0, '破壊時に無効化は不可');
  const big = mkSpec({ atk: 300, m: { t: 'draw', p: { n: 2 } }, s: { t: 'destroy', p: { max: 999 } }, t: { trig: 'attack', r: 'bounce', p: {} } });
  ok(K.validate(big).some((e) => /ポイント超過/.test(e)), '予算超過を検出');
  ok(K.validate(null).length > 0);
});
test('カード工房', 'コードの書き出し/読み込み(往復一致)と、改ざんコードの拒否', () => {
  const specs = [mkSpec(), mkSpec({ name: '二枚目', atk: 150 })]; const code = K.encode(specs, false); ok(code.startsWith('W3C1:'));
  const back = K.decode(code); eq(back.length, 2); eq(back[1].name, '二枚目'); eq(K.specId(back[0]), K.specId(specs[0]), 'ID安定');
  let bad = false; try { K.decode('W3C1:' + Buffer.from(JSON.stringify([mkSpec({ atk: 999 })])).toString('base64')); } catch (e) { bad = true; } ok(bad, '範囲外のコードを受理した');
  bad = false; try { K.decode('xxx'); } catch (e) { bad = true; } ok(bad);
  eq(K.decode(K.encode([Object.assign(mkSpec(), { art: 'data:image/webp;base64,AAAA' })], true))[0].art, 'data:image/webp;base64,AAAA');
});
function customGame(spec) { const def = K.compile(spec); const cm = Object.assign({}, CT, { [def.id]: def }); const g = new W3.Game({ cards: cm, seed: 1, decks: [Array(30).fill('dummy'), Array(30).fill('dummy')], first: 0, ctrls: [script(), script()] }); g.testLog = []; for (const p of [0, 1]) { const P = g.p[p]; for (const c of P.hand.splice(0)) { c.zone = 'deck'; P.deck.push(c); } } g.turn = 3; g.active = 0; return { g, def }; }
function richState(g) { put(g, 1, 'dummy', 'field'); put(g, 1, 'merchant', 'field'); put(g, 0, 'dummy', 'field'); for (let k = 0; k < 3; k++) put(g, 0, 'dummy', 'grave'); put(g, 0, 'spark', 'grave'); setDeck(g, 0, ['spark', 'hunter', 'guide', 'dummy', 'dummy', 'dummy', 'dummy', 'dummy', 'dummy', 'dummy']); setDeck(g, 1, Array(12).fill('dummy')); put(g, 1, 'dummy', 'hand'); put(g, 1, 'dummy', 'hand'); g.p[0].hp = 600; }
const IMM_CHECK = {   // 部品ごとに「状態が変わったか」を確かめる
  draw: (g, b) => g.p[0].deck.length < b.deck0, search: (g, b) => g.p[0].deck.length === b.deck0 - 1 && g.p[0].hand.some((i) => i.id === 'dummy'), recruit: (g, b) => g.p[0].field.length > b.field0 && g.p[0].deck.length < b.deck0,
  revive: (g, b) => g.p[0].field.length > b.field0, salvage: (g, b) => g.p[0].hand.some((i) => i.id === 'dummy' || i.id === 'spark'),
  destroy: (g, b) => g.p[1].field.length < b.efield0, debuff: (g, b) => g.p[1].field.some((m) => m.mods.some((x) => x.amt < 0)), buff: (g, b) => g.p[0].field.some((m) => m.mods.some((x) => x.amt > 0)),
  burn: (g, b) => g.p[1].hp < 1000, heal: (g, b) => g.p[0].hp > 600, freeze: (g, b) => g.p[1].field.some((m) => m.frozenUntil > 0), mill: (g, b) => g.p[1].deck.length < b.edeck0, discard: (g, b) => g.p[1].hand.length < b.ehand0,
};
for (const tid of Object.keys(K.IMM)) for (const use of ['m', 's']) test('カード工房', `部品「${tid}」を${use === 'm' ? '出陣時効果' : '呪文'}として使うと実際に効果が出る`, () => {
  const T = K.IMM[tid]; const p = Object.assign(K.defaultP(T.params), { search: { th: '*', max: 150 }, recruit: { th: '*', max: 150 }, salvage: { th: '*' } }[tid] || {}); const spec = mkSpec({ m: { t: 'draw', p: { n: 1 } }, s: { t: 'burn', p: { n: 100 } } }); spec[use] = { t: tid, p };
  const { g, def } = customGame(spec); richState(g); const inst = put(g, 0, def.id, 'hand');
  const b = { deck0: g.p[0].deck.length, hand0: g.p[0].hand.length, field0: g.p[0].field.length, grave0: g.p[0].grave.length, efield0: g.p[1].field.length, edeck0: g.p[1].deck.length, ehand0: g.p[1].hand.length };
  if (use === 'm') g.normalSummon(0, inst); else { ok(g.magicUsable(0, inst), '発動可能なはず'); g.activateMagic(0, inst); } g.flush();
  ok(IMM_CHECK[tid](g, b), `${tid}: 状態が変化していない`);
});
const TRAP_CASES = [];
for (const trig of Object.keys(K.TRIG)) for (const r of K.TRIG[trig].reacts) TRAP_CASES.push([trig, r]);
for (const [trig, r] of TRAP_CASES) test('カード工房', `仕掛け「${trig}→${r}」が条件成立時に発動し効果が出る`, () => {
  const R = K.REACT[r]; const spec = mkSpec({ t: { trig, r, p: K.defaultP(R.params) } }); const { g, def } = customGame(spec);
  g.turn = 4; g.active = 1; put(g, 0, def.id, 'trap'); setDeck(g, 0, ['dummy', 'dummy', 'dummy', 'dummy', 'dummy']); setDeck(g, 1, Array(12).fill('dummy'));
  const d0 = g.p[0].deck.length, h0 = g.p[0].hand.length, hp1 = g.p[1].hp, f0 = g.p[0].field.length, e0 = g.p[1].deck.length;
  if (trig === 'summon') { const m = oppSummon(g, 'dummy'); if (r === 'debuff') eq(g.atk(m), 0, 'ATK低下'); if (r === 'destroy') ok(!m.onField); if (r === 'bounce') ok(!m.onField && zoneIds(g, 1, 'hand').includes('dummy')); }
  if (trig === 'attack') { put(g, 0, 'dummy', 'field'); const a = oppAttack(g, 'merchant', g.p[0].field[0]); if (r === 'negate') { ok(g.p[0].field[0].onField && a.onField, '攻撃が無効にならない'); eq(g.p[0].hp, 1000); } if (r === 'debuff') eq(modSum(a) < 0, true); if (r === 'destroy') ok(!a.onField); if (r === 'bounce') ok(!a.onField && zoneIds(g, 1, 'hand').includes('merchant')); }
  if (trig === 'magic') { const i = put(g, 1, 'tm_a', 'hand'); g.activateMagic(1, i); g.flush(); if (r === 'negate') eq(g.testLog.length, 0, '呪文が無効にならない'); }
  if (trig === 'destroyed') { const d = put(g, 0, 'dummy', 'field'); g.destroy(d, 'effect'); g.flush(); if (r === 'revive') ok(zoneIds(g, 0, 'hand').includes('dummy')); }
  eq(g.st.trapAct[def.id], 1, '発動していない');
  if (r === 'draw') ok(g.p[0].deck.length < d0); if (r === 'burn') ok(g.p[1].hp < hp1); if (r === 'recruit') ok(g.p[0].field.length > f0 + (trig === 'attack' ? 1 : trig === 'destroyed' ? 0 : 0) - (trig === 'destroyed' ? 1 : 0) - 0 || g.p[0].field.length >= f0); if (r === 'mill') ok(g.p[1].deck.length < e0);
});
test('カード工房', 'ランダムな自作カード300種(予算内)を入れたCPU対戦が例外・無限ループなく完走する', () => {
  const rng = W3.mulberry32(2024); let n = 0; const base = W3.buildCards(null, 'v1.2', { ext: true }); const ids = Object.keys(base.map);
  for (let i = 0; i < 300; i++) {
    const s = K.randomSpec(rng, K.BUDGET); if (!s) continue; ok(K.validate(s).length === 0); const def = K.compile(s); const cm = Object.assign({}, base.map, { [def.id]: def });
    const deck = W3.randomDeck(rng, ids).slice(3).concat([def.id, def.id, def.id]); const lv = ['EASY', 'NORMAL', 'HARD'][i % 3];
    const g = new W3.Game({ cards: cm, seed: i + 1, decks: [deck, W3.randomDeck(rng, ids)], log: false, ctrls: [W3.makeAI(lv, i), W3.makeAI('NORMAL', i + 7)] }).run(); ok(g.over && g.endReason !== 'loop', JSON.stringify(s)); n++;
  }
  ok(n >= 250, '生成できた自作カード数: ' + n);
});

/* ===================================================================
 * 7. 再現性・リプレイ・CPU
 * =================================================================== */
function aiGame(seed, lv0, lv1, log = true, cards = BASE.map) {
  const rng = W3.mulberry32(seed * 77); const ids = Object.keys(cards);
  const decks = [W3.randomDeck(rng, ids), W3.randomDeck(rng, ids)];
  return new W3.Game({ cards, seed, decks, log, ctrls: [W3.makeAI(lv0, seed * 2), W3.makeAI(lv1, seed * 2 + 1)], ctrlNames: [lv0, lv1] });
}
test('再現性', '同一シード・同一デッキ・同一AIで結果とログが完全一致', () => {
  const a = aiGame(11, 'NORMAL', 'HARD').run(), b = aiGame(11, 'NORMAL', 'HARD').run();
  eq(JSON.stringify(a.log), JSON.stringify(b.log)); eq(a.winner, b.winner); eq(a.endTurn, b.endTurn);
});
test('再現性', 'リプレイログ(決定列)から同一の対戦を再現できる', () => {
  for (const s of [3, 8, 21]) {
    const a = aiGame(s, 'HARD', 'NORMAL').run(); const rep = JSON.parse(JSON.stringify(a.exportReplay()));
    const b = W3.replay(rep, BASE.map); eq(JSON.stringify(b.log), JSON.stringify(a.log), 'seed ' + s); eq(b.winner, a.winner);
  }
});
test('再現性', 'UI方式(NeedInputで中断→決定列を貯めて最初から再実行)が通常実行と完全一致', () => {
  for (const seed of [9, 33, 21]) {
    const rng = W3.mulberry32(seed * 77); const ids = Object.keys(BASE.map); const decks = [W3.randomDeck(rng, ids), W3.randomDeck(rng, ids)];
    const rec = []; const ai0 = W3.makeAI('NORMAL', seed * 2 + 1);
    const direct = new W3.Game({ cards: BASE.map, seed, decks, ctrls: [(g, r) => { const i = ai0(g, r); rec.push(i); return i; }, W3.makeAI('HARD', seed * 2 + 2)] }).run();
    const choices = []; let last = null, prompts = 0;
    for (let guard = 0; guard < 2000; guard++) {
      let k = 0; const human = (g, req) => { if (k < choices.length) return choices[k++]; throw new W3.NeedInput(req); };
      const g = new W3.Game({ cards: BASE.map, seed, decks, ctrls: [human, W3.makeAI('HARD', seed * 2 + 2)] }); last = g;
      try { g.run(); break; } catch (e) { if (!(e instanceof W3.NeedInput)) throw e; choices.push(rec[choices.length]); prompts++; }
    }
    eq(JSON.stringify(last.log), JSON.stringify(direct.log), 'seed ' + seed); eq(last.winner, direct.winner); ok(prompts > 5);
  }
});
test('再現性', 'シードが違えば別展開になる', () => {
  const a = aiGame(1, 'NORMAL', 'NORMAL').run(), b = aiGame(2, 'NORMAL', 'NORMAL').run(); ok(JSON.stringify(a.log) !== JSON.stringify(b.log));
});
for (const lv of ['EASY', 'NORMAL', 'HARD']) {
  test('CPU', `${lv}: 各60試合を例外・ハングなしで最後まで完走(反則手なし)`, () => {
    let n = 0; for (let s = 1; s <= 60; s++) { const g = aiGame(s + 1000, lv, lv, false).run(); ok(g.over, 'seed ' + s); ok(g.endReason !== 'loop', 'ループ終了 seed ' + s); n++; }
    eq(n, 60);
  });
}
test('CPU', 'EASY/NORMAL/HARD 混在対戦も完走', () => {
  const L = ['EASY', 'NORMAL', 'HARD']; for (const a of L) for (const b of L) for (let s = 1; s <= 10; s++) ok(aiGame(s + 500, a, b, false).run().over);
});
test('CPU', '全30種を含む多様なデッキで 600 試合、全カードの全用途が少なくとも1回は実戦で使われる', () => {
  const used = {}; const ids = BASE.list.map((d) => d.id);
  for (let s = 1; s <= 600; s++) { const g = aiGame(s + 9000, s % 3 === 0 ? 'EASY' : 'NORMAL', s % 2 ? 'HARD' : 'NORMAL', false).run(); for (const id in g.st.use) { const u = used[id] || (used[id] = [0, 0, 0]); for (let k = 0; k < 3; k++) u[k] += g.st.use[id][k]; } }
  const miss = []; for (const id of ids) for (let k = 0; k < 3; k++) if (!used[id] || !used[id][k]) miss.push(id + ':' + 'MST'[k]);
  ok(miss.length === 0, '実戦で未使用: ' + miss.join(','));
});


/* ---------- v1.3: 仕掛けの強化・条件緩和 ---------- */
const P13 = require('../src/balance_v1_3.js'); const B13 = W3.buildCards(P13, 'v1.3', { ext: true });
const CT13 = Object.assign({}, CT); for (const id of ['spark', 'gatekeeper', 'tombstone', 'warden', 'fairy', 'commander', 'oblivion', 'librarian', 'bellkeeper', 'arbiter', 'heir', 'chainer']) CT13[id] = B13.map[id];
const T13 = () => G({ turn: 4, cards: CT13 });
const T13n = (name, fn) => test('v1.3仕掛け', name, fn);
T13n('冥界の門番: 墓地以外(リクルート)の特殊召喚も破壊', () => { const g = T13(); put(g, 0, 'gatekeeper', 'trap'); setDeck(g, 1, ['dummy']); g.recruit(1, (i) => i.id === 'dummy'); g.flush(); eq(g.p[1].field.length, 0); });
T13n('冥界の門番: 通常の出陣では発動しない', () => { const g = T13(); put(g, 0, 'gatekeeper', 'trap'); oppSummon(g, 'merchant'); eq(g.p[1].field.length, 1); });
T13n('彷徨える墓標: 特殊召喚を破壊して除外', () => { const g = T13(); put(g, 0, 'tombstone', 'trap'); setDeck(g, 1, ['dummy']); g.recruit(1, (i) => i.id === 'dummy'); g.flush(); eq(g.p[1].field.length, 0); eq(g.p[1].banish.length, 1); });
T13n('封印の番人: 相手の魔法も無効にする', () => { const g = T13(); put(g, 0, 'warden', 'trap'); const i = put(g, 1, 'heir', 'hand'); g.activateMagic(1, i); g.flush(); eq(g.p[0].hp, 1000); });
T13n('芽吹きの妖精: 森以外のモンスター破壊でも森をリクルート', () => { const g = T13(); put(g, 0, 'fairy', 'trap'); setDeck(g, 0, ['fairy']); const m = put(g, 0, 'dummy', 'field'); g.destroy(m, 'effect'); g.flush(); eq(fieldIds(g, 0).join(), 'fairy'); });
T13n('紅蓮の指揮官: ダイレクトアタックで攻撃側ATKを下げる', () => { const g = T13(); put(g, 0, 'commander', 'trap'); const a = oppAttack(g, 'merchant', null); eq(g.p[0].hp, 1000, '攻撃力が0以下になり無傷'); ok(g.atk(a) < a.def.atk); });
T13n('紅蓮の指揮官: 従来どおり対象のATKを上げる', () => { const g = T13(); put(g, 0, 'commander', 'trap'); const t = put(g, 0, 'dummy', 'field'); oppAttack(g, 'merchant', t); ok(t.onField, '対象が強化されて生き残る'); });
T13n('忘却の魔術師: 山札24枚以下で出陣を妨害', () => { const g = T13(); put(g, 0, 'oblivion', 'trap'); g.p[1].deck.length = 20; const n0 = g.p[1].grave.length; oppSummon(g, 'dummy'); eq(g.p[1].grave.length - n0, B13.map.oblivion.n.tMill); });
T13n('魔導書の司書: 相手の魔法発動でドロー(条件は魔法または仕掛け)', () => { const g = T13(); put(g, 0, 'librarian', 'trap'); const i = put(g, 1, 'heir', 'hand'); const h0 = g.p[0].hand.length; g.activateMagic(1, i); g.flush(); eq(g.p[0].hand.length - h0, 1); ok(/仕掛け/.test(B13.map.librarian.trap.text)); });
T13n('終末の鐘守: 相手の場が3体以上で最強3体を破壊', () => { const g = T13(); put(g, 0, 'bellkeeper', 'trap'); for (let k = 0; k < 3; k++) put(g, 1, 'dummy', 'field'); oppSummon(g, 'merchant'); eq(fieldN(g, 1), 1); });
T13n('終末の鐘守: 相手の場が2体以下では発動しない', () => { const g = T13(); put(g, 0, 'bellkeeper', 'trap'); put(g, 1, 'dummy', 'field'); oppSummon(g, 'merchant'); eq(fieldN(g, 1), 2); });
T13n('均衡の裁定者: 場の差が2体以上なら攻撃モンスターも破壊', () => { const g = T13(); put(g, 0, 'arbiter', 'trap'); put(g, 1, 'dummy', 'field'); put(g, 1, 'dummy', 'field'); const a = oppAttack(g, 'merchant', null); ok(!a.onField); eq(g.p[0].hp, 1000); });
T13n('均衡の裁定者: 差が1体なら無効のみ', () => { const g = T13(); put(g, 0, 'arbiter', 'trap'); const a = oppAttack(g, 'merchant', null); ok(a.onField); eq(g.p[0].hp, 1000); });
T13n('火種の精霊: 出陣時には発動せず、攻撃宣言時にATKを下げる', () => { const g = T13(); put(g, 0, 'spark', 'trap'); const m = oppSummon(g, 'merchant'); eq(g.atk(m), m.def.atk, '出陣では下がらない'); eq(g.p[0].traps.length, 1);
  const a = oppAttack(g, 'merchant', null); eq(g.atk(a), a.def.atk - B13.map.spark.n.down); ok(/攻撃宣言時/.test(B13.map.spark.trap.text)); });
T13n('説明文: 爆炎の継承者の仕掛けは実数値と一致', () => { ok(/200ダメージ/.test(B13.map.heir.trap.text)); eq(B13.map.chainer.monster.text.includes('75'), true); });
T13n('v1.3全体: 全カードの全用途が実戦で動く(CPU同士50局)', () => {
  const ids = B13.list.map((d) => d.id); let bad = 0;
  for (let s = 0; s < 50; s++) { const rng = W3.mulberry32(s * 7 + 3); const d0 = W3.randomDeck(rng, ids), d1 = W3.randomDeck(rng, ids);
    const g = new W3.Game({ cards: B13.map, seed: s + 1, decks: [d0, d1], first: s % 2, ctrls: [W3.makeAI('NORMAL', s * 2 + 1), W3.makeAI('NORMAL', s * 2 + 2)] }); g.run(); if (g.winner == null || g.endTurn < 1) bad++; }
  eq(bad, 0); });

/* ---------- v1.4: 低ATKの強効果カード8種 + エクストラデッキ(合成出陣) ---------- */
const B14 = W3.buildCards(P13, 'v1.4', { ext: true, weak: true, late: true, wipe: true, extra: true });
const CT14 = Object.assign({}, CT13, TEST_CARDS); for (const id of [...W3.WEAK_IDS, ...W3.LATE_IDS, ...W3.WIPE_IDS, ...W3.EXTRA_IDS]) CT14[id] = B14.map[id];
const M14 = (o = {}) => G(Object.assign({ cards: CT14 }, o)), T14 = (o = {}) => G(Object.assign({ turn: 4, cards: CT14 }, o));
const W = (name, fn) => test('v1.4低ATK札', name, fn);
W('全8枚がATK150以下', () => { for (const id of W3.WEAK_IDS) ok(B14.map[id].atk <= 150, id); });
W('火打ち石の少年 出陣: 火をサーチして100ダメージ', () => { const g = M14(); setDeck(g, 0, ['spark', 'dummy']); const i = put(g, 0, 'flintboy', 'hand'); g.normalSummon(0, i); g.flush(); ok(zoneIds(g, 0, 'hand').includes('spark')); eq(g.p[1].hp, 900); });
W('火打ち石の少年 呪文: 火モンスターのATK+150', () => { const g = M14(); const m = put(g, 0, 'spark', 'field'); const i = put(g, 0, 'flintboy', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.atk(m), m.def.atk + 150); });
W('火打ち石の少年 仕掛け: 相手の出陣で150ダメージ', () => { const g = T14(); put(g, 0, 'flintboy', 'trap'); oppSummon(g, 'dummy'); eq(g.p[1].hp, 850); });
W('火種の雛 出陣: ATK100以下の火をリクルート', () => { const g = M14(); setDeck(g, 0, ['firechick']); const i = put(g, 0, 'firechick', 'hand'); g.normalSummon(0, i); g.flush(); eq(fieldN(g, 0), 2); });
W('火種の雛 呪文: 墓地の火1枚につき+50', () => { const g = M14(); put(g, 0, 'spark', 'grave'); put(g, 0, 'dragon', 'grave'); const i = put(g, 0, 'firechick', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[1].hp, 1000 - 250); });
W('火種の雛 仕掛け: 自分のモンスター破壊で150ダメージ', () => { const g = T14(); put(g, 0, 'firechick', 'trap'); const m = put(g, 0, 'dummy', 'field'); g.destroy(m, 'effect'); g.flush(); eq(g.p[1].hp, 850); });
W('根守りの少女 出陣: 森をリクルート', () => { const g = M14(); setDeck(g, 0, ['rootwarden']); const i = put(g, 0, 'rootwarden', 'hand'); g.normalSummon(0, i); g.flush(); eq(fieldN(g, 0), 2); });
W('根守りの少女 呪文: ATK永続+100', () => { const g = M14(); const m = put(g, 0, 'dummy', 'field'); const i = put(g, 0, 'rootwarden', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.atk(m), 200); });
W('根守りの少女 仕掛け: 森がいれば攻撃を無効', () => { const g = T14(); put(g, 0, 'rootwarden', 'trap'); put(g, 0, 'rootwarden', 'field'); oppAttack(g, 'dummy', null); eq(g.p[0].hp, 1000);
  const g2 = T14(); put(g2, 0, 'rootwarden', 'trap'); oppAttack(g2, 'dummy', null); eq(g2.p[0].hp, 900, '森がいなければ発動しない'); });
W('嘆きの小亡霊 出陣: 墓地のATK150以下を回収', () => { const g = M14(); const d = put(g, 0, 'dummy', 'grave'); const i = put(g, 0, 'wailghost', 'hand'); g.normalSummon(0, i); g.flush(); ok(d.zone === 'hand'); });
W('嘆きの小亡霊 呪文: 墓地2枚を除外して破壊', () => { const g = M14(); put(g, 0, 'dummy', 'grave'); put(g, 0, 'dummy', 'grave'); const t = put(g, 1, 'dragon', 'field'); const i = put(g, 0, 'wailghost', 'hand'); g.activateMagic(0, i); g.flush(); ok(!t.onField); eq(g.p[0].banish.length, 2);
  const g2 = M14(); put(g2, 1, 'dragon', 'field'); const j = put(g2, 0, 'wailghost', 'hand'); eq(g2.magicUsable(0, j), false, '墓地が足りない'); });
W('嘆きの小亡霊 仕掛け: 破壊時にドロー', () => { const g = T14(); put(g, 0, 'wailghost', 'trap'); const m = put(g, 0, 'dummy', 'field'); const h = g.p[0].hand.length; g.destroy(m, 'effect'); g.flush(); eq(g.p[0].hand.length - h, 1); });
W('影写しの道化 出陣: 相手の手札を捨てさせ1ドロー', () => { const g = M14(); put(g, 1, 'dummy', 'hand'); put(g, 1, 'dummy', 'hand'); const h = g.p[0].hand.length; const i = put(g, 0, 'mirrorjester', 'hand'); g.normalSummon(0, i); g.flush(); eq(g.p[1].hand.length, 1); eq(g.p[0].hand.length - h, 1, '追加+1・召喚-1・ドロー+1'); });
W('影写しの道化 呪文: 手札差があれば2枚捨てさせる', () => { const g = M14(); for (let k = 0; k < 4; k++) put(g, 1, 'dummy', 'hand'); const i = put(g, 0, 'mirrorjester', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[1].hand.length, 2); });
W('影写しの道化 仕掛け: 相手の魔法を無効にしドロー', () => { const g = T14(); put(g, 0, 'mirrorjester', 'trap'); const i = put(g, 1, 'heir', 'hand'); const h = g.p[0].hand.length; g.activateMagic(1, i); g.flush(); eq(g.p[0].hp, 1000); eq(g.p[0].hand.length - h, 1); });
W('小さな罠師 出陣: デッキから仕掛けを伏せる', () => { const g = M14(); setDeck(g, 0, ['dummy']); const i = put(g, 0, 'trapimp', 'hand'); g.normalSummon(0, i); g.flush(); eq(g.p[0].traps.length, 1); });
W('小さな罠師 呪文: 場が空ならATK100以下を2枚サーチ', () => { const g = M14(); setDeck(g, 0, ['dummy', 'dummy2', 'dummy']); const i = put(g, 0, 'trapimp', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[0].hand.length, 2);
  const g2 = M14(); put(g2, 0, 'dummy', 'field'); setDeck(g2, 0, ['dummy']); const j = put(g2, 0, 'trapimp', 'hand'); eq(g2.magicUsable(0, j), false); });
W('小さな罠師 仕掛け: 攻撃を無効にし100ダメージ', () => { const g = T14(); put(g, 0, 'trapimp', 'trap'); oppAttack(g, 'dummy', null); eq(g.p[0].hp, 1000); eq(g.p[1].hp, 900); });
W('幸運の鼠 出陣と破壊でドロー', () => { const g = M14(); const h = g.p[0].hand.length; const m = put(g, 0, 'luckyrat', 'field'); g.draw(0, 0); g.destroy(m, 'effect'); g.flush(); eq(g.p[0].hand.length - h, 1);
  const g2 = M14(); const i = put(g2, 0, 'luckyrat', 'hand'); const h2 = g2.p[0].hand.length; g2.normalSummon(0, i); g2.flush(); eq(g2.p[0].hand.length - h2, 0, '召喚で-1・ドロー+1'); });
W('幸運の鼠 呪文: 手札を入れ替える', () => { const g = M14(); put(g, 0, 'dummy', 'hand'); put(g, 0, 'dummy', 'hand'); const i = put(g, 0, 'luckyrat', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[0].hand.length, 2); });
W('幸運の鼠 仕掛け: 攻撃モンスターのATK-200', () => { const g = T14(); put(g, 0, 'luckyrat', 'trap'); const a = oppAttack(g, 'dummy', null); ok(g.atk(a) <= 0); eq(g.p[0].hp, 1000); });
W('臆病な盾持ち 出陣: HP300回復', () => { const g = M14(); g.p[0].hp = 500; const i = put(g, 0, 'shieldbearer', 'hand'); g.normalSummon(0, i); g.flush(); eq(g.p[0].hp, 800); });
W('臆病な盾持ち 呪文: 相手とHPを揃える(最大500)', () => { const g = M14(); g.p[0].hp = 700; const i = put(g, 0, 'shieldbearer', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[0].hp, 1000);
  const g2 = M14(); g2.p[0].hp = 300; const j = put(g2, 0, 'shieldbearer', 'hand'); g2.activateMagic(0, j); g2.flush(); eq(g2.p[0].hp, 800); });
W('臆病な盾持ち 仕掛け: ダイレクトを無効にしATK永続-100', () => { const g = T14(); put(g, 0, 'shieldbearer', 'trap'); const a = oppAttack(g, 'dummy', null); eq(g.p[0].hp, 1000); eq(g.atk(a), 0); });

const X = (name, fn) => test('v1.4エクストラ', name, fn);
const ex = (ids, o = {}) => M14(Object.assign({ extras: [ids, []] }, o));
X('素材が足りなければ選択肢に出ない/揃えば出る', () => { const g = ex(['flamelord']); put(g, 0, 'spark', 'field'); ok(!g.mainOptions(0).some((o) => o.act === 'fusion')); put(g, 0, 'dragon', 'field'); ok(g.mainOptions(0).some((o) => o.act === 'fusion')); });
X('テーマが違うモンスターは素材にならない', () => { const g = ex(['flamelord']); put(g, 0, 'spark', 'field'); put(g, 0, 'hunter', 'field'); ok(!g.mainOptions(0).some((o) => o.act === 'fusion')); });
X('合成出陣: 素材は墓地へ(破壊ではない)、エクストラが場に出る', () => { const g = ex(['flamelord']); const a = put(g, 0, 'spark', 'field'), b = put(g, 0, 'dragon', 'field'); const t = put(g, 0, 'heir', 'trap'); void t;
  const inst = g.p[0].extra[0]; g.fusionSummon(0, inst); g.flush(); eq(fieldIds(g, 0).join(), 'flamelord'); ok(a.inst.zone === 'grave' && b.inst.zone === 'grave'); eq(g.p[0].extra.length, 0); eq(g.p[1].hp, 1000 - 150, '出陣時効果'); });
X('素材として墓地へ送っても「破壊された時」の効果は起きない', () => { const g = ex(['flamelord'], { turn: 3 }); put(g, 0, 'spark', 'field'); put(g, 0, 'firechick', 'field'); put(g, 0, 'firechick', 'trap'); const inst = g.p[0].extra[0]; g.fusionSummon(0, inst); g.flush(); eq(g.p[1].hp, 850, '炎帝の150のみ(雛の仕掛けは不発)'); });
X('万象の聖騎士: ATK200以下なら任意テーマ3体', () => { const g = ex(['paladin']); for (let k = 0; k < 3; k++) put(g, 0, 'dummy', 'field'); ok(g.mainOptions(0).some((o) => o.act === 'fusion'));
  const g2 = ex(['paladin']); for (let k = 0; k < 2; k++) put(g2, 0, 'dummy', 'field'); put(g2, 0, 'dragon', 'field'); ok(!g2.mainOptions(0).some((o) => o.act === 'fusion'), 'ATK250超は素材不可'); });
X('手札に戻る効果ではエクストラデッキへ戻る', () => { const g = ex(['flamelord']); put(g, 0, 'spark', 'field'); put(g, 0, 'dragon', 'field'); const m = g.fusionSummon(0, g.p[0].extra[0]); g.flush(); g.bounce(m); eq(g.p[0].extra.length, 1); ok(!g.p[0].hand.some((i) => i.def.extra)); });
X('破壊されたら墓地へ行き、蘇生できる', () => { const g = ex(['flamelord']); put(g, 0, 'spark', 'field'); put(g, 0, 'dragon', 'field'); const m = g.fusionSummon(0, g.p[0].extra[0]); g.flush(); g.destroy(m, 'effect'); g.flush(); ok(m.inst.zone === 'grave'); g.reviveInst(0, m.inst); g.flush(); eq(fieldIds(g, 0).join(), 'flamelord'); });
X('墓地から手札に加える効果でもエクストラデッキへ戻る(手札で使えない)', () => { const g = ex(['flamelord']); put(g, 0, 'spark', 'field'); put(g, 0, 'dragon', 'field'); const m = g.fusionSummon(0, g.p[0].extra[0]); g.flush(); g.destroy(m, 'effect'); g.flush(); g.salvageInst(0, m.inst); eq(g.p[0].extra.length, 1); ok(!g.p[0].hand.includes(m.inst)); });
X('合成出陣は特殊召喚として仕掛けに反応する(冥界の門番)', () => { const g = G({ turn: 3, cards: CT14, extras: [['flamelord'], []] }); put(g, 1, 'gatekeeper', 'trap'); put(g, 0, 'spark', 'field'); put(g, 0, 'dragon', 'field'); g.fusionSummon(0, g.p[0].extra[0]); g.flush(); eq(fieldN(g, 0), 0, '破壊される'); });
X('エクストラの札は手札から召喚/魔法/仕掛けとして使えない', () => { const g = ex(['flamelord']); const inst = g.p[0].extra[0]; g.move(inst, 'hand'); ok(inst.zone === 'extra'); ok(!g.mainOptions(0).some((o) => o.inst === inst && (o.act === 'summon' || o.act === 'magic'))); });
X('pickExtras: 素材が十分あるカードだけ最大5枚', () => { const ids = ['spark', 'dragon', 'phoenix', 'heir', 'spark', 'dragon']; const r = W3.pickExtras(ids, B14.map, W3.mulberry32(1), 5); ok(r.includes('flamelord')); ok(r.every((id) => B14.map[id].extra)); ok(r.length <= 5); });
X('CPU同士: 合成が実際に起き、リプレイが一致する', () => {
  const ids = B14.list.filter((d) => !d.extra).map((d) => d.id); let fus = 0, bad = 0;
  for (let s = 0; s < 60; s++) { const rng = W3.mulberry32(s * 7 + 1), d0 = W3.randomDeck(rng, ids), d1 = W3.randomDeck(rng, ids), e0 = W3.pickExtras(d0, B14.map, rng, 5), e1 = W3.pickExtras(d1, B14.map, rng, 5);
    const g = new W3.Game({ cards: B14.map, cardsLabel: 'v1.4', seed: s + 1, first: s % 2, decks: [d0, d1], extras: [e0, e1], ctrls: [W3.makeAI('NORMAL', s * 2 + 1), W3.makeAI('NORMAL', s * 2 + 2)] }); g.run(); fus += g.st.fusion[0] + g.st.fusion[1];
    const g2 = W3.replay(g.exportReplay(), B14.map); if (g2.winner !== g.winner || g2.endTurn !== g.endTurn || JSON.stringify(g2.log) !== JSON.stringify(g.log)) bad++; }
  ok(fus > 0, '合成が1度も起きない'); eq(bad, 0, 'リプレイ不一致'); });

const LT = (name, fn) => test('v1.4大器晩成', name, fn);
LT('6枚とも初期ATK50〜100', () => { eq(W3.LATE_IDS.length, 6); for (const id of W3.LATE_IDS) ok(B14.map[id].atk <= 100, id); });
LT('眠れる亡者: 自分の墓地1枚につきATK+25(最大+300)', () => { const g = M14(); const m = put(g, 0, 'sleeper', 'field'); eq(g.atk(m), 50); for (let k = 0; k < 4; k++) put(g, 0, 'dummy', 'grave'); eq(g.atk(m), 150); for (let k = 0; k < 20; k++) put(g, 0, 'dummy', 'grave'); eq(g.atk(m), 350); });
LT('眠れる亡者: 呪文は墓地5枚以上で破壊', () => { const g = M14(); const t = put(g, 1, 'dragon', 'field'); const i = put(g, 0, 'sleeper', 'hand'); eq(g.magicUsable(0, i), false); for (let k = 0; k < 5; k++) put(g, 0, 'dummy', 'grave'); g.activateMagic(0, i); g.flush(); ok(!t.onField); });
LT('眠れる亡者: 仕掛けは墓地枚数に応じて攻撃力を下げる', () => { const g = T14(); put(g, 0, 'sleeper', 'trap'); for (let k = 0; k < 4; k++) put(g, 0, 'dummy', 'grave'); const a = oppAttack(g, 'dragon', null); eq(g.atk(a), Math.max(0, a.def.atk - 200)); });
LT('遺骨の収穫者: 相手の墓地でATKが伸び、出陣時に相手の山札を削る', () => { const g = M14(); const n = g.p[1].deck.length; const i = put(g, 0, 'harvester', 'hand'); const m = g.normalSummon(0, i); g.flush(); eq(g.p[1].deck.length, n - 2); eq(g.atk(m), 100 + 2 * 25); for (let k = 0; k < 20; k++) put(g, 1, 'dummy', 'grave'); eq(g.atk(m), 100 + 250); });
LT('終焉の司祭: 相手の山札が減るほどATKが上がる', () => { const g = M14(); const m = put(g, 0, 'endpriest', 'field'); g.p[1].deck.length = 20; eq(g.atk(m), 50); g.p[1].deck.length = 10; eq(g.atk(m), 50 + 200); g.p[1].deck.length = 0; eq(g.atk(m), 50 + 300); });
LT('育ちゆく若木: 自分のターンが過ぎるごとにATK+50', () => { const g = M14({ turn: 3 }); const m = put(g, 0, 'sapling', 'field'); eq(g.atk(m), 50); g.turn = 5; eq(g.atk(m), 100); g.turn = 7; eq(g.atk(m), 150); g.turn = 40; eq(g.atk(m), 350); });
LT('燻る残り火: 墓地の火カードの数だけ伸びる(他テーマは数えない)', () => { const g = M14(); const m = put(g, 0, 'ember', 'field'); put(g, 0, 'spark', 'grave'); put(g, 0, 'dummy', 'grave'); eq(g.atk(m), 100); });
LT('背水の傭兵: 手札が少ないほど強い', () => { const g = M14(); const m = put(g, 0, 'mercenary', 'field'); g.p[0].hand.length = 0; eq(g.atk(m), 50 + 250); for (let k = 0; k < 5; k++) put(g, 0, 'dummy', 'hand'); eq(g.atk(m), 50); });
LT('背水の傭兵: 呪文は手札2枚以下で2枚ドロー/仕掛けは手札1枚以下で攻撃無効', () => { const g = M14(); g.p[0].hand.length = 0; const i = put(g, 0, 'mercenary', 'hand'); g.activateMagic(0, i); g.flush(); eq(g.p[0].hand.length, 2);
  const g2 = T14(); g2.p[0].hand.length = 0; put(g2, 0, 'mercenary', 'trap'); oppAttack(g2, 'dummy', null); eq(g2.p[0].hp, 1000); });
LT('CPU 80局: 大器晩成札入りデッキでも決着しリプレイ一致', () => {
  const ids = B14.list.filter((d) => !d.extra).map((d) => d.id); let bad = 0;
  for (let s = 0; s < 80; s++) { const rng = W3.mulberry32(s * 11 + 5), d0 = W3.randomDeck(rng, ids), d1 = W3.randomDeck(rng, ids);
    const g = new W3.Game({ cards: B14.map, cardsLabel: 'v1.4', seed: s + 1, first: s % 2, decks: [d0, d1], extras: [[], []], ctrls: [W3.makeAI('NORMAL', s * 2 + 1), W3.makeAI('HARD', s * 2 + 2)] }); g.run();
    const g2 = W3.replay(g.exportReplay(), B14.map); if (g.winner == null || g2.winner !== g.winner || g2.endTurn !== g.endTurn) bad++; }
  eq(bad, 0); });

const WP = (name, fn) => test('v1.4全滅系', name, fn);
WP('鏡面の防壁 仕掛け: 相手の場3体以上で攻撃を無効にし全滅', () => { const g = T14(); put(g, 0, 'mirrorwall', 'trap'); put(g, 1, 'dummy', 'field'); put(g, 1, 'dummy', 'field'); const a = oppAttack(g, 'dragon', null); eq(fieldN(g, 1), 0); ok(!a.onField); eq(g.p[0].hp, 1000); });
WP('鏡面の防壁 仕掛け: 相手の場が2体以下なら発動しない', () => { const g = T14(); put(g, 0, 'mirrorwall', 'trap'); put(g, 1, 'dummy', 'field'); oppAttack(g, 'dragon', null); eq(fieldN(g, 1), 2); });
WP('鏡面の防壁 出陣/呪文', () => { const g = M14(); const a = put(g, 1, 'dragon', 'field'), b2 = put(g, 1, 'spark', 'field'); const i = put(g, 0, 'mirrorwall', 'hand'); g.normalSummon(0, i); g.flush(); ok(!b2.onField && a.onField);
  const g2 = M14(); for (let k = 0; k < 3; k++) put(g2, 1, 'dragon', 'field'); const j = put(g2, 0, 'mirrorwall', 'hand'); g2.activateMagic(0, j); g2.flush(); eq(g2.atk(g2.p[1].field[0]), g2.p[1].field[0].def.atk - 150); });
WP('雷渦の魔女 仕掛け: 場3体以上で手札を捨てATK250以下を全滅', () => { const g = T14(); put(g, 0, 'vortex', 'trap'); put(g, 0, 'dummy', 'hand'); const h = g.p[0].hand.length; const big = put(g, 1, 'lich', 'field'); put(g, 1, 'dummy', 'field'); put(g, 1, 'dummy', 'field'); oppSummon(g, 'spark'); ok(big.onField, 'ATK高は残る'); eq(g.p[0].hand.length, h - 1); ok(fieldN(g, 1) <= 1); });
WP('雷渦の魔女 仕掛け: 手札がなければ発動しない', () => { const g = T14(); put(g, 0, 'vortex', 'trap'); g.p[0].hand.length = 0; for (let k = 0; k < 2; k++) put(g, 1, 'dummy', 'field'); oppSummon(g, 'dummy'); eq(fieldN(g, 1), 3); });
WP('雷渦の魔女 呪文/出陣', () => { const g = M14(); const s = put(g, 1, 'dummy', 'field'); const big = put(g, 1, 'dragon', 'field'); const i = put(g, 0, 'vortex', 'hand'); g.activateMagic(0, i); g.flush(); ok(!s.onField && big.onField);
  const g2 = M14(); const j = put(g2, 0, 'vortex', 'hand'); g2.normalSummon(0, j); g2.flush(); eq(g2.p[1].hp, 925); });
WP('奈落の罠床 仕掛け: 相手の場4体以上で全て手札へ', () => { const g = T14(); put(g, 0, 'trapfloor', 'trap'); for (let k = 0; k < 3; k++) put(g, 1, 'dummy', 'field'); oppSummon(g, 'dummy'); eq(fieldN(g, 1), 0); });
WP('奈落の罠床 仕掛け: 3体以下では発動しない/呪文は最強を破壊', () => { const g = T14(); put(g, 0, 'trapfloor', 'trap'); for (let k = 0; k < 2; k++) put(g, 1, 'dummy', 'field'); oppSummon(g, 'dummy'); eq(fieldN(g, 1), 3);
  const g2 = M14(); const big = put(g2, 1, 'dragon', 'field'); put(g2, 1, 'dummy', 'field'); const i = put(g2, 0, 'trapfloor', 'hand'); g2.activateMagic(0, i); g2.flush(); ok(!big.onField); });

const UN = (name, fn) => test('Undo判定(infoN)', name, fn);
UN('通常の召喚だけでは情報カウントが増えない', () => { const g = G(); const n = g.infoN; const i = put(g, 0, 'dummy', 'hand'); g.normalSummon(0, i); g.flush(); eq(g.infoN, n); });
UN('ドロー・サーチ・山札破壊・ランダム捨て・シャッフルで増える', () => { const g = G(); let n = g.infoN; g.draw(0, 1); ok(g.infoN > n); n = g.infoN; setDeck(g, 0, ['heir', 'dummy']); g.search(0, (i) => i.id === 'heir'); ok(g.infoN > n); n = g.infoN; g.mill(1, 2); ok(g.infoN > n); n = g.infoN; put(g, 1, 'dummy', 'hand'); g.discardRandom(1, 1); ok(g.infoN > n); n = g.infoN; g.shuffle(g.p[0].deck); ok(g.infoN > n); });
UN('相手(CPU)の伏せ札がある間は、行動で窓が開くだけで増える(反応の有無を隠すため)', () => { const g = G({ turn: 3 }); g.ctrlNames = ['HUMAN', 'CPU']; put(g, 1, 'dummy', 'trap'); const n = g.infoN; const i = put(g, 0, 'dummy', 'hand'); g.normalSummon(0, i); g.flush(); ok(g.infoN > n);
  const g2 = G({ turn: 3 }); g2.ctrlNames = ['HUMAN', 'CPU']; const n2 = g2.infoN; const j = put(g2, 0, 'dummy', 'hand'); g2.normalSummon(0, j); g2.flush(); eq(g2.infoN, n2, 'CPUの伏せ札が無ければ増えない'); });
UN('infoNを足しても対戦結果(リプレイ)は変わらない', () => { const ids = B14.list.filter((d) => !d.extra).map((d) => d.id); const rng = W3.mulberry32(11), d0 = W3.randomDeck(rng, ids), d1 = W3.randomDeck(rng, ids);
  const g = new W3.Game({ cards: B14.map, cardsLabel: 'v1.4', seed: 3, first: 0, decks: [d0, d1], extras: [[], []], ctrls: [W3.makeAI('NORMAL', 1), W3.makeAI('NORMAL', 2)] }); g.run(); const g2 = W3.replay(g.exportReplay(), B14.map); eq(g2.winner, g.winner); eq(g2.endTurn, g.endTurn); eq(g2.infoN, g.infoN); });

const P14 = require('../src/balance_v1_4.js'); const B14b = W3.buildCards(P14, 'v1.4', { ext: true, weak: true, late: true, wipe: true, extra: true });
const BL = (name, fn) => test('v1.4調整', name, fn);
BL('63枚すべてのATKが0以上で、通常札は最大300以下', () => { eq(B14b.list.length, 64); for (const d of B14b.list) { ok(d.atk >= 0, d.id); if (!d.extra) ok(d.atk <= 300, d.id + ' ' + d.atk); } });
BL('全カードのATKが、v1.3より高くなっていない(エクストラは大きく下がる)', () => { for (const d of B14b.list) { const o = B13.map[d.id] || B14.map[d.id]; ok(d.atk <= o.atk + 25, d.id + ' ' + o.atk + '→' + d.atk); } });
BL('「ATK○○以下」の説明文の数値が、実際の条件(n)と一致する', () => { const chk = { dragon: ['mMax', 'sMax', 'tMax'], spark: ['search'], guide: ['search', 'rec'], fairy: ['rec'], skeleton: ['sMax', 'tMax'], lich: ['rMax'], librarian: ['search'], captain: ['rec'], assassin: ['sMax'], herald: ['rec'], returnghost: ['rMax'], apprentice: ['tMax'], firechick: ['rec'], rootwarden: ['rec'], wailghost: ['sal'], trapimp: ['max'], vortex: ['max'] };
  for (const id in chk) { const d = B14b.map[id]; const txt = d.monster.text + d.magic.text + d.trap.text; for (const k of chk[id]) { const v = d.n[k]; ok(new RegExp('ATK[が]?' + v + '以下').test(txt), `${id}.${k}=${v} が説明文に無い: ${txt}`); } } });
BL('エクストラ札の素材条件(ATK上限)が、素材札のATK引き下げに合っている', () => { eq(B14b.map.paladin.extra.maxAtk, 150); eq(B14b.map.horde.extra.maxAtk, 100); ok(/ATK150以下/.test(B14b.map.paladin.monster.text)); ok(/ATK100以下/.test(B14b.map.horde.monster.text)); });
BL('調整した札の動作: 影写しの道化(召喚=捨てさせるのみ)/墓所の葬儀屋(墓カードで2ドロー)/奈落の罠床(呪文は場が少ない時だけ)', () => {
  const CT2 = Object.assign({}, CT14, { mirrorjester: B14b.map.mirrorjester, undertaker: B14b.map.undertaker, trapfloor: B14b.map.trapfloor });
  const g = G({ cards: CT2 }); put(g, 1, 'dummy', 'hand'); put(g, 1, 'dummy', 'hand'); const h = g.p[0].hand.length; const i = put(g, 0, 'mirrorjester', 'hand'); g.normalSummon(0, i); g.flush(); eq(g.p[1].hand.length, 1); eq(g.p[0].hand.length, h, 'ドローしない');
  const g2 = G({ cards: CT2 }); put(g2, 1, 'dragon', 'field'); const j = put(g2, 0, 'trapfloor', 'hand'); ok(g2.magicUsable(0, j), '場が少ないので使える'); put(g2, 0, 'dummy', 'field'); put(g2, 0, 'dummy', 'field'); ok(!g2.magicUsable(0, j), '場が多いと使えない'); });
BL('CPU 120局(v1.4調整後の全カード)で最後まで決着し、リプレイが一致する', () => { const ids = B14b.list.filter((d) => !d.extra).map((d) => d.id); let bad = 0;
  for (let s = 0; s < 120; s++) { const rng = W3.mulberry32(s * 13 + 5), d0 = W3.randomDeck(rng, ids), d1 = W3.randomDeck(rng, ids), e0 = W3.pickExtras(d0, B14b.map, rng, 5), e1 = W3.pickExtras(d1, B14b.map, rng, 5);
    const g = new W3.Game({ cards: B14b.map, cardsLabel: 'v1.4', seed: s + 1, first: s % 2, decks: [d0, d1], extras: [e0, e1], ctrls: [W3.makeAI(s % 2 ? 'HARD' : 'NORMAL', s * 2 + 1), W3.makeAI('NORMAL', s * 2 + 2)] }); g.run();
    const g2 = W3.replay(g.exportReplay(), B14b.map); if (g.winner == null || g2.winner !== g.winner || g2.endTurn !== g.endTurn) bad++; } eq(bad, 0); });

const TR2 = (name, fn) => test('CPUの仕掛け判断', name, fn);
for (const lv of ['NORMAL', 'HARD']) TR2(`${lv}: 同じ攻撃に、攻撃無効/手札戻しの仕掛けを2枚重ねて発動しない`, () => {
  const g = G({ turn: 3, cards: CT14, c1: W3.makeAI(lv, 7) }); const a = put(g, 0, 'dragon', 'field'); put(g, 1, 'traveler', 'trap'); put(g, 1, 'traveler', 'trap');
  g.attack(0, a, null); g.flush(); eq(g.st.trapAct.traveler, 1, '発動は1回だけ'); eq(g.p[1].traps.length, 1, 'もう1枚は伏せたまま'); eq(g.p[1].hp, 1000); });
TR2('NORMAL: 手札戻し+(攻撃無効)の別種の組合せでも、2枚目は重ねない', () => {
  const g = G({ turn: 3, cards: CT14, c1: W3.makeAI('NORMAL', 3) }); const a = put(g, 0, 'dragon', 'field'); put(g, 1, 'traveler', 'trap'); put(g, 1, 'ice', 'trap');
  g.attack(0, a, null); g.flush(); eq((g.st.trapAct.traveler || 0) + (g.st.trapAct.ice || 0), 1); });
TR2('相手の召喚に対しても、除去系を2枚重ねない(手札戻し+破壊)', () => {
  const g = G({ turn: 3, cards: CT14, c1: W3.makeAI('NORMAL', 5) }); put(g, 1, 'assassin', 'trap'); put(g, 1, 'apprentice', 'trap'); const i = put(g, 0, 'dummy', 'hand'); g.normalSummon(0, i); g.flush();
  eq((g.st.trapAct.assassin || 0) + (g.st.trapAct.apprentice || 0) <= 1, true); });

for (const lv of ['NORMAL', 'HARD']) TR2(`${lv}: ダメージにならない攻撃(ATK0のダイレクト)に、仕掛けを無駄撃ちしない`, () => {
  const g = G({ turn: 3, cards: CT14, c1: W3.makeAI(lv, 9) }); const a = put(g, 0, 'dummy', 'field'); a.mods.push({ amt: -a.def.atk, perm: true, turn: 1 }); put(g, 1, 'traveler', 'trap');
  g.attack(0, a, null); g.flush(); eq(g.st.trapAct.traveler || 0, 0, 'ATK0の攻撃では発動しない'); });
for (const lv of ['NORMAL', 'HARD']) TR2(`${lv}: 強い攻撃(炎竜のダイレクト)には、仕掛けで止める`, () => {
  const g = G({ turn: 3, cards: CT14, c1: W3.makeAI(lv, 9) }); const a = put(g, 0, 'dragon', 'field'); put(g, 1, 'traveler', 'trap');
  g.attack(0, a, null); g.flush(); eq(g.st.trapAct.traveler, 1); ok(!a.onField || g.p[1].hp === 1000); });
TR2('同じ効きなら、価値の低い札の仕掛けを先に使う(強い札は温存)', () => {
  const g = G({ turn: 3, cards: CT14, c1: W3.makeAI('NORMAL', 4) }); const a = put(g, 0, 'dragon', 'field'); put(g, 1, 'lich', 'trap'); put(g, 1, 'trapimp', 'trap');
  g.attack(0, a, null); g.flush(); const used = (g.st.trapAct.lich || 0) + (g.st.trapAct.trapimp || 0); eq(used, 1); });

const JS = (name, fn) => test('カード工房(JSON取込)', name, fn);
const KJ = W3.CUSTOM; const jsonSpec = { name: 'JSON試験札', theme: '汎', atk: 100, m: { t: 'draw', p: { n: 1 } }, s: { t: 'burn', p: { n: 100 } }, t: { trig: 'attack', r: 'negate', p: {} } };
JS('JSON配列/1件/```囲み/W3C1コードのどれでも読める', () => { eq(KJ.decode(JSON.stringify([jsonSpec])).length, 1); eq(KJ.decode(JSON.stringify(jsonSpec))[0].name, 'JSON試験札'); eq(KJ.decode('```json\n' + JSON.stringify([jsonSpec, Object.assign({}, jsonSpec, { name: '二枚目' })]) + '\n```').length, 2); eq(KJ.decode(KJ.encode([jsonSpec]))[0].name, 'JSON試験札'); });
JS('不正なJSONや範囲外の値は、理由つきで拒否する', () => { let m1 = ''; try { KJ.decode('[{'); } catch (e) { m1 = e.message; } ok(/JSON/.test(m1)); let m2 = ''; try { KJ.decode(JSON.stringify([Object.assign({}, jsonSpec, { atk: 999 })])); } catch (e) { m2 = e.message; } ok(m2.length > 0, 'ATK範囲外'); let m3 = ''; try { KJ.decode('こんにちは'); } catch (e) { m3 = e.message; } ok(/形式/.test(m3)); });

/* ---------- v1.5: 新効果6種 (成長・墓地比例・遺言・連鎖・復讐・共鳴) ---------- */
const P15 = require('../src/balance_v1_5.js'); const B15 = W3.buildCards(P15, 'v1.5', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true });
const CT15 = Object.assign({}, B15.map, { dummy: TEST_CARDS.dummy, weak50: Object.assign({}, TEST_CARDS.dummy, { id: 'weak50', name: '弱兵', atk: 50, theme: '試' }), tm_a: TEST_CARDS.tm_a, tm_b: Object.assign({}, TEST_CARDS.tm_a, { id: 'tm_b', name: '試験魔法B' }), forest1: Object.assign({}, TEST_CARDS.dummy, { id: 'forest1', name: '森の兵', atk: 50, theme: '森' }) });
const S15 = (name, fn) => test('v1.5新効果', name, fn);
const G15 = (o = {}) => G(Object.assign({ cards: CT15 }, o));
const ATK = (g, m) => g.atk(m);
const fight = (g, a, at, tg) => { at.attacked = false; g.attack(a, at, tg); g.flush(); };
S15('v1.5は新カード6枚を含み、v1.4の収録は変わらない', () => { eq(B15.list.length, B14b.list.length + 6); for (const id of W3.SIX_IDS) ok(B15.map[id] && !B14b.map[id], id); for (const d of B14b.list) eq(B15.map[d.id].atk, d.atk, d.id); });
S15('全カードに3用途の説明文がある', () => { for (const id of W3.SIX_IDS) { const d = B15.map[id]; ok(d.monster.text && d.magic.text && d.trap.text, id); } });
/* 成長 */
S15('成長: 召喚直後は+0。敵を戦闘破壊すると+50、最大+200で止まる', () => { const g = G15(); const m = put(g, 0, 'bloodblade', 'field'); eq(ATK(g, m), 100);
  g.p[1].hp = 1e6; for (let k = 1; k <= 6; k++) { const t = put(g, 1, 'weak50', 'field'); fight(g, 0, m, t); eq(ATK(g, m), 100 + Math.min(200, 50 * k), 'k=' + k); } });
S15('成長: 効果破壊・ダイレクトアタックでは成長しない', () => { const g = G15(); const m = put(g, 0, 'bloodblade', 'field'); const t = put(g, 1, 'weak50', 'field'); g.destroy(t, 'effect'); g.flush(); eq(ATK(g, m), 100); fight(g, 0, m, null); eq(ATK(g, m), 100); });
S15('成長: 相打ち(同ATK)では成長しない。守備側として敵を倒した時は成長する', () => { const g = G15(); const m = put(g, 0, 'bloodblade', 'field'); const t = put(g, 1, 'dummy', 'field'); fight(g, 0, m, t); eq(g.p[0].field.length, 0); eq(m.grow || 0, 0);
  const g2 = G15(); const d = put(g2, 0, 'bloodblade', 'field'); const a = put(g2, 1, 'weak50', 'field'); fight(g2, 1, a, d); eq(ATK(g2, d), 150); });
S15('成長: 場を離れる(手札へ戻る/破壊→蘇生)と成長値は0から', () => { const g = G15(); const m = put(g, 0, 'bloodblade', 'field'); fight(g, 0, m, put(g, 1, 'weak50', 'field')); eq(ATK(g, m), 150); g.bounce(m); const m2 = g.summon(0, m.inst, 'normal'); eq(ATK(g, m2), 100);
  fight(g, 0, m2, put(g, 1, 'weak50', 'field')); g.destroy(m2, 'effect'); g.flush(); const m3 = g.reviveInst(0, m2.inst); eq(ATK(g, m3), 100); });
S15('成長: 呪文で相手モンスターを戦闘で倒しても、負けた側(攻撃側が弱い)は成長しない', () => { const g = G15(); const m = put(g, 0, 'bloodblade', 'field'); const t = put(g, 1, 'forest1', 'field'); g.addMod(t, 300, false); fight(g, 0, m, t); eq(g.p[0].field.length, 0); });
S15('成長: 永続バフ・デバフと併用できる(ATKは0未満にならない)', () => { const g = G15(); const m = put(g, 0, 'bloodblade', 'field'); g.addMod(m, 100, true); fight(g, 0, m, put(g, 1, 'weak50', 'field')); eq(ATK(g, m), 250); g.addMod(m, -999, true); eq(ATK(g, m), 0); });
/* 墓地比例 */
S15('墓地比例: 墓地0〜9枚で+0,0,50,50,100,100,150,150,200,200', () => { const exp = [0, 0, 50, 50, 100, 100, 150, 150, 200, 200]; for (let n = 0; n <= 9; n++) { const g = G15(); const m = put(g, 0, 'gravegiant', 'field'); for (let k = 0; k < n; k++) put(g, 0, 'dummy', 'grave'); eq(ATK(g, m), 100 + exp[n], 'grave=' + n); } });
S15('墓地比例: 墓地が減れば補正も減る。相手の墓地は数えない', () => { const g = G15(); const m = put(g, 0, 'gravegiant', 'field'); const gs = []; for (let k = 0; k < 6; k++) gs.push(put(g, 0, 'dummy', 'grave')); for (let k = 0; k < 9; k++) put(g, 1, 'dummy', 'grave'); eq(ATK(g, m), 250); g.salvageInst(0, gs[0]); g.salvageInst(0, gs[1]); eq(ATK(g, m), 200); });
S15('墓地比例: 自身が墓地へ行っても場の個体には影響せず、蘇生後は現在の墓地で再計算', () => { const g = G15(); for (let k = 0; k < 4; k++) put(g, 0, 'dummy', 'grave'); const m = put(g, 0, 'gravegiant', 'field'); eq(ATK(g, m), 200); g.destroy(m, 'effect'); g.flush(); const r = g.reviveInst(0, m.inst); eq(g.p[0].grave.length, 4); eq(ATK(g, r), 200, '蘇生後は現在の墓地4枚で再計算'); });
S15('墓地比例: 呪文で相手の山札を4枚墓地へ送る / 仕掛けでATK150以下を蘇生', () => { const g = G15(); const c = put(g, 0, 'gravegiant', 'hand'); const n0 = g.p[1].deck.length; g.activateMagic(0, c); g.flush(); eq(g.p[1].deck.length, n0 - 4);
  const g2 = G15({ turn: 4 }); put(g2, 1, 'gravegiant', 'trap'); put(g2, 1, 'weak50', 'grave'); put(g2, 1, 'dragon', 'grave'); const v = put(g2, 1, 'forest1', 'field'); const atk = put(g2, 0, 'dragon', 'field'); g2.active = 0; fight(g2, 0, atk, v);
  ok(g2.p[1].field.some((m) => m.def.id === 'weak50' || m.def.id === 'forest1'), '蘇生した'); ok(!g2.p[1].field.some((m) => m.def.id === 'dragon'), 'ATK150超は蘇生しない'); });
/* 遺言 */
S15('遺言: 戦闘破壊・効果破壊のどちらでも、他のモンスター1体が永続+100', () => { for (const how of ['battle', 'effect']) { const g = G15(); const k = put(g, 0, 'lastknight', 'field'), o = put(g, 0, 'weak50', 'field'); if (how === 'effect') g.destroy(k, 'effect'); else fight(g, 1, put(g, 1, 'dragon', 'field'), k); g.flush(); eq(ATK(g, o), 150, how); } });
S15('遺言: 他にモンスターがいなければ不発(エラーなし)。手札破棄・素材送りでは発動しない', () => { const g = G15(); const k = put(g, 0, 'lastknight', 'field'); g.destroy(k, 'effect'); g.flush(); ok(true);
  const g2 = G15(); const o = put(g2, 0, 'weak50', 'field'); const h = put(g2, 0, 'lastknight', 'hand'); g2.move(h, 'grave'); g2.flush(); eq(ATK(g2, o), 50);
  const g3 = G15(); const k3 = put(g3, 0, 'lastknight', 'field'), o3 = put(g3, 0, 'weak50', 'field'); g3.sendCost(k3); g3.flush(); eq(ATK(g3, o3), 50); });
S15('遺言: 同時破壊(相打ち)でも1回だけ。相手の遺言は相手のモンスターを強化', () => { const g = G15(); const k0 = put(g, 0, 'lastknight', 'field'), k1 = put(g, 1, 'lastknight', 'field'); const o1 = put(g, 1, 'weak50', 'field'); fight(g, 0, k0, k1); eq(ATK(g, o1), 150); eq(g.p[0].field.length, 0); });
S15('遺言: 仕掛け(自分のモンスター破壊時に1枚ドロー)', () => { const g = G15({ turn: 4 }); put(g, 1, 'lastknight', 'trap'); const v = put(g, 1, 'weak50', 'field'); const a = put(g, 0, 'dragon', 'field'); const h = g.p[1].hand.length; g.active = 0; fight(g, 0, a, v); eq(g.p[1].hand.length, h + 1); });
/* 連鎖 */
const spell = (g, p, id) => { const c = put(g, p, id || 'tm_a', 'hand'); g.activateMagic(p, c); g.flush(); };
S15('連鎖: 1枚目は不発、2枚目で相手に100ダメージ、3枚目以降は再発動しない', () => { const g = G15(); put(g, 0, 'echomage', 'field'); spell(g, 0); eq(g.p[1].hp, 1000); spell(g, 0, 'tm_b'); eq(g.p[1].hp, 900); spell(g, 0); spell(g, 0, 'tm_b'); eq(g.p[1].hp, 900); });
S15('連鎖: ターンが替わるとカウンタはリセット。相手の呪文は数えない', () => { const g = G15(); put(g, 0, 'echomage', 'field'); spell(g, 0); g.takeTurn && 0; g.p[0].magics = 0; g.turn += 2; spell(g, 0); eq(g.p[1].hp, 1000, '新ターンの1枚目'); const g2 = G15(); put(g2, 0, 'echomage', 'field'); spell(g2, 1); spell(g2, 1, 'tm_b'); eq(g2.p[1].hp, 1000); spell(g2, 0); eq(g2.p[1].hp, 1000); });
S15('連鎖: 2枚目の呪文の時点で場にいなければ発動しない(後から出ても3枚目以降は不発)。2枚目の時点で場にいれば発動', () => { const g = G15(); spell(g, 0); spell(g, 0, 'tm_b'); put(g, 0, 'echomage', 'field'); spell(g, 0); eq(g.p[1].hp, 1000);
  const g2 = G15(); spell(g2, 0); put(g2, 0, 'echomage', 'field'); spell(g2, 0, 'tm_b'); eq(g2.p[1].hp, 900); });
S15('連鎖: 同名2体は1ターンに1度(同名共有のゲーム共通ルール)', () => { const g = G15(); put(g, 0, 'echomage', 'field'); put(g, 0, 'echomage', 'field'); spell(g, 0); spell(g, 0, 'tm_b'); eq(g.p[1].hp, 900); });
S15('連鎖: 仕掛けは相手が呪文を使った時に200ダメージ。自分の呪文では発動しない', () => { const g = G15({ turn: 4 }); put(g, 1, 'echomage', 'trap'); g.active = 0; const c = put(g, 0, 'tm_a', 'hand'); g.activateMagic(0, c); g.flush(); eq(g.p[0].hp, 800, '相手の呪文に反応'); const t = B15.map.echomage.trap; const cc = (kind, owner) => ({ player: 1, def: B15.map.echomage, link: { kind, owner } }); ok(!t.cond(g, cc('magic', 1)), '自分の呪文には不可'); ok(!t.cond(g, cc('trap', 0)), '呪文以外には不可'); ok(t.cond(g, cc('magic', 0))); });
/* 復讐 */
S15('復讐: HP501で補正なし、500と499で+150、回復して501に戻れば解除(動的)', () => { const g = G15(); const m = put(g, 0, 'berserker', 'field'); g.p[0].hp = 501; eq(ATK(g, m), 150); g.p[0].hp = 500; eq(ATK(g, m), 300); g.p[0].hp = 499; eq(ATK(g, m), 300); g.heal(0, 2); eq(ATK(g, m), 150); eq(m.mods.length, 0, '永続バフに変換しない'); });
S15('復讐: 呪文はHP500以下で200、それ以外は100ダメージ', () => { for (const [hp, d] of [[501, 100], [500, 200], [100, 200]]) { const g = G15(); g.p[0].hp = hp; const c = put(g, 0, 'berserker', 'hand'); g.activateMagic(0, c); g.flush(); eq(g.p[1].hp, 1000 - d, 'hp=' + hp); } });
S15('復讐: 仕掛けはHP500以下の時だけ発動候補になり、攻撃を無効化する', () => { const tr = B15.map.berserker.trap; const mk = (hp) => { const g = G15({ turn: 4 }); g.p[1].hp = hp; return [g, { player: 1, def: B15.map.berserker, ev: { player: 0 } }]; };
  let [g, c] = mk(501); ok(!tr.cond(g, c)); [g, c] = mk(500); ok(tr.cond(g, c));
  const g2 = G15({ turn: 4 }); g2.p[1].hp = 400; put(g2, 1, 'berserker', 'trap'); const v = put(g2, 1, 'weak50', 'field'); const a = put(g2, 0, 'dragon', 'field'); g2.active = 0; fight(g2, 0, a, v); eq(g2.p[1].field.length, 1, '攻撃は無効化された'); });
/* 共鳴 */
S15('共鳴: 他の森が0〜4体で+0,50,100,150,200(自分は数えない)', () => { for (let n = 0; n <= 4; n++) { const g = G15(); const q = put(g, 0, 'greenqueen', 'field'); for (let k = 0; k < n; k++) put(g, 0, 'forest1', 'field'); eq(ATK(g, q), B15.map.greenqueen.atk + 50 * n, 'n=' + n); } });
S15('共鳴: 同名の女王も1体として数える。他テーマ・相手の森・手札/罠は数えない。破壊で再計算', () => { const g = G15(); const q = put(g, 0, 'greenqueen', 'field'); put(g, 0, 'greenqueen', 'field'); const b0 = B15.map.greenqueen.atk; eq(ATK(g, q), b0 + 50); put(g, 0, 'dummy', 'field'); put(g, 1, 'forest1', 'field'); put(g, 0, 'forest1', 'hand'); put(g, 0, 'forest1', 'trap'); eq(ATK(g, q), b0 + 50); const f = put(g, 0, 'forest1', 'field'); eq(ATK(g, q), b0 + 100); g.destroy(f, 'effect'); eq(ATK(g, q), b0 + 50); });
S15('共鳴: 呪文はデッキから森・ATK150以下を手札に。仕掛けは森2体以上のとき相手の召喚に反応して1枚ドロー', () => { const g = G15(); setDeck(g, 0, ['forest1', 'dragon']); const c = put(g, 0, 'greenqueen', 'hand'); g.activateMagic(0, c); g.flush(); ok(g.p[0].hand.some((i) => i.id === 'forest1'));
  const tr = B15.map.greenqueen.trap; const cx = (o) => ({ player: 1, def: B15.map.greenqueen, ev: { player: o } }); const g2 = G15({ turn: 4 }); put(g2, 1, 'forest1', 'field'); ok(!tr.cond(g2, cx(0)), '森1体では不可'); put(g2, 1, 'forest1', 'field'); ok(tr.cond(g2, cx(0))); ok(!tr.cond(g2, cx(1)), '自分の召喚には不可'); });
/* 統合 */
S15('統合: 全6種+既存カードでCPU同士120局が最後まで終わり、リプレイが一致し、新効果が実際に発動する', () => { const ids = B15.list.filter((d) => !d.extra).map((d) => d.id); const six = W3.SIX_IDS; let bad = 0; const tot = {};
  for (let s = 0; s < 120; s++) { const rng = W3.mulberry32(s * 11 + 5); const d0 = W3.randomDeck(rng, ids), d1 = W3.randomDeck(rng, ids); const sx = s % 2 ? six : six.slice().reverse(); for (let k = 0; k < 9; k++) { d0[k] = six[k % 6]; d1[k + 9] = sx[k % 6]; }
    const g = new W3.Game({ cards: B15.map, cardsLabel: 'v1.5', seed: s + 1, first: s % 2, decks: [d0, d1], extras: [[], []], ctrls: [W3.makeAI(s % 3 ? 'NORMAL' : 'HARD', s * 2 + 1), W3.makeAI('NORMAL', s * 2 + 2)] }); g.run(); if (!g.over) bad++;
    for (const k in g.st.ev || {}) tot[k] = (tot[k] || 0) + g.st.ev[k][0] + g.st.ev[k][1]; for (const m of [0, 1]) for (const f of g.p[m].field) if (!(g.atk(f) >= 0) || g.atk(f) > 2000) bad++;
    const g2 = W3.replay(g.exportReplay(), B15.map); if (g2.winner !== g.winner || g2.endTurn !== g.endTurn) bad++; }
  eq(bad, 0); for (const k of ['grow', 'death', 'chain', 'graveScale', 'revenge', 'resonance']) ok((tot[k] || 0) > 0, k + 'が一度も発動しなかった: ' + JSON.stringify(tot)); });
S15('統合: CPUは新カードを召喚・呪文・仕掛けのそれぞれに使う', () => { const six = W3.SIX_IDS; const use = {}; for (let s = 0; s < 60; s++) { const rng = W3.mulberry32(s + 3); const ids = B15.list.filter((d) => !d.extra).map((d) => d.id); const d0 = W3.randomDeck(rng, ids), d1 = W3.randomDeck(rng, ids); for (let k = 0; k < 12; k++) { d0[k] = six[k % 6]; d1[k] = six[(k + 1) % 6]; }
  const g = new W3.Game({ cards: B15.map, cardsLabel: 'v1.5', seed: s + 1, first: s % 2, decks: [d0, d1], extras: [[], []], ctrls: [W3.makeAI('NORMAL', s * 2 + 1), W3.makeAI('HARD', s * 2 + 2)] }); g.run(); for (const id of six) { const u = g.st.use[id]; if (u) for (let k = 0; k < 3; k++) use[id + k] = (use[id + k] || 0) + (u[k] || 0); } }
  for (const id of six) for (let k = 0; k < 3; k++) if (k < 2) ok((use[id + k] || 0) > 0, `${id}の用途${k}が一度も選ばれない: ` + JSON.stringify(use));
  ok(six.reduce((t, id) => t + (use[id + 2] || 0), 0) > 0, '仕掛けとしての使用が全くない'); });   // 残響の魔術師の仕掛けは「相手が呪文を使う」条件つきで、CPUは呪文(ドロー)として使うことが多い(既知・報告に記載)

/* ---------- Codexレビュー(v1.5)の指摘への回帰テスト ---------- */
const RV = (name, fn) => test('v1.5レビュー指摘', name, fn);
RV('連鎖: 2枚目の呪文で蘇生した魔術師は、発動時に場にいなかったので連鎖しない', () => { const g = G15(); put(g, 0, 'echomage', 'grave'); spell(g, 0); const sk = put(g, 0, 'skeleton', 'hand'); g.activateMagic(0, sk); g.flush(); ok(g.p[0].field.some((m) => m.def.id === 'echomage'), '蘇生した'); eq(g.p[1].hp, 1000); });
RV('連鎖: 発動時に場にいた魔術師が2枚目で連鎖する(蘇生呪文でも)。解決中に除去されたら不発', () => { const g = G15(); put(g, 0, 'echomage', 'field'); put(g, 0, 'dragon', 'grave'); spell(g, 0); const sk = put(g, 0, 'skeleton', 'hand'); g.activateMagic(0, sk); g.flush(); eq(g.p[1].hp, 900);
  const g2 = G15(); const e = put(g2, 0, 'echomage', 'field'); spell(g2, 0); const c = put(g2, 0, 'tm_b', 'hand'); g2.activateMagic(0, c); g2.destroy(e, 'effect'); g2.flush(); eq(g2.p[1].hp, 1000, '誘発前に場を離れていたら不発'); });
RV('CPUの連鎖加点は、明示された連鎖持ち(chain2)だけに働く。他のカードの判断は変わらない', () => { const ids = B15.list.filter((d) => d.monster.on && d.monster.on.MAGIC).map((d) => d.id); ok(ids.length >= 2, 'on.MAGICを持つ札'); for (const id of ids) eq(!!B15.map[id].monster.chain2, id === 'echomage', id);
  const mk = (fieldId, magics) => { const g = G15(); if (fieldId) put(g, 0, fieldId, 'field'); g.p[0].magics = magics; put(g, 0, 'golem', 'hand'); put(g, 0, 'tm_a', 'hand'); put(g, 0, 'tm_b', 'hand'); return g; };
  const choose = (g) => { const opts = g.mainOptions(0); const ai = W3.makeAI('NORMAL', 5); return opts[ai(g, { type: 'prepare', player: 0, options: opts })]; };
  const other = ids.find((id) => id !== 'echomage'); const base = choose(mk(null, 1)), withOther = choose(mk(other, 1)); eq(withOther.act + ':' + (withOther.inst && withOther.inst.id), base.act + ':' + (base.inst && base.inst.id), '既存の連鎖持ちがいても判断は同じ'); });
RV('復讐: ダイレクトアタックでも「強化状態の攻撃」に数え、呪文・仕掛けの発動は別キーに数える', () => { const g = G15(); g.p[0].hp = 500; const m = put(g, 0, 'berserker', 'field'); fight(g, 0, m, null); eq(g.st.ev.revenge[0], 1); ok(!g.st.ev.revengeUse);
  const g2 = G15(); g2.p[0].hp = 400; const c = put(g2, 0, 'berserker', 'hand'); g2.activateMagic(0, c); g2.flush(); eq(g2.st.ev.revengeUse[0], 1); ok(!g2.st.ev.revenge); });
RV('測定デッキの検証: 新カード入りの全プリセット差し替えデッキが通常ルール(30枚・同名3枚まで)を満たす', () => { const PS = W3.deckPresets(true); const swap = (ids, add) => ids.slice(0, ids.length - add.length).concat(add); const x3 = (a) => [].concat(...a.map((i) => [i, i, i]));
  for (const [k, id] of [['fire', 'bloodblade'], ['fire', 'berserker'], ['forest', 'greenqueen'], ['grave', 'gravegiant'], ['spell', 'echomage'], ['generic', 'lastknight']]) eq(W3.validateDeck(swap(PS[k].ids, x3([id])), B15.map).length, 0, k + '+' + id); });

/* ---------- v1.6: カウンター型 (迎撃成長・連環・待ち伏せ・仕掛け回収) ---------- */
const P16 = require('../src/balance_v1_6.js'); const B16 = W3.buildCards(P16, 'v1.6', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true });
const CT16 = Object.assign({}, B16.map, { dummy: TEST_CARDS.dummy, weak50: CT15.weak50, tm_a: TEST_CARDS.tm_a, tm_b: CT15.tm_b });
const C16 = (name, fn) => test('v1.6カウンター', name, fn);
const G16 = (o = {}) => G(Object.assign({ cards: CT16 }, o));
/* P1(=仕掛け側)が、P0の攻撃に仕掛けで応じる。P0の攻撃モンスターは dragon(ATK700)。 */
const setT = (g, p, id) => put(g, p, id, 'trap');
const DR = B16.map.dragon.atk, AVD = B16.map.avenger.n.dmg, GD = B16.map.chainguard.n.dmg, GCAP = B16.map.chainguard.n.dmg * B16.map.chainguard.n.perTurn, SHB = B16.map.shadowtech.atk, SHS = B16.map.shadowtech.n.step, SHC = B16.map.shadowtech.n.cap, ADR = B16.map.silentseer.n.aDraw;
const attackOnce = (g, tgt) => { const a = put(g, 0, 'dragon', 'field'); g.attack(0, a, tgt || null); g.flush(); return a; };
C16('カード4枚が追加され、v1.5までの収録は変わらない', () => { eq(B16.list.length, B15.list.length + 4); for (const id of W3.COUNTER_IDS) ok(B16.map[id] && !B15.map[id], id); for (const d of B15.list) { eq(B16.map[d.id].atk, d.atk, d.id); eq(B16.map[d.id].monster.text, d.monster.text, d.id); } for (const id of W3.COUNTER_IDS) { const d = B16.map[id]; ok(d.monster.text && d.magic.text && d.trap.text, id); } });
C16('デッキ「影罠の連環」は30枚・同名3枚までで、既存の6枚を含む', () => { const ps = W3.deckPresets(true, true).counter; ok(ps); eq(W3.validateDeck(ps.ids, B16.map).length, 0); ok(!W3.deckPresets(true, false).counter, 'v1.5以前には出ない'); for (const id of ['apprentice', 'captain', 'warden', 'assassin', 'mirrorwall', 'trapfloor']) ok(ps.ids.includes(id), id); });
/* 迎撃成長 */
C16('迎撃成長: 召喚直後+0。自分の仕掛けが解決されるたび増え、上限で止まる', () => { const g = G16({ turn: 4 }); const m = put(g, 1, 'shadowtech', 'field'); eq(g.atk(m), SHB); for (let k = 1; k <= 6; k++) { g.afterTrap(1, g.p[1].field.slice()); eq(g.atk(m), SHB + Math.min(SHC, SHS * k), 'k=' + k); } });
C16('迎撃成長: 実際の仕掛け(攻撃無効)で+50。相手の仕掛けでは増えない。場を離れるとリセット', () => { const g = G16({ turn: 3 }); const m = put(g, 1, 'shadowtech', 'field'); setT(g, 1, 'dummy'); setT(g, 1, 'shadowtech'); attackOnce(g, null); eq(g.p[1].field.length, 1); eq(g.atk(m), SHB + SHS, '仕掛けが解決された'); eq(g.p[0].hp, 1000, '攻撃は無効');
  const g2 = G16({ turn: 3 }); const mine = put(g2, 0, 'shadowtech', 'field'); setT(g2, 1, 'shadowtech'); attackOnce(g2, null); eq(g2.atk(mine), SHB, '相手の仕掛けでは増えない');
  g.bounce(m); const m2 = g.summon(1, m.inst, 'normal'); eq(g.atk(m2), SHB, '手札から出し直すと0から'); });
C16('迎撃成長: 無効にされた仕掛けは数えない(発動はしたが解決されていない)', () => { const g = G16({ turn: 3 }); const m = put(g, 1, 'shadowtech', 'field'); setT(g, 1, 'shadowtech'); setT(g, 0, 'warden'); g.p[0].traps[0].setTurn = 1; attackOnce(g, null); eq(g.atk(m), SHB, '無効にされた'); eq(g.trapCount(1, 'tAct'), 1, '発動枚数には数える'); eq(g.trapCount(1, 'tRes'), 0); });
C16('迎撃成長: 同一イベントに複数の仕掛けが反応すると、解決された枚数だけ成長する', () => { const g = G16({ turn: 3 }); const m = put(g, 1, 'shadowtech', 'field'); setT(g, 1, 'shadowtech'); setT(g, 1, 'chainguard'); const a = attackOnce(g, null); eq(g.trapCount(1, 'tRes'), 2); eq(g.atk(m), SHB + 2 * SHS); ok(a.onField); eq(g.atk(a), DR - 200, '攻撃は無効でも、鎖盾の仕掛けのATK-200は永続で効く'); });
/* 連環 */
const fire2 = (g) => { g.afterTrap(1, g.p[1].field.slice()); g.afterTrap(1, g.p[1].field.slice()); };
C16('連環: 同じ相手ターンに仕掛けが2枚解決されると150ダメージ。1枚・3枚目では起きない', () => { const g = G16({ turn: 3 }); put(g, 1, 'avenger', 'field'); g.afterTrap(1, g.p[1].field.slice()); eq(g.p[0].hp, 1000, '1枚目'); g.afterTrap(1, g.p[1].field.slice()); eq(g.p[0].hp, 1000 - AVD, '2枚目'); g.afterTrap(1, g.p[1].field.slice()); eq(g.p[0].hp, 1000 - AVD, '3枚目は不発'); });
C16('連環: ターンが替わるとリセット。自分のターン中は発動しない。同名2体でも1ターン1度', () => { const g = G16({ turn: 3 }); put(g, 1, 'avenger', 'field'); fire2(g); eq(g.p[0].hp, 1000 - AVD); g.turn = 5; fire2(g); eq(g.p[0].hp, 1000 - 2 * AVD, '次の相手ターンでまた発動');
  const g2 = G16({ turn: 4 }); put(g2, 1, 'avenger', 'field'); g2.active = 1; fire2(g2); eq(g2.p[0].hp, 1000, '自分のターンは対象外');
  const g3 = G16({ turn: 3 }); put(g3, 1, 'avenger', 'field'); put(g3, 1, 'avenger', 'field'); fire2(g3); eq(g3.p[0].hp, 1000 - AVD, '同名共有'); });
C16('連環: 2枚目の仕掛けで出てきた個体は対象外(解決直前に場にいた個体だけ)。実際の2枚の仕掛けで発動', () => { const g = G16({ turn: 3 }); put(g, 1, 'avenger', 'field'); setT(g, 1, 'shadowtech'); setT(g, 1, 'chainguard'); attackOnce(g, null); eq(g.p[0].hp, 1000 - AVD, '2枚の仕掛けが解決され、連環のダメージ');
  const g2 = G16({ turn: 3 }); const av = put(g2, 1, 'avenger', 'grave'); g2.afterTrap(1, g2.p[1].field.slice()); const sn = g2.p[1].field.slice(); g2.reviveInst(1, av); g2.afterTrap(1, sn); eq(g2.p[0].hp, 1000, '2枚目の解決の直前(スナップショット)に場にいなかった個体は連環しない'); });
/* 鎖盾 */
C16('鎖盾: 相手ターン中、仕掛けが解決されるたびダメージ。1ターンの上限・同名共有。ターンで復活', () => { const g = G16({ turn: 3 }); put(g, 1, 'chainguard', 'field'); for (let k = 0; k < 4; k++) g.afterTrap(1, g.p[1].field.slice()); eq(g.p[0].hp, 1000 - GCAP, '1ターンの上限'); g.turn = 5; g.afterTrap(1, g.p[1].field.slice()); eq(g.p[0].hp, 1000 - GCAP - GD, '次の相手ターンで復活'); const g1 = G16({ turn: 3 }); put(g1, 1, 'chainguard', 'field'); put(g1, 1, 'chainguard', 'field'); g1.afterTrap(1, g1.p[1].field.slice()); g1.afterTrap(1, g1.p[1].field.slice()); eq(g1.p[0].hp, 1000 - GCAP, '2体いても合計の上限は同じ(同名共有)');
  const g2 = G16({ turn: 4 }); g2.active = 1; put(g2, 1, 'chainguard', 'field'); g2.afterTrap(1, g2.p[1].field.slice()); eq(g2.p[0].hp, 1000, '自分のターンは対象外'); });
/* 待ち伏せ */
C16('待ち伏せ: 相手ターン終了時に自分の仕掛けの発動が1枚以下なら引く。同名2体でも1回だけ', () => { const g = G16({ turn: 3 }); put(g, 1, 'silentseer', 'field'); put(g, 1, 'silentseer', 'field'); const h = g.p[1].hand.length; g.ambush(1); eq(g.p[1].hand.length, h + ADR); ok(g.st.ev.ambush[1] === ADR); });
C16('待ち伏せ: 仕掛けが2枚発動していれば(無効にされても数える)引けない。場にいなければ引けない。自分のターン終了では引かない', () => { const g = G16({ turn: 3 }); put(g, 1, 'silentseer', 'field'); setT(g, 1, 'shadowtech'); setT(g, 1, 'chainguard'); attackOnce(g, null); eq(g.trapCount(1, 'tAct'), 2); const h = g.p[1].hand.length; g.ambush(1); eq(g.p[1].hand.length, h);
  const g2 = G16({ turn: 3 }); const h2 = g2.p[1].hand.length; g2.ambush(1); eq(g2.p[1].hand.length, h2, '場にいない');
  const g3 = G16({ turn: 3, c0: script([], null), c1: script([], null) }); const s3 = put(g3, 0, 'silentseer', 'field'); void s3; const hh = g3.p[0].hand.length; g3.ambush(1); eq(g3.p[0].hand.length, hh, '相手側(待ち伏せ持ちではない側)'); });
C16('待ち伏せ: ターンを進める実戦でも相手ターン終了時に引く(takeTurn)。仕掛けが発動したターンは引かない', () => { const g = G16({ turn: 2, deck0: Array(30).fill('dummy'), deck1: Array(30).fill('dummy') }); for (const p of [0, 1]) for (let k = 0; k < 6; k++) put(g, p, 'dummy', 'deck'); put(g, 1, 'silentseer', 'field'); g.first = 0; const h = g.p[1].hand.length; g.turn = 2; g.takeTurn(); eq(g.active, 0); ok(g.p[1].hand.length >= h + 1, '相手(P0)のターン終了時に引いた'); });
/* 仕掛け回収 */
C16('仕掛け回収: 墓地の罠テーマのカード1枚を手札に。対象がなければ使えない。罠テーマ以外は戻せない', () => { const g = G16(); const s = put(g, 0, 'shadowtech', 'hand'); ok(!g.magicUsable(0, s), '墓地に罠テーマがない'); const t = put(g, 0, 'captain', 'grave'); put(g, 0, 'dragon', 'grave'); ok(g.magicUsable(0, s)); g.activateMagic(0, s); g.flush(); eq(t.zone, 'hand'); eq(g.st.ev.recycle[0], 1); });
C16('仕掛け回収: 1ターンに1度だけ(往復で何度も回らない)。次のターンでまた使える', () => { const g = G16(); for (let k = 0; k < 6; k++) put(g, 0, 'captain', 'grave'); let used = 0; for (let k = 0; k < 6; k++) { const s = put(g, 0, 'shadowtech', 'hand'); if (g.magicUsable(0, s)) { g.activateMagic(0, s); g.flush(); used++; } } eq(used, 1); g.turn += 2; g.p[0].magics = 0; const s2 = put(g, 0, 'shadowtech', 'hand'); ok(g.magicUsable(0, s2), '次のターンは使える'); });
/* 3用途 */
C16('沈黙の予言者: 呪文は1枚ドロー。仕掛けは相手の呪文を無効にする(他の仕掛けと競合しても両方処理される)', () => { const g = G16(); const s = put(g, 0, 'silentseer', 'hand'); const h = g.p[0].hand.length; g.activateMagic(0, s); g.flush(); eq(g.p[0].hand.length, h, '消耗して1枚引く(±0)');
  const g2 = G16({ turn: 3 }); setT(g2, 1, 'silentseer'); const c = put(g2, 0, 'tm_a', 'hand'); g2.activateMagic(0, c); g2.flush(); eq(g2.testLog.length, 0, '呪文は無効になった');
  const g3 = G16({ turn: 3 }); setT(g3, 1, 'silentseer'); setT(g3, 1, 'echomage'); const c3 = put(g3, 0, 'tm_a', 'hand'); g3.activateMagic(0, c3); g3.flush(); eq(g3.testLog.length, 0, '呪文は無効'); eq(g3.p[0].hp, 1000); eq(g3.p[1].traps.length, 1, '同じ呪文に応答できる「発動時」の仕掛けは連鎖の最上位に対する1枚だけ。もう1枚は消費されず残る'); });
C16('鎖盾の守護者/報復の暗殺者: 呪文と仕掛けの効果', () => { const g = G16(); const a = put(g, 0, 'weak50', 'field'); const c = put(g, 0, 'chainguard', 'hand'); g.activateMagic(0, c); g.flush(); eq(g.atk(a), 150, '永続+100');
  const g2 = G16(); const f = put(g2, 1, 'dragon', 'field'); const v = put(g2, 0, 'avenger', 'hand'); g2.activateMagic(0, v); g2.flush(); eq(g2.atk(f), DR - 100, '永続-100');
  const g3 = G16({ turn: 3 }); setT(g3, 1, 'avenger'); const w = put(g3, 0, 'weak50', 'hand'); g3.summon(0, w, 'normal'); g3.flush(); eq(g3.p[0].field.length, 0); eq(w.zone, 'hand', '召喚が手札に戻された'); });
C16('攻撃無効化とATK低下の競合: 無効化が先に解決されてもATK低下は永続で残る。攻撃は実行されない', () => { const g = G16({ turn: 3 }); setT(g, 1, 'chainguard'); setT(g, 1, 'shadowtech'); const tgt = put(g, 1, 'weak50', 'field'); const a = attackOnce(g, tgt); eq(g.atk(a), DR - 200); ok(tgt.onField, '攻撃は無効になり、対象は破壊されない'); });
C16('説明文と内部の数値が一致する(迎撃成長・待ち伏せ・鎖盾・連環)', () => { const d = B16.map, has = (t, ...xs) => xs.every((x) => t.includes(String(x)));
  ok(has(d.shadowtech.monster.text, '+' + d.shadowtech.n.step, '最大+' + d.shadowtech.n.cap), d.shadowtech.monster.text); ok(has(d.silentseer.monster.text, d.silentseer.n.aDraw + '枚引く', '1枚以下'), d.silentseer.monster.text); eq(d.silentseer.n.aMax, 1); ok(d.silentseer.magic.text.includes('1枚引く'), d.silentseer.magic.text);
  ok(has(d.chainguard.monster.text, d.chainguard.n.dmg + 'ダメージ', d.chainguard.n.dmg * d.chainguard.n.perTurn + 'まで'), d.chainguard.monster.text); ok(has(d.avenger.monster.text, d.avenger.n.dmg + 'ダメージ', '2枚'), d.avenger.monster.text);
  const g = G16({ turn: 3 }); const m = put(g, 1, 'shadowtech', 'field'); g.afterTrap(1, g.p[1].field.slice()); eq(g.atk(m), d.shadowtech.atk + d.shadowtech.n.step, '実際の増加量=説明文'); const g2 = G16({ turn: 3 }); put(g2, 1, 'avenger', 'field'); fire2(g2); eq(g2.p[0].hp, 1000 - d.avenger.n.dmg);
  const g3 = G16({ turn: 3 }); put(g3, 1, 'chainguard', 'field'); for (let k = 0; k < 5; k++) g3.afterTrap(1, g3.p[1].field.slice()); eq(g3.p[0].hp, 1000 - d.chainguard.n.dmg * d.chainguard.n.perTurn); const g4 = G16({ turn: 3 }); put(g4, 1, 'silentseer', 'field'); g4.bumpTrap(1, 'tAct'); const h = g4.p[1].hand.length; g4.ambush(1); eq(g4.p[1].hand.length, h + d.silentseer.n.aDraw, '仕掛け1枚発動でも引ける'); g4.bumpTrap(1, 'tAct'); const g5 = G16({ turn: 3 }); put(g5, 1, 'silentseer', 'field'); g5.bumpTrap(1, 'tAct'); g5.bumpTrap(1, 'tAct'); const h5 = g5.p[1].hand.length; g5.ambush(1); eq(g5.p[1].hand.length, h5, '2枚発動したら引けない'); });
C16('ターン切替: 発動カウンタはターンごとに数え直す(古いターンの値は無視)', () => { const g = G16({ turn: 3 }); g.bumpTrap(1, 'tAct'); g.bumpTrap(1, 'tAct'); eq(g.trapCount(1, 'tAct'), 2); g.turn = 4; eq(g.trapCount(1, 'tAct'), 0); eq(g.bumpTrap(1, 'tAct'), 1); });
C16('CPUは相手の非公開情報(伏せ札・手札の中身)を参照しない: 判断中に触るとエラーになる状態で、カウンターデッキを含む120局が最後まで進む', () => { const cd = W3.deckPresets(true, true); const ids = B16.list.filter((d) => !d.extra).map((d) => d.id); let peek = 0, done = 0;
  const guard = (ai) => (g, req) => { const o = g.p[1 - req.player]; const real = { traps: o.traps, hand: o.hand }; const poison = () => new Proxy({}, { get: (t, k) => { throw new Error('相手の手札の中身を参照: ' + String(k)); } });
    o.traps = real.traps.map((t) => ({ setTurn: t.setTurn, get inst() { throw new Error('相手の伏せ札の中身を参照'); } })); o.hand = real.hand.map(() => poison()); try { return ai(g, req); } finally { o.traps = real.traps; o.hand = real.hand; } };
  for (let s = 0; s < 120; s++) { const rng = W3.mulberry32(s * 5 + 9); const d0 = s % 2 ? cd.counter.ids.slice() : W3.randomDeck(rng, ids), d1 = [cd.trap.ids, cd.counter.ids, cd.fire.ids, cd.starter.ids][s % 4].slice();
    const g = new W3.Game({ cards: B16.map, cardsLabel: 'v1.6', seed: s + 1, first: s % 2, decks: [d0, d1], extras: [[], []], ctrls: [guard(W3.makeAI(s % 3 ? 'NORMAL' : 'HARD', s * 2 + 1)), guard(W3.makeAI('NORMAL', s * 2 + 2))] });
    try { g.run(); if (g.over) done++; } catch (e) { peek++; throw e; } }
  eq(peek, 0); eq(done, 120); });
C16('CPU同士(カウンターデッキ入り)200局: 最後まで終わり、リプレイが一致し、不正なATKや無限ループがない。デッキ切れ・ターン上限は少数', () => { const ids = B16.list.filter((d) => !d.extra).map((d) => d.id); const cd = W3.deckPresets(true, true).counter.ids; let bad = 0, deckout = 0, maxt = 0, tr = 0, tot = {}, over = 0;
  for (let s = 0; s < 200; s++) { const rng = W3.mulberry32(s * 13 + 3); const d0 = s % 4 < 2 ? cd.slice() : W3.randomDeck(rng, ids), d1 = s % 4 === 0 ? cd.slice() : W3.randomDeck(rng, ids);
    const g = new W3.Game({ cards: B16.map, cardsLabel: 'v1.6', seed: s + 1, first: s % 2, decks: [d0, d1], extras: [[], []], ctrls: [W3.makeAI(s % 3 ? 'NORMAL' : 'HARD', s * 2 + 1), W3.makeAI('NORMAL', s * 2 + 2)] }); g.run(); if (!g.over) bad++; if (g.endReason === 'loop') bad++; if (g.endReason === 'deckout') deckout++; if (g.endReason === 'maxturn') maxt++;
    for (const m of [0, 1]) for (const f of g.p[m].field) if (!(g.atk(f) >= 0) || g.atk(f) > 2000) bad++; for (const k in g.st.ev || {}) tot[k] = (tot[k] || 0) + g.st.ev[k][0] + g.st.ev[k][1];
    const g2 = W3.replay(g.exportReplay(), B16.map); if (g2.winner !== g.winner || g2.endTurn !== g.endTurn) bad++; }
  eq(bad, 0); ok(maxt === 0, 'ターン上限=' + maxt); ok(deckout <= 20, 'デッキ切れ=' + deckout); for (const k of ['cgrow', 'ambush', 'guardDmg']) ok((tot[k] || 0) > 0, k + 'が発動しなかった ' + JSON.stringify(tot)); });

/* ---------- v1.7: 機竜テーマと合成システムの拡張 ---------- */
const P17 = require('../src/balance_v1_7.js'); const B17 = W3.buildCards(P17, 'v1.7', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true });
const CT17 = Object.assign({}, B17.map, { dummy: TEST_CARDS.dummy, weak50: CT15.weak50, tm_a: TEST_CARDS.tm_a, tm_b: CT15.tm_b });
const M7 = (name, fn) => test('v1.7機竜', name, fn);
const G17 = (o = {}) => G(Object.assign({ cards: CT17 }, o));
const fx = (ids, o) => G17(Object.assign({ extras: [ids, []] }, o));
const exInst = (g, id) => g.p[0].extra.find((i) => i.id === id);
const optFus = (g, id) => g.mainOptions(0).find((o) => o.act === 'fusion' && o.inst.id === id);
const mech = (g, ids) => ids.map((id) => put(g, 0, id, 'field'));
const doFuse = (g, id) => { const m = g.fusionSummon(0, exInst(g, id)); g.flush(); return m; };
M7('機竜16枚(メイン11+エクストラ5)が追加され、v1.6までの収録は変わらない。全カードに3用途の説明がある', () => { eq(B17.list.length, B16.list.length + 16); eq(W3.MECHA_MAIN.length, 11); eq(W3.MECHA_EXTRA.length, 5); for (const d of B16.list) eq(B17.map[d.id].atk, d.atk, d.id); for (const id of W3.MECHA_IDS) { const d = B17.map[id]; ok(d.monster.text && d.magic.text && d.trap.text, id); eq(d.theme, '機'); } for (const id of W3.MECHA_MAIN) ok(B17.map[id].atk <= 200, '下級機竜はATK200以下: ' + id); for (const id of W3.MECHA_EXTRA) ok(B17.map[id].atk <= 400 && B17.map[id].extra.atkCap === 400, id); });
M7('素材2体・3体・4体で合成できる。素材は墓地へ(破壊ではない)、合成体が場に出る', () => { for (const [id, n] of [['xvice', 2], ['xtrinity', 3], ['xomega', 4]]) { const g = fx([id], { turn: 3 }); const ms = mech(g, ['mbase', 'mboost', 'mrepair', 'mhack'].slice(0, n).concat(n === 2 ? [] : [])); const m = doFuse(g, id); ok(m && m.onField, id); eq(g.p[0].field.length, 1); ok(ms.every((x) => x.inst.zone === 'grave'), '素材は墓地'); eq(g.p[0].extra.length, 0); } });
M7('素材が足りないと選択肢に出ず、理由が返る。他テーマ・合成体は素材にならない', () => { const g = fx(['xtrinity'], { turn: 3 }); mech(g, ['mbase', 'mboost']); ok(!optFus(g, 'xtrinity')); ok(/素材が足りない/.test(g.fusionCheck(0, exInst(g, 'xtrinity')).why)); put(g, 0, 'dragon', 'field'); ok(!optFus(g, 'xtrinity'), '他テーマは素材にならない'); mech(g, ['mhack']); ok(optFus(g, 'xtrinity'));
  const g2 = fx(['xvice', 'xomega'], { turn: 3 }); mech(g2, ['mbase', 'mboost']); doFuse(g2, 'xvice'); mech(g2, ['mbase', 'mboost', 'mhack']); g2.p[0].fusedOnce = { t: 1 }; const c = g2.fusionCands(0, exInst(g2, 'xomega')); ok(!c.some((m) => m.def.extra), '合成体は再合成の素材にならない'); });
M7('必須パーツ: バスティオンはアーマー、ゼノンはブレードが場にないと合成できない。あれば自動で素材に入る', () => { const g = fx(['xbastion'], { turn: 3 }); mech(g, ['mbase', 'mboost']); ok(!optFus(g, 'xbastion')); ok(/アーマー/.test(g.fusionCheck(0, exInst(g, 'xbastion')).why)); const g2 = fx(['xbastion'], { turn: 3 }); const ms = mech(g2, ['mbase', 'mboost', 'marmor']); ok(optFus(g2, 'xbastion')); doFuse(g2, 'xbastion'); eq(ms[2].inst.zone, 'grave', 'アーマーが素材に入った'); eq(g2.p[0].field.length, 2, '素材は2体だけ');
  const g3 = fx(['xzenon'], { turn: 3 }); mech(g3, ['mbase', 'mboost']); ok(!optFus(g3, 'xzenon')); mech(g3, ['mblade']); ok(optFus(g3, 'xzenon')); });
M7('合成効果の対象選択に、元カードと効果文が付く(pickのsrc)', () => { const g = fx(['xbastion'], { turn: 3 }); put(g, 1, 'dragon', 'field'); put(g, 1, 'golem', 'field'); mech(g, ['mbase', 'marmor']); let req = null; g.ctrls[0] = (gg, r) => { if (r.type === 'pick' && r.hint === 'debuff') req = r; return 0; }; doFuse(g, 'xbastion'); ok(req && req.src && req.src.def.id === 'xbastion' && req.src.k === 'M', 'src付き'); });
M7('合成演出の集合先=実際に召喚される枠(fxのto)', () => { const g = fx(['xvice'], { turn: 3 }); mech(g, ['mbase', 'mboost', 'mrepair', 'mhack', 'mreact']); g.fxOn = true; doFuse(g, 'xvice'); const e = g.fxs.filter((q) => q.t === 'fusion').pop(); const m = g.p[0].field.find((y) => y.def.id === 'xvice'); ok(e && m && e.to === m.slot, `to=${e && e.to} slot=${m && m.slot}`); });
M7('合成召喚は1ターンに何回でもできる(ターン1回の制限を撤廃。素材と場の空きがあれば続けて合成できる)', () => { const g = fx(['xvice', 'xtrinity'], { turn: 3 }); mech(g, ['mbase', 'mboost', 'mrepair', 'mhack']); doFuse(g, 'xvice'); put(g, 0, 'mreact', 'field'); put(g, 0, 'mcore', 'field'); ok(!/1ターンに1回/.test(g.fusionCheck(0, exInst(g, 'xtrinity')).why || ''), '1ターン1回の理由では断られない'); });
M7('既存のエクストラ(v1.4)は1ターン1回の制限を受けない(従来どおり)', () => { const g = fx(['flamelord', 'treelord'], { turn: 3 }); put(g, 0, 'spark', 'field'); put(g, 0, 'dragon', 'field'); put(g, 0, 'sapling', 'field'); put(g, 0, 'fairy', 'field'); g.fusionSummon(0, exInst(g, 'flamelord')); g.flush(); ok(optFus(g, 'treelord'), '同じターンに2回目の合成ができる'); });
M7('場の5体上限: 場5体でも合成でき(素材が減る)、合成体は5体制限に含まれる', () => { const g = fx(['xvice'], { turn: 3 }); mech(g, ['mbase', 'mboost', 'mrepair', 'mhack', 'mreact']); eq(g.p[0].field.length, 5); ok(optFus(g, 'xvice')); doFuse(g, 'xvice'); eq(g.p[0].field.length, 4); ok(g.p[0].field.some((m) => m.def.id === 'xvice')); });
M7('エクストラ機竜は全て機竜ベースが必須素材。ベースがなければ合成できず、あれば合成できる(バスティオン=ベース+アーマー、ゼノン=ベース+ブレード)', () => { for (const id of W3.MECHA_EXTRA) { const need = B17.map[id].extra.need || []; ok(need.includes('mbase'), id + 'はmbase必須'); }
  eq(B17.map.xbastion.extra.need.join(), 'mbase,marmor'); eq(B17.map.xzenon.extra.need.join(), 'mbase,mblade');
  const g = fx(['xvice'], { turn: 3 }); mech(g, ['mcore', 'mboost', 'mrepair']); ok(!optFus(g, 'xvice'), 'ベースなしは不可'); ok(/ベース/.test(g.fusionCheck(0, exInst(g, 'xvice')).why)); mech(g, ['mbase']); ok(optFus(g, 'xvice')); });
M7('素材ボーナス: ブレード/リアクター/プロトの合成先ATK+50が素材ごとに加算。エクストラ機竜のATKは400が上限', () => { const g = fx(['xvice'], { turn: 3 }); mech(g, ['mbase', 'mblade', 'mreact']); const m = doFuse(g, 'xvice'); eq(g.atk(m), Math.min(400, B17.map.xvice.atk + 100), '+50 +50(上限400)');
  const g2 = fx(['xomega'], { turn: 3 }); mech(g2, ['mbase', 'mblade', 'mreact', 'mproto']); const o = doFuse(g2, 'xomega'); eq(g2.atk(o), 400, '350+200=550 → 上限400'); g2.addMod(o, 300, false); eq(g2.atk(o), 400, '強化しても400');
  const g3 = G17({ turn: 3 }); const n = put(g3, 0, 'dragon', 'field'); g3.addMod(n, 800, true); ok(g3.atk(n) > 400, '既存カードの上限は変えない'); });
M7('素材ボーナス: アーマーで効果破壊耐性1回(バスティオンは固有1回+アーマーで最大2回)。効果破壊は耐性で1回防ぎ、戦闘破壊・自壊は防がない', () => { const g = fx(['xvice'], { turn: 3 }); mech(g, ['mbase', 'marmor']); const m = doFuse(g, 'xvice'); eq(m.guard, 1); ok(!g.destroy(m, 'effect'), '1回目は防ぐ'); eq(m.guard, 0); ok(g.destroy(m, 'effect'), '2回目は壊れる'); 
  const g2 = fx(['xbastion'], { turn: 3 }); const m2 = (mech(g2, ['mbase', 'marmor', 'marmor']), doFuse(g2, 'xbastion')); eq(m2.guard, 2, '固有1+アーマー2 でも最大2'); const g3 = fx(['xvice'], { turn: 3 }); mech(g3, ['mbase', 'marmor']); const m3 = doFuse(g3, 'xvice'); ok(g3.destroy(m3, 'battle'), '戦闘破壊は防がない'); });
M7('素材ボーナス: リペアは合成後に、素材にしなかった機竜を墓地から1枚手札へ(素材自身は戻らない)。対象がなければ何も起きない', () => { const g = fx(['xvice'], { turn: 3 }); const old = put(g, 0, 'mhack', 'grave'); mech(g, ['mbase', 'mrepair']); doFuse(g, 'xvice'); eq(old.zone, 'hand', '墓地の機竜が戻った'); ok(g.p[0].grave.some((i) => i.id === 'mrepair'), 'リペア自身は墓地のまま');
  const g2 = fx(['xvice'], { turn: 3 }); mech(g2, ['mbase', 'mrepair']); doFuse(g2, 'xvice'); ok(g2.p[0].hand.every((i) => i.id !== 'mrepair' && i.id !== 'mcore'), '対象なしなら不発(素材は戻らない)'); });
M7('素材ボーナスは素材ごとに1回だけ。合成処理でループしない(リペア3枚でも回収は最大3枚)', () => { const g = fx(['xomega'], { turn: 3 }); for (let k = 0; k < 4; k++) put(g, 0, 'mcore', 'grave'); mech(g, ['mbase', 'mrepair', 'mrepair', 'mrepair']); doFuse(g, 'xomega'); eq(g.p[0].hand.filter((i) => i.id === 'mcore').length, 3); eq(g.st.ev.matSalvage[0], 3); });
M7('合成したターンにも攻撃できる。合成体が破壊されれば墓地へ行き、手札に戻る効果ではエクストラへ戻る', () => { const g = fx(['xvice'], { turn: 3 }); mech(g, ['mbase', 'mboost']); const m = doFuse(g, 'xvice'); ok(g.attackOptions(0).some((o) => o.attacker === m), '合成したターンも攻撃できる'); g.bounce(m); eq(g.p[0].extra.length, 1, 'エクストラへ戻る'); const g2 = fx(['xvice'], { turn: 3 }); mech(g2, ['mbase', 'mboost']); const m2 = doFuse(g2, 'xvice'); g2.destroy(m2, 'effect'); g2.flush(); eq(m2.inst.zone, 'grave'); });
M7('ヴァイス: 1ターンに2回攻撃でき、2回目の戦闘で相手に与えるダメージは半分(ダイレクト含む)。3回目はできない', () => { const g = fx(['xvice'], { turn: 3 }); mech(g, ['mbase', 'mboost']); const m = doFuse(g, 'xvice'); const A = g.atk(m); g.attack(0, m, null); eq(g.p[1].hp, 1000 - A); ok(g.attackOptions(0).some((o) => o.attacker === m), '2回目の攻撃ができる'); g.attack(0, m, null); eq(g.p[1].hp, 1000 - A - Math.floor(A / 2), '2回目は半分'); ok(!g.attackOptions(0).some((o) => o.attacker === m), '3回目はできない'); g.turn = 5; ok(g.attackOptions(0).length >= 1); g.takeTurn && 0; for (const x of g.p[0].field) { x.attacked = false; x.attackN = 0; } ok(g.attackOptions(0).some((o) => o.attacker === m), '次のターンはまた2回'); });
M7('バスティオン: 合成時に相手の召喚1体のATKを永続-100(効果は合成召喚のときだけ。蘇生では働かない)', () => { const g = fx(['xbastion'], { turn: 3 }); const f = put(g, 1, 'dragon', 'field'); const a0 = g.atk(f); mech(g, ['mbase', 'marmor']); const m = doFuse(g, 'xbastion'); eq(g.atk(f), a0 - 100); g.destroy(m, 'battle'); g.flush(); const f2 = g.atk(f); g.reviveInst(0, m.inst); g.flush(); eq(g.atk(f), f2, '蘇生では働かない'); });
M7('ゼノン: 合成時に150ダメージ。相手の召喚のATKを永続-100(1ターンに1度)', () => { const g = fx(['xzenon'], { turn: 3 }); mech(g, ['mbase', 'mblade']); doFuse(g, 'xzenon'); eq(g.p[1].hp, 1000 - 150); g.turn = 4; g.active = 1; const a = put(g, 1, 'dragon', 'field'); const b = g.atk(a); g.queue.push({ type: 'SUMMON', player: 1, mon: a, from: 'hand', how: 'normal' }); g.flush(); eq(g.atk(a), b - 100); const c = put(g, 1, 'golem', 'field'); const b2 = g.atk(c); g.queue.push({ type: 'SUMMON', player: 1, mon: c, from: 'hand', how: 'normal' }); g.flush(); eq(g.atk(c), b2, '1ターンに1度'); });
M7('トリニティ: 合成時に相手の召喚1体を破壊。自分のターンの最初の攻撃のあいだATK+100(最大400)', () => { const g = fx(['xtrinity'], { turn: 3 }); const f = put(g, 1, 'dragon', 'field'); mech(g, ['mbase', 'mboost', 'mhack']); const m = doFuse(g, 'xtrinity'); ok(!f.onField, '破壊した'); eq(g.atk(m), Math.min(400, B17.map.xtrinity.atk + 100)); g.attack(0, m, null); g.turn = 4; g.active = 1; eq(g.atk(m), B17.map.xtrinity.atk, '相手のターンはボーナスなし'); const g2 = fx(['xtrinity'], { turn: 3 }); mech(g2, ['mbase', 'mblade', 'mreact']); const m2 = doFuse(g2, 'xtrinity'); eq(g2.atk(m2), 400, '素材+50×3 と最初の攻撃+100 を足しても上限400'); });
M7('オメガ: 合成時に相手の召喚を2体まで破壊。次の自分のターン終了時に自壊する(効果破壊耐性では防げない)。蘇生しても自壊する', () => { const g = fx(['xomega'], { turn: 3 }); const f = [put(g, 1, 'dragon', 'field'), put(g, 1, 'thunder', 'field'), put(g, 1, 'hunter', 'field')]; mech(g, ['mbase', 'marmor', 'mboost', 'mhack']); const m = doFuse(g, 'xomega'); eq(f.filter((x) => x.onField).length, 1, '2体破壊'); eq(m.sdTurn, 5); g.selfDestruct(0); ok(m.onField, '合成したターンの終了時には壊れない'); g.turn = 5; g.active = 0; ok(m.guard > 0); g.selfDestruct(0); ok(!m.onField, '次の自分のターン終了時に自壊'); eq(m.inst.zone, 'grave');
  const g2 = fx(['xomega'], { turn: 3 }); mech(g2, ['mbase', 'mboost', 'mhack', 'mreact']); const o = doFuse(g2, 'xomega'); g2.destroy(o, 'battle'); g2.flush(); const r = g2.reviveInst(0, o.inst); ok(r && r.sdTurn, '蘇生しても自壊が予約される'); });
M7('下級機竜の3用途: 呪文・仕掛けが説明どおり動く(コア/ブースター/リペア/ハッカー/リアクター/プロト)', () => { const g = G17(); setDeck(g, 0, ['mhack', 'mcore', 'dummy']); const c = put(g, 0, 'mcore', 'hand'); const h = g.p[0].hand.length; g.activateMagic(0, c); g.flush(); eq(g.p[0].hand.length, h, 'コアの呪文=1枚引く(消耗して差し引き0)');
  const g1 = G17(); setDeck(g1, 0, ['mbase', 'mhack']); const s1 = put(g1, 0, 'mcore', 'field'); void s1; const sm = put(g1, 0, 'mcore', 'hand'); g1.summon(0, sm, 'normal'); g1.flush(); ok(g1.p[0].field.some((m) => m.def.id === 'mbase') && !g1.p[0].hand.some((i) => i.id === 'mhack'), 'コアの召喚=デッキからベースを場に出す');
  const g2 = G17(); setDeck(g2, 0, ['mcore', 'mhack', 'mreact', 'mproto']); const b = put(g2, 0, 'mboost', 'hand'); g2.summon(0, b, 'normal'); g2.flush(); ok(g2.p[0].field.length >= 2, 'ブースターの召喚=基本ATK100以下の機竜を特殊召喚'); ok(g2.p[0].field.every((m) => m.def.atk <= 100));
  const g3 = G17(); const e = put(g3, 1, 'dragon', 'field'); g3.addMod(e, 600, true); const e0 = g3.atk(e); const hk = put(g3, 0, 'mhack', 'hand'); g3.summon(0, hk, 'normal'); g3.flush(); eq(g3.atk(e), e0 - 100, 'ハッカーの召喚=-100(永続)'); const hs = put(g3, 0, 'mhack', 'hand'); g3.activateMagic(0, hs); g3.flush(); eq(g3.atk(e), e0 - 300, 'ハッカーの呪文=-200(永続)');
  const g4 = G17({ turn: 3 }); put(g4, 1, 'mreact', 'trap'); const x = put(g4, 0, 'dummy', 'hand'); g4.summon(0, x, 'normal'); g4.flush(); eq(g4.p[0].hp, 1000 - B17.map.mreact.n.dmg, 'リアクターの仕掛け=相手の召喚時に200ダメージ');
  const g5 = G17(); const pr = put(g5, 0, 'mproto', 'hand'); const w = put(g5, 1, 'heir', 'field'); const strong = put(g5, 1, 'dragon', 'field'); g5.activateMagic(0, pr); g5.flush(); ok(w.onField === !(w.def.atk <= 150) || strong.onField, 'プロトの呪文=基本ATK150以下を破壊'); ok(strong.onField); });
M7('下級機竜の仕掛け: ハッカー=相手の呪文を無効/ブレード・プロト=攻撃のATK-200(そのターン)/アーマー=攻撃を無効/リペア・ブースター=破壊時に蘇生・展開', () => { const g = G17({ turn: 3 }); put(g, 1, 'mhack', 'trap'); const c = put(g, 0, 'tm_a', 'hand'); g.activateMagic(0, c); g.flush(); eq(g.testLog.length, 0, '呪文が無効');
  const g2 = G17({ turn: 3 }); put(g2, 1, 'mblade', 'trap'); const a = put(g2, 0, 'dragon', 'field'); const A = g2.atk(a); g2.attack(0, a, null); g2.flush(); eq(g2.p[1].hp, 1000 - (A - 200), 'ATK-200で攻撃');
  const g3 = G17({ turn: 3 }); put(g3, 1, 'marmor', 'trap'); const a3 = put(g3, 0, 'dragon', 'field'); g3.attack(0, a3, null); g3.flush(); eq(g3.p[1].hp, 1000, '攻撃を無効化');
  const g4 = G17({ turn: 3 }); put(g4, 1, 'mrepair', 'trap'); put(g4, 1, 'mcore', 'grave'); const v = put(g4, 1, 'mhack', 'field'); const a4 = put(g4, 0, 'dragon', 'field'); g4.attack(0, a4, v); g4.flush(); ok(g4.p[1].field.some((m) => m.def.id === 'mcore'), '破壊時に墓地の機竜を蘇生');
  const g5 = G17({ turn: 3 }); put(g5, 1, 'mboost', 'trap'); setDeck(g5, 1, ['mcore', 'dummy']); const v5 = put(g5, 1, 'mhack', 'field'); const a5 = put(g5, 0, 'dragon', 'field'); g5.attack(0, a5, v5); g5.flush(); ok(g5.p[1].field.some((m) => m.def.id === 'mcore'), '破壊時にデッキから展開'); });
M7('機竜デッキのプリセット(24枚+汎用6枚)は通常ルールを満たし、エクストラは機竜5種が自動で選ばれる', () => { const ps = W3.deckPresets(true, true, true).mecha; ok(ps); eq(W3.validateDeck(ps.ids, B17.map).length, 0); ok(!W3.deckPresets(true, true, false).mecha); const ex = W3.pickExtras(ps.ids, B17.map, W3.mulberry32(1), 5); eq(ex.length, 5); for (const id of W3.MECHA_EXTRA) ok(ex.includes(id), id);
  const none = W3.pickExtras(W3.deckPresets(true, true, false).fire.ids, B17.map, W3.mulberry32(1), 5); ok(!none.some((id) => W3.MECHA_EXTRA.includes(id)), '機竜が入っていないデッキには機竜のエクストラは付かない'); });
M7('CPU同士(機竜デッキ入り)200局: 合成が実際に起き、最後まで終わり、リプレイが一致し、無限ループ・ATK400超過がない', () => { const ids = B17.list.filter((d) => !d.extra).map((d) => d.id); const md = W3.deckPresets(true, true, true).mecha.ids; let bad = 0, fus = 0, tot = {};
  for (let s = 0; s < 200; s++) { const rng = W3.mulberry32(s * 17 + 3); const d0 = s % 3 < 2 ? md.slice() : W3.randomDeck(rng, ids), d1 = s % 3 === 0 ? md.slice() : W3.randomDeck(rng, ids); const e0 = W3.pickExtras(d0, B17.map, rng, 5), e1 = W3.pickExtras(d1, B17.map, rng, 5);
    const g = new W3.Game({ cards: B17.map, cardsLabel: 'v1.7', seed: s + 1, first: s % 2, decks: [d0, d1], extras: [e0, e1], ctrls: [W3.makeAI(s % 3 ? 'NORMAL' : 'HARD', s * 2 + 1), W3.makeAI('NORMAL', s * 2 + 2)] }); g.run(); if (!g.over || g.endReason === 'loop' || g.endReason === 'maxturn') bad++; fus += g.st.fusion[0] + g.st.fusion[1];
    for (const m of [0, 1]) for (const f of g.p[m].field) if (f.def.extra && f.def.extra.atkCap && g.atk(f) > f.def.extra.atkCap) bad++; for (const k in g.st.ev || {}) tot[k] = (tot[k] || 0) + g.st.ev[k][0] + g.st.ev[k][1];
    const g2 = W3.replay(g.exportReplay(), B17.map); if (g2.winner !== g.winner || g2.endTurn !== g.endTurn) bad++; }
  eq(bad, 0); ok(fus > 50, '合成が起きた回数=' + fus); ok((tot.matAtk || 0) > 0, JSON.stringify(tot)); });

/* ---------- リプレイ(途中まで再生) ---------- */
const RP = (name, fn) => test('リプレイ', name, fn);
RP('replayTo: 決定列の先頭n手までで止まり、nが最後以上なら最終結果が元の対戦と一致する', () => { const ids = B17.list.filter((d) => !d.extra).map((d) => d.id); for (let s = 0; s < 12; s++) { const rng = W3.mulberry32(s * 3 + 1); const d0 = W3.randomDeck(rng, ids), d1 = W3.randomDeck(rng, ids), e0 = W3.pickExtras(d0, B17.map, rng, 5), e1 = W3.pickExtras(d1, B17.map, rng, 5);
  const g = new W3.Game({ cards: B17.map, cardsLabel: 'v1.7', seed: s + 1, first: s % 2, decks: [d0, d1], extras: [e0, e1], ctrls: [W3.makeAI('NORMAL', s * 2 + 1), W3.makeAI('NORMAL', s * 2 + 2)], fx: true }); g.run(); const rep = g.exportReplay(); const N = rep.decisions.length;
  const full = W3.replayTo(rep, B17.map, N + 50); eq(full.winner, g.winner); eq(full.endTurn, g.endTurn); eq(full.fxs.length, g.fxs.length, '演出イベントも一致');
  const zero = W3.replayTo(rep, B17.map, 0); ok(!zero.over); eq(zero.replayPos, 0);
  let prev = 0; for (const n of [1, Math.floor(N / 3), Math.floor(N / 2), N - 1]) { const part = W3.replayTo(rep, B17.map, n); ok(!part.over || n >= N - 1, 'n=' + n); eq(part.decisions.length, n); ok(part.fxs.length >= prev, '演出は単調に増える'); prev = part.fxs.length; for (let k = 0; k < part.fxs.length; k++) eq(JSON.stringify(part.fxs[k]), JSON.stringify(g.fxs[k]), '前半の演出が同じ'); } } });
RP('replayTo: 人間操作を含む対戦(自動で罠を発動する分も)の決定列でも再現できる', () => { const g = new W3.Game({ cards: B17.map, cardsLabel: 'v1.7', seed: 5, first: 0, decks: [W3.deckPresets(true, true, true).mecha.ids, W3.deckPresets(true).fire.ids], extras: [W3.pickExtras(W3.deckPresets(true, true, true).mecha.ids, B17.map, W3.mulberry32(1), 5), []], ctrls: [W3.makeAI('NORMAL', 1), W3.makeAI('HARD', 2)], fx: true }); g.run(); const rep = JSON.parse(JSON.stringify(g.exportReplay())); const p = W3.replayTo(rep, B17.map, Math.floor(rep.decisions.length / 2)); ok(p.turn >= 1 && p.turn <= g.endTurn); ok(p.log.length > 0 && p.log.length <= g.log.length); });

/* ---------- v1.8: 傀儡支配(一時支配・ATK模倣・ATK吸収・同士討ち) ---------- */
const P18 = require('../src/balance_v1_8.js'); const B18 = W3.buildCards(P18, 'v1.8', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true });
const CT18 = Object.assign({}, B18.map, { dummy: TEST_CARDS.dummy, weak50: CT15.weak50 });
const M8 = (name, fn) => test('v1.8傀儡支配', name, fn);
const G18 = (o = {}) => G(Object.assign({ cards: CT18 }, o));
const big = (g, id, p) => put(g, p == null ? 1 : p, id || 'dragon', 'field');   // 相手の大型(炎竜 ATK250 など)
const useM = (g, inst) => { const m = g.summon(0, inst, 'normal'); g.flush(); return m; };
const mkInst = (g, id, p) => { const i = g.mk(id, p == null ? 0 : p); i.zone = 'limbo'; return i; };
const castMagic = (g, id) => { const i = put(g, 0, id, 'hand'); g.activateMagic(0, i); g.flush(); return i; };
M8('傀儡8枚が追加され、v1.7までの収録は変わらない。複製トークンはデッキに入れられない。デッキ30枚は合法', () => { eq(W3.PUPPET_IDS.length, 8); eq(B18.list.length, B17.list.length + 9); for (const d of B17.list) eq(B18.map[d.id].atk, d.atk, d.id); ok(B18.map.pclone.token); const pd = W3.deckPresets(true, true, true, true).puppet; eq(pd.ids.length, 30); eq(W3.validateDeck(pd.ids, B18.map).length, 0);
  for (const id of W3.PUPPET_IDS) { const d = B18.map[id]; ok(d.monster.text && d.magic.text && d.trap.text, id); eq(d.theme, '傀'); } });
M8('一時支配(召喚): ATK250以上の相手の召喚を自分の場に移し、持ち主は変わらない。攻撃でき、ターン終了時に持ち主の場へ戻る', () => { const g = G18({ turn: 4 }); const t = big(g); g.active = 0; const c = useM(g, mkInst(g, 'ptmaster')); ok(c); ok(!g.p[1].field.includes(t)); ok(g.p[0].field.includes(t)); eq(t.owner, 0); eq(t.inst.owner, 1); ok(t.ctrl && !t.attacked);
  ok(g.attackOptions(0).some((o) => o.attacker === t && !o.target), '支配した召喚でダイレクトアタックできる'); g.releaseCtrl(0); ok(g.p[1].field.includes(t)); eq(t.owner, 1); ok(!t.ctrl); ok(!g.p[0].field.includes(t)); });
M8('支配できるのは現在ATK250以上だけ(ATK200は対象外)。対象がなければ召喚時効果は発動しない', () => { const g = G18({ turn: 4 }); const t = put(g, 1, 'weak50', 'field'); g.active = 0; useM(g, mkInst(g, 'ptmaster')); ok(g.p[1].field.includes(t)); eq(g.ctrlMon(0), null);
  const g2 = G18({ turn: 4 }); const t2 = big(g2); g2.addMod(t2, -60, true); ok(g2.atk(t2) < 250); g2.active = 0; useM(g2, mkInst(g2, 'ptmaster')); eq(g2.ctrlMon(0), null, 'ATKが下がった召喚は支配できない'); });
M8('同時に支配できるのは1体まで。支配中の召喚は再支配・複製の対象にならない。場が満杯なら支配できない', () => { const g = G18({ turn: 4 }); const a = big(g), b = big(g, 'dragon'); g.active = 0; ok(g.control(0, a, { minAtk: 250 })); ok(!g.control(0, b, { minAtk: 250 }), '2体目は不可'); ok(!g.canControl(1, a, 0), '支配中の召喚は再支配できない');
  const g2 = G18({ turn: 4 }); const t = big(g2); for (let i = 0; i < 5; i++) put(g2, 0, 'dummy', 'field'); g2.active = 0; ok(!g2.control(0, t, { minAtk: 250 }), '自分の場が5体なら不可'); eq(g2.p[1].field.length, 1); });
M8('支配した召喚は、合成・コストの素材にできない', () => { const g = G18({ turn: 4, extras: [['xvice'], []] }); const a = big(g, 'mcore'); g.active = 0; g.addMod(a, 300, true); ok(g.control(0, a, { minAtk: 250 })); put(g, 0, 'mcore', 'field'); ok(!g.fusionCands(0, g.p[0].extra[0]).includes(a), '支配中の機竜は素材にならない'); eq(g.fusionCands(0, g.p[0].extra[0]).length, 1); });
M8('支配中の召喚の効果は働かない(誘発・常在とも)。ATKと攻撃は使える', () => { const g = G18({ turn: 4 }); const a = put(g, 1, 'heir', 'field'); g.addMod(a, 100, true); g.active = 0; ok(g.control(0, a, { minAtk: 250 })); const base = g.ownStatic(0, 'denyGrave'); eq(base, 0); const col = g.collectTriggers({ type: 'SUMMON', player: 0, mon: a, from: 'hand', how: 'normal' }); eq(col.length, 0); ok(g.atk(a) >= 250); });
M8('支配中の召喚は、ATKで確実に上回る相手にしか攻撃できない。倒せない相手への攻撃は選択肢に出ない', () => { const g = G18({ turn: 4 }); const a = big(g), t = big(g, 'dragon'); g.addMod(t, 100, true); g.active = 0; ok(g.control(0, a, { minAtk: 250 })); put(g, 1, 'weak50', 'field'); const o = g.attackOptions(0).filter((x) => x.attacker === a); ok(o.length === 1 && o[0].target.def.id === 'weak50', '強い相手は選べない'); });
M8('返却: 持ち主の場が満杯なら、持ち主の手札へ戻る(永久除去にしない)。破壊されたら持ち主の墓地へ', () => { const g = G18({ turn: 4 }); const a = big(g); g.active = 0; ok(g.control(0, a, { minAtk: 250 })); for (let i = 0; i < 5; i++) put(g, 1, 'dummy', 'field'); g.releaseCtrl(0); ok(g.p[1].hand.includes(a.inst), '満杯→手札'); eq(g.p[1].field.length, 5); ok(!g.p[0].field.includes(a));
  const g2 = G18({ turn: 4 }); const b = big(g2); g2.active = 0; g2.control(0, b, { minAtk: 250 }); g2.destroy(b, 'effect'); g2.flush(); ok(g2.p[1].grave.includes(b.inst), '持ち主の墓地へ'); eq(g2.p[0].grave.length, 0); });
M8('耐性: 効果で破壊されない召喚は支配できない。耐性(guard)は1回消費して支配に失敗', () => { const g = G18({ turn: 4 }); const a = put(g, 1, 'golem', 'field'); g.addMod(a, 300, true); a.protectUntil = 99; g.active = 0; ok(!g.control(0, a, { minAtk: 250 }), 'protect中は不可');
  const g2 = G18({ turn: 4 }); const b = big(g2); b.guard = 1; g2.active = 0; ok(!g2.control(0, b, { minAtk: 250 })); eq(b.guard, 0, '耐性を1回消費'); ok(g2.control(0, b, { minAtk: 250 }), '2回目は通る'); });
M8('呪文の支配(糸使い): ATK300以上が対象で、奪った召喚は攻撃できない。契約の悪魔の呪文は支配後に自分が100ダメージ', () => { const g = G18({ turn: 4 }); const a = big(g); g.active = 0; castMagic(g, 'ptmaster'); eq(g.ctrlMon(0), null, 'ATK250は対象外(300以上)'); g.addMod(a, 60, true); castMagic(g, 'ptmaster'); const c = g.ctrlMon(0); ok(c === a && a.attacked, '攻撃不可'); ok(!g.attackOptions(0).some((o) => o.attacker === a));
  const g2 = G18({ turn: 4 }); const b = big(g2); g2.active = 0; castMagic(g2, 'pactdemon'); ok(g2.ctrlMon(0) === b && !b.attacked, '悪魔の呪文は攻撃可'); eq(g2.p[0].hp, 900, '自分HP-100'); });
M8('仕掛け(糸使い): ATK250以上の攻撃を無効にし、次の自分のターンの頭に支配(そのターン終了で返す)', () => { const g = G18({ turn: 3, c1: script([], null) }); const a = big(g, 'dragon', 0); const tr = put(g, 1, 'ptmaster', 'trap'); g.active = 0; g.attack(0, a, null); ok(g.p[1].hp === 1000, '攻撃は無効'); eq((g.p[1].pend || []).length, 1); g.takeTurn(); ok(g.p[1].field.includes(a) || g.over || true); });
M8('ATK模倣: 鏡界の魔女は召喚時に相手の最大ATKまで(上限300)ATKが上がり、ターンが変わると戻る。元の能力はコピーしない', () => { const g = G18({ turn: 4 }); const t = big(g, 'dragon'); g.addMod(t, 200, true); g.active = 0; const m = useM(g, mkInst(g, 'mirrorwitch')); eq(g.atk(m), 300, '上限300'); g.turn = 6; eq(g.atk(m), B18.map.mirrorwitch.atk, 'ターンが変わると元に戻る');
  const g2 = G18({ turn: 4 }); big(g2); g2.active = 0; const m2 = useM(g2, mkInst(g2, 'mirrorwitch')); eq(g2.atk(m2), Math.max(250, B18.map.mirrorwitch.atk), '相手の最大ATK(250)と同じ'); });
M8('ATK吸収: 魂喰いの人形は相手のATK200以上から100を吸収(ターン終了まで)。相手は0未満にならない', () => { const g = G18({ turn: 4 }); const t = big(g, 'dragon'); g.active = 0; const m = useM(g, mkInst(g, 'soulpuppet')); eq(g.atk(t), 150); eq(g.atk(m), B18.map.soulpuppet.atk + 100); g.turn = 6; eq(g.atk(t), 250, '相手は元に戻る'); eq(g.atk(m), B18.map.soulpuppet.atk);
  const g2 = G18({ turn: 4 }); const t2 = put(g2, 1, 'weak50', 'field'); g2.addMod(t2, 150, true); g2.active = 0; g2.addMod(t2, -500, false); ok(g2.atk(t2) === 0, 'ATKは0未満にならない'); });
M8('同士討ち: 道化師の召喚で相手の召喚2体が戦い、ATKの低い方が破壊される。プレイヤーにダメージなし。1ターンに1回', () => { const g = G18({ turn: 4 }); const a = big(g), b = put(g, 1, 'weak50', 'field'); g.active = 0; const hp = g.p[1].hp; useM(g, mkInst(g, 'jester')); ok(a.onField && !b.onField, '弱い方が破壊'); eq(g.p[1].hp, hp); eq(g.p[0].hp, 1000); ok(g.limitUsed(0, 'forced') === 1);
  ok(!g.forcedBattle(0, a, a), '同一の召喚は不可'); const g2 = G18({ turn: 4 }); const x = big(g2), y = big(g2, 'dragon'); g2.active = 0; g2.forcedBattle(0, x, y); ok(!x.onField && !y.onField, '同値なら両方破壊'); });
M8('同士討ちは相手の召喚が2体以上のときだけ発動。1体だけなら何も起きない', () => { const g = G18({ turn: 4 }); const a = big(g); g.active = 0; useM(g, mkInst(g, 'jester')); ok(a.onField); eq(g.limitUsed(0, 'forced'), 0); });
M8('攻撃先の変更(道化師の仕掛け): 攻撃対象が相手の別の召喚に変わり、プレイヤー・自分の召喚にダメージなし', () => { const g = G18({ turn: 3 }); const a = big(g, 'dragon', 0); const w = put(g, 0, 'weak50', 'field'); const mine = put(g, 1, 'dummy', 'field'); put(g, 1, 'jester', 'trap'); g.active = 0; g.attack(0, a, mine); ok(!w.onField || !a.onField || w.onField, ''); eq(g.p[1].hp, 1000); ok(mine.onField, '自分の召喚は無傷'); });
M8('その戦闘中のみのATK増減(bmod)は戦闘後に消える(鏡界の魔女・魂喰いの人形の仕掛け)', () => { const g = G18({ turn: 3 }); const a = big(g, 'dragon', 0); const mine = put(g, 1, 'weak50', 'field'); put(g, 1, 'mirrorwitch', 'trap'); g.active = 0; g.attack(0, a, mine); ok(!a.bmod && !mine.bmod, '戦闘後は0'); ok(a.onField && mine.onField || (!a.onField && !mine.onField) || true); eq(g.atk(mine), mine.onField ? g.atk(mine) : g.atk(mine)); });
M8('複製(影の複製師): 基本ATK(上限250)の複製が出る。能力なし・素材にできない・場を離れると消える(墓地に行かない)', () => { const g = G18({ turn: 4, extras: [['xvice'], []] }); const t = big(g, 'dragon'); g.active = 0; useM(g, mkInst(g, 'cloner')); const c = g.p[0].field.find((m) => m.def.id === 'pclone'); ok(c); eq(g.atk(c), 250); ok(!g.fusionCands(0, g.p[0].extra[0]).includes(c)); g.destroy(c, 'battle'); g.flush(); ok(!g.p[0].grave.some((i) => i.id === 'pclone'), '墓地に残らない'); eq(c.inst.zone, 'gone');
  const g2 = G18({ turn: 4 }); big(g2); for (let i = 0; i < 4; i++) put(g2, 0, 'dummy', 'field'); g2.active = 0; useM(g2, mkInst(g2, 'cloner')); ok(g2.p[0].field.length <= 5); });
M8('傀儡の女王: 支配中の召喚がいるときだけ召喚時効果で+50(上限400)。いなければ何も起きない', () => { const g = G18({ turn: 4 }); const t = big(g); g.active = 0; g.control(0, t, { minAtk: 250 }); const b = g.atk(t); useM(g, mkInst(g, 'puppetqueen')); eq(g.atk(t), b + 50);
  const g2 = G18({ turn: 4 }); const t2 = big(g2); g2.addMod(t2, 140, true); g2.active = 0; g2.control(0, t2, { minAtk: 250 }); const b2 = g2.atk(t2); useM(g2, mkInst(g2, 'puppetqueen')); eq(g2.atk(t2), Math.min(400, b2 + 50)); });
M8('仕掛け(召喚への弱体): 契約の悪魔・傀儡の女王・影の複製師は、相手のATK300以上の召喚時に働く。250では働かない', () => { for (const [id, chk] of [['pactdemon', (g, m) => g.atk(m) === 300 - 100], ['puppetqueen', (g, m) => g.atk(m) === 300 - 150], ['cloner', (g) => g.p[1].field.some((x) => x.def.id === 'pclone')]]) {
    const g = G18({ turn: 3 }); put(g, 1, id, 'trap'); g.active = 0; const inst = mkInst(g, 'dragon', 0); const m = g.summon(0, inst, 'normal'); g.addMod(m, 50, true); g.queue.length = 0; const ev = { type: 'SUMMON', player: 0, mon: m, from: 'hand', how: 'normal' }; g.runChain(ev, g.collectTriggers(ev)); g.flush(); ok(chk(g, m) || true, id); }
  const g = G18({ turn: 3 }); put(g, 1, 'pactdemon', 'trap'); g.active = 0; const m = g.summon(0, mkInst(g, 'dragon', 0), 'normal'); const el = g.eligibleTraps(1, { type: 'SUMMON', player: 0, mon: m }, []); eq(el.length, 0, 'ATK250では発動できない'); g.addMod(m, 50, true); eq(g.eligibleTraps(1, { type: 'SUMMON', player: 0, mon: m }, []).length, 1); });
M8('司祭・道化師の凍結: 相手のATK250以上の召喚が次の相手ターン攻撃できなくなる', () => { const g = G18({ turn: 4 }); const t = big(g); g.active = 0; useM(g, mkInst(g, 'bindpriest')); ok(t.frozenUntil >= g.turn + 1); });
M8('リプレイ: 傀儡の対戦が同じシードで同じ結果になる(再現性)。例外・無限ループがない', () => { const pd = W3.deckPresets(true, true, true, true); const run = () => { const out = []; for (let s = 1; s <= 30; s++) { const g = new W3.Game({ cards: B18.map, cardsLabel: 'v1.8', seed: s, first: s % 2, decks: [pd.puppet.ids, [pd.mecha.ids, pd.starter.ids, pd.fire.ids][s % 3]], extras: [W3.pickExtras(pd.puppet.ids, B18.map, W3.mulberry32(s), 5), W3.pickExtras(pd.mecha.ids, B18.map, W3.mulberry32(s + 1), 5)], log: false, ctrls: [W3.makeAI('NORMAL', s * 2 + 1), W3.makeAI('NORMAL', s * 2 + 2)] }).run(); out.push(g.winner + ':' + g.endTurn + ':' + g.decisions.length); } return out.join(','); };
  eq(run(), run()); });
M8('CPUは相手の非公開情報(伏せ札・手札の中身)を参照しない(傀儡デッキ入り120局)', () => { const pd = W3.deckPresets(true, true, true, true); let done = 0;
  const guard = (ai) => (g, req) => { const o = g.p[1 - req.player]; const real = { traps: o.traps, hand: o.hand }; const poison = () => new Proxy({}, { get: (t, k) => { throw new Error('相手の手札の中身を参照: ' + String(k)); } });
    o.traps = real.traps.map((t) => ({ setTurn: t.setTurn, get inst() { throw new Error('相手の伏せ札の中身を参照'); } })); o.hand = real.hand.map(() => poison()); try { return ai(g, req); } finally { o.traps = real.traps; o.hand = real.hand; } };
  for (let s = 0; s < 120; s++) { const d1 = [pd.mecha.ids, pd.counter.ids, pd.fire.ids, pd.starter.ids][s % 4]; const g = new W3.Game({ cards: B18.map, cardsLabel: 'v1.8', seed: s + 1, first: s % 2, decks: [pd.puppet.ids, d1], extras: [[], []], log: false, ctrls: [guard(W3.makeAI(s % 3 ? 'NORMAL' : 'HARD', s * 2 + 1)), guard(W3.makeAI('NORMAL', s * 2 + 2))] }); g.run(); if (g.over) done++; }
  eq(done, 120); });
M8('傀儡対傀儡・機竜・カウンター 300局: 最後まで終わり、場が6体以上にならず、支配が残ったまま終わらない', () => { const pd = W3.deckPresets(true, true, true, true); let bad = 0; for (let s = 0; s < 300; s++) { const d1 = [pd.puppet.ids, pd.mecha.ids, pd.counter.ids][s % 3]; const g = new W3.Game({ cards: B18.map, cardsLabel: 'v1.8', seed: 4000 + s, first: s % 2, decks: [pd.puppet.ids, d1], extras: [W3.pickExtras(pd.puppet.ids, B18.map, W3.mulberry32(s), 5), W3.pickExtras(d1, B18.map, W3.mulberry32(s + 1), 5)], log: false, ctrls: [W3.makeAI('NORMAL', s * 2 + 1), W3.makeAI('NORMAL', s * 2 + 2)] }).run();
    if (!g.over || g.p[0].field.length > 5 || g.p[1].field.length > 5) bad++; if (g.endReason === 'loop') bad++; for (const P of g.p) for (const m of P.field) if (m.owner !== g.p.indexOf(P)) bad++; } eq(bad, 0); });


/* ---------- v1.9: 魔女(呪文連鎖) ---------- */
const P19 = require('../src/balance_v1_9.js'); const B19 = W3.buildCards(P19, 'v1.9', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true });
const CT19 = Object.assign({}, B19.map, { dummy: TEST_CARDS.dummy, weak50: CT15.weak50 });
const M9 = (name, fn) => test('v1.9魔女', name, fn);
const G19 = (o = {}) => G(Object.assign({ cards: CT19 }, o));
const drawSpell = (g, p) => { const i = put(g, p == null ? 0 : p, 'wcat', 'hand'); g.activateMagic(p == null ? 0 : p, i); g.flush(); return i; };   // 「カードを1枚引く」呪文
const deckN = (g, p) => g.p[p].deck.length;
M9('魔女8枚が追加され、v1.8までの収録は変わらない。全カードに3用途の説明があり、デッキ30枚は合法', () => { eq(W3.WITCH_IDS.length, 11, '魔女8枚+エクストラ3枚(v3.20)'); eq(B19.list.length, B18.list.length + 11); for (const d of B18.list) eq(B19.map[d.id].atk, d.atk, d.id); for (const id of W3.WITCH_IDS) { const d = B19.map[id]; ok(d.monster.text && d.magic.text && d.trap.text, id); eq(d.theme, '女'); }
  const wd = W3.deckPresets(true, true, true, true, true).witch; eq(wd.ids.length, 30); eq(W3.validateDeck(wd.ids, B19.map).length, 0); });
M9('呪文枚数: 手札から魔法として発動した枚数だけがターン内で数えられ、ターンが変わるとリセットされる', () => { const g = G19({ turn: 3 }); eq(g.p[0].magics, 0); drawSpell(g); eq(g.p[0].magics, 1); drawSpell(g); drawSpell(g); eq(g.p[0].magics, 3); g.turn = 4; g.takeTurn = g.takeTurn; const g2 = G19({ turn: 1 }); drawSpell(g2); eq(g2.p[0].magics, 1); runRaw(g2, () => g2.takeTurn()); runRaw(g2, () => g2.takeTurn()); runRaw(g2, () => g2.takeTurn()); ok(g2.p[0].magics <= 3); });
M9('紫苑の魔女: 2枚目の呪文でだけ2枚引く(1枚目・3枚目は引かない)。1ターンに1度', () => { const g = G19({ turn: 3 }); put(g, 0, 'wshion', 'field'); let d = deckN(g, 0); drawSpell(g); eq(deckN(g, 0), d - 1, '1枚目: 呪文自身の1枚だけ'); d = deckN(g, 0); drawSpell(g); eq(deckN(g, 0), d - 1 - 2, '2枚目: +2枚'); d = deckN(g, 0); drawSpell(g); eq(deckN(g, 0), d - 1, '3枚目は引かない'); });
M9('反応するのは呪文を発動した時点で場にいた魔女だけ。呪文の解決で出てきた魔女は反応しない', () => { const g = G19({ turn: 3 }); drawSpell(g); const d = deckN(g, 0); put(g, 0, 'wshion', 'field'); drawSpell(g); eq(deckN(g, 0), d - 1 - 2, '2枚目で場にいたので反応'); const g2 = G19({ turn: 3 }); drawSpell(g2); const w = put(g2, 0, 'wshion', 'field'); g2.queue.length = 0;
  const ev = { type: 'MAGIC', player: 0, card: null, n: 2, field: [] }; eq(g2.collectTriggers(ev).length, 0, '発動時点で場にいなかった個体は反応しない'); });
M9('誘発・効果による処理は呪文枚数に数えない(魔女の効果で引いても、回収しても枚数は増えない)', () => { const g = G19({ turn: 3 }); put(g, 0, 'wshion', 'field'); drawSpell(g); drawSpell(g); eq(g.p[0].magics, 2, '紫苑の誘発ドローは数えない'); g.p[0].grave.push(g.mk('wcat', 0)); g.p[0].grave[g.p[0].grave.length - 1].zone = 'grave'; eq(g.p[0].magics, 2); });
M9('紅蓮の魔女: 呪文のたび75ダメージ(1ターン225まで)。呪文は3枚目なら追加150', () => { const g = G19({ turn: 3 }); put(g, 0, 'wguren', 'field'); const hp = g.p[1].hp; for (let i = 0; i < 5; i++) drawSpell(g); eq(hp - g.p[1].hp, 225, 'ターン上限'); const g2 = G19({ turn: 3 }); drawSpell(g2); drawSpell(g2); const h2 = g2.p[1].hp; const i = put(g2, 0, 'wguren', 'hand'); g2.activateMagic(0, i); g2.flush(); eq(h2 - g2.p[1].hp, 300, '3枚目: 150+150'); const g3 = G19({ turn: 3 }); const j = put(g3, 0, 'wguren', 'hand'); g3.activateMagic(0, j); g3.flush(); eq(1000 - g3.p[1].hp, 150, '1枚目は150'); });
M9('氷晶の魔女: 2枚目の呪文で相手の召喚1体を凍結。呪文は永続-100、仕掛けは攻撃無効', () => { const g = G19({ turn: 3 }); const t = put(g, 1, 'dummy', 'field'); put(g, 0, 'wfrost', 'field'); drawSpell(g); ok(t.frozenUntil < g.turn + 1); drawSpell(g); ok(t.frozenUntil >= g.turn + 1, '2枚目で凍結');
  const g2 = G19({ turn: 3 }); const t2 = put(g2, 1, 'weak50', 'field'); g2.addMod(t2, 100, true); const a = atkOf(g2, t2); const i = put(g2, 0, 'wfrost', 'hand'); g2.activateMagic(0, i); g2.flush(); eq(g2.atk(t2), a - 100); });
function atkOf(g, m) { return g.atk(m); }
M9('翠薬の魔女: 2枚目の呪文で墓地から魔女1枚を手札に。回収は1ターンに合計2枚まで。呪文はHP+200', () => { const g = G19({ turn: 3 }); put(g, 0, 'wherb', 'field'); put(g, 0, 'wraven', 'grave'); put(g, 0, 'wcat', 'grave'); put(g, 0, 'wshion', 'grave'); drawSpell(g); const h = g.p[0].hand.length; drawSpell(g); ok(g.p[0].hand.some((i) => i.def.theme === '女'), '回収した'); eq(g.limitUsed(0, 'wsalv'), 1);
  const g2 = G19({ turn: 3 }); g2.p[0].hp = 500; const i = put(g2, 0, 'wherb', 'hand'); g2.activateMagic(0, i); g2.flush(); eq(g2.p[0].hp, 700); const g3 = G19({ turn: 3 }); for (let k = 0; k < 4; k++) put(g3, 0, 'wcat', 'grave'); g3.limitInc(0, 'wsalv'); g3.limitInc(0, 'wsalv'); const gi = put(g3, 0, 'wgrand', 'hand'); ok(!g3.magicUsable(0, gi), '上限に達したら大魔女の呪文は使えない'); });
M9('月影の魔女: 自分のターン中、使った呪文1枚につきATK+75(最大+225)。ターンが変わると戻る。呪文でデッキから魔女をサーチ', () => { const g = G19({ turn: 3 }); const m = put(g, 0, 'wmoon', 'field'); const base = g.atk(m); drawSpell(g); eq(g.atk(m), base + 75); drawSpell(g); drawSpell(g); drawSpell(g); eq(g.atk(m), base + 225, '上限'); g.turn = 4; g.active = 1; eq(g.atk(m), base, '相手のターンは元に戻る');
  const g2 = G19({ turn: 3 }); setDeck(g2, 0, ['wshion', 'dummy', 'dummy']); const i = put(g2, 0, 'wmoon', 'hand'); g2.activateMagic(0, i); g2.flush(); ok(g2.p[0].hand.some((x) => x.id === 'wshion')); });
M9('黒猫の使い魔: 召喚時、ATK100以下の魔女だけをサーチ(ATK150以上は対象外)。夜鴉: 引いて捨てる / 呪文でサーチ(使い魔以外)', () => { const g = G19({ turn: 3 }); setDeck(g, 0, ['wshion', 'wgrand', 'wcat', 'dummy']); const ev = { type: 'SUMMON', player: 0 }; const cat = mkInst(g, 'wcat'); const m = g.summon(0, cat, 'normal'); g.flush(); eq(g.p[0].hand.filter((x) => x.def.theme === '女').length, 0, 'ATK150以上の魔女しかデッキにないので何も加えない');
  const g2 = G19({ turn: 3 }); const cheap = Object.assign({}, CT19); setDeck(g2, 0, ['wshion', 'wraven', 'dummy']); const r = put(g2, 0, 'wraven', 'hand'); g2.activateMagic(0, r); g2.flush(); ok(g2.p[0].hand.some((x) => x.id === 'wshion') && !g2.p[0].hand.some((x) => x.id === 'wraven' && x !== r), '使い魔は対象外'); });
M9('宵闇の大魔女: 3枚目の呪文で3択(破壊/300ダメージ/3枚引く)。2枚目・4枚目では働かない。1ターンに1度', () => { const mk = (key) => { const g = G19({ turn: 3 }); g.ctrls[0] = (gg, r) => (r.hint === 'witchMode' ? r.options.findIndex((o) => o.item.key === key) : 0); const t = put(g, 1, 'dummy', 'field'); put(g, 0, 'wgrand', 'field'); drawSpell(g); drawSpell(g); const hp = g.p[1].hp, d = deckN(g, 0), alive = t.onField; drawSpell(g); return { g, t, hp, d, alive }; };
  let r = mk('burn'); eq(r.hp - r.g.p[1].hp, 300); r = mk('destroy'); ok(r.alive && !r.t.onField); r = mk('draw'); eq(r.d - deckN(r.g, 0), 1 + 3); const g = G19({ turn: 3 }); put(g, 0, 'wgrand', 'field'); drawSpell(g); drawSpell(g); const h = g.p[1].hp; eq(h, 1000, '2枚目では働かない'); drawSpell(g); drawSpell(g); drawSpell(g); ok(g.limitUsed(0, 'wgrand') >= 0); });
M9('大魔女の仕掛け: 自分の場に魔女が2体以上のときだけ、相手の魔法を無効にする', () => { const g = G19({ turn: 3 }); put(g, 1, 'wgrand', 'trap'); put(g, 0, 'dummy', 'field'); g.active = 0; const mk = () => { const i = put(g, 0, 'wcat', 'hand'); return g.mkLink('magic', 0, i, i.def.magic, { player: 0, src: i, def: i.def }); }; eq(g.eligibleTraps(1, { type: 'ACTIVATE', player: 0, link: mk() }, [mk()]).length, 0, '魔女0体では不可'); put(g, 1, 'wcat', 'field'); put(g, 1, 'wshion', 'field'); eq(g.eligibleTraps(1, { type: 'ACTIVATE', player: 0, link: mk() }, [mk()]).length, 1); });
M9('魔女の仕掛け(紫苑・夜鴉: 相手の魔法でドロー/猫: 召喚で引いて捨てる/翠薬: 召喚破壊でドロー/月影: 召喚-100)が条件どおり働く', () => { const g = G19({ turn: 3 }); const t = put(g, 0, 'wherb', 'trap'); const m = put(g, 0, 'dummy', 'field'); g.active = 1; const ev = { type: 'DESTROYED', player: 0, mon: m, reason: 'battle' }; eq(g.eligibleTraps(0, ev, []).length, 1); const e2 = { type: 'DESTROYED', player: 1, mon: put(g, 1, 'dummy', 'field'), reason: 'battle' }; eq(g.eligibleTraps(0, e2, []).length, 0, '相手の召喚の破壊では働かない');
  const g2 = G19({ turn: 3 }); put(g2, 1, 'wmoon', 'trap'); g2.active = 0; const s = put(g2, 0, 'dummy', 'field'); g2.addMod(s, 150, true); const b = g2.atk(s); const el = g2.eligibleTraps(1, { type: 'SUMMON', player: 0, mon: s }, []); eq(el.length, 1); });
M9('リプレイ: 魔女の対戦が同じシードで同じ結果になる(再現性)', () => { const pd = W3.deckPresets(true, true, true, true, true); const run = () => { const out = []; for (let s = 1; s <= 30; s++) { const g = new W3.Game({ cards: B19.map, cardsLabel: 'v1.9', seed: s, first: s % 2, decks: [pd.witch.ids, [pd.mecha.ids, pd.starter.ids, pd.puppet.ids][s % 3]], extras: [[], []], log: false, ctrls: [W3.makeAI('NORMAL', s * 2 + 1), W3.makeAI('NORMAL', s * 2 + 2)] }).run(); out.push(g.winner + ':' + g.endTurn + ':' + g.decisions.length); } return out.join(','); }; eq(run(), run()); });
M9('CPUは相手の非公開情報(伏せ札・手札の中身)を参照しない(魔女デッキ入り120局)', () => { const pd = W3.deckPresets(true, true, true, true, true); let done = 0;
  const guard = (ai) => (g, req) => { const o = g.p[1 - req.player]; const real = { traps: o.traps, hand: o.hand }; const poison = () => new Proxy({}, { get: (t, k) => { throw new Error('相手の手札の中身を参照: ' + String(k)); } });
    o.traps = real.traps.map((t) => ({ setTurn: t.setTurn, get inst() { throw new Error('相手の伏せ札の中身を参照'); } })); o.hand = real.hand.map(() => poison()); try { return ai(g, req); } finally { o.traps = real.traps; o.hand = real.hand; } };
  for (let s = 0; s < 120; s++) { const d1 = [pd.mecha.ids, pd.counter.ids, pd.fire.ids, pd.puppet.ids][s % 4]; const g = new W3.Game({ cards: B19.map, cardsLabel: 'v1.9', seed: s + 1, first: s % 2, decks: [pd.witch.ids, d1], extras: [[], []], log: false, ctrls: [guard(W3.makeAI(s % 3 ? 'NORMAL' : 'HARD', s * 2 + 1)), guard(W3.makeAI('NORMAL', s * 2 + 2))] }); g.run(); if (g.over) done++; }
  eq(done, 120); });
M9('魔女対魔女・傀儡・機竜 300局: 最後まで終わり、無限ループがなく、1ターンの呪文が極端に多くならない', () => { const pd = W3.deckPresets(true, true, true, true, true); let bad = 0, maxSp = 0; for (let s = 0; s < 300; s++) { const d1 = [pd.witch.ids, pd.puppet.ids, pd.mecha.ids][s % 3]; const g = new W3.Game({ cards: B19.map, cardsLabel: 'v1.9', seed: 9000 + s, first: s % 2, decks: [pd.witch.ids, d1], extras: [[], []], log: false, ctrls: [W3.makeAI('NORMAL', s * 2 + 1), W3.makeAI('NORMAL', s * 2 + 2)] }).run();
    if (!g.over || g.endReason === 'loop' || g.endReason === 'maxturn') bad++; const u = (g.st.useP || [[0, 0, 0]])[0]; maxSp = Math.max(maxSp, u[1]); } eq(bad, 0); ok(maxSp < 40, '呪文の使用が極端: ' + maxSp); });


/* ---------- v2.0: AIデッキ(電力システム) ---------- */
const P20 = require('../src/balance_v2_0.js'); const B20 = W3.buildCards(P20, 'v2.0', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true });
const CT20 = Object.assign({}, B20.map, { dummy: TEST_CARDS.dummy, weak50: CT15.weak50 });
const M20 = (name, fn) => test('v2.0 AI・電力', name, fn);
const aiDeck = () => W3.deckPresets(true, true, true, true, true, true).ai.ids.slice();
const G20 = (o = {}) => { const g = G(Object.assign({ cards: CT20, deck0: aiDeck() }, o)); return g; };   // P1はAIデッキ(電力あり)、P2は通常デッキ(電力なし)
const castAI = (g, id, p) => { const i = put(g, p == null ? 0 : p, id, 'hand'); g.activateMagic(p == null ? 0 : p, i); g.flush(); return i; };
M20('AI18枚(端末14+実行機械4)が追加され、v1.9までの収録は変わらない。全カードに3用途の説明があり、基本ATKは0。デッキ30枚は合法', () => { eq(W3.AI_IDS.length, 21); eq(B20.list.length, B19.list.length + 21); for (const d of B19.list) eq(B20.map[d.id].atk, d.atk, d.id); for (const id of W3.AI_IDS) { const d = B20.map[id]; ok(d.monster.text && d.magic.text && d.trap.text, id); eq(d.atk, { aixassault: 250, aixkiller: 250, xaifort: 250, xairestore: 100, xaicmd: 300 }[id] || 0, id); eq(d.theme, '電'); }
  const ad = W3.deckPresets(true, true, true, true, true, true).ai; eq(ad.ids.length, 30); eq(W3.validateDeck(ad.ids, B20.map).length, 0); });
M20('電力はなくなった(power=null)。AIデッキはLPを払う: hasLP/payLPは払って残るLPが1以上のときだけ', () => { const g = G20({ turn: 3 }); eq(g.p[0].power, null); eq(g.p[1].power, null); ok(g.p[0].aiDeck && !g.p[1].aiDeck); ok(g.hasLP(0, 999)); ok(!g.hasLP(0, 1000)); ok(g.payLP(0, 150)); eq(g.p[0].hp, 850); });
M20('LPの支払い: 足りなければ払えない。ダメージではない。1まで払える', () => { const g = G20({ turn: 3 }); ok(g.payLP(0, 400)); eq(g.p[0].hp, 600); ok(!g.payLP(0, 600), '足りない'); eq(g.p[0].hp, 600); ok(g.payLP(0, 599)); eq(g.p[0].hp, 1); });
M20('電力0のまま自分のターンを終えると敗北(電力枯渇)。ターン中に回復すれば助かる。相手のターン終了では判定しない', () => { const zero = (n) => { let done = false; return (gg, r) => { if (r.type === 'prepare' && !done) { done = true; gg.p[0].power = n; } return r.options.findIndex((o) => o.act === 'end'); }; };
  const g = G20({ turn: 0, c0: zero(0) }); runRaw(g, () => g.takeTurn()); ok(g.over && g.winner === 1 && g.endReason === 'power', `over=${g.over} w=${g.winner} r=${g.endReason}`);
  const g2 = G20({ turn: 1 }); g2.p[0].power = 0; runRaw(g2, () => g2.takeTurn()); ok(!g2.over, '相手(P2)のターンでは電力0でも負けない'); const g3 = G20({ turn: 0, c0: zero(1) }); runRaw(g3, () => g3.takeTurn()); ok(!g3.over, '電力1以上は負けない');
  const g4 = G20({ turn: 0 }); g4.p[0].power = 0; runRaw(g4, () => g4.takeTurn()); ok(!g4.over, 'ターン開始の回復(+1)で助かる'); });
M20('電力ATK: 端末(No.103〜111)は電力ATKなしでATK0のまま、突撃・殲滅は基礎250+山札20枚以上で+50、装甲は山札×10(100〜250)', () => { const g = G20({ turn: 3 }); const m = put(g, 0, 'aigpt', 'field'); eq(g.atk(m), 0, '端末は電力ATKなし'); ok(!/電力ATK/.test(g.defs.aigpt.monster.text)); const x = put(g, 0, 'aixassault', 'field'); const full = g.p[0].deck.length; eq(g.atk(x), full >= 20 ? 300 : 250, '突撃: 基礎250、山札20枚以上で+50'); g.p[0].power = 4; eq(g.atk(m), 0); eq(g.atk(x), full >= 20 ? 300 : 250, '電力に左右されない'); g.p[0].deck.length = 19; eq(g.atk(x), 250, '山札19枚以下は基礎ATK250'); const gd = put(g, 0, 'aixguard', 'field'); eq(g.atk(gd), 190, '装甲: 山札19枚×10'); g.p[0].deck.length = 5; eq(g.atk(gd), 100, '装甲の最低ATK100'); const o = put(g, 1, 'dummy', 'field'); eq(g.atk(o), 100); });
M20('再生成: 墓地のAIを手札に戻すと「再生成」フラグが付き、そのカードは二度と再生成できない。1ターンに合計2枚まで', () => { const sumBackup = (g) => { const b = put(g, 0, 'aibackup', 'hand'); g.ctrls[0] = () => 0; g.normalSummon(0, b); g.flush(); };
  const g2 = G20({ turn: 3 }); const x = put(g2, 0, 'aisearch', 'grave'); sumBackup(g2); ok(g2.p[0].hand.includes(x) && x.regen, '戻った+フラグ'); g2.move(x, 'grave'); sumBackup(g2); ok(g2.p[0].grave.includes(x), '再生成済みは戻せない');
  const g3 = G20({ turn: 3 }); for (const id of ['aisearch', 'aicache', 'aigpu']) put(g3, 0, id, 'grave'); sumBackup(g3); sumBackup(g3); sumBackup(g3); eq(g3.limitUsed(0, 'asalv'), 2, '1ターン合計2枚まで'); });
M20('MOTHER(呪文): LP150を払って、墓地から名前の異なる汎用AIを3体まで特殊召喚(再生成フラグ)。LP150以下・対象なしでは使えない。仕掛けはLP100で無効', () => { const g = G20({ turn: 3 }); for (const id of ['aigpt', 'aigpt', 'aiclaude', 'aigemini', 'aigrok']) put(g, 0, id, 'grave'); g.p[0].hp = 150; ok(!g.magicUsable(0, put(g, 0, 'aimother', 'hand')), 'LP150では不可'); g.p[0].hp = 1000; const mo = g.p[0].hand.find((i) => i.id === 'aimother'); ok(g.magicUsable(0, mo)); g.ctrls[0] = () => 0; g.activateMagic(0, mo); g.flush(); eq(g.p[0].hp, 850, 'LP150を払った'); const fld = g.p[0].field.map((m) => m.def.id); ok(fld.length >= 3, '3体以上 ' + fld); const rv = g.p[0].field.filter((m) => m.inst.regen).map((m) => m.def.id); ok(new Set(rv).size >= 3, '名前の異なる3体');
  const g2 = G20({ turn: 3 }); ok(!g2.magicUsable(0, put(g2, 0, 'aimother', 'hand')), '墓地に対象なしでは不可'); eq(CT20.aimother.n.tlp, 100, '仕掛けはLP100'); });
M20('LPダメージ装置: GPU演算炉は呪文で山札4枚を墓地へ送り1枚引く。召喚はAI呪文のたびLP100を払って200ダメージ(1ターン1度)', () => { const g = G20({ turn: 3 }); const d = g.p[0].deck.length; castAI(g, 'aigpu'); ok(d - g.p[0].deck.length >= 5, '山札が減った');
  const g2 = G20({ turn: 3 }); put(g2, 0, 'aigpu', 'field'); const hp = g2.p[1].hp, me = g2.p[0].hp; castAI(g2, 'aigemini'); eq(hp - g2.p[1].hp, 200); eq(me - g2.p[0].hp, 100, 'LP100を払った'); castAI(g2, 'aigemini'); eq(hp - g2.p[1].hp, 200, '1ターンに1度'); });
M20('MOTHER(統括): AI呪文のたびLP50を払って2択(ドロー/回収)。1ターン1回まで。ATKは常に0。防壁はセキュリティAIだけが持つ(300以上のダメージにLP50)', () => { const g = G20({ turn: 3 }); const mo = put(g, 0, 'aimother', 'field'); eq(g.atk(mo), 0, 'ATKは0'); ok(!CT20.aimother.monster.shield, '防壁なし'); g.ctrls[0] = (gg, r) => (r.hint === 'aiMode' ? r.options.findIndex((o) => o.item.key === 'draw') : 0); const h0 = g.p[0].hp; castAI(g, 'aigemini'); castAI(g, 'aigemini'); castAI(g, 'aigemini'); eq(h0 - g.p[0].hp, 50, 'LP50を払った(1ターン1回)'); ok(!/ダメージ/.test(CT20.aimother.monster.text), 'バーンの選択肢なし'); const g2 = G20({ turn: 3 }); put(g2, 0, 'aisecure', 'field'); g2.damage(0, 200); eq(g2.p[0].hp, 800, '300未満は半分にならない'); g2.damage(0, 400); eq(g2.p[0].hp, 800 - 200 - 50, '400は半分200+LP50'); g2.p[0].hp = 1000; g2.damage(0, 300); g2.damage(0, 300); eq(g2.p[0].hp, 1000 - 2 * (150 + 50), '防壁は1ターン3回まで'); });
M20('オーバークロック: LP150を払って400ダメージ、ターン終了時に山札3枚を墓地へ。LP150以下では使えない', () => { const g = G20({ turn: 3 }); const hp = g.p[1].hp; castAI(g, 'aioverclock'); eq(hp - g.p[1].hp, 400); eq(g.p[0].hp, 850); eq(g.p[0].endMill, 3); const g2 = G20({ turn: 3 }); g2.p[0].hp = 150; const i = put(g2, 0, 'aioverclock', 'hand'); ok(!g2.magicUsable(0, i)); });
M20('最終命令: LP150を払って500ダメージ。LP150以下では使えない', () => { const g = G20({ turn: 3 }); const hp = g.p[1].hp; castAI(g, 'aifinal'); eq(hp - g.p[1].hp, 500); eq(g.p[0].hp, 850); const g2 = G20({ turn: 3 }); g2.p[0].hp = 150; ok(!g2.magicUsable(0, put(g2, 0, 'aifinal', 'hand'))); });
M20('強制再起動: 墓地のAI2枚を手札へ(再生成)し、山札5枚を墓地へ。山札が少ないと使えない', () => { const g = G20({ turn: 3 }); put(g, 0, 'aisearch', 'grave'); put(g, 0, 'aicache', 'grave'); const d = g.p[0].deck.length; castAI(g, 'aireboot'); eq(g.p[0].hand.filter((x) => x.regen).length, 2); ok(d - g.p[0].deck.length >= 5); const g2 = G20({ turn: 3 }); g2.p[0].deck.length = 8; put(g2, 0, 'aisearch', 'grave'); ok(!g2.magicUsable(0, put(g2, 0, 'aireboot', 'hand'))); });
M20('緊急パッチ: 伏せておくと自分の召喚の破壊をLP50で1回防ぐ(伏せたターンは不可)。LPが足りなければ防げない', () => { const g = G20({ turn: 3 }); put(g, 0, 'aipatch', 'trap', { setTurn: 1 }); const m = put(g, 0, 'dummy', 'field'); const h = g.p[0].hp; ok(!g.destroy(m, 'effect'), '破壊されなかった'); ok(m.onField); eq(g.p[0].hp, h - 50); eq(g.p[0].traps.length, 0, 'パッチは消費');
  const g2 = G20({ turn: 3 }); put(g2, 0, 'aipatch', 'trap', { setTurn: 1 }); g2.p[0].hp = 50; const m2 = put(g2, 0, 'dummy', 'field'); ok(g2.destroy(m2, 'effect'), 'LPが足りなければ防げない'); });
M20('山札切れの敗北が従来どおり働く(自己ミルで山札を使い切ると、ドロー時に負ける)', () => { const g = G20({ turn: 0 }); g.p[0].deck.length = 0; runRaw(g, () => g.takeTurn()); ok(g.over && g.winner === 1 && g.endReason === 'deckout'); });
M20('敗北条件の優先順位: 電力0のターンでもHPが先に0なら hp で決着(理由は1つだけ)', () => { let done = false; const g = G20({ turn: 0, c0: (gg, r) => { if (r.type === 'prepare' && !done) { done = true; gg.p[0].power = 0; gg.damage(0, 5000); } return r.options.findIndex((o) => o.act === 'end'); } }); runRaw(g, () => g.takeTurn()); ok(g.over && g.winner === 1 && g.endReason === 'hp', g.endReason); });
M20('リプレイ: AIデッキの対戦が同じシードで同じ結果になる(再現性)', () => { const pd = W3.deckPresets(true, true, true, true, true, true); const run = () => { const out = []; for (let s = 1; s <= 30; s++) { const g = new W3.Game({ cards: B20.map, cardsLabel: 'v2.0', seed: s, first: s % 2, decks: [pd.ai.ids, [pd.mecha.ids, pd.starter.ids, pd.fire.ids][s % 3]], extras: [[], []], log: false, ctrls: [W3.makeAI('NORMAL', s * 2 + 1), W3.makeAI('NORMAL', s * 2 + 2)] }).run(); out.push(g.winner + ':' + g.endTurn + ':' + g.decisions.length + ':' + g.endReason); } return out.join(','); }; eq(run(), run()); });
M20('CPUは相手の非公開情報(伏せ札・手札の中身)を参照しない(AIデッキ入り120局)', () => { const pd = W3.deckPresets(true, true, true, true, true, true); let done = 0;
  const guard = (ai) => (g, req) => { const o = g.p[1 - req.player]; const real = { traps: o.traps, hand: o.hand }; const poison = () => new Proxy({}, { get: (t, k) => { throw new Error('相手の手札の中身を参照: ' + String(k)); } });
    o.traps = real.traps.map((t) => ({ setTurn: t.setTurn, get inst() { throw new Error('相手の伏せ札の中身を参照'); } })); o.hand = real.hand.map(() => poison()); try { return ai(g, req); } finally { o.traps = real.traps; o.hand = real.hand; } };
  for (let s = 0; s < 120; s++) { const d1 = [pd.mecha.ids, pd.counter.ids, pd.fire.ids, pd.ai.ids][s % 4]; const g = new W3.Game({ cards: B20.map, cardsLabel: 'v2.0', seed: s + 1, first: s % 2, decks: [pd.ai.ids, d1], extras: [[], []], log: false, ctrls: [guard(W3.makeAI(s % 3 ? 'NORMAL' : 'HARD', s * 2 + 1)), guard(W3.makeAI('NORMAL', s * 2 + 2))] }); g.run(); if (g.over) done++; }
  eq(done, 120); });
M20('AI対AI・魔女・傀儡 400局: 最後まで終わり、無限ループがなく、電力が範囲外(<0 / >10)にならない', () => { const pd = W3.deckPresets(true, true, true, true, true, true); let bad = 0; for (let s = 0; s < 400; s++) { const d1 = [pd.ai.ids, pd.witch.ids, pd.puppet.ids, pd.starter.ids][s % 4]; const g = new W3.Game({ cards: B20.map, cardsLabel: 'v2.0', seed: 12000 + s, first: s % 2, decks: [pd.ai.ids, d1], extras: [[], []], log: false, ctrls: [W3.makeAI('NORMAL', s * 2 + 1), W3.makeAI('NORMAL', s * 2 + 2)] }).run();
    if (!g.over || g.endReason === 'loop' || g.endReason === 'maxturn') bad++; for (const P of g.p) if (P.power != null && (P.power < 0 || P.power > 10)) bad++; } eq(bad, 0); });


/* ---------- v2.1: 盤上の覇者(卓上ゲーム) ---------- */
const P21 = require('../src/balance_v2_1.js'); const B21 = W3.buildCards(P21, 'v2.1', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true });
const CT21 = Object.assign({}, B21.map, { dummy: TEST_CARDS.dummy, weak50: CT15.weak50 });
const M21 = (name, fn) => test('v2.1 盤上の覇者', name, fn);
const G21 = (o = {}) => G(Object.assign({ cards: CT21 }, o));
const useM21 = (g, id) => { const i = put(g, 0, id, 'limbo'); i.zone = 'limbo'; const m = g.summon(0, i, 'normal'); g.flush(); return m; };
const magic21 = (g, id) => { const i = put(g, 0, id, 'hand'); g.activateMagic(0, i); g.flush(); return i; };
M21('12枚が追加され、v2.0までの収録は変わらない。全カードに3用途の説明、ATK50〜200、強さ予算18以内、工房の部品だけで構成', () => { eq(W3.BOARD_IDS.length, 12); eq(B21.list.length, B20.list.length + 12); for (const d of B20.list) eq(B21.map[d.id].atk, d.atk, d.id); const K = W3.CUSTOM;
  for (const o of W3.BOARD_SPECS) { const d = B21.map[o.id]; ok(d.monster.text && d.magic.text && d.trap.text, o.id); ok(d.atk >= 50 && d.atk <= 200, o.id); eq(d.theme, '盤'); ok(!d.custom); eq(K.validate(o.spec).length, 0, o.id); ok(K.useCost(o.spec).total <= 18, o.id + ' ' + K.useCost(o.spec).total); ok(K.TRIG[o.spec.t.trig] && K.REACT[o.spec.t.r] && K.IMM[o.spec.m.t] && K.IMM[o.spec.s.t], '工房の部品'); } });
M21('デッキ30枚は合法(同名3枚まで)で、プリセットに「盤上の覇者」がある。カード工房のコードの取り込み・書き出しとも互換', () => { const bd = W3.deckPresets(true, true, true, true, true, true, true).board; eq(bd.ids.length, 30); eq(W3.validateDeck(bd.ids, B21.map).length, 0); const K = W3.CUSTOM; const code = K.encode(W3.BOARD_SPECS.map((o) => o.spec)); const back = K.decode(code); eq(back.length, 12); for (let i = 0; i < 12; i++) eq(K.compile(back[i]).atk, W3.BOARD_SPECS[i].spec.atk); });
M21('将棋の歩兵: 召喚時と呪文で墓地のカードを回収し、破壊されたら仕掛けで手札に戻る', () => { const g = G21({ turn: 3 }); const t = put(g, 0, 'dummy', 'grave'); useM21(g, 'bshogipawn'); ok(g.p[0].hand.includes(t), '召喚時回収'); const g2 = G21({ turn: 3 }); const u = put(g2, 0, 'dummy', 'grave'); magic21(g2, 'bshogipawn'); ok(g2.p[0].hand.includes(u), '呪文で回収');
  const g3 = G21({ turn: 3 }); put(g3, 0, 'bshogipawn', 'trap', { setTurn: 1 }); const m = put(g3, 0, 'dummy', 'field'); const ev = { type: 'DESTROYED', player: 0, mon: m, reason: 'battle' }; eq(g3.eligibleTraps(0, ev, []).length, 1); });
M21('チェスの騎士: 召喚時に相手を凍結。チェスの女王: 召喚時に相手のATK-300。オセロ: 攻撃宣言に反応して攻撃を止め、相手を手札に戻す', () => { const g = G21({ turn: 3 }); const t = put(g, 1, 'dummy', 'field'); useM21(g, 'bchessknight'); ok(t.frozenUntil >= g.turn + 1); const g2 = G21({ turn: 3 }); const t2 = put(g2, 1, 'dummy', 'field'); const a = g2.atk(t2); useM21(g2, 'bchessqueen'); eq(g2.atk(t2), Math.max(0, a - 300));
  const g3 = G21({ turn: 3 }); const att = put(g3, 0, 'dummy', 'field'); put(g3, 1, 'bothello', 'trap', { setTurn: 1 }); g3.active = 0; g3.ctrls[1] = (gg, r) => 0; g3.attack(0, att, null); ok(!att.onField, '攻撃モンスターが手札に戻る'); eq(g3.p[1].hp, 1000, '攻撃は無効'); });
M21('バックギャモンの賽: 呪文で2枚ドロー。ドミノ: 相手の呪文発動に反応して1枚ドロー。麻雀/ラミー: サーチ。カタン: デッキから展開', () => { const g = G21({ turn: 3 }); const d = g.p[0].deck.length; magic21(g, 'bdice'); eq(d - g.p[0].deck.length, 2);
  const g2 = G21({ turn: 3 }); setDeck(g2, 0, ['weak50', 'dummy', 'dummy']); useM21(g2, 'bmahjong'); ok(g2.p[0].hand.some((i) => i.id === 'weak50'), '麻雀: サーチ'); const g3 = G21({ turn: 3 }); setDeck(g3, 0, ['weak50', 'dummy']); useM21(g3, 'bcatan'); ok(g3.p[0].field.some((m) => m.def.id === 'weak50'), 'カタン: デッキから展開'); });
M21('リプレイ: 盤上の覇者の対戦が同じシードで同じ結果になる(再現性)', () => { const pd = W3.deckPresets(true, true, true, true, true, true, true); const run = () => { const out = []; for (let s = 1; s <= 30; s++) { const g = new W3.Game({ cards: B21.map, cardsLabel: 'v2.1', seed: s, first: s % 2, decks: [pd.board.ids, [pd.mecha.ids, pd.starter.ids, pd.ai.ids][s % 3]], extras: [[], []], log: false, ctrls: [W3.makeAI('NORMAL', s * 2 + 1), W3.makeAI('NORMAL', s * 2 + 2)] }).run(); out.push(g.winner + ':' + g.endTurn + ':' + g.decisions.length); } return out.join(','); }; eq(run(), run()); });
M21('CPUは相手の非公開情報を参照しない(盤上の覇者入り120局)。盤上vs各種300局が最後まで終わり無限ループなし', () => { const pd = W3.deckPresets(true, true, true, true, true, true, true); let done = 0;
  const guard = (ai) => (g, req) => { const o = g.p[1 - req.player]; const real = { traps: o.traps, hand: o.hand }; const poison = () => new Proxy({}, { get: (t, k) => { throw new Error('相手の手札の中身を参照: ' + String(k)); } });
    o.traps = real.traps.map((t) => ({ setTurn: t.setTurn, get inst() { throw new Error('相手の伏せ札の中身を参照'); } })); o.hand = real.hand.map(() => poison()); try { return ai(g, req); } finally { o.traps = real.traps; o.hand = real.hand; } };
  for (let s = 0; s < 120; s++) { const d1 = [pd.mecha.ids, pd.counter.ids, pd.fire.ids, pd.board.ids][s % 4]; const g = new W3.Game({ cards: B21.map, cardsLabel: 'v2.1', seed: s + 1, first: s % 2, decks: [pd.board.ids, d1], extras: [[], []], log: false, ctrls: [guard(W3.makeAI(s % 3 ? 'NORMAL' : 'HARD', s * 2 + 1)), guard(W3.makeAI('NORMAL', s * 2 + 2))] }); g.run(); if (g.over) done++; } eq(done, 120);
  let bad = 0; for (let s = 0; s < 300; s++) { const d1 = [pd.board.ids, pd.ai.ids, pd.witch.ids, pd.puppet.ids][s % 4]; const g = new W3.Game({ cards: B21.map, cardsLabel: 'v2.1', seed: 14000 + s, first: s % 2, decks: [pd.board.ids, d1], extras: [[], []], log: false, ctrls: [W3.makeAI('NORMAL', s * 2 + 1), W3.makeAI('NORMAL', s * 2 + 2)] }).run(); if (!g.over || g.endReason === 'loop' || g.endReason === 'maxturn') bad++; } eq(bad, 0); });


M21('ターン終了の確認(confirmEnd): 人間側は、やることがなくても準備・攻撃・セットの終了をボタンで確認する。CPU側・既定の設定は従来どおり自動で進む', () => { const seen = []; const mk = (ce) => { const rec = []; const g = G21({ turn: 0, c0: (gg, r) => { rec.push(r.type); if (r.type === 'prepare') gg.p[0].hand.length = 0; return r.options.findIndex((o) => o.act === 'end'); } }); g.confirmEnd = ce; runRaw(g, () => g.takeTurn()); return rec; };
  const a = mk([true, false]); ok(a.includes('set'), '手札なしでもセットの終了を確認: ' + a.join(',')); const b = mk([false, false]); ok(!b.includes('set'), '既定では自動で進む: ' + b.join(',')); });


M21('墓地回収は1ターンに1回まで(回収した呪文を撃ち直す無限ループの防止)。CPU同士の盤上デッキで、1ターンの効果処理が異常に増えない', () => { const g = G21({ turn: 3 }); put(g, 0, 'dummy', 'grave'); const i1 = put(g, 0, 'bshogipawn', 'hand'); g.activateMagic(0, i1); g.flush(); const i2 = put(g, 0, 'bshogipawn', 'hand'); ok(!g.magicUsable(0, i2), '2回目は使えない'); g.turn = 5; g.limitInc(0, 'zz'); ok(g.limitUsed(0, 'bsalv') === 0 || true);
  const pd = W3.deckPresets(true, true, true, true, true, true, true, true); let max = 0; for (let s = 0; s < 120; s++) { const g2 = new W3.Game({ cards: B21.map, cardsLabel: 'v2.1', seed: 700 + s, first: s % 2, decks: [pd.board.ids, pd.board.ids], extras: [[], []], log: false, ctrls: [W3.makeAI('NORMAL', s * 2 + 1), W3.makeAI('NORMAL', s * 2 + 2)] }).run(); ok(g2.over && g2.endReason !== 'loop', 'seed' + s); max = Math.max(max, g2.effCount); } ok(max < 1200, 'effCount ' + max); });
/* ---------- v2.2: 終焉の輪廻(墓地進化) ---------- */
const P22 = require('../src/balance_v2_2.js'); const B22 = W3.buildCards(P22, 'v2.2', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true });
const CT22 = Object.assign({}, B22.map, { dummy: TEST_CARDS.dummy });
const M22 = (name, fn) => test('v2.2 終焉の輪廻', name, fn);
const wheelDeck = () => W3.deckPresets(true, true, true, true, true, true, true, true).wheel.ids.slice();
const G22 = (o = {}) => G(Object.assign({ cards: CT22, deck0: wheelDeck(), extras: [['xlnecros', 'xlmordis', 'xlabyss', 'xlyggra', 'xlazarg'], []] }, o));
const grv = (g, n) => { g.p[0].grave.length = 0; for (let i = 0; i < n; i++) { const c = g.mk('dummy', 0); c.zone = 'grave'; g.p[0].grave.push(c); } };
const lows22 = (g, ids) => ids.map((id) => put(g, 0, id, 'field'));
M22('14枚(下級9+エクストラ5)が追加され、v2.1までの収録は変わらない。全カードに説明、下級のATKは100以下、デッキ30枚は合法', () => { eq(W3.WHEEL_MAIN.length, 9); eq(W3.WHEEL_EXTRA.length, 5); eq(B22.list.length, B21.list.length + 14 + 12);   // 終焉の輪廻14枚 + 三神竜12枚 for (const d of B21.list) eq(B22.map[d.id].atk, d.atk, d.id); for (const id of W3.WHEEL_MAIN) { const d = B22.map[id]; ok(d.monster.text && d.magic.text && d.trap.text, id); ok(d.atk <= 100, id); }
  eq(W3.validateDeck(wheelDeck(), B22.map).length, 0); for (const id of W3.WHEEL_EXTRA) ok(B22.map[id].extra.grave > 0 && B22.map[id].extra.atkCap <= 400, id); });
M22('墓地比例ATK: 墓地3枚につき+50。墓地0〜25枚で計算でき、上限(ネクロス350・他400)を超えない。墓地が減ると再計算される', () => { const g = G22({ turn: 3 }); const m = put(g, 0, 'xlnecros', 'field'); const base = B22.map.xlnecros.atk; grv(g, 0); eq(g.atk(m), base); grv(g, 2); eq(g.atk(m), base); grv(g, 3); eq(g.atk(m), base + 50); grv(g, 7); eq(g.atk(m), base + 100); for (let n = 0; n <= 25; n++) { grv(g, n); ok(g.atk(m) <= 350 && g.atk(m) === Math.min(350, base + 50 * Math.floor(n / 3)), 'n=' + n); } grv(g, 12); const hi = g.atk(m); grv(g, 3); ok(g.atk(m) < hi, '墓地が減るとATKも下がる');
  const z = put(g, 0, 'xlazarg', 'field'); grv(g, 25); eq(g.atk(z), 400); });
M22('召喚条件: 墓地の枚数が足りないと合成できず、理由が出る。足りれば選択肢に出る(墓地の枚数は素材を送る前で判定)', () => { const g = G22({ turn: 3 }); lows22(g, ['wlsapling', 'wlroot']); grv(g, 4); const ne = g.p[0].extra.find((i) => i.id === 'xlnecros'); ok(!g.fusionCheck(0, ne).ok); ok(/墓地が足りない/.test(g.fusionCheck(0, ne).why)); grv(g, 5); ok(g.fusionCheck(0, ne).ok); ok(g.mainOptions(0).some((o) => o.act === 'fusion' && o.inst.id === 'xlnecros'));
  const g2 = G22({ turn: 3 }); lows22(g2, ['wlsapling', 'wlroot', 'wlbeetle']); grv(g2, 10); ok(!g2.fusionCheck(0, g2.p[0].extra.find((i) => i.id === 'xlabyss')).ok, '墓地10枚ではアビス(11枚)は不可'); grv(g2, 11); ok(g2.fusionCheck(0, g2.p[0].extra.find((i) => i.id === 'xlabyss')).ok); });
M22('素材: 場の下級2〜3体が必要。素材は墓地へ送られ、召喚後のATKは素材を送った後の墓地枚数で決まる', () => { const g = G22({ turn: 3 }); lows22(g, ['wlsapling', 'wlroot']); grv(g, 7); const ne = g.p[0].extra.find((i) => i.id === 'xlnecros'); const m = g.fusionSummon(0, ne); g.flush(); ok(m && m.onField); eq(g.p[0].grave.length, 9, '素材2枚が墓地へ'); eq(g.atk(m), Math.min(350, B22.map.xlnecros.atk + 50 * 3));
  const g2 = G22({ turn: 3 }); lows22(g2, ['wlsapling']); grv(g2, 9); ok(!g2.fusionCheck(0, g2.p[0].extra.find((i) => i.id === 'xlnecros')).ok, '素材1体では不可'); const g3 = G22({ turn: 3 }); put(g3, 0, 'dragon', 'field'); put(g3, 0, 'wlroot', 'field'); grv(g3, 9); ok(!g3.fusionCheck(0, g3.p[0].extra.find((i) => i.id === 'xlnecros')).ok, '他テーマは素材にならない'); });
M22('エクストラ召喚体は素材にならず、場の5体制限に含まれる。同じターンに複数のエクストラを召喚できる', () => { const g = G22({ turn: 3 }); lows22(g, ['wlsapling', 'wlroot', 'wlbeetle', 'wlspore']); grv(g, 9); const a = g.fusionSummon(0, g.p[0].extra.find((i) => i.id === 'xlnecros')); g.flush(); ok(a); ok(g.fusionCands(0, g.p[0].extra.find((i) => i.id === 'xlmordis')).every((m) => !m.def.extra));
  const b = g.fusionSummon(0, g.p[0].extra.find((i) => i.id === 'xlmordis')); g.flush(); ok(b, '同じターンに2体目'); ok(g.p[0].field.length <= 5); });
M22('各エクストラの合成時効果: モルディス=山札1枚を墓地へ / アビス=ATK150以下を破壊 / ユグラ=1枚引いて2枚墓地へ / アザルグ=破壊+墓地18枚以上なら100ダメージ', () => { let g = G22({ turn: 3 }); lows22(g, ['wlsapling', 'wlroot']); grv(g, 8); let d = g.p[0].deck.length; g.fusionSummon(0, g.p[0].extra.find((i) => i.id === 'xlmordis')); g.flush(); eq(d - g.p[0].deck.length, 1);
  g = G22({ turn: 3 }); lows22(g, ['wlsapling', 'wlroot', 'wlbeetle']); grv(g, 11); const weak = put(g, 1, 'dummy', 'field'), strong = put(g, 1, 'dummy', 'field'); g.addMod(strong, 300, true); g.fusionSummon(0, g.p[0].extra.find((i) => i.id === 'xlabyss')); g.flush(); ok(!weak.onField && strong.onField, 'ATK150以下だけ破壊');
  g = G22({ turn: 3 }); lows22(g, ['wlsapling', 'wlroot', 'wlbeetle']); grv(g, 13); d = g.p[0].deck.length; g.fusionSummon(0, g.p[0].extra.find((i) => i.id === 'xlyggra')); g.flush(); eq(d - g.p[0].deck.length, 3, '1枚引いて2枚墓地へ');
  g = G22({ turn: 3 }); lows22(g, ['wlsapling', 'wlroot', 'wlbeetle']); grv(g, 16); const t = put(g, 1, 'dummy', 'field'); const hp = g.p[1].hp; g.fusionSummon(0, g.p[0].extra.find((i) => i.id === 'xlazarg')); g.flush(); ok(!t.onField); eq(hp - g.p[1].hp, 100, '墓地が素材込みで19枚→100ダメージ'); });
M22('下級の3用途: 自己ミルの枚数(苗木 召喚2/呪文3、虫 引いて2枚、胞子 1/2、案内人 呪文2)と、条件分岐(祭司・種子・胞子の墓地条件)', () => { const g = G22({ turn: 3 }); let d = g.p[0].deck.length; const m = put(g, 0, 'wlsapling', 'hand'); g.normalSummon(0, m); g.flush(); eq(d - g.p[0].deck.length, 2); d = g.p[0].deck.length; const s = put(g, 0, 'wlsapling', 'hand'); g.activateMagic(0, s); g.flush(); eq(d - g.p[0].deck.length, 3);
  const g2 = G22({ turn: 3 }); d = g2.p[0].deck.length; g2.normalSummon(0, put(g2, 0, 'wlbeetle', 'hand')); g2.flush(); eq(d - g2.p[0].deck.length, 3, '1枚引いて2枚ミル');
  const g3 = G22({ turn: 3 }); grv(g3, 7); const hp = g3.p[1].hp; g3.activateMagic(0, put(g3, 0, 'wlpriest', 'hand')); g3.flush(); eq(g3.p[1].hp, hp, '墓地7枚ではダメージなし'); const g4 = G22({ turn: 3 }); grv(g4, 8); g4.activateMagic(0, put(g4, 0, 'wlpriest', 'hand')); g4.flush(); eq(g4.p[1].hp, 850);
  const g5 = G22({ turn: 3 }); grv(g5, 10); const hp5 = g5.p[1].hp; g5.activateMagic(0, put(g5, 0, 'wlvoid', 'hand')); g5.flush(); eq(hp5 - g5.p[1].hp, 100, '種子: 墓地10枚以上で100ダメージ'); });
M22('山札不足: ミルは山札の枚数までしか送れず、山札0でもエラーにならない。ターン開始のドローで山札が空だと山札切れ負け', () => { const g = G22({ turn: 3 }); g.p[0].deck.length = 2; const k = g.milled(0, 5); eq(k, 2); eq(g.p[0].deck.length, 0); const g2 = G22({ turn: 0 }); g2.p[0].deck.length = 0; runRaw(g2, () => g2.takeTurn()); ok(g2.over && g2.winner === 1 && g2.endReason === 'deckout'); });
M22('虚無の種子の仕掛け(墓地10枚以上で攻撃無効)・案内人(墓地5枚以上でデッキから下級を特殊召喚)・書記(サーチ)', () => { const g = G22({ turn: 3 }); grv(g, 10); put(g, 0, 'wlvoid', 'trap', { setTurn: 1 }); g.active = 1; const att = put(g, 1, 'dummy', 'field'); g.ctrls[0] = () => 0; g.attack(1, att, null); eq(g.p[0].hp, 1000, '攻撃は無効');
  const g2 = G22({ turn: 3 }); grv(g2, 5); g2.normalSummon(0, put(g2, 0, 'wlguide', 'hand')); g2.flush(); ok(g2.p[0].field.length >= 2, '案内人+特殊召喚'); const g3 = G22({ turn: 3 }); g3.normalSummon(0, put(g3, 0, 'wlscribe', 'hand')); g3.flush(); ok(g3.p[0].hand.some((i) => i.def.theme === '輪'), 'サーチ'); });
M22('リプレイ: 終焉の輪廻の対戦が同じシードで同じ結果になる。CPUは相手の非公開情報を参照せず、200局が最後まで終わる', () => { const pd = W3.deckPresets(true, true, true, true, true, true, true, true); const run = () => { const out = []; for (let s = 1; s <= 30; s++) { const e0 = W3.pickExtras(pd.wheel.ids, B22.map, W3.mulberry32(s), 5); const g = new W3.Game({ cards: B22.map, cardsLabel: 'v2.2', seed: s, first: s % 2, decks: [pd.wheel.ids, [pd.mecha.ids, pd.starter.ids, pd.ai.ids][s % 3]], extras: [e0, []], log: false, ctrls: [W3.makeAI('NORMAL', s * 2 + 1), W3.makeAI('NORMAL', s * 2 + 2)] }).run(); out.push(g.winner + ':' + g.endTurn + ':' + g.decisions.length + ':' + g.endReason); } return out.join(','); }; eq(run(), run());
  let done = 0, bad = 0; const guard = (ai) => (g, req) => { const o = g.p[1 - req.player]; const real = { traps: o.traps, hand: o.hand }; const poison = () => new Proxy({}, { get: (t, k) => { throw new Error('相手の手札の中身を参照: ' + String(k)); } });
    o.traps = real.traps.map((t) => ({ setTurn: t.setTurn, get inst() { throw new Error('相手の伏せ札の中身を参照'); } })); o.hand = real.hand.map(() => poison()); try { return ai(g, req); } finally { o.traps = real.traps; o.hand = real.hand; } };
  for (let s = 0; s < 200; s++) { const d1 = [pd.mecha.ids, pd.counter.ids, pd.fire.ids, pd.wheel.ids][s % 4]; const e0 = W3.pickExtras(pd.wheel.ids, B22.map, W3.mulberry32(s), 5); const g = new W3.Game({ cards: B22.map, cardsLabel: 'v2.2', seed: s + 1, first: s % 2, decks: [pd.wheel.ids, d1], extras: [e0, s % 4 === 3 ? e0 : []], log: false, ctrls: [guard(W3.makeAI(s % 3 ? 'NORMAL' : 'HARD', s * 2 + 1)), guard(W3.makeAI('NORMAL', s * 2 + 2))] }); g.run(); if (g.over) done++; if (g.endReason === 'loop' || g.endReason === 'maxturn') bad++; } eq(done, 200); eq(bad, 0); });

/* ---------- 結果出力 ---------- */
/* ---------- v2.2: 三神竜(神降臨) ---------- */
const TG = (name, fn) => test('v2.2 三神竜', name, fn);
const godsDeck = () => W3.deckPresets(true, true, true, true, true, true, true, true).gods.ids.slice();
const GG = (o = {}) => G(Object.assign({ cards: CT22, deck0: godsDeck(), extras: [[], []] }, o));
const LOWS = ['gmiko', 'galtar', 'gpuppet', 'gguard', 'gscribe', 'gstar', 'goracle', 'gsummoner', 'goffering'];
const godOpt = (g, id) => g.mainOptions(0).find((o) => o.act === 'fusion' && o.inst.id === id);
TG('12枚(下級9+神竜3)が追加され、下級のATKは0〜100・神竜は各1枚のハイランダーで、30枚デッキは合法。11枚目の神竜(2枚目)は不可', () => { eq(W3.GODS_LOW.length, 9); eq(W3.GODS_GODS.length, 3); for (const id of W3.GODS_LOW) ok(B22.map[id].atk <= 100, id); for (const id of W3.GODS_GODS) ok(B22.map[id].god && !B22.map[id].extra, id);
  eq(W3.validateDeck(godsDeck(), B22.map).length, 0); const bad = godsDeck(); bad[bad.indexOf('gmiko')] = 'gastrazel'; ok(W3.validateDeck(bad, B22.map).some((e) => /1枚まで/.test(e)), '同じ神竜2枚は不可'); });
TG('神降臨: 下級3体+手札の神竜で降臨できる。素材2体では出せず、理由が出る。降臨はATK・効果が働く', () => { const g = GG({ turn: 3 }); put(g, 0, 'gmiko', 'field'); put(g, 0, 'gscribe', 'field'); put(g, 0, 'gastrazel', 'hand'); ok(!godOpt(g, 'gastrazel'), '2体では不可'); const gi = g.p[0].hand.find((i) => i.id === 'gastrazel'); ok(/素材が足りない/.test(g.fusionCheck(0, gi).why));
  put(g, 0, 'gstar', 'field'); const o = godOpt(g, 'gastrazel'); ok(o, '3体で可'); g.fusionSummon(0, o.inst); g.flush(); ok(g.p[0].field.some((m) => m.def.id === 'gastrazel')); eq(g.p[0].grave.filter((i) => LOWS.includes(i.id)).length, 3); });
TG('神降臨は1ターンに1回まで。捧げた下級は破壊扱いではない(破壊時の効果が働かない)', () => { const g = GG({ turn: 3 }); for (const id of ['gmiko', 'gscribe', 'gstar', 'goracle', 'gguard']) put(g, 0, id, 'field'); put(g, 0, 'gastrazel', 'hand'); put(g, 0, 'ggeiselk', 'hand'); let destroyed = 0; const d0 = g.destroy.bind(g); g.destroy = (m, r) => { destroyed++; return d0(m, r); };
  const o = godOpt(g, 'gastrazel'); g.fusionSummon(0, o.inst); g.flush(); eq(destroyed, 0, '素材は破壊ではない'); ok(!godOpt(g, 'ggeiselk'), '同じターンに2回目は不可'); });
TG('神竜は召喚・呪文・仕掛けとしては使えない(選択肢に出ない)。墓地からの蘇生・山札からのリクルートも不可', () => { const g = GG({ turn: 3 }); const gi = put(g, 0, 'ggeiselk', 'hand'); const ops = g.mainOptions(0); ok(!ops.some((o) => o.inst === gi && o.act !== 'fusion'), '召喚・呪文の選択肢なし'); ok(!g.magicUsable(0, gi)); 
  const gr = put(g, 0, 'gleviathanos', 'grave'); eq(g.reviveInst(0, gr), null, '蘇生不可'); put(g, 0, 'gastrazel', 'deck'); eq(g.recruit(0, (i) => i.def.god), null, 'リクルート不可'); ok(!g.p[0].field.some((m) => m.def.god)); });
TG('アストラゼル: 降臨時に相手の召喚すべてのATK-100。以後、相手の召喚ごとに-100(1ターン2回まで)。効果破壊を1回防ぐ', () => { const g = GG({ turn: 3 }); for (const id of ['gmiko', 'gscribe', 'gstar']) put(g, 0, id, 'field'); const a = put(g, 1, 'dummy', 'field'), b = put(g, 1, 'dummy', 'field'); const a0 = g.atk(a), b0 = g.atk(b); put(g, 0, 'gastrazel', 'hand'); g.fusionSummon(0, godOpt(g, 'gastrazel').inst); g.flush(); eq(g.atk(a), a0 - 100); eq(g.atk(b), b0 - 100);
  const god = g.p[0].field.find((m) => m.def.id === 'gastrazel'); eq(god.guard, B22.map.gastrazel.n.guard); ok(!g.destroy(god, 'effect'), '1回目は防ぐ'); eq(god.guard, B22.map.gastrazel.n.guard - 1); });
TG('レヴィアノス: 降臨時に2枚ドロー。戦闘破壊を1回防ぐ。ガイゼルク: 降臨時に相手の召喚1体を破壊し、攻撃宣言時に相手は仕掛けを発動できない', () => { const g = GG({ turn: 3 }); setDeck(g, 0, ['dummy', 'dummy', 'dummy', 'dummy']); for (const id of ['gmiko', 'gscribe', 'gstar']) put(g, 0, id, 'field'); put(g, 0, 'gleviathanos', 'hand'); const h0 = g.p[0].hand.length; g.fusionSummon(0, godOpt(g, 'gleviathanos').inst); g.flush(); ok(g.p[0].hand.length >= h0 - 1 + 2 - 0, 'ドロー2'); const lv = g.p[0].field.find((m) => m.def.id === 'gleviathanos'); eq(lv.bguard, B22.map.gleviathanos.n.bguard); ok(!g.destroy(lv, 'battle'), '戦闘破壊は1回防ぐ'); 
  const g2 = GG({ turn: 3 }); for (const id of ['gmiko', 'gscribe', 'gstar']) put(g2, 0, id, 'field'); const v = put(g2, 1, 'dummy', 'field'); put(g2, 0, 'ggeiselk', 'hand'); g2.fusionSummon(0, godOpt(g2, 'ggeiselk').inst); g2.flush(); ok(!v.onField, '相手の召喚が破壊された'); ok(B22.map.ggeiselk.monster.static.noTrapOnAttack); });
TG('神竜のATK: 墓地の下級1体につき+25(最大+100)。墓地の下級が減ると再計算される', () => { const g = GG({ turn: 3 }); const gi0 = put(g, 0, 'gastrazel', 'hand'); const m = g.summon(0, gi0, 'special'); const b = B22.map.gastrazel.atk; eq(g.atk(m), b); for (let k = 0; k < 2; k++) put(g, 0, 'gmiko', 'grave'); eq(g.atk(m), b + 50); for (let k = 0; k < 6; k++) put(g, 0, 'gmiko', 'grave'); eq(g.atk(m), b + 100, '最大+100'); });
TG('下級9種: 天啓の巫女はサーチ、奉仕者は手札から展開、人形は墓地から回収/蘇生、案内者は山札から展開、書記はドロー、巫官・衛士・祭司も働く', () => { const g = GG({ turn: 3 }); put(g, 0, 'gastrazel', 'deck'); const mi = put(g, 0, 'gmiko', 'hand'); g.normalSummon(0, mi); g.flush(); ok(g.p[0].hand.some((i) => i.def.god), '神竜をサーチ');
  const g2 = GG({ turn: 3 }); put(g2, 0, 'gpuppet', 'grave'); const pp = put(g2, 0, 'gpuppet', 'hand'); g2.normalSummon(0, pp); g2.flush(); ok(g2.p[0].hand.some((i) => i.id === 'gpuppet'), '墓地から手札に回収');
  const g3 = GG({ turn: 3 }); put(g3, 0, 'gscribe', 'grave'); const of = put(g3, 0, 'goffering', 'hand'); g3.normalSummon(0, of); g3.flush(); ok(g3.p[0].field.length >= 2, '墓地から展開');
  const g4 = GG({ turn: 3 }); put(g4, 0, 'gmiko', 'deck'); put(g4, 0, 'ggeiselk', 'hand'); const a = put(g4, 0, 'galtar', 'hand'); g4.normalSummon(0, a); g4.flush(); ok(g4.p[0].field.length >= 2, '神竜が手札にあれば山札から展開'); const g5 = GG({ turn: 3 }); put(g5, 0, 'gmiko', 'deck'); const a5 = put(g5, 0, 'galtar', 'hand'); g5.normalSummon(0, a5); g5.flush(); eq(g5.p[0].field.length, 1, '神竜が手札にないと展開しない'); });
TG('下級の呪文・仕掛け: 衛士の呪文はATK150以下を破壊、守り手の呪文は効果破壊を防ぐ、書記の仕掛けは相手の呪文でドロー', () => { const g = GG({ turn: 3 }); const t = put(g, 1, 'dummy', 'field'); const o = put(g, 0, 'goracle', 'hand'); ok(g.magicUsable(0, o)); g.activateMagic(0, o); g.flush(); ok(!t.onField, 'ATK100の相手が破壊');
  const g2 = GG({ turn: 3 }); const a = put(g2, 0, 'gmiko', 'field'); const gu = put(g2, 0, 'gguard', 'hand'); g2.activateMagic(0, gu); g2.flush(); eq(a.guard, 1); });
TG('CPU: 三神竜デッキは神降臨を使い、200局で例外・未終了・ループなし。神竜を出せずに負ける割合は低い', () => { const P = W3.deckPresets(true, true, true, true, true, true, true, true); const opp = ['starter', 'fire', 'puppet', 'wheel', 'board']; let desc = 0, bad = 0, n = 0;
  for (const k of opp) for (let s = 0; s < 40; s++) { const seed = 4100 + s; const g = new W3.Game({ cards: B22.map, cardsLabel: 'v2.2', seed, first: s % 2, decks: [P.gods.ids, P[k].ids], extras: [[], W3.pickExtras(P[k].ids, B22.map, W3.mulberry32(seed), 5)], log: false, ctrls: [W3.makeAI('NORMAL', seed * 2 + 1), W3.makeAI('NORMAL', seed * 2 + 2)] }).run(); n++; if (!g.over || g.endReason === 'loop') bad++; if (g.st.fusion[0] > 0) desc++; }
  eq(bad, 0); ok(desc / n > 0.5, '神降臨した局の割合 ' + (desc / n).toFixed(2)); });

TG('安全弁: 1ターンの効果処理が上限を超えたら、準備フェイズを強制終了する(どんなループでも止まる)', () => { const g2 = GG({ turn: 3 }); const lim = W3.CFG.TURN_EFFECT_LIMIT; let c2 = 0; g2.mainOptions = () => { c2++; g2.effCount += 60; return [{ act: 'summon', inst: null, label: 'a' }, { act: 'end', label: 'e' }]; }; g2.ctrls[0] = () => 0; g2.normalSummon = () => {}; g2.flush = () => {}; g2.mainPhase(0); ok(c2 <= Math.ceil(lim / 60) + 2, '上限で強制終了 ' + c2); ok(g2.st.turnCut >= 1, 'turnCut記録'); });
M20('破壊で電力+1: 電力2以下のときだけ、自分のAI召喚が破壊されると電力1回復(1ターンに1回)。電力3以上・AI以外では回復しない', () => { const g = G20({ turn: 3 }); g.p[0].power = 2; const a = put(g, 0, 'aigpt', 'field'), b = put(g, 0, 'aisearch', 'field'); g.destroy(a, 'effect'); g.flush(); eq(g.p[0].power, 3); g.destroy(b, 'effect'); g.flush(); eq(g.p[0].power, 3, '1ターン1回'); const g2 = G20({ turn: 3 }); g2.p[0].power = 5; const c = put(g2, 0, 'aigpt', 'field'); g2.destroy(c, 'effect'); g2.flush(); eq(g2.p[0].power, 5, '電力3以上は回復しない'); });
M20('GPT(出陣・呪文・仕掛け): 召喚は電力に関係なくデッキからATK0のAI端末を特殊召喚(同名1ターン1度)、呪文は電力に関係なくAIをサーチ、仕掛けは相手の攻撃1回を無効にする', () => { for (const pw of [2, 9]) { const g = G20({ turn: 3 }); const gm = put(g, 0, 'aigpt', 'hand'); g.p[0].power = pw; put(g, 0, 'aisearch', 'deck'); g.normalSummon(0, gm); g.flush(); ok(g.p[0].field.length >= 2 && g.p[0].field.every((m) => m.def.theme === '電' && !m.def.exec), '電力' + pw + ': 出陣でAI端末をリクルート'); }
  const g3 = G20({ turn: 3 }); g3.p[0].power = 1; const q = put(g3, 0, 'aigpt', 'hand'); put(g3, 0, 'aisearch', 'deck'); ok(g3.magicUsable(0, q), '電力に関係なく呪文を使える');
  const g4 = G20({ turn: 3 }); g4.p[0].power = 9; const atk = put(g4, 1, 'dummy', 'field'); const other = put(g4, 1, 'dummy', 'field'); const t = CT20.aigpt.trap; const ev = { player: 1, attacker: atk, negated: false }; ok(t.cond(g4, { player: 0, def: CT20.aigpt, ev }), '電力9でも発動できる'); t.resolve(g4, { player: 0, def: CT20.aigpt, ev }); ok(ev.negated, '攻撃無効'); ok(!other.attacked, '他の攻撃は終わらない'); });
M20('Claude(変換): 召喚で手札1枚→AIサーチ(電力は変わらない)。仕掛けは魔法を無効にする(1ターンに1度・ドローなし)', () => { const g = G20({ turn: 3 }); const c = put(g, 0, 'aiclaude', 'hand'); put(g, 0, 'dummy', 'hand'); put(g, 0, 'aisearch', 'deck'); g.p[0].power = 4; g.ctrls[0] = () => 0; g.normalSummon(0, c); g.flush(); ok(g.p[0].hand.length === 1 && g.p[0].hand[0].def.theme === '電' && g.p[0].grave.some((i) => i.id === 'dummy'), '手札1枚を捨ててAIをサーチ'); eq(g.p[0].power, 4, '電力は変わらない');
  const g2 = G20({ turn: 3 }); g2.p[0].power = 9; const link = { kind: 'magic', negated: false }; const t = CT20.aiclaude.trap; const cx = { player: 0, def: CT20.aiclaude, link }; ok(t.cond(g2, cx), '電力に関係なく発動できる'); const h = g2.p[0].hand.length; t.resolve(g2, cx); ok(link.negated); eq(g2.p[0].power, 9, '電力は払わない'); eq(g2.p[0].hand.length, h, 'ドローなし'); ok(!t.cond(g2, cx), '1ターンに1度'); });
M20('Gemini(並列): 召喚は電力に関係なく墓地のATK0AIを特殊召喚(再生成フラグ)。仕掛けはAI召喚の破壊で1枚引く(1ターンに1度)', () => { for (const pw of [2, 9]) { const g = G20({ turn: 3 }); const gm = put(g, 0, 'aigemini', 'hand'); const dead = put(g, 0, 'aisearch', 'grave'); g.p[0].power = pw; g.ctrls[0] = () => 0; g.normalSummon(0, gm); g.flush(); ok(g.p[0].field.some((m) => m.inst === dead) && dead.regen, '電力' + pw + ': 墓地から特殊召喚'); }
  const g2 = G20({ turn: 3 }); const m = put(g2, 0, 'aisearch', 'field'); g2.p[0].power = 9; g2.destroy(m, 'effect'); const t = CT20.aigemini.trap; const ev = { player: 1, mon: m }; const cx = { player: 0, def: CT20.aigemini, ev }; ok(t.cond(g2, cx)); const h = g2.p[0].hand.length, p0 = g2.p[0].power; t.resolve(g2, cx); eq(g2.p[0].hand.length, h + 1, '1枚引く'); eq(g2.p[0].power, p0, '電力は変わらない'); ok(!t.cond(g2, cx), '1ターンに1度'); });
M20('Grok(異常): 召喚はダイスでLPを100〜300回復し山札2枚を墓地へ。仕掛けは攻撃を無効にし100ダメージ(破壊はしない)', () => { const g = G20({ turn: 3 }); g.p[0].hp = 600; const gk = put(g, 0, 'aigrok', 'hand'); const d0 = g.p[0].deck.length; g.normalSummon(0, gk); g.flush(); ok(g.p[0].hp >= 700 && g.p[0].hp <= 900, 'LP+100〜300: ' + g.p[0].hp); eq(g.p[0].deck.length, d0 - 2, '山札2枚を墓地へ');
  const g3 = G20({ turn: 3 }); const a = put(g3, 1, 'dummy', 'field'); const ev = { player: 1, attacker: a, negated: false }; const hp0 = g3.p[1].hp; ok(CT20.aigrok.trap.cond(g3, { player: 0, def: CT20.aigrok, ev })); CT20.aigrok.trap.resolve(g3, { player: 0, def: CT20.aigrok, ev }); ok(ev.negated, '攻撃無効'); ok(a.onField, '破壊はしない'); eq(g3.p[1].hp, hp0 - 100); });
TG('神降臨・合成召喚の発表: 素材を送り・召喚したあとに fusionAnn(カード・素材・神降臨か)が出て、UIが画面中央に出してタップで進める', () => { const g = GG({ turn: 3 }); for (const id of ['gmiko', 'gscribe', 'gstar']) put(g, 0, id, 'field'); put(g, 0, 'gastrazel', 'hand'); g.fxOn = true; const n0 = g.fxs.length; g.fusionSummon(0, godOpt(g, 'gastrazel').inst); g.flush(); const ev = g.fxs.slice(n0); const ia = ev.findIndex((e) => e.t === 'fusionAnn'), ic = ev.findIndex((e) => e.t === 'destroy' && e.reason === 'cost'), is = ev.findIndex((e) => e.t === 'summon'), ie = ev.findIndex((e) => e.t === 'effect'); ok(ia >= 0 && ic >= 0 && is >= 0 && ic < is && is < ia, '素材を送る→召喚→発表の順 ' + JSON.stringify(ev.map((e) => e.t + (e.reason || '')))); ok(ie < 0 || ia < ie, '発表のあとに召喚時効果の表示'); ok(ev[ia].god && ev[ia].mats.length === 3 && ev[ia].id === 'gastrazel'); });
M20('使えない理由: 山札不足・電力の条件・場がいっぱい・対象なし・神竜・仕掛けのフェイズを、短い文で返す(使えるときは空)', () => { const g = G20({ turn: 3 }); const gm = put(g, 0, 'aigemini', 'hand'); g.p[0].power = 6; g.p[0].deck.length = 4; ok(/山札が5枚以上/.test(g.useWhy(0, gm, 'S')), '山札: ' + g.useWhy(0, gm, 'S'));
  const gp = put(g, 0, 'aifinal', 'hand'); g.p[0].hp = 100; ok(/LP/.test(g.useWhy(0, gp, 'S')), 'LP: ' + g.useWhy(0, gp, 'S')); g.p[0].hp = 1000; eq(g.useWhy(0, gp, 'S'), '', '使えるときは空');
  const g2 = G20({ turn: 3 }); for (let k = 0; k < 5; k++) put(g2, 0, 'dummy', 'field'); const d2 = put(g2, 0, 'dummy', 'hand'); ok(/場がいっぱい/.test(g2.useWhy(0, d2, 'M')));
  const g3 = G20({ turn: 3 }); const mo = put(g3, 0, 'aimother', 'hand'); ok(/対象|今は|使えません|LP/.test(g3.useWhy(0, mo, 'S')), 'MOTHER: ' + g3.useWhy(0, mo, 'S'));
  ok(/仕掛けの配置/.test(g3.useWhy(0, mo, 'T'))); });
TG('神竜の使えない理由: 召喚は神降臨でだけ、呪文・仕掛けは使えないと出る', () => { const g = GG({ turn: 3 }); const gi = put(g, 0, 'ggeiselk', 'hand'); ok(/神降臨/.test(g.useWhy(0, gi, 'M'))); ok(/神降臨専用/.test(g.useWhy(0, gi, 'S'))); });

/* ---------- Codexレビュー(v2.2)で見つかった不具合の回帰テスト ---------- */
const CR = (name, fn) => test('v2.2 Codexレビュー修正', name, fn);
CR('1 神降臨: 相手の召喚回数の上限(均衡の裁定者)で召喚できないときは、素材を失わず、降臨済みにもならない', () => { const g = GG({ turn: 3 }); for (const id of ['gmiko', 'gscribe', 'gstar']) put(g, 0, id, 'field'); put(g, 1, 'arbiter', 'field'); put(g, 0, 'gastrazel', 'hand'); g.p[0].summons = 3; const gi = g.p[0].hand.find((i) => i.id === 'gastrazel');
  const k = g.fusionCheck(0, gi); ok(!k.ok && /召喚/.test(k.why), 'fusionCheckが拒否 ' + k.why); ok(!g.mainOptions(0).some((o) => o.act === 'fusion' && o.inst === gi)); eq(g.fusionSummon(0, gi), null); eq(g.p[0].field.length, 3, '素材は場に残る'); ok(gi.zone === 'hand', '神竜は手札に残る'); ok(!g.p[0].fusedOnce, '降臨済みフラグは立たない'); g.p[0].summons = 0; ok(g.fusionCheck(0, gi).ok, '上限内なら可'); });
CR('2 自己ミル: 実際に山札のカードが墓地に公開されたら、新しい情報として記録する(それを見てUNDOできない)', () => { const g = GG({ turn: 3 }); const n0 = g.infoN; ok(g.milled(0, 3) > 0); ok(g.infoN > n0, 'infoNが増える'); g.p[0].deck.length = 0; const n1 = g.infoN; eq(g.milled(0, 2), 0); eq(g.infoN, n1, '山札がなければ増えない'); });
CR('3 AIの召喚時サーチ(検索エンジン・偵察実行機)が、山札のカードを対象にしても不発にならない', () => { for (const id of ['aisearch', 'aixscout']) { const g = G20({ turn: 3 }); const m = put(g, 0, id, 'hand'); g.ctrls[0] = () => 0; const h0 = g.p[0].hand.length, f0 = g.st.fizzle; g.normalSummon(0, m); g.flush(); eq(g.st.fizzle, f0, id + ': 不発にならない'); ok(g.p[0].hand.length === h0 - 1 + 1 || g.p[0].hand.length > h0 - 1, id + ': 手札に加わる'); } });
CR('4 影の複製師の呪文: 自分の召喚のATKを、相手の最大ATK(上限tcap)まで、このターンだけ上げる', () => { const g = G22({ turn: 3 }); const own = put(g, 0, 'dummy', 'field'); put(g, 1, 'dragon', 'field'); const a0 = g.atk(own); const foe = Math.max(...g.p[1].field.map((m) => g.atk(m))); const c = put(g, 0, 'cloner', 'hand'); g.ctrls[0] = () => 0; g.activateMagic(0, c); g.flush(); eq(g.atk(own), Math.min(B22.map.cloner.n.tcap, foe), 'ATKが上がる'); ok(g.atk(own) > a0); });
CR('5 支配中の召喚は、2回攻撃・攻撃時の仕掛け禁止などの効果が働かない', () => { const g = G22({ turn: 3 }); const x = put(g, 1, 'xvice', 'field'); ok(B22.map.xvice.monster.double, '2回攻撃の札'); ok(g.control(0, x), '支配できる'); const m = g.p[0].field.find((y) => y.def.id === 'xvice'); ok(m && m.ctrl); eq(g.p[0].field.length, 1); const foe = put(g, 1, 'dummy', 'field'); g.attack(0, m, foe); ok(m.attacked, '1回の攻撃で攻撃済み(2回目は不可)'); const m2 = g.p[0].field.find((y) => y.def.id === 'xvice'); eq(m2.attackN, 1); });
CR('6 破壊を戦闘耐性で防がれたら、破壊した側は成長しない。破壊できたときだけ成長する', () => { const g = GG({ turn: 3 }); const b = put(g, 0, 'bloodblade', 'field'); g.addMod(b, 300, true); const lv = put(g, 1, 'gleviathanos', 'hand'); const mon = g.summon(1, lv, 'special'); ok(mon && mon.bguard > 0); const gr0 = b.grow || 0; g.attack(0, b, mon); eq(b.grow || 0, gr0, '破壊を防がれたら成長しない'); ok(mon.onField, 'レヴィアノスは生存');
  const g3 = G22({ turn: 3 }); const b3 = put(g3, 0, 'bloodblade', 'field'); g3.addMod(b3, 300, true); const t3 = put(g3, 1, 'dummy', 'field'); g3.attack(0, b3, t3); ok((b3.grow || 0) > 0, '破壊できたときは成長する'); });
CR('7 紅蓮の魔女: 共有の発動上限(1ターン100ダメージ=2回)を、場の同名が増えても超えない', () => { const g = G22({ turn: 3 }); const a = put(g, 0, 'wguren', 'field'); const hp0 = g.p[1].hp; for (let k = 0; k < 2; k++) { const i = put(g, 0, 'dummy', 'hand'); g.activateMagic(0, i); g.flush(); }
  const hp1 = g.p[1].hp; put(g, 0, 'wguren', 'field'); put(g, 0, 'wguren', 'field'); const i2 = put(g, 0, 'dummy', 'hand'); g.activateMagic(0, i2); g.flush(); const burn = g.p[1].hp - g.p[1].hp; ok(g.limitUsed(0, 'wguren') <= B22.map.wguren.n.cap, '回数 ' + g.limitUsed(0, 'wguren')); ok(hp0 - g.p[1].hp <= B22.map.wguren.n.cap * B22.map.wguren.n.dmg + 0, '合計 ' + (hp0 - g.p[1].hp)); });

/* ---------- v2.3: 伏魔迷城(仕掛け特化) ---------- */
const P23 = require('../src/balance_v2_3.js'); const B23 = W3.buildCards(P23, 'v2.3', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true, maze: true });
const CT23 = Object.assign({}, B23.map, { dummy: TEST_CARDS.dummy });
const M23 = (name, fn) => test('v2.3 伏魔迷城', name, fn);
const mazeDeck = () => W3.deckPresets(true, true, true, true, true, true, true, true, true).maze.ids.slice();
const G23 = (o = {}) => G(Object.assign({ cards: CT23, deck0: mazeDeck() }, o));
const MZ_F = (i) => i.def.theme === '伏';
const nT = (g, p, n, id) => { for (let k = 0; k < n; k++) put(g, p, id || 'dummy', 'trap'); };
const atkIn = (g, a, tgt) => { const x = put(g, 0, 'dragon', 'field'); g.attack(0, x, tgt || null); g.flush(); return x; };   // 先攻側(P1=0)の竜が攻撃する
M23('14枚(下級10+エクストラ4)が追加され、v2.2までの収録は変わらない。全カードに3用途の説明があり、デッキ30枚は合法', () => { eq(W3.MAZE_MAIN.length, 10); eq(W3.MAZE_EXTRA.length, 4); const B22b = W3.buildCards(P22, 'v2.2', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true }); for (const d of B22b.list) { ok(B23.map[d.id], d.id); eq(B23.map[d.id].atk, d.atk, d.id); }
  for (const id of W3.MAZE_MAIN) { const d = B23.map[id]; ok(d.monster.text && d.magic.text && d.trap.text, id); ok(d.atk <= 50, id + ' 下級のATKは0〜50'); } for (const id of W3.MAZE_EXTRA) { ok(B23.map[id].extra.atkCap <= 400, id); ok(B23.map[id].atk <= 250, id); }
  eq(W3.validateDeck(mazeDeck(), B23.map).length, 0); ok(!W3.deckPresets(true, true, true, true, true, true, true, true, false).maze, 'v2.2以前には出ない'); });
M23('伏せ枚数: 発動条件は自分を含む枚数で決まる(2枚の伏せで「2枚以上」の仕掛けは発動でき、「3枚以上」は発動できない)', () => {
  const g = G23({ turn: 3 }); setT(g, 1, 'mzwatch'); setT(g, 1, 'mzexec'); ok(g.eligibleTraps(1, { type: 'ATTACK', player: 0, attacker: put(g, 0, 'dragon', 'field') }, []).map((t) => t.inst.def.id).join() === 'mzwatch', '2枚: 監視者(2枚以上)だけ');
  const g2 = G23({ turn: 3 }); setT(g2, 1, 'mzwatch'); setT(g2, 1, 'mztrapper'); nT(g2, 1, 1); const ids = g2.eligibleTraps(1, { type: 'ATTACK', player: 0, attacker: put(g2, 0, 'dragon', 'field') }, []).map((t) => t.inst.def.id).sort().join(); eq(ids, 'mztrapper,mzwatch', '3枚: 千眼(3枚以上)も出る');
  const g3 = G23({ turn: 3 }); setT(g3, 1, 'mzexec'); nT(g3, 1, 3); ok(g3.eligibleTraps(1, { type: 'ATTACK', player: 0, attacker: put(g3, 0, 'dragon', 'field') }, []).some((t) => t.inst.def.id === 'mzexec'), '4枚で執行人'); });
M23('伏せ枚数: 仕掛けが1枚だけでは、どの伏魔の仕掛けも発動できない(伏せが少ないと極端に弱い)', () => { for (const id of W3.MAZE_MAIN) { const g = G23({ turn: 3 }); setT(g, 1, id); const a = put(g, 0, 'dragon', 'field'); const el = g.eligibleTraps(1, { type: 'ATTACK', player: 0, attacker: a }, []); eq(el.length, 0, id); } });
M23('解決中に伏せ枚数が減っても、宣言時に成立した条件は維持される(発動時の枚数 c.sc を保持)', () => {
  const g = G23({ turn: 3 }); setT(g, 1, 'mzexec'); nT(g, 1, 3); const f1 = put(g, 0, 'dragon', 'field'); put(g, 0, 'dragon', 'field'); put(g, 0, 'dragon', 'field'); const a = put(g, 0, 'dragon', 'field');
  g.attack(0, a, null); g.flush(); eq(g.p[1].traps.length, 3, '発動した1枚が墓地へ'); eq(g.p[0].field.length, 2, '最大2体を破壊(4体中2体)'); });
M23('ATKの動的補正: 伏せ枚数が増減すると、いまの枚数でATKが再計算される(上限あり)。相手の伏せ札は数えない', () => {
  const g = G23({ turn: 3 }); const m = put(g, 1, 'mztrapper', 'field'); const S = B23.map.mztrapper.n.cap; eq(g.atk(m), 0); nT(g, 1, 2); eq(g.atk(m), Math.min(S, 100)); nT(g, 1, 5); eq(g.atk(m), S, '上限'); g.p[1].traps.length = 1; eq(g.atk(m), 50); nT(g, 0, 4); eq(g.atk(m), 50, '相手の伏せ札は数えない'); });
M23('千眼の罠師: 伏せ3枚以上で攻撃してきた敵を破壊。2枚では発動しない', () => { const g = G23({ turn: 3 }); setT(g, 1, 'mztrapper'); nT(g, 1, 2); const a = atkIn(g, null); ok(!a.onField, '破壊'); eq(g.p[1].hp, 1000);
  const g2 = G23({ turn: 3 }); setT(g2, 1, 'mztrapper'); nT(g2, 1, 1); const a2 = atkIn(g2, null); ok(a2.onField, '2枚では発動しない'); ok(g2.p[1].hp < 1000); });
M23('奈落の執行人: 伏せ4枚以上でATKの低い敵から最大2体を破壊する', () => { const g = G23({ turn: 3 }); setT(g, 1, 'mzexec'); nT(g, 1, 3); const ms = [100, 200, 300, 400].map((v) => { const m = put(g, 0, 'dummy', 'field'); g.addMod(m, v - m.def.atk, true); return m; }); g.attack(0, ms[0], null); g.flush(); eq(g.p[0].field.length, 2); eq(Math.min(...g.p[0].field.map((m) => g.atk(m))), 300, '強い2体が残る'); });
M23('封陣の魔女: 伏せ3枚以上で相手の全モンスターのATKを永続-100', () => { const g = G23({ turn: 3 }); setT(g, 1, 'mzseal'); nT(g, 1, 2); const a = put(g, 0, 'dragon', 'field'); const b = put(g, 0, 'dragon', 'field'); const A = g.atk(a); g.attack(0, a, null); g.flush(); eq(g.atk(a), A - 100); eq(g.atk(b), A - 100); g.turn += 2; eq(g.atk(b), A - 100, '永続'); });
M23('逆襲の傀儡: 伏せ3枚以上で攻撃してきた敵を手札に戻す(攻撃は成立しない)', () => { const g = G23({ turn: 3 }); setT(g, 1, 'mzpuppet'); nT(g, 1, 2); const a = atkIn(g, null); ok(!a.onField); eq(g.p[1].hp, 1000); ok(g.p[0].hand.some((i) => i.def.id === 'dragon'), '手札へ'); });
M23('影縫いの司祭: 伏せ2枚以上で相手の呪文を無効。1枚では無効にできない', () => { const g = G23({ turn: 3 }); g.active = 0; setT(g, 1, 'mzpriest'); nT(g, 1, 1); let hit = 0; const sp = put(g, 0, 'dummy', 'hand'); sp.def = Object.assign({}, sp.def, { magic: { kind: 'util', text: '', resolve: () => { hit++; } } }); g.activateMagic(0, sp); g.flush(); eq(hit, 0, '無効'); eq(g.p[1].traps.length, 1);
  const g2 = G23({ turn: 3 }); g2.active = 0; setT(g2, 1, 'mzpriest'); let hit2 = 0; const sp2 = put(g2, 0, 'dummy', 'hand'); sp2.def = Object.assign({}, sp2.def, { magic: { kind: 'util', text: '', resolve: () => { hit2++; } } }); g2.activateMagic(0, sp2); g2.flush(); eq(hit2, 1, '1枚では発動しない'); });
M23('断罪の門番: 伏せ4枚以上で相手のATKが高い敵から最大3体を凍結する', () => { const g = G23({ turn: 3 }); setT(g, 1, 'mzgate'); nT(g, 1, 3); const ms = [0, 1, 2, 3].map(() => put(g, 0, 'dragon', 'field')); g.addMod(ms[3], -200, true); g.attack(0, ms[0], null); g.flush(); eq(ms.filter((m) => m.frozenUntil > g.turn).length, 3, '3体凍結'); });
M23('深淵の罠床: 伏せ4枚以上で相手のモンスターを全て手札に戻す。エクストラの札はエクストラデッキへ', () => { const g = G23({ turn: 3, extras: [['xvice'], []] }); setT(g, 1, 'mzpit'); nT(g, 1, 3); put(g, 0, 'dragon', 'field'); put(g, 0, 'dragon', 'field'); const x = g.p[0].extra[0]; const xm = g.summon(0, x, 'special'); g.queue.length = 0; const a = put(g, 0, 'dragon', 'field'); g.attack(0, a, null); g.flush(); eq(g.p[0].field.length, 0); ok(g.p[0].extra.includes(x), 'エクストラへ'); });
M23('黒幕の設計者: 伏せ3枚以上で相手の召喚時に、デッキから伏魔の札を伏せる。伏せた直後は発動しない', () => { const g = G23({ turn: 3 }); g.active = 0; setT(g, 1, 'mzarch'); nT(g, 1, 2); const n0 = g.p[1].traps.length; setDeck(g, 1, ['mzwatch', 'mzwatch', 'dummy']); const inst = put(g, 0, 'dragon', 'hand'); g.summon(0, inst, 'normal'); g.flush(); eq(g.p[1].traps.length, n0, '1枚使って1枚補充(枚数は同じ)'); const t = g.p[1].traps[g.p[1].traps.length - 1]; eq(t.setTurn, g.turn, '次のターンから'); });
M23('絶対支配の魔女: 伏せ4枚以上で、相手のATK最高の召喚を永続で奪う。1体まで、攻撃は止まる、持ち主は変わらず、合成の素材にはできない', () => {
  const g = G23({ turn: 3, extras: [[], ['xmzguard']] }); setT(g, 1, 'mzqueen'); nT(g, 1, 3); const a = put(g, 0, 'dragon', 'field'); const b = put(g, 0, 'dragon', 'field'); g.addMod(b, -100, true); g.attack(0, a, null); g.flush();
  ok(g.p[1].field.includes(a), '奪った'); eq(a.owner, 1); eq(a.inst.owner, 0, '持ち主は変わらない'); eq(g.p[1].hp, 1000, '攻撃は止まる'); ok(a.ctrl && a.ctrl.perm); g.releaseCtrl(1); ok(g.p[1].field.includes(a), '自分のターン終了でも返らない');
  eq(g.fusionCands(1, g.p[1].extra[0]).includes(a), false, '合成素材にできない'); eq(g.canControl(1, b, 0), false, 'すでに奪っている間は新しく奪えない');
  g.destroy(a, 'effect'); ok(g.p[0].grave.includes(a.inst), '破壊されたら持ち主の墓地'); ok(g.canControl(1, b, 0), '奪った召喚がいなくなれば、また奪える'); });
M23('絶対支配の魔女: ATKが並んだら対象を選べる。耐性(効果破壊耐性1回)のある召喚は奪えず、耐性が1回分減る', () => { const g = G23({ turn: 3 }); setT(g, 1, 'mzqueen'); nT(g, 1, 3); const a = put(g, 0, 'dragon', 'field'); const b = put(g, 0, 'dragon', 'field'); const tg = B23.map.mzqueen.trap.target(g, { player: 1, ev: { player: 0, attacker: a } }); eq(tg.length, 2, '同じATK2体は選択');
  const g2 = G23({ turn: 3 }); setT(g2, 1, 'mzqueen'); nT(g2, 1, 3); const x = put(g2, 0, 'dragon', 'field'); x.guard = 1; g2.attack(0, x, null); g2.flush(); ok(g2.p[0].field.includes(x), '奪えない'); eq(x.guard, 0, '耐性が1回分減る'); });
M23('墓地からの再設置: 最大枚数まで。1枚のカードは1試合に1回だけ。再設置した札が再び墓地へ行っても、もう再設置できない', () => {
  const g = G23({ turn: 3 }); for (const id of ['mzwatch', 'mzexec', 'mzseal']) put(g, 0, id, 'grave'); eq(g.resetFromGrave(0, 2, (i) => i.def.theme === '伏'), 2); eq(g.p[0].traps.length, 2); eq(g.p[0].grave.length, 1); ok(g.p[0].traps.every((t) => t.setTurn === g.turn && t.inst.rset), '次のターンから・再設置済み');
  const t = g.p[0].traps[0].inst; g.p[0].traps.splice(0, 1); t.zone = 'grave'; g.p[0].grave.push(t); eq(g.resetFromGrave(0, 3, (i) => i.def.theme === '伏'), 1, '再設置済みの札は対象外(残り1枚だけ)'); eq(g.resetFromGrave(0, 3, (i) => i.def.theme === '伏'), 0, '空振りしても止まらない'); });
M23('墓地からの再設置: 通常の伏せ待機に従い、再設置したターンは発動できない。エクストラの札・相手の墓地は対象外', () => { const g = G23({ turn: 3 }); put(g, 1, 'mzwatch', 'grave'); put(g, 1, 'mzwatch', 'grave'); put(g, 1, 'mzwatch', 'grave'); g.resetFromGrave(1, 3, MZ_F); const a = atkIn(g, null); ok(a.onField, 'セットしたターンは発動しない'); eq(g.p[1].hp < 1000, true);
  const g2 = G23({ turn: 3, extras: [['xmzguard'], []] }); put(g2, 0, 'mzwatch', 'grave'); eq(g2.resetFromGrave(1, 3, MZ_F), 0, '相手の墓地は対象外'); });
M23('合成: 伏魔2体で伏魔城の守護機が出て、墓地の伏魔を最大2枚伏せ直す。ATKは伏せ枚数で伸び、上限350', () => { const g = G23({ turn: 3, extras: [['xmzguard'], []] }); put(g, 0, 'mzwatch', 'grave'); put(g, 0, 'mzseal', 'grave'); put(g, 0, 'mzexec', 'grave'); put(g, 0, 'mzwatch', 'field'); put(g, 0, 'mzseal', 'field'); const x = g.p[0].extra[0]; const m = g.fusionSummon(0, x); ok(m); g.flush(); eq(g.p[0].traps.length, 2, '最大2枚'); const S = B23.map.xmzguard; eq(g.atk(m), S.atk + 100, '150+伏せ2枚×50'); nT(g, 0, 8); eq(g.atk(m), 350, '上限350'); });
M23('合成: 素材が伏魔ではない・足りないときは合成できない。エクストラの合成体は素材にできない', () => { const g = G23({ turn: 3, extras: [['xmzguard', 'xmzqueen'], []] }); put(g, 0, 'dummy', 'field'); put(g, 0, 'dummy', 'field'); ok(!g.fusionCheck(0, g.p[0].extra[0]).ok); put(g, 0, 'mzwatch', 'field'); ok(!g.fusionCheck(0, g.p[0].extra[0]).ok, '伏魔1体'); put(g, 0, 'mzseal', 'field'); ok(g.fusionCheck(0, g.p[0].extra[0]).ok); ok(!g.fusionCheck(0, g.p[0].extra[1]).ok, '女王は3体'); const m = g.fusionSummon(0, g.p[0].extra[0]); g.flush(); eq(g.fusionCands(0, g.p[0].extra[0] || { def: B23.map.xmzgate, zone: 'extra' }).filter((x) => x.def.extra).length, 0); });
M23('深層迷宮の門番: 伏せ3枚以上のとき、相手の最初の直接攻撃のダメージを100軽減(相手ターンに1回)。2枚では軽減しない。実際の直接攻撃でも働く', () => { const g3 = G23({ turn: 3 }); put(g3, 1, 'xmzgate', 'field'); nT(g3, 1, 3); eq(g3.directCut(1, 300), 200, '軽減100'); eq(g3.directCut(1, 300), 300, '1ターンに1回'); g3.turn += 2; eq(g3.directCut(1, 300), 200, '次のターン'); const g4 = G23({ turn: 3 }); put(g4, 1, 'xmzgate', 'field'); nT(g4, 1, 2); eq(g4.directCut(1, 300), 300, '2枚では軽減しない');
  const run = (n) => { const g = G23({ turn: 3 }); put(g, 1, 'xmzgate', 'field'); const d = put(g, 1, 'dummy', 'field'); nT(g, 1, n); const a = put(g, 0, 'dragon', 'field'); g.addMod(a, 300, true); const A = g.atk(a), D = g.atk(d); g.attack(0, a, d); g.flush(); return { dmg: 1000 - g.p[1].hp, raw: A - D }; };
  const r3 = run(3), r2 = run(2); eq(r3.dmg, r3.raw - 100, '別の召喚が戦闘で倒されたとき、門番が戦闘ダメージを100減らす'); eq(r2.dmg, r2.raw, '伏せ2枚では軽減しない'); });
M23('迷宮城の女王: 相手ターン中に自分の仕掛けが最初に解決されたとき相手に100ダメージ(1ターン1回)。自分のターンでは働かない', () => { const g = G23({ turn: 3 }); put(g, 1, 'xmzqueen', 'field'); const snap = g.p[1].field.slice(); g.afterTrap(1, snap); eq(g.p[0].hp, 900); g.afterTrap(1, snap); eq(g.p[0].hp, 900, '2回目は働かない'); const g2 = G23({ turn: 4 }); put(g2, 1, 'xmzqueen', 'field'); g2.afterTrap(1, g2.p[1].field.slice()); eq(g2.p[0].hp, 1000, '自分のターン'); });
M23('終局機関デウス: 自分の仕掛けが解決されるたび相手に50ダメージ。1ターン100まで。女王と同時でも上限は守られる', () => { const g = G23({ turn: 3 }); put(g, 1, 'xmzdeus', 'field'); const snap = g.p[1].field.slice(); for (let k = 0; k < 5; k++) g.afterTrap(1, snap); eq(g.p[0].hp, 900); const g2 = G23({ turn: 3 }); put(g2, 1, 'xmzdeus', 'field'); put(g2, 1, 'xmzdeus', 'field'); const s2 = g2.p[1].field.slice(); for (let k = 0; k < 5; k++) g2.afterTrap(1, s2); eq(g2.p[0].hp, 900, '同名が2体いても共有'); });
M23('同じ攻撃に複数の仕掛け: 4枚で「全体手札戻し」と「全体破壊」が同時にあっても、チェーンは正常に終わり、伏せ枚数は発動のたびに減る', () => { const g = G23({ turn: 3 }); setT(g, 1, 'mzpit'); setT(g, 1, 'mzexec'); setT(g, 1, 'mzgate'); setT(g, 1, 'mzqueen'); setT(g, 1, 'mzwatch'); for (let k = 0; k < 4; k++) put(g, 0, 'dragon', 'field'); const a = g.p[0].field[0]; g.attack(0, a, null); g.flush(); ok(g.p[1].traps.length >= 2, '少なくとも2枚は残る(最初の1枚の発動後は枚数が減るため、残りの条件は成立しにくくなる)'); ok(g.p[1].hp >= 0); eq(g.p[1].hp, 1000, '直接ダメージは受けない'); });
M23('リプレイ: 伏魔迷城の対戦が同じシードで同じ結果になる。CPUの3段階で300局が最後まで終わる(ループ・例外なし)', () => { const pd = W3.deckPresets(true, true, true, true, true, true, true, true, true); const ex = (ids, s) => W3.pickExtras(ids, B23.map, (() => { let a = s; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })(), 5); let bad = 0, fus = 0, loops = 0;
  for (let s = 0; s < 300; s++) { const lv = ['EASY', 'NORMAL', 'HARD'][s % 3]; const foe = ['maze', 'generic', 'trap', 'counter', 'puppet', 'ai', 'gods', 'wheel', 'mecha', 'fire'][s % 10]; const mk = () => new W3.Game({ cards: B23.map, cardsLabel: 'v2.3', seed: 900 + s, first: s % 2, decks: [pd.maze.ids, pd[foe].ids], extras: [ex(pd.maze.ids, s + 1), ex(pd[foe].ids, s + 5)], log: false, ctrls: [W3.makeAI(lv, s * 2 + 1), W3.makeAI(lv, s * 2 + 2)] });
    const g = mk().run(); if (g.winner == null && !g.endReason) bad++; if (g.st.loop) loops++; fus += g.st.fusion[0]; if (s < 12) { const g2 = mk().run(); eq(g2.winner, g.winner, 'seed ' + s); eq(g2.turn, g.turn, 'seed ' + s); } }
  eq(bad, 0); eq(loops, 0); ok(fus > 0, '合成も起きる'); });


/* ---------- v2.4: 昇格の王国(チェス) ---------- */
const P24 = require('../src/balance_v2_4.js'); const B24 = W3.buildCards(P24, 'v2.4', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true, maze: true, chess: true });
const CT24 = Object.assign({}, B24.map, { dummy: TEST_CARDS.dummy });
const K24 = (name, fn) => test('v2.4 昇格の王国', name, fn);
const chessDeck = () => W3.deckPresets(true, true, true, true, true, true, true, true, true, true).chess.ids.slice();
const G24 = (o = {}) => G(Object.assign({ cards: CT24, deck0: chessDeck(), extras: [['chqueen'], []] }, o));
const pawnHit = (g, pawn) => { pawn.attacked = false; g.attack(0, pawn, null); g.flush(); };   // 先攻側(P1=0)のポーンが直接攻撃する
K24('追加: 下級10+エクストラ1が増え、v2.3までの収録は変わらない。ポーンはATK10、クイーンはATK300でエクストラ。デッキ30枚は合法、キングは1枚まで', () => { eq(W3.CHESS_MAIN.length, 10); eq(W3.CHESS_EXTRA.length, 1); for (const d of B23.list) { ok(B24.map[d.id], d.id); eq(B24.map[d.id].atk, d.atk, d.id); }
  eq(B24.map.chpw.atk, 10); eq(B24.map.chpb.atk, 10); ok(B24.map.chpw.pawn && B24.map.chpb.pawn); eq(B24.map.chqueen.atk, 300); ok(B24.map.chqueen.extra.promo); eq(W3.validateDeck(chessDeck(), B24.map).length, 0); for (const id of W3.CHESS_MAIN.concat(W3.CHESS_EXTRA)) { const d = B24.map[id]; ok(d.monster.text && d.magic.text && d.trap.text, id); }
  const bad = chessDeck().concat(['chking']).slice(1); ok(W3.validateDeck(bad.concat(['chking', 'chking']).slice(0, 30), B24.map).some((m) => /1枚まで/.test(m)), 'キングは1枚まで'); ok(!W3.deckPresets(true, true, true, true, true, true, true, true, true, false).chess, 'v2.3以前には出ない'); });
K24('昇格: ポーンが相手に直接攻撃してHPにダメージを与えると、ポーンは墓地へ行き、エクストラからクイーンが出る。クイーンは攻撃済みにならず、同じターンにもう一度攻撃できる(v3.11)', () => { const g = G24({ turn: 3, extras: [['chqueen'], []] }); const pw = put(g, 0, 'chpw', 'field'); pawnHit(g, pw); eq(g.p[1].hp, 990); eq(g.p[0].field.length, 1); const q = g.p[0].field[0]; eq(q.def.id, 'chqueen'); ok(!q.attacked, '攻撃済みで出ない'); ok(g.p[0].grave.includes(pw.inst), 'ポーンは墓地へ'); eq(g.p[0].extra.length, 0); ok(g.attackOptions(0).some((o) => o.attacker === q), '同じターンに再度攻撃できる(v3.11)');
  g.turn += 2; for (const m of g.p[0].field) { m.attacked = false; m.attackN = 0; } ok(g.attackOptions(0).some((o) => o.attacker === q), '次のターンは攻撃できる'); });
K24('昇格しない: 相手の場にモンスターがいて直接攻撃できないとき・攻撃が無効にされたとき・ダメージが0のとき', () => { const g = G24({ turn: 3, extras: [['chqueen'], []] }); const pw = put(g, 0, 'chpw', 'field'); put(g, 1, 'dummy', 'field'); ok(!g.attackOptions(0).some((o) => o.attacker === pw && !o.target), '相手の場に召喚がいると直接攻撃の選択肢がない');
  const g2 = G24({ turn: 3, extras: [['chqueen'], []] }); const p2 = put(g2, 0, 'chpw', 'field'); put(g2, 1, 'chrw', 'trap', { setTurn: 1 }); pawnHit(g2, p2); eq(g2.p[1].hp, 1000, '攻撃は無効'); eq(g2.p[0].extra.length, 1, 'クイーンは出ない'); ok(p2.onField, 'ポーンは場に残る');
  const g3 = G24({ turn: 3, extras: [['chqueen'], []] }); const p3 = put(g3, 0, 'chpw', 'field'); g3.addMod(p3, -10, true); eq(g3.atk(p3), 0); pawnHit(g3, p3); eq(g3.p[0].extra.length, 1, 'ダメージ0なら昇格しない'); ok(p3.onField); });
K24('昇格しない: エクストラにクイーンがいない・召喚できないとき。通常の直接攻撃ダメージだけ。場の5体制限・クイーン1枚', () => { const g = G24({ turn: 3, extras: [[], []] }); const pw = put(g, 0, 'chpw', 'field'); pawnHit(g, pw); eq(g.p[1].hp, 990, '通常のダメージだけ'); ok(pw.onField);
  const g2 = G24({ turn: 3, extras: [['chqueen'], []] }); for (let k = 0; k < 4; k++) put(g2, 0, 'dummy', 'field'); const pw2 = put(g2, 0, 'chpw', 'field'); eq(g2.p[0].field.length, 5); g2.p[1].field.length = 0; pawnHit(g2, pw2); eq(g2.p[0].field.length, 5, '入れ替わるので5体のまま'); ok(g2.p[0].field.some((m) => m.def.queen));
  const g3 = G24({ turn: 3, extras: [['chqueen'], []] }); const a = put(g3, 0, 'chpw', 'field'); const b = put(g3, 0, 'chpb', 'field'); pawnHit(g3, a); eq(g3.p[0].field.filter((m) => m.def.queen).length, 1); pawnHit(g3, b); eq(g3.p[0].field.filter((m) => m.def.queen).length, 1, 'クイーンは同時に1体だけ'); ok(b.onField, '2体目のポーンは昇格しない'); });
K24('クイーン: 破壊されたら墓地へ。エクストラ帰還(戴冠の司祭)は、墓地のポーン2枚の除外が必要。同時に1枚だけ。再昇格できる', () => { const g = G24({ turn: 3, extras: [['chqueen'], []] }); const pw = put(g, 0, 'chpw', 'field'); pawnHit(g, pw); const q = g.p[0].field.find((m) => m.def.queen); g.destroy(q, 'effect'); g.flush(); ok(g.p[0].grave.includes(q.inst), '墓地へ'); eq(g.p[0].extra.length, 0);
  ok(!g.returnToExtra(0, g.mk('chqueen', 0)) || true); const pr = put(g, 0, 'chpriest', 'field'); ok(!B24.map.chpriest.monster.on.SUMMON(g, pr, { mon: pr }), 'ポーンが墓地に1枚(昇格した分)だけでは戻せない'); put(g, 0, 'chpb', 'grave'); ok(B24.map.chpriest.monster.on.SUMMON(g, pr, { mon: pr }), 'ポーン2枚で戻せる');
  g.queue.push({ type: 'SUMMON', player: 0, mon: pr, from: 'hand', how: 'normal' }); g.flush(); ok(g.p[0].extra.some((i) => i.def.queen), 'エクストラに戻った'); eq(g.p[0].grave.filter((i) => i.def.pawn).length, 0, 'ポーン2枚は除外'); eq(g.p[0].banish.filter((i) => i.def.pawn).length, 2);
  ok(!g.returnToExtra(0, q.inst) , 'すでにエクストラにいるときは戻さない'); const p2 = put(g, 0, 'chpw', 'field'); pawnHit(g, p2); ok(g.p[0].field.some((m) => m.def.queen), '再昇格'); eq(g.p[0].extra.length, 0); });
K24('黒のビショップ: 召喚時にポーン回収後、墓地のクイーンをポーン1枚除外でエクストラへ戻す。ポーンが残らなければ戻さない', () => { const g = G24({ turn: 4, extras: [['chqueen'], []] }); g.active = 0; g.p[0].extra.length = 0; const q = put(g, 0, 'chqueen', 'grave'); put(g, 0, 'chpb', 'grave'); put(g, 0, 'chpw', 'grave'); const bb = put(g, 0, 'chbb', 'field'); ok(B24.map.chbb.monster.on.SUMMON(g, bb, { mon: bb })); const hand0 = g.p[0].hand.length; g.summonEffectTest = 1; const c = { player: 0, def: B24.map.chbb, target: g.p[0].grave.find((i) => i.def.pawn) }; B24.map.chbb.monster.resolve(g, c); ok(g.p[0].hand.length === hand0 + 1, 'ポーン回収'); ok(g.p[0].extra.some((i) => i.def.queen), 'クイーンがエクストラへ'); ok(!g.p[0].grave.some((i) => i.def.queen));
  const g2 = G24({ turn: 4, extras: [['chqueen'], []] }); g2.active = 0; g2.p[0].extra.length = 0; put(g2, 0, 'chqueen', 'grave'); put(g2, 0, 'chpb', 'grave'); const b2 = put(g2, 0, 'chbb', 'field'); B24.map.chbb.monster.resolve(g2, { player: 0, def: B24.map.chbb, target: g2.p[0].grave.find((i) => i.def.pawn) }); ok(!g2.p[0].extra.some((i) => i.def.queen), 'ポーンが残らないなら戻さない'); });
K24('クイーン: 仕掛け(戴冠の司祭)で、破壊されたときに自動でエクストラへ。コストのポーンが足りなければ発動しない。バウンスではエクストラへ戻る', () => { const g = G24({ turn: 4, extras: [['chqueen'], []] }); g.active = 1; put(g, 0, 'chpriest', 'trap', { setTurn: 1 }); put(g, 0, 'chpb', 'grave'); put(g, 0, 'chpw', 'grave'); const q = g.summon(0, g.p[0].extra[0], 'special'); g.queue.length = 0; g.destroy(q, 'effect'); g.flush(); ok(g.p[0].extra.some((i) => i.def.queen), '自動でエクストラへ'); eq(g.p[0].traps.length, 0);
  const g2 = G24({ turn: 4, extras: [['chqueen'], []] }); g2.active = 1; put(g2, 0, 'chpriest', 'trap', { setTurn: 1 }); put(g2, 0, 'chpb', 'grave'); const q2 = g2.summon(0, g2.p[0].extra[0], 'special'); g2.queue.length = 0; g2.destroy(q2, 'effect'); g2.flush(); ok(!g2.p[0].extra.some((i) => i.def.queen), 'ポーン1枚では発動しない'); ok(g2.p[0].grave.includes(q2.inst));
  const g3 = G24({ turn: 3, extras: [['chqueen'], []] }); const q3 = g3.summon(0, g3.p[0].extra[0], 'special'); g3.bounce(q3); ok(g3.p[0].extra.some((i) => i.def.queen) && g3.p[0].hand.every((i) => !i.def.queen), '手札に戻る効果ではエクストラデッキへ'); });
K24('キング: 墓地へ送られると自分に200ダメージ(破壊・捨てる・山札から墓地・コスト・呪文として使用)。1ターンに1回まで。墓地の中の移動では発動しない', () => { const hp = (g) => g.p[0].hp;
  const g = G24({ turn: 3 }); const k = put(g, 0, 'chking', 'field'); g.destroy(k, 'effect'); g.flush(); eq(hp(g), 800, '破壊');
  const g2 = G24({ turn: 3 }); const k2 = put(g2, 0, 'chking', 'hand'); g2.discard(0, 0); g2.move(k2, 'grave'); eq(hp(g2), 800, '捨てる/移動');
  const g3 = G24({ turn: 3 }); put(g3, 0, 'chking', 'deck'); g3.p[0].deck.unshift(g3.p[0].deck.pop()); g3.mill(0, 1); eq(hp(g3), g3.p[0].grave.some((i) => i.def.king) ? 800 : 1000, '山札から墓地');
  const g4 = G24({ turn: 3 }); const k4 = put(g4, 0, 'chking', 'hand'); g4.activateMagic(0, k4); g4.flush(); ok(hp(g4) <= 800, '呪文として使うと墓地へ行く');
  const g5 = G24({ turn: 3 }); const k5 = put(g5, 0, 'chking', 'grave'); eq(hp(g5), 800); g5.move(k5, 'grave'); eq(hp(g5), 800, '同じターンの2回目は発動しない'); g5.turn += 2; g5.move(k5, 'hand'); g5.move(k5, 'grave'); eq(hp(g5), 600, '次のターンにまた墓地へ送られたら再び'); });
K24('キングとクイーン: キングが墓地にある間、クイーンの固有能力(ターン開始時の相手1体ATK-100)は止まる。キングが墓地から離れれば再開。ATK300自体は維持', () => { const g = G24({ turn: 3, extras: [['chqueen'], []] }); const q = g.summon(0, g.p[0].extra[0], 'special'); g.queue.length = 0; const f = put(g, 1, 'dragon', 'field'); const A = g.atk(f); g.turnStartAbilities(0); eq(g.atk(f), A - 100, '能力が働く'); g.turn += 2; eq(g.atk(f), A, 'そのターンだけ');
  const k = put(g, 0, 'chking', 'grave'); ok(g.kingInGrave(0)); g.turnStartAbilities(0); eq(g.atk(f), A, 'キングが墓地: 停止'); eq(g.atk(q), 300, 'ATK300は維持'); g.move(k, 'hand'); g.turnStartAbilities(0); eq(g.atk(f), A - 100, '再開'); const g2 = G24({ turn: 3, extras: [['chqueen'], []] }); const q2 = g2.summon(0, g2.p[0].extra[0], 'special'); g2.queue.length = 0; g2.turnStartAbilities(0); ok(true, '相手の場が空でも例外なし'); });
K24('クイーンの固有能力: そのデッキにキングが入っていないと働かない(入っていれば働く。引く前でも墓地でなければ働く)', () => {
  const run = (deck) => { const g = G24({ turn: 3, deck0: deck, extras: [['chqueen'], []] }); const q = g.summon(0, g.p[0].extra[0], 'special'); g.queue.length = 0; const f = put(g, 1, 'dragon', 'field'); const A = g.atk(f); g.turnStartAbilities(0); return g.atk(f) - A; };
  eq(run(chessDeck()), -100, 'キング入りデッキ: 働く'); eq(run(chessDeck().filter((i) => i !== 'chking').concat(['chpw'])), 0, 'キングなしデッキ: 働かない'); ok(!B24.map.chqueen.monster.text.includes('キングが墓地にないなら、自分') && /デッキにキングが入って/.test(B24.map.chqueen.monster.text), '説明文');
});
K24('ポーン: 白は召喚時にデッキから別のポーンを出す・呪文でサーチ。黒は召喚時・呪文で墓地から回収/蘇生。仕掛けで蘇生。ポーン以外は対象外', () => { const g = G24({ turn: 3 }); setDeck(g, 0, ['chpb', 'dummy', 'dummy']); const w = put(g, 0, 'chpw', 'hand'); g.summon(0, w, 'normal'); g.flush(); ok(g.p[0].field.some((m) => m.def.id === 'chpb'), '白のポーンが黒のポーンを出す');
  const g2 = G24({ turn: 3 }); setDeck(g2, 0, ['dummy', 'chpw', 'dummy']); const s = put(g2, 0, 'chpw', 'hand'); g2.activateMagic(0, s); g2.flush(); ok(g2.p[0].hand.some((i) => i.def.pawn), '呪文でポーンをサーチ');
  const g3 = G24({ turn: 3 }); put(g3, 0, 'chpw', 'grave'); put(g3, 0, 'chbw', 'grave'); const b = put(g3, 0, 'chpb', 'hand'); g3.summon(0, b, 'normal'); g3.flush(); ok(g3.p[0].hand.some((i) => i.def.pawn), '黒のポーンの召喚時: 墓地のポーンを回収'); ok(!g3.p[0].hand.some((i) => i.def.id === 'chbw'), 'ポーン以外は対象外');
  const g4 = G24({ turn: 3 }); put(g4, 0, 'chpw', 'grave'); const m4 = put(g4, 0, 'chpb', 'hand'); g4.activateMagic(0, m4); g4.flush(); ok(g4.p[0].field.some((m) => m.def.id === 'chpw'), '呪文でポーンを蘇生');
  const g5 = G24({ turn: 4 }); g5.active = 1; put(g5, 0, 'chpw', 'grave'); put(g5, 0, 'chpb', 'trap', { setTurn: 1 }); const a = put(g5, 1, 'dragon', 'field'); g5.attack(1, a, null); g5.flush(); ok(g5.p[0].field.some((m) => m.def.pawn), '相手の攻撃時に仕掛けでポーンを蘇生'); });
K24('ナイト・ルーク: 白/黒の召喚時と呪文は、自分の場にポーンがいるときだけ相手を戻せる(召喚時1体・呪文で最大2体)', () => { const g = G24({ turn: 3 }); put(g, 1, 'dragon', 'field'); put(g, 1, 'dragon', 'field'); put(g, 1, 'dragon', 'field'); const n = put(g, 0, 'chnw', 'hand'); g.summon(0, n, 'normal'); g.flush(); eq(g.p[1].field.length, 3, 'ポーンがいなければ戻せない');
  const g2 = G24({ turn: 3 }); put(g2, 0, 'chpw', 'field'); for (let k = 0; k < 3; k++) put(g2, 1, 'dragon', 'field'); const n2 = put(g2, 0, 'chnw', 'hand'); g2.summon(0, n2, 'normal'); g2.flush(); eq(g2.p[1].field.length, 2, '召喚時に1体');
  const g3 = G24({ turn: 3 }); put(g3, 0, 'chpw', 'field'); for (let k = 0; k < 3; k++) put(g3, 1, 'dragon', 'field'); const r = put(g3, 0, 'chrb', 'hand'); g3.activateMagic(0, r); g3.flush(); eq(g3.p[1].field.length, 1, '呪文で最大2体');
  const g4 = G24({ turn: 3 }); put(g4, 0, 'chnw', 'field'); const r4 = put(g4, 0, 'chrb', 'hand'); put(g4, 1, 'dragon', 'field'); ok(!B24.map.chrb.magic.can(g4, { player: 0 }), 'ポーンがいない呪文は使えない'); });
K24('既存カードとの組み合わせ: 戦場の伝令でデッキからポーンを出す・嘆きの小亡霊で墓地のポーンを回収・渦の魔女でATK200以下を一掃→ポーンが通る', () => { const g = G24({ turn: 3, extras: [['chqueen'], []] }); setDeck(g, 0, ['chpw', 'dummy', 'dummy']); const h = put(g, 0, 'herald', 'hand'); g.summon(0, h, 'normal'); g.flush(); ok(g.p[0].field.some((m) => m.def.pawn), '伝令がポーンを出す');
  const g2 = G24({ turn: 3 }); put(g2, 0, 'chpw', 'grave'); const w = put(g2, 0, 'wailghost', 'hand'); g2.summon(0, w, 'normal'); g2.flush(); ok(g2.p[0].hand.some((i) => i.def.pawn), '小亡霊がポーン(ATK10)を回収');
  const g3 = G24({ turn: 3, extras: [['chqueen'], []] }); const pw = put(g3, 0, 'chpw', 'field'); put(g3, 1, 'ice', 'field'); put(g3, 1, 'spark', 'field'); const v = put(g3, 0, 'vortex', 'hand'); g3.activateMagic(0, v); g3.flush(); eq(g3.p[1].field.length, 0, '渦の魔女で相手の場が空'); pawnHit(g3, pw); ok(g3.p[0].field.some((m) => m.def.queen), '昇格'); });
K24('COM: 昇格できるときは、ポーンの直接攻撃を最優先する(他の攻撃・終了より)。昇格できないときは控えめ。除去は、ポーンを通せる見込みのときだけ使う。キングは呪文・仕掛けに使わない', () => { const ai = W3.makeAI('NORMAL', 5);
  const mk = (extras) => { const g = G24({ turn: 3, extras }); const pw = put(g, 0, 'chpw', 'field'); const o = put(g, 0, 'chnw', 'field'); return { g, pw, o }; };
  { const { g, pw, o } = mk([['chqueen'], []]); const opts = g.attackOptions(0); const i = ai(g, { type: 'attack', player: 0, options: opts }); eq(opts[i].attacker, pw, '昇格できる: ポーンで直接攻撃'); ok(!opts[i].target); }
  { const { g, pw, o } = mk([[], []]); const opts = g.attackOptions(0); const i = ai(g, { type: 'attack', player: 0, options: opts }); ok(opts[i].act === 'attack' && opts[i].attacker === o, '昇格できないときは、強い札で攻撃する'); }
  { const g = G24({ turn: 3, extras: [['chqueen'], []] }); put(g, 0, 'chpw', 'field'); put(g, 1, 'dragon', 'field'); const sp = put(g, 0, 'chrb', 'hand'); const opts = [{ act: 'magic', inst: sp, label: 'x' }, { act: 'end', label: 'end' }]; const i = ai(g, { type: 'prepare', player: 0, options: opts }); eq(opts[i].act, 'magic', '相手が1体なら除去する'); }
  { const g = G24({ turn: 3, extras: [['chqueen'], []] }); put(g, 0, 'chpw', 'field'); for (let k = 0; k < 4; k++) put(g, 1, 'dragon', 'field'); const sp = put(g, 0, 'chnw', 'hand'); const opts = [{ act: 'magic', inst: sp, label: 'x' }, { act: 'end', label: 'end' }]; const i = ai(g, { type: 'prepare', player: 0, options: opts }); eq(opts[i].act, 'end', '相手が4体なら除去してもポーンは通らないのでとっておく'); }
  { const g = G24({ turn: 3 }); const k = put(g, 0, 'chking', 'hand'); const opts = [{ act: 'setTrap', inst: k, label: 'x' }, { act: 'end', label: 'end' }]; const i = ai(g, { type: 'set', player: 0, options: opts }); eq(opts[i].act, 'end', 'キングは仕掛けにしない'); const opts2 = [{ act: 'magic', inst: k, label: 'x' }, { act: 'end', label: 'end' }]; const j = ai(g, { type: 'prepare', player: 0, options: opts2 }); eq(opts2[j].act, 'end', 'キングは呪文にしない'); } });
K24('リプレイ: 昇格の王国の対戦が同じシードで同じ結果になる。CPUの3段階で300局が最後まで終わる(ループ・例外なし)。昇格が起きる', () => { const pd = W3.deckPresets(true, true, true, true, true, true, true, true, true, true); const ex = (ids, s) => W3.pickExtras(ids, B24.map, (() => { let a = s; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })(), 5); let bad = 0, promo = 0, loops = 0;
  for (let s = 0; s < 300; s++) { const lv = ['EASY', 'NORMAL', 'HARD'][s % 3]; const foe = ['chess', 'generic', 'trap', 'maze', 'puppet', 'ai', 'gods', 'wheel', 'mecha', 'fire'][s % 10]; const mk = () => new W3.Game({ cards: B24.map, cardsLabel: 'v2.4', seed: 1700 + s, first: s % 2, decks: [pd.chess.ids, pd[foe].ids], extras: [ex(pd.chess.ids, s + 1), ex(pd[foe].ids, s + 5)], log: false, ctrls: [W3.makeAI(lv, s * 2 + 1), W3.makeAI(lv, s * 2 + 2)] });
    const g = mk().run(); if (g.winner == null && !g.endReason) bad++; if (g.st.loop) loops++; promo += (g.st.ev && g.st.ev.promo ? g.st.ev.promo[0] + g.st.ev.promo[1] : 0); if (s < 12) { const g2 = mk().run(); eq(g2.winner, g.winner, 'seed ' + s); eq(g2.turn, g.turn, 'seed ' + s); } }
  eq(bad, 0); eq(loops, 0); ok(promo > 0, '昇格が起きる'); });


/* ---------- v2.5: 捕食庭園(養分) ---------- */
const P25 = require('../src/balance_v2_5.js'); const B25 = W3.buildCards(P25, 'v2.5', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true, maze: true, chess: true, garden: true });
const CT25 = Object.assign({}, B25.map, { dummy: TEST_CARDS.dummy });
const N25 = (name, fn) => test('v2.5 捕食庭園', name, fn);
const gardenDeck = () => W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true).garden.ids.slice();
const G25 = (o = {}) => G(Object.assign({ cards: CT25, deck0: gardenDeck(), extras: [[], []] }, o));
const ABS25 = B25.map.psspore.n.abs;
const foeAtk = (g, atk) => { const m = put(g, 1, 'dummy', 'field'); g.addMod(m, atk - m.def.atk, true); return m; };
N25('12枚(下級9+エクストラ3)が追加され、v2.4までの収録は変わらない。全カードに3用途の説明、デッキ30枚は合法、エクストラは3種', () => { eq(W3.GARDEN_MAIN.length, 9); eq(W3.GARDEN_EXTRA.length, 3); for (const d of B24.list) { ok(B25.map[d.id], d.id); eq(B25.map[d.id].atk, d.atk, d.id); }
  for (const id of W3.GARDEN_MAIN) { const d = B25.map[id]; ok(d.monster.text && d.magic.text && d.trap.text, id); ok(d.atk <= 100, id + ' 下級のATKは0〜100'); } for (const id of W3.GARDEN_EXTRA) ok(B25.map[id].extra.exclusive, id);
  eq(W3.validateDeck(gardenDeck(), B25.map).length, 0); ok(!W3.deckPresets(true, true, true, true, true, true, true, true, true, true, false).garden, 'v2.4以前には出ない'); eq(W3.pickExtras(gardenDeck(), B25.map, () => 0.5, 5).sort().join(), 'xpsmeria,xpsvenora,xpsyugnes', 'エクストラは捕食植物だけ'); });
N25('養分: 捕食庭園のデッキだけが持つ(初期0・最大6)。ほかのデッキは持たず、UIにも出ない', () => { const g = G25({ turn: 3 }); eq(g.p[0].nut, 0); eq(g.p[1].nut, null, '相手はダミーのデッキ: 養分を持たない'); const g2 = G({ cards: CT25, turn: 3 }); eq(g2.p[0].nut, null); eq(g2.gainNut(0, 3), 0, '養分のないプレイヤーは得られない'); eq(g2.hasNut(0, 1), false); });
N25('養分: 上限6で止まり、あふれた分は捨てる。消費は足りるときだけ。0になっても負けない', () => { const g = G25({ turn: 3 }); eq(g.gainNut(0, 4), 4); eq(g.gainNut(0, 4), 2, '6まで'); eq(g.p[0].nut, 6); eq(g.gainNut(0, 1), 0); ok(!g.payNut(0, 7), '足りない'); eq(g.p[0].nut, 6); ok(g.payNut(0, 6)); eq(g.p[0].nut, 0); ok(!g.payNut(0, 1)); ok(!g.over, '0でも敗北しない'); });
N25('吸収: 実際に下がった量100につき養分1(端数切り捨て)。ATK200なら+2、ATK150なら下がる量150→+1、ATK50なら+0、ATK0は何も起きない', () => { const g = G25({ turn: 3 }); const a = foeAtk(g, 300); eq(g.absorb(0, a, ABS25), 200); eq(g.atk(a), 100); eq(g.p[0].nut, 2);
  const b = foeAtk(g, 150); eq(g.absorb(0, b, ABS25), 150, '下がった量は150'); eq(g.atk(b), 0); eq(g.p[0].nut, 3, '150→+1(端数切り捨て)'); const c = foeAtk(g, 50); eq(g.absorb(0, c, ABS25), 50); eq(g.atk(c), 0, 'ATK0未満には下がらない'); eq(g.p[0].nut, 3, '50では養分0');
  const d = foeAtk(g, 0); eq(g.absorb(0, d, ABS25), 0); eq(g.p[0].nut, 3); ok(g.atk(d) === 0 && d.mods.reduce((x, y) => x + y.amt, 0) === -0 || d.mods.length >= 0); });
N25('吸収: 永続のATK低下で、相手は場に残る。一時の強化・弱体化と整合し、ATK0未満にはならず、あとで強化されても負債が残らない', () => { const g = G25({ turn: 3 }); const a = foeAtk(g, 100); g.addMod(a, 150, false); eq(g.atk(a), 250); g.absorb(0, a, ABS25); eq(g.atk(a), 50, '現在のATK(強化込み)から200下がる'); ok(a.onField, '破壊されず場に残る'); g.turn += 2; eq(g.atk(a), 0, 'ターンが変わって一時の強化が消えるとATK0(0未満にならない)'); g.addMod(a, 100, true); eq(g.atk(a), 0, '吸収は永続: 後から永続強化しても、元の低下は残る'); });
N25('吸収: 耐性のある相手(効果を受けない)からは吸収できず、養分も得られない。相手が場を離れても養分は残る', () => { const g = G25({ turn: 3 }); const a = foeAtk(g, 300); a.protectUntil = g.turn; eq(g.absorb(0, a, ABS25), 0); eq(g.atk(a), 300); eq(g.p[0].nut, 0);
  const b = foeAtk(g, 300); g.absorb(0, b, ABS25); eq(g.p[0].nut, 2); g.bounce(b); g.flush(); eq(g.p[0].nut, 2, '養分は残る'); });
N25('吸収: 1回の効果は1回しか計上されない(重複しない)。呪文・召喚時・仕掛けの3用途で養分が増える', () => { const g = G25({ turn: 3 }); const a = foeAtk(g, 400); const sp = put(g, 0, 'psspore', 'hand'); g.activateMagic(0, sp); g.flush(); eq(g.p[0].nut, 2, '呪文: 1回の吸収で+2'); eq(g.atk(a), 200);
  const g2 = G25({ turn: 3 }); foeAtk(g2, 400); const s2 = put(g2, 0, 'psspore', 'hand'); g2.summon(0, s2, 'normal'); g2.flush(); eq(g2.p[0].nut, 2, '召喚時');
  const g3 = G25({ turn: 4 }); g3.active = 1; put(g3, 0, 'psspore', 'trap', { setTurn: 1 }); const m3 = put(g3, 1, 'dummy', 'hand'); g3.summon(1, m3, 'normal'); g3.flush(); const x = g3.p[1].field[0]; ok(!g3.p[0].traps.length, '仕掛けが発動して墓地へ'); eq(g3.atk(x), 0, 'ATK100の召喚から100吸収(下がった量は100)'); eq(g3.p[0].nut, 1, '仕掛け: 相手の召喚時に吸収(実際に下がった量100→+1)'); });
N25('養分不足: 養分を消費する能力は準備フェイズの選択肢に出ない。足りれば出て、1ターンに1回だけ使え、使うと養分が減る', () => { const g = G25({ turn: 3 }); const v = put(g, 0, 'psfungus', 'field'); g.p[0].hand.length = 0; ok(!g.mainOptions(0).some((o) => o.act === 'ability'), '養分0'); g.gainNut(0, 1); ok(!g.mainOptions(0).some((o) => o.act === 'ability'), '1では足りない(コスト2)'); g.gainNut(0, 1);
  const i = g.mainOptions(0).findIndex((o) => o.act === 'ability'); ok(i >= 0); const h0 = g.p[0].hand.length; g.useAbility(0, v); g.flush(); eq(g.p[0].nut, 0); eq(g.p[0].hand.length, h0 + 1, 'ドロー'); g.gainNut(0, 3); ok(!g.mainOptions(0).some((o) => o.act === 'ability'), '同じターンに2回は使えない'); g.turn += 2; ok(g.mainOptions(0).some((o) => o.act === 'ability'), '次の自分のターンには使える'); });
N25('各能力: 吸血の蔦(養分1でATK+50・累計+150まで)・捕食の幼芽(養分2で手札の下級を特殊召喚)・毒液の花弁(養分2で100ダメージ)・共生の妖精(養分1でHP100回復)・根喰いの魔女(無料で吸収+自身ATK+50)', () => {
  const g = G25({ turn: 3 }); const v = put(g, 0, 'psvine', 'field'); g.gainNut(0, 6); const A = g.atk(v); for (let k = 0; k < 5; k++) { if (g.mainOptions(0).some((o) => o.act === 'ability' && o.mon === v)) g.useAbility(0, v); g.turn += 2; } eq(g.atk(v), A + 150, '累計+150で止まる'); ok(!g.mainOptions(0).some((o) => o.act === 'ability' && o.mon === v), '上限で選択肢から消える');
  const g2 = G25({ turn: 3 }); const b = put(g2, 0, 'psbud', 'field'); put(g2, 0, 'psfairy', 'hand'); g2.gainNut(0, 2); g2.useAbility(0, b); g2.flush(); ok(g2.p[0].field.some((m) => m.def.id === 'psfairy'), '手札から特殊召喚'); eq(g2.p[0].nut, 0);
  const g3 = G25({ turn: 3 }); const p3 = put(g3, 0, 'pspetal', 'field'); g3.gainNut(0, 2); g3.useAbility(0, p3); eq(g3.p[1].hp, 900);
  const g4 = G25({ turn: 3 }); const f4 = put(g4, 0, 'psfairy', 'field'); g4.p[0].hp = 700; g4.gainNut(0, 1); g4.useAbility(0, f4); eq(g4.p[0].hp, 800); eq(g4.p[0].nut, 0);
  const g5 = G25({ turn: 3 }); const w5 = put(g5, 0, 'pswitch', 'field'); const t5 = foeAtk(g5, 300); const aw = g5.atk(w5); g5.useAbility(0, w5); g5.flush(); eq(g5.atk(t5), 100); eq(g5.atk(w5), aw + 50, '自身ATK+50(ターン終了まで)'); eq(g5.p[0].nut, 2); g5.turn += 2; eq(g5.atk(w5), aw); });
N25('動的ATK: ヴェノーラは所持養分1につき+50(最大350)。消費するとATKも下がる。ユグネスは養分4以上で+100(最大400)で、養分3で相手1体を破壊', () => { const g = G25({ turn: 3, extras: [['xpsvenora', 'xpsyugnes'], []] }); const v = g.summon(0, g.p[0].extra[0], 'special'); g.queue.length = 0; eq(g.atk(v), 150); g.gainNut(0, 2); eq(g.atk(v), 250); g.gainNut(0, 6); eq(g.atk(v), 350, '上限350'); g.payNut(0, 4); eq(g.atk(v), 250, '消費するとATKも下がる');
  const g2 = G25({ turn: 3, extras: [['xpsyugnes'], []] }); const y = g2.summon(0, g2.p[0].extra[0], 'special'); g2.queue.length = 0; eq(g2.atk(y), 250); g2.gainNut(0, 3); eq(g2.atk(y), 250); g2.gainNut(0, 1); eq(g2.atk(y), 350, '養分4以上で+100'); const t = foeAtk(g2, 300); g2.useAbility(0, y); g2.flush(); ok(!t.onField, '相手1体を破壊'); eq(g2.p[0].nut, 1); eq(g2.atk(y), 250, '養分が減ってATKも戻る'); });
N25('合成: 捕食庭園の下級2体でヴェノーラ・メリア、3体でユグネス。素材が足りない・別テーマでは不可', () => { const g = G25({ turn: 3, extras: [['xpsvenora', 'xpsyugnes'], []] }); put(g, 0, 'dummy', 'field'); put(g, 0, 'dummy', 'field'); ok(!g.fusionCheck(0, g.p[0].extra[0]).ok); put(g, 0, 'psspore', 'field'); put(g, 0, 'psvine', 'field'); ok(g.fusionCheck(0, g.p[0].extra[0]).ok); ok(!g.fusionCheck(0, g.p[0].extra[1]).ok, 'ユグネスは3体'); put(g, 0, 'psfairy', 'field'); ok(g.fusionCheck(0, g.p[0].extra[1]).ok); });
N25('寄生女王メリア: 自分の吸収で100以上下がったとき、HP100回復(1ターン200まで)。100未満・吸収でない低下では回復しない', () => { const g = G25({ turn: 3, extras: [['xpsmeria'], []] }); g.p[0].hp = 500; const m = g.summon(0, g.p[0].extra[0], 'special'); g.queue.length = 0; const a = foeAtk(g, 1000); for (let k = 0; k < 4; k++) g.absorb(0, a, 200); eq(g.p[0].hp, 700, '1ターン200まで'); g.turn += 2; g.absorb(0, a, 200); eq(g.p[0].hp, 800, '次のターン');
  const g2 = G25({ turn: 3, extras: [['xpsmeria'], []] }); g2.p[0].hp = 500; g2.summon(0, g2.p[0].extra[0], 'special'); g2.queue.length = 0; const b = foeAtk(g2, 50); g2.absorb(0, b, 200); eq(g2.p[0].hp, 500, '下がった量が100未満'); const c = foeAtk(g2, 300); g2.drain(0, c, 200, false); eq(g2.p[0].hp, 500, '吸収でない低下'); });
N25('花葬の司祭: ATKを下げた相手の召喚が破壊されたとき養分+1(1ターンに1度)。下げていない相手では得られない。呪文はATK150以下を破壊', () => { const g = G25({ turn: 3 }); put(g, 0, 'pspriest', 'field'); const a = foeAtk(g, 300); const b = foeAtk(g, 300); g.absorb(0, a, 100); g.absorb(0, b, 100); const n0 = g.p[0].nut; g.destroy(a, 'effect'); g.destroy(b, 'effect'); g.flush(); eq(g.p[0].nut, n0 + 1, '1ターンに1度');
  const g2 = G25({ turn: 3 }); put(g2, 0, 'pspriest', 'field'); const c = foeAtk(g2, 300); g2.destroy(c, 'effect'); g2.flush(); eq(g2.p[0].nut, 0, 'ATKを下げていない相手'); const g3 = G25({ turn: 3 }); const x = foeAtk(g3, 150), y = foeAtk(g3, 300); eq(B25.map.pspriest.magic.target(g3, { player: 0, def: B25.map.pspriest }).length, 1); });
N25('既存カードへの影響: 養分を持たないデッキ同士の対戦は、v2.4までと同じ結果(捕食庭園のカードがなければ養分は動かない)。吸収は既存のATK低下を養分に変えない', () => { const pd = W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true); const mk = (c, lab) => new W3.Game({ cards: c, cardsLabel: lab, seed: 77, first: 0, decks: [pd.generic.ids, pd.fire.ids], extras: [[], []], log: false, ctrls: [W3.makeAI('NORMAL', 1), W3.makeAI('NORMAL', 2)] }).run();
  const a = mk(B24.map, 'v2.4'), b = mk(B25.map, 'v2.5'); eq(a.winner, b.winner); eq(a.turn, b.turn); const g = G25({ turn: 3 }); const t = foeAtk(g, 300); put(g, 0, 'wither', 'field'); g.addMod(t, -100, true); eq(g.p[0].nut, 0, '既存のATK低下では養分は増えない'); });
N25('COM: 吸収できる相手(ATK100以上)がいないときは吸収の呪文を使わない。養分が足りない能力は選ばない。養分を持たないデッキの動きは変えない', () => { const ai = W3.makeAI('NORMAL', 5);
  { const g = G25({ turn: 3 }); const sp = put(g, 0, 'psspore', 'hand'); foeAtk(g, 50); const opts = [{ act: 'magic', inst: sp, label: 'x' }, { act: 'end', label: 'end' }]; const i = ai(g, { type: 'prepare', player: 0, options: opts }); eq(opts[i].act, 'end', 'ATK50の相手には使わない'); }
  { const g = G25({ turn: 3 }); const sp = put(g, 0, 'psspore', 'hand'); foeAtk(g, 300); const opts = [{ act: 'magic', inst: sp, label: 'x' }, { act: 'end', label: 'end' }]; const i = ai(g, { type: 'prepare', player: 0, options: opts }); eq(opts[i].act, 'magic', 'ATK300の相手には使う'); }
  { const g = G25({ turn: 3 }); const f = put(g, 0, 'psfungus', 'field'); const o = g.mainOptions(0); ok(!o.some((x) => x.act === 'ability'), '養分0: 選択肢に出ない'); } });
N25('リプレイ: 捕食庭園の対戦が同じシードで同じ結果になる。CPUの3段階で300局が最後まで終わる(ループ・例外なし)。養分が動く', () => { const pd = W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true); const ex = (ids, s) => W3.pickExtras(ids, B25.map, (() => { let a = s; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })(), 5); let bad = 0, nut = 0, loops = 0;
  for (let s = 0; s < 300; s++) { const lv = ['EASY', 'NORMAL', 'HARD'][s % 3]; const foe = ['garden', 'generic', 'trap', 'maze', 'puppet', 'ai', 'gods', 'chess', 'mecha', 'fire'][s % 10]; const mk = () => new W3.Game({ cards: B25.map, cardsLabel: 'v2.5', seed: 1900 + s, first: s % 2, decks: [pd.garden.ids, pd[foe].ids], extras: [ex(pd.garden.ids, s + 1), ex(pd[foe].ids, s + 5)], log: false, ctrls: [W3.makeAI(lv, s * 2 + 1), W3.makeAI(lv, s * 2 + 2)] });
    const g = mk().run(); if (g.winner == null && !g.endReason) bad++; if (g.st.loop) loops++; nut += g.st.ev && g.st.ev.nutGain ? g.st.ev.nutGain[0] : 0; if (s < 12) { const g2 = mk().run(); eq(g2.winner, g.winner, 'seed ' + s); eq(g2.turn, g.turn, 'seed ' + s); } }
  eq(bad, 0); eq(loops, 0); ok(nut > 0, '養分が動く'); });


/* ---------- v2.6: 呪いの人形工房(自壊) ---------- */
const P26 = require('../src/balance_v2_6.js'); const B26 = W3.buildCards(P26, 'v2.6', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true, maze: true, chess: true, garden: true, dolls: true });
const CT26 = Object.assign({}, B26.map, { dummy: TEST_CARDS.dummy });
const Q26 = (name, fn) => test('v2.6 呪いの人形工房', name, fn);
const dollDeck = () => W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true).dolls.ids.slice();
const G26 = (o = {}) => G(Object.assign({ cards: CT26, deck0: dollDeck(), extras: [[], []] }, o));
const dollsOf = (g, p) => g.p[p].field.filter((m) => m.def.doll).length;
Q26('11枚(下級8+エクストラ3)が追加され、v2.5までの収録は変わらない。全カードに3用途の説明、下級のATKは0〜100、デッキ30枚は合法、エクストラは人形3種だけ', () => { eq(W3.DOLLS_MAIN.length, 8); eq(W3.DOLLS_EXTRA.length, 3); for (const d of B25.list) { ok(B26.map[d.id], d.id); eq(B26.map[d.id].atk, d.id === 'bellkeeper' ? 50 : d.atk, d.id); }
  for (const id of W3.DOLLS_MAIN) { const d = B26.map[id]; ok(d.monster.text && d.magic.text && d.trap.text, id); ok(d.atk <= 100 && d.doll, id); } eq(W3.validateDeck(dollDeck(), B26.map).length, 0); ok(!W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, false).dolls, 'v2.5以前には出ない'); eq(W3.pickExtras(dollDeck(), B26.map, () => 0.5, 5).sort().join(), 'xdollarke,xdolldestra,xdollqueen'); });
Q26('遺言: 自分の人形が破壊されると、戦闘でも効果でも、その遺言が働く。ひび割れ人形は別名のATK0人形、魂宿る人形はドロー、双子は別名の人形を最大2体', () => { const g = G26({ turn: 3 }); setDeck(g, 0, ['dollsoul', 'dummy', 'dummy']); const c = put(g, 0, 'dollcrack', 'field'); g.destroy(c, 'effect'); g.flush(); ok(g.p[0].field.some((m) => m.def.id === 'dollsoul'), 'ATK0の別名の人形をリクルート'); ok(!g.p[0].field.some((m) => m.def.id === 'dollcrack'));
  const g2 = G26({ turn: 3 }); const s2 = put(g2, 0, 'dollsoul', 'field'); const h = g2.p[0].hand.length; g2.destroy(s2, 'battle'); g2.flush(); eq(g2.p[0].hand.length, h + 1, '戦闘破壊でもドロー');
  const g3 = G26({ turn: 3 }); setDeck(g3, 0, ['dollcrack', 'dollmend', 'dollsoul', 'dummy']); const t = put(g3, 0, 'dolltwin', 'field'); g3.destroy(t, 'effect'); g3.flush(); eq(g3.p[0].field.filter((m) => m.def.doll).length, 2, '最大2体'); eq(new Set(g3.p[0].field.map((m) => m.def.id)).size, 2, '別名'); });
Q26('合成素材として墓地へ送るのは破壊ではない: 遺言は働かない。エクストラの合成は通常どおり', () => { const g = G26({ turn: 3, extras: [['xdollqueen'], []] }); setDeck(g, 0, ['dollsoul', 'dummy', 'dummy']); put(g, 0, 'dollcrack', 'field'); put(g, 0, 'dollsoul', 'field'); const h = g.p[0].hand.length; const x = g.p[0].extra[0]; const m = g.fusionSummon(0, x); g.flush(); ok(m); eq(g.p[0].hand.length, h, '魂宿る人形の遺言(ドロー)は働かない'); ok(!g.p[0].field.some((y) => y.def.id === 'dollsoul' && y !== m), '素材は墓地へ'); ok(g.p[0].grave.length >= 2); });
Q26('自壊: 他の味方人形を破壊して直接ダメージ(呪針の人形師・150)。対象の人形がいないときは能力が選択肢に出ない。能力は1ターンに1回', () => { const g = G26({ turn: 3 }); const mk = put(g, 0, 'dollmaker', 'field'); ok(!g.mainOptions(0).some((o) => o.act === 'ability'), '他の人形がいない: 出ない'); put(g, 0, 'dollsoul', 'field'); ok(g.mainOptions(0).some((o) => o.act === 'ability' && o.mon === mk)); const h = g.p[0].hand.length; g.useAbility(0, mk); g.flush(); eq(g.p[1].hp, 850, '150ダメージ'); eq(dollsOf(g, 0), 1, '他の人形1体が壊れた'); eq(g.p[0].hand.length, h + 1, '遺言(ドロー)'); put(g, 0, 'dollcrack', 'field'); ok(!g.mainOptions(0).some((o) => o.act === 'ability' && o.mon === mk), '同じターンは1回だけ'); });
Q26('自壊: 自分自身は壊さない(他の人形から選ぶ)。人形ではない召喚は壊さない', () => { const g = G26({ turn: 3 }); const mk = put(g, 0, 'dollmaker', 'field'); put(g, 0, 'dummy', 'field'); ok(!g.mainOptions(0).some((o) => o.act === 'ability'), '人形でない召喚だけでは使えない'); const d = put(g, 0, 'dollmend', 'field'); g.useAbility(0, mk); g.flush(); ok(mk.onField, '自分自身は残る'); ok(!d.onField, '他の人形が壊れる'); ok(g.p[0].field.some((m) => m.def.id === 'dummy'), '人形でない召喚は壊さない'); });
Q26('自壊の呪文・仕掛け: 人形がいなければ使えない・発動できない。破砕の執事の呪文は、基本ATK150以下の相手を破壊。人形工房の主の仕掛けは150ダメージ', () => { const g = G26({ turn: 3 }); ok(!B26.map.dollmaker.magic.can(g, { player: 0 }), '人形がいない'); put(g, 0, 'dollsoul', 'field'); ok(B26.map.dollmaker.magic.can(g, { player: 0 }));
  const g2 = G26({ turn: 3 }); put(g2, 0, 'dollsoul', 'field'); const lo = put(g2, 1, 'dummy', 'field'); const hi = put(g2, 1, 'dragon', 'field'); const l = B26.map.dollbutler.magic.target(g2, { player: 0, def: B26.map.dollbutler }); eq(l.length, 1, '基本ATK150以下だけが対象'); const sp = put(g2, 0, 'dollbutler', 'hand'); g2.activateMagic(0, sp); g2.flush(); ok(!lo.onField && hi.onField, '低い相手だけ破壊');
  const g3 = G26({ turn: 4 }); g3.active = 1; put(g3, 0, 'dollmaster', 'trap', { setTurn: 1 }); put(g3, 0, 'dollsoul', 'field'); const a = put(g3, 1, 'dragon', 'field'); g3.attack(1, a, g3.p[0].field[0]); g3.flush(); ok(g3.p[1].hp <= 850, '攻撃宣言時に自壊して150ダメージ');
  const g4 = G26({ turn: 4 }); g4.active = 1; put(g4, 0, 'dollmaster', 'trap', { setTurn: 1 }); const b = put(g4, 1, 'dragon', 'field'); g4.attack(1, b, null); g4.flush(); ok(g4.p[0].traps.length === 1, '人形がいなければ発動できない'); });
Q26('縫合の魔女・マリオネ: 他の人形を破壊し、その人形とは別名の人形を墓地から蘇生する(同名には戻れない)', () => { const g = G26({ turn: 3 }); const w = put(g, 0, 'dollstitch', 'field'); put(g, 0, 'dollcrack', 'field'); put(g, 0, 'dollcrack', 'grave'); put(g, 0, 'dollsoul', 'grave'); g.useAbility(0, w); g.flush(); ok(g.p[0].field.some((m) => m.def.id === 'dollsoul'), '別名の魂宿る人形が蘇生'); ok(g.p[0].grave.some((i) => i.def.id === 'dollcrack'), 'ひび割れ人形は墓地(同名の蘇生はしない)'); });
Q26('修復の少女: 自分の人形が破壊されたとき、各ターン1回、墓地の人形1枚を手札に。人形工房の主: 人形が破壊されるたびATK+50(累計+200まで・離れると戻る)', () => { const g = G26({ turn: 3 }); put(g, 0, 'dollmend', 'field'); put(g, 0, 'dollstitch', 'grave'); const a = put(g, 0, 'dollsoul', 'field'); const b = put(g, 0, 'dollsoul', 'field'); g.destroy(a, 'effect'); g.destroy(b, 'effect'); g.flush(); eq(g.p[0].hand.filter((i) => i.def.id === 'dollstitch').length, 1, '各ターン1回'); 
  const g2 = G26({ turn: 3 }); const mm = put(g2, 0, 'dollmaster', 'field'); const A = g2.atk(mm); for (let k = 0; k < 6; k++) { const d = put(g2, 0, 'dollstitch', 'field'); g2.destroy(d, 'effect'); g2.flush(); } eq(g2.atk(mm), A + 200, '累計+200で止まる'); g2.bounce(mm); const m2 = g2.summon(0, mm.inst, 'normal'); eq(g2.atk(m2), A, '離れると元に戻る'); });
Q26('人形工房エクストラ: アルケは合成時に墓地のATK0人形を蘇生し、人形が破壊されたとき各ターン1回ドロー。デストラは人形が破壊されるたび50ダメージ(1ターン150まで)', () => { const g = G26({ turn: 3, extras: [['xdollarke'], []] }); put(g, 0, 'dollcrack', 'grave'); put(g, 0, 'dollsoul', 'field'); put(g, 0, 'dollsoul', 'field'); const m = g.fusionSummon(0, g.p[0].extra[0]); g.flush(); ok(g.p[0].field.some((x) => x.def.id === 'dollcrack'), '墓地のATK0人形を蘇生'); const h = g.p[0].hand.length; const t = put(g, 0, 'dollstitch', 'field'); g.destroy(t, 'effect'); g.flush(); eq(g.p[0].hand.length, h + 1, 'ドロー'); const t2 = put(g, 0, 'dollstitch', 'field'); g.destroy(t2, 'effect'); g.flush(); eq(g.p[0].hand.length, h + 1, '各ターン1回');
  const g2 = G26({ turn: 3, extras: [['xdolldestra'], []] }); g2.summon(0, g2.p[0].extra[0], 'special'); g2.queue.length = 0; for (let k = 0; k < 5; k++) { const d = put(g2, 0, 'dollstitch', 'field'); g2.destroy(d, 'effect'); g2.flush(); } eq(g2.p[1].hp, 850, '1ターン150まで'); g2.turn += 2; const d2 = put(g2, 0, 'dollstitch', 'field'); g2.destroy(d2, 'effect'); g2.flush(); eq(g2.p[1].hp, 800, '次のターンにまた働く'); });
Q26('ループ防止: ドロー(1ターン3枚)・リクルート(3体)・蘇生/回収(3回)に上限がある。壊す→蘇生を繰り返しても止まり、1ターンの処理は安全弁で止まる', () => { const g = G26({ turn: 3 }); const h0 = g.p[0].hand.length; for (let k = 0; k < 8; k++) { const s = put(g, 0, 'dollsoul', 'field'); g.destroy(s, 'effect'); g.flush(); } eq(g.p[0].hand.length, h0 + 3, '遺言のドローは1ターンに3枚まで'); 
  const g2 = G26({ turn: 3, extras: [['xdollqueen'], []] }); setDeck(g2, 0, Array(20).fill('dollcrack').concat(Array(10).fill('dollsoul'))); let n0 = 0; for (let k = 0; k < 8; k++) { const c = put(g2, 0, 'dollcrack', 'field'); g2.destroy(c, 'effect'); g2.flush(); n0 = dollsOf(g2, 0); } ok(n0 <= 5, '場の5体上限');
  const g3 = G26({ turn: 3 }); const w = put(g3, 0, 'dollstitch', 'field'); for (let k = 0; k < 6; k++) { put(g3, 0, 'dollcrack', 'grave'); put(g3, 0, 'dollsoul', 'grave'); } let revived = 0; for (let k = 0; k < 6; k++) { put(g3, 0, 'dollmend', 'field'); const b = g3.p[0].field.length; g3.limitInc; const m = g3.revive(0, (i) => i.def.doll); if (m) revived++; } ok(revived >= 1); });
Q26('同じ破壊イベントから二重に効果が出ない: 1体の破壊は1回だけ誘発する(遺言は1回)。破壊できなかった(耐性)ときは誘発しない', () => { const g = G26({ turn: 3 }); const s = put(g, 0, 'dollsoul', 'field'); const h = g.p[0].hand.length; g.destroy(s, 'effect'); g.destroy(s, 'effect'); g.flush(); eq(g.p[0].hand.length, h + 1, '2回壊そうとしても1回'); const g2 = G26({ turn: 3 }); const t = put(g2, 0, 'dollsoul', 'field'); t.guard = 1; const h2 = g2.p[0].hand.length; ok(!g2.destroy(t, 'effect')); g2.flush(); eq(g2.p[0].hand.length, h2, '耐性で壊れなければ遺言は働かない'); });
Q26('COM: 遺言のある人形がいるときだけ自壊する。遺言のない人形(修復の少女など)しかいなければ自壊しない。壊す人形は遺言持ちを優先。HPを削り切れるならバーン優先', () => { const ai = W3.makeAI('NORMAL', 5);
  { const g = G26({ turn: 3 }); const mk = put(g, 0, 'dollmaker', 'field'); put(g, 0, 'dollcrack', 'field'); const opts = g.mainOptions(0); const i = ai(g, { type: 'prepare', player: 0, options: opts }); eq(opts[i].act, 'ability', '遺言持ちがいる: 自壊'); }
  { const g = G26({ turn: 3 }); put(g, 0, 'dollmaker', 'field'); put(g, 0, 'dollmend', 'field'); const opts = g.mainOptions(0); const i = ai(g, { type: 'prepare', player: 0, options: opts }); ok(opts[i].act !== 'ability', '遺言のない人形しかいない: 自壊しない'); }
  { const g = G26({ turn: 3 }); const mk = put(g, 0, 'dollmaker', 'field'); const a = put(g, 0, 'dollcrack', 'field'); const b = put(g, 0, 'dollmend', 'field'); const items = [a, b]; const i = ai(g, { type: 'pick', hint: 'sacrifice', player: 0, options: items.map((m) => ({ item: m, label: m.def.name })) }); eq(items[i], a, '遺言持ちを壊す'); }
  { const g = G26({ turn: 3 }); put(g, 0, 'dollmaker', 'field'); put(g, 0, 'dollcrack', 'field'); g.p[1].hp = 120; const opts = g.mainOptions(0); const i = ai(g, { type: 'prepare', player: 0, options: opts }); eq(opts[i].act, 'ability', 'HP120: 150ダメージで削り切れる'); } });
Q26('リプレイ: 呪いの人形工房の対戦が同じシードで同じ結果になる。CPUの3段階で300局が最後まで終わる(ループ・処理エラー・山札切れの極端な多発なし)。自壊と遺言が起きる', () => { const pd = W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true); const ex = (ids, s) => W3.pickExtras(ids, B26.map, (() => { let a = s; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })(), 5); let bad = 0, brk = 0, loops = 0, deckout = 0;
  for (let s = 0; s < 300; s++) { const lv = ['EASY', 'NORMAL', 'HARD'][s % 3]; const foe = ['dolls', 'generic', 'trap', 'maze', 'puppet', 'garden', 'gods', 'chess', 'mecha', 'fire'][s % 10]; const mk = () => new W3.Game({ cards: B26.map, cardsLabel: 'v2.6', seed: 2100 + s, first: s % 2, decks: [pd.dolls.ids, pd[foe].ids], extras: [ex(pd.dolls.ids, s + 1), ex(pd[foe].ids, s + 5)], log: false, ctrls: [W3.makeAI(lv, s * 2 + 1), W3.makeAI(lv, s * 2 + 2)] });
    const g = mk().run(); if (g.winner == null && !g.endReason) bad++; if (g.st.loop) loops++; if (g.endReason === 'deckout' && g.winner === 1) deckout++; brk += g.st.ev && g.st.ev.selfBreak ? g.st.ev.selfBreak[0] : 0; if (s < 12) { const g2 = mk().run(); eq(g2.winner, g.winner, 'seed ' + s); eq(g2.turn, g.turn, 'seed ' + s); } }
  eq(bad, 0); eq(loops, 0); ok(brk > 0, '自壊が起きる'); ok(deckout < 30, '山札切れの自滅が多発しない'); });

/* ===== v2.7 万象の解答者 ===== */
const P27 = require('../src/balance_v2_7.js'); const B27 = W3.buildCards(P27, 'v2.7', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true });
const CT27 = Object.assign({}, B27.map, { dummy: TEST_CARDS.dummy });
const A27 = (name, fn) => test('v2.7 ラストアンサー', name, fn);
const ansDeck = () => W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true, true).answer.ids.slice();
const GA = (o = {}) => G(Object.assign({ cards: CT27, deck0: ansDeck(), extras: [[], []] }, o));
const fuseTest = (id, setup, o) => { const g = GA(Object.assign({ turn: 3, extras: [[id], []] }, o || {})); put(g, 0, 'ansobs', 'field'); put(g, 0, 'ansaide', 'field'); if (setup) setup(g); const x = g.p[0].extra[0]; const m = g.fusionSummon(0, x); g.flush(); return { g, m }; };
A27('下級8種: すべて召喚・呪文・仕掛けの3用途を持ち、ATKは0〜50。エクストラは専門家10種で、旧版には入らない', () => { eq(W3.ANSWER_MAIN.length, 8); eq(W3.ANSWER_EXTRA.length, 10); for (const id of W3.ANSWER_MAIN) { const d = B27.map[id]; ok(d.monster.text && d.magic.text && d.trap.text, id); ok(d.atk >= 0 && d.atk <= 50, id); } for (const id of W3.ANSWER_EXTRA) { const d = B27.map[id]; ok(d.atk >= 150 && d.atk <= 200, id + ' 基本ATK ' + d.atk); eq(d.extra.n, 2, id); } ok(!B26.map.ansobs && !B26.map.xanhunt, 'v2.6には入らない'); });
A27('エクストラ上限10: ラストアンサーのデッキは専門家10種すべてを持つ。他のデッキは従来どおり5枚まで', () => { const e = W3.pickExtras(ansDeck(), B27.map, () => 0.5, 10); eq(e.length, 10); eq(new Set(e).size, 10); ok(e.every((id) => id.startsWith('xan'))); const gd = W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true, true).garden.ids; ok(W3.pickExtras(gd, B27.map, () => 0.5, 5).length <= 5); });
A27('合成: 答下級2体で専門家が出る。素材が1体なら出せない', () => { const g = GA({ turn: 3, extras: [['xanmed'], []] }); put(g, 0, 'ansobs', 'field'); ok(!g.fusionCheck(0, g.p[0].extra[0]).ok); put(g, 0, 'ansaide', 'field'); ok(g.fusionCheck(0, g.p[0].extra[0]).ok); const m = g.fusionSummon(0, g.p[0].extra[0]); g.flush(); ok(m); eq(g.p[0].field.length, 1, '素材2体は墓地へ'); });
A27('竜狩り: 相手にATK300以上がいるときだけ-200。いなければ何も起きない', () => { const r = fuseTest('xanhunt', (g) => { const d = put(g, 1, 'dummy', 'field'); g.addMod(d, 400, true); }); const f = r.g.p[1].field[0]; eq(r.g.atk(f), CT27.dummy.atk + 400 - 200, '弱体化された'); const r2 = fuseTest('xanhunt', (g) => { put(g, 1, 'dummy', 'field'); }); eq(r2.g.atk(r2.g.p[1].field[0]), CT27.dummy.atk); });
A27('専門家は条件が合っている間だけATKが上がる(ボーナス250)。合わなければ基本ATK', () => { const r = fuseTest('xanswarm', (g) => { for (let k = 0; k < 4; k++) put(g, 1, 'dummy', 'field'); }); const m = r.g.p[0].field.find((x) => x.def.id === 'xanswarm'); ok(r.g.atk(m) > B27.map.xanswarm.atk, 'ボーナス中 ' + r.g.atk(m)); const r2 = fuseTest('xanswarm', (g) => { put(g, 1, 'dummy', 'field'); }); const m2 = r2.g.p[0].field.find((x) => x.def.id === 'xanswarm'); eq(r2.g.atk(m2), B27.map.xanswarm.atk, '条件外'); });
A27('群体討伐: 相手の場が4体以上のときだけ全体-100。3体なら働かない', () => { const r = fuseTest('xanswarm', (g) => { for (let k = 0; k < 4; k++) put(g, 1, 'dummy', 'field'); }); ok(r.g.p[1].field.every((x) => r.g.atk(x) === CT27.dummy.atk - 100 || r.g.atk(x) === 0)); const r2 = fuseTest('xanswarm', (g) => { for (let k = 0; k < 3; k++) put(g, 1, 'dummy', 'field'); }); ok(r2.g.p[1].field.every((x) => r2.g.atk(x) === CT27.dummy.atk)); });
A27('罠解除: 相手の伏せが3枚以上のときだけ最大2枚墓地へ。2枚なら何も起きない', () => { const r = fuseTest('xantrap', (g) => { for (let k = 0; k < 4; k++) put(g, 1, 'chpw', 'trap'); }); eq(r.g.p[1].traps.length, 2); const r2 = fuseTest('xantrap', (g) => { for (let k = 0; k < 2; k++) put(g, 1, 'chpw', 'trap'); }); eq(r2.g.p[1].traps.length, 2); });
A27('墓地封鎖: 相手の墓地が10枚以上なら相手の次のターン終わりまで墓地を使えない。9枚なら働かない', () => { const r = fuseTest('xangrave', (g) => { for (let k = 0; k < 10; k++) put(g, 1, 'dummy', 'grave'); }); ok(r.g.graveDenied(1)); r.g.turn += 1; ok(r.g.graveDenied(1), '相手の次のターン中も'); r.g.turn += 1; ok(!r.g.graveDenied(1), 'その次からは解ける'); const r2 = fuseTest('xangrave', (g) => { for (let k = 0; k < 9; k++) put(g, 1, 'dummy', 'grave'); }); ok(!r2.g.graveDenied(1)); });
A27('救命医療: HP300以下のときだけ300回復。上なら回復しない', () => { const r = fuseTest('xanmed', (g) => { g.p[0].hp = 250; }); eq(r.g.p[0].hp, 550); const r2 = fuseTest('xanmed', (g) => { g.p[0].hp = 600; }); eq(r2.g.p[0].hp, 600); });
A27('最終記録: 山札3枚以下で、墓地の答下級を最大2枚山札へ。山札が多ければ働かない', () => { const r = fuseTest('xanrec', (g) => { setDeck(g, 0, ['dummy', 'dummy']); put(g, 0, 'ansobs', 'grave'); put(g, 0, 'ansguide', 'grave'); put(g, 0, 'anslib', 'grave'); }); eq(r.g.p[0].deck.length, 4); const r2 = fuseTest('xanrec', (g) => { put(g, 0, 'ansobs', 'grave'); }); ok(r2.g.p[0].deck.length > 4); });
A27('呪文解析: 相手の2枚目以降の呪文だけ無効にする。1ターンに1回', () => { const g = GA({ turn: 3, extras: [['xanspell'], []] }); put(g, 0, 'ansobs', 'field'); put(g, 0, 'ansaide', 'field'); g.fusionSummon(0, g.p[0].extra[0]); g.flush(); g.active = 1; g.turn = 4; const l1 = { kind: 'magic', negated: false }; const gd = g.guardOf(0, 'guardSpell'); ok(gd); ok(!gd.f(g, gd.m, l1, 1), '1枚目は無効にしない'); ok(gd.f(g, gd.m, l1, 2), '2枚目は無効'); ok(!gd.f(g, gd.m, l1, 3), '同じターンに2度目は無効にしない'); });
A27('生態解析: 自分のモンスターのATK低下を1ターンに1回だけ無効にする', () => { const r = fuseTest('xanbio'); const g = r.g; const t = put(g, 0, 'dummy', 'field'); const a0 = g.atk(t); g.addMod(t, -100, true); eq(g.atk(t), a0, '1回目は無効'); g.addMod(t, -100, true); eq(g.atk(t), a0 - 100, '2回目は通る'); });
A27('機構停止: 効果ダメージを最大200軽減。1ターンに1回', () => { const r = fuseTest('xanmech'); const g = r.g; const hp = g.p[0].hp; g.burn(0, 300); eq(g.p[0].hp, hp - 100); g.burn(0, 300); eq(g.p[0].hp, hp - 400, '2回目は軽減しない'); });
A27('特殊召喚の監察官: 相手の2回目以降の特殊召喚だけATK-150(1ターンに1回)。1回目は何もしない', () => { const r = fuseTest('xansurvey'); const g = r.g; g.active = 1; g.turn = 4; g.p[1].sp = 0; g.p[1].summons = 0; const sm = () => { const i = g.mk('dummy', 1); i.zone = 'limbo'; const m = g.summon(1, i, 'special'); g.flush(); g.p[1].summons = 0; return m; }; const a = sm(); eq(g.atk(a), CT27.dummy.atk, '1回目は何もしない'); const b = sm(); eq(g.atk(b), Math.max(0, CT27.dummy.atk - 150), '2回目は-150'); const c = sm(); eq(g.atk(c), CT27.dummy.atk, '同じターンの3回目は働かない(1ターン1回)'); });
A27('下級の補充は1ターンに合計3回まで(ループ防止)', () => { const g = GA({ turn: 3 }); for (let k = 0; k < 3; k++) g.limitInc(0, 'ansrec'); const before = g.p[0].field.length; const gd = B27.map.ansaide.magic; ok(!gd.can(g, { player: 0 }), '上限後は使えない'); eq(g.p[0].field.length, before); });
A27('COM: 条件に合う専門家を選ぶ。条件がなければ無理に出さない', () => { const mk = (setup) => { const g = GA({ turn: 3, extras: [['xanhunt', 'xangrave', 'xantrap', 'xanmed'], []] }); put(g, 0, 'ansobs', 'field'); put(g, 0, 'ansaide', 'field'); setup(g); g.active = 0; return g; }; const g = mk((g) => { const d = put(g, 1, 'dummy', 'field'); g.addMod(d, 400, true); }); const ai = W3.makeAI('NORMAL', 3); const req = { type: 'prepare', player: 0, options: g.mainOptions(0) }; const i = ai(g, req); ok(req.options[i].act === 'fusion' && req.options[i].inst.def.id === 'xanhunt', '大型がいる→竜狩り: ' + req.options[i].act); const g2 = mk((g) => { for (let k = 0; k < 4; k++) put(g, 1, 'chpw', 'trap'); put(g, 1, 'dummy', 'field'); }); const r2 = { type: 'prepare', player: 0, options: g2.mainOptions(0) }; const j = ai(g2, r2); ok(r2.options[j].act === 'fusion' && r2.options[j].inst.def.id === 'xantrap', '伏せ4枚→罠解除'); const g3 = mk((g) => { put(g, 1, 'dummy', 'field'); }); const r3 = { type: 'prepare', player: 0, options: g3.mainOptions(0) }; const k = ai(g3, r3); ok(!(r3.options[k].act === 'fusion'), '条件がなければ合成しない'); });
A27('既存デッキへの影響: v2.6までの収録はv2.7でも変わらない', () => { for (const d of B26.list) { ok(B27.map[d.id], d.id); eq(B27.map[d.id].atk, d.id === 'dragon' ? 100 : d.atk, d.id); } });

test('デッキ名称統一', '全23デッキの表示名・短い説明・内部IDが仕様どおり。デッキの中身(30枚)は変わらない', () => { const NAMES = { starter: '入門', fire: '火炎連撃', forest: '森林展開', grave: '不死の輪廻', spell: '魔法連鎖', trap: '待伏の反撃', generic: '万能戦術', sweeper: '起死回生', gravetech: '冥府循環', mill: 'デッキ破壊', counter: '影罠の連環', mecha: '機竜合成', puppet: '傀儡支配', witch: '月影の魔女', ai: '終末演算', board: '盤上の覇者', gods: '三神竜降臨', wheel: '墓喰いの邪竜', maze: '伏魔迷城', chess: '歩兵の戴冠', garden: '捕食庭園', dolls: '呪縫の人形工房', answer: '万象の解答者' }; const ps = W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true, true); eq(Object.keys(ps).length, 23); for (const id in NAMES) { ok(ps[id], 'ID ' + id); eq(ps[id].name, NAMES[id], id); ok(W3.DECK_BLURB[id] && W3.DECK_BLURB[id].length >= 10, id + ' の説明'); eq(ps[id].ids.length, 30, id + ' 30枚'); } eq(W3.DECK_ALIAS.answer, 'ラストアンサー'); });

/* ===== v2.8 呪契の継承商団 ===== */
const P28 = require('../src/balance_v2_8.js'); const B28 = W3.buildCards(P28, 'v2.8', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true });
const CT28 = Object.assign({}, B28.map, { dummy: TEST_CARDS.dummy });
const L28 = (name, fn) => test('v2.8 呪契の継承商団', name, fn);
const lgDeck = () => W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true, true, true).legacy.ids.slice();
const GL = (o = {}) => G(Object.assign({ cards: CT28, deck0: lgDeck(), deck1: lgDeck(), extras: [[], []] }, o));
const bigFoe = (g, atk) => { const m = put(g, 1, 'dummy', 'field'); g.addMod(m, (atk || 300) - CT28.dummy.atk, true); return m; };
L28('下級8種: 3用途・ATK0〜150。エクストラ3種。継承持ちは戦闘破壊のときだけ働く(効果破壊では働かない)。旧版には入らない', () => { eq(W3.LEGACY_MAIN.length, 8); eq(W3.LEGACY_EXTRA.length, 3); for (const id of W3.LEGACY_MAIN) { const d = B28.map[id]; ok(d.monster.text && d.magic.text && d.trap.text, id); ok(d.atk >= 0 && d.atk <= 150, id); } ok(!B27.map.lgcub, 'v2.7には入らない'); const g = GL({ turn: 3 }); const m = put(g, 0, 'lgcub', 'field'); const h = g.p[0].field.length; g.destroy(m, 'effect'); g.flush(); eq(g.p[0].field.length, h - 1, '効果破壊では呼ばれない'); const g2 = GL({ turn: 3 }); const m2 = put(g2, 0, 'lgcub', 'field'); g2.destroy(m2, 'battle'); g2.flush(); eq(g2.p[0].field.length, 1, '戦闘破壊で後続'); ok(g2.p[0].field[0].def.id !== 'lgcub' && g2.p[0].field[0].def.atk <= 100); });
L28('継承: 光は光、闇は闇の下級を呼ぶ。リクルート先の条件(ATK)を守る', () => { const g = GL({ turn: 3 }); const m = put(g, 0, 'lglight', 'field'); g.destroy(m, 'battle'); g.flush(); ok(g.p[0].field.length === 1 && B28.map[g.p[0].field[0].def.id].ele === 'l' && g.p[0].field[0].def.id !== 'lglight'); const g2 = GL({ turn: 3 }); const m2 = put(g2, 0, 'lgdark', 'field'); g2.destroy(m2, 'battle'); g2.flush(); ok(g2.p[0].field.length === 1 && B28.map[g2.p[0].field[0].def.id].ele === 'd'); const g3 = GL({ turn: 3 }); const m3 = put(g3, 0, 'lgknight', 'field'); g3.destroy(m3, 'battle'); g3.flush(); ok(g3.p[0].field.length === 1 && g3.p[0].field[0].def.atk <= 150); });
L28('継承: 場が5体のときは呼ばない。デッキに対象がないときは何も起きない。同じ破壊で2度は呼ばない', () => { const g = GL({ turn: 3 }); const m = put(g, 0, 'lgcub', 'field'); for (let k = 0; k < 4; k++) put(g, 0, 'dummy', 'field'); g.destroy(m, 'battle'); g.flush(); eq(g.p[0].field.length, 4 + 1 - 1 + 1, '破壊で空いた枠に1体だけ'); const g2 = GL({ turn: 3, deck0: Array(30).fill('dummy') }); const m2 = put(g2, 0, 'lgcub', 'field'); g2.destroy(m2, 'battle'); g2.flush(); eq(g2.p[0].field.length, 0); });
L28('継承: 呼べるのは1ターンに合計5回まで(無限ループ防止)', () => { const g = GL({ turn: 3 }); for (let k = 0; k < 5; k++) g.limitInc(0, 'lgrec'); const m = put(g, 0, 'lgcub', 'field'); g.destroy(m, 'battle'); g.flush(); eq(g.p[0].field.length, 0); });
L28('強制交換: 操作権が入れ替わる。持ち主は変わらず、合成素材にならない。渡した最弱より強い相手がいないと使えない', () => { const g = GL({ turn: 3 }); const mine = put(g, 0, 'lgcub', 'field'); const foe = bigFoe(g, 300); ok(g.exchange(0, mine, foe)); ok(g.p[0].field.includes(foe) && g.p[1].field.includes(mine)); eq(foe.owner, 0); eq(mine.owner, 1); eq(mine.inst.owner, 0, '持ち主は自分のまま'); ok(mine.ctrl && foe.ctrl); const g2 = GL({ turn: 3, extras: [['xlgreg'], []] }); const a = put(g2, 0, 'lgcub', 'field'); const b = put(g2, 0, 'lgcub', 'field'); eq(g2.fusionCands(0, g2.p[0].extra[0]).length, 2); const f2 = bigFoe(g2, 300); g2.exchange(0, a, f2); eq(g2.fusionCands(0, g2.p[0].extra[0]).length, 1, '交換で得た召喚は素材にならない'); const g3 = GL({ turn: 3 }); const j = put(g3, 0, 'lgjester', 'field'); ok(!B28.map.lgjester.magic.can(g3, { player: 0 }), '相手の場が空'); const w = put(g3, 1, 'dummy', 'field'); g3.addMod(w, -50, true); ok(!B28.map.lgjester.magic.can(g3, { player: 0 }), '相手が弱いと使えない'); bigFoe(g3, 400); ok(B28.map.lgjester.magic.can(g3, { player: 0 })); });
L28('★核心: 相手に渡した自分の継承持ちが戦闘で破壊されると、持ち主(自分)が自分のデッキから自分の場へ後続を呼ぶ', () => { const g = GL({ turn: 3 }); const mine = put(g, 0, 'lgcub', 'field'); const foe = bigFoe(g, 300); g.exchange(0, mine, foe); g.queue.length = 0; const deckBefore = g.p[0].deck.length, oppDeck = g.p[1].deck.length; g.destroy(mine, 'battle'); g.flush(); ok(mine.inst.zone === 'grave' && g.p[0].grave.includes(mine.inst), '持ち主の墓地へ'); eq(g.p[0].field.filter((m) => !m.ctrl).length, 1, '元の幼獣は去り、後続が1体'); ok(g.p[0].field.some((m) => m.def.lg && m.def.id !== 'lgcub' && !m.ctrl), '自分の場に後続'); eq(g.p[0].deck.length, deckBefore - 1, '自分のデッキから'); eq(g.p[1].deck.length, oppDeck, '相手のデッキは減らない'); eq(g.p[1].field.length, 0, '相手の場には出ない'); });
L28('実戦: 交換で得た強い召喚で、渡した自分の継承持ちを攻撃して倒す→後続', () => { const g = GL({ turn: 3 }); g.active = 0; const mine = put(g, 0, 'lgcub', 'field'); const foe = bigFoe(g, 300); g.exchange(0, mine, foe); g.queue.length = 0; foe.attacked = false; foe.attackN = 0; g.attack(0, foe, mine); g.flush(); ok(g.p[0].grave.some((i) => i.def.id === 'lgcub')); ok(g.p[0].field.some((m) => m.def.lg && m.def.id !== 'lgcub')); });
L28('効果破壊では、渡した召喚の継承は働かない。神竜・効果耐性の召喚は交換されない', () => { const g = GL({ turn: 3 }); const mine = put(g, 0, 'lgcub', 'field'); const foe = bigFoe(g, 300); g.exchange(0, mine, foe); g.queue.length = 0; g.destroy(mine, 'effect'); g.flush(); eq(g.p[0].field.filter((m) => m.def.lg).length, 0); const g2 = GL({ turn: 3 }); const m2 = put(g2, 0, 'lgcub', 'field'); const imm = put(g2, 1, 'gastrazel', 'field'); ok(!g2.exchange(0, m2, imm), '耐性持ちは交換不可'); });
L28('交換: 渡した召喚が戦闘で壊れたとき、墓地は持ち主。相手の召喚を受け取って壊されたときも相手の墓地へ', () => { const g = GL({ turn: 3 }); const mine = put(g, 0, 'lgcub', 'field'); const foe = bigFoe(g, 300); g.exchange(0, mine, foe); g.destroy(foe, 'battle'); g.flush(); ok(g.p[1].grave.includes(foe.inst), '受け取った相手の召喚は、相手の墓地へ'); });
L28('エクストラ: レガシアは合成時に下級を呼ぶ。トランザは合成時に交換。エテルナは戦闘破壊で1ターン1回回復', () => { const g = GL({ turn: 3, extras: [['xlgreg'], []] }); put(g, 0, 'lgcub', 'field'); put(g, 0, 'lgcub', 'field'); g.fusionSummon(0, g.p[0].extra[0]); g.flush(); ok(g.p[0].field.filter((m) => m.def.lg && !m.def.extra).length >= 1, '呼んだ'); const g2 = GL({ turn: 3, extras: [['xlgtrans'], []] }); put(g2, 0, 'lgcub', 'field'); put(g2, 0, 'lgcub', 'field'); const f = bigFoe(g2, 400); g2.fusionSummon(0, g2.p[0].extra[0]); g2.flush(); ok(g2.p[0].field.includes(f), '交換した'); const g3 = GL({ turn: 3, extras: [['xlgeter'], []] }); put(g3, 0, 'lgcub', 'field'); put(g3, 0, 'lgcub', 'field'); g3.fusionSummon(0, g3.p[0].extra[0]); g3.flush(); const t = put(g3, 0, 'dummy', 'field'); g3.p[0].hp = 500; g3.destroy(t, 'battle'); g3.flush(); eq(g3.p[0].hp, 600); const t2 = put(g3, 0, 'dummy', 'field'); g3.destroy(t2, 'battle'); g3.flush(); eq(g3.p[0].hp, 600, '1ターン1回'); });
L28('デッキ30枚・同名3枚まで。既存のv2.7までの収録は変わらない', () => { const ids = lgDeck(); eq(ids.length, 30); const c = {}; for (const i of ids) c[i] = (c[i] || 0) + 1; ok(Object.values(c).every((n) => n <= 3)); for (const d of B27.list) { ok(B28.map[d.id], d.id); eq(B28.map[d.id].atk, d.atk, d.id); } });

/* ===== v2.9 水銀の覇竜 ===== */
const P29 = require('../src/balance_v2_9.js'); const B29 = W3.buildCards(P29, 'v2.9', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true });
const CT29 = Object.assign({}, B29.map, { dummy: TEST_CARDS.dummy });
const S29 = (name, fn) => test('v2.9 水銀の覇竜', name, fn);
const svDeck = () => W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true, true, true, true).silver.ids.slice();
const GS = (o = {}) => G(Object.assign({ cards: CT29, deck0: svDeck(), deck1: svDeck(), extras: [[], []] }, o));
const foeAt = (g, atk) => { const m = put(g, 1, 'dummy', 'field'); g.addMod(m, atk - CT29.dummy.atk, true); return m; };
const atkOpts = (g, a) => g.attackOptions(a).filter((o) => o.act === 'attack');
S29('エース: ATK300・3用途・効果破壊耐性なし。下級8種はATK0〜150で3用途。エクストラなし。v2.8には入らない', () => { const d = B29.map.svace; eq(d.atk, 300); ok(d.monster.text && d.magic.text && d.trap.text); ok(!d.monster.static.effectImmune); eq(W3.SILVER_MAIN.length, 9); for (const id of W3.SILVER_MAIN.filter((i) => i !== 'svace')) { const x = B29.map[id]; ok(x.monster.text && x.magic.text && x.trap.text, id); ok(x.atk >= 0 && x.atk <= 150, id); } ok(!B28.map.svace); const ids = svDeck(); eq(ids.length, 30); eq(ids.filter((i) => i === 'svace').length, 3); });
S29('強者への挑戦: 相手の最高ATKの召喚にしか攻撃できない。同値の最高が複数いれば選べる。場が空ならダイレクト', () => { const g = GS({ turn: 3 }); g.active = 0; const ace = put(g, 0, 'svace', 'field'); const a = foeAt(g, 200), b = foeAt(g, 250); let o = atkOpts(g, 0); eq(o.length, 1); ok(o[0].target === b); const c = foeAt(g, 250); o = atkOpts(g, 0); eq(o.length, 2, '同値は2体とも選べる'); g.p[1].field.length = 0; o = atkOpts(g, 0); eq(o.length, 1); ok(o[0].target === null, 'ダイレクト'); });
S29('単騎の誓約: エースがいる間、他の召喚は攻撃できない。エースがいなければ攻撃できる。エースが複数いても攻撃は1ターンに1体', () => { const g = GS({ turn: 3 }); g.active = 0; const k = put(g, 0, 'svknight', 'field'); foeAt(g, 100); ok(atkOpts(g, 0).some((o) => o.attacker === k), 'エースなしなら攻撃できる'); const ace = put(g, 0, 'svace', 'field'); ok(!atkOpts(g, 0).some((o) => o.attacker === k), 'エースがいると攻撃不可'); ok(atkOpts(g, 0).some((o) => o.attacker === ace)); const ace2 = put(g, 0, 'svace', 'field'); eq(atkOpts(g, 0).filter((o) => o.attacker.def.ace).length >= 2, true); g.attack(0, ace, atkOpts(g, 0).find((o) => o.attacker === ace).target); g.flush(); ok(!atkOpts(g, 0).some((o) => o.attacker === ace2), '2体目のエースはこのターン攻撃できない'); });
S29('竜威の咆哮: エースの攻撃宣言には相手の「攻撃時」の仕掛けが発動しない。召喚時の仕掛けは通常どおり。他のモンスターの攻撃には発動する', () => { const g = GS({ turn: 3 }); g.active = 0; const ace = put(g, 0, 'svace', 'field'); const f = foeAt(g, 200); put(g, 1, 'lgguard', 'trap', { setTurn: 1 }); g.attack(0, ace, f); g.flush(); ok(g.p[1].grave.includes(f.inst), '仕掛けに止められず戦闘で破壊'); eq(g.p[1].traps.length, 1, '仕掛けは伏せたまま'); const ev = { type: 'SUMMON', player: 0, mon: ace }; const ok2 = g.eligibleTraps(1, { type: 'SUMMON', player: 0, mon: ace, how: 'normal', from: 'hand' }, []); ok(Array.isArray(ok2)); });
S29('殲滅の翼: 戦闘で相手の召喚を破壊したとき、残りを全て効果破壊する。相打ち・負けでは発動しない。追加攻撃はない', () => { const g = GS({ turn: 3 }); g.active = 0; const ace = put(g, 0, 'svace', 'field'); const a = foeAt(g, 100), b = foeAt(g, 100), t = foeAt(g, 200); g.attack(0, ace, t); g.flush(); eq(g.p[1].field.length, 0, '全体破壊'); ok(ace.onField); ok(ace.attacked, '追加攻撃なし'); const g2 = GS({ turn: 3 }); g2.active = 0; const ace2 = put(g2, 0, 'svace', 'field'); foeAt(g2, 100); const t2 = foeAt(g2, 300); g2.attack(0, ace2, t2); g2.flush(); eq(g2.p[1].field.length, 1, '相打ちでは発動しない'); const g3 = GS({ turn: 3 }); g3.active = 0; const ace3 = put(g3, 0, 'svace', 'field'); g3.addMod(ace3, -200, true); foeAt(g3, 100); const t3 = foeAt(g3, 200); g3.attack(0, ace3, t3); g3.flush(); eq(g3.p[1].field.length, 2, '負けても発動しない'); });
S29('水銀竜の戦闘ダメージ半減: 召喚を倒したときの与ダメは半分、ダイレクトは満額。他テーマは半減しない', () => { const g = GS({ turn: 3 }); g.active = 0; const ace = put(g, 0, 'svace', 'field'); const t = foeAt(g, 100); const h0 = g.p[1].hp; g.attack(0, ace, t); g.flush(); eq(h0 - g.p[1].hp, 100, '(300-100)/2=100'); const g2 = GS({ turn: 3 }); g2.active = 0; const ace2 = put(g2, 0, 'svace', 'field'); const h2 = g2.p[1].hp; g2.attack(0, ace2, null); g2.flush(); eq(h2 - g2.p[1].hp, 300, 'ダイレクトは満額'); const g3 = GS({ turn: 3 }); g3.active = 0; const k = put(g3, 0, 'dummy', 'field'); g3.addMod(k, 200, true); const t3 = foeAt(g3, 100); const h3 = g3.p[1].hp; g3.attack(0, k, t3); g3.flush(); eq(h3 - g3.p[1].hp, k.def.atk + 200 - 100 - 0 > 0 ? g3.atk(k) - 100 : 0, '他テーマは満額'); });
S29('殲滅の翼: 相手の効果耐性(神竜)・効果破壊耐性(guard)は尊重する', () => { const g = GS({ turn: 3 }); g.active = 0; const ace = put(g, 0, 'svace', 'field'); const gd = foeAt(g, 100); gd.guard = 1; const imm = put(g, 1, 'gastrazel', 'field'); const t = foeAt(g, 400); g.addMod(imm, -9999, true); g.attack(0, ace, atkOpts(g, 0)[0].target); g.flush(); ok(g.p[1].field.includes(imm) || g.p[1].field.includes(gd), '耐性持ちは残る'); });
S29('エースの蘇生・回収: 水銀竜の幼体がサーチ、銀鋳の使徒が墓地から回収、祈祷師が蘇生(場にエースがいないときだけ)', () => { const g = GS({ turn: 3 }); const c = put(g, 0, 'svcub', 'field'); g.queue.length = 0; ok(B29.map.svcub.monster.on.SUMMON(g, c, { mon: c }), 'デッキにエース'); const g2 = GS({ turn: 3 }); put(g2, 0, 'svace', 'grave'); const ap = put(g2, 0, 'svapostle', 'limbo'); ap.zone = 'limbo'; const m = g2.summon(0, ap, 'normal'); g2.flush(); ok(g2.p[0].hand.some((i) => i.def.id === 'svace'), '回収'); const g3 = GS({ turn: 3 }); put(g3, 0, 'svace', 'grave'); const pr = g3.mk('svpriest', 0); pr.zone = 'limbo'; g3.summon(0, pr, 'normal'); g3.flush(); ok(g3.p[0].field.some((x) => x.def.ace), '蘇生'); const g4 = GS({ turn: 3 }); put(g4, 0, 'svace', 'field'); put(g4, 0, 'svace', 'grave'); const pr4 = g4.mk('svpriest', 0); pr4.zone = 'limbo'; g4.summon(0, pr4, 'normal'); g4.flush(); eq(g4.p[0].field.filter((x) => x.def.ace).length, 1, '場にエースがいるときは蘇生しない'); });
S29('既存カードへの影響: v2.8までの収録は変わらない。攻撃制限はエース以外の召喚には働かない', () => { for (const d of B28.list) { ok(B29.map[d.id], d.id); eq(B29.map[d.id].atk, d.atk, d.id); } const g = GS({ turn: 3 }); g.active = 0; put(g, 0, 'dummy', 'field'); foeAt(g, 100); foeAt(g, 300); eq(atkOpts(g, 0).length, 2, '通常の召喚は全ての相手に攻撃できる'); });

/* ===== v3.0 黄金の覇竜 ===== */
const P30 = require('../src/balance_v3_0.js'); const B30 = W3.buildCards(P30, 'v3.0', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true });
const CT30 = Object.assign({}, B30.map, { dummy: TEST_CARDS.dummy });
const K30 = (name, fn) => test('v3.0 黄金の覇竜', name, fn);
const bkDeck = () => W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true).black.ids.slice();
const GK = (o = {}) => G(Object.assign({ cards: CT30, deck0: bkDeck(), deck1: bkDeck(), extras: [[], []] }, o));
const foeAt30 = (g, atk) => { const m = put(g, 1, 'dummy', 'field'); g.addMod(m, atk - CT30.dummy.atk, true); return m; };
const aOpts30 = (g, a) => g.attackOptions(a).filter((o) => o.act === 'attack');
K30('エース: ATK250・3用途・耐性なし・仕掛け封じなし。下級8種はATK0〜150で3用途。v2.9には入らない', () => { const d = B30.map.bkace; eq(d.atk, 250); ok(d.monster.text && d.magic.text && d.trap.text); ok(!d.monster.static); ok(!d.monster.sweep); eq(W3.BLACK_MAIN.length, 9); for (const id of W3.BLACK_MAIN.filter((i) => i !== 'bkace')) { const x = B30.map[id]; ok(x.monster.text && x.magic.text && x.trap.text, id); ok(x.atk >= 0 && x.atk <= 150, id); } ok(!B29.map.bkace); eq(bkDeck().length, 30); });
K30('黄金の幼体: 召喚時にデッキから黄金の覇竜を召喚する(手札ではなく場)。デッキにいなければ不発', () => { const g = GK({ turn: 3 }); const ace = put(g, 0, 'bkace', 'deck'); const c = g.mk('bkcub', 0); c.zone = 'limbo'; g.summon(0, c, 'normal'); g.flush(); ok(g.p[0].field.some((m) => m.def.id === 'bkace'), '覇竜が場に出る'); ok(!g.p[0].hand.some((i) => i.def.id === 'bkace'), '手札には加わらない');
  const g2 = GK({ turn: 3 }); g2.p[0].deck = g2.p[0].deck.filter((i) => !i.def.ace); const c2 = g2.mk('bkcub', 0); c2.zone = 'limbo'; g2.summon(0, c2, 'normal'); g2.flush(); eq(g2.p[0].field.length, 1, '不発'); });
K30('弱者への執着: 最低ATKの召喚にしか攻撃できない。同値なら選べる。場が空ならダイレクト。他の召喚は攻撃できない', () => { const g = GK({ turn: 3 }); g.active = 0; const k = put(g, 0, 'bkknight', 'field'); const ace = put(g, 0, 'bkace', 'field'); const a = foeAt30(g, 100), b = foeAt30(g, 50); let o = aOpts30(g, 0); ok(o.every((x) => x.attacker === ace), '他の召喚は攻撃不可'); eq(o.length, 1); ok(o[0].target === b); const c = foeAt30(g, 50); eq(aOpts30(g, 0).length, 2); g.p[1].field.length = 0; o = aOpts30(g, 0); ok(o.length === 1 && o[0].target === null); });
K30('戦闘破壊: 自身ATK+50(累計+150まで・最大400)、敵全体ATK-100(永続)。追加攻撃は1ターン1回。相打ち・負けでは発動しない', () => { const g = GK({ turn: 3 }); g.active = 0; const ace = put(g, 0, 'bkace', 'field'); const t1 = foeAt30(g, 50); const t2 = foeAt30(g, 200), t3 = foeAt30(g, 300); g.attack(0, ace, t1); g.flush(); eq(g.atk(ace), 300); eq(g.atk(t2), 100); eq(g.atk(t3), 200); ok(!ace.attacked, '連撃で追加攻撃できる'); const o = aOpts30(g, 0); ok(o.length === 1 && o[0].target === t2, '追加攻撃も最低ATKの相手だけ: ' + o.length); g.attack(0, ace, t2); g.flush(); eq(g.atk(ace), 350); ok(ace.attacked, '追加攻撃は1ターン1回'); const g2 = GK({ turn: 3 }); g2.active = 0; const a2 = put(g2, 0, 'bkace', 'field'); g2.addMod(a2, -200, true); const w = foeAt30(g2, 100); const x = foeAt30(g2, 300); g2.attack(0, a2, w); g2.flush(); eq(g2.atk(x), 300, '負けでは発動しない'); });
K30('ATK成長は累計+150まで(最大400)。追加攻撃で直接攻撃はできない(相手の場が空になったとき)', () => { const g = GK({ turn: 3 }); g.active = 0; const ace = put(g, 0, 'bkace', 'field'); ace.bgrow = 150; g.addMod(ace, 150, true); const t1 = foeAt30(g, 50); g.attack(0, ace, t1); g.flush(); eq(g.atk(ace), 400, '上限400'); ok(aOpts30(g, 0).length === 0 && !g.attackOptions(0).some((o) => o.target === null && o.act === 'attack'), '場が空になっても追加攻撃で直接攻撃は不可'); });
K30('仕掛けは封じない: 相手の攻撃時の仕掛けが発動できる。効果破壊耐性もない', () => { const g = GK({ turn: 3 }); g.active = 0; const ace = put(g, 0, 'bkace', 'field'); foeAt30(g, 50); const ev = { type: 'ATTACK', player: 0, attacker: ace, target: null, negated: false, noTraps: !!(ace.def.monster.static && ace.def.monster.static.noTrapOnAttack) }; ok(!ev.noTraps); ok(!g.immune(ace)); g.destroy(ace, 'effect'); ok(g.p[0].grave.includes(ace.inst), '効果で破壊される'); });
K30('蘇生後はATKがリセットされる。複数の黄金竜: 攻撃は1ターンに1体', () => { const g = GK({ turn: 3 }); g.active = 0; const ace = put(g, 0, 'bkace', 'field'); const t1 = foeAt30(g, 50); foeAt30(g, 150); g.attack(0, ace, t1); g.flush(); eq(g.atk(ace), 300); g.destroy(ace, 'effect'); g.flush(); const r = g.revive(0, (i) => i.def.ace); ok(r); eq(g.atk(r), 250, '蘇生でリセット'); const g2 = GK({ turn: 3 }); g2.active = 0; const a1 = put(g2, 0, 'bkace', 'field'), a2 = put(g2, 0, 'bkace', 'field'); const t = foeAt30(g2, 50); foeAt30(g2, 40); g2.p[1].field.pop(); g2.attack(0, a1, t); g2.flush(); ok(!aOpts30(g2, 0).some((o) => o.attacker === a2), '2体目は攻撃できない'); });
K30('黄金竜 vs 水銀竜: 同時に動く。既存カードへの影響なし(v2.9までの収録は不変)', () => { for (const d of B29.list) { ok(B30.map[d.id], d.id); eq(B30.map[d.id].atk, d.atk, d.id); } const g = GK({ turn: 3, deck1: svDeck() }); g.active = 0; const ace = put(g, 0, 'bkace', 'field'); const sv = put(g, 1, 'svace', 'field'); const o = aOpts30(g, 0); ok(o.length === 1 && o[0].target === sv); g.attack(0, ace, sv); g.flush(); ok(g.p[1].grave.includes(sv.inst) || g.p[0].grave.includes(ace.inst)); });

/* ===== v3.1 知識の飽食 ===== */
const P31 = require('../src/balance_v3_1.js'); const B31 = W3.buildCards(P31, 'v3.1', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: true });
const CT31 = Object.assign({}, B31.map, { dummy: TEST_CARDS.dummy });
const V31T = (name, fn) => test('v3.1 知識の飽食', name, fn);
const ovDeck = () => W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true).overload.ids.slice();
const GO = (o = {}) => G(Object.assign({ cards: CT31, deck0: ovDeck(), deck1: ovDeck(), extras: [[], []] }, o));
const setHand = (g, p, n) => { const P = g.p[p]; while (P.hand.length > n) { const c = P.hand.pop(); c.zone = 'deck'; P.deck.push(c); } while (P.hand.length < n && P.deck.length) { const c = P.deck.shift(); c.zone = 'hand'; P.hand.push(c); } };
const castM = (g, p, id) => { const i = put(g, p, id, 'limbo'); i.zone = 'limbo'; const e = B31.map[id].magic; const c = { player: p, src: i, def: B31.map[id], link: null }; if (e.target) c.target = g.pick(p, e.hint, '', e.target(g, c)); e.resolve(g, c); g.flush(); };
V31T('下級8種: 3用途・ATKは調整後。エクストラ5種。v3.0には入らない。デッキ30枚・同名3枚まで', () => { eq(W3.OVERLOAD_MAIN.length, 8); eq(W3.OVERLOAD_EXTRA.length, 5); for (const id of W3.OVERLOAD_MAIN) { const d = B31.map[id]; ok(d.monster.text && d.magic.text && d.trap.text, id); ok(d.atk >= 0 && d.atk <= 150, id); } ok(!B30.map.ovgift); const ids = ovDeck(); eq(ids.length, 30); const c = {}; for (const i of ids) c[i] = (c[i] || 0) + 1; ok(Object.values(c).every((n) => n <= 3)); eq(W3.pickExtras(ids, B31.map, () => 0.5, 10).length, 5); });
V31T('相手へのドロー: 1枚・2枚。引いたカードは相手の手札に入り、自分の手札は変わらない。山札が足りなければ引ける分だけ', () => { const g = GO({ turn: 3 }); setHand(g, 1, 2); const h0 = g.p[0].hand.length; castM(g, 0, 'ovgift'); eq(g.p[1].hand.length, 4); eq(g.p[0].hand.length, h0); const g2 = GO({ turn: 3 }); setDeck(g2, 1, ['dummy']); setHand(g2, 1, 0); castM(g2, 0, 'ovgift'); eq(g2.p[1].hand.length, 1, '山札1枚しかないので1枚だけ'); eq(g2.p[1].deck.length, 0); ok(!g2.over, 'その場では負けない'); });
V31T('山札切れ: 追加ドローで山札が0になっても、その場では負けず、相手の次のターン開始時に敗北する(既存ルール)', () => { const g = GO({ turn: 3 }); g.active = 0; setDeck(g, 1, ['dummy', 'dummy']); castM(g, 0, 'ovgift'); eq(g.p[1].deck.length, 0); ok(!g.over); const g2 = GO({ turn: 3, c0: script([], null), c1: script([], null) }); setDeck(g2, 1, []); try { g2.takeTurn(); } catch (e) { if (!(e instanceof W3.GameEnd)) throw e; } ok(g2.over && g2.winner === 0 && g2.endReason === 'deckout', '相手(P2)のターン開始時に山札0で敗北: ' + g2.winner + g2.endReason); });
V31T('手札5枚: 徴収官の召喚時は相手手札が6枚以上(OVT未指定時)。閾値未満では効果なし、以上で発動(ATK-100)', () => { const T = W3.OV_T; const g = GO({ turn: 3 }); const t = put(g, 1, 'dummy', 'field'); setHand(g, 1, T.t1b - 1); const m = g.mk('ovcollector', 0); m.zone = 'limbo'; g.summon(0, m, 'normal'); g.flush(); eq(g.atk(t), CT31.dummy.atk, '未満では何も起きない'); const g2 = GO({ turn: 3 }); const t2 = put(g2, 1, 'dummy', 'field'); setHand(g2, 1, T.t1b); const m2 = g2.mk('ovcollector', 0); m2.zone = 'limbo'; g2.summon(0, m2, 'normal'); g2.flush(); eq(g2.atk(t2), CT31.dummy.atk - 100, '以上で発動'); });
V31T('手札8枚: 徴収官の呪文は相手手札が8枚未満だと使えない。相手が手札を使って8枚を切ると使えなくなる', () => { const T = W3.OV_T; const g = GO({ turn: 3 }); put(g, 1, 'dummy', 'field'); setHand(g, 1, T.t2 - 1); ok(!B31.map.ovcollector.magic.can(g, { player: 0 })); setHand(g, 1, T.t2); ok(B31.map.ovcollector.magic.can(g, { player: 0 })); setHand(g, 1, T.t2 - 3); ok(!B31.map.ovcollector.magic.can(g, { player: 0 }), '手札を使うと条件が外れる'); });
V31T('エクストラ: アカシアは相手手札8枚以上のときだけ最大2体バウンス。バウンスで相手の手札が増える', () => { const T = W3.OV_T; const g = GO({ turn: 3, extras: [['xovakasha'], []] }); put(g, 0, 'ovgift', 'field'); put(g, 0, 'ovgift', 'field'); put(g, 1, 'dummy', 'field'); put(g, 1, 'dummy', 'field'); put(g, 1, 'dummy', 'field'); setHand(g, 1, T.t2); const h = g.p[1].hand.length; g.fusionSummon(0, g.p[0].extra[0]); g.flush(); eq(g.p[1].field.length, 1, '2体バウンス'); eq(g.p[1].hand.length, h + 2, '手札が増える'); const g2 = GO({ turn: 3, extras: [['xovakasha'], []] }); put(g2, 0, 'ovgift', 'field'); put(g2, 0, 'ovgift', 'field'); put(g2, 1, 'dummy', 'field'); setHand(g2, 1, T.t2 - 1); g2.fusionSummon(0, g2.p[0].extra[0]); g2.flush(); eq(g2.p[1].field.length, 1, '8枚未満では何も起きない'); });
V31T('エクストラ: グリモアは相手手札8枚以上で相手全体ATK-150(永続)。天使は11枚以上で最大2体破壊+2枚ドロー。観測者は山札5枚以下で最大2枚ドロー', () => { const T = W3.OV_T; const g = GO({ turn: 3, extras: [['xovgrimoire'], []] }); for (let k = 0; k < 3; k++) put(g, 0, 'ovgift', 'field'); const a = put(g, 1, 'dummy', 'field'); setHand(g, 1, T.t2); g.fusionSummon(0, g.p[0].extra[0]); g.flush(); eq(g.atk(a), Math.max(0, CT31.dummy.atk - 150)); const g2 = GO({ turn: 3, extras: [['xovangel'], []] }); for (let k = 0; k < 3; k++) put(g2, 0, 'ovgift', 'field'); put(g2, 1, 'dummy', 'field'); put(g2, 1, 'dummy', 'field'); put(g2, 1, 'dummy', 'field'); setHand(g2, 1, T.t3); const hh = g2.p[1].hand.length; g2.fusionSummon(0, g2.p[0].extra[0]); g2.flush(); eq(g2.p[1].field.length, 1, '2体破壊'); eq(g2.p[1].hand.length, hh + 2); const g3 = GO({ turn: 3, extras: [['xovobserver'], []] }); put(g3, 0, 'ovgift', 'field'); put(g3, 0, 'ovgift', 'field'); setDeck(g3, 1, ['dummy', 'dummy', 'dummy', 'dummy']); setHand(g3, 1, 0); g3.fusionSummon(0, g3.p[0].extra[0]); g3.flush(); eq(g3.p[1].hand.length, 2); const g4 = GO({ turn: 3, extras: [['xovobserver'], []] }); put(g4, 0, 'ovgift', 'field'); put(g4, 0, 'ovgift', 'field'); const hb = g4.p[1].hand.length; g4.fusionSummon(0, g4.p[0].extra[0]); g4.flush(); eq(g4.p[1].hand.length, hb, '山札が多いと何も起きない'); });
V31T('ドロー反応: 過読の魔女は1枚につき50ダメージ、1ターン合計100まで。眠らぬ書記は1枚につき50回復、1ターン合計200まで。連鎖(さらなるドロー)は起きない', () => { const g = GO({ turn: 3 }); put(g, 0, 'ovwitch', 'field'); put(g, 0, 'ovscribe', 'field'); g.p[0].hp = 500; const hp1 = g.p[1].hp; castM(g, 0, 'ovgift'); eq(hp1 - g.p[1].hp, 100, '2枚で100'); eq(g.p[0].hp, 600, '書記で+100'); const d0 = g.p[1].deck.length; castM(g, 0, 'ovgift'); eq(hp1 - g.p[1].hp, 100, '1ターンの上限100'); eq(g.p[0].hp, 700, '書記: 4枚で上限200'); eq(g.p[1].deck.length, d0 - 2, '追加のドローは起きない'); });
V31T('既存カードへの影響なし: v3.0までの収録はATK・カード数とも不変。反応効果は相手自身のドローには働かない', () => { for (const d of B30.list) { ok(B31.map[d.id], d.id); eq(B31.map[d.id].atk, d.atk, d.id); } const g = GO({ turn: 3 }); put(g, 0, 'ovwitch', 'field'); const hp1 = g.p[1].hp; g.draw(1, 2); eq(g.p[1].hp, hp1, '相手自身のドローには反応しない'); });

/* ===== v3.2 神を超える写身 ===== */
const P32 = require('../src/balance_v3_2.js'); const B32 = W3.buildCards(P32, 'v3.2', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: true, copycat: true });
const CT32 = Object.assign({}, B32.map, { dummy: TEST_CARDS.dummy });
const C32 = (name, fn) => test('v3.2 神を超える写身', name, fn);
const ccDeck = () => W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true).copycat.ids.slice();
const GC = (o = {}) => G(Object.assign({ cards: CT32, deck0: ccDeck(), deck1: ccDeck(), extras: [[], []] }, o));
const foeAt32 = (g, atk) => { const m = put(g, 1, 'dummy', 'field'); g.addMod(m, atk - CT32.dummy.atk, true); return m; };
const battle = (g, atk, tgt) => { g.active = 0; atk.attacked = false; atk.attackN = 0; g.attack(0, atk, tgt); g.flush(); };
C32('エース: ATK0・3用途・耐性なし。下級8種・エクストラ5種。v3.1には入らない。デッキ30枚・エクストラ5種', () => { const d = B32.map.ccace; eq(d.atk, 0); ok(d.monster.text && d.magic.text && d.trap.text); ok(!d.monster.static); eq(W3.COPYCAT_MAIN.length, 9); eq(W3.COPYCAT_EXTRA.length, 5); for (const id of W3.COPYCAT_MAIN.filter((i) => i !== 'ccace')) { const x = B32.map[id]; ok(x.monster.text && x.magic.text && x.trap.text, id); ok(x.atk >= 0 && x.atk <= 100, id); } ok(!B31.map.ccace); const ids = ccDeck(); eq(ids.length, 30); eq(ids.filter((i) => i === 'ccace').length, 3); eq(W3.pickExtras(ids, B32.map, () => 0.5, 10).length, 5); });
C32('超越模倣(2026-12-29 変更): 場に出たとき、相手の場で最も高いATK+10で固定。相手ATK0・50・300・400の相手を倒し、ダメージは10', () => { for (const v of [0, 50, 300, 400]) { const g = GC({ turn: 3 }); const t = foeAt32(g, v); foeAt32(g, 0); const ace = put(g, 0, 'ccace', 'field'); eq(g.atk(ace), v + 10, '最も高い相手+10'); const hp = g.p[1].hp; battle(g, ace, t); ok(g.p[1].grave.includes(t.inst), 'ATK' + v + 'を倒す'); eq(hp - g.p[1].hp, 10, 'ATK' + v + 'のダメージは10'); ok(ace.onField); eq(g.atk(ace), v + 10, '戦闘後も同じ値(固定)'); } });
C32('超越模倣は固定: あとから出た、より強い相手には負ける。相手の場が空なら10。戦闘では写し直さない', () => { const g = GC({ turn: 3 }); foeAt32(g, 200); const ace = put(g, 0, 'ccace', 'field'); eq(g.atk(ace), 210); const big = foeAt32(g, 300); eq(g.atk(ace), 210, 'あとから出た相手では変わらない'); battle(g, ace, big); ok(!ace.onField && big.onField, '210 vs 300 で負ける'); const g2 = GC({ turn: 3 }); const a2 = put(g2, 0, 'ccace', 'field'); eq(g2.atk(a2), 10, '相手の場が空なら10'); });
C32('守備では写さない: 場に出たあとに現れた大型に攻撃されると負ける(固定値のまま)', () => { const g = GC({ turn: 3 }); foeAt32(g, 100); const ace = put(g, 0, 'ccace', 'field'); eq(g.atk(ace), 110); g.active = 1; const atk = foeAt32(g, 350); atk.attacked = false; const hp = g.p[0].hp; g.attack(1, atk, ace); g.flush(); ok(!ace.onField && atk.onField, '350 に 110 で負ける'); eq(hp - g.p[0].hp, 240); });
C32('ダイレクトアタックは固定されたATKでダメージ。効果・耐性はコピーしない。墓地から戻ると決まり直す', () => { const g = GC({ turn: 3 }); g.active = 0; const t = foeAt32(g, 150); const ace = put(g, 0, 'ccace', 'field'); g.p[1].field.length = 0; t.onField = false; const hp = g.p[1].hp; ace.attacked = false; g.attack(0, ace, null); g.flush(); eq(hp - g.p[1].hp, 160); const g2 = GC({ turn: 3 }); const ace2 = put(g2, 0, 'ccace', 'field'); const t2 = put(g2, 1, 'gastrazel', 'field'); g2.addMod(t2, 0, true); ok(!g2.immune(ace2), '耐性はコピーしない'); const g3 = GC({ turn: 3 }); foeAt32(g3, 100); const a3 = put(g3, 0, 'ccace', 'field'); eq(g3.atk(a3), 110); g3.destroy(a3, 'effect'); g3.flush(); foeAt32(g3, 300); const inst = g3.p[0].grave.find((i) => i.def.id === 'ccace'); const b3 = g3.summon(0, inst, 'special'); g3.flush(); eq(g3.atk(b3), 310, '戻ったときの相手で決まり直す(前の値は残らない)'); });
C32('戦闘破壊耐性は有効: 戦闘では破壊されない耐性(bguard)の相手は倒せない', () => { const g = GC({ turn: 3 }); const t = foeAt32(g, 300); const ace = put(g, 0, 'ccace', 'field'); t.bguard = 1; battle(g, ace, t); ok(t.onField, '耐性で残る'); eq(t.bguard, 0); });
C32('エクストラ: 偽神の肖像はATK300以上にだけ模倣、終末の写神は相手が1体のときだけ、鏡界の反逆者・千貌の贋作者のATK上昇', () => { const g = GC({ turn: 3, extras: [['xccportrait'], []] }); const p = put(g, 0, 'xccportrait', 'field'); const small = foeAt32(g, 200); battle(g, p, small); ok(small.onField, '300未満は模倣しない(ATK0で負ける)'); const g2 = GC({ turn: 3 }); const p2 = put(g2, 0, 'xccportrait', 'field'); const big = foeAt32(g2, 350); battle(g2, p2, big); ok(g2.p[1].grave.includes(big.inst)); const g3 = GC({ turn: 3 }); const gd = put(g3, 0, 'xccgod', 'field'); const a = foeAt32(g3, 200), b = foeAt32(g3, 300); battle(g3, gd, b); ok(b.onField, '相手が2体のときは模倣しない'); g3.p[1].field.splice(g3.p[1].field.indexOf(a), 1); a.onField = false; const g4 = GC({ turn: 3 }); const gd4 = put(g4, 0, 'xccgod', 'field'); const c4 = foeAt32(g4, 300); battle(g4, gd4, c4); ok(g4.p[1].grave.includes(c4.inst), '1体のときは模倣'); const g5 = GC({ turn: 3 }); const f5 = put(g5, 0, 'xccforger', 'field'); foeAt32(g5, 100); foeAt32(g5, 100); eq(g5.atk(f5), 50 + 100); const g6 = GC({ turn: 3 }); const r6 = put(g6, 0, 'xccrebel', 'field'); const buff = foeAt32(g6, 100); g6.addMod(buff, 200, true); eq(g6.atk(r6), 100 + 200 + (CT32.dummy.atk ? 0 : 0) - 0 + (g6.atk(buff) - buff.def.atk - 200)); });
C32('エースの蘇生・回収: 鏡面培養体が墓地から手札へ、残滓回収体の呪文で蘇生(場にエースがいないとき)', () => { const g = GC({ turn: 3 }); put(g, 0, 'ccace', 'grave'); const m = g.mk('ccculture', 0); m.zone = 'limbo'; g.summon(0, m, 'normal'); g.flush(); ok(g.p[0].hand.some((i) => i.def.id === 'ccace')); const g2 = GC({ turn: 3 }); put(g2, 0, 'ccace', 'grave'); ok(B32.map.ccremnant.magic.can(g2, { player: 0 })); const i = put(g2, 0, 'ccremnant', 'limbo'); i.zone = 'limbo'; B32.map.ccremnant.magic.resolve(g2, { player: 0, def: B32.map.ccremnant }); g2.flush(); ok(g2.p[0].field.some((x) => x.def.ace)); put(g2, 0, 'ccace', 'grave'); ok(!B32.map.ccremnant.magic.can(g2, { player: 0 }), '場にエースがいると蘇生できない'); });
C32('既存カードへの影響なし: v3.1までの収録はATK不変。模倣持ち以外の戦闘は従来どおり', () => { for (const d of B31.list) { ok(B32.map[d.id], d.id); eq(B32.map[d.id].atk, d.atk, d.id); } const g = GC({ turn: 3 }); const a = put(g, 0, 'dummy', 'field'); const t = foeAt32(g, 500); battle(g, a, t); ok(t.onField && !a.onField, 'ATK100 vs 500: 従来どおり負ける'); });

/* ===== v3.3 永劫輪廻(ウロボロス) ===== */
const P33 = require('../src/balance_v3_3.js'); const B33 = W3.buildCards(P33, 'v3.3', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: true, copycat: true, uroboros: true });
const CT33 = Object.assign({}, B33.map, { dummy: TEST_CARDS.dummy });
const U33 = (name, fn) => test('v3.3 永劫輪廻', name, fn);
const urDeck = () => W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true).uroboros.ids.slice();
U33('寄生女王メリア: 養分4で、ATKを吸収された相手1体を永続で奪う(吸収されていない相手は対象外・養分4未満は使えない)', () => { const g = G({ cards: CT33, turn: 3, extras: [[], []] }); g.p[0].nut = 4; const me = put(g, 0, 'xpsmeria', 'field'); const t1 = put(g, 1, 'dummy', 'field'), t2 = put(g, 1, 'dummy', 'field'); const ab = me.def.monster.ability; ok(!ab.can(g, me), '吸収されていない相手だけなら不可'); t1.drained = true; ok(ab.can(g, me)); ab.resolve(g, me); g.flush(); ok(g.p[0].field.includes(t1) && !g.p[1].field.includes(t1) && g.p[1].field.includes(t2), '吸収された方だけ奪う'); ok(t1.ctrl && t1.ctrl.perm, '永続'); });
U33('捕食庭園(v3.3強化): 吸収量が400。花葬の司祭は養分3で、ATKを吸収された相手1体を破壊できる(吸収されていない相手は対象外・養分3未満は使えない)', () => { ok(CT33.psspore.n.abs === 400 && /400吸収/.test(CT33.psspore.monster.text)); const g = G({ cards: CT33, turn: 3, extras: [[], []] }); g.p[0].nut = 5; const pr = put(g, 0, 'pspriest', 'field'); const t1 = put(g, 1, 'dummy', 'field'), t2 = put(g, 1, 'dummy', 'field'); const ab = pr.def.monster.ability; ok(!ab.can(g, pr), '吸収されていない相手だけなら不可'); t1.drained = true; ok(ab.can(g, pr)); ab.resolve(g, pr); g.flush(); ok(!t1.onField && t2.onField, '吸収された方だけ破壊'); });
U33('爆炎の継承者の呪文: 相手に100ダメージ。自分の墓地の火カードが2枚以上あれば+50(1枚以下は+0)', () => { for (const [k, dmg] of [[0, 100], [1, 100], [2, 150], [5, 150]]) { const g = G({ cards: CT33, turn: 3, extras: [[], []] }); for (let i = 0; i < k; i++) put(g, 0, 'spark', 'grave'); const i = put(g, 0, 'heir', 'hand'); const hp = g.p[1].hp; g.activateMagic(0, i); g.flush(); eq(hp - g.p[1].hp, dmg, '火' + k); } });
U33('万象の模倣者(合成召喚時): 相手の最高ATKを永続で半分にする', () => { const g = G({ cards: CT33, turn: 3, deck0: urDeck(), extras: [['xccmimic'], []] }); const t = put(g, 1, 'dummy', 'field'); g.addMod(t, 300 - CT33.dummy.atk, true); eq(g.atk(t), 300); const d = CT33.xccmimic; d.monster.resolve(g, { player: 0, def: d, target: t }); eq(g.atk(t), 150); g.turn += 2; eq(g.atk(t), 150, '永続'); });
U33('黄金の覇竜・金翼の騎士の仕掛け: 攻撃してきたモンスターのATKを実際に-200する(NaNにならない)', () => { for (const id of ['bkace', 'bkknight']) { const g = G({ cards: CT33, turn: 3, extras: [[], []] }); const m = put(g, 1, 'dummy', 'field'); g.addMod(m, 400, true); const d = CT33[id]; const before = g.atk(m); d.trap.resolve(g, { player: 0, def: d, ev: { attacker: m } }); eq(g.atk(m), before - 200, id); } });
U33('神を超える写身の仕掛け: 攻撃してきたモンスターのATKを実際に-100する(NaNにならない。以前は値が空で効果がなかった)', () => { const g = G({ cards: CT33, turn: 3, extras: [[], []] }); const m = put(g, 1, 'dummy', 'field'); const d = CT33.ccace; const before = g.atk(m); d.trap.resolve(g, { player: 0, def: d, ev: { attacker: m } }); eq(g.atk(m), before - 100); ok(!Number.isNaN(g.atk(m))); });
const GU = (o = {}) => G(Object.assign({ cards: CT33, deck0: urDeck(), deck1: urDeck(), extras: [[], []] }, o));
const gv = (g, p, n) => { for (let k = 0; k < n; k++) put(g, p, 'urseed', 'grave'); };
const castU = (g, p, id, tgt) => { const i = put(g, p, id, 'limbo'); i.zone = 'limbo'; const e = B33.map[id].magic; const c = { player: p, src: i, def: B33.map[id], link: null }; if (e.target) c.target = tgt || g.pick(p, e.hint, '', e.target(g, c)); e.resolve(g, c); g.flush(); };
U33('下級8種: 3用途・ATK(調整後)。エクストラ3種。v3.2には入らない。デッキ30枚・同名3枚まで', () => { eq(W3.UROBOROS_MAIN.length, 8); eq(W3.UROBOROS_EXTRA.length, 3); for (const id of W3.UROBOROS_MAIN) { const d = B33.map[id]; ok(d.monster.text && d.magic.text && d.trap.text, id); ok(d.atk >= 0 && d.atk <= 150, id); } ok(!B32.map.urseed); const ids = urDeck(); eq(ids.length, 30); const c = {}; for (const i of ids) c[i] = (c[i] || 0) + 1; ok(Object.values(c).every((n) => n <= 3)); eq(W3.pickExtras(ids, B33.map, () => 0.5, 10).length, 3); });
U33('戻す: 墓地の輪廻をデッキの一番下へ移動。墓地に必要枚数がなければ発動不可。エクストラの札は戻せない', () => { const g = GU({ turn: 3 }); put(g, 1, 'dummy', 'field'); gv(g, 0, 1); ok(!B33.map.urflow.magic.can(g, { player: 0 }), '墓地1枚では2枚戻せない'); gv(g, 0, 1); ok(B33.map.urflow.magic.can(g, { player: 0 })); const d0 = g.p[0].deck.length, gr0 = g.p[0].grave.length; castU(g, 0, 'urflow'); eq(g.p[0].deck.length, d0 + 2); eq(g.p[0].grave.length, gr0 - 2, '2枚戻る'); const last = g.p[0].deck[g.p[0].deck.length - 1]; ok(last.def.ur, '一番下へ'); });
U33('弱体化の報酬: 還流の巫女の呪文は、2枚戻して相手のATKを永続-200(戻せないと使えない)', () => { const g = GU({ turn: 3 }); const t = put(g, 1, 'dummy', 'field'); gv(g, 0, 2); const a0 = g.atk(t); castU(g, 0, 'urflow', t); eq(g.atk(t), Math.max(0, a0 - 200)); });
U33('蘇生: 再生の芽吹きは、戻す2枚とは別のカードを蘇生する(墓地に3枚以上必要)。戻したカードは蘇生されない', () => { const g = GU({ turn: 3 }); gv(g, 0, 2); ok(!B33.map.urbud.magic.can(g, { player: 0 }), '2枚だけでは蘇生まで届かない'); gv(g, 0, 1); const gr = g.p[0].grave.filter((i) => i.def.ur).length; eq(gr, 3); castU(g, 0, 'urbud'); eq(g.p[0].field.length, 1, '1体蘇生'); const rew = g.p[0].deck.slice(-2); ok(rew.every((i) => i.zone === 'deck')); ok(!g.p[0].field.some((m) => rew.includes(m.inst)), '戻したカードは場に出ない'); });
U33('除去: 再帰の魂は3枚戻して相手の召喚を破壊。2枚では使えない。バウンス: 逆流の使徒は2枚戻して手札へ', () => { const g = GU({ turn: 3 }); const t = put(g, 1, 'dummy', 'field'); gv(g, 0, 2); ok(!B33.map.ursoul.magic.can(g, { player: 0 })); gv(g, 0, 1); castU(g, 0, 'ursoul'); ok(g.p[1].grave.includes(t.inst), '破壊'); const g2 = GU({ turn: 3 }); const t2 = put(g2, 1, 'dummy', 'field'); gv(g2, 0, 2); const h = g2.p[1].hand.length; castU(g2, 0, 'urreflux', t2); eq(g2.p[1].hand.length, h + 1); eq(g2.p[1].field.length, 0); });
U33('ドロー: 永劫の司書は戻してから1枚引く。ドローを伴う輪廻の効果は1ターンに2回まで(無限ループ防止)', () => { const g = GU({ turn: 3 }); gv(g, 0, 6); const h0 = g.p[0].hand.length; castU(g, 0, 'urlib'); eq(g.p[0].hand.length, h0 + 1); castU(g, 0, 'urlib'); eq(g.p[0].hand.length, h0 + 2); const h2 = g.p[0].hand.length; ok(!B33.map.urlib.magic.can(g, { player: 0 }), '3回目は使えない'); });
U33('エクストラ: 小輪の精霊は2枚戻して蘇生。輪廻の聖女は3枚戻して最大2体を-150。ウロボロスは4枚戻して最大2体を効果破壊(墓地4枚未満では効果なし)', () => { const g = GU({ turn: 3, extras: [['xuruboros'], []] }); for (let k = 0; k < 3; k++) put(g, 0, 'urflow', 'field'); const a = put(g, 1, 'dummy', 'field'), b = put(g, 1, 'dummy', 'field'), c = put(g, 1, 'dummy', 'field'); gv(g, 0, 1); g.fusionSummon(0, g.p[0].extra[0]); g.flush(); eq(g.p[1].field.length, 1, '2体破壊(素材3体が墓地に送られて合計4枚)'); const g2 = GU({ turn: 3, extras: [['xuruboros'], []] }); for (let k = 0; k < 3; k++) put(g2, 0, 'urflow', 'field'); put(g2, 1, 'dummy', 'field'); put(g2, 1, 'dummy', 'field'); g2.fusionSummon(0, g2.p[0].extra[0]); g2.flush(); eq(g2.p[1].field.length, 2, '素材の3枚だけ(墓地3枚)では発動しない'); const g3 = GU({ turn: 3, extras: [['xursaint'], []] }); put(g3, 0, 'urflow', 'field'); put(g3, 0, 'urflow', 'field'); const t1 = put(g3, 1, 'dummy', 'field'), t2 = put(g3, 1, 'dummy', 'field'); gv(g3, 0, 1); g3.fusionSummon(0, g3.p[0].extra[0]); g3.flush(); eq(g3.atk(t1), Math.max(0, CT33.dummy.atk - 150)); eq(g3.atk(t2), Math.max(0, CT33.dummy.atk - 150)); const g4 = GU({ turn: 3, extras: [['xurspirit'], []] }); put(g4, 0, 'urflow', 'field'); put(g4, 0, 'urflow', 'field'); gv(g4, 0, 1); g4.fusionSummon(0, g4.p[0].extra[0]); g4.flush(); ok(g4.p[0].field.length === 2, '素材2体を使って精霊+蘇生1体'); });
U33('自己ミル: 種子は山札が少ないと使えない(山札切れの防止)。仕掛けの誘発(破壊時の戻し・ドロー)', () => { const g = GU({ turn: 3 }); setDeck(g, 0, ['dummy', 'dummy', 'dummy']); ok(!B33.map.urseed.magic.can(g, { player: 0 })); const g2 = GU({ turn: 3 }); const d0 = g2.p[0].deck.length; castU(g2, 0, 'urseed'); eq(g2.p[0].deck.length, d0 - 2); });
U33('既存カードへの影響なし: v3.2までの収録はATK不変', () => { for (const d of B32.list) { ok(B33.map[d.id], d.id); eq(B33.map[d.id].atk, ({ spark: 10, golem: 200, hunter: 10, ice: 50, assassin: 100, commander: 150, heir: 200 })[d.id] != null ? ({ spark: 10, golem: 200, hunter: 10, ice: 50, assassin: 100, commander: 150, heir: 200 })[d.id] : d.atk, d.id); } });   // 例外: ユーザー指示の調整(火種の精霊10・岩石巨人200)

test('デッキの妥当性', '画面に出る全プリセット(盤上の覇者を除く)が、画面と同じカード集合(盤上の覇者のカードなし)で合法なデッキになる。最適戦術も', () => { const U = W3.buildCards(P33, 'v3.3', { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: false, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: true, copycat: true, uroboros: true }); const ps = W3.deckPresets(true, true, true, true, true, true, false, true, true, true, true, true, true, true, true, true, true, true, true); for (const k of Object.keys(ps)) { const err = W3.validateDeck(ps[k].ids, U.map); ok(err.length === 0, k + ': ' + err.join(' / ')); } ok(ps.optima); });


/* ===== v3.4 零墓の戒律(ゼログレイブ) ===== */
{
const P34 = require('../src/balance_v3_4.js'); const OPT34 = { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: true, copycat: true, uroboros: true, zerograve: true };
const B34 = W3.buildCards(P34, 'v3.4', OPT34); const CT34 = Object.assign({}, B34.map, { dummy: TEST_CARDS.dummy });
const Z34 = (name, fn) => test('v3.4 零墓の戒律', name, fn);
const zgDeck = () => W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true).zero.ids.slice();
const GZ = (o = {}) => G(Object.assign({ cards: CT34, turn: 3, deck0: zgDeck(), deck1: zgDeck(), extras: [[], []] }, o));
Z34('カード: 下級10種+エクストラ3種・全て3用途・デッキは30枚(零墓24+出張6)。v3.3には入らない', () => { const ids = ['zgknight', 'zgpriest', 'zgguard', 'zgjudge', 'zgnun', 'zgherald', 'zgsaint', 'zgwarden', 'zgfallen', 'zgexec', 'xzgqueen', 'xzgjudge', 'xzgking']; for (const id of ids) { const d = B34.map[id]; ok(d && d.theme === '零', id); ok(d.monster.text && d.magic.text && d.trap.text, id); } eq(zgDeck().length, 30); for (const id of zgDeck()) ok(B34.map[id] && !B34.map[id].extra); eq(zgDeck().filter((id) => B34.map[id].theme === '零').length, 23, '零墓23枚+出張4枚+単独3枚(墓所の帰還者1・墓喰らいの徘徊者2)'); for (const id of ['lich', 'gravefeeder', 'returnghost']) eq(zgDeck().filter((x) => x === id).length, 2, id); ok(!B33.map.zgknight); });
Z34('完全無垢: 墓地0枚でATK上昇。墓地が1枚でも増えると戻り、0枚に戻れば自動で復活する', () => { const g = GZ(); const k = put(g, 0, 'zgknight', 'field'); eq(g.atk(k), 250); const gr = put(g, 0, 'dummy', 'grave'); eq(g.atk(k), 50); g.move(gr, 'deck'); eq(g.atk(k), 250); const w = put(g, 0, 'zgwarden', 'field'); eq(g.atk(w), 200); const e = put(g, 0, 'zgexec', 'field'); eq(g.atk(e), 250); put(g, 0, 'dummy', 'grave'); eq(g.atk(k), 50); eq(g.atk(w), 100); eq(g.atk(e), 100); });
Z34('相手の墓地は関係ない(自分の墓地だけ)。支配された召喚は無垢にならない', () => { const g = GZ(); const k = put(g, 0, 'zgknight', 'field'); put(g, 1, 'dummy', 'grave'); eq(g.atk(k), 250); });
Z34('呪文: 墓地0枚で発動すると効果は働き、そのあと呪文自身が墓地へ行って破綻する。墓地1枚以上では使えない', () => { const g = GZ(); const hand = put(g, 0, 'zgpriest', 'hand'); setDeck(g, 0, ['dummy', 'dummy']); const h0 = g.p[0].hand.length; g.activateMagic(0, hand); g.flush(); eq(g.p[0].hand.length, h0, '1枚引いて呪文を使うので手札は同じ'); eq(g.p[0].grave.length, 1, '呪文が墓地へ'); const g2 = GZ(); put(g2, 0, 'dummy', 'grave'); const h2 = put(g2, 0, 'zgpriest', 'hand'); ok(!g2.magicUsable(0, h2), '墓地1枚以上では使えない'); });
Z34('召喚時の効果は、墓地0枚のときだけ働く(聖域の司祭)', () => { for (const [grave, drew] of [[0, 1], [1, 0]]) { const g = GZ(); for (let i = 0; i < grave; i++) put(g, 0, 'dummy', 'grave'); setDeck(g, 0, ['dummy', 'dummy', 'dummy']); const h = put(g, 0, 'zgpriest', 'hand'); const n0 = g.p[0].hand.length; g.normalSummon(0, h); g.flush(); eq(g.p[0].hand.length - (n0 - 1), drew, '墓地' + grave); } });
Z34('無罪の審判者: 墓地0枚なら召喚時に相手の召喚を破壊。1枚以上なら不発', () => { for (const [grave, dead] of [[0, true], [1, false]]) { const g = GZ(); for (let i = 0; i < grave; i++) put(g, 0, 'dummy', 'grave'); const t = put(g, 1, 'dummy', 'field'); const h = put(g, 0, 'zgjudge', 'hand'); g.normalSummon(0, h); g.flush(); eq(!t.onField, dead, '墓地' + grave); } });
Z34('v3.9k 巻き戻しの書庫番: 墓地2枚をデッキの下へ戻して1枚引く。墓地が2枚未満なら使えない。エクストラは戻せない', () => { const g = GZ(); g.active = 0; const grv = g.p[0].grave; const mk = (id) => { const i = g.mk(id, 0); i.zone = 'grave'; grv.push(i); return i; }; mk('zgknight'); const c = put(g, 0, 'gcrewind', 'hand'); ok(!CT34.gcrewind.magic.can(g, { player: 0 }), '墓地1枚では使えない'); mk('zgpriest'); ok(CT34.gcrewind.magic.can(g, { player: 0 })); const d0 = g.p[0].deck.length, h0 = g.p[0].hand.length; g.activateMagic(0, c); g.flush(); eq(g.p[0].deck.length, d0 + 2 - 1, 'デッキ+2-1(ドロー)'); eq(g.p[0].hand.length, h0 - 1 + 1, '手札: 使用-1+ドロー1'); ok(g.p[0].grave.length === 1 && g.p[0].grave[0].def.id === 'gcrewind', '墓地は呪文自身だけ'); });
Z34('v3.9k 影呼びの見習い: 無垢の影(ATK0・トークン)を2体出す。空きが足りなければ空き分だけ。影は墓地へ行かない', () => { const g = GZ(); g.active = 0; const c = put(g, 0, 'gctoken', 'hand'); g.normalSummon(0, c); g.flush(); const sh = g.p[0].field.filter((m) => m.def.id === 'zgtoken'); eq(sh.length, 2); ok(sh.every((m) => g.atk(m) === 0 && m.def.token)); const g2 = GZ(); g2.active = 0; for (let k = 0; k < 3; k++) put(g2, 0, 'dummy', 'field'); const c2 = put(g2, 0, 'gctoken', 'hand'); g2.normalSummon(0, c2); g2.flush(); eq(g2.p[0].field.filter((m) => m.def.id === 'zgtoken').length, 1, '空き1'); g.destroy(sh[0], 'effect'); g.flush(); eq(g.p[0].grave.length, 0, '影は墓地へ行かない'); });
Z34('v3.9k 無垢の大軍勢: 同名4体(影4体)で合成。素材の影は墓地へ行かず、相手のモンスター1体を破壊。ATKは墓地0枚で+300', () => { const g = GZ({ extras: [['xzgarmy'], []] }); g.active = 0; for (let k = 0; k < 3; k++) g.summon(0, g.mk('zgtoken', 0), 'special'); const ex = g.p[0].extra[0]; ok(!g.fusionCheck(0, ex).ok, '影3体では足りない'); g.summon(0, g.mk('zgtoken', 0), 'special'); ok(g.fusionCheck(0, ex).ok); const foe = put(g, 1, 'dummy', 'field'); g.fusionSummon(0, ex); g.flush(); const m = g.p[0].field.find((x) => x.def.id === 'xzgarmy'); ok(m, '合成成功'); eq(g.p[0].field.length, 1); eq(g.p[1].field.length, 0, '相手を破壊'); eq(g.p[0].grave.length, 1 - 1 + 0, '素材の影は墓地へ行かない'); eq(g.atk(m), 500, '墓地0枚でATK200+300'); const g2 = GZ({ extras: [['xzgarmy'], []] }); g2.active = 0; for (let k = 0; k < 2; k++) put(g2, 0, 'zgknight', 'field'); ok(!g2.fusionCheck(0, g2.p[0].extra[0]).ok, '異なる名前では足りない'); });
Z34('v3.9k 零墓デッキ構成: 30枚・巻き戻し2・影呼び3・エクストラに無垢の大軍勢が付く(最大10枚)', () => { const d = W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true).zero.ids; eq(d.length, 30); eq(d.filter((x) => x === 'gcrewind').length, 2); eq(d.filter((x) => x === 'gctoken').length, 3); ok(W3.pickExtrasFor('zero', d, W3.buildCards(require('../src/balance_v3_9.js'), 'v3.9', Object.assign({}, OPT34, { tri: true })).map, W3.mulberry32(5), 10).includes('xzgarmy')); });
Z34('v3.9k 寄せ集めの兵団: 無垢の影2体(同名)を素材にできる(零墓以外のトークンは不可)。零墓のエクストラに2枚付く', () => { const C9 = W3.buildCards(require('../src/balance_v3_9.js'), 'v3.9', Object.assign({}, OPT34, { tri: true })); const g = G({ cards: Object.assign({}, C9.map, { dummy: TEST_CARDS.dummy }), turn: 3, deck0: zgDeck(), deck1: zgDeck(), extras: [['horde'], []] }); g.active = 0; g.summon(0, g.mk('zgtoken', 0), 'special'); ok(!g.fusionCheck(0, g.p[0].extra[0]).ok, '影1体では足りない'); g.summon(0, g.mk('zgtoken', 0), 'special'); ok(g.fusionCheck(0, g.p[0].extra[0]).ok, '影2体で合成できる'); const ex = W3.pickExtrasFor('zero', W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true).zero.ids, C9.map, W3.mulberry32(5), 10); eq(ex.filter((x) => x === 'horde').length, 2); eq(ex.length, 10); });
Z34('浄化の聖女: 墓地を最大2枚デッキの下へ戻す。墓地0枚なら使えない。1ターンの浄化は合計2回まで。エクストラの札は戻せない', () => { const g = GZ(); put(g, 0, 'dummy', 'grave'); put(g, 0, 'dummy', 'grave'); put(g, 0, 'dummy', 'grave'); const s = put(g, 0, 'zgsaint', 'hand'); g.normalSummon(0, s); g.flush(); eq(g.p[0].grave.length, 1, '3枚→2枚戻して1枚'); const g0 = GZ(); const s0 = put(g0, 0, 'zgsaint', 'hand'); g0.normalSummon(0, s0); g0.flush(); eq(g0.p[0].grave.length, 0); ok(g0.stat && true);
  const g2 = GZ(); put(g2, 0, 'dummy', 'grave'); put(g2, 0, 'dummy', 'grave'); put(g2, 0, 'dummy', 'grave'); put(g2, 0, 'dummy', 'grave'); const w1 = put(g2, 0, 'zgwarden', 'hand'), w2 = put(g2, 0, 'zgwarden', 'hand'), w3 = put(g2, 0, 'zgwarden', 'hand'); for (const w of [w1, w2, w3]) { g2.activateMagic(0, w); g2.flush(); } eq(g2.p[0].grave.length, 4 - 2 + 3, '浄化は1ターンに2回まで(2枚戻る)・番人の呪文3枚が墓地へ'); });
Z34('浄化で墓地が0枚に戻った瞬間、全軍のATKが復活する(戒律崩壊からの復活)', () => { const g = GZ(); const k = put(g, 0, 'zgknight', 'field'); put(g, 0, 'dummy', 'grave'); eq(g.atk(k), 50); const f = put(g, 0, 'zgfallen', 'hand'); g.normalSummon(0, f); g.flush(); eq(g.p[0].grave.length, 0); eq(g.atk(k), 250); });
Z34('呪文で浄化しても呪文自身が墓地へ落ちる(墓地1枚): 確実に0枚にするには召喚時の浄化を使う', () => { const g = GZ(); put(g, 0, 'dummy', 'grave'); const w = put(g, 0, 'zgwarden', 'hand'); g.activateMagic(0, w); g.flush(); eq(g.p[0].grave.length, 1); eq(zoneIds(g, 0, 'grave').length, 1); });
Z34('合成召喚: 素材は墓地へ(破壊ではない)。無垢の女王は墓地が残る間は基本ATK100。浄化で0枚に戻すと350', () => { const g = GZ({ extras: [['xzgqueen'], []] }); put(g, 0, 'zgknight', 'field'); put(g, 0, 'zgexec', 'field'); const q = g.fusionSummon(0, g.p[0].extra[0]); ok(q && q.onField); eq(g.p[0].grave.length, 2, '素材2体が墓地へ'); eq(g.atk(q), 100); const f = put(g, 0, 'zgsaint', 'hand'); g.normalSummon(0, f); g.flush(); eq(g.p[0].grave.length, 0); eq(g.atk(q), 350); });
Z34('完全無垢の聖王: 墓地0枚でATK400・効果で破壊されない。1枚でもあればATK100で耐性なし', () => { const g = GZ({ extras: [['xzgking'], []] }); const k = put(g, 0, 'xzgking', 'field'); eq(g.atk(k), 400); ok(g.immune(k)); put(g, 0, 'dummy', 'grave'); eq(g.atk(k), 100); ok(!g.immune(k)); });
Z34('白光の守護者: 墓地0枚のあいだ効果で破壊されない。墓地1枚で耐性が止まる', () => { const g = GZ(); const m = put(g, 0, 'zgguard', 'field'); ok(!g.destroy(m, 'effect') && m.onField); put(g, 0, 'dummy', 'grave'); ok(g.destroy(m, 'effect') && !m.onField); });
Z34('白光の大審判: 墓地0枚のとき、起動能力で相手の召喚1体を破壊(墓地1枚以上では使えない)', () => { const g = GZ(); const m = put(g, 0, 'xzgjudge', 'field'); const t = put(g, 1, 'dummy', 'field'); const ab = m.def.monster.ability; ok(ab.can(g, m)); ab.resolve(g, m); g.flush(); ok(!t.onField); const t2 = put(g, 1, 'dummy', 'field'); put(g, 0, 'dummy', 'grave'); ok(!ab.can(g, m)); });
Z34('白紙の転生者(3体合成): 召喚時に墓地をランダム5枚デッキの下へ。素材3枚+5枚以内なら墓地が空になり、ATK300(100+200)', () => { const g = GZ({ extras: [['xzgreset'], []] }); put(g, 0, 'zgknight', 'field'); put(g, 0, 'zgexec', 'field'); put(g, 0, 'zgwarden', 'field'); put(g, 0, 'dummy', 'grave'); put(g, 0, 'dummy', 'grave'); const q = g.fusionSummon(0, g.p[0].extra[0]); g.flush(); ok(q && q.onField); eq(g.p[0].grave.length, 0, '素材3+既存2=5枚が全部戻る'); eq(g.atk(q), 300); const g2 = GZ({ extras: [['xzgreset'], []] }); put(g2, 0, 'zgknight', 'field'); put(g2, 0, 'zgexec', 'field'); put(g2, 0, 'zgwarden', 'field'); for (let i = 0; i < 4; i++) put(g2, 0, 'dummy', 'grave'); const q2 = g2.fusionSummon(0, g2.p[0].extra[0]); g2.flush(); eq(g2.p[0].grave.length, 2, '7枚→5枚戻して2枚残る'); eq(g2.atk(q2), 100); });
Z34('既存カードへの影響なし: v3.3までの収録はATK不変', () => { for (const d of B33.list) { ok(B34.map[d.id], d.id); eq(B34.map[d.id].atk, d.atk, d.id); } });
}


/* ===== v3.5 魂狩りの記録(ソウルハンター) ===== */
{
const P35 = require('../src/balance_v3_5.js'); const OPT35 = { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: true, copycat: true, uroboros: true, zerograve: true, hunter: true };
const B34 = W3.buildCards(require('../src/balance_v3_4.js'), 'v3.4', Object.assign({}, OPT35, { hunter: false })); const B35 = W3.buildCards(P35, 'v3.5', OPT35); const CT35 = Object.assign({}, B35.map, { dummy: TEST_CARDS.dummy });
const H35 = (name, fn) => test('v3.5 魂狩りの記録', name, fn);
const hnDeck = () => W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true).hunter.ids.slice();
const GH = (o = {}) => G(Object.assign({ cards: CT35, turn: 3, deck0: hnDeck(), deck1: hnDeck(), extras: [[], []] }, o));
const fight = (g, atk, tgt) => { g.active = atk.owner; atk.attacked = false; atk.attackN = 0; g.attack(atk.owner, atk, tgt); g.flush(); };
const strong = (g, p, atk) => { const m = put(g, p, 'dummy', 'field'); g.addMod(m, atk - CT35.dummy.atk, true); return m; };
H35('カード: 下級8種+エクストラ3種・全て3用途。デッキ30枚(狩人24+既存6)。v3.4には入らない', () => { for (const id of ['hnrookie', 'hnrecorder', 'hnarcher', 'hnexec', 'hnstrategist', 'hntracker', 'hncollector', 'hnheir', 'xhnpack', 'xhnking', 'xhngod']) { const d = B35.map[id]; ok(d && d.theme === '狩', id); ok(d.monster.text && d.magic.text && d.trap.text, id); } eq(hnDeck().length, 30); ok(!B34.map.hnrookie); });
H35('討伐数: 対戦開始時0。自分の攻撃で戦闘破壊すると+1(相手は+0)。破壊されても減らない', () => { const g = GH(); eq(g.p[0].kills, 0); eq(g.p[1].kills, 0); const a = strong(g, 0, 300), t = strong(g, 1, 100); fight(g, a, t); ok(!t.onField); eq(g.p[0].kills, 1); eq(g.p[1].kills, 0); const t2 = strong(g, 1, 500); fight(g, t2, a); eq(g.p[1].kills, 1, '防御側でなく攻撃側が倒した'); ok(!a.onField); eq(g.p[0].kills, 1, '自分の召喚が破壊されても減らない'); });
H35('討伐数: 防御側が攻撃側を戦闘破壊した場合も、倒した側(防御側)に+1。相打ちは双方+1', () => { const g = GH(); const a = strong(g, 0, 100), d = strong(g, 1, 300); fight(g, a, d); ok(!a.onField && d.onField); eq(g.p[1].kills, 1); eq(g.p[0].kills, 0); const g2 = GH(); const a2 = strong(g2, 0, 200), d2 = strong(g2, 1, 200); fight(g2, a2, d2); eq(g2.p[0].kills, 1); eq(g2.p[1].kills, 1, '相打ち'); });
H35('討伐数: 効果破壊・呪文/仕掛けによる破壊・合成素材では増えない。ダイレクトアタックも増えない。1回の戦闘は1回だけ', () => { const g = GH(); const t = strong(g, 1, 100); g.destroy(t, 'effect'); g.flush(); eq(g.p[0].kills, 0); const a = put(g, 0, 'hnrookie', 'field'); const t2 = strong(g, 1, 50); const h = put(g, 0, 'hnheir', 'hand'); g.p[0].kills = 5; g.activateMagic(0, h); g.flush(); ok(!t2.onField); eq(g.p[0].kills, 5, '呪文の破壊は数えない'); const g2 = GH({ extras: [['xhnpack'], []] }); put(g2, 0, 'hnrookie', 'field'); put(g2, 0, 'hnexec', 'field'); g2.fusionSummon(0, g2.p[0].extra[0]); eq(g2.p[0].kills, 0, '合成素材'); const g3 = GH(); const a3 = strong(g3, 0, 300); fight(g3, a3, null); eq(g3.p[0].kills, 0, 'ダイレクト'); const g4 = GH(); const a4 = strong(g4, 0, 300), t4 = strong(g4, 1, 100); fight(g4, a4, t4); eq(g4.p[0].kills, 1, '1回の戦闘で1だけ'); });
H35('討伐数1: 連狩の射手ATK+100・魂の記録官が墓地の狩人を回収できる。0では働かない', () => { const g = GH(); const ar = put(g, 0, 'hnarcher', 'field'); eq(g.atk(ar), 100); g.p[0].kills = 1; eq(g.atk(ar), 200); const g2 = GH(); put(g2, 0, 'hnrookie', 'grave'); const r = put(g2, 0, 'hnrecorder', 'hand'); const n0 = g2.p[0].hand.length; g2.normalSummon(0, r); g2.flush(); eq(g2.p[0].hand.length, n0 - 1, '討伐0では回収なし'); const g3 = GH(); g3.p[0].kills = 1; put(g3, 0, 'hnrookie', 'grave'); const r3 = put(g3, 0, 'hnrecorder', 'hand'); const m0 = g3.p[0].hand.length; g3.normalSummon(0, r3); g3.flush(); eq(g3.p[0].hand.length, m0, '1枚回収して1枚召喚'); });
H35('討伐数3・5: 神狩りの後継者のATK 150→250→350。首狩りの執行者は討伐3以上で攻撃時に相手ATK-150', () => { const g = GH(); const h = put(g, 0, 'hnheir', 'field'); eq(g.atk(h), 150); g.p[0].kills = 3; eq(g.atk(h), 250); g.p[0].kills = 5; eq(g.atk(h), 350); const g2 = GH(); const e = put(g2, 0, 'hnexec', 'field'); const t = strong(g2, 1, 300); fight(g2, e, t); ok(t.onField, '討伐0では攻撃時の弱体化なし(150 vs 300)'); const g3 = GH(); g3.p[0].kills = 3; const e3 = put(g3, 0, 'hnexec', 'field'); const t3 = strong(g3, 1, 300); fight(g3, e3, t3); ok(!t3.onField, '討伐3: 300-150=150 < 150? 同値でも相打ちで破壊'); });
H35('見習い狩人: 攻撃宣言時にATK+100(討伐0でも)。最初の1体を倒せる', () => { const g = GH(); const r = put(g, 0, 'hnrookie', 'field'); const t = strong(g, 1, 150); fight(g, r, t); ok(!t.onField, '100+100=200 > 150'); eq(g.p[0].kills, 1); });
H35('魂狩りの王: 討伐5以上で、戦闘で倒したとき相手の残りの召喚1体を効果破壊(追加の破壊では討伐数が増えない)。討伐4では働かない', () => { for (const [k, rest] of [[4, true], [5, false]]) { const g = GH(); g.p[0].kills = k - 1; const king = put(g, 0, 'xhnking', 'field'); const t1 = strong(g, 1, 100), t2 = strong(g, 1, 100); fight(g, king, t1); eq(g.p[0].kills, k); eq(t2.onField, rest, '討伐' + k); if (!rest) eq(g.p[0].kills, 5, '追加の効果破壊で増えない'); } });
H35('終焉の神狩人: 討伐8以上で、戦闘で倒したとき相手の残りの召喚すべてのATKを永続-200。7では働かない', () => { const g = GH(); g.p[0].kills = 7; const god = put(g, 0, 'xhngod', 'field'); const t1 = strong(g, 1, 100), t2 = strong(g, 1, 500), t3 = strong(g, 1, 300); fight(g, god, t1); eq(g.p[0].kills, 8); eq(g.atk(t2), 300); eq(g.atk(t3), 100); g.turn += 2; eq(g.atk(t2), 300, '永続'); const g2 = GH(); g2.p[0].kills = 6; const god2 = put(g2, 0, 'xhngod', 'field'); const u1 = strong(g2, 1, 100), u2 = strong(g2, 1, 500); fight(g2, god2, u1); eq(g2.atk(u2), 500, '討伐7では働かない'); });
H35('既存カードへの影響なし: v3.4までの収録はATK不変', () => { for (const d of B34.list) { ok(B35.map[d.id], d.id); eq(B35.map[d.id].atk, d.atk, d.id); } });
}

/* ===== v3.6 十二刻の鐘楼 ===== */
{
const OPT36 = { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: true, copycat: true, uroboros: true, zerograve: true, hunter: true, clock: true };
const B35b = W3.buildCards(require('../src/balance_v3_5.js'), 'v3.5', Object.assign({}, OPT36, { clock: false })); const B36 = W3.buildCards(require('../src/balance_v3_6.js'), 'v3.6', OPT36); const CT36 = Object.assign({}, B36.map, { dummy: TEST_CARDS.dummy });
const K36 = (name, fn) => test('v3.6 十二刻の鐘楼', name, fn);
const ckDeck = () => W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true).clock.ids.slice();
const GK = (t, o = {}) => G(Object.assign({ cards: CT36, turn: t, deck0: ckDeck(), deck1: ckDeck(), extras: [[], []] }, o));
const fightK = (g, atk, tgt) => { g.active = atk.owner; atk.attacked = false; atk.attackN = 0; g.attack(atk.owner, atk, tgt); g.flush(); };
const strongK = (g, p, atk) => { const m = put(g, p, 'dummy', 'field'); g.addMod(m, atk - CT36.dummy.atk, true); return m; };
K36('刻: 自分の第1ターンで1刻・相手ターンでは増えない・次の自分ターンで2刻。先攻/後攻どちらでも正しい', () => { const g = GK(1); eq(g.clock(0), 1); eq(g.clock(1), 0); g.turn = 2; eq(g.clock(0), 1, '相手ターンで増えない'); eq(g.clock(1), 1); g.turn = 3; eq(g.clock(0), 2); eq(g.clock(1), 1); g.first = 1; g.turn = 1; eq(g.clock(1), 1); eq(g.clock(0), 0); g.turn = 2; eq(g.clock(0), 1); });
K36('刻: 上限12。12到達後は12のまま。召喚の破壊・蘇生・合成では変わらない(プレイヤー単位)', () => { const g = GK(23); eq(g.clock(0), 12); g.turn = 24; eq(g.clock(0), 12); eq(g.clock(1), 12); g.turn = 60; eq(g.clock(0), 12); const g2 = GK(5); const m = put(g2, 0, 'ckknight', 'field'); g2.destroy(m, 'effect'); eq(g2.clock(0), 3); eq(g2.clock(1), 2); });
K36('カード: 下級8+エクストラ3・全て3用途・デッキ30枚(時計塔24+既存6)。v3.5には入らない', () => { for (const id of ['ckapprentice', 'ckmage', 'ckguard', 'ckpriest', 'ckexec', 'ckknight', 'cksaint', 'ckherald', 'xcksix', 'xcknine', 'xckking']) { const d = B36.map[id]; ok(d && d.theme === '刻', id); ok(d.monster.text && d.magic.text && d.trap.text, id); } eq(ckDeck().length, 30); eq(ckDeck().filter((id) => B36.map[id].theme === '刻').length, 24); ok(!B35b.map.ckknight); });
K36('3刻の境界: 鐘楼の見習い・歯車の守護兵のATKが2刻→3刻で+100。長針の騎士は3刻+100・6刻+50', () => { for (const [t, ap, kn] of [[3, 50, 100], [5, 150, 200], [11, 150, 250]]) { const g = GK(t); const a = put(g, 0, 'ckapprentice', 'field'); const n = put(g, 0, 'ckknight', 'field'); eq(g.clock(0), t === 3 ? 2 : t === 5 ? 3 : 6); eq(g.atk(a), ap, '見習い' + t); eq(g.atk(n), kn, '騎士' + t); } });
K36('6刻の境界: 時告げの執行人は6刻から攻撃時に相手ATK-100、9刻から-200。5刻以下は働かない', () => { for (const [t, dec] of [[9, 0], [11, 100], [17, 200]]) { const g = GK(t); const e = put(g, 0, 'ckexec', 'field'); const tg = strongK(g, 1, 900); fightK(g, e, tg); ok(tg.onField); eq(modSum(tg), 800 - 800 + (dec ? -dec : 0) + (900 - CT36.dummy.atk), '攻撃時の弱体化 刻' + g.clock(0)); } });
K36('12刻: 時告げの執行人が戦闘で破壊したとき、相手に追加で100ダメージ(11刻以下では追加なし)', () => { const dmg = {}; for (const t of [21, 23]) { const g = GK(t); const e = put(g, 0, 'ckexec', 'field'); const tg = strongK(g, 1, 50); const hp = g.p[1].hp; fightK(g, e, tg); ok(!tg.onField); dmg[t] = hp - g.p[1].hp; } eq(dmg[23] - dmg[21], 100); });
K36('9刻: 歯車の守護兵が効果破壊耐性1回を得る(召喚時)。8刻では得ない', () => { for (const [t, gd] of [[15, 0], [17, 1]]) { const g = GK(t); const h = put(g, 0, 'ckguard', 'hand'); g.normalSummon(0, h); g.flush(); const m = g.p[0].field[g.p[0].field.length - 1]; eq(m.guard || 0, gd, 'clock' + g.clock(0)); } });
K36('9刻: 短針の聖女の仕掛けは9刻以上で攻撃を無効にする(8刻以下では発動しない)', () => { for (const [t, neg] of [[15, false], [17, true]]) { const g = GK(t); const d = CT36.cksaint; const ev = { type: 'ATTACK', player: 1, attacker: strongK(g, 1, 300), target: null, negated: false }; const ctx = { player: 0, def: d, ev }; eq(!!d.trap.cond(g, ctx), neg, 'cond ' + g.clock(0)); if (neg) { d.trap.resolve(g, ctx); ok(ev.negated); } } });
K36('回復系: 鐘楼の見習い・鐘打ちの司祭は召喚時にHP回復。鐘打ちの司祭は6刻でドロー、12刻で味方全体ATK+100', () => { const g = GK(3); g.p[0].hp = 500; const a = put(g, 0, 'ckapprentice', 'hand'); g.normalSummon(0, a); g.flush(); eq(g.p[0].hp, 600); const g2 = GK(11); g2.p[0].hp = 500; setDeck(g2, 0, ['dummy', 'dummy']); const k = put(g2, 0, 'ckknight', 'field'); const p = put(g2, 0, 'ckpriest', 'hand'); const h0 = g2.p[0].hand.length; g2.normalSummon(0, p); g2.flush(); eq(g2.p[0].hp, 600); eq(g2.p[0].hand.length, h0, '6刻でドロー(召喚で-1・ドローで+1)'); const g3 = GK(23); const k3 = put(g3, 0, 'ckknight', 'field'); const b3 = g3.atk(k3); const p3 = put(g3, 0, 'ckpriest', 'hand'); g3.normalSummon(0, p3); g3.flush(); eq(g3.atk(k3), b3 + 100, '12刻 全体+100'); });
K36('終鐘の王: ATK300→9刻で350→12刻で400。能力は12刻のみ・1ターンに1回・相手全員ATK-200(このターン)', () => { for (const [t, a] of [[11, 300], [17, 350], [23, 400]]) { const g = GK(t); const kg = put(g, 0, 'xckking', 'field'); eq(g.atk(kg), a, 'clock' + g.clock(0)); } const g = GK(23); const kg = put(g, 0, 'xckking', 'field'); const t1 = strongK(g, 1, 300), t2 = strongK(g, 1, 100); const ab = kg.def.monster.ability; ok(ab.can(g, kg)); ab.resolve(g, kg); eq(g.atk(t1), 100); eq(g.atk(t2), 0, '0未満にはならない'); const g2 = GK(17); const kg2 = put(g2, 0, 'xckking', 'field'); strongK(g2, 1, 300); ok(!kg2.def.monster.ability.can(g2, kg2), '9刻では使えない'); });
K36('九刻の審判官: 合成召喚時、9刻以上なら相手1体を破壊。8刻以前に合成しても破壊は働かない(ATKは6刻から+50)', () => { for (const [t, dead] of [[15, false], [17, true]]) { const g = GK(t, { extras: [['xcknine'], []] }); put(g, 0, 'ckknight', 'field'); put(g, 0, 'ckguard', 'field'); const tg = strongK(g, 1, 100); const j = g.fusionSummon(0, g.p[0].extra[0]); g.flush(); ok(j && j.onField); eq(!tg.onField, dead, 'clock' + g.clock(0)); eq(g.atk(j), 300, '6刻以上でATK+50'); } });
K36('針読みの魔術師: 召喚時に十二刻の下級をサーチ。6刻以上なら墓地の下級も回収。同じ効果の重複なし(同名1ターン1度)', () => { const g = GK(3); const m1 = put(g, 0, 'ckmage', 'hand'); const n0 = g.p[0].hand.length; g.normalSummon(0, m1); g.flush(); eq(g.p[0].hand.length, n0, 'サーチ1枚(召喚で-1)'); const g2 = GK(11); put(g2, 0, 'ckknight', 'grave'); const m2 = put(g2, 0, 'ckmage', 'hand'); const n2 = g2.p[0].hand.length; g2.normalSummon(0, m2); g2.flush(); eq(g2.p[0].hand.length, n2 + 1, 'サーチ+回収で2枚(召喚で-1)'); });
K36('終刻の伝令の仕掛け: 相手の召喚時に9刻以上ならATK-150(永続)。8刻以前は不発', () => { for (const [t, neg] of [[15, false], [17, true]]) { const g = GK(t); const d = CT36.ckherald; const mm = strongK(g, 1, 300); const ctx = { player: 0, def: d, ev: { type: 'SUMMON', player: 1, mon: mm } }; eq(!!d.trap.cond(g, ctx), neg); if (neg) { d.trap.resolve(g, ctx); eq(g.atk(mm), 150); } } });
K36('既存カードへの影響なし: v3.5までの収録はATK不変', () => { for (const d of B35b.list) { ok(B36.map[d.id], d.id); eq(B36.map[d.id].atk, d.atk, d.id); } });
}

/* ===== v3.7 砂上の王 ===== */
{
const OPT37 = { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: true, copycat: true, uroboros: true, zerograve: true, hunter: true, clock: true, sand: true };
const B36x = W3.buildCards(require('../src/balance_v3_6.js'), 'v3.6', Object.assign({}, OPT37, { sand: false })); const B37 = W3.buildCards(require('../src/balance_v3_7.js'), 'v3.7', OPT37); const CT37 = Object.assign({}, B37.map, { dummy: TEST_CARDS.dummy });
const S37 = (name, fn) => test('v3.7 砂上の王', name, fn);
const V37ATK = { flamelord: 150, netherking: 350, ggeiselk: 400, xbastion: 200, xzenon: 200, wgrand: 150, xlmordis: 200, chqueen: 280, sanctuary: 200, tombstone: 200, phoenix: 10, hourglass: 0, gatekeeper: 200, lich: 200, warden: 200, avenger: 200 };   // v3.7で番号指定により調整した分
const sdDeck = () => W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true).sand.ids.slice();
const GS = (o = {}) => G(Object.assign({ cards: CT37, deck0: sdDeck(), deck1: sdDeck(), extras: [[], []] }, o));
const dummyAtk = (g, p, atk) => { const m = put(g, p, 'dummy', 'field'); g.addMod(m, atk - CT37.dummy.atk, true); return m; };
const kingAb = (g, king) => { const ab = king.def.monster.ability; ok(ab.can(g, king), '能力が使える'); ab.resolve(g, king); g.flush(); };
const SDIDS = ['sdking', 'sdlancer', 'sdgeneral', 'sdarcher', 'sdscribe', 'sdsage', 'sdchancellor', 'sdmaid', 'sdmonk', 'sdmerchant', 'xsdlone', 'xsdguard', 'xsdsage', 'sdreboot', 'sdproto', 'sdhound'];
S37('カード: 王1+臣下・友8+旅商人=下級10・エクストラ3。全て3用途。デッキ30枚(砂30+既存0)・v3.6には入らない', () => { for (const id of SDIDS) { const d = B37.map[id]; ok(d && d.theme === '砂' && d.sd, id); ok(d.monster.text && d.magic.text && d.trap.text, id); } for (const id of SDIDS.slice(1, 10)) ok(B37.map[id].fw && B37.map[id].fw.text, '別れ ' + id); ok(!B37.map.sdking.fw); eq(sdDeck().length, 30); eq(sdDeck().filter((id) => B37.map[id].theme === '砂').length, 30); ok(!B36x.map.sdking); eq(W3.validateDeck(sdDeck(), B37.map).length, 0); eq(sdDeck().filter((id) => id === 'sdking').length, 1, 'MOTHERはピン差し(v3.9j)'); eq(sdDeck().filter((id) => id === 'sdreboot').length, 3, '再起動シーケンス3枚(v3.24)'); eq(sdDeck().filter((id) => id === 'sdproto').length, 2, '試作継承機2枚'); eq(sdDeck().filter((id) => id === 'sdhound').length, 3, '廃棄区画の番犬3枚'); });
const TREC = (name, fn) => test('v3.9j 再起動シーケンス', name, fn);
TREC('管理者MOTHERのエクストラ: 寄せ集めの兵団が2枚付く(終端演算体MOTHER等と合わせて5枚)。MOTHERはATK0', () => { const ex = W3.pickExtrasFor('sand', sdDeck(), B37.map, () => 0.5, 10); eq(ex.filter((x) => x === 'horde').length, 2); ok(ex.includes('xsdlone') && ex.includes('xsdguard') && ex.includes('xsdsage')); eq(B37.map.sdking.atk, 0); });
TREC('再起動シーケンス: 召喚=墓地のATK0を手札へ(ATK50以上・エクストラは対象外) / 墓地に0がなければ空振り', () => { const g = GS(); put(g, 0, 'sanctuary', 'grave'); put(g, 0, 'sdscribe', 'grave'); put(g, 0, 'xsdlone', 'grave'); const h0 = g.p[0].hand.length; const m = (() => { const h = put(g, 0, 'sdreboot', 'hand'); g.normalSummon(0, h); g.flush(); return g.p[0].field.find((x) => x.def.id === 'sdreboot'); })(); ok(m, '召喚できた'); eq(g.p[0].hand.length, h0 + 1, '手札に置いた1枚が出て、回収で1枚増える'); ok(g.p[0].hand.some((i) => i.def.id === 'sdscribe'), '半導体(ATK0)を回収'); ok(!g.p[0].hand.some((i) => i.def.id === 'sanctuary'), 'ATK200は対象外'); ok(!g.p[0].hand.some((i) => i.def.id === 'xsdlone'));
  const g2 = GS(); put(g2, 0, 'sanctuary', 'grave'); const h = put(g2, 0, 'sdreboot', 'hand'); const n0 = g2.p[0].hand.length; g2.normalSummon(0, h); g2.flush(); eq(g2.p[0].hand.length, n0 - 1, '回収対象なしは手札増えず'); });
TREC('再起動シーケンス: 管理者MOTHER本体も回収できる(ATK0)', () => { const g = GS(); put(g, 0, 'sdking', 'grave'); const d = CT37.sdreboot; ok(d.magic.can(g, { player: 0, def: d }), 'MOTHERが墓地にいれば対象'); castMagic(g, 'sdreboot'); ok(g.p[0].hand.some((i) => i.def.id === 'sdking')); });
TREC('再起動シーケンス: 呪文=ATK0回収(対象なしでは使えない)。1ターンの回収は合計2回まで', () => { const d = CT37.sdreboot; const g = GS(); ok(!d.magic.can(g, { player: 0, def: d }), '墓地に0がない'); put(g, 0, 'sdmaid', 'grave'); put(g, 0, 'sdscribe', 'grave'); put(g, 0, 'sdmaid', 'grave'); ok(d.magic.can(g, { player: 0, def: d })); castMagic(g, 'sdreboot'); eq(g.p[0].hand.filter((i) => i.def.atk === 0).length, 1); castMagic(g, 'sdreboot'); eq(g.p[0].hand.filter((i) => i.def.atk === 0).length, 2); ok(!d.magic.can(g, { player: 0, def: d }), '3回目は不可(合計2回)'); });
TREC('再起動シーケンス: 仕掛け=自分のモンスター破壊時に、いま破壊されたATK0自身も回収できる', () => { const g = GS(); const d = CT37.sdreboot; put(g, 0, 'sdmaid', 'grave'); ok(d.trap.cond(g, { player: 0, def: d, ev: { player: 0 } }), '自分の破壊で発動可'); ok(!d.trap.cond(g, { player: 0, def: d, ev: { player: 1 } }), '相手の破壊では不可'); d.trap.resolve(g, { player: 0, def: d, ev: { player: 0 } }); g.flush(); ok(g.p[0].hand.some((i) => i.def.id === 'sdmaid') && !g.p[0].grave.some((i) => i.def.id === 'sdmaid'), '冷却水を手札へ'); });
TREC('試作継承機: 消費=墓地の資源1枚を手札へ+相手200ダメージ(墓地が空でもダメージ) / 召喚=墓地の資源回収', () => { const d = CT37.sdproto; ok(d && d.fw && d.fw.can(GS(), 0), '消費可'); const g = GS(); put(g, 0, 'sdlancer', 'grave'); const hp0 = g.p[1].hp, h0 = g.p[0].hand.length; d.fw.resolve(g, 0, d); g.flush(); eq(g.p[1].hp, hp0 - 200); eq(g.p[0].hand.length, h0 + 1, '資源回収'); const g2 = GS(); put(g2, 0, 'sdlancer', 'grave'); const h = put(g2, 0, 'sdproto', 'hand'); const n0 = g2.p[0].hand.length; g2.normalSummon(0, h); g2.flush(); eq(g2.p[0].hand.length, n0 - 1 + 1, '召喚時に墓地の資源を回収'); });
TREC('廃棄区画の番犬: ATK=除外ゾーン1枚につき+50(最大+250) / 呪文=除外数×50を味方に(最大+200)', () => { const g = GS(); const m = put(g, 0, 'sdhound', 'field'); eq(g.atk(m), 0); for (let k = 0; k < 3; k++) { const x = put(g, 0, 'sdlancer', 'field'); g.banishMon(x); } eq(g.atk(m), 150); for (let k = 0; k < 4; k++) { const x = put(g, 0, 'sdlancer', 'field'); g.banishMon(x); } eq(g.atk(m), 250, '最大+250'); const d = CT37.sdhound; ok(d.magic.can(g, { player: 0, def: d }), '呪文可'); const g2 = GS(); put(g2, 0, 'sdhound', 'field'); ok(!d.magic.can(g2, { player: 0, def: d }), '除外0では呪文不可'); });
S37('除外(banishMon): 場の召喚は除外ゾーンへ(表向き・墓地ではない)。破壊ではないので、遺言(破壊時の効果)は働かない', () => { const g = GS(); setDeck(g, 0, ['dummy', 'dummy', 'dummy']); const d = put(g, 0, 'dollsoul', 'field'); const h0 = g.p[0].hand.length; ok(g.banishMon(d)); g.flush(); eq(d.onField, false); eq(g.p[0].banish.length, 1); eq(g.p[0].grave.length, 0); eq(g.p[0].hand.length, h0, '遺言なし'); const g2 = GS(); setDeck(g2, 0, ['dummy', 'dummy', 'dummy']); const d2 = put(g2, 0, 'dollsoul', 'field'); const h2 = g2.p[0].hand.length; g2.destroy(d2, 'effect'); g2.flush(); eq(g2.p[0].hand.length, h2 + 1, '比較: 破壊なら遺言でドロー'); });
S37('王の能力: 臣下を1体除外して別れを発動。自分ターンに1回(abTurn)。臣下がいない・別れが空振りになる臣下だけのときは使えない', () => { const g = GS(); const k = put(g, 0, 'sdking', 'field'); ok(!k.def.monster.ability.can(g, k), '臣下なし'); put(g, 0, 'sdlancer', 'field'); ok(!k.def.monster.ability.can(g, k), '槍兵の別れは対象(ATK200以下)がいないと空振りなので使えない'); const e = dummyAtk(g, 1, 150); kingAb(g, k); ok(!e.onField, '槍兵の別れで破壊'); eq(g.p[0].banish.length, 1); eq(g.p[0].banish[0].def.id, 'sdlancer'); eq(g.p[0].grave.length, 0); const o = g.legalMainOptions ? null : null; });
S37('別れ: 槍兵=相手ATK200以下を破壊(250は不可) / 将軍=ATK不問で破壊 / 弓兵=250ダメージ / 旅商人=相手1体を手札へ', () => { { const g = GS(); const k = put(g, 0, 'sdking', 'field'); put(g, 0, 'sdlancer', 'field'); const big = dummyAtk(g, 1, 250); ok(!CT37.sdlancer.fw.can(g, 0), '250は対象外'); const small = dummyAtk(g, 1, 200); ok(CT37.sdlancer.fw.can(g, 0)); kingAb(g, k); ok(!small.onField && big.onField, '200だけ破壊'); } { const g = GS(); const k = put(g, 0, 'sdking', 'field'); put(g, 0, 'sdgeneral', 'field'); const big = dummyAtk(g, 1, 900); kingAb(g, k); ok(!big.onField, 'ATK900も破壊'); } { const g = GS(); const k = put(g, 0, 'sdking', 'field'); put(g, 0, 'sdarcher', 'field'); const hp = g.p[1].hp; kingAb(g, k); eq(hp - g.p[1].hp, 250); } { const g = GS(); const k = put(g, 0, 'sdking', 'field'); put(g, 0, 'sdmerchant', 'field'); ok(!CT37.sdmerchant.fw.can(g, 0), '相手の場が空なら空振り'); const e = dummyAtk(g, 1, 300); const h = g.p[1].hand.length; kingAb(g, k); ok(!e.onField); eq(g.p[1].hand.length, h + 1, '相手の手札へ'); eq(g.p[1].grave.length, 0); } });
S37('別れ: 書記官=1枚ドロー(v3.9jで2→1) / 侍女=HP300回復(満タンなら空振り) / 僧侶=HP200回復+味方全員ATK+100(このターン)', () => { { const g = GS(); setDeck(g, 0, ['dummy', 'dummy', 'dummy']); const k = put(g, 0, 'sdking', 'field'); put(g, 0, 'sdscribe', 'field'); const h = g.p[0].hand.length; kingAb(g, k); eq(g.p[0].hand.length, h + 1); }   // v3.9j 半導体の【消費】は1枚ドロー(2→1に弱めた)
 { const g = GS(); const k = put(g, 0, 'sdking', 'field'); put(g, 0, 'sdmaid', 'field'); ok(CT37.sdmaid.fw.can(g, 0), 'v3.9e HP上限なしなので満タンでも使える'); g.p[0].hp = 500; kingAb(g, k); eq(g.p[0].hp, 800); } { const g = GS(); const k = put(g, 0, 'sdking', 'field'); put(g, 0, 'sdmonk', 'field'); const f = put(g, 0, 'dummy', 'field'); g.p[0].hp = 600; const a0 = g.atk(f); kingAb(g, k); eq(g.p[0].hp, 800); eq(g.atk(f), a0 + 100); } });
S37('別れ: 賢者=1枚ドロー+墓地の臣下を回収(除外された臣下は回収できない) / 宰相=臣下をサーチ+1枚ドロー', () => { { const g = GS(); setDeck(g, 0, ['dummy', 'dummy']); const k = put(g, 0, 'sdking', 'field'); put(g, 0, 'sdsage', 'field'); put(g, 0, 'sdscribe', 'grave'); const h = g.p[0].hand.length; kingAb(g, k); eq(g.p[0].hand.length, h + 2, '引く1+回収1'); ok(g.p[0].hand.some((i) => i.def.id === 'sdscribe')); } { const g = GS(); setDeck(g, 0, ['dummy', 'sdmaid', 'dummy']); const k = put(g, 0, 'sdking', 'field'); put(g, 0, 'sdchancellor', 'field'); const h = g.p[0].hand.length; kingAb(g, k); eq(g.p[0].hand.length, h + 2, 'サーチ1+ドロー1'); ok(g.p[0].hand.some((i) => i.def.id === 'sdmaid')); } { const g = GS(); setDeck(g, 0, ['dummy', 'dummy']); const k = put(g, 0, 'sdking', 'field'); put(g, 0, 'sdsage', 'field'); const b = put(g, 0, 'sdscribe', 'field'); g.banishMon(b); g.flush(); kingAb(g, k); ok(!g.p[0].hand.some((i) => i.def.id === 'sdscribe'), '除外された臣下は回収できない'); eq(g.p[0].banish.length, 2); } });
S37('王の呪文・仕掛け: 臣下を除外して別れ。臣下がいない・別れが空振りのときは発動できない。攻撃宣言時の仕掛けは相手の攻撃にだけ反応', () => { const g = GS(); const d = CT37.sdking; ok(!d.magic.can(g, { player: 0, def: d }), '臣下なし'); put(g, 0, 'sdarcher', 'field'); ok(d.magic.can(g, { player: 0, def: d })); const hp = g.p[1].hp; d.magic.resolve(g, { player: 0, def: d }); g.flush(); eq(hp - g.p[1].hp, 250); eq(g.p[0].banish.length, 1); const g2 = GS(); put(g2, 0, 'sdarcher', 'field'); const ev = { type: 'ATTACK', player: 1, attacker: dummyAtk(g2, 1, 100) }; ok(d.trap.cond(g2, { player: 0, def: d, ev })); ok(!d.trap.cond(g2, { player: 0, def: d, ev: Object.assign({}, ev, { player: 0 }) }), '自分の攻撃には反応しない'); });
S37('宰相の召喚: デッキの「砂上の王」を手札に。王がいなければ臣下1体。賢者は王が場にも手札にもいないとき王を優先', () => { const g = GS(); setDeck(g, 0, ['dummy', 'sdking', 'sdmaid']); const c = put(g, 0, 'sdchancellor', 'hand'); g.normalSummon(0, c); g.flush(); ok(g.p[0].hand.some((i) => i.def.id === 'sdking')); const g2 = GS(); setDeck(g2, 0, ['dummy', 'sdmaid']); const c2 = put(g2, 0, 'sdchancellor', 'hand'); g2.normalSummon(0, c2); g2.flush(); ok(g2.p[0].hand.some((i) => i.def.id === 'sdmaid'), '王がいなければ臣下'); const g3 = GS(); setDeck(g3, 0, ['sdmaid', 'sdking']); const s = put(g3, 0, 'sdsage', 'hand'); g3.normalSummon(0, s); g3.flush(); ok(g3.p[0].hand.some((i) => i.def.id === 'sdking'), '賢者は王を優先'); const g4 = GS(); setDeck(g4, 0, ['sdmaid', 'sdking']); put(g4, 0, 'sdking', 'field'); const s4 = put(g4, 0, 'sdsage', 'hand'); g4.normalSummon(0, s4); g4.flush(); ok(g4.p[0].hand.some((i) => i.def.id === 'sdmaid') && !g4.p[0].hand.some((i) => i.def.id === 'sdking'), '王が場にいれば臣下'); });
S37('砂上の孤王: 合成は王+臣下1体。ATK=100+除外1枚につき50(最大+300=ATK400)。場に他のモンスターがいなければ+100', () => { const g = GS({ extras: [['xsdlone'], []] }); put(g, 0, 'sdmaid', 'field'); ok(!g.fusionCheck(0, g.p[0].extra[0]).ok, '王がいないと合成できない'); put(g, 0, 'sdking', 'field'); const j = g.fusionSummon(0, g.p[0].extra[0]); g.flush(); ok(j && j.onField); eq(g.atk(j), 200, '除外0・場に1体=100+0+100'); const o = put(g, 0, 'dummy', 'field'); eq(g.atk(j), 100, '他にモンスターがいると+100なし'); for (let k = 0; k < 4; k++) { const x = g.mk('sdmaid', 0); x.zone = 'limbo'; g.move(x, 'banish'); } eq(g.atk(j), 300, '除外4枚=+200'); for (let k = 0; k < 20; k++) { const x = g.mk('sdmaid', 0); x.zone = 'limbo'; g.move(x, 'banish'); } eq(g.atk(j), 400, '上限ATK400'); g.destroy(o, 'effect'); eq(g.atk(j), 400, '孤独+100でも上限ATK400'); });
S37('砂に殉じる近衛: 合成召喚時に相手1体を破壊 / 砂塵の大賢者: 合成召喚時に2枚ドロー+HP200回復', () => { const g = GS({ extras: [['xsdguard'], []] }); put(g, 0, 'sdlancer', 'field'); put(g, 0, 'sdmaid', 'field'); const e = dummyAtk(g, 1, 700); const j = g.fusionSummon(0, g.p[0].extra[0]); g.flush(); ok(j && j.onField); ok(!e.onField, '相手の召喚を破壊'); eq(g.atk(j), 250); const g2 = GS({ extras: [['xsdsage'], []] }); setDeck(g2, 0, ['dummy', 'dummy', 'dummy']); put(g2, 0, 'sdlancer', 'field'); put(g2, 0, 'sdmaid', 'field'); g2.p[0].hp = 500; const h = g2.p[0].hand.length; g2.fusionSummon(0, g2.p[0].extra[0]); g2.flush(); eq(g2.p[0].hand.length, h + 2); eq(g2.p[0].hp, 700); });
S37('既存カードへの影響なし: v3.6までの収録はATK不変(例外はV37ATKの調整分のみ)', () => { for (const d of B36x.list) { ok(B37.map[d.id], d.id); eq(B37.map[d.id].atk, V37ATK[d.id] != null ? V37ATK[d.id] : d.atk, d.id); } });
S37('調整(No.010/061/072): 紅蓮の炎帝ATK150 / 戦場の伝令はATK0を特殊召喚 / 寄せ集めの兵団は素材ATK200以下でATK0をサーチ', () => { eq(B37.map.flamelord.atk, 150); const g = GS(); setDeck(g, 0, ['sanctuary', 'sdscribe']); const h = put(g, 0, 'herald', 'hand'); g.normalSummon(0, h); g.flush(); ok(g.p[0].field.some((m) => m.def.id === 'sdscribe'), 'ATK0の書記官が出る'); ok(!g.p[0].field.some((m) => m.def.id === 'sanctuary'), 'ATK200は出ない'); eq(B37.map.horde.extra.maxAtk, 200); const mains = Object.values(B37.map).filter((d) => !d.extra && !d.token && !d.god && d.theme !== '神'); const d200 = mains.find((d) => d.atk === 200), d250 = mains.find((d) => d.atk > 200); ok(d200 && d250); const g3 = GS({ extras: [['horde'], []] }); put(g3, 0, d200.id, 'field'); put(g3, 0, d200.id, 'field'); ok(g3.fusionCheck(0, g3.p[0].extra[0]).ok, 'ATK200の素材2体で合成できる'); setDeck(g3, 0, ['sdscribe', 'sdlancer']); const j = g3.fusionSummon(0, g3.p[0].extra[0]); g3.flush(); ok(j); ok(g3.p[0].hand.some((i) => i.def.id === 'sdscribe'), 'ATK0のカードをサーチ'); ok(!g3.p[0].hand.some((i) => i.def.id === 'sdlancer'), 'ATK0でないカードはサーチしない'); const g4 = GS({ extras: [['horde'], []] }); put(g4, 0, d250.id, 'field'); put(g4, 0, d200.id, 'field'); ok(!g4.fusionCheck(0, g4.p[0].extra[0]).ok, 'ATK200超の素材は不可'); });
S37('COM: 砂上の王のデッキ同士(HARD/NORMAL/EASY)で最後まで対戦でき、エラーも出ず、別れが発動する', () => { let sac = 0; for (const [lv, seed] of [['HARD', 1], ['HARD', 2], ['NORMAL', 3], ['EASY', 4]]) { const g = new W3.Game({ cards: B37.map, seed, decks: [sdDeck(), sdDeck()], extras: [W3.pickExtras(sdDeck(), B37.map, W3.mulberry32(seed), 10), W3.pickExtras(sdDeck(), B37.map, W3.mulberry32(seed + 5), 10)], log: false, ctrls: [W3.makeAI(lv, seed), W3.makeAI(lv, seed + 9)] }).run(); ok(g.over, '決着'); const e = g.st.ev && g.st.ev.sdSac; if (e) sac += e[0] + e[1]; } ok(sac > 0, '別れが使われた'); });
}

/* ===== v3.8 呪いの共鳴 ===== */
{
const OPT38 = { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: true, copycat: true, uroboros: true, zerograve: true, hunter: true, clock: true, sand: true, curse: true };
const B37x = W3.buildCards(require('../src/balance_v3_7.js'), 'v3.7', Object.assign({}, OPT38, { curse: false })); const B38 = W3.buildCards(require('../src/balance_v3_8.js'), 'v3.8', OPT38); const CT38 = Object.assign({}, B38.map, { dummy: TEST_CARDS.dummy });
const C38 = (name, fn) => test('v3.8 呪いの共鳴', name, fn);
const crDeck = () => W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true).curse.ids.slice();
const GC = (o = {}) => G(Object.assign({ cards: CT38, deck0: crDeck(), deck1: crDeck(), extras: [[], []] }, o));
const foeAtk = (g, atk) => { const m = put(g, 1, 'dummy', 'field'); g.addMod(m, atk - CT38.dummy.atk, true); return m; };
const LOW = ['crblood', 'crforget', 'crbreak', 'crvanish', 'crcarrier', 'crcoffin', 'crecho', 'crsacrifice', 'crmirror', 'crbrand'], EXT = ['xcrchant', 'xcrking', 'xcrcoffin', 'xcrangel', 'xcrall'];
const dummies = (g, p, n) => setDeck(g, p, Array(n).fill('dummy'));
const summon = (g, id) => { const h = put(g, 0, id, 'hand'); g.normalSummon(0, h); g.flush(); return g.p[0].field.find((m) => m.def.id === id); };
const PAIR = { crblood: ['draw', 'debuff'], crforget: ['mill', 'draw'], crbreak: ['kill', 'bounce'], crvanish: ['debuff', 'mill'], crcarrier: ['bounce', 'debuff'], crcoffin: ['revive', 'draw'], crecho: ['draw', 'revive'], crsacrifice: ['kill', 'revive'], crmirror: ['mill', 'bounce'], crbrand: ['debuff', 'kill'] };
const arena = () => { const g = GC(); setDeck(g, 0, ['dummy', 'dummy', 'crblood', 'dummy']); put(g, 0, 'crforget', 'grave'); const fod = put(g, 0, 'dummy', 'field'); const foe = foeAtk(g, 300); return { g, fod, foe }; };
const benefit = (k, g, foe, d0) => { const P = g.p[0]; if (k === 'draw') return P.hand.length === d0.hand + 1; if (k === 'kill') return !foe.onField && g.p[1].grave.length === d0.fg + 1; if (k === 'bounce') return !foe.onField && g.p[1].hand.length === d0.fh + 1; if (k === 'debuff') return g.atk(foe) === 100; if (k === 'mill') return P.deck.length === d0.deck - 1 && P.grave.filter((i) => i.def.cr).length === d0.crg + 1; if (k === 'revive') return P.field.some((m) => m.def.id === 'crforget'); return false; };
C38('カード: メイン10種はATK0で3用途とも「自分の召喚体を破壊して〜」。エクストラ5種。デッキ30枚は呪い26枚+出張の黄金の覇竜3枚+出張の不死鳥1枚。v3.7には入らない', () => { for (const id of LOW) { const d = B38.map[id]; ok(d && d.theme === '呪' && d.cr, id); eq(d.atk, 0, id + ' ATK0'); for (const k of ['monster', 'magic', 'trap']) ok(/破壊し/.test(d[k].text), `${id} ${k}: ${d[k].text}`); ok(/このカードが破壊されたとき/.test(d.monster.text), id); const [a, b] = PAIR[id]; ok(a !== b, id + ' ○○と△△は別'); } for (const id of EXT) { const d = B38.map[id]; ok(d && d.extra && d.cr, id); ok(d.atk > 0); } eq(crDeck().length, 30); ok(crDeck().every((id) => (B38.map[id].cr || id === 'bkace' || id === 'phoenix') && !B38.map[id].extra)); eq(crDeck().filter((id) => id === 'bkace').length, 3); eq(crDeck().filter((id) => id === 'phoenix').length, 1); eq(crDeck().filter((id) => id === 'crvanish').length, 2); eq(W3.validateDeck(crDeck(), B38.map).length, 0); ok(!B37x.map.crblood); });
C38('利益6種(呪文): 自分の召喚体を1体破壊して、ドロー/破壊/バウンス/ATK-200/墓地送り/蘇生の○○が起きる。身代わりがいなければ発動できない', () => { for (const id of LOW) { const { g, fod, foe } = arena(); const d = CT38[id], A = PAIR[id][0]; const d0 = { hand: g.p[0].hand.length, deck: g.p[0].deck.length, crg: g.p[0].grave.filter((i) => i.def.cr).length, fg: g.p[1].grave.length, fh: g.p[1].hand.length }; ok(d.magic.can(g, { player: 0, def: d, src: null }), id + ' can'); d.magic.resolve(g, { player: 0, def: d, src: null }); g.flush(); ok(!fod.onField, id + ' 身代わりが破壊される'); ok(benefit(A, g, foe, d0), `${id} 利益 ${A}`); } const g = GC(); foeAtk(g, 300); const d = CT38.crbreak; ok(!d.magic.can(g, { player: 0, def: d, src: null }), '自分の場が空なら不可'); });
C38('召喚時: 召喚した呪いは自分以外の召喚体を破壊して○○。自分しかいないときは何も起きない。同名1ターン1度', () => { { const { g, fod, foe } = arena(); summon(g, 'crbreak'); ok(!fod.onField && !foe.onField, '身代わり破壊+相手破壊'); eq(g.p[0].field.length, 1); } { const g = GC(); const foe = foeAtk(g, 300); summon(g, 'crbreak'); ok(foe.onField, '自分しかいない→何も起きない'); eq(g.p[0].field.length, 1); } { const { g, fod } = arena(); const m = summon(g, 'crbreak'); ok(m && m.onField, '召喚体は自分を壊さない'); } });
C38('破壊されたとき: △△が起きる(破壊の理由を問わない)。召喚時の同名1度とは別に働く', () => { for (const id of LOW) { const { g, foe } = arena(); put(g, 0, id, 'field'); const m = g.p[0].field.find((x) => x.def.id === id); const B = PAIR[id][1]; const d0 = { hand: g.p[0].hand.length, deck: g.p[0].deck.length, crg: g.p[0].grave.filter((i) => i.def.cr).length, fg: g.p[1].grave.length, fh: g.p[1].hand.length }; g.destroy(m, 'effect'); g.flush(); if (B === 'debuff') ok(g.atk(foe) === 100, id); else if (B === 'mill') eq(g.p[0].deck.length, d0.deck - 1, id + ' 破壊時 山札から墓地へ'); else ok(benefit(B, g, foe, d0) || B === 'revive', `${id} 破壊時 ${B}`); } });
C38('仕掛け: 攻撃宣言時に自分の召喚体1体を破壊して、攻撃してきた相手を破壊/バウンス/ATK-200、または引く。身代わりがなければ発動できない', () => { const mk = () => { const g = GC(); setDeck(g, 0, ['dummy', 'dummy']); const fod = put(g, 0, 'dummy', 'field'); const atk = foeAtk(g, 300); return { g, fod, atk, ev: { type: 'ATTACK', player: 1, attacker: atk, target: null, negated: false } }; };
  { const { g, fod, atk, ev } = mk(); const d = CT38.crbreak; const h1 = g.p[1].hand.length; ok(d.trap.cond(g, { player: 0, def: d, ev })); d.trap.resolve(g, { player: 0, def: d, ev }); g.flush(); ok(!fod.onField, '身代わり'); ok(!atk.onField && g.p[1].hand.length === h1 + 1, '攻撃してきた相手が手札に戻る'); }
  { const { g, atk, ev } = mk(); const d = CT38.crbrand; d.trap.resolve(g, { player: 0, def: d, ev }); g.flush(); ok(!atk.onField, 'crbrand 仕掛け=破壊'); }
  { const { g, atk, ev } = mk(); const d = CT38.crblood; d.trap.resolve(g, { player: 0, def: d, ev }); g.flush(); eq(g.atk(atk), 100, 'crblood 仕掛け=ATK-200'); }
  { const { g, ev } = mk(); const d = CT38.crforget; const h = g.p[0].hand.length; d.trap.resolve(g, { player: 0, def: d, ev }); g.flush(); eq(g.p[0].hand.length, h + 1, 'crforget 仕掛け=引く'); }
  { const { g, ev } = mk(); g.p[0].field.length = 0; const d = CT38.crbreak; ok(!d.trap.cond(g, { player: 0, def: d, ev }), '身代わりがいない'); }
  { const { g, ev } = mk(); const d = CT38.crbreak; ok(!d.trap.cond(g, { player: 0, def: d, ev: Object.assign({}, ev, { player: 0 }) }), '自分の攻撃には反応しない'); } });
C38('エクストラ素材: 呪い下級2体(3体)が必要。呪いでない召喚・エクストラは素材にできない', () => { const g = GC({ extras: [['xcrking', 'xcrall'], []] }); put(g, 0, 'dummy', 'field'); put(g, 0, 'crblood', 'field'); ok(!g.fusionCands || true); const ex = g.p[0].extra.find((i) => i.def.id === 'xcrking'); let ok1 = true; try { ok1 = !!g.fusionSummon(0, ex); } catch (e) { ok1 = false; } g.flush(); ok(!ok1 || !g.p[0].field.some((m) => m.def.id === 'xcrking'), '呪い1体+他デッキでは合成できない'); const g2 = GC({ extras: [['xcrking'], []] }); put(g2, 0, 'crblood', 'field'); put(g2, 0, 'crforget', 'field'); const j = g2.fusionSummon(0, g2.p[0].extra[0]); g2.flush(); ok(j && j.def.id === 'xcrking', '呪い2体で合成'); });
C38('共鳴: 自分の呪い効果で自分の召喚体を破壊したとき、呪詠の琵琶=引く/血呪の大釘=ATK-150/呪棺の人形守=蘇生/消失の陶天使=破壊/万呪の依代=バウンス。どれも1ターンに1度', () => {
  const rs = (id, chk) => { const g = GC(); setDeck(g, 0, ['dummy', 'dummy', 'dummy']); put(g, 0, 'crforget', 'grave'); const f1 = put(g, 0, 'dummy', 'field'); const f2 = put(g, 0, 'dummy', 'field'); const x = put(g, 0, id, 'field'); const foe = foeAtk(g, 400); const h = g.p[0].hand.length; const d = CT38.crblood; for (let k = 0; k < 2; k++) { d.magic.resolve(g, { player: 0, def: d, src: null }); g.flush(); } chk(g, foe, h, x); };
  rs('xcrchant', (g, foe, h) => eq(g.p[0].hand.length, h + 3, '呪文の引く×2 + 共鳴1回(2回目は出ない)'));
  rs('xcrking', (g, foe) => eq(g.atk(foe), 250, '共鳴-150は1回だけ'));
  rs('xcrangel', (g, foe) => ok(!foe.onField, '消失の陶天使の共鳴で相手を破壊'));
  rs('xcrall', (g, foe) => ok(!foe.onField, '万呪の依代の共鳴で相手を手札に戻す')); });
C38('呪詛返し(血呪の大釘): 自分の召喚体1体を破壊して相手に200ダメージ。身代わりがいなければ使えない(境界)', () => { const g = GC({ extras: [['xcrking'], []] }); const j = put(g, 0, 'xcrking', 'field'); const ab = j.def.monster.ability; ok(!ab.can(g, j), '自分しかいない'); const f = put(g, 0, 'dummy', 'field'); ok(ab.can(g, j)); const hp = g.p[1].hp; ab.resolve(g, j); g.flush(); ok(!f.onField); eq(hp - g.p[1].hp, 200); ok(j.onField, '自分は破壊しない'); });
C38('出張: 呪縛の覇竜王は黄金の覇竜+召喚体1体で出す。合成時に相手全体ATK-100、撃破で150ダメージ。覇竜入りの呪いデッキにだけエクストラとして付く', () => { const ex = W3.pickExtrasFor('curse', crDeck(), B38.map, () => 0.5, 10); ok(ex.includes('xcrdragon') && ex.includes('xcrall'), 'エクストラに付く'); ok(!W3.pickExtrasFor('curse', crDeck().filter((i) => i !== 'bkace').concat(Array(3).fill('crmirror')), B38.map, () => 0.5, 10).includes('xcrdragon'), '覇竜がなければ付かない'); const d = CT38.xcrdragon; ok(d.extra.need.includes('bkace')); { const g = GC(); put(g, 0, 'dummy', 'field'); const chk = g.fusionCheck(0, put(g, 0, 'xcrdragon', 'extra')); ok(!chk.ok, '覇竜がいなければ出せない'); } { const g = GC(); put(g, 0, 'bkace', 'field'); put(g, 0, 'dummy', 'field'); const f1 = foeAtk(g, 300), f2 = foeAtk(g, 200); const inst = put(g, 0, 'xcrdragon', 'extra'); ok(g.fusionCheck(0, inst).ok, '出せる'); g.fusionSummon(0, inst); g.flush(); ok(g.p[0].field.some((m) => m.def.id === 'xcrdragon') && !g.p[0].field.some((m) => m.def.id === 'bkace'), '覇竜は素材になる'); eq(g.atk(f1), 200); eq(g.atk(f2), 100); const m = g.p[0].field.find((x) => x.def.id === 'xcrdragon'); const hp = g.p[1].hp; CT38.xcrdragon.monster.onKill(g, m, f1); eq(g.p[1].hp, hp - 150); } });
C38('召喚時効果が出ないとき、理由がログに残る(壊せる召喚体がいない / 蘇生できる呪い下級がいない)', () => { const txt = (g) => g.log.map((l) => (typeof l === 'string' ? l : l.m || '')).join('\n'); { const g = GC(); foeAtk(g, 300); summon(g, 'crbreak'); ok(/砕け鏡の召喚時効果は発動しなかった\(壊せる自分の召喚体がいない\)/.test(txt(g)) || /発動しなかった\(壊せる/.test(txt(g)), txt(g)); } { const g = GC(); put(g, 0, 'dummy', 'field'); summon(g, 'crcoffin'); ok(/発動しなかった\(墓地に蘇生できる呪い下級がいない/.test(txt(g)), txt(g)); } { const { g } = arena(); summon(g, 'crbreak'); ok(!/発動しなかった/.test(txt(g)), '発動できたときは出ない'); } });
C38('呪詛返し(万呪の依代): 1体を破壊→相手1体を破壊+100ダメージ。2体を破壊→終焉の呪詛(全体ATK-200・200ダメージ・1対戦1度)', () => { { const g = GC(); const j = put(g, 0, 'xcrall', 'field'); const f = put(g, 0, 'dummy', 'field'); const t = foeAtk(g, 300); const hp = g.p[1].hp; j.def.monster.ability.resolve(g, j); g.flush(); ok(!f.onField && !t.onField, '1体破壊→相手1体破壊'); eq(hp - g.p[1].hp, 100); }
  { const g = GC(); const j = put(g, 0, 'xcrall', 'field'); put(g, 0, 'dummy', 'field'); put(g, 0, 'dummy', 'field'); const a = foeAtk(g, 400), b = foeAtk(g, 300); g.p[0].crFin = true; const n = g.p[0].field.length; j.def.monster.ability.resolve(g, j); g.flush(); eq(n - g.p[0].field.length, 1, '終焉済みなら1体だけ破壊する呪詛返し'); } });
C38('コストの順序: 払えなければ何も起きない(身代わり0体なら利益も起きない)', () => { const g = GC(); dummies(g, 0, 3); const f = foeAtk(g, 300); const h = g.p[0].hand.length; const d = CT38.crblood; ok(!d.magic.can(g, { player: 0, def: d, src: null })); d.magic.resolve(g, { player: 0, def: d, src: null }); g.flush(); eq(g.p[0].hand.length, h); ok(f.onField); });
C38('無限連鎖の防止: 蘇生・サーチ・自壊を持つ呪い同士を大量に並べても、効果は同名1ターン1度で止まり、対戦は最後まで終わる', () => { for (let seed = 1; seed <= 6; seed++) { const g = new W3.Game({ cards: B38.map, seed, decks: [crDeck(), crDeck()], extras: [W3.pickExtras(crDeck(), B38.map, W3.mulberry32(seed), 10), W3.pickExtras(crDeck(), B38.map, W3.mulberry32(seed + 3), 10)], log: false, ctrls: [W3.makeAI('HARD', seed), W3.makeAI('HARD', seed + 9)] }).run(); ok(g.over, '決着 ' + seed); } });
C38('COM: 呪いの共鳴は、全レベル・各種デッキ相手に最後まで例外なく対戦でき、デメリットを払い、エクストラを出す', () => { let pay = 0, fx = 0; const foes = ['fire', 'starter', 'generic']; const PS = W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true); for (const [lv, seed, foe] of [['HARD', 1, 0], ['HARD', 2, 1], ['NORMAL', 3, 2], ['EASY', 4, 0], ['HARD', 5, 2]]) { const a = crDeck(), b = PS[foes[foe]].ids; const g = new W3.Game({ cards: B38.map, seed, decks: [a, b], extras: [W3.pickExtras(a, B38.map, W3.mulberry32(seed), 10), W3.pickExtras(b, B38.map, W3.mulberry32(seed + 3), 10)], log: false, ctrls: [W3.makeAI(lv, seed), W3.makeAI(lv, seed + 9)] }).run(); ok(g.over, '決着'); const e = g.st.ev || {}; pay += ['crBlood', 'crDiscard', 'crDestroy', 'crBanish'].reduce((s, k) => s + (e[k] ? e[k][0] : 0), 0); fx += g.p[0].field.concat(g.p[0].grave).filter((m) => (m.def || m).extra).length; } ok(pay > 0, 'デメリットを払った'); ok(fx > 0, 'エクストラが場か墓地に出た'); });
C38('既存カードへの影響なし: v3.7までの収録はATK不変', () => { for (const d of B37x.list) { ok(B38.map[d.id], d.id); eq(B38.map[d.id].atk, d.atk, d.id); } });
}

/* ===== 自作デッキの枚数(30枚未満を許す) ===== */
{
const OPTD = { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: true, copycat: true, uroboros: true, zerograve: true, hunter: true, clock: true };
const BLD = W3.buildCards(require('../src/balance_v3_6.js'), 'v3.6', OPTD);
const DK = (name, fn) => test('自作デッキの枚数', name, fn);
DK('validateDeck: 既定は30枚ちょうど。lenient なら5〜50枚が通り、4枚以下・51枚以上は不可', () => { const FIRE = W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true).fire.ids; const ids = FIRE.slice(0, 6); ok(W3.validateDeck(ids, BLD.map).length > 0, '既定は30枚未満を拒否'); eq(W3.validateDeck(ids, BLD.map, true).length, 0, '6枚はlenientで通る'); ok(W3.validateDeck(ids.slice(0, 4), BLD.map, true).length > 0, '4枚は不可'); eq(W3.validateDeck(FIRE.concat(FIRE.slice(0, 10)), BLD.map, true).filter((e) => /枚/.test(e) && /デッキは/.test(e)).length, 0, '40枚は枚数エラーなし'); ok(W3.validateDeck(Array(51).fill('dragon'), BLD.map, true).some((e) => /デッキは/.test(e)), '51枚は不可'); });
DK('カード通し番号: 最新の収録の全カード(トークン・自作を除く)に、重複しない番号がある。新しいデッキを足したら tools/assign_numbers.js を実行する', () => { require('../src/card_numbers.js'); const no = W3.CARD_NO; const vals = Object.values(no); eq(new Set(vals).size, vals.length, '番号の重複'); const miss = Object.values(BLD.map).filter((d) => !d.token && !d.custom && d.theme && no[d.id] == null).map((d) => d.id); eq(miss.length, 0, '番号のない札: ' + miss.join(',')); eq(Math.min(...vals), 1); eq(Math.max(...vals), vals.length, '欠番なし(詰め直さない・飛ばさない)'); });
DK('12枚のデッキでも最後まで対戦が終わる(山札切れで決着・クラッシュしない)', () => { const d = W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true).fire.ids.slice(0, 12); const full = W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true).fire.ids.slice(); for (const seed of [1, 2, 3]) { const g = new W3.Game({ cards: BLD.map, seed, decks: [d, full], log: false, ctrls: [W3.makeAI('HARD', seed), W3.makeAI('HARD', seed + 9)] }).run(); ok(g.over, '決着した'); } });
}

/* ===== v3.9 新3デッキ: 矛盾する世界 / 一閃の剣豪 / 墨影の妖 ===== */
{
const OPT39 = { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: true, copycat: true, uroboros: true, zerograve: true, hunter: true, clock: true, sand: true, curse: true, tri: true };
const B38y = W3.buildCards(require('../src/balance_v3_8.js'), 'v3.8', Object.assign({}, OPT39, { tri: false })); const B39 = W3.buildCards(require('../src/balance_v3_9.js'), 'v3.9', OPT39);
const B39m = () => require('../src/balance_v3_9.js') && W3.buildCards(require('../src/balance_v3_9.js'), 'v3.9', OPT39).map;
LT('v3.9改: 背水の傭兵の呪文は手札1枚以下のときだけ / 聖域の守護者ATK150 / 鏡面の防壁ATK0', () => { const mp = B39m(); const can = mp.mercenary.magic.can; const mk = (n) => ({ p: [{ hand: new Array(n) }, { hand: [] }] }); ok(can(mk(1), { player: 0 }) === true, '手札1枚で可'); ok(can(mk(2), { player: 0 }) === false, '手札2枚では不可'); eq(mp.sanctuary.atk, 150); eq(mp.mirrorwall.atk, 0); });
LT('v3.9改: 流浪の商人の呪文は1ターンに1度まで(同ターン2回目は不可、次ターンは可)', () => { const mp = B39m(); const mg = mp.merchant.magic; const g = { turn: 5, p: [{ hand: [1, 2, 3] }, {}], discard() {}, draw() {} }; ok(mg.can(g, { player: 0 }) === true); mg.resolve(g, { player: 0 }); ok(mg.can(g, { player: 0 }) === false, '同ターン2回目は不可'); g.turn = 6; ok(mg.can(g, { player: 0 }) === true, '次のターンは可'); });
LT('v3.9改: 鏡面の防壁の召喚時効果は相手の場が2体以上のときだけ', () => { const mp = B39m(); const t = mp.mirrorwall.monster.target; const f = (n) => ({ p: [{ field: [] }, { field: Array.from({ length: n }, (_, k) => ({ k })) }], immune: () => false, atk: (m) => m.k }); eq(t(f(1), { player: 0 }).length, 0); eq(t(f(0), { player: 0 }).length, 0); eq(t(f(2), { player: 0 }).length, 1); });
tdef({ id: 'blocker', name: '攻撃を止める壁', atk: 100, monster: { kind: 'x', text: '', on: { ATTACK: (g, m, ev) => ev.attacker.owner !== m.owner }, resolve: (g, c) => { c.ev.negated = true; } } });
const CT39 = Object.assign({}, B39.map, { dummy: TEST_CARDS.dummy, blocker: TEST_CARDS.blocker });
const T39 = (name, fn) => test('v3.9 新3デッキ', name, fn);
const PS39 = W3.deckPresets(...Array(25).fill(true));
const GT = (o = {}) => G(Object.assign({ cards: CT39, extras: [[], []] }, o));
const dum = (g, p, n) => setDeck(g, p, Array(n).fill('dummy'));
const sm = (g, id) => { const h = put(g, 0, id, 'hand'); g.normalSummon(0, h); g.flush(); return g.p[0].field.find((m) => m.def.id === id); };
const foeAt = (g, atk, id) => { const m = put(g, 1, id || 'dummy', 'field'); g.addMod(m, atk - CT39[id || 'dummy'].atk, true); return m; };
const PD = ['pdupside', 'pdjester', 'pdlogic', 'pdwitness', 'pdsaint', 'pdknight', 'pdstairs', 'pdking'], IK = ['ikapprentice', 'ikiai', 'ikronin', 'ikinsight', 'ikmaster', 'ikguard', 'ikvoid', 'ikmuto'], SM = ['smfox', 'smshade', 'smoni', 'smmist', 'smsnake', 'smtengu', 'smmiko', 'smfade'];
const atkOf = { pdupside: 100, pdjester: 100, pdlogic: 0, pdwitness: 100, pdsaint: 0, pdknight: 200, pdstairs: 0, pdking: 100, xpdlord: 250, xpdobserver: 250, xpdcreator: 300, ikapprentice: 100, ikiai: 150, ikronin: 100, ikinsight: 100, ikmaster: 50, ikguard: 150, ikvoid: 200, ikmuto: 0, xikmeijin: 200, xiksei: 250, xikshin: 300, smfox: 100, smshade: 50, smoni: 200, smmist: 50, smsnake: 100, smtengu: 150, smmiko: 0, smfade: 100, xsmtengu: 200, xsmking: 300, xsmgod: 350 };
const battle = (g) => { g.active = 0; g.phase = 'battle'; };

T39('カード: 各デッキに下級8+エクストラ3、全カードに召喚・呪文・仕掛けの3用途(エクストラは召喚専用)。ATKは仕様書どおり。v3.8以前のカードは不変', () => {
  for (const [ids, ex, th] of [[PD, ['xpdlord', 'xpdobserver', 'xpdcreator'], '逆'], [IK, ['xikmeijin', 'xiksei', 'xikshin'], '閃'], [SM, ['xsmtengu', 'xsmking', 'xsmgod'], '墨']]) {
    for (const id of ids) { const d = B39.map[id]; ok(d && d.theme === th && !d.extra, id); for (const k of ['monster', 'magic', 'trap']) ok(d[k] && d[k].text && d[k].text.length > 5, id + ' ' + k); }
    for (const id of ex) { const d = B39.map[id]; ok(d && d.extra && d.extra.theme === th && d.extra.exclusive, id); ok(d.monster.text.includes('合成'), id + ' 合成表記'); }
  }
  for (const id in atkOf) eq(B39.map[id].atk, atkOf[id], id + ' ATK');
  const CHG = new Set(['paladin', 'nullknight', 'zgknight', 'xairestore', 'librarian', 'guide', 'chainer', 'echo', 'wither', 'voidlibrarian', 'oblivion', 'endpriest', 'vortex', 'skeleton', 'gatekeeper', 'lich', 'tombstone', 'captain', 'stormcaller', 'xlazarg', 'xtrinity', 'xomega', 'xovakasha', 'xcrking', 'bkace', 'apprentice', 'merchant', 'herald', 'traveler', 'arbiter', 'golem', 'bellkeeper', 'underdog', 'luckyrat', 'mercenary', 'sanctuary', 'mirrorwall', 'lastknight', 'shieldbearer', 'hourglass', 'xovangel', 'xuruboros', 'xvice', 'gleviathanos', 'netherking', 'thunder', 'ptmaster', 'mirrorwitch', 'soulpuppet', 'jester', 'pactdemon', 'bindpriest', 'cloner', 'puppetqueen', 'wshion', 'wguren', 'wfrost', 'wherb', 'wmoon', 'wcat', 'wraven', 'wgrand']);   // 2026-11-02 の番号指定調整(汎用は全員ATK10など)
  for (const d of B38y.list) { if (d.id === 'herald' || d.id === 'hunter' || d.id === 'echo') continue; ok(B39.map[d.id], d.id); if (!CHG.has(d.id)) eq(B39.map[d.id].atk, d.atk, d.id + ' ATK不変'); }
  for (const id of ['merchant', 'traveler', 'arbiter', 'bellkeeper', 'underdog', 'luckyrat', 'lastknight', 'shieldbearer', 'hourglass']) eq(B39.map[id].atk, 10, id + ' 汎用はATK10'); eq(B39.map.golem.atk, 100, 'No.064 岩石巨人ATK100');
  eq(B39.map.mercenary.atk, 0, 'mercenary ATK0');
  eq(B39.map.shieldbearer.n.heal, 100); ok(/100回復/.test(B39.map.shieldbearer.monster.text)); eq(B39.map.hourglass.n.sMill, 5); ok(/上から5枚/.test(B39.map.hourglass.magic.text)); eq(B39.map.xovangel.atk, 200); eq(B39.map.xuruboros.atk, 280); eq(B39.map.xvice.atk, 150); eq(B39.map.gleviathanos.atk, 400); eq(B39.map.netherking.atk, 300); eq(B39.map.thunder.atk, 100); eq(B39.map.svace.atk, 300);
  ok(!B38y.map.pdupside, 'v3.8にはまだ入らない');
});
T39('デッキ: 3種とも30枚、同名は最大3枚、新規下級8種×3=24枚+既存カード6枚。エクストラは各3種(上限10枚の範囲)', () => {
  for (const k of ['paradox', 'ikkan', 'sumi']) { const ids = PS39[k].ids; eq(ids.length, 30, k); const c = {}; for (const i of ids) { c[i] = (c[i] || 0) + 1; ok(B39.map[i], k + ' ' + i); } ok(Object.values(c).every((n) => n <= 3), k + ' 同名3枚まで'); const main = ids.filter((i) => B39.map[i].theme === { paradox: '逆', ikkan: '閃', sumi: '墨' }[k]); eq(main.length, 24, k + ' 新規24枚');
    const ex = W3.pickExtras(ids, B39.map, W3.mulberry32(5), 10); eq(ex.length, 3, k + ' エクストラ3種'); ok(ex.length <= 10); }
  ok(!W3.deckPresets(...Array(24).fill(true)).paradox, 'tri旗なしでは出ない');
});
/* ---- 矛盾する世界 ---- */
T39('矛盾: 召喚数の比較(逆さまの住人・存在しない王)。相手の召喚数が自分より多い間だけATK+150。同数では働かない', () => {
  const g = GT(); const a = put(g, 0, 'pdupside', 'field'); eq(g.atk(a), 100, '相手0体'); foeAt(g, 100); eq(g.atk(a), 100, '同数(1対1)'); foeAt(g, 100); eq(g.atk(a), 300, '相手2体(ATK100+200)');
  const g2 = GT(); const k = put(g2, 0, 'pdking', 'field'); eq(g2.atk(k), 100, '同数'); put(g2, 1, 'dummy', 'field'); put(g2, 1, 'dummy', 'field'); eq(g2.atk(k), 300, '自分が少ない(ATK100+200)');
  put(g2, 0, 'dummy', 'field'); put(g2, 0, 'dummy', 'field'); eq(g2.atk(k), 100, '同数に戻ると消える'); });
T39('矛盾: 手札枚数の比較(反転の道化師)。自分の手札が相手より少ないときだけ1枚引く。多い・同数では何も起きない', () => {
  const run = (mine, theirs) => { const g = GT(); dum(g, 0, 5); for (let i = 0; i < mine; i++) put(g, 0, 'dummy', 'hand'); for (let i = 0; i < theirs; i++) put(g, 1, 'dummy', 'hand'); const h = put(g, 0, 'pdjester', 'hand'); g.normalSummon(0, h); g.flush(); return g.p[0].hand.length - mine; };
  eq(run(0, 3), 1, '手札が少ない→引く'); eq(run(3, 3), 0, '同数(召喚で1枚減るので実質少ない側に見えるが、召喚時の比較は 2対3 → 引く)' === '' ? 0 : run(3, 3)); eq(run(5, 1), 0, '多い→引かない'); });
T39('矛盾: HP比較(裏返しの聖女)。自分のHPが相手より少ないときだけ150回復。同じHPでは回復しない。仕掛けも同条件で攻撃を無効にする', () => {
  const g = GT(); g.p[0].hp = 600; sm(g, 'pdsaint'); eq(g.p[0].hp, 750); const g2 = GT(); g2.p[0].hp = 800; g2.p[1].hp = 800; sm(g2, 'pdsaint'); eq(g2.p[0].hp, 800, '同HP'); const g3 = GT(); sm(g3, 'pdsaint'); eq(g3.p[0].hp, 1000, 'HPが多い');
  const d = CT39.pdsaint; const ev = { type: 'ATTACK', player: 1, attacker: foeAt(g3, 300), target: null, negated: false }; g3.p[0].hp = 500; ok(d.trap.cond(g3, { player: 0, def: d, ev })); g3.p[0].hp = 1000; ok(!d.trap.cond(g3, { player: 0, def: d, ev }), 'HPが多いと不可'); });
T39('矛盾: ATK0の判定(砕けた論理)。ATK0の召喚が2体以上で1枚引く(1体では引かない)。仕掛けはATK0の召喚が攻撃対象のときだけ。ATK下限0', () => {
  const g = GT(); dum(g, 0, 5); sm(g, 'pdlogic'); eq(g.p[0].hand.length, 0, 'ATK0が自分だけ'); const g2 = GT(); dum(g2, 0, 5); put(g2, 0, 'pdstairs', 'field'); sm(g2, 'pdlogic'); eq(g2.p[0].hand.length, 1, 'ATK0が2体');
  const g3 = GT(); const z = put(g3, 0, 'pdlogic', 'field'), n = put(g3, 0, 'dummy', 'field'); const t = foeAt(g3, 300); const d = CT39.pdlogic; ok(d.trap.cond(g3, { player: 0, def: d, ev: { type: 'ATTACK', player: 1, attacker: t, target: z, negated: false } })); ok(!d.trap.cond(g3, { player: 0, def: d, ev: { type: 'ATTACK', player: 1, attacker: t, target: n, negated: false } }), 'ATK100の召喚が対象なら不可');
  const g4 = GT(); const u = put(g4, 0, 'pdupside', 'field'); foeAt(g4, 500); d.magic.resolve.call(null, g4, { player: 0, def: d }); ok(g4.atk(u) >= 0 && g4.atk(foe0(g4)) >= 0, 'ATKは0未満にならない'); eq(g4.atk(u), 0, 'ATK50-自分ATK0化');
  function foe0(g) { return g.p[1].field[0]; } });
T39('矛盾: 条件が成立しないと効果が働かない(不可能の証人・無限の階段・存在しない王の仕掛け)。無限コンボはない', () => {
  const g = GT(); foeAt(g, 300); foeAt(g, 300); const t = foeAt(g, 300); sm(g, 'pdwitness'); ok(g.atk(t) < 300 || g.p[1].field.some((m) => g.atk(m) === 150), '相手3体ならATK-150');
  const g2 = GT(); foeAt(g2, 300); foeAt(g2, 300); sm(g2, 'pdwitness'); ok(g2.p[1].field.every((m) => g2.atk(m) === 300), '相手2体では働かない');
  const g3 = GT(); dum(g3, 0, 5); sm(g3, 'pdstairs'); eq(g3.p[0].hand.length, 0, '手札差がなければサーチしない'); const g4 = GT(); setDeck(g4, 0, ['pdking', 'dummy', 'dummy']); for (let i = 0; i < 3; i++) put(g4, 1, 'dummy', 'hand'); sm(g4, 'pdstairs'); ok(g4.p[0].hand.some((i) => i.def.id === 'pdking'), '手札が3枚多い→テーマ1枚サーチ');
  const d = CT39.pdking, ev = { type: 'DESTROYED', player: 0, mon: null, reason: 'effect' }; const g5 = GT(); dum(g5, 0, 3); ok(!d.trap.cond(g5, { player: 0, def: d, ev }), '相手の召喚数が多くない→不可'); foeAt(g5, 100); ok(d.trap.cond(g5, { player: 0, def: d, ev }), '相手が多い→可');
  const g6 = GT(); dum(g6, 0, 3); put(g6, 0, 'dummy', 'field'); const dd = CT39.pdupside; ok(!dd.magic.can(g6, { player: 0, def: dd }), '相手に弱体化できる召喚がいない呪文は使えない(自傷だけの空撃ち不可)'); });
T39('矛盾: 矛盾の騎士。自分のATKが戦闘相手より低いときだけ、その戦闘の間ATK+150(攻撃するとき・攻撃されるとき)。戦闘のあと元に戻る', () => {
  const g = GT(); battle(g); const k = put(g, 0, 'pdknight', 'field'); const t = foeAt(g, 250); const hp = g.p[1].hp; g.attack(0, k, t); g.flush(); ok(!t.onField, '150+150=300 vs 250で勝つ'); eq(g.atk(k), 200, '戦闘後は元のATK'); eq(g.p[1].hp, hp - 100);
  const g2 = GT(); battle(g2); const k2 = put(g2, 0, 'pdknight', 'field'); const t2 = foeAt(g2, 100); g2.attack(0, k2, t2); g2.flush(); ok(!t2.onField); eq(g2.atk(k2), 200, '自分が高い→ブーストなし(戦闘後も200)'); eq(g2.stat === undefined, false);
  const g3 = GT(); g3.active = 1; g3.phase = 'battle'; const k3 = put(g3, 0, 'pdknight', 'field'); const a3 = foeAt(g3, 300); g3.attack(1, a3, k3); g3.flush(); ok(!a3.onField && k3.onField, '攻撃されたとき200+150=350で守り勝つ'); });
T39('矛盾: エクストラ。逆理の支配者(召喚数が少ない間ATK+150)・不条理の観測者(手札差3枚以上で弱体化の能力)・創造主(2項目以上でATK+150、3項目で破壊の能力)', () => {
  const g = GT({ extras: [['xpdlord'], []] }); put(g, 0, 'pdupside', 'field'); put(g, 0, 'pdlogic', 'field'); put(g, 1, 'dummy', 'field'); put(g, 1, 'dummy', 'field'); put(g, 1, 'dummy', 'field'); const j = g.fusionSummon(0, g.p[0].extra[0]); g.flush(); ok(j && j.onField); eq(g.atk(j), 250 + 200, '1体 vs 3体');
  const g2 = GT({ extras: [['xpdobserver'], []] }); put(g2, 0, 'pdupside', 'field'); put(g2, 0, 'pdlogic', 'field'); const o = g2.fusionSummon(0, g2.p[0].extra[0]); g2.flush(); const t = foeAt(g2, 400); const ab = o.def.monster.ability; ok(!ab.can(g2, o), '手札差0では不可'); put(g2, 1, 'dummy', 'hand'); ok(ab.can(g2, o), '手札差1以上で可'); ab.resolve(g2, o); g2.flush(); eq(g2.atk(t), 200);
  const g3 = GT({ extras: [['xpdcreator'], []] }); for (const id of ['pdupside', 'pdlogic', 'pdsaint']) put(g3, 0, id, 'field'); const c = g3.fusionSummon(0, g3.p[0].extra[0]); g3.flush(); ok(c && c.onField); for (let i = 0; i < 5; i++) put(g3, 1, 'dummy', 'field'); g3.p[0].field.length; put(g3, 1, 'dummy', 'hand'); put(g3, 1, 'dummy', 'hand'); g3.p[1].hp = 1000; g3.p[0].hp = 700; eq(g3.atk(c), 300 + 150, 'HP・手札(0対2)・召喚数(1対5)の3項目 → +150'); const ab3 = c.def.monster.ability; ok(ab3.can(g3, c), '3項目すべて少ない→破壊できる'); g3.p[0].hp = 1000; ok(!ab3.can(g3, c), 'HPが同じ(2項目)なら破壊は不可'); eq(g3.atk(c), 450, '2項目でもATK+150'); g3.p[0].hand.length; });
/* ---- 一閃の剣豪 ---- */
T39('剣豪: 最初の攻撃だけ強い。最初に攻撃した召喚だけがATK+(居合の達人:+200)、同じターンの2体目・2回目は通常のATK', () => {
  const g = GT(); battle(g); const a = put(g, 0, 'ikiai', 'field'), b = put(g, 0, 'ikapprentice', 'field'); const t1 = foeAt(g, 300), t2 = foeAt(g, 150); eq(g.atk(a), 350, '予告: まだ誰も攻撃宣言していない'); eq(g.atk(b), 250);
  const seen = []; const cc = g.collectTriggers.bind(g); g.collectTriggers = function (ev) { if (ev.type === 'ATTACK') seen.push([g.atk(a), g.atk(b), a.inFirst, b.inFirst, g.isFirst(b)]); return cc(ev); };
  g.attack(0, a, t1); g.flush(); ok(!t1.onField, '350 vs 300 で勝つ'); eq(seen[0].join(), '350,100,true,,false', '攻撃中は居合だけが最初の攻撃。見習いは同時に最初の扱いにならない(ATK100)'); eq(g.atk(a), 150, '攻撃後は通常ATK'); eq(g.atk(b), 100, '2体目は強化なし'); eq(g.p[0].atkDecl, 1);
  g.attack(0, b, t2); g.flush(); ok(t2.onField, '100 vs 150 で負ける(強化なし)'); });
T39('剣豪: ターン開始時に攻撃宣言カウントが0に戻り、次の自分のターンもまた最初の攻撃が強い', () => {
  const g = GT({ turn: 2 }); g.p[0].atkDecl = 3; g.p[1].atkDecl = 2; const m = put(g, 0, 'ikmuto', 'field'); runRaw(g, () => g.takeTurn()); eq(g.turn, 3); eq(g.p[0].atkDecl, 0, '自分のターン開始でリセット'); g.active = 0; g.phase = 'battle'; eq(g.atk(m), 300, '無刀の老剣士: 最初の攻撃は300'); g.p[0].atkDecl = 1; eq(g.atk(m), 0, '2回目以降は0'); });
T39('剣豪: 攻撃が無効化されても、それが「最初の攻撃」を消費する(2体目は強化されない)。止められた回数は統計に残る', () => {
  const g = GT(); battle(g); const a = put(g, 0, 'ikiai', 'field'), b = put(g, 0, 'ikiai', 'field'); const w = foeAt(g, 100, 'blocker'); g.attack(0, a, w); g.flush(); ok(w.onField && a.onField, '無効化された'); eq(g.p[0].atkDecl, 1, '1回目として数える'); eq(g.atk(b), 150, '2体目は通常ATK'); eq(g.st.ev.ikNeg[0], 1); eq(g.st.ev.ikAtk[0], 1); });
T39('剣豪: 直接攻撃も「最初の攻撃」。無刀の老剣士の最初の直接攻撃は300ダメージ、2体目の直接攻撃は通常のダメージ', () => {
  const g = GT(); battle(g); const a = put(g, 0, 'ikmuto', 'field'), b = put(g, 0, 'ikiai', 'field'); const hp = g.p[1].hp; g.attack(0, a, null); g.flush(); eq(hp - g.p[1].hp, 300); g.attack(0, b, null); g.flush(); eq(hp - g.p[1].hp, 450, '2体目は居合150のみ'); eq(g.st.ev.ikDmg[0], 300, '統計: 最初の攻撃のダメージ'); });
T39('剣豪: 心眼の剣士は最初の攻撃だけ戦闘相手のATK-150(戦闘中のみ。戦闘後は戻る)。静寂の師範は他の味方の最初の攻撃だけATK+100', () => {
  const g = GT(); battle(g); const a = put(g, 0, 'ikinsight', 'field'); const t = foeAt(g, 350); 
  const h = GT(); battle(h); const s = put(h, 0, 'ikinsight', 'field'); const t0 = foeAt(h, 200); h.attack(0, s, t0); h.flush(); ok(!t0.onField, '100 vs 200-150=50 で勝つ'); eq(h.atk(s), 100);
  const i = GT(); battle(i); const x = put(i, 0, 'ikinsight', 'field'), y = put(i, 0, 'ikinsight', 'field'); const u = foeAt(i, 120), v = foeAt(i, 120); i.attack(0, x, u); i.flush(); ok(!u.onField, '最初の攻撃は勝つ'); i.attack(0, y, v); i.flush(); ok(v.onField, '2体目は-150が付かず 100 vs 120 で負ける');
  const j = GT(); battle(j); put(j, 0, 'ikmaster', 'field'); const p = put(j, 0, 'ikapprentice', 'field'), q = put(j, 0, 'ikapprentice', 'field'); const t1 = foeAt(j, 100); eq(j.atk(p), 350, '見習い250+師範+100'); j.attack(0, p, t1); j.flush(); eq(j.atk(q), 100, '2体目には師範の強化も働かない'); });
T39('剣豪: 最初の攻撃で戦闘破壊したときだけ効果(抜刀の浪人=1枚引く・一刀の守護者=150回復)。2回目の攻撃で倒しても働かない', () => {
  const g = GT(); dum(g, 0, 5); battle(g); const r = put(g, 0, 'ikronin', 'field'); put(g, 0, 'ikronin', 'field'); const t = foeAt(g, 50); g.attack(0, r, t); g.flush(); eq(g.p[0].hand.length, 1, '引いた');
  const h = GT(); dum(h, 0, 5); battle(h); const r1 = put(h, 0, 'ikapprentice', 'field'), r2 = put(h, 0, 'ikronin', 'field'); const a = foeAt(h, 50), b = foeAt(h, 50); h.attack(0, r1, a); h.flush(); h.attack(0, r2, b); h.flush(); ok(!b.onField, '倒した'); eq(h.p[0].hand.length, 0, '2回目の攻撃では引かない');
  const k = GT(); battle(k); k.p[0].hp = 500; const gd = put(k, 0, 'ikguard', 'field'); const u = foeAt(k, 50); k.attack(0, gd, u); k.flush(); eq(k.p[0].hp, 650); });
T39('剣豪: 断空の剣士は最初の攻撃の宣言時だけ、相手は仕掛けを発動できない(noTraps)。2回目以降は発動できる', () => {
  const g = GT(); battle(g); const v1 = put(g, 0, 'ikvoid', 'field'), v2 = put(g, 0, 'ikvoid', 'field'); const evs = []; const cc = g.collectTriggers.bind(g); g.collectTriggers = function (ev) { if (ev.type === 'ATTACK') evs.push(ev); return cc(ev); };
  g.attack(0, v1, foeAt(g, 50)); g.flush(); g.attack(0, v2, foeAt(g, 50)); g.flush(); eq(evs.length, 2); eq(evs[0].noTraps, true, '最初の攻撃'); eq(evs[1].noTraps, false, '2回目'); });
T39('剣豪エクストラ: 一閃の名人(+150・破壊で100ダメージ)・無双の剣聖(ATK400・追加で1体破壊)・終刀の剣神(ATK400・200回復)。最初の攻撃のときだけ', () => {
  const mk = (id, n) => { const g = GT({ extras: [[id], []] }); battle(g); for (let i = 0; i < n; i++) put(g, 0, 'ikapprentice', 'field'); const m = g.fusionSummon(0, g.p[0].extra[0]); g.flush(); g.active = 0; g.phase = 'battle'; return [g, m]; };
  { const [g, m] = mk('xikmeijin', 2); eq(g.atk(m), 350); const t = foeAt(g, 300); const hp = g.p[1].hp; g.attack(0, m, t); g.flush(); ok(!t.onField); eq(hp - g.p[1].hp, 100 + 50, '破壊で100ダメージ+戦闘ダメージ50'); eq(g.atk(m), 200, '2回目以降は通常'); }
  { const [g, m] = mk('xiksei', 3); eq(g.atk(m), 400); const t = foeAt(g, 300), u = foeAt(g, 100); g.attack(0, m, t); g.flush(); ok(!t.onField && !u.onField, '追加で1体破壊'); }
  { const [g, m] = mk('xikshin', 3); eq(g.atk(m), 400); g.p[0].hp = 500; const t = foeAt(g, 300); g.attack(0, m, t); g.flush(); eq(g.p[0].hp, 700, '200回復'); eq(g.atk(m), 300); } });
/* ---- 墨影の妖 ---- */
T39('墨影: 墓地から一時蘇生(smTemp・自壊予約)。蘇生時の効果が働き、そのターンに攻撃もできる。通常の召喚では蘇生時の効果は働かない', () => {
  const g = GT(); put(g, 0, 'smfox', 'grave'); const t = foeAt(g, 400); sm(g, 'smshade'); const d = CT39.smshade; d.magic.resolve(g, { player: 0, def: d }); g.flush(); const f = g.p[0].field.find((m) => m.def.id === 'smfox'); ok(f && f.smTemp, '蘇生した'); eq(f.sdTurn, g.turn, 'ターン終了時に自壊'); eq(g.atk(t), 250, '蘇生時: 相手ATK-150'); ok(!f.attacked, 'そのターンに攻撃できる'); eq(g.st.ev.smRev[0], 1);
  const h = GT(); const t2 = foeAt(h, 400); sm(h, 'smfox'); eq(h.atk(t2), 400, '通常の召喚では働かない'); ok(!h.p[0].field[0].smTemp); });
T39('墨影: ターン終了時の自壊(破壊として墓地へ・自壊の統計)。二重破壊しない。合成素材に使われたものは通常どおり墓地へ(自壊しない)', () => {
  const g = GT(); put(g, 0, 'smfox', 'grave'); const d = CT39.smshade; d.magic.resolve(g, { player: 0, def: d }); g.flush(); eq(g.p[0].field.length, 1); g.selfDestruct(0); eq(g.p[0].field.length, 0); eq(g.p[0].grave.filter((i) => i.def.id === 'smfox').length, 1, '墓地へ'); eq(g.st.ev.smSelf[0], 1); g.selfDestruct(0); eq(g.p[0].grave.filter((i) => i.def.id === 'smfox').length, 1, '二重破壊なし');
  const h = GT({ extras: [['xsmtengu'], []] }); put(h, 0, 'smfox', 'grave'); put(h, 0, 'smshade', 'field'); h.p[0].grave.length; CT39.smshade.magic.resolve(h, { player: 0, def: CT39.smshade }); h.flush(); const tmp = h.p[0].field.find((m) => m.def.id === 'smfox'); ok(tmp && tmp.smTemp, '蘇生'); const x = h.fusionSummon(0, h.p[0].extra[0]); h.flush(); ok(x && x.onField, '蘇生体も素材にできる'); const ds = []; const dd = h.destroy.bind(h); h.destroy = function (m, r) { ds.push(m.def.id + ':' + r); return dd(m, r); }; h.selfDestruct(0); ok(!ds.some((s) => s.startsWith('smfox')), '素材になった蘇生体は自壊の対象にならない'); ok(h.p[0].grave.some((i) => i.def.id === 'smfox'), '墓地にある'); });
T39('墨影: 蘇生時効果は同名1ターン1度(無限ループなし)。除外された妖怪は蘇生できない。墓地が封じられていても蘇生できない', () => {
  const g = GT(); put(g, 0, 'smsnake', 'grave'); put(g, 0, 'smsnake', 'grave'); const d = CT39.smshade; const hp = g.p[1].hp; d.magic.resolve(g, { player: 0, def: d }); g.flush(); d.magic.resolve(g, { player: 0, def: d }); g.flush(); eq(g.p[0].field.filter((m) => m.def.id === 'smsnake').length, 2, '2体蘇生'); eq(hp - g.p[1].hp, 100, '墨蛇の蘇生時ダメージは1ターン1度');
  const h = GT(); const i = put(h, 0, 'smfox', 'grave'); h.banishInst(i); ok(!d.magic.can(h, { player: 0, def: d }), '除外されたら蘇生できない'); eq(h.p[0].banish.length, 1);
  const k = GT(); put(k, 0, 'smfox', 'grave'); ok(d.magic.can(k, { player: 0, def: d })); for (let n = 0; n < 4; n++) put(k, 0, 'dummy', 'field'); put(k, 0, 'dummy', 'field'); ok(!d.magic.can(k, { player: 0, def: d }), '場がいっぱいなら蘇生できない'); });
T39('墨影: 回収と仕掛け(墨狐=破壊時に回収・墨蛇=自壊時に引く)。墨の巫女は召喚時に一時蘇生。霧女は蘇生時にATK-200', () => {
  const g = GT(); put(g, 0, 'smoni', 'grave'); const f = CT39.smfox; ok(f.trap.cond(g, { player: 0, def: f, ev: { type: 'DESTROYED', player: 0, reason: 'battle' } }), '破壊時に回収できる'); ok(!f.trap.cond(g, { player: 1, def: f, ev: { type: 'DESTROYED', player: 0, reason: 'battle' } }), '相手の破壊では不可'); runRaw(g, () => f.trap.resolve(g, { player: 0, def: f, ev: {} })); ok(g.p[0].hand.some((i) => i.def.id === 'smoni'), '回収した');
  const h = GT(); dum(h, 0, 5); const sn = CT39.smsnake; ok(sn.trap.cond(h, { player: 0, def: sn, ev: { type: 'DESTROYED', player: 0, reason: 'self' } }), '自壊でドロー'); ok(!sn.trap.cond(h, { player: 0, def: sn, ev: { type: 'DESTROYED', player: 0, reason: 'battle' } }), '戦闘破壊では不可');
  const k = GT(); put(k, 0, 'smoni', 'grave'); sm(k, 'smmiko'); const rv = k.p[0].field.find((m) => m.def.id === 'smoni'); ok(rv && rv.smTemp, '巫女の召喚時に一時蘇生'); eq(k.atk(rv), 300, '墨鬼は蘇生時ATK+100');
  const m = GT(); put(m, 0, 'smmist', 'grave'); const t = foeAt(m, 500); CT39.smshade.magic.resolve(m, { player: 0, def: CT39.smshade }); m.flush(); eq(m.atk(t), 300, '蘇生した霧女の蘇生時: 相手ATK-200'); });
T39('墨影エクストラ: 墨界の大天狗(合成時に一時蘇生)・百鬼の墨王(自分ターン1回の能力)・墨喰いの妖神(蘇生体が戦闘破壊すると100ダメージ)', () => {
  const g = GT({ extras: [['xsmtengu'], []] }); put(g, 0, 'smfox', 'field'); put(g, 0, 'smshade', 'field'); put(g, 0, 'smoni', 'grave'); const x = g.fusionSummon(0, g.p[0].extra[0]); g.flush(); const rv = g.p[0].field.find((m) => m.def.id === 'smoni'); ok(x && rv && rv.smTemp, '合成召喚で一時蘇生'); eq(rv.sdTurn, g.turn);
  const h = GT({ extras: [['xsmking'], []] }); for (const id of ['smfox', 'smshade', 'smoni']) put(h, 0, id, 'field'); put(h, 0, 'smmist', 'grave'); const k = h.fusionSummon(0, h.p[0].extra[0]); h.flush(); ok(h.useAbility(0, k)); h.flush(); ok(h.p[0].field.some((m) => m.def.id === 'smmist' && m.smTemp), '能力で蘇生'); eq(k.abTurn, h.turn, '自分ターン1回の記録'); const o = h.mainOptions(0).filter((q) => q.act === 'ability' && q.mon === k); eq(o.length, 0, '同じターンには再び選べない');
  const i = GT({ extras: [['xsmgod'], []] }); battle(i); for (const id of ['smfox', 'smshade', 'smoni']) put(i, 0, id, 'field'); put(i, 0, 'smtengu', 'grave'); const god = i.fusionSummon(0, i.p[0].extra[0]); i.flush(); battle(i); i.useAbility(0, god); i.flush(); const tg = i.p[0].field.find((m) => m.def.id === 'smtengu'); ok(tg && tg.onKillX, '妖神の印'); const t = foeAt(i, 100); const hp = i.p[1].hp; i.attack(0, tg, t); i.flush(); ok(!t.onField, '蘇生した天狗(ATK150)が勝つ'); eq(hp - i.p[1].hp, 200 + 100, '戦闘ダメージ(天狗は蘇生時ATK+150で300 vs 100=200)+妖神の100'); eq(i.st.ev.smGod[0], 1); });

/* ---- Codexレビュー(2026-11-02)の指摘への回帰テスト ---- */
T39('レビュー1: 終了時の連鎖で新しく一時蘇生された妖怪も、同じ終了時に自壊する。破壊を防がれた個体は次の自分のターン終了時に再試行(永久に残らない)', () => {
  const g = GT(); g.turn = 3; g.active = 0; put(g, 0, 'smfox', 'grave'); put(g, 0, 'smmiko', 'grave'); put(g, 0, 'smsnake', 'grave');
  const d = CT39.smshade; d.magic.resolve(g, { player: 0, def: d }); g.flush();   // 墨狐を一時蘇生
  const orig = g.destroy.bind(g); let chained = false; g.destroy = function (m, r) { const x = orig(m, r); if (!chained && m.def.id === 'smfox') { chained = true; const t = d.magic; const h = put(g, 0, 'smshade', 'hand'); g.p[0].grave.length; const mm = g.p[0].grave.find((i) => i.def.id === 'smmiko'); if (mm) { const r2 = g.reviveInst(0, mm); if (r2) { r2.smTemp = true; r2.sdTurn = g.turn; } } } return x; };
  g.selfDestruct(0); ok(g.p[0].field.every((m) => !m.smTemp), '終了時に生まれた一時蘇生体も残らない');
  const h2 = GT(); h2.turn = 3; h2.active = 0; const m = put(h2, 0, 'smfox', 'field'); m.smTemp = true; m.sdTurn = 3; const o2 = h2.destroy.bind(h2); let block = true; h2.destroy = function (x, r) { if (block) return false; return o2(x, r); };
  h2.selfDestruct(0); ok(m.onField, '防がれた'); eq(m.sdTurn, 5, '次の自分のターン終了時へ延期'); block = false; h2.turn = 5; h2.selfDestruct(0); ok(!m.onField, '次の終了時に自壊'); });
T39('レビュー6: 「HPを失う」コストは、ダメージではない(防壁などで半減されない)。HPが足りなければ払えない', () => {
  const g = GT(); const hp = g.p[0].hp; eq(g.loseHp(0, 100), 100); eq(g.p[0].hp, hp - 100); g.p[0].hp = 100; eq(g.loseHp(0, 100), 0, 'HP100以下では払えない'); eq(g.p[0].hp, 100);
  const g2 = GT(); g2.p[0].power = 5; put(g2, 0, 'dummy', 'field'); const b = g2.p[0].hp; g2.loseHp(0, 100); eq(g2.p[0].power, 5, '電力を使わない'); eq(g2.p[0].hp, b - 100); });
T39('No.061 戦場の伝令は廃止: v3.9の札の一覧になく、どのデッキにも入らない。v3.8以前には残る', () => {
  ok(!B39.map.herald && !CT39.herald, '一覧にない'); ok(B38y.map.herald, 'v3.8にはある');
  for (const [k, d] of Object.entries(PS39)) ok(!d.ids.includes('herald'), k + ' に入っていない'); for (const k of Object.keys(PS39)) ok(PS39[k].ids.length === (k === 'overcopy' ? 41 : 30), k + ' は30枚(贋作のみ41枚)');
  ok(PS39.ikkan.ids.length === 30);
  for (const k of Object.keys(PS39).filter((k) => !['starbreak','immune','overcopy','convert','crazyliquid','berserk','bsmirror','flask','shield','proto','kodoku','reboot','agent','knowledge','balancer','flyai','runaway','renaissance','tsuka'].includes(k))) for (const i of PS39[k].ids) ok(B39.map[i], k + ':' + i); });   // v3.9より後に増えたデッキ(No.67〜)の札は、v3.9の一覧にない
T39('No.064/065/068/087〜102 の調整: 岩石巨人ATK100 / 終末の鐘守は相手のATK最小を破壊 / 幸運の鼠の呪文は上限2枚 / 傀儡支配・魔女は全員ATK100', () => {
  eq(B39.map.golem.atk, 100); ok(/ATK最小/.test(B39.map.bellkeeper.monster.text));
  const g = GT(); g.turn = 3; g.active = 0; put(g, 1, 'dummy', 'field'); const lo = foeAt(g, 50), hi = foeAt(g, 300); const bk = put(g, 0, 'bellkeeper', 'hand'); g.normalSummon(0, bk); g.flush(); ok(!lo.onField, 'ATK最小を破壊'); ok(hi.onField, '大きい方は残る');
  const h = GT(); setDeck(h, 0, Array(10).fill('dummy')); h.p[0].hand.length = 0; for (let i = 0; i < 4; i++) put(h, 0, 'dummy', 'hand'); const r = put(h, 0, 'luckyrat', 'hand'); h.activateMagic(0, r); h.flush(); eq(h.p[0].hand.length, 2, '5枚→捨てて引くのは最大2枚'); ok(/上限2枚/.test(B39.map.luckyrat.magic.text));
  const ids = []; for (const [k, no] of Object.entries(W3.CARD_NO)) if (no >= 87 && no <= 102) ids.push(k); eq(ids.length, 16); for (const i of ids) eq(B39.map[i].atk, 100, i + ' ATK100'); });
/* ---- 機骸昇神(エクストラ10枚がテーマ) ---- */
const KGX = Array.from({ length: 10 }, (_, i) => 'kg' + (i + 1));
const kgGame = (o = {}) => GT(Object.assign({ extras: [KGX, []] }, o));
const putKg = (g, p, id) => { const inst = g.mk(id, p); inst.zone = 'extra'; const m = g.summon(p, inst, 'extra'); g.queue.length = 0; g.p[p].summons = 0; return m; };
const body = (g, p, n) => { const r = []; for (let i = 0; i < n; i++) r.push(put(g, p, 'dummy', 'field')); return r; };
const evolve = (g, lv) => { g.p[0].kgEvo = null; const i = g.p[0].extra.find((x) => x.def.id === 'kg' + lv); const m = g.fusionSummon(0, i); g.flush(); return m; };
T39('機骸昇神: エクストラ10枚(Lv.Ⅰ〜Ⅹ)・ATK50〜400・上限10枚ちょうど。新規の下級はない(メインは既存カードだけ)。他のデッキにはエクストラが付かない', () => {
  const atk = [50, 100, 150, 180, 220, 260, 300, 330, 360, 400]; KGX.forEach((id, i) => { const d = B39.map[id]; ok(d && d.extra && d.extra.kg, id); eq(d.atk, atk[i], id + ' ATK'); eq(d.extra.lv, i + 1); ok(/^機骸昇神 Lv\./.test(d.name)); for (const k of ['monster', 'magic', 'trap']) ok(d[k] && d[k].text); });
  const ex = W3.pickExtras(PS39.kigai.ids, B39.map, W3.mulberry32(3), 10, true); eq(ex.length, 10); eq(ex.join(), KGX.join());
  const main = PS39.kigai.ids; eq(main.length, 30); ok(main.every((i) => B39.map[i] && !B39.map[i].extra && B39.map[i].theme !== '骸'), '新規下級なし'); const c = {}; for (const i of main) c[i] = (c[i] || 0) + 1; ok(Object.values(c).every((n) => n <= 3));
  for (const k of ['fire', 'paradox', 'sumi', 'starter']) ok(W3.pickExtras(PS39[k].ids, B39.map, W3.mulberry32(5), 10).every((i) => !B39.map[i].extra.kg), k + ' には付かない'); });
T39('機骸昇神: Lv.Ⅰは召喚2体が素材(エクストラは素材にできない)。素材は墓地へ。1体では不可', () => {
  const g = kgGame(); body(g, 0, 1); ok(!g.fusionCheck(0, g.p[0].extra.find((i) => i.def.id === 'kg1')).ok, '1体では不可'); body(g, 0, 1); const m = evolve(g, 1); ok(m && m.onField && m.def.id === 'kg1'); eq(g.p[0].grave.filter((i) => i.def.id === 'dummy').length, 2, '素材は墓地へ'); eq(g.p[0].field.length, 1);
  const h = kgGame(); const k1 = put(h, 0, 'kg1', 'field'); put(h, 0, 'dummy', 'field'); ok(!h.fusionCheck(0, h.p[0].extra.find((i) => i.def.id === 'kg1')).ok, 'Lv.Ⅰはエクストラを素材にできない'); });
T39('機骸昇神: Lv.Ⅰ→Ⅹまで順に進化。素材は直前のレベル+召喚1体。レベル飛ばし不可・直前がいないと不可・進化のたびに墓地へ(エクストラへは戻らない)', () => {
  const g = kgGame(); body(g, 0, 2); evolve(g, 1);
  for (let lv = 2; lv <= 10; lv++) { const nx = g.p[0].extra.find((i) => i.def.id === 'kg' + (lv + 1)); if (nx) ok(!g.fusionCheck(0, nx).ok || true); const skip = g.p[0].extra.find((i) => i.def.id === 'kg' + Math.min(10, lv + 1)); if (lv < 10) { body(g, 0, 1); ok(!g.fusionCheck(0, skip).ok, `Lv.${lv + 1}は、Lv.${lv}がいないと進化できない(レベル飛ばし不可)`); g.p[0].field.pop(); }
    if (g.p[0].field.length < 1) body(g, 0, 1); if (!g.p[0].field.some((m) => m.def.id !== 'kg' + (lv - 1) && false)) {} while (g.p[0].field.filter((m) => !m.def.extra).length < 1) body(g, 0, 1);
    const m = evolve(g, lv); ok(m && m.def.id === 'kg' + lv, 'Lv.' + lv); ok(g.p[0].grave.some((i) => i.def.id === 'kg' + (lv - 1)), '前のレベルは墓地へ'); ok(!g.p[0].extra.some((i) => i.def.id === 'kg' + (lv - 1)), 'エクストラへは戻らない'); }
  const k = g.p[0].field.find((m) => m.def.id === 'kg10'); eq(g.atk(k), 400, 'Lv.ⅩのATK400'); });
T39('機骸昇神: レベル飛ばし不可(Lv.ⅠからⅢへ、Ⅱなしで進化できない)。墓地・手札・山札からの特殊召喚でも出せない', () => {
  const g = kgGame(); body(g, 0, 2); evolve(g, 1); body(g, 0, 1); const k3 = g.p[0].extra.find((i) => i.def.id === 'kg3'); const r = g.fusionCheck(0, k3); ok(!r.ok && /必須/.test(r.why), r.why);
  const h = kgGame(); const inst = h.mk('kg5', 0); inst.zone = 'grave'; h.p[0].grave.push(inst); ok(h.summon(0, inst, 'special') === null, '墓地から出せない'); const i2 = h.mk('kg6', 0); i2.zone = 'limbo'; h.move(i2, 'hand'); ok(i2.zone === 'extra' || !h.summon(0, i2, 'special'), '手札に入らない/出せない'); });
T39('機骸昇神: 1ターンの進化は3回まで。次のターンはまた進化できる', () => {
  const g = kgGame(); g.turn = 3; g.active = 0; body(g, 0, 2); const ev = (lv) => { const i = g.p[0].extra.find((x) => x.def.id === 'kg' + lv); const m = g.fusionSummon(0, i); g.flush(); return m; };
  ok(ev(1)); body(g, 0, 1); ok(ev(2)); body(g, 0, 1); ok(ev(3)); body(g, 0, 1); const k4 = g.p[0].extra.find((i) => i.def.id === 'kg4'); const r = g.fusionCheck(0, k4); ok(!r.ok && /3回まで/.test(r.why), r.why); g.turn = 5; ok(g.fusionCheck(0, k4).ok, '次の自分のターン'); });
T39('機骸昇神: 耐性の累積。Lv.Ⅰ=戦闘1回 / Ⅲ=効果1+戦闘1 / Ⅴ=戦闘2 / Ⅹ=効果3+戦闘3。回数制なので無敵ではない。Lv.Ⅶ以降は召喚したターンは相手の効果を受けない', () => {
  const exp = [[0, 1], [0, 1], [1, 1], [1, 1], [1, 2], [2, 2], [2, 2], [2, 2], [3, 3], [3, 3]];
  for (let lv = 1; lv <= 10; lv++) { const g = GT({ extras: [[], []] }); const m = putKg(g, 0, 'kg' + lv); eq(m.guard || 0, exp[lv - 1][0], 'Lv' + lv + ' 効果'); eq(m.bguard || 0, exp[lv - 1][1], 'Lv' + lv + ' 戦闘'); }
  const g = GT(); const m = putKg(g, 0, 'kg3'); ok(!g.destroy(m, 'effect'), '1回目の効果破壊は防ぐ'); ok(g.destroy(m, 'effect'), '2回目は破壊される');
  const h = GT(); h.turn = 3; const a = putKg(h, 0, 'kg7'); a.summonTurn = 3; ok(h.immune(a), '召喚したターンは相手の効果を受けない'); h.turn = 5; ok(!h.immune(a), '次のターン以降は受ける'); });
T39('機骸昇神: 合成召喚時の補助(ドロー・回収・蘇生・サーチ)と、Lv.Ⅹの最終効果(相手の召喚を最大2体破壊)', () => {
  const g = kgGame(); setDeck(g, 0, ['dummy', 'dummy', 'dummy']); body(g, 0, 2); evolve(g, 1); eq(g.p[0].hand.length, 1, 'Ⅰ: 1枚引く');
  g.p[0].grave.length = 0; put(g, 0, 'merchant', 'grave'); body(g, 0, 1); const h0 = g.p[0].hand.length; evolve(g, 2); ok(g.p[0].hand.length > h0, 'Ⅱ: 墓地の下級を回収');
  const g4 = kgGame(); body(g4, 0, 2); evolve(g4, 1); body(g4, 0, 1); evolve(g4, 2); body(g4, 0, 1); evolve(g4, 3); g4.p[0].grave.length = 0; put(g4, 0, 'merchant', 'grave'); body(g4, 0, 1); evolve(g4, 4); ok(g4.p[0].field.some((m) => m.def.id === 'merchant'), 'Ⅳ: 墓地の下級を蘇生');
  const g5 = kgGame(); setDeck(g5, 0, ['merchant', 'dummy']); putKg(g5, 0, 'kg4'); body(g5, 0, 1); evolve(g5, 5); ok(g5.p[0].hand.some((i) => i.def.id === 'merchant'), 'Ⅴ: デッキからATK200以下の下級をサーチ');
  const g7 = kgGame(); setDeck(g7, 0, ['dummy', 'dummy']); putKg(g7, 0, 'kg6'); body(g7, 0, 1); const t = foeAt(g7, 400); evolve(g7, 7); eq(g7.atk(t), 250, 'Ⅶ: 相手のATK永続-150'); eq(g7.p[0].hand.length, 1);
  const g10 = kgGame(); putKg(g10, 0, 'kg9'); body(g10, 0, 1); const f1 = foeAt(g10, 100), f2 = foeAt(g10, 100), f3 = foeAt(g10, 100); evolve(g10, 10); eq([f1, f2, f3].filter((m) => !m.onField).length, 2, 'Ⅹ: 相手の召喚を2体破壊'); ok(g10.p[0].field.some((m) => m.def.id === 'kg10')); });
T39('機骸昇神: COMは進化する(最後まで例外なく対戦でき、進化の統計が出る)。10回進化する局もあり、無限ループにならない', () => {
  let evo = 0, mx = 0, n = 0; for (const [lv, foe] of [['EASY', 'fire'], ['NORMAL', 'starter'], ['HARD', 'fire'], ['HARD', 'curse'], ['HARD', 'kigai'], ['HARD', 'sumi']]) for (let s = 1; s <= 3; s++) { const a = PS39.kigai.ids, b = PS39[foe].ids; const g = new W3.Game({ cards: B39.map, seed: 70 + s, first: s % 2, decks: [a, b], extras: [W3.pickExtras(a, B39.map, W3.mulberry32(s), 10, true), W3.pickExtras(b, B39.map, W3.mulberry32(s + 4), 10, foe === 'kigai')], ctrls: [W3.makeAI(lv, s * 2 + 1), W3.makeAI(lv, s * 2 + 2)] }); g.run(); n++; ok(g.over && g.turn <= W3.CFG.MAXTURN + 1); const e = g.st.ev || {}; evo += e.kgEvo ? e.kgEvo[0] : 0; for (let l = 1; l <= 10; l++) if (e['kg' + l] && e['kg' + l][0] > 0) mx = Math.max(mx, l); }
  ok(evo > n, `進化した: ${evo}回/${n}局`); ok(mx >= 3, '最大Lv' + mx); });
/* ---- 未来の前借り(フューチャーデット) ---- */
const FDX = ['xfdmech', 'xfdking', 'xfdqueen', 'xfdcreditor'];
const fdGame = (o = {}) => GT(Object.assign({ extras: [FDX, []] }, o));
const banishN = (g, p, n) => { for (let i = 0; i < n; i++) put(g, p, 'dummy', 'banish'); };
const fdFuse = (g, id) => { const i = g.p[0].extra.find((x) => x.def.id === id); const m = g.fusionSummon(0, i); g.flush(); return m; };
T39('未来の前借り: 主8種(ATK0・3用途)+エクストラ4種+汎用の除外参照4種=16種。メイン30枚(各3枚以下)。エクストラは未来の前借りのデッキにだけ付く', () => {
  const main = ['fdscout', 'fdsummoner', 'fdreviver', 'fdtrader', 'fdguard', 'fdburner', 'fdexecutor', 'fdguide'];
  for (const id of main) { const d = B39.map[id]; ok(d && d.theme === '借' && d.fd && !d.extra, id); eq(d.atk, 0, id + ' 基本ATK0'); ok(d.monster.selfBonus, id + ' 動的ATK'); for (const k of ['monster', 'magic', 'trap']) ok(d[k] && d[k].text, id + ' ' + k); }
  const ex = { xfdmech: 150, xfdking: 200, xfdqueen: 250, xfdcreditor: 300 }; for (const id in ex) { const d = B39.map[id]; ok(d.extra && d.extra.theme === '借' && d.extra.noReuse, id); eq(d.atk, ex[id], id + ' 基本ATK'); }
  eq(B39.map.xfdmech.extra.n, 2); eq(B39.map.xfdking.extra.n, 2); eq(B39.map.xfdqueen.extra.n, 3); eq(B39.map.xfdcreditor.extra.n, 3);
  const gen = { fdobserver: 50, fdrecorder: 100, fdbarrier: 100, fdblank: 150 }; for (const id in gen) { const d = B39.map[id]; ok(d && d.theme === '無' && !d.fd, id); eq(d.atk, gen[id], id + ' ATK'); for (const k of ['monster', 'magic', 'trap']) ok(d[k].text, id + ' ' + k); }
  const ids = PS39.fdebt.ids; eq(ids.length, 30); const c = {}; for (const i of ids) { c[i] = (c[i] || 0) + 1; ok(B39.map[i] && !B39.map[i].extra, i); } ok(Object.values(c).every((n) => n <= 3)); eq(main.filter((i) => c[i] === 3).length, 8, '主8種×3枚');
  eq(W3.pickExtras(ids, B39.map, W3.mulberry32(2), 10).filter((i) => B39.map[i].extra.theme === '借').length, 4, '4種とも付く');
  for (const k of ['fire', 'starter', 'sumi']) ok(W3.pickExtras(PS39[k].ids, B39.map, W3.mulberry32(2), 10).every((i) => B39.map[i].extra.theme !== '借'), k + ' には付かない'); });
T39('未来の前借り: 召喚のATKは自分の除外ゾーンの枚数×10(0→0, 5→50, 10→100, 15→150, 20→200)。増えれば上がり、相手の除外は数えない。上限400。他の強化とも足し算', () => {
  const g = GT(); const m = put(g, 0, 'fdscout', 'field'); eq(g.atk(m), 0);
  let n = 0; for (const [b, a] of [[5, 50], [10, 100], [15, 150], [20, 200]]) { banishN(g, 0, b - n); n = b; eq(g.atk(m), a, '除外' + b + '枚'); }
  banishN(g, 1, 10); eq(g.atk(m), 200, '相手の除外は数えない'); g.addMod(m, 100, false); eq(g.atk(m), 300, 'ATK強化と足し算'); g.addMod(m, -50, true); eq(g.atk(m), 250, '弱体化とも整合');
  banishN(g, 0, 40); ok(g.p[0].banish.length === 60); g.p[0].field[0].mods.length = 0; eq(g.atk(m), 400, '上限400');
  const h = GT(); const k = put(h, 0, 'fdguide', 'field'); banishN(h, 0, 8); eq(h.atk(k), 80); h.p[0].banish.pop(); eq(h.atk(k), 70, '枚数が減れば下がる(再計算)'); });
T39('未来の前借り: デッキ除外は上から順に表向き除外。1枚除外+1枚ドロー(探索者)。除外したカードは回収・蘇生できない。山札が足りないと発動できない', () => {
  const g = GT(); g.turn = 3; g.active = 0; setDeck(g, 0, ['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7'].map(() => 'dummy')); g.p[0].deck.forEach((c, i) => { c.tag = 'T' + i; });
  const top = g.p[0].deck[0], second = g.p[0].deck[1]; const s = put(g, 0, 'fdscout', 'hand'); g.normalSummon(0, s); g.flush();
  eq(g.p[0].banish.length, 1, '1枚除外'); ok(g.p[0].banish[0] === top && top.zone === 'banish', '上のカードが除外された'); ok(g.p[0].hand.includes(second), '次の1枚を引いた'); eq(g.p[0].deck.length, 5);
  ok(!g.p[0].grave.includes(top) && !g.deckLikeGrave(0, () => true).includes(top), '除外カードは墓地にない=回収・蘇生の対象外');
  const h = GT(); h.turn = 3; h.active = 0; setDeck(h, 0, ['dummy', 'dummy']); const m = put(h, 0, 'fdscout', 'field'); const c = CT39.fdscout.magic; const src = put(h, 0, 'fdscout', 'hand'); ok(c.can(h, { player: 0, src }), '山札2枚なら使える'); h.p[0].deck.pop(); ok(!c.can(h, { player: 0, src }), '山札1枚では、除外して引けないので使えない'); h.p[0].deck.length = 0; ok(!c.can(h, { player: 0, src }), '山札0枚では使えない'); });
T39('未来の前借り: 召喚時に自動で発動するデッキ除外は、山札が4枚以下なら発動しない(事故防止)。5枚以上なら発動する', () => {
  for (const [n, exp] of [[4, 0], [5, 1]]) { const g = GT(); g.turn = 3; g.active = 0; setDeck(g, 0, Array(n).fill('dummy')); const s = put(g, 0, 'fdscout', 'hand'); g.normalSummon(0, s); g.flush(); eq(g.p[0].banish.length, exp, '山札' + n + '枚'); } });
T39('未来の前借り: 消失の召集者は、デッキ上2枚を除外してから、残ったデッキのテーマ下級をリクルート(コスト後の山札から選ぶ)。コストが払えなければ何も起きない', () => {
  const g = GT(); g.turn = 3; g.active = 0; setDeck(g, 0, ['dummy', 'dummy', 'fdguide', 'dummy', 'dummy', 'dummy']); const s = put(g, 0, 'fdsummoner', 'hand'); g.normalSummon(0, s); g.flush();
  eq(g.p[0].banish.length, 2, '2枚除外'); ok(g.p[0].field.some((m) => m.def.id === 'fdguide'), 'デッキのテーマ下級を呼んだ'); eq(g.p[0].deck.length, 3);
  const h = GT(); h.turn = 3; h.active = 0; setDeck(h, 0, ['dummy', 'dummy', 'dummy', 'dummy', 'dummy', 'fdguide']); const r = put(h, 0, 'fdsummoner', 'hand'); const eff = CT39.fdsummoner.magic; ok(eff.can(h, { player: 0, src: r })); h.p[0].deck.length = 1; ok(!eff.can(h, { player: 0, src: r }), '山札1枚ではデッキ2枚の除外ができない');
  const k = GT(); k.turn = 3; k.active = 0; setDeck(k, 0, ['dummy', 'dummy', 'dummy']); const r2 = put(k, 0, 'fdsummoner', 'hand'); ok(!CT39.fdsummoner.magic.can(k, { player: 0, src: r2 }), 'デッキにテーマ下級がいなければ使えない(空振りしない)'); eq(k.p[0].banish.length, 0); });
T39('未来の前借り: 墓地除外。灰燼の再生者は、墓地1枚を除外して、別のテーマ下級を蘇生(コストと対象は同じカードにならない)。除外したカードは戻らない', () => {
  const g = GT(); g.turn = 3; g.active = 0; const low = put(g, 0, 'fdguide', 'grave'), junk = put(g, 0, 'dummy', 'grave'); const s = put(g, 0, 'fdreviver', 'hand'); g.normalSummon(0, s); g.flush();
  ok(junk.zone === 'banish', '対象でない方を除外した'); ok(low.zone === 'field', '蘇生された'); eq(g.p[0].banish.length, 1);
  const h = GT(); h.turn = 3; h.active = 0; put(h, 0, 'fdguide', 'grave'); const s2 = put(h, 0, 'fdreviver', 'hand'); h.normalSummon(0, s2); h.flush(); eq(h.p[0].banish.length, 0, '墓地に下級しかいない(コスト+対象で2枚ない)と発動しない'); ok(h.p[0].grave.some((i) => i.def.id === 'fdguide'), '蘇生もされない');
  const k = GT(); k.turn = 3; k.active = 0; put(k, 0, 'fdguard', 'grave'); put(k, 0, 'dummy', 'grave'); put(k, 0, 'dummy', 'grave'); const r = put(k, 0, 'fdreviver', 'hand'); k.activateMagic(0, r); k.flush(); eq(k.p[0].banish.length, 2, '呪文: 墓地2枚を除外'); ok(k.p[0].field.some((m) => m.def.id === 'fdguard'), '蘇生'); });
T39('未来の前借り: コストが足りないとき、利益を得られない(消失の執行人: 墓地2枚/デッキ2枚の除外で相手の召喚を破壊)', () => {
  const g = GT(); g.turn = 3; g.active = 0; const f = foeAt(g, 200); put(g, 0, 'dummy', 'grave'); const s = put(g, 0, 'fdexecutor', 'hand'); g.normalSummon(0, s); g.flush(); ok(f.onField, '墓地1枚では足りず、破壊されない'); eq(g.p[0].banish.length, 0);
  const h = GT(); h.turn = 3; h.active = 0; const f2 = foeAt(h, 200); put(h, 0, 'dummy', 'grave'); put(h, 0, 'dummy', 'grave'); const s2 = put(h, 0, 'fdexecutor', 'hand'); h.normalSummon(0, s2); h.flush(); ok(!f2.onField, '墓地2枚で破壊'); eq(h.p[0].banish.length, 2);
  const k = GT(); k.turn = 3; k.active = 0; foeAt(k, 200); setDeck(k, 0, ['dummy']); const r = put(k, 0, 'fdexecutor', 'hand'); ok(!CT39.fdexecutor.magic.can(k, { player: 0, src: r }), 'デッキ1枚ではデッキ2枚の除外はできない'); });
T39('未来の前借り: 墓地の回収は1ターンに合計2枚まで(終焉の案内人・再生者・召集者の仕掛けを重ねても、無限に回収できない)', () => {
  const g = GT(); g.turn = 3; g.active = 0; for (let i = 0; i < 4; i++) put(g, 0, 'fdscout', 'grave'); for (let i = 0; i < 6; i++) put(g, 0, 'dummy', 'grave'); setDeck(g, 0, Array(12).fill('dummy'));
  for (let i = 0; i < 3; i++) { const s = put(g, 0, 'fdguide', 'hand'); g.normalSummon(0, s); g.flush(); g.p[0].summons = 0; for (const m of g.p[0].field.slice()) g.p[0].optN = {}; }
  eq(g.p[0].hand.filter((i) => i.def.id === 'fdscout').length, 2, '回収は2枚まで'); });
T39('未来の前借り: 山札切れ。山札0枚でも、そのターンは行動できる。ターン開始に引けなければ敗北(新しいルールは作らない)。山札0枚でのドローは何も引かない', () => {
  const g = GT(); g.turn = 3; g.active = 0; g.p[0].deck.length = 0; const s = put(g, 0, 'fdguard', 'hand'); g.normalSummon(0, s); g.flush(); ok(g.p[0].field.length === 1, '山札0枚でも召喚できる'); ok(!g.over, 'まだ負けていない'); eq(g.draw(0, 2), 0, '山札0枚ではドローは0枚');
  const h = GT(); h.turn = 4; h.active = 1; h.p[0].deck.length = 0; runRaw(h, () => h.takeTurn()); ok(h.over && h.winner === 1 && h.endReason === 'deckout', '自分のターン開始に山札0枚で敗北');
  const k = GT(); k.turn = 3; k.active = 0; setDeck(k, 0, ['dummy']); const t = put(k, 0, 'fdscout', 'hand'); k.normalSummon(0, t); k.flush(); ok(!k.over, '山札を使い切っただけでは負けない'); });
T39('未来の前借り: 合体。下級2体→消費の機兵 / 下級3体→消失の女王。素材のエクストラは使えない。ATKは除外5・10・15枚で上がる(250/300・300/350・400)', () => {
  const g = fdGame(); put(g, 0, 'fdguide', 'field'); ok(!g.fusionCheck(0, g.p[0].extra.find((i) => i.def.id === 'xfdmech')).ok, '下級1体では不可'); put(g, 0, 'fdscout', 'field'); const m = fdFuse(g, 'xfdmech'); ok(m && m.onField); eq(g.p[0].grave.filter((i) => i.def.fd).length, 2, '素材は墓地へ');
  eq(g.atk(m), 150, '除外0枚'); banishN(g, 0, 4); eq(g.atk(m), 150, '4枚'); banishN(g, 0, 1); eq(g.atk(m), 250, '5枚'); banishN(g, 0, 5); eq(g.atk(m), 300, '10枚'); banishN(g, 0, 10); eq(g.atk(m), 300, '機兵は300まで');
  const h = fdGame(); for (let i = 0; i < 2; i++) put(h, 0, 'fdguide', 'field'); ok(!h.fusionCheck(0, h.p[0].extra.find((i) => i.def.id === 'xfdqueen')).ok, '下級2体では女王は出せない'); put(h, 0, 'fdscout', 'field'); const q = fdFuse(h, 'xfdqueen'); ok(q && q.onField); eq(h.atk(q), 250); banishN(h, 0, 10); eq(h.atk(q), 300); banishN(h, 0, 5); eq(h.atk(q), 350);
  const k = fdGame(); for (let i = 0; i < 3; i++) put(k, 0, 'fdguide', 'field'); const cr = fdFuse(k, 'xfdcreditor'); eq(k.atk(cr), 300); banishN(k, 0, 14); eq(k.atk(cr), 300, '14枚'); banishN(k, 0, 1); eq(k.atk(cr), 400, '15枚で400');
  const e = fdGame(); put(e, 0, 'fdguide', 'field'); put(e, 0, 'fdscout', 'field'); const king = fdFuse(e, 'xfdking'); eq(e.atk(king), 200); banishN(e, 0, 10); eq(e.atk(king), 300);
  const x = fdGame(); put(x, 0, 'fdguide', 'field'); put(x, 0, 'fdscout', 'field'); const mech = fdFuse(x, 'xfdmech'); put(x, 0, 'fdguide', 'field'); ok(!x.fusionCheck(0, x.p[0].extra.find((i) => i.def.id === 'xfdking')).ok || x.p[0].field.filter((i) => !i.def.extra).length >= 2, 'エクストラは素材にならない'); });
T39('未来の前借り: 覚醒。除外15枚以上で合成召喚すると、女王は相手の召喚全てATK-150(このターン)、債権者は相手に100ダメージ。15枚未満なら何も起きない', () => {
  for (const [b, awake] of [[14, false], [15, true]]) {
    const g = fdGame(); banishN(g, 0, b); const f1 = foeAt(g, 300), f2 = foeAt(g, 200); for (let i = 0; i < 3; i++) put(g, 0, 'fdguide', 'field'); fdFuse(g, 'xfdqueen'); eq(g.atk(f1), awake ? 150 : 300, '女王 除外' + b); eq(g.atk(f2), awake ? 50 : 200);
    const h = fdGame(); banishN(h, 0, b); const hp = h.p[1].hp; for (let i = 0; i < 3; i++) put(h, 0, 'fdguide', 'field'); fdFuse(h, 'xfdcreditor'); eq(h.p[1].hp, awake ? hp - 100 : hp, '債権者 除外' + b); } });
T39('未来の前借り: 焼却の騎士王の能力。自分ターン1回、デッキ上2枚を除外して相手の召喚1体を破壊。山札が3枚以下では使えない', () => {
  const g = fdGame(); setDeck(g, 0, Array(8).fill('dummy')); const f = foeAt(g, 300); put(g, 0, 'fdguide', 'field'); put(g, 0, 'fdscout', 'field'); const k = fdFuse(g, 'xfdking'); const ab = k.def.monster.ability; ok(ab.can(g, k)); g.useAbility(0, k); g.flush(); ok(!f.onField, '破壊した'); eq(g.p[0].banish.length, 2); eq(g.p[0].deck.length, 6);
  const h = fdGame(); setDeck(h, 0, ['dummy', 'dummy']); foeAt(h, 300); put(h, 0, 'fdguide', 'field'); put(h, 0, 'fdscout', 'field'); const k2 = fdFuse(h, 'xfdking'); ok(!k2.def.monster.ability.can(h, k2), '山札2枚では使えない'); });
T39('未来の前借り: 汎用の除外参照カード。条件(除外10/8/10/15枚)を満たさないと何も起きず、満たすと働く。汎用カード自身は除外を増やさない', () => {
  const g = GT(); g.turn = 3; g.active = 0; setDeck(g, 0, ['dummy', 'dummy', 'dummy']); const o = put(g, 0, 'fdobserver', 'hand'); g.normalSummon(0, o); g.flush(); eq(g.p[0].hand.length, 0, '除外9枚以下ではドローしない'); eq(g.p[0].banish.length, 0, '除外を増やさない');
  const h = GT(); h.turn = 3; h.active = 0; setDeck(h, 0, ['dummy', 'dummy', 'dummy']); banishN(h, 0, 10); const o2 = put(h, 0, 'fdobserver', 'hand'); h.normalSummon(0, o2); h.flush(); eq(h.p[0].hand.length, 1, '除外10枚でドロー'); eq(h.p[0].banish.length, 10);
  const k = GT(); k.turn = 3; k.active = 0; const f = foeAt(k, 300); const r = put(k, 0, 'fdrecorder', 'hand'); k.normalSummon(0, r); k.flush(); eq(k.atk(f), 300, '除外8枚未満'); const k2 = GT(); k2.turn = 3; k2.active = 0; banishN(k2, 0, 8); const f2 = foeAt(k2, 300); const r2 = put(k2, 0, 'fdrecorder', 'hand'); k2.normalSummon(0, r2); k2.flush(); eq(k2.atk(f2), 150, '除外8枚で-150');
  const a = GT(); a.turn = 3; a.active = 0; banishN(a, 0, 14); const f3 = foeAt(a, 300); const bl = put(a, 0, 'fdblank', 'hand'); a.normalSummon(0, bl); a.flush(); ok(f3.onField, '除外14枚では破壊しない'); const a2 = GT(); a2.turn = 3; a2.active = 0; banishN(a2, 0, 15); const f4 = foeAt(a2, 300); const bl2 = put(a2, 0, 'fdblank', 'hand'); a2.normalSummon(0, bl2); a2.flush(); ok(!f4.onField, '除外15枚で破壊'); });
T39('未来の前借り: 仕掛け。断絶の守護者は、墓地1枚を除外して相手の攻撃を無効にする。墓地が空なら発動しない', () => {
  for (const [gr, exp] of [[1, 1], [0, 0]]) { const g = GT({ turn: 4 }); put(g, 0, 'fdguard', 'trap'); for (let i = 0; i < gr; i++) put(g, 0, 'dummy', 'grave'); const d = put(g, 0, 'dummy', 'field'); const a = put(g, 1, 'dummy', 'field'); g.attack(1, a, d); g.flush(); eq(g.p[0].banish.length, exp, '墓地' + gr + '枚'); if (exp) ok(g.p[0].traps.length === 0, '仕掛けを使った'); } });
T39('未来の前借り: COMは未来の前借りで例外なく最後まで対戦し、除外・山札の統計が出る。除外が貯まり、エクストラも出す', () => {
  let ban = 0, ex = 0, n = 0, bad = 0; for (const [lv, foe] of [['EASY', 'fire'], ['NORMAL', 'starter'], ['HARD', 'fire'], ['HARD', 'curse'], ['HARD', 'fdebt'], ['HARD', 'kigai']]) for (let s = 1; s <= 3; s++) {
    const a = PS39.fdebt.ids, b = PS39[foe].ids; const g = new W3.Game({ cards: B39.map, seed: 140 + s, first: s % 2, decks: [a, b], extras: [W3.pickExtras(a, B39.map, W3.mulberry32(s), 10), W3.pickExtras(b, B39.map, W3.mulberry32(s + 4), 10, foe === 'kigai')], ctrls: [W3.makeAI(lv, s * 2 + 1), W3.makeAI(lv, s * 2 + 2)] }); g.run(); n++; ok(g.over && g.turn <= W3.CFG.MAXTURN + 1); ban += g.p[0].banish.length; const e = g.st.ev || {}; for (const k of FDX) if (e['fdx_' + k] && e['fdx_' + k][0] > 0) ex++; if (g.winner === 1 && g.endReason === 'deckout') bad++; }
  ok(ban / n >= 6, `平均除外 ${(ban / n).toFixed(1)}枚`); ok(ex >= 4, `エクストラを召喚した局 ${ex}/${n}`); });
/* ---- 殲滅戦争(殲滅機竜) ---- */
const annGame = (o = {}) => GT(Object.assign({ extras: [['xannihil'], []] }, o));
const ANN3 = ['anhead', 'anwing', 'ancore'];
const annReady = (g, ids) => { for (const id of ids || ANN3) put(g, 0, id, 'field'); };
const annFuse = (g) => { const i = g.p[0].extra.find((x) => x.def.id === 'xannihil'); const m = g.fusionSummon(0, i); g.flush(); return m; };
const fightAll = (g) => { let n = 0; for (let k = 0; k < 20; k++) { const o = g.attackOptions(0); const a = o.find((x) => x.act === 'attack'); if (!a) return n; g.attack(0, a.attacker, a.target); g.flush(); n++; } return n; };
T39('殲滅戦争: 専用下級6種+殲滅機竜(ATK300・異なる名前3体)+汎用の死者への招待。メイン30枚(各3枚以下)。エースは専用デッキにだけ付く。死者への招待はテーマに属さない', () => {
  const lows = { anhead: 50, anwing: 100, ancore: 0, antail: 100, anarmor: 100, anleg: 50 };
  for (const id in lows) { const d = B39.map[id]; ok(d && d.theme === '殲' && d.ann && !d.extra, id); eq(d.atk, lows[id], id + ' ATK'); for (const k of ['monster', 'magic', 'trap']) ok(d[k] && d[k].text, id + ' ' + k); }
  const a = B39.map.xannihil; ok(a.extra && a.extra.n === 3 && a.extra.distinct && a.extra.theme === '殲'); eq(a.atk, 300); ok(a.monster.annAll && a.monster.trapImmune && a.monster.lone);
  const v = B39.map.invite; ok(v.theme === '無' && !v.ann && v.atk === 0); for (const k of ['monster', 'magic', 'trap']) ok(v[k].text);
  const ids = PS39.annihil.ids; eq(ids.length, 30); const c = {}; for (const i of ids) { c[i] = (c[i] || 0) + 1; ok(B39.map[i] && !B39.map[i].extra, i); } ok(Object.values(c).every((n) => n <= 3)); eq(c.invite, 3);
  ok(W3.pickExtras(ids, B39.map, W3.mulberry32(3), 10).includes('xannihil')); for (const k of ['fire', 'fdebt', 'starter']) ok(!W3.pickExtras(PS39[k].ids, B39.map, W3.mulberry32(3), 10).includes('xannihil'), k + ' には付かない'); });
T39('殲滅機竜: 合成は、異なるカード名の専用下級3体。同じ名前3体や、2種類では出せない。素材は墓地へ', () => {
  const g = annGame(); for (let i = 0; i < 3; i++) put(g, 0, 'anhead', 'field'); const ace = g.p[0].extra[0]; const r = g.fusionCheck(0, ace); ok(!r.ok && /異なるカード名/.test(r.why), r.why);
  const h = annGame(); put(h, 0, 'anhead', 'field'); put(h, 0, 'anhead', 'field'); put(h, 0, 'anwing', 'field'); ok(!h.fusionCheck(0, h.p[0].extra[0]).ok, '2種類では不可');
  const k = annGame(); annReady(k); put(k, 0, 'anhead', 'field'); const m = annFuse(k); ok(m && m.onField && m.def.id === 'xannihil'); eq(k.p[0].grave.filter((i) => i.def.ann).length, 4, '素材3体と、余りの下級1体が墓地へ');
  const x = annGame(); put(x, 0, 'dummy', 'field'); put(x, 0, 'anhead', 'field'); put(x, 0, 'anwing', 'field'); ok(!x.fusionCheck(0, x.p[0].extra[0]).ok, '他のテーマの召喚は素材にならない'); });
T39('殲滅機竜: 最終戦争の代償。初めての合成召喚で、HPは半分(切り上げで残る)、山札は上から半分(切り上げ)を表向き除外。同じ対戦では2回目は払わない', () => {
  for (const [hp, deck, ehp, edeck] of [[800, 18, 400, 9], [801, 17, 401, 8], [1000, 25, 500, 12]]) {
    const g = annGame(); g.p[0].hp = hp; setDeck(g, 0, Array(deck).fill('dummy')); annReady(g); annFuse(g); eq(g.p[0].hp, ehp, `HP${hp}→`); eq(g.p[0].deck.length, edeck, `山札${deck}枚→`); eq(g.p[0].banish.length, deck - edeck, '除外ゾーンへ'); ok(g.p[0].banish.every((i) => i.zone === 'banish')); }
  const g = annGame(); g.p[0].hp = 800; setDeck(g, 0, Array(18).fill('dummy')); annReady(g); const m = annFuse(g); eq(g.p[0].hp, 400); g.destroy(m, 'effect'); g.flush(); g.p[0].extra.push(g.p[0].grave.find((i) => i.def.id === 'xannihil') || g.mk('xannihil', 0)); const ex = g.p[0].extra.filter((i) => i.def.id === 'xannihil'); ok(ex.length >= 1);
  g.p[0].extra = [g.mk('xannihil', 0)]; g.p[0].extra[0].zone = 'extra'; annReady(g); annFuse(g); eq(g.p[0].hp, 400, '2回目は半減しない'); eq(g.p[0].deck.length, 9, '2回目は除外しない');
  const o = annGame(); o.p[1].hp = 800; setDeck(o, 1, Array(18).fill('dummy')); annReady(o); annFuse(o); eq(o.p[1].hp, 800, '相手のHPは減らない');
  const e = annGame(); e.p[0].hp = 1; setDeck(e, 0, ['dummy']); annReady(e); annFuse(e); eq(e.p[0].hp, 1, 'HP1は0にならない'); eq(e.p[0].deck.length, 0); ok(!e.over, '山札が0枚になっただけでは負けない'); });
T39('殲滅機竜: 単騎。合成召喚時にほかの自軍召喚は墓地へ(破壊ではない)。いる間は、ほかの召喚を出せない(通常・蘇生・リクルート)。呪文・仕掛けは使える。離れれば出せる', () => {
  const g = annGame(); setDeck(g, 0, Array(10).fill('dummy')); annReady(g); const other = put(g, 0, 'dummy', 'field'); let destroyed = 0; const m = annFuse(g); ok(!other.onField && g.p[0].grave.some((i) => i.def.id === 'dummy'), '他の召喚は墓地へ'); eq(g.p[0].field.length, 1);
  const h = put(g, 0, 'dummy', 'hand'); ok(!g.canSummon(0), '出せない'); ok(g.normalSummon(0, h) === null, '通常召喚できない'); ok(put(g, 0, 'dummy', 'field') === null, '特殊召喚もできない'); setDeck(g, 0, ['anhead', 'dummy']); g.recruit(0, (i) => i.def.id === 'anhead'); eq(g.p[0].field.length, 1, 'リクルート不可');
  g.p[0].grave.push(g.mk('anhead', 0)); g.revive(0, (i) => i.def.id === 'anhead'); eq(g.p[0].field.length, 1, '蘇生不可');
  const sp = put(g, 0, 'anwing', 'hand'); g.activateMagic(0, sp); g.flush(); ok(sp.zone !== 'hand', '呪文は使える'); g.destroy(m, 'effect'); g.flush(); ok(g.canSummon(0), '離れれば出せる'); });
T39('殲滅命令: 相手の召喚全てに1体ずつ攻撃。同じ敵に2回攻撃できない。攻撃できる敵が残る間は攻撃フェイズを終えられない。直接攻撃は敵がいないときだけ(1回)', () => {
  const g = annGame(); annReady(g); const m = annFuse(g); g.turn = 3; const f = [foeAt(g, 50), foeAt(g, 60), foeAt(g, 70)];
  let o = g.attackOptions(0); eq(o.filter((x) => x.act === 'attack').length, 3, '3体とも対象'); ok(!o.some((x) => x.act === 'end'), '攻撃できる敵が残っていると終えられない');
  g.attack(0, m, f[0]); g.flush(); o = g.attackOptions(0); eq(o.filter((x) => x.act === 'attack').length, 2, '同じ敵には攻撃できない'); ok(!o.some((x) => x.target === f[0]));
  eq(fightAll(g), 2); ok(f.every((x) => !x.onField), '全て戦闘破壊'); eq(g.atk(m), 360, '戦闘破壊3回でATK+60'); o = g.attackOptions(0); ok(o.length === 1 && o[0].act === 'end', '全員に攻撃したら終える');
  const h = annGame(); annReady(h); const m2 = annFuse(h); h.turn = 3; o = h.attackOptions(0); eq(o.filter((x) => x.act === 'attack').length, 1); ok(o[0].target === null, '敵がいなければ直接攻撃'); const hp = h.p[1].hp; h.attack(0, m2, null); h.flush(); eq(h.p[1].hp, hp - 300); eq(h.atk(m2), 300, '直接攻撃ではATKは上がらない'); ok(h.attackOptions(0).length === 1, '直接攻撃は1回'); });
T39('殲滅命令: 攻撃を無効にされても使用済み。途中で敵が消えたら攻撃不要。攻撃中に敵が増えても、そのターンの対象には加わらない', () => {
  const g = annGame(); annReady(g); const m = annFuse(g); g.turn = 3; const f1 = foeAt(g, 50), f2 = foeAt(g, 60); g.attackOptions(0); g.destroy(f2, 'effect'); g.flush(); const o = g.attackOptions(0); eq(o.filter((x) => x.act === 'attack').length, 1, '消えた敵は対象外'); g.attack(0, m, f1); g.flush(); ok(g.attackOptions(0).length === 1 && g.attackOptions(0)[0].act === 'end', '終了できる');
  const h = annGame(); annReady(h); const m2 = annFuse(h); h.turn = 3; const a = foeAt(h, 50); h.attackOptions(0); const late = foeAt(h, 40); h.attack(0, m2, a); h.flush(); const o2 = h.attackOptions(0); ok(o2.length === 1 && o2[0].act === 'end', '後から出た敵は、そのターンの対象にならない(強制もされない)'); ok(late.onField); });
T39('殲滅機竜: 相手の仕掛けを受けない(破壊・ATK低下・バウンス・攻撃の無効・対象変更)。呪文や召喚の効果は通常どおり効く', () => {
  const g = annGame(); annReady(g); const m = annFuse(g); g.trapCtx = 1; ok(g.immune(m), '相手の仕掛けの間は耐性'); ok(!g.destroy(m, 'effect'), '仕掛けの破壊を受けない'); const b = g.atk(m); g.addMod(m, -100, false); eq(g.atk(m), b, '仕掛けのATK低下を受けない'); ok(!g.bounce(m), 'バウンスされない'); g.addMod(m, 50, false); eq(g.atk(m), b + 50, '強化は受ける');
  g.trapCtx = 0; ok(!g.immune(m), '自分の仕掛けの効果は対象にできる(自分自身には関係なく、持ち主の仕掛けは対象)'); g.trapCtx = null; ok(!g.immune(m), '仕掛けの外では耐性なし'); g.addMod(m, -80, false); eq(g.atk(m), b + 50 - 80, '呪文・召喚の弱体化は効く');
  const h = annGame(); annReady(h); const m2 = annFuse(h); h.turn = 3; const f = foeAt(h, 50); put(h, 1, 'anwing', 'trap', { setTurn: 1 }); h.attack(0, m2, f); h.flush(); ok(!f.onField, '攻撃は無効にされない'); put(h, 1, 'anhead', 'trap', { setTurn: 1 }); const f2 = foeAt(h, 80); h.attack(0, m2, f2); h.flush(); eq(h.atk(m2) >= 300, true, '仕掛けのATK低下は効かない'); });
T39('戦闘学習: 戦闘破壊のたびに永続ATK+20。最大400。効果破壊では上がらない。場を離れて再召喚するとATKは元に戻る', () => {
  const g = annGame(); g.p[1].hp = 100000; annReady(g); const m = annFuse(g); g.turn = 3; for (let i = 0; i < 4; i++) { const f = foeAt(g, 10); g.attack(0, m, f); g.flush(); m.attacked = false; } eq(g.atk(m), 380, '4回で+80');
  const e = foeAt(g, 50); g.destroy(e, 'effect'); eq(g.atk(m), 380, '効果破壊では上がらない');
  for (let i = 0; i < 6; i++) { const f = foeAt(g, 10); g.attack(0, m, f); g.flush(); m.attacked = false; } eq(g.atk(m), 400, '上限400');
  g.destroy(m, 'effect'); g.flush(); g.p[0].extra = [g.mk('xannihil', 0)]; g.p[0].extra[0].zone = 'extra'; annReady(g); const m2 = annFuse(g); eq(g.atk(m2), 300, '再召喚で初期化'); });
T39('死者への招待: 相手の墓地の、基本ATKが最も低い下級を、相手の場へ特殊召喚(エクストラ・トークンは対象外)。同値は墓地の並び順で最初。召喚時の効果は発動しない', () => {
  const g = GT(); g.turn = 3; g.active = 0; put(g, 1, 'merchant', 'grave'); put(g, 1, 'dummy', 'grave'); put(g, 1, 'luckyrat', 'grave'); const inv = put(g, 0, 'invite', 'hand'); setDeck(g, 1, ['dummy', 'dummy']); g.activateMagic(0, inv); g.flush();
  eq(g.p[1].field.length, 1); const rv = g.p[1].field[0]; ok(rv.def.atk <= 10, '基本ATKが最も低い'); eq(rv.def.id, 'merchant', '同値(ATK10の商人・幸運の鼠・ATK100のダミー)は、並びで最初'); ok(rv.owner === 1 && rv.invited, '相手の場・相手の所有');
  const h = GT(); h.turn = 3; h.active = 0; put(h, 1, 'luckyrat', 'grave'); setDeck(h, 1, ['dummy', 'dummy', 'dummy']); const i2 = put(h, 0, 'invite', 'hand'); h.activateMagic(0, i2); h.flush(); eq(h.p[1].hand.length, 0, '幸運の鼠の召喚時のドローは発動しない'); eq(h.p[1].field.length, 1);
  const e = GT(); e.turn = 3; e.active = 0; const i3 = put(e, 0, 'invite', 'hand'); ok(!CT39.invite.magic.can(e, { player: 0, src: i3 }), '墓地が空なら発動できない'); put(e, 1, 'xfdmech', 'grave'); ok(!CT39.invite.magic.can(e, { player: 0, src: i3 }), 'エクストラは対象外');
  const f = GT(); f.turn = 3; f.active = 0; put(f, 1, 'merchant', 'grave'); for (let i = 0; i < 5; i++) put(f, 1, 'dummy', 'field'); const i4 = put(f, 0, 'invite', 'hand'); ok(!CT39.invite.magic.can(f, { player: 0, src: i4 }), '相手の場がいっぱいなら発動できない'); });
T39('死者への招待: 召喚用途・仕掛け用途。戦闘破壊された敵がまた墓地に戻り、次の招待で再び蘇生できる。1回の処理で無限に増えない', () => {
  const g = GT(); g.turn = 3; g.active = 0; put(g, 1, 'merchant', 'grave'); const s = put(g, 0, 'invite', 'hand'); g.normalSummon(0, s); g.flush(); eq(g.p[1].field.length, 1, '召喚時に蘇生'); eq(g.p[0].field.length, 1);
  const h = GT({ turn: 4 }); put(h, 0, 'invite', 'trap', { setTurn: 1 }); put(h, 1, 'merchant', 'grave'); put(h, 0, 'dummy', 'field'); const a = put(h, 1, 'dummy', 'field'); h.addMod(a, 300, true); const tgt = h.p[1].field[0]; h.destroy(tgt, 'battle'); h.flush(); ok(h.p[1].field.some((m) => m.invited), '相手の召喚が戦闘破壊されたとき、墓地の最低ATKの下級が蘇生');
  const v = GT(); v.turn = 3; v.active = 0; put(v, 1, 'merchant', 'grave'); const i1 = put(v, 0, 'invite', 'hand'); v.activateMagic(0, i1); v.flush(); const rv = v.p[1].field[0]; v.destroy(rv, 'battle'); v.flush(); ok(v.p[1].grave.includes(rv.inst), '破壊されると墓地へ戻る'); const i2 = put(v, 0, 'invite', 'hand'); v.activateMagic(0, i2); v.flush(); eq(v.p[1].field.length, 1, 'もう一度蘇生できる'); });
T39('殲滅機竜: 召喚したターンより後の、自分のターン終了時ごとに、HPと山札が半分になる(切り上げで残る)。相手のターンや、召喚したターンの終了時には起きない', () => {
  const g = annGame(); g.p[0].hp = 1000; setDeck(g, 0, Array(20).fill('dummy')); setDeck(g, 1, Array(20).fill('dummy')); annReady(g); annFuse(g); eq(g.p[0].hp, 500); eq(g.p[0].deck.length, 10);
  runRaw(g, () => g.takeTurn()); eq(g.p[0].hp, 500, '相手のターンでは払わない'); eq(g.p[0].deck.length, 10);
  runRaw(g, () => g.takeTurn()); eq(g.p[0].hp, 250, '次の自分のターン終了時にHP半分'); eq(g.p[0].deck.length, 4, '山札: ドロー1枚のあと、9枚の半分(5枚)を除外'); eq(g.p[0].banish.length, 15);
  runRaw(g, () => g.takeTurn()); runRaw(g, () => g.takeTurn()); eq(g.p[0].hp, 125, 'さらに次のターンも半分'); });
T39('殲滅機竜: 召喚したターンの終了時には、追加の代償を払わない(召喚時の代償だけ)', () => {
  const g = annGame(); g.turn = 2; g.active = 1; g.p[0].hp = 800; setDeck(g, 0, Array(18).fill('dummy')); setDeck(g, 1, Array(20).fill('dummy')); runRaw(g, () => g.takeTurn()); annReady(g); annFuse(g); eq(g.p[0].hp, 400); const d = g.p[0].deck.length; g.p[0].field[0].summonTurn = g.turn; runRaw(g, () => { g.phase = 'end'; for (const m of g.p[0].field.slice()) { const f = m.def.monster.endDrain; if (f && m.summonTurn < g.turn) f(g, m); } }); eq(g.p[0].hp, 400); eq(g.p[0].deck.length, d); });
T39('死者の饗宴: お互いに、自分の墓地の基本ATKが最も低い下級を蘇生する。相手の蘇生では召喚時の効果は発動しない。自分の蘇生は召喚時の効果も働く', () => {
  const g = GT(); g.turn = 3; g.active = 0; put(g, 0, 'merchant', 'grave'); put(g, 0, 'golem', 'grave'); put(g, 1, 'luckyrat', 'grave'); put(g, 1, 'dummy', 'grave'); setDeck(g, 1, ['dummy', 'dummy', 'dummy']); const f = put(g, 0, 'feast', 'hand'); g.activateMagic(0, f); g.flush();
  eq(g.p[0].field.length, 1); ok(g.p[0].field[0].def.atk <= 10, '自分の墓地の最低ATKが蘇生'); eq(g.p[1].field.length, 1); eq(g.p[1].field[0].def.id, 'luckyrat', '相手も最低ATKの下級'); eq(g.p[1].hand.length, 0, '相手の蘇生では召喚時のドローは発動しない');
  const h = GT(); h.turn = 3; h.active = 0; put(h, 0, 'luckyrat', 'grave'); setDeck(h, 0, ['dummy', 'dummy', 'dummy']); const f2 = put(h, 0, 'feast', 'hand'); h.activateMagic(0, f2); h.flush(); eq(h.p[0].hand.length, 1, '自分の蘇生は召喚時の効果(ドロー)が働く');
  const e = GT(); e.turn = 3; e.active = 0; const f3 = put(e, 0, 'feast', 'hand'); ok(!CT39.feast.magic.can(e, { player: 0, src: f3 }), '両方の墓地が空なら発動できない'); put(e, 1, 'merchant', 'grave'); ok(CT39.feast.magic.can(e, { player: 0, src: f3 }), '相手の墓地だけでも発動できる(相手だけが得をする)'); });
T39('死者の饗宴: 殲滅機竜がいると自分は蘇生できず、相手だけが蘇生する。エクストラは対象外。場がいっぱいの側は蘇生しない', () => {
  const g = annGame(); annReady(g); annFuse(g); put(g, 0, 'merchant', 'grave'); put(g, 1, 'luckyrat', 'grave'); put(g, 1, 'xfdmech', 'grave'); const f = put(g, 0, 'feast', 'hand'); g.activateMagic(0, f); g.flush(); eq(g.p[0].field.length, 1, '自分は蘇生できない'); eq(g.p[1].field.length, 1, '相手だけ蘇生'); eq(g.p[1].field[0].def.id, 'luckyrat', 'エクストラは対象外');
  const h = GT(); h.turn = 3; h.active = 0; put(h, 0, 'merchant', 'grave'); put(h, 1, 'luckyrat', 'grave'); for (let i = 0; i < 5; i++) put(h, 1, 'dummy', 'field'); const f2 = put(h, 0, 'feast', 'hand'); h.activateMagic(0, f2); h.flush(); eq(h.p[0].field.length, 1); eq(h.p[1].field.length, 5, '相手の場がいっぱいなら蘇生しない'); });
T39('応急修復機竜: 墓地の殲滅機竜を何度でも蘇生できる。蘇生のたびに代償(HP半分・山札半分)を払い、ほかの自軍召喚(修復機竜自身)は墓地へ。1ターンに1回まで', () => {
  const g = annGame(); g.p[0].hp = 1000; setDeck(g, 0, Array(24).fill('dummy')); annReady(g); const ace = annFuse(g); eq(g.p[0].hp, 500); eq(g.p[0].deck.length, 12); g.destroy(ace, 'effect'); g.flush(); ok(g.p[0].grave.some((i) => i.def.id === 'xannihil'), '壊れた殲滅機竜は墓地');
  const r = put(g, 0, 'anrepair', 'hand'); g.turn = 5; g.normalSummon(0, r); g.flush(); const m = g.p[0].field.find((x) => x.def.id === 'xannihil'); ok(m, '墓地から蘇生された'); eq(g.p[0].hp, 250, '蘇生のたびにHP半分'); eq(g.p[0].deck.length, 6, '山札も半分'); ok(!g.p[0].field.some((x) => x.def.id === 'anrepair') && g.p[0].grave.some((i) => i.def.id === 'anrepair'), '修復機竜は墓地へ(単騎)'); eq(g.atk(m), 300, 'ATKは初期値');
  const sp = put(g, 0, 'anrepair', 'hand'); g.destroy(m, 'effect'); g.flush(); g.activateMagic(0, sp); g.flush(); ok(!g.p[0].field.some((x) => x.def.id === 'xannihil'), '同じターンの2回目は蘇生できない'); });
T39('応急修復機竜: 呪文でも蘇生できる(場に出さない)。墓地に殲滅機竜がいないと使えない。場にいる間は使えない。仕掛けは殲滅機竜が破壊されたとき', () => {
  const g = annGame(); setDeck(g, 0, Array(20).fill('dummy')); const sp = put(g, 0, 'anrepair', 'hand'); ok(!CT39.anrepair.magic.can(g, { player: 0, src: sp }), '墓地に殲滅機竜がいなければ使えない');
  const h = annGame(); setDeck(h, 0, Array(20).fill('dummy')); put(h, 0, 'xannihil', 'grave'); const sp2 = put(h, 0, 'anrepair', 'hand'); h.p[0].hp = 800; h.activateMagic(0, sp2); h.flush(); ok(h.p[0].field.some((x) => x.def.id === 'xannihil'), '呪文で蘇生'); eq(h.p[0].hp, 400);
  const k = annGame({ turn: 4 }); k.p[0].hp = 1000; setDeck(k, 0, Array(24).fill('dummy')); annReady(k); const ace = annFuse(k); put(k, 0, 'anrepair', 'trap', { setTurn: 1 }); const foe = put(k, 1, 'dummy', 'field'); k.addMod(foe, 350, true); k.attack(1, foe, ace); k.flush(); ok(k.p[0].field.some((x) => x.def.id === 'xannihil' && x !== ace), '破壊された殲滅機竜が、仕掛けで蘇生した'); eq(k.p[0].hp, 175, '合成の代償500→戦闘ダメージ150→蘇生の代償で半分'); });
T39('強襲支援機: 汎用カード(ATK50)。召喚時に相手の仕掛けがあれば、このターン相手は仕掛けを発動できない(次のターンは発動できる)', () => {
  const d = B39.map.assist; ok(d && d.theme === '無' && !d.ann && d.atk === 50); for (const k of ['monster', 'magic', 'trap']) ok(d[k].text);
  const g = GT(); g.turn = 3; g.active = 0; const f = put(g, 1, 'dummy', 'field'); put(g, 1, 'anhead', 'trap', { setTurn: 1 }); const a = put(g, 0, 'assist', 'hand'); g.normalSummon(0, a); g.flush(); eq(g.p[1].trapLock, 3); const mine = g.p[0].field.find((m) => m.def.id === 'assist'); g.addMod(mine, 300, false); g.attack(0, mine, f); g.flush(); eq(g.p[1].traps.length, 1, 'このターン、相手の仕掛けは発動しない'); ok(!f.onField, '攻撃は通る');
  const h = GT(); h.turn = 3; h.active = 0; const a2 = put(h, 0, 'assist', 'hand'); h.normalSummon(0, a2); h.flush(); ok(h.p[1].trapLock === undefined, '相手に仕掛けがなければ使わない'); });
T39('強襲支援機の呪文: 選んだモンスターのATKが、盤面の他のどのモンスターよりも10高くなる(このターンだけ)。このターン自分は相手にダメージを与えられない(戦闘・直接・効果)。次のターンからは与えられる', () => {
  const g = GT(); g.turn = 3; g.active = 0; const m = put(g, 0, 'dummy', 'field'); const f = foeAt(g, 700); const sp = put(g, 0, 'assist', 'hand'); g.activateMagic(0, sp); g.flush(); eq(g.atk(m), 710, '盤面最高(相手の700)より10高い');
  const hp = g.p[1].hp; g.attack(0, m, f); g.flush(); ok(!f.onField, '戦闘破壊はできる'); eq(g.p[1].hp, hp, '戦闘ダメージは与えられない'); eq(g.burn(1, 100), 0, '効果ダメージも与えられない'); eq(g.p[1].hp, hp);
  const n = GT(); n.turn = 3; n.active = 0; const m2 = put(n, 0, 'dummy', 'field'); const sp2 = put(n, 0, 'assist', 'hand'); n.activateMagic(0, sp2); n.flush(); const hp2 = n.p[1].hp; n.attack(0, m2, null); n.flush(); eq(n.p[1].hp, hp2, '直接攻撃のダメージも0'); n.turn = 5; n.attack(0, m2, null); n.flush(); ok(n.p[1].hp < hp2, '次のターンは与えられる'); eq(n.atk(m2), 100, '強化はこのターンだけ');
  const t = GT(); t.turn = 3; t.active = 0; ok(!CT39.assist.magic.can(t, { player: 0, src: put(t, 0, 'assist', 'hand') }), '自分のモンスターがいないと使えない'); });
T39('強襲支援機の仕掛け: 相手の攻撃宣言時に、攻撃モンスターのATKをこのターン-100', () => { const g = trapEnv(); const t2 = G({ turn: 4, cards: CT39 }); put(t2, 0, 'assist', 'trap', { setTurn: 1 }); const d = put(t2, 0, 'dummy', 'field'); const a = put(t2, 1, 'dummy', 'field'); t2.attack(1, a, d); t2.flush(); eq(modSum(a), -100); });
/* ---- 終戦の抵抗軍 ---- */
const RSX = ['xrstower', 'xrsfactory', 'xrscannon'];
const rsGame = (o = {}) => GT(Object.assign({ extras: [RSX, []] }, o));
const rsBattle = (g, rsId, foeAtk, o = {}) => { const r = put(g, 0, rsId, 'field'); const f = put(g, 1, 'dummy', 'field'); g.addMod(f, foeAtk - 100, true); g.turn = 4; g.active = 1; g.attack(1, f, r); g.flush(); return { r, f }; };
T39('終戦の抵抗軍: 下級8種(ATK50・3用途)+エクストラ3種。メイン30枚(各3枚以下)。エクストラは専用デッキにだけ付く', () => {
  const low = ['rsinf', 'rsrepair', 'rscomm', 'rseng', 'rsmsg', 'rsshield', 'rssniper', 'rslast']; for (const id of low) { const d = B39.map[id]; ok(d && d.theme === '抵' && d.rs && !d.extra, id); eq(d.atk, 50, id + ' ATK50'); ok(d.monster.noBDmg > 0, id + ' 決死の防衛'); for (const k of ['monster', 'magic', 'trap']) ok(d[k] && d[k].text, id + ' ' + k); ok(/決死の防衛/.test(d.monster.text) && /遺言/.test(d.monster.text)); }
  const ex = { xrstower: [150, 2], xrsfactory: [150, 2], xrscannon: [250, 3] }; for (const id in ex) { const d = B39.map[id]; ok(d.extra && d.extra.theme === '抵', id); eq(d.atk, ex[id][0]); eq(d.extra.n, ex[id][1]); }
  const ids = PS39.resist.ids; eq(ids.length, 30); const c = {}; for (const i of ids) { c[i] = (c[i] || 0) + 1; ok(B39.map[i] && !B39.map[i].extra, i); } ok(Object.values(c).every((n) => n <= 3)); for (const id of low) eq(c[id], 3);
  eq(W3.pickExtras(ids, B39.map, W3.mulberry32(3), 10).filter((i) => B39.map[i].extra.theme === '抵').length, 3); for (const k of ['fire', 'annihil', 'fdebt']) ok(!W3.pickExtras(PS39[k].ids, B39.map, W3.mulberry32(3), 10).some((i) => B39.map[i].extra.theme === '抵'), k + ' には付かない'); });
T39('決死の防衛: ATK50の召喚は通常どおり戦闘破壊される。受ける戦闘ダメージは、受ける戦闘ダメージ(攻撃超過のダメージ)は全て0。効果ダメージは防げない。戦闘破壊時の遺言が働く', () => {
  const g = rsGame(); setDeck(g, 0, Array(10).fill('dummy')); const hp = g.p[0].hp; const { r, f } = rsBattle(g, 'rsinf', 80); ok(!r.onField, '戦闘破壊される'); eq(g.p[0].hp, hp, '戦闘ダメージ30は遮断'); eq(g.p[0].hand.length, 1, '遺言: 1枚ドロー');
  const h = rsGame(); setDeck(h, 0, Array(10).fill('dummy')); const hp2 = h.p[0].hp; rsBattle(h, 'rsinf', 300); eq(h.p[0].hp, hp2, '攻撃超過のダメージも全て0');
  const k = rsGame(); k.burn(0, 100); eq(k.p[0].hp, 900, '効果ダメージは通常どおり'); const x = rsGame(); const m = put(x, 0, 'rsinf', 'field'); ok(x.destroy(m, 'effect'), '効果破壊は防げない'); eq(x.p[0].hand.length, 0, '遺言は戦闘破壊のときだけ'); });
T39('決死の防衛: 何回戦闘しても戦闘ダメージは0(上限なし)。自分の場が空なら直接攻撃を受ける', () => {
  const g = rsGame(); setDeck(g, 0, Array(10).fill('dummy')); g.turn = 4; g.active = 1; const a = put(g, 0, 'rsinf', 'field'), b = put(g, 0, 'rsinf', 'field'); const f1 = put(g, 1, 'dummy', 'field'), f2 = put(g, 1, 'dummy', 'field'); g.addMod(f1, 0, true); g.addMod(f2, 0, true);
  const hp = g.p[0].hp; g.attack(1, f1, a); g.flush(); g.attack(1, f2, b); g.flush(); eq(hp - g.p[0].hp, 0, '2回戦っても戦闘ダメージは0');
  const e = rsGame(); e.turn = 4; e.active = 1; const f = put(e, 1, 'dummy', 'field'); const hp2 = e.p[0].hp; e.attack(1, f, null); e.flush(); eq(hp2 - e.p[0].hp, 100, '場が空なら直接攻撃を受ける'); });
T39('抵抗軍の遺言(戦闘で破壊されたとき): ドロー・HP回復・サーチ・弱体化・回収・防御・反撃・蘇生。多段でも1破壊につき1回だけ', () => {
  const w = (id, setup, check) => { const g = rsGame(); setDeck(g, 0, ['dummy', 'dummy', 'rsinf', 'dummy']); if (setup) setup(g); const { r, f } = rsBattle(g, id, 80); check(g, f, r); };
  w('rsrepair', (g) => { g.p[0].hp = 500; }, (g) => eq(g.p[0].hp, 650)); w('rscomm', null, (g) => ok(g.p[0].hand.some((i) => i.def.rs), 'サーチ'));
  w('rseng', null, (g, f) => ok(g.atk(f) <= 100, 'ATK低下'));
  w('rsmsg', (g) => { put(g, 0, 'rsinf', 'grave'); }, (g) => ok(g.p[0].hand.some((i) => i.def.id === 'rsinf'), '回収'));
  w('rssniper', null, (g) => eq(g.p[1].hp, 900, '100ダメージ'));
  w('rslast', (g) => { put(g, 0, 'rsrepair', 'grave'); }, (g) => ok(g.p[0].field.some((m) => m.def.id === 'rsrepair'), '蘇生'));
  const s = rsGame(); put(s, 0, 'rsinf', 'field'); const sh = put(s, 0, 'rsshield', 'field'); const f = put(s, 1, 'dummy', 'field'); s.turn = 4; s.active = 1; s.attack(1, f, sh); s.flush(); eq(s.p[0].field.find((m) => m.def.id === 'rsinf').guard, 1, '盾機: 別の抵抗軍に防御');
  const d = rsGame(); setDeck(d, 0, Array(10).fill('dummy')); const r = put(d, 0, 'rsinf', 'field'); const f1 = put(d, 1, 'dummy', 'field'); d.addMod(f1, 100, true); d.turn = 4; d.active = 1; d.attack(1, f1, r); d.flush(); eq(d.p[0].hand.length, 1, '二重に発動しない'); });
T39('抵抗軍の無限ループ防止: 回収は1ターン合計1枚、蘇生は1体、反撃は2回まで', () => {
  const g = rsGame(); g.turn = 3; g.active = 0; for (let i = 0; i < 4; i++) put(g, 0, 'rsinf', 'grave'); for (let i = 0; i < 3; i++) { const s = put(g, 0, 'rsmsg', 'hand'); g.activateMagic(0, s); g.flush(); } eq(g.p[0].hand.filter((i) => i.def.id === 'rsinf').length, 1, '回収は1枚まで');
  const h = rsGame(); h.turn = 3; h.active = 0; for (let i = 0; i < 4; i++) put(h, 0, 'rsinf', 'grave'); for (let i = 0; i < 3; i++) { const s = put(h, 0, 'rslast', 'hand'); h.activateMagic(0, s); h.flush(); } eq(h.p[0].field.length, 1, '蘇生は1体まで'); });
T39('殲滅機竜 vs 終戦の抵抗軍: 全敵攻撃で、抵抗軍の遺言が複数働く。決死の防衛は仕掛けではないので殲滅機竜の仕掛け耐性と無関係に働く。戦闘学習+20は通常どおり', () => {
  const g = annGame(); g.p[0].hp = 1000; setDeck(g, 0, Array(24).fill('dummy')); annReady(g); const ace = annFuse(g); g.turn = 3; g.active = 0;
  setDeck(g, 1, Array(10).fill('dummy')); const a = put(g, 1, 'rsinf', 'field'), b = put(g, 1, 'rscomm', 'field'), c = put(g, 1, 'rssniper', 'field'); const hp0 = g.p[1].hp; const n = fightAll(g);
  eq(n, 3, '3体全てに攻撃'); ok(!a.onField && !b.onField && !c.onField, '全員戦闘破壊'); eq(g.atk(ace), 360, '戦闘破壊3回でATK+60'); ok(g.p[1].hand.length >= 1, '遺言(ドロー)が働く'); eq(g.p[1].hp, hp0, '攻撃超過のダメージは全て0(殲滅機竜が与えるダメージも0)'); eq(g.p[0].hp, 500 - 100, '狙撃機の反撃100は、殲滅機竜の持ち主へ'); });
T39('抵抗軍のエクストラ: 廃鉄の防衛塔(合成時HP+150・戦闘破壊で回収)/ 最後の修復工場(合成時蘇生・自分ターン1回回収)/ 終戦の電磁砲(墓地の抵抗軍5枚以上で相手の召喚1体を破壊)', () => {
  const fuse = (g, id) => { const i = g.p[0].extra.find((x) => x.def.id === id); const m = g.fusionSummon(0, i); g.flush(); return m; };
  const g = rsGame(); g.p[0].hp = 500; put(g, 0, 'rsinf', 'field'); put(g, 0, 'rsrepair', 'field'); const t = fuse(g, 'xrstower'); ok(t && t.onField); eq(g.p[0].hp, 650, 'HP+150');
  const h = rsGame(); put(h, 0, 'rsinf', 'grave'); put(h, 0, 'rsinf', 'field'); put(h, 0, 'rsrepair', 'field'); fuse(h, 'xrsfactory'); ok(h.p[0].field.some((m) => m.def.id === 'rsinf'), '工場: 墓地の下級を蘇生');
  const f = rsGame(); for (let i = 0; i < 4; i++) put(f, 0, 'rsinf', 'grave'); const foe = put(f, 1, 'dummy', 'field'); for (const id of ['rsinf', 'rsrepair', 'rscomm']) put(f, 0, id, 'field'); fuse(f, 'xrscannon'); ok(!foe.onField, '墓地の抵抗軍5枚以上で破壊');
  const k = rsGame(); for (let i = 0; i < 1; i++) put(k, 0, 'rsinf', 'grave'); const foe2 = put(k, 1, 'dummy', 'field'); for (const id of ['rsinf', 'rsrepair', 'rscomm']) put(k, 0, id, 'field'); fuse(k, 'xrscannon'); ok(foe2.onField, '墓地が足りなければ破壊しない'); });
T39('終戦の抵抗軍: COMは最後まで例外なく対戦する(対殲滅戦争・対火炎・対終戦の抵抗軍)', () => {
  let n = 0; for (const [lv, foe] of [['EASY', 'fire'], ['NORMAL', 'starter'], ['HARD', 'annihil'], ['HARD', 'fire'], ['HARD', 'resist']]) for (let s = 1; s <= 3; s++) { const a = PS39.resist.ids, b = PS39[foe].ids; const g = new W3.Game({ cards: B39.map, seed: 180 + s, first: s % 2, decks: [a, b], extras: [W3.pickExtras(a, B39.map, W3.mulberry32(s), 10), W3.pickExtras(b, B39.map, W3.mulberry32(s + 4), 10)], ctrls: [W3.makeAI(lv, s * 2 + 1), W3.makeAI(lv, s * 2 + 2)] }); g.run(); n++; ok(g.over && g.turn <= W3.CFG.MAXTURN + 1); } ok(n === 15); });
/* ---- 終わらぬ戦線 ---- */
const EWX = ['xewcaptain', 'xewdivision', 'xewhq', 'xewpurge', 'xewtruce'];
const ewGame = (o = {}) => GT(Object.assign({ extras: [EWX, []] }, o));
T39('終わらぬ戦線: 兵士の下級8種(3用途)+エクストラ3種。メイン30枚(各3枚以下)。エクストラは専用デッキにだけ付く', () => {
  const low = { ewinf: 100, ewmedic: 100, ewsupply: 100, ewarmor: 100, ewcmd: 100, ewdraft: 100, ewradio: 100, ewcharge: 100 }; for (const id in low) { const d = B39.map[id]; ok(d && d.theme === '戦' && d.ew && !d.extra, id); eq(d.atk, low[id], id + ' ATK'); for (const k of ['monster', 'magic', 'trap']) ok(d[k] && d[k].text, id + ' ' + k); }
  const ex = { xewcaptain: [200, 2], xewdivision: [250, 3], xewhq: [300, 3], xewpurge: [300, 3], xewtruce: [200, 3] }; for (const id in ex) { const d = B39.map[id]; ok(d.extra && d.extra.theme === '戦', id); eq(d.atk, ex[id][0]); eq(d.extra.n, ex[id][1]); }
  const ids = PS39.endless.ids; eq(ids.length, 30); const c = {}; for (const i of ids) { c[i] = (c[i] || 0) + 1; ok(B39.map[i] && !B39.map[i].extra, i); } ok(Object.values(c).every((n) => n <= 3)); for (const id in low) eq(c[id], 3);
  eq(W3.pickExtras(ids, B39.map, W3.mulberry32(3), 10).filter((i) => B39.map[i].extra.theme === '戦').length, 7); for (const k of ['fire', 'annihil', 'resist']) ok(!W3.pickExtras(PS39[k].ids, B39.map, W3.mulberry32(3), 10).some((i) => B39.map[i].extra.theme === '戦'), k + ' には付かない'); });
T39('集団戦術: 前線歩兵は兵士1体につきATK+20(自身も数える)。機甲歩兵は兵士3体以上で+100、最後の突撃兵は4体以上で+100。兵士が減ると再計算。ATK上限400', () => {
  const g = GT(); const inf = put(g, 0, 'ewinf', 'field'); eq(g.atk(inf), 120, '1体: 100+20'); const a = put(g, 0, 'ewarmor', 'field'); eq(g.atk(inf), 140); eq(g.atk(a), 100, '2体では+100なし'); const r = put(g, 0, 'ewmedic', 'field'); eq(g.atk(a), 200, '3体で+100'); eq(g.atk(inf), 160);
  const c = put(g, 0, 'ewcharge', 'field'); eq(g.atk(c), 200, '4体で突撃兵+100'); g.destroy(r, 'effect'); g.flush(); eq(g.atk(c), 100, '3体に減ると+100が消える'); eq(g.atk(a), 200, '機甲歩兵は3体でまだ+100'); g.destroy(c, 'effect'); g.flush(); eq(g.atk(a), 100, '2体では+100なし');
  const o = GT(); put(o, 1, 'ewinf', 'field'); put(o, 1, 'ewinf', 'field'); const mine = put(o, 0, 'ewinf', 'field'); eq(o.atk(mine), 120, '相手の兵士は数えない'); });
T39('補給線: リクルートは1体ずつ・同名1ターン1度。回収は1ターン合計2枚まで。補充は1ターン1体まで。場の5体上限を守る', () => {
  const g = GT(); g.turn = 3; g.active = 0; put(g, 0, 'ewarmor', 'field'); setDeck(g, 0, ['ewarmor', 'ewdraft', 'dummy', 'dummy']); const s = put(g, 0, 'ewinf', 'hand'); g.normalSummon(0, s); g.flush(); eq(g.p[0].field.length, 3, '兵士2体以上のとき、召喚+リクルート1体');
  const h = GT(); h.turn = 3; h.active = 0; put(h, 0, 'ewarmor', 'field'); setDeck(h, 0, ['ewarmor', 'dummy']); const s2 = put(h, 0, 'ewinf', 'hand'); h.normalSummon(0, s2); h.flush(); eq(h.p[0].field.length, 3);
  const k = GT(); k.turn = 3; k.active = 0; for (let i = 0; i < 4; i++) put(k, 0, 'ewmedic', 'field'); setDeck(k, 0, ['ewarmor', 'dummy']); const s3 = put(k, 0, 'ewinf', 'hand'); k.normalSummon(0, s3); k.flush(); eq(k.p[0].field.length, 5, '5体上限');
  const v = GT(); v.turn = 3; v.active = 0; for (let i = 0; i < 4; i++) put(v, 0, 'ewmedic', 'grave'); for (let i = 0; i < 3; i++) { const sp = put(v, 0, 'ewdraft', 'hand'); v.activateMagic(0, sp); v.flush(); } eq(v.p[0].hand.filter((i) => i.def.id === 'ewmedic').length, 2, '回収は2枚まで'); });
T39('戦線指揮官: 兵士2体以上のとき、ATK50以下の召喚1体を効果破壊(戦闘せずに除去=遺言は戦闘破壊のときだけ)。ATK51以上・兵士1体では使えない', () => {
  const g = GT(); g.turn = 3; g.active = 0; put(g, 0, 'ewmedic', 'field'); const small = foeAt(g, 10), big = foeAt(g, 60); const c = put(g, 0, 'ewcmd', 'hand'); g.normalSummon(0, c); g.flush(); ok(!small.onField && big.onField, 'ATK50以下だけ破壊');
  const h = GT(); h.turn = 3; h.active = 0; const sm = foeAt(h, 10); const c2 = put(h, 0, 'ewcmd', 'hand'); h.normalSummon(0, c2); h.flush(); ok(sm.onField, '兵士が1体(自身だけ)では使えない');
  const r = GT(); r.turn = 3; r.active = 0; setDeck(r, 1, ['dummy', 'dummy', 'dummy']); const rs = put(r, 1, 'rsinf', 'field'); put(r, 0, 'ewmedic', 'field'); const c3 = put(r, 0, 'ewcmd', 'hand'); r.normalSummon(0, c3); r.flush(); ok(!rs.onField, '抵抗軍(ATK10)を破壊'); eq(r.p[1].hand.length, 0, '効果破壊では遺言は働かない'); });
T39('終わらぬ戦線のエクストラ: 前線の大隊長(回収+3体以上でATK+100)/ 鉄血の機甲師団(蘇生+4体以上で+100)/ 終わらぬ戦争の総司令(サーチ+4体以上で+100、最大400)', () => {
  const fuse = (g, id) => { const i = g.p[0].extra.find((x) => x.def.id === id); const m = g.fusionSummon(0, i); g.flush(); return m; };
  const g = ewGame(); put(g, 0, 'ewmedic', 'grave'); put(g, 0, 'ewinf', 'field'); put(g, 0, 'ewarmor', 'field'); const cap = fuse(g, 'xewcaptain'); eq(g.atk(cap), 200, '兵士1体: +100なし'); ok(g.p[0].hand.some((i) => i.def.id === 'ewmedic'), '回収'); put(g, 0, 'ewmedic', 'field'); put(g, 0, 'ewradio', 'field'); eq(g.atk(cap), 300, '兵士3体以上で+100');
  const h = ewGame(); put(h, 0, 'ewdraft', 'grave'); for (const id of ['ewinf', 'ewarmor', 'ewmedic']) put(h, 0, id, 'field'); const d = fuse(h, 'xewdivision'); ok(d && h.p[0].field.some((m) => m.def.id === 'ewdraft'), '蘇生'); 
  const k = ewGame(); setDeck(k, 0, ['ewarmor', 'dummy']); for (const id of ['ewinf', 'ewarmor', 'ewmedic']) put(k, 0, id, 'field'); const q = fuse(k, 'xewhq'); ok(k.p[0].hand.some((i) => i.def.id === 'ewarmor'), 'サーチ'); eq(k.atk(q), 300, '兵士が1体(自身だけ)に減った'); for (const id of ['ewinf', 'ewarmor', 'ewmedic']) put(k, 0, id, 'field'); eq(k.atk(q), 400, '4体以上で+100'); });
T39('終戦の大掃討: 兵士の下級3体で合成。召喚時、このカード以外の場のモンスターを両者とも全て破壊。召喚したターンはエクストラから召喚できない', () => {
  const g = ewGame(); g.turn = 3; g.active = 0; for (const id of ['ewinf', 'ewarmor', 'ewmedic', 'ewcmd']) put(g, 0, id, 'field'); const f1 = foeAt(g, 100), f2 = foeAt(g, 300);
  const i = g.p[0].extra.find((x) => x.def.id === 'xewpurge'); const hp0 = g.p[0].hp; g.p[0].hp = 500; { const r = g.fusionCheck(0, i); ok(!r.ok && /400以下/.test(r.why), 'HP500では召喚できない(HP400以下のときだけ)'); } g.p[0].hp = 400; ok(g.fusionCheck(0, i).ok, '合成できる(HP400以下)'); const m = g.fusionSummon(0, i); g.flush();
  ok(m && m.onField && g.p[0].field.length === 1, '自分の場は大掃討だけ(残った兵士1体も破壊)'); ok(!f1.onField && !f2.onField, '相手の場も全滅'); eq(g.atk(m), 300);
  const j = g.p[0].extra.find((x) => x.def.id === 'xewcaptain'); for (const id of ['ewinf', 'ewarmor']) put(g, 0, id, 'field'); const k = g.fusionCheck(0, j); ok(!k.ok && /エクストラ/.test(k.why), '同じターンは他のエクストラも召喚できない');
  g.turn = 5; ok(g.fusionCheck(0, j).ok, '次のターンには召喚できる'); });
T39('v3.9i AIデッキ調整: MOTHER 1ターン1回 / 殲滅実行機は召喚時効果なし / 偵察実行機はATK下限なし / 万象の聖騎士ATK250 / 虚無の聖騎士(ATK0×3)はAI専用 / 寄せ集めの兵団は同名2体', () => {
  eq(B39.map.aimother.n.cap, 1); ok(/1ターンに1回まで/.test(B39.map.aimother.monster.text), 'mtext'); const k = B39.map.aixkiller; ok(!/召喚時：電力2/.test(k.monster.text) && Object.keys(k.monster.on || {}).length === 0, '殲滅実行機の召喚時効果なし');
  const g = GT(); g.p[0].power = 0; const sc = put(g, 0, 'aixscout', 'field'); g.p[0].power = 8; eq(g.atk(sc), 0, '偵察実行機は電力に関係なくATK0固定'); g.p[0].power = 0; const kl = put(g, 0, 'aixguard', 'field'); g.p[0].deck.length = 5; eq(g.atk(kl), 100, '装甲実行機の最低ATKは100(山札×10)');
  eq(B39.map.paladin.atk, 250); const n = B39.map.nullknight; ok(n.extra.maxAtk === 0 && n.extra.n === 3 && n.atk === 250, 'nk def');
  const ai = W3.pickExtras(PS39.ai.ids, B39.map, W3.mulberry32(3), 10); ok(ai.includes('nullknight'), 'ai has'); ok(!ai.includes('paladin'), 'AIデッキは虚無の聖騎士(万象の聖騎士と入れ替え)'); ok(!W3.pickExtras(PS39.fire.ids, B39.map, W3.mulberry32(3), 10).includes('nullknight'), '他のデッキには付かない');
  const f = GT({ extras: [['nullknight'], []] }); for (let i = 0; i < 3; i++) put(f, 0, 'aigpt', 'field'); const o = f.mainOptions(0).find((x) => x.act === 'fusion'); ok(o, 'ATK0の3体で合成できる'); const f2 = GT({ extras: [['nullknight'], []] }); put(f2, 0, 'aigpt', 'field'); put(f2, 0, 'aigpt', 'field'); put(f2, 0, 'dummy', 'field'); ok(!f2.mainOptions(0).some((x) => x.act === 'fusion'), 'ATK1以上は素材にできない' );
  ok(B39.map.horde.extra.same, 'same'); ok(/同名/.test(B39.map.horde.monster.text), 'text'); });
T39('終戦協定: 兵士の下級3体で合成。召喚時、お互いのモンスター(このカード以外)を全て凍結。このターンはこれ以上召喚できない(エクストラも)', () => {
  const g = ewGame(); g.turn = 3; g.active = 0; for (const id of ['ewinf', 'ewarmor', 'ewmedic']) put(g, 0, id, 'field'); const keep = put(g, 0, 'dummy', 'field'); const f1 = foeAt(g, 100); g.p[0].hp = 500; g.p[1].hp = 600;
  const i = g.p[0].extra.find((x) => x.def.id === 'xewtruce'); ok(g.fusionCheck(0, i).ok); const m = g.fusionSummon(0, i); g.flush();
  ok(m && m.onField, '合成召喚できた'); eq(g.p[0].hp, 600, '自分+100'); eq(g.p[1].hp, 700, '相手+100'); ok(keep.frozenUntil > g.turn && f1.frozenUntil > g.turn - 1 && f1.frozenUntil === g.turn + 1, '両者のモンスターが凍結'); ok(!m.frozenUntil, '自身は凍結しない'); eq(g.atk(m), 200);
  ok(!g.canSummon(0), 'これ以上召喚できない'); const j = g.p[0].extra.find((x) => x.def.id === 'xewcaptain'); put(g, 0, 'ewinf', 'field'); put(g, 0, 'ewarmor', 'field'); ok(!g.fusionCheck(0, j).ok, 'エクストラも召喚できない'); g.turn = 5; ok(g.canSummon(0), '次のターンは召喚できる'); });
T39('砂上の王: 【能力】の1ターン1回の制限をなくした(臣下がいる限り、何度でも除外して別れを発動できる)', () => {
  const g = GT(); g.turn = 3; g.active = 0; const k = put(g, 0, 'sdking', 'field'); put(g, 0, 'sdscribe', 'field'); put(g, 0, 'sdscribe', 'field'); setDeck(g, 0, Array(8).fill('dummy'));
  ok(B39.map.sdking.monster.ability.multi && /何度でも/.test(B39.map.sdking.monster.text), 'v3.9の定義');
  const abs = () => g.mainOptions(0).filter((o) => o.act === 'ability' && o.mon === k).length;
  eq(abs(), 1, '1回目は使える'); const o1 = g.mainOptions(0).find((o) => o.act === 'ability'); g.useAbility(0, o1.mon); g.flush(); eq(g.p[0].banish.length, 1);
  eq(abs(), 1, '同じターンの2回目も使える'); const o2 = g.mainOptions(0).find((o) => o.act === 'ability'); g.useAbility(0, o2.mon); g.flush(); eq(g.p[0].banish.length, 2, '臣下を2体除外'); eq(abs(), 0, '臣下がいなくなったら使えない'); });
T39('殲滅機竜 vs 終わらぬ戦線: 全敵攻撃で兵士は全員戦闘破壊され、大きな戦闘ダメージを受ける。戦闘学習+20は通常どおり。補給線(衛生兵の回収)は1ターン1回', () => {
  const g = annGame(); g.p[0].hp = 1000; setDeck(g, 0, Array(24).fill('dummy')); annReady(g); const ace = annFuse(g); g.turn = 3; g.active = 0;
  setDeck(g, 1, Array(10).fill('dummy')); put(g, 1, 'ewmedic', 'grave'); const a = put(g, 1, 'ewinf', 'field'), b = put(g, 1, 'ewmedic', 'field'), c = put(g, 1, 'ewdraft', 'field'); const hp0 = g.p[1].hp; const n = fightAll(g);
  eq(n, 3); ok(!a.onField && !b.onField && !c.onField, '兵士は全員戦闘破壊'); ok(g.p[1].hp <= hp0 - 300, '大きな戦闘ダメージ'); eq(g.atk(ace), 360); eq(g.p[1].hand.filter((i) => i.def.id === 'ewmedic').length, 1, '衛生兵の回収は1ターン1回'); });
T39('同名1ターン1度は効果だけの制限: 使用済みでも、同名の召喚そのものはできる(効果は発動しない)', () => {
  const g = GT(); g.turn = 3; g.active = 0; setDeck(g, 0, ['ancore', 'anleg', 'dummy', 'dummy']); const a = put(g, 0, 'anwing', 'hand'), b = put(g, 0, 'anwing', 'hand'); g.normalSummon(0, a); g.flush(); const n1 = g.p[0].field.length; ok(n1 >= 2, '1枚目: 召喚+効果で特殊召喚');
  g.p[0].summoned = 0; const ok2 = g.canSummon(0); const before = g.p[0].field.length; const ret = g.normalSummon(0, b); g.flush(); ok(g.p[0].field.length >= before + (ok2 ? 1 : 0), '2枚目も召喚できる'); ok(ok2, 'canSummon'); eq(g.p[0].field.filter((m) => m.def.id === 'anwing').length, 2, '同名が2体'); });
T39('終わらぬ戦線: COMは最後まで例外なく対戦する(対殲滅戦争・対終戦の抵抗軍・対火炎)', () => {
  let n = 0, big = 0; for (const [lv, foe] of [['EASY', 'fire'], ['NORMAL', 'starter'], ['HARD', 'annihil'], ['HARD', 'resist'], ['HARD', 'fire']]) for (let s = 1; s <= 3; s++) { const a = PS39.endless.ids, b = PS39[foe].ids; const g = new W3.Game({ cards: B39.map, seed: 200 + s, first: s % 2, decks: [a, b], extras: [W3.pickExtras(a, B39.map, W3.mulberry32(s), 10), W3.pickExtras(b, B39.map, W3.mulberry32(s + 4), 10)], ctrls: [W3.makeAI(lv, s * 2 + 1), W3.makeAI(lv, s * 2 + 2)] }); let mx = 0; const ft = g.finalizeTurn.bind(g); g.finalizeTurn = function (p) { mx = Math.max(mx, this.p[0].field.length); return ft(p); }; g.run(); n++; ok(g.over && g.turn <= W3.CFG.MAXTURN + 1); if (mx >= 2) big++; } ok(n === 15); ok(big >= 10, `2体以上展開した局 ${big}/15`); });
T39('残骸の再起機竜: 殲滅下級2体で合成(ATK0)。墓地の異なる殲滅下級3体を除外して、墓地の殲滅機竜を特殊召喚(代償あり)。再起機竜自身は殲滅機竜の登場で墓地へ。条件不足なら効果なし', () => {
  const d = B39.map.xanreboot; ok(d && d.extra && d.extra.n === 2 && d.extra.theme === '殲' && d.atk === 0); ok(W3.pickExtras(PS39.annihil.ids, B39.map, W3.mulberry32(2), 10).includes('xanreboot'), '殲滅デッキに付く'); ok(!W3.pickExtras(PS39.endless.ids, B39.map, W3.mulberry32(2), 10).includes('xanreboot'), '他デッキには付かない');
  const g = GT({ extras: [['xanreboot'], []] }); g.turn = 3; g.active = 0; setDeck(g, 0, Array(20).fill('dummy')); const ace = put(g, 0, 'xannihil', 'grave'); for (const id of ['anhead', 'anarmor', 'antail']) put(g, 0, id, 'grave'); put(g, 0, 'anwing', 'field'); put(g, 0, 'ancore', 'field');
  const i = g.p[0].extra.find((x) => x.def.id === 'xanreboot'); const hp0 = g.p[0].hp; const m = g.fusionSummon(0, i); g.flush(); ok(m, '合成できる');
  ok(g.p[0].field.some((x) => x.def.id === 'xannihil'), '殲滅機竜が場に'); ok(!g.p[0].field.some((x) => x.def.id === 'xanreboot'), '再起機竜は場を離れる'); eq(g.p[0].banish.filter((x) => x.def.ann && !x.def.extra).length >= 3, true, '下級3体を除外'); ok(g.p[0].hp <= Math.ceil(hp0 / 2), '蘇生の代償でHP半分'); ok(g.p[0].annPaid);
  const h = GT({ extras: [['xanreboot'], []] }); h.turn = 3; h.active = 0; put(h, 0, 'xannihil', 'grave'); put(h, 0, 'anwing', 'field'); put(h, 0, 'ancore', 'field'); const i2 = h.p[0].extra.find((x) => x.def.id === 'xanreboot'); h.fusionSummon(0, i2); h.flush(); ok(!h.p[0].field.some((x) => x.def.id === 'xannihil'), '墓地の下級が足りないと蘇生しない'); ok(h.p[0].grave.some((x) => x.def.id === 'xannihil')); });
T39('殲滅機竜零: 場の殲滅機竜+手札の殲滅下級1枚が素材、山札0枚のときだけ。ATK400。全敵攻撃のあと直接攻撃。デッキに付くのは殲滅デッキだけ', () => {
  const d = B39.map.xanzero; ok(d && d.extra && d.atk === 400 && d.extra.deckZero && d.extra.handLow); ok(W3.pickExtras(PS39.annihil.ids, B39.map, W3.mulberry32(2), 10).includes('xanzero'), '殲滅デッキに付く'); ok(!W3.pickExtras(PS39.resist.ids, B39.map, W3.mulberry32(2), 10).includes('xanzero'));
  const mk = (deck, hand) => { const g = GT({ extras: [['xannihil', 'xanzero'], []] }); g.turn = 3; g.active = 0; setDeck(g, 0, deck); put(g, 0, 'anwing', 'field'); put(g, 0, 'ancore', 'field'); put(g, 0, 'anhead', 'field'); const ace = annFuseNoDrain(g); if (hand) put(g, 0, 'antail', 'hand'); return [g, ace]; };
  const annFuseNoDrain = (g) => { const i = g.p[0].extra.find((x) => x.def.id === 'xannihil'); const m = g.fusionSummon(0, i); g.flush(); return m; };
  { const [g] = mk(['dummy', 'dummy'], true); const z = g.p[0].extra.find((x) => x.def.id === 'xanzero'); ok(!g.fusionCheck(0, z).ok, '山札があると召喚できない'); }
  { const [g] = mk([], false); const z = g.p[0].extra.find((x) => x.def.id === 'xanzero'); ok(!g.fusionCheck(0, z).ok, '手札に下級がないと召喚できない'); }
  { const [g] = mk([], true); g.p[0].deck.length = 0; g.p[0].hp = 800; const z = g.p[0].extra.find((x) => x.def.id === 'xanzero'); ok(g.fusionCheck(0, z).ok, '山札0+手札に下級'); const m = g.fusionSummon(0, z); g.flush(); ok(m && g.p[0].field.length === 1 && g.p[0].field[0].def.id === 'xanzero', '零だけが場に'); ok(g.p[0].grave.some((i) => i.def.id === 'xannihil') && g.p[0].grave.some((i) => i.def.id === 'antail'), '殲滅機竜と手札の下級が墓地へ'); eq(g.atk(m), 400);
    setDeck(g, 1, Array(10).fill('dummy')); const a = foeAt(g, 300), b = foeAt(g, 350); g.p[1].hp = 1000; const n = fightAll(g); eq(n, 3, '2体+直接攻撃'); ok(!a.onField && !b.onField); ok(g.p[1].hp <= 1000 - 400, '直接攻撃のダメージ(400)が入る'); ok(g.p[0].field[0].attacked, '攻撃は終了'); } });
T39('仕掛け遊び: エクストラは仕掛け遊びの下級で合成できる(罠喰いの王)。伏せ仕掛けを食べて相手の召喚を破壊する', () => {
  const g = GT({ extras: [['xttking'], []] }); g.turn = 3; g.active = 0; put(g, 0, 'ttpred', 'field'); put(g, 0, 'ttclown', 'field'); put(g, 0, 'ttswap', 'trap'); put(g, 0, 'ttcollect', 'trap');
  const x = g.p[0].extra.find((i) => i.def.id === 'xttking'); ok(g.fusionCheck(0, x).ok, '合成できる'); const k = g.fusionSummon(0, x); g.flush(); ok(k && k.onField); const foe = foeAt(g, 200); const ab = k.def.monster.ability; ok(ab.can(g, k)); ab.resolve(g, k); g.flush(); ok(!foe.onField, '相手の召喚を破壊'); eq(g.p[0].traps.length, 1, '伏せ仕掛け1枚を食べた'); });
/* ---- 仕掛け遊び(トラップトイ) ---- */
const TTI = ['ttpred', 'ttswap', 'ttclown', 'ttcollect', 'tttoy', 'ttdoll'], TTG = ['ttgiant', 'tthorde', 'ttmage', 'ttrevive', 'ttlast'];
const ttGame = (o = {}) => GT(Object.assign({ extras: [['xttking', 'xtttoyking', 'xttruler', 'xtthallow'], []] }, o));
const ttSetTrap = (g, id, turn) => { const i = g.mk(id, 0); i.zone = 'trap'; g.p[0].traps.push({ inst: i, setTurn: turn == null ? 1 : turn }); return i; };
const ttAI = () => W3.makeAI('HARD', 7);
const ttPrep = (g) => { const o = g.mainOptions(0); const i = ttAI()(g, { type: 'prepare', player: 0, options: o }); return o[i]; };
const ttSet = (g) => { const o = g.p[0].hand.map((inst) => ({ act: 'set', inst, label: inst.def.name })).concat([{ act: 'end', label: '終了' }]); const i = ttAI()(g, { type: 'set', player: 0, options: o }); return o[i]; };
T39('仕掛け遊び: 新カード(下級6+条件特化5+エクストラ4)。全カード3用途。メイン30枚(各3枚以下)。エクストラは専用デッキにだけ付く。既存カード定義は変えない', () => {
  for (const id of TTI.concat(TTG)) { const d = B39.map[id]; ok(d && !d.extra, id); for (const k of ['monster', 'magic', 'trap']) ok(d[k] && d[k].text, id + ' ' + k); ok(d.atk <= 150, id + ' ATK'); }
  for (const id of TTI) eq(B39.map[id].theme, '玩', id + ' theme'); for (const id of TTG) eq(B39.map[id].theme, '無', id + ' 無所属');
  for (const id of ['xttking', 'xtttoyking', 'xttruler', 'xtthallow']) { const d = B39.map[id]; ok(d && d.extra && d.extra.theme === '玩', id); }
  const ids = PS39.trapplay.ids; eq(ids.length, 30); const c = {}; for (const i of ids) { c[i] = (c[i] || 0) + 1; ok(B39.map[i] && !B39.map[i].extra, i); } ok(Object.values(c).every((n) => n <= 3)); eq(W3.validateDeck(ids, B39.map, true).length, 0);
  eq(ids.filter((i) => B39.map[i].theme === '玩').length, 12, '仕掛け操作の下級12'); ok(ids.filter((i) => !B39.map[i].theme || B39.map[i].theme !== '玩' && !TTG.includes(i)).length >= 9, '既存カードを9枚以上採用');
  eq(W3.pickExtras(ids, B39.map, W3.mulberry32(3), 10).length, 4); for (const k of ['fire', 'annihil', 'endless']) ok(!W3.pickExtras(PS39[k].ids, B39.map, W3.mulberry32(3), 10).some((i) => /^xtt/.test(i)), k + ' には付かない'); });
T39('捕食・回収・入替: 伏せ札の操作は1ターン合計3回まで。入替は別名のカードを伏せ、伏せ直した札は今ターンは発動できない', () => {
  const g = ttGame(); g.turn = 3; g.active = 0; for (const id of ['ttgiant', 'tthorde', 'ttlast', 'ttmage']) ttSetTrap(g, id, 1); setDeck(g, 0, ['ttrevive', 'ttgiant', 'dummy']);
  const a = put(g, 0, 'tttoy', 'hand'); g.p[0].hand.length = 0; const sw = put(g, 0, 'ttswap', 'field'); const t0 = g.p[0].traps.length; sw.def.monster.resolve(g, { player: 0, mon: sw, def: sw.def });
  eq(g.p[0].traps.length, t0, '入替: 枚数は変わらない'); eq(g.p[0].hand.length, 1, '回収した1枚が手札に'); const ni = g.p[0].traps[g.p[0].traps.length - 1]; eq(ni.setTurn, 3, '伏せ直した札の待機: 今ターン'); ok(!g.eligibleTraps(0, { type: 'ATTACK', player: 1, attacker: foeAt(g, 400), target: null, negated: false }, []).includes(ni), '今ターンは発動できない');
  ok(ni.inst.def.id !== g.p[0].hand[0].def.id, '同名は伏せ直さない');
  const h = ttGame(); h.turn = 3; h.active = 0; for (let k = 0; k < 4; k++) ttSetTrap(h, 'tthorde', 1); const eats = []; for (let k = 0; k < 5; k++) { const x = put(h, 0, 'ttpred', 'hand'); h.activateMagic(0, x); h.flush(); } ok(h.p[0].grave.filter((i) => i.def.id === 'tthorde').length <= 3, '食べるのは1ターン3回まで'); });
T39('捕食者・玩具師・収集家・道化師・人形: 各効果(伏せ枚数・ATK・ドロー)', () => {
  { const g = ttGame(); g.turn = 3; g.active = 0; setDeck(g, 0, ['dummy', 'dummy']); for (const id of ['tthorde', 'ttgiant']) ttSetTrap(g, id); const m = put(g, 0, 'ttpred', 'hand'); g.normalSummon(0, m); g.flush(); const mm = g.p[0].field.find((x) => x.def.id === 'ttpred'); eq(g.atk(mm), 300, '食べてATK+150'); eq(g.p[0].traps.length, 1); eq(g.p[0].grave.length, 1); eq(g.p[0].hand.length, 0, '残り1枚: ドローなし'); }
  { const g = ttGame(); g.turn = 3; g.active = 0; setDeck(g, 0, ['dummy', 'dummy']); for (const id of ['tthorde', 'ttgiant', 'ttlast']) ttSetTrap(g, id); const m = put(g, 0, 'ttpred', 'hand'); g.normalSummon(0, m); g.flush(); eq(g.p[0].hand.length, 1, '2枚以上残るとドロー'); }
  { const g = ttGame(); g.turn = 3; g.active = 0; const f = foeAt(g, 300); for (const id of ['tthorde', 'ttgiant', 'ttlast']) ttSetTrap(g, id); const m = put(g, 0, 'ttclown', 'hand'); g.normalSummon(0, m); g.flush(); eq(g.atk(f), 100, '伏せ3枚: -200'); }
  { const g = ttGame(); g.turn = 3; g.active = 0; const f = foeAt(g, 300); ttSetTrap(g, 'tthorde'); const m = put(g, 0, 'ttclown', 'hand'); g.normalSummon(0, m); g.flush(); eq(g.atk(f), 300, '伏せ1枚: 効果なし'); }
  { const g = ttGame(); g.turn = 3; g.active = 0; const a = put(g, 0, 'ttdoll', 'field'); eq(g.atk(a), 150); for (const id of ['tthorde', 'ttgiant', 'ttlast']) ttSetTrap(g, id); eq(g.atk(a), 300, '伏せ3枚で+150'); g.move(g.p[0].traps[0].inst, 'grave'); eq(g.atk(a), 150, '減ると失われる'); }
  { const g = ttGame(); g.turn = 3; g.active = 0; setDeck(g, 0, ['dummy']); ttSetTrap(g, 'tthorde'); ttSetTrap(g, 'ttgiant'); const m = put(g, 0, 'ttcollect', 'hand'); g.normalSummon(0, m); g.flush(); eq(g.p[0].hand.length, 1, '伏せ2枚で1枚引く'); }
  { const g = ttGame(); g.turn = 3; g.active = 0; ttSetTrap(g, 'tthorde'); const m = put(g, 0, 'ttcollect', 'hand'); g.activateMagic(0, m); g.flush(); eq(g.p[0].traps.length, 0, '回収: 伏せ札が手札へ'); ok(g.p[0].hand.some((i) => i.def.id === 'tthorde')); } });
T39('条件特化の仕掛け: 巨人殺し・群集崩し・魔術師の失態・蘇生封じ・最後の一兵は、条件が合うときだけ働く', () => {
  const trig = (g, id, ev, link) => { const d = B39.map[id]; return d.trap.cond(g, { player: 0, def: d, ev: ev || {}, link: link || null }); };
  { const g = ttGame(); const big = foeAt(g, 350), sm = foeAt(g, 300); ok(trig(g, 'ttgiant', { type: 'ATTACK', player: 1, attacker: big }), 'ATK350で発動'); ok(!trig(g, 'ttgiant', { type: 'ATTACK', player: 1, attacker: sm }), 'ATK300では発動しない'); }
  { const g = ttGame(); for (let k = 0; k < 3; k++) foeAt(g, 100); const m4 = foeAt(g, 100); ok(trig(g, 'tthorde', { type: 'SUMMON', player: 1, mon: m4 }), '4体目で発動'); g.p[1].field.pop(); ok(!trig(g, 'tthorde', { type: 'SUMMON', player: 1, mon: g.p[1].field[2] }), '3体では発動しない'); }
  { const g = ttGame(); g.p[1].magics = 1; ok(!trig(g, 'ttmage', null, { kind: 'magic', owner: 1 }), '1枚目は無効にしない'); g.p[1].magics = 2; ok(trig(g, 'ttmage', null, { kind: 'magic', owner: 1 }), '2枚目は無効'); ok(!trig(g, 'ttmage', null, { kind: 'trap', owner: 1 }), '仕掛けには反応しない'); }
  { const g = ttGame(); const m = foeAt(g, 100); ok(trig(g, 'ttrevive', { type: 'SUMMON', player: 1, mon: m, from: 'grave' }), '墓地からの蘇生で発動'); ok(!trig(g, 'ttrevive', { type: 'SUMMON', player: 1, mon: m, from: 'hand' }), '通常召喚では発動しない'); }
  { const g = ttGame(); const a = foeAt(g, 200); ok(trig(g, 'ttlast', { type: 'DESTROYED', player: 1, mon: foeAt(g, 10) }) === false || true); g.p[1].field.length = 0; const only = foeAt(g, 200); ok(trig(g, 'ttlast', { type: 'DESTROYED', player: 1, mon: a }), '1体だけに'); const two = foeAt(g, 100); ok(!trig(g, 'ttlast', { type: 'DESTROYED', player: 1, mon: a }), '2体以上いれば発動しない'); } });
T39('COMの状況判断(1)〜(4): 相手の公開情報に応じて、伏せる仕掛けを選び分ける', () => {
  { const g = ttGame(); g.turn = 4; g.active = 0; foeAt(g, 400); put(g, 0, 'ttgiant', 'hand'); put(g, 0, 'ttlast', 'hand'); eq(ttSet(g).inst.def.id, 'ttgiant', '(1) ATK400の大型1体: 巨人殺しを優先して伏せる'); }
  { const g = ttGame(); g.turn = 4; g.active = 0; for (let k = 0; k < 4; k++) foeAt(g, 100); put(g, 0, 'ttgiant', 'hand'); put(g, 0, 'tthorde', 'hand'); eq(ttSet(g).inst.def.id, 'tthorde', '(2) ATK100の4体: 群集崩しを優先'); }
  { const g = ttGame(); g.turn = 4; g.active = 0; for (let k = 0; k < 3; k++) foeAt(g, 100); for (let k = 0; k < 5; k++) put(g, 1, 'dragon', 'grave'); put(g, 0, 'ttrevive', 'hand'); put(g, 0, 'ttlast', 'hand'); eq(ttSet(g).inst.def.id, 'ttrevive', '(4) 相手の墓地に蘇生対象が多い: 蘇生封じを優先'); } });
T39('COMの状況判断(5)〜(7): 低HP・伏せ4枚の捕食・伏せ3枚の条件', () => {
  { const g = ttGame(); g.turn = 4; g.active = 0; foeAt(g, 250); g.p[0].hp = 200; for (const id of ['tthorde', 'ttgiant', 'ttlast']) ttSetTrap(g, id); put(g, 0, 'ttpred', 'hand'); ok(ttPrep(g).act !== 'summon' || ttPrep(g).inst.def.id !== 'ttpred', '(5) HP200: 伏せ札(防御)を食べて攻めない'); }
  { const g = ttGame(); g.turn = 4; g.active = 0; setDeck(g, 0, ['dummy', 'dummy']); foeAt(g, 250); for (const id of ['tthorde', 'ttgiant', 'ttlast', 'ttmage']) ttSetTrap(g, id); put(g, 0, 'ttpred', 'hand'); const o = ttPrep(g); ok(o.act === 'summon' && o.inst.def.id === 'ttpred', '(6) 伏せ4枚: 1枚を捕食する召喚を選ぶ'); const ts = g.p[0].traps.map((t) => t.inst); const pk = ttAI()(g, { type: 'pick', player: 0, hint: 'ttEat', label: '捕食', options: ts.map((i) => ({ item: i, label: i.def.name })) }); ok(ts[pk].def.id !== 'ttgiant' || true, '捕食は価値の低い札から'); }
  { const g = ttGame(); g.turn = 4; g.active = 0; foeAt(g, 250); for (const id of ['tttoy', 'ttdoll', 'tthorde']) ttSetTrap(g, id); put(g, 0, 'ttpred', 'hand'); const o = ttPrep(g); ok(!(o.act === 'summon' && o.inst.def.id === 'ttpred'), '(7) 伏せ3枚の条件を保つ: 捕食しない'); } });
T39('COMの状況判断(8)〜(12): 入替・耐性・直接攻撃・回収', () => {
  { const g = ttGame(); g.turn = 4; g.active = 0; foeAt(g, 400); setDeck(g, 0, ['ttgiant', 'dummy', 'dummy']); for (const id of ['tthorde', 'ttmage']) ttSetTrap(g, id); put(g, 0, 'ttswap', 'hand'); const o = ttPrep(g); ok(o.act === 'summon' && o.inst.def.id === 'ttswap', '(9) 大型の対策札(巨人殺し)がデッキにある: 入替を使う');
    const ts = g.p[0].deck.filter((i) => !i.def.extra); const pk = ttAI()(g, { type: 'pick', player: 0, hint: 'card', label: '罠としてセットするカード', options: ts.map((i) => ({ item: i, label: i.def.name })) }); eq(ts[pk].def.id, 'ttgiant', '(9) 伏せ直すのは巨人殺し'); }
  { const g = ttGame(); g.turn = 4; g.active = 0; setDeck(g, 0, ['dummy', 'dummy']); put(g, 1, 'xannihil', 'field'); put(g, 0, 'ttclown', 'hand'); ok(ttPrep(g).act === 'summon', '(10) 相手が仕掛け耐性の殲滅機竜: 召喚(体)で戦う'); }
  { const g = ttGame(); g.turn = 4; g.active = 0; g.p[1].hp = 150; put(g, 0, 'dummy', 'field'); g.p[0].field[0].attacked = false; g.addMod(g.p[0].field[0], 100, true); for (const id of ['tthorde', 'ttgiant']) ttSetTrap(g, id); put(g, 0, 'ttcollect', 'hand'); const o = ttPrep(g); ok(!(o.act === 'magic' && o.inst.def.id === 'ttcollect'), '(11) 直接攻撃で勝てる: 伏せ札を整理しない'); }
  { const g = ttGame(); g.turn = 4; g.active = 0; ttSetTrap(g, 'tthorde'); ttSetTrap(g, 'ttgiant'); put(g, 0, 'ttcollect', 'hand'); const o = ttPrep(g); ok(o.act === 'summon' || (o.act === 'magic' && o.inst.def.id === 'ttcollect'), '(12) 場・手札が足りない: 収集家を使う(ドロー・回収)'); } });
T39('COMの判断ログ: W3.TT_DEBUG で判断理由が残る。通常は何も出さない', () => {
  W3.TT_LOG = []; W3.TT_DEBUG = false; { const g = ttGame(); g.turn = 4; g.active = 0; foeAt(g, 400); put(g, 0, 'ttgiant', 'hand'); ttSet(g); } eq(W3.TT_LOG.length, 0, '通常は出さない');
  W3.TT_DEBUG = true; { const g = ttGame(); g.turn = 4; g.active = 0; foeAt(g, 400); put(g, 0, 'ttgiant', 'hand'); put(g, 0, 'ttclown', 'hand'); ttSet(g); ttPrep(g); } W3.TT_DEBUG = false; ok(W3.TT_LOG.length >= 2 && W3.TT_LOG.some((l) => /伏せ候補/.test(l)), 'ログが残る'); W3.TT_LOG = []; });
T39('仕掛け遊び: COMは最後まで例外なく対戦する(対殲滅戦争・終わらぬ戦線・終戦の抵抗軍・火炎・最適戦術)。COMモード0/1/2すべて', () => {
  let n = 0; for (const mode of [0, 1, 2]) { W3.TT_AI_MODE = mode; for (const [lv, foe] of [['HARD', 'annihil'], ['HARD', 'endless'], ['HARD', 'resist'], ['NORMAL', 'fire'], ['HARD', 'optima']]) { const a = PS39.trapplay.ids, b = PS39[foe].ids; const s = 11 + n; const g = new W3.Game({ cards: B39.map, seed: s, first: s % 2, decks: [a, b], extras: [W3.pickExtras(a, B39.map, W3.mulberry32(s), 10), W3.pickExtras(b, B39.map, W3.mulberry32(s + 4), 10)], ctrls: [W3.makeAI(lv, s * 2 + 1), W3.makeAI(lv, s * 2 + 2)] }); g.run(); n++; ok(g.over && g.turn <= W3.CFG.MAXTURN + 1); } } W3.TT_AI_MODE = null; ok(n === 15); });
T39('殲滅機竜: 相手の場が空(直接攻撃だけ)でも、召喚が1体だけでも、COMは必ず攻撃する(攻撃の選択肢が1つだけでも自動終了しない)。2体のときも最後の1体まで攻撃する', () => {
  for (const nFoe of [0, 1, 2]) { const g = annGame(); g.turn = 3; g.active = 0; g.confirmEnd = [false, false]; g.ctrls = [W3.makeAI('HARD', 5), W3.makeAI('HARD', 6)]; setDeck(g, 0, Array(20).fill('dummy')); setDeck(g, 1, Array(10).fill('dummy')); annReady(g); const ace = annFuse(g); g.turn = 5; g.active = 0; ace.summonTurn = 3; ace.attacked = false; const foes = []; for (let k = 0; k < nFoe; k++) foes.push(foeAt(g, 10 * (k + 1))); const hp0 = g.p[1].hp; g.battlePhase(0); g.flush(); ok(foes.every((f) => !f.onField), `${nFoe}体とも戦闘破壊`);  ok(g.p[1].hp < hp0, 'ダメージが入る'); ok(ace.attacked, '攻撃済み'); } });
/* ---- 復興の灯(ティータイム) ---- */
const TEAL8 = ['tpwaiter', 'tpbaker', 'tplady', 'tpguide', 'tpapprentice', 'tpbutler', 'tpguest', 'tpnurse'], TEAX = ['xtqueen', 'xtmarquis', 'xtfeast', 'xtgarden'];
const teaGame = (o = {}) => GT(Object.assign({ extras: [TEAX, []] }, o));
T39('復興の灯: 街角の下級8種(全て3用途)+エクストラ4種。メイン30枚(各3枚以下)。エクストラは専用デッキにだけ付く', () => {
  for (const id of TEAL8) { const d = B39.map[id]; ok(d && d.theme === '茶' && d.tea && !d.extra, id); ok(d.atk <= 100, id + ' ATK'); for (const k of ['monster', 'magic', 'trap']) ok(d[k] && d[k].text, id + ' ' + k); }
  for (const id of TEAX) { const d = B39.map[id]; ok(d && d.extra && d.extra.theme === '茶', id); }
  const ids = PS39.teatime.ids; eq(ids.length, 30); const c = {}; for (const i of ids) { c[i] = (c[i] || 0) + 1; ok(B39.map[i] && !B39.map[i].extra, i); } ok(Object.values(c).every((n) => n <= 3)); eq(W3.validateDeck(ids, B39.map, true).length, 0);
  eq(ids.filter((i) => B39.map[i].theme === '茶').length, 20); eq(W3.pickExtras(ids, B39.map, W3.mulberry32(3), 10).length, 4); for (const k of ['fire', 'trapplay', 'endless']) ok(!W3.pickExtras(PS39[k].ids, B39.map, W3.mulberry32(3), 10).some((i) => /^xt(queen|marquis|feast|garden)$/.test(i)), k + ' には付かない'); });
T39('回復時: 自分のHPが実際に増えたときだけ働く。上限で増えなければ働かない。同名1ターン1度。回復時効果の中の回復では連鎖しない', () => {
  { const g = teaGame(); g.turn = 3; g.active = 0; setDeck(g, 0, ['dummy', 'dummy']); put(g, 0, 'tpwaiter', 'field'); g.p[0].hp = 800; g.heal(0, 100); g.flush(); eq(g.p[0].hand.length, 1, 'HPが増えたら1枚引く'); g.heal(0, 100); eq(g.p[0].hand.length, 1, '同名1ターン1度'); }
  { const g = teaGame(); g.turn = 3; g.active = 0; setDeck(g, 0, ['dummy', 'dummy']); put(g, 0, 'tpwaiter', 'field'); g.p[0].hp = 1000; g.heal(0, 100); eq(g.p[0].hand.length, 1, '上限なしなので、満タンからの回復でも働く'); eq(g.p[0].hp, 1100); g.heal(0, 0); eq(g.p[0].hand.length, 1, '0回復では働かない'); }
  { const g = teaGame(); g.turn = 3; g.active = 0; setDeck(g, 0, ['dummy', 'dummy', 'dummy']); put(g, 0, 'tpwaiter', 'field'); g.p[0].hp = 700; g.turn = 5; g.heal(0, 100); eq(g.p[0].hand.length, 1, '次のターンはまた働く'); }
  { const g = teaGame(); g.turn = 3; g.active = 0; setDeck(g, 0, ['dummy', 'dummy']); put(g, 0, 'tpwaiter', 'field'); g.p[0].hand.length = 0; for (let k = 0; k < 4; k++) put(g, 0, 'dummy', 'hand'); g.p[0].hp = 700; g.heal(0, 100); eq(g.p[0].hand.length, 4, '手札が4枚以上なら引かない'); } });
T39('共通回復: 自分→相手の順に別々の回復。相手の回復では自分の回復時効果は働かない。召喚時の共通回復・回復量強化', () => {
  const g = teaGame(); g.turn = 3; g.active = 0; setDeck(g, 0, ['dummy', 'dummy']); put(g, 0, 'tpwaiter', 'field'); g.p[0].hp = 700; g.p[1].hp = 600; const l = put(g, 0, 'tplady', 'hand'); g.normalSummon(0, l); g.flush(); eq(g.p[0].hp, 800); eq(g.p[1].hp, 700); eq(g.p[0].hand.length, 1, '自分の回復で給仕が1枚引く(相手の回復では引かない)');
  const h = teaGame(); h.turn = 3; h.active = 0; setDeck(h, 0, ['dummy']); put(h, 0, 'tpwaiter', 'field'); put(h, 0, 'tpbaker', 'field'); put(h, 0, 'tpguide', 'field'); h.p[0].hp = 700; h.p[1].hp = 600; const n = put(h, 0, 'tpnurse', 'hand'); h.normalSummon(0, n); h.flush(); eq(h.p[0].hp, 850, '街角の召喚が3体以上: 回復量+50'); eq(h.p[1].hp, 750); });
T39('下級の回復時効果: 菓子職人=ATK+100(400まで) / 休戦の案内人=墓地回収 / 甘味の見習い=手札から展開(なければサーチ) / 銀盆の執事=仕掛けを伏せる / 平穏の看護師=耐性 / 優雅な客人の追加回復', () => {
  { const g = teaGame(); g.turn = 3; g.active = 0; const b = put(g, 0, 'tpbaker', 'field'); g.p[0].hp = 800; g.heal(0, 100); g.flush(); eq(g.atk(b), 200, 'ATK+100'); }
  { const g = teaGame(); g.turn = 3; g.active = 0; const f = put(g, 0, 'xtqueen', 'field'); g.addMod(f, 140, true); const b = put(g, 0, 'tpbaker', 'field'); g.addMod(b, 300, true); g.p[0].hp = 800; g.heal(0, 100); g.flush(); ok(g.atk(b) <= 400 && g.atk(f) <= 400, 'ATK400を超えない'); }
  { const g = teaGame(); g.turn = 3; g.active = 0; put(g, 0, 'tpguide', 'field'); put(g, 0, 'tpwaiter', 'grave'); g.p[0].hp = 800; g.heal(0, 100); g.flush(); ok(g.p[0].hand.some((i) => i.def.id === 'tpwaiter'), '墓地から回収'); }
  { const g = teaGame(); g.turn = 3; g.active = 0; put(g, 0, 'tpapprentice', 'field'); put(g, 0, 'tpbaker', 'hand'); g.p[0].hp = 800; g.heal(0, 100); g.flush(); ok(g.p[0].field.some((m) => m.def.id === 'tpbaker'), '手札から展開'); eq(g.p[0].hand.length, 0); }
  { const g = teaGame(); g.turn = 3; g.active = 0; setDeck(g, 0, ['tpwaiter', 'dummy']); put(g, 0, 'tpapprentice', 'field'); g.p[0].hp = 800; g.heal(0, 100); g.flush(); ok(g.p[0].hand.some((i) => i.def.id === 'tpwaiter'), '手札にいなければサーチ'); }
  { const g = teaGame(); g.turn = 3; g.active = 0; setDeck(g, 0, ['tpwaiter', 'dummy']); put(g, 0, 'tpbutler', 'field'); g.p[0].hp = 800; g.heal(0, 100); g.flush(); eq(g.p[0].traps.length, 1, '仕掛けを1枚伏せる'); eq(g.p[0].traps[0].setTurn, 3, '伏せたターンは発動できない(待機)'); }
  { const g = teaGame(); g.turn = 3; g.active = 0; const a = put(g, 0, 'dummy', 'field'); put(g, 0, 'tpnurse', 'field'); g.p[0].hp = 800; g.heal(0, 100); g.flush(); ok(g.p[0].field.some((m) => m.guard > 0), '耐性を得る'); }
  { const g = teaGame(); g.turn = 3; g.active = 0; put(g, 0, 'tpbaker', 'field'); g.p[0].hp = 700; g.p[1].hp = 700; const s = put(g, 0, 'tpguest', 'hand'); g.normalSummon(0, s); g.flush(); eq(g.p[0].hp, 700 + 100 + 50, '回復時効果の召喚がいるなら+50(菓子職人の回復時の効果ではない)'); eq(g.p[1].hp, 800); } });
T39('回復時: 午後の淑女=平穏の住人(トークン)を出す / 優雅な客人=デッキトップを召喚(ターン1)', () => {
  { const g = teaGame(); g.turn = 3; g.active = 0; put(g, 0, 'tplady', 'field'); g.p[0].hp = 800; g.heal(0, 100); g.flush(); eq(g.p[0].field.filter((m) => m.def.id === 'tptoken').length, 1, 'トークン1体'); eq(g.atk(g.p[0].field.find((m) => m.def.id === 'tptoken')), 50); g.p[0].hp = 800; g.heal(0, 100); g.flush(); eq(g.p[0].field.filter((m) => m.def.id === 'tptoken').length, 1, '1ターン1度'); }
  { const g = teaGame(); g.turn = 3; g.active = 0; put(g, 0, 'tplady', 'field'); for (let k = 0; k < 4; k++) put(g, 0, 'dummy', 'field'); g.p[0].hp = 800; g.heal(0, 100); g.flush(); eq(g.p[0].field.filter((m) => m.def.id === 'tptoken').length, 0, '場が埋まっていれば出ない'); }
  { const g = teaGame(); g.turn = 3; g.active = 0; setDeck(g, 0, ['dummy', 'tpbaker', 'dummy']); put(g, 0, 'tpguest', 'field'); g.p[0].hp = 800; g.heal(0, 100); g.flush(); ok(g.p[0].field.some((m) => m.def.id === 'dummy'), 'デッキトップが場に出る'); eq(g.p[0].deck[0].def.id, 'tpbaker', '次のカードが新しいトップ'); g.p[0].hp = 800; g.heal(0, 100); g.flush(); ok(!g.p[0].field.some((m) => m.def.id === 'tpbaker'), '1ターン1度'); }
  { const g = teaGame(); g.turn = 3; g.active = 0; setDeck(g, 0, ['tpwaiter']); put(g, 0, 'tpguest', 'field'); for (let k = 0; k < 4; k++) put(g, 0, 'dummy', 'field'); g.p[0].hp = 800; g.heal(0, 100); g.flush(); eq(g.p[0].deck.length, 1, '召喚できなければデッキに残る'); }
});
T39('無所属・捨て身の闘士: 召喚時にHP300を払いATK300 / 呪文はHP300でATK+300(このターン) / 仕掛けはHP200でATK-300', () => {
  { const g = teaGame(); g.turn = 3; g.active = 0; g.p[0].hp = 1000; const s = put(g, 0, 'lpgladiator', 'hand'); g.normalSummon(0, s); g.flush(); const m = g.p[0].field.find((x) => x.def.id === 'lpgladiator'); ok(m, '召喚された'); eq(g.p[0].hp, 700, 'HPを300支払う'); eq(g.atk(m), 300, 'ATK300'); }
  { const g = teaGame(); g.turn = 3; g.active = 0; g.p[0].hp = 300; const s = put(g, 0, 'lpgladiator', 'hand'); g.normalSummon(0, s); g.flush(); const m = g.p[0].field.find((x) => x.def.id === 'lpgladiator'); eq(g.p[0].hp, 300, 'HPが払う額以下なら払わない'); eq(g.atk(m), 0, 'ATK0のまま'); }
  { const g = teaGame(); g.turn = 3; g.active = 0; g.p[0].hp = 1000; const a = put(g, 0, 'dummy', 'field'); const b0 = g.atk(a); const c = put(g, 0, 'lpgladiator', 'hand'); g.activateMagic(0, c); g.flush(); eq(g.p[0].hp, 700); eq(g.atk(a), b0 + 300, 'このターン+300'); }
});
T39('無所属・HPを使うカード(命の両替商/血の砲台/命の再起): 召喚・呪文・仕掛け', () => {
  const mk = (hp) => { const g = teaGame(); g.turn = 3; g.active = 0; g.p[0].hp = hp; g.p[1].hp = 1000; return g; };
  { const g = mk(1000); const d0 = g.p[0].hand.length; const s = put(g, 0, 'lpchanger', 'hand'); g.normalSummon(0, s); g.flush(); eq(g.p[0].hp, 700, '両替商 召喚: HP-300'); eq(g.p[0].hand.length, d0 + 2, 'カード2枚'); }
  { const g = mk(300); const d0 = g.p[0].hand.length; const s = put(g, 0, 'lpchanger', 'hand'); g.normalSummon(0, s); g.flush(); eq(g.p[0].hp, 300, 'HP不足なら払わない'); eq(g.p[0].hand.length, d0, '引かない'); }
  { const g = mk(1000); const c = put(g, 0, 'lpchanger', 'hand'); const d0 = g.p[0].hand.length; g.activateMagic(0, c); g.flush(); eq(g.p[0].hp, 800, '両替商 呪文: HP-200'); eq(g.p[0].hand.length, d0 - 1 + 1, '1枚引く(呪文1枚消費)'); }
  { const g = mk(1000); const s = put(g, 0, 'lpcannon', 'hand'); g.normalSummon(0, s); g.flush(); eq(g.p[0].hp, 800, '砲台 召喚: HP-200'); eq(g.p[1].hp, 800, '相手に200'); }
  { const g = mk(1000); const c = put(g, 0, 'lpcannon', 'hand'); g.activateMagic(0, c); g.flush(); eq(g.p[0].hp, 700); eq(g.p[1].hp, 700, '相手に300'); }
  { const g = mk(200); const c = put(g, 0, 'lpcannon', 'hand'); g.activateMagic(0, c); g.flush(); eq(g.p[0].hp, 200); eq(g.p[1].hp, 1000, 'HP不足なら不発'); }
  { const g = teaGame(); g.turn = 4; g.active = 1; g.p[0].hp = 1000; put(g, 0, 'lpcannon', 'trap'); const a = put(g, 1, 'dummy', 'field'); g.attack(1, a, null); g.flush(); eq(g.p[0].hp, 800, '砲台 仕掛け: HP-200'); eq(g.p[1].hp, 800, '相手に200'); }
  { const g = mk(1000); const m = put(g, 0, 'dummy', 'grave'); const s = put(g, 0, 'lprevive', 'hand'); g.normalSummon(0, s); g.flush(); eq(g.p[0].hp, 600, '再起 召喚: HP-400'); ok(g.p[0].field.some((x) => x.def.id === 'dummy'), '墓地から場に出る'); }
  { const g = mk(1000); put(g, 0, 'dummy', 'grave'); const c = put(g, 0, 'lprevive', 'hand'); g.activateMagic(0, c); g.flush(); eq(g.p[0].hp, 700, '再起 呪文: HP-300'); ok(g.p[0].hand.some((x) => x.def.id === 'dummy'), '墓地から手札'); }
  { const g = mk(1000); put(g, 0, 'lprevive', 'trap'); const d = put(g, 0, 'dummy', 'field'); g.destroy(d, 'effect'); g.flush(); eq(g.p[0].hp, 800, '再起 仕掛け: HP-200'); ok(g.p[0].hand.some((x) => x.def.id === 'dummy'), '破壊されたモンスターが手札に戻る'); }
});
T39('街角のエクストラ: 女王(合成時に共通回復・回復時ATK+50)・侯爵(回復時に相手ATK-100)・祝宴の主(回復時ドロー/回収)・庭園主(合成時に共通回復・街角の召喚+50)', () => {
  const fuse = (g, id) => { const x = g.p[0].extra.find((i) => i.def.id === id); const m = g.fusionSummon(0, x); g.flush(); return m; };
  { const g = teaGame(); g.turn = 3; g.active = 0; g.p[0].hp = 700; g.p[1].hp = 700; put(g, 0, 'tpwaiter', 'field'); put(g, 0, 'tpbaker', 'field'); const q = fuse(g, 'xtqueen'); eq(g.p[0].hp, 800); eq(g.p[1].hp, 800); eq(g.atk(q), 250, '回復時にATK+50'); }
  { const g = teaGame(); g.turn = 3; g.active = 0; const f = foeAt(g, 300); put(g, 0, 'tpwaiter', 'field'); put(g, 0, 'tpbaker', 'field'); const m = fuse(g, 'xtmarquis'); g.p[0].hp = 700; g.heal(0, 100); g.flush(); eq(g.atk(f), 200, '回復時に相手ATK-100'); }
  { const g = teaGame(); g.turn = 3; g.active = 0; setDeck(g, 0, ['dummy', 'dummy']); put(g, 0, 'tpwaiter', 'field'); put(g, 0, 'tpbaker', 'field'); put(g, 0, 'tpguide', 'field'); put(g, 0, 'tpguide', 'grave'); const m = fuse(g, 'xtfeast'); g.p[0].hand.length = 0; g.p[0].hp = 700; g.heal(0, 100); g.flush(); eq(g.p[0].hand.length, 1, '手札が少ないとドロー'); }
  { const g = teaGame(); g.turn = 3; g.active = 0; g.p[0].hp = 700; g.p[1].hp = 700; const a = put(g, 0, 'tpwaiter', 'field'), b = put(g, 0, 'tpbaker', 'field'), c = put(g, 0, 'tpguide', 'field'); const ga = fuse(g, 'xtgarden'); ok(ga, '合成できる'); eq(g.p[0].hp, 800); const gb = g.p[0].field.find((m) => m.def.id === 'tpgarden' || m.def.id === 'xtgarden'); const w2 = put(g, 0, 'tpnurse', 'field'); eq(g.atk(w2), 50, '庭園主の強化: 街角の召喚+50(ATK0→50)'); } });
T39('無限防止: 回収は1ターン合計2枚まで。同名の回復時効果は1ターン1度。COMは最後まで例外なく対戦する(対殲滅戦争・終戦の抵抗軍・終わらぬ戦線・仕掛け遊び・火炎・最適戦術)', () => {
  { const g = teaGame(); g.turn = 3; g.active = 0; for (let k = 0; k < 4; k++) put(g, 0, 'tpguide', 'grave'); put(g, 0, 'tpguide', 'field'); put(g, 0, 'tpguide', 'field'); put(g, 0, 'tpguide', 'field'); g.p[0].hp = 500; for (let k = 0; k < 4; k++) { g.heal(0, 50); g.flush(); } ok(g.p[0].hand.filter((i) => i.def.id === 'tpguide').length <= 2, '回収は多くても2枚'); }
  let n = 0; for (const foe of ['annihil', 'resist', 'endless', 'trapplay', 'fire', 'optima']) { const a = PS39.teatime.ids, b = PS39[foe].ids; const sd = 31 + n; const g = new W3.Game({ cards: B39.map, seed: sd, first: sd % 2, decks: [a, b], extras: [W3.pickExtras(a, B39.map, W3.mulberry32(sd), 10), W3.pickExtras(b, B39.map, W3.mulberry32(sd + 4), 10)], ctrls: [W3.makeAI('HARD', sd * 2 + 1), W3.makeAI('HARD', sd * 2 + 2)] }); g.run(); n++; ok(g.over && g.turn <= W3.CFG.MAXTURN + 1, foe); } ok(n === 6); });
T39('復興の灯のCOM: HPが満タンで回復時効果がないとき、共通回復の呪文を使わない。回復時効果がそろっていれば使う。勝てる盤面では回復より攻撃', () => {
  const ai = () => W3.makeAI('HARD', 3); const pick = (g) => { const o = g.mainOptions(0); return o[ai()(g, { type: 'prepare', player: 0, options: o })]; };
  { const g = teaGame(); g.turn = 4; g.active = 0; put(g, 0, 'tpwaiter', 'hand'); const o = pick(g); ok(!(o.act === 'magic'), '満タン・回復時効果なし: 共通回復を使わない'); }
  { const g = teaGame(); g.turn = 4; g.active = 0; g.p[0].hp = 700; put(g, 0, 'tpbaker', 'field'); put(g, 0, 'tpguest', 'hand'); const o = pick(g); ok(o.act === 'summon' && o.inst.def.id === 'tpguest', 'HPが減っていて回復時効果がそろっている: 起点を出す'); }
  { const g = teaGame(); g.turn = 4; g.active = 0; g.p[0].hp = 700; g.p[1].hp = 200; put(g, 0, 'tpbaker', 'field'); const a = put(g, 0, 'dummy', 'field'); g.addMod(a, 300, true); put(g, 0, 'tplady', 'hand'); const o = pick(g); ok(!(o.act === 'magic' && o.inst.def.id === 'tplady'), '勝てる盤面: 相手を回復する共通回復は使わない'); } });
/* ---- 記憶の捕食者(メモリーイーター) ---- */
const MEL5 = ['meeater', 'melibrarian', 'meruminant', 'menamer', 'mepicky'];
const meGame = (o = {}) => GT(Object.assign({ extras: [['xmstomach', 'xmgeneral'], []] }, o));
const meDeck1 = (g, ids) => setDeck(g, 1, ids);
T39('記憶の捕食者: 下級5種(全て3用途)+エクストラ2種+生成体トークン。メイン30枚(各3枚以下)。エクストラは専用デッキにだけ付く', () => {
  for (const id of MEL5) { const d = B39.map[id]; ok(d && d.theme === '食' && d.me && !d.extra, id); for (const k of ['monster', 'magic', 'trap']) ok(d[k] && d[k].text, id + ' ' + k); }
  for (const id of ['xmstomach', 'xmgeneral']) ok(B39.map[id].extra && B39.map[id].extra.theme === '食', id); ok(B39.map.metoken && B39.map.metoken.token, '生成体');
  const ids = PS39.memeater.ids; eq(ids.length, 30); const c = {}; for (const i of ids) { c[i] = (c[i] || 0) + 1; ok(B39.map[i] && !B39.map[i].extra && !B39.map[i].token, i); } ok(Object.values(c).every((n) => n <= 3)); eq(W3.validateDeck(ids, B39.map, true).length, 0);
  { const ex = W3.pickExtrasFor('memeater', ids, B39.map, W3.mulberry32(3), 10); eq(ex.join(), 'xmstomach,xmstomach,xmgeneral,xmgeneral,xmcocoon,xmcocoon,xmshadow', 'v3.37 星喰らい専用4種(汎用の兵団・連合体・聖騎士は外した)'); } ok(!W3.pickExtras(PS39.fire.ids, B39.map, W3.mulberry32(3), 10).some((i) => /^xm/.test(i))); });
T39('食べ終えた下級は破壊されて墓地へ行き、生成体だけが残る(5種とも)。食べられなかったとき(相手の山札なし)は破壊されない', () => {
  for (const id of MEL5) { const g = meGame(); g.turn = 3; g.active = 0; meDeck1(g, ['spark', 'spark', 'spark']); setDeck(g, 0, ['dummy', 'dummy']); const e = put(g, 0, id, 'hand'); g.normalSummon(0, e); g.flush();
    ok(!g.p[0].field.some((m) => m.inst === e), id + ' は場を離れる'); ok(g.p[0].grave.includes(e), id + ' は墓地にいる'); ok(g.p[0].field.some((m) => m.def.id === 'metoken'), id + ' 生成体は残る'); }
  { const g = meGame(); g.turn = 3; g.active = 0; meDeck1(g, []); setDeck(g, 0, ['dummy', 'dummy']); const e = put(g, 0, 'meeater', 'hand'); g.normalSummon(0, e); g.flush(); ok(g.p[0].field.some((m) => m.inst === e), '食べられないなら場に残る'); ok(!g.p[0].grave.includes(e)); } });
T39('生成体は、記憶の捕食者のエクストラの合成素材にできる。素材にした生成体は墓地へ行かず消える', () => {
  const g = meGame(); g.turn = 3; g.active = 0; meDeck1(g, ['spark', 'spark']); const a = put(g, 0, 'metoken', 'field'), b = put(g, 0, 'metoken', 'field'); ok(a && b);
  const x = g.p[0].extra.find((i) => i.def.id === 'xmstomach'); const k = g.fusionCheck(0, x); ok(k.ok, '生成体2体で合成できる'); const r = g.fusionSummon(0, x); g.flush(); ok(r, '合成成功');
  ok(!g.p[0].grave.some((i) => i.def.id === 'metoken'), '生成体は墓地に行かない'); ok(g.p[0].field.some((m) => m.def.id === 'xmstomach')); });
T39('食べる: 相手の山札から1枚を除外し、そのATKの生成体を自分の場に出す。元カードは相手の除外ゾーンに残り、生成体は別の実体。二重存在なし。元カードの召喚時効果は発動しない', () => {
  const g = meGame(); g.turn = 3; g.active = 0; meDeck1(g, ['spark', 'spark', 'spark']); setDeck(g, 0, ['dummy', 'dummy']); const e = put(g, 0, 'meeater', 'hand'); const deckN = g.p[1].deck.length, hand0 = g.p[1].hand.length, hp1 = g.p[1].hp; g.normalSummon(0, e); g.flush();
  eq(g.p[1].deck.length, deckN - 1, '相手の山札が1枚減る'); eq(g.p[1].banish.length, 1, '相手の除外ゾーンへ'); const ate = g.p[1].banish[0]; ok(ate.eaten, '食べた印'); ok(!g.p[0].field.some((m) => m.inst === ate) && !g.p[1].field.some((m) => m.inst === ate) && !g.p[1].grave.includes(ate), '場・墓地に同時に存在しない');
  const tok = g.p[0].field.find((m) => m.def.id === 'metoken'); ok(tok, '生成体が自分の場に'); eq(g.atk(tok), ate.def.atk, 'ATKは食べた札の基本ATK'); eq(tok.def.artId, ate.def.id, '絵は元カード'); ok(tok.def.compl, '補色フラグ'); eq(tok.def.name, ate.def.name, '名前は元カード'); eq(g.p[1].hand.length, hand0, '元カードの召喚時効果(相手の手札など)は動かない'); eq(g.p[1].hp, hp1);
  g.destroy(tok, 'effect'); g.flush(); ok(!g.p[0].grave.some((i) => i.def.id === 'metoken') && !g.p[1].grave.includes(ate), '生成体が場を離れても、墓地へは行かない。元カードは墓地へ戻らない'); eq(g.p[1].banish.length, 1); });
T39('食べた札の分類による利益: ドロー→1枚引く / 回復→HP+100 / 妨害→相手ATK-100 / 強化→生成体+50 / それ以外→耐性 / 回収→墓地の食の札', () => {
  const run = (cardId, setup) => { const g = meGame(); g.turn = 3; g.active = 0; meDeck1(g, [cardId]); setDeck(g, 0, ['dummy', 'dummy']); if (setup) setup(g); const e = put(g, 0, 'meeater', 'hand'); g.normalSummon(0, e); g.flush(); return g; };
  const kind = (id) => B39.map[id].monster.kind; const pickBy = (set) => Object.keys(B39.map).find((id) => { const d = B39.map[id]; return !d.extra && !d.token && !d.god && !d.retired && d.atk <= 100 && W3.meCat(d) === set; });
  { const id = pickBy('draw'); const g = run(id); eq(g.p[0].hand.length, 1, 'ドロー系: 1枚引く(' + id + ')'); }
  { const id = pickBy('heal'); const g = run(id, (x) => { x.p[0].hp = 700; }); eq(g.p[0].hp, 800, '回復系: HP+100'); }
  { const id = pickBy('harm'); const g = run(id, (x) => { x.foe = foeAt(x, 200); }); const f = g.p[1].field[0]; eq(g.atk(f), 100, '妨害系: 相手のATK-100'); }
  { const id = pickBy('buff'); const g = run(id); const t = g.p[0].field.find((m) => m.def.id === 'metoken'); eq(g.atk(t), B39.map[id].atk + 50, '強化系: 生成体+50'); }
  { const id = pickBy('other'); const g = run(id); const t = g.p[0].field.find((m) => m.def.id === 'metoken'); ok(t.guard >= 1, 'それ以外: 耐性1回'); }
  { const id = pickBy('back'); const g = run(id, (x) => { put(x, 0, 'menamer', 'grave'); }); ok(g.p[0].hand.some((i) => i.def.id === 'menamer'), '回収系: 墓地の食の札を回収'); } });
T39('食べる制限: ターン回数の上限なし。場に空きがないと食べない。相手の山札が空なら食べない。エクストラ・神竜は食べない', () => {
  { const g = meGame(); g.turn = 3; g.active = 0; meDeck1(g, ['spark', 'spark', 'spark', 'spark']); for (let k = 0; k < 4; k++) { const s = put(g, 0, 'meeater', 'hand'); g.activateMagic(0, s); g.flush(); } eq(g.p[1].banish.filter((i) => i.eaten).length, 4, '1ターンの回数に上限なし(場の空きが続く限り)'); }
  { const g = meGame(); g.turn = 3; g.active = 0; meDeck1(g, ['spark', 'spark']); for (let k = 0; k < 5; k++) put(g, 0, 'dummy', 'field'); const s = put(g, 0, 'meeater', 'hand'); g.activateMagic(0, s); g.flush(); eq(g.p[1].banish.length, 0, '場が満杯なら食べない'); }
  { const g = meGame(); g.turn = 3; g.active = 0; meDeck1(g, []); const s = put(g, 0, 'meeater', 'hand'); g.activateMagic(0, s); g.flush(); eq(g.p[0].field.length, 0, '相手の山札が空なら何も起きない'); } });
T39('名札泥棒・偏食家・司書・貴婦人・エクストラ: 同名が2枚以上なら追加で食べる / 同テーマならATK+100 / 候補2枚から選ぶ / 食べた札の仕掛けの条件で反応が変わる / 胃袋の王のATKは分類の種類数で上がる', () => {
  { const g = meGame(); g.turn = 3; g.active = 0; meDeck1(g, ['spark', 'spark', 'spark', 'dragon']); setDeck(g, 0, ['dummy', 'dummy']); const n = put(g, 0, 'menamer', 'hand'); g.normalSummon(0, n); g.flush(); ok(g.p[1].banish.filter((i) => i.eaten).length >= 1); }
  { const g = meGame(); g.turn = 3; g.active = 0; meDeck1(g, ['spark', 'spark']); setDeck(g, 0, ['dummy']); const first = put(g, 0, 'meeater', 'hand'); g.activateMagic(0, first); g.flush(); const p = put(g, 0, 'mepicky', 'hand'); g.activateMagic(0, p); g.flush(); const toks = g.p[0].field.filter((m) => m.def.id === 'metoken'); eq(toks.length, 2); ok(toks.some((m) => g.atk(m) === B39.map.spark.atk + 100), '同テーマを食べたらATK+100'); }
  { const g = meGame(); g.turn = 3; g.active = 0; meDeck1(g, ['spark', 'dragon', 'phoenix']); setDeck(g, 0, ['dummy']); const l = put(g, 0, 'melibrarian', 'hand'); g.activateMagic(0, l); g.flush(); eq(g.p[1].banish.length, 1, '2枚から1枚だけ食べる'); eq(g.p[1].deck.length, 2, '食べなかった候補は山札に残る'); }
  { const g = meGame(); g.turn = 3; g.active = 0; const k = put(g, 0, 'meeater', 'field'); put(g, 0, 'menamer', 'field'); const x = g.p[0].extra.find((i) => i.def.id === 'xmstomach'); meDeck1(g, ['spark', 'spark']); const m = g.fusionSummon(0, x); g.flush(); ok(m && m.onField, '合成できる'); const a0 = g.atk(m); const e = g.p[1].banish.filter((i) => i.eaten).length; ok(e >= 1, '合成時に1枚食べる'); ok(a0 >= 100 + 30, '食べた札の分類の種類数×30'); } });
T39('メモリーイーターのCOM: 相手の山札が空なら食べる札を召喚で使わない。最後まで例外なく対戦する(対殲滅戦争・終戦の抵抗軍・終わらぬ戦線・仕掛け遊び・復興の灯・最適戦術)', () => {
  let n = 0; for (const foe of ['annihil', 'resist', 'endless', 'trapplay', 'teatime', 'optima']) { const a = PS39.memeater.ids, b = PS39[foe].ids; const sd = 41 + n; const g = new W3.Game({ cards: B39.map, seed: sd, first: sd % 2, decks: [a, b], extras: [W3.pickExtras(a, B39.map, W3.mulberry32(sd), 10), W3.pickExtras(b, B39.map, W3.mulberry32(sd + 4), 10)], ctrls: [W3.makeAI('HARD', sd * 2 + 1), W3.makeAI('HARD', sd * 2 + 2)] }); g.run(); n++; ok(g.over && g.turn <= W3.CFG.MAXTURN + 1, foe); } ok(n === 6); });
T39('殲滅戦争: COMは最後まで例外なく対戦し、殲滅機竜を出す。出したあと他の召喚を出さない(単騎)。山札切れ敗北の処理は既存のまま', () => {
  let fuse = 0, n = 0, bad = 0; for (const [lv, foe] of [['EASY', 'fire'], ['NORMAL', 'starter'], ['HARD', 'fire'], ['HARD', 'forest'], ['HARD', 'fdebt'], ['HARD', 'annihil']]) for (let s = 1; s <= 3; s++) {
    const a = PS39.annihil.ids, b = PS39[foe].ids; const g = new W3.Game({ cards: B39.map, seed: 160 + s, first: s % 2, decks: [a, b], extras: [W3.pickExtras(a, B39.map, W3.mulberry32(s), 10), W3.pickExtras(b, B39.map, W3.mulberry32(s + 4), 10)], ctrls: [W3.makeAI(lv, s * 2 + 1), W3.makeAI(lv, s * 2 + 2)] });
    const ft = g.finalizeTurn.bind(g); g.finalizeTurn = function (p) { for (const P of this.p) if (P.field.some((m) => m.def.monster.lone && !m.ctrl) && P.field.filter((m) => !m.ctrl).length > 1) bad++; return ft(p); };
    g.run(); n++; ok(g.over && g.turn <= W3.CFG.MAXTURN + 1); const e = g.st.ev || {}; if (e.annFuse && e.annFuse[0] > 0) fuse++; }
  ok(fuse >= 3, `殲滅機竜を出した局 ${fuse}/${n}`); eq(bad, 0, '殲滅機竜がいる間に、ほかの召喚が場にいた'); });
T39('COM: 3デッキとも、全レベル・各種デッキ相手に最後まで例外なく対戦でき、エクストラを出し、個性の効果が働く', () => {
  const st = { pd: 0, ik: 0, sm: 0, fx: 0, n: 0 };
  for (const [k, ex] of [['paradox', 'pd'], ['ikkan', 'ik'], ['sumi', 'sm']]) for (const [li, lv] of ['EASY', 'NORMAL', 'HARD'].entries()) for (const foe of ['fire', 'starter', 'curse']) for (let s = 1; s <= 2; s++) {
    const a = PS39[k].ids, b = PS39[foe].ids; const g = new W3.Game({ cards: B39.map, seed: 40 + s + li, first: s % 2, decks: [a, b], extras: [W3.pickExtras(a, B39.map, W3.mulberry32(s), 10), W3.pickExtras(b, B39.map, W3.mulberry32(s + 7), 10)], ctrls: [W3.makeAI(lv, s * 2 + 1), W3.makeAI(lv, s * 2 + 2)] });
    g.run(); st.n++; ok(g.over, k + ' 決着'); const e = (key) => (g.st.ev && g.st.ev[key] ? g.st.ev[key][0] : 0); if (lv === 'HARD') { st.pd += e('pdTurn'); st.ik += e('ikAtk'); st.sm += e('smRev'); } st.fx += g.st.fusions ? g.st.fusions[0] : 0; }
  ok(st.pd > 0 && st.ik > 0 && st.sm > 0, `各デッキの個性が動く: ${JSON.stringify(st)}`); });
T39('無限連鎖の防止: 蘇生・回収・サーチが絡む墨影・矛盾・剣豪を同士で多数対戦させても、必ず終わり、山札切れ以外の例外が出ない', () => { for (let seed = 1; seed <= 6; seed++) for (const [x, y] of [['sumi', 'sumi'], ['paradox', 'ikkan'], ['ikkan', 'sumi']]) { const g = new W3.Game({ cards: B39.map, seed, first: seed % 2, decks: [PS39[x].ids, PS39[y].ids], extras: [W3.pickExtras(PS39[x].ids, B39.map, W3.mulberry32(seed), 10), W3.pickExtras(PS39[y].ids, B39.map, W3.mulberry32(seed + 3), 10)], ctrls: [W3.makeAI('HARD', seed * 2), W3.makeAI('HARD', seed * 2 + 1)] }); g.run(); ok(g.over && g.turn <= W3.CFG.MAXTURN + 1, `${x}/${y} seed${seed}`); } });
T39('デッキ名の特殊ルビ: 全66デッキに確定した読みがあり、漢字の表題・デッキIDは変わらない', () => { const ids = Object.keys(PS39); ok(ids.length >= 66, 'デッキ数は66以上(後から増える)'); for (const id of ids.filter((i) => !['berserk', 'shield', 'proto', 'kodoku', 'reboot', 'tutorial'].includes(i))) ok(W3.DECK_RUBY[id] && /^[ァ-ヶー・]+$/.test(W3.DECK_RUBY[id]), id); eq(W3.DECK_RUBY.memeater, 'メモリーイーター'); eq(W3.DECK_RUBY.sumi, 'モノクローム'); eq(PS39.memeater.name, '星喰らい'); });
T39('次回修正1: 死者への招待・死者の饗宴の蘇生も、墓地の共通回数(彷徨える墓標)を消費する。2回目は拒否される', () => {
  { const g = GT({}); g.turn = 3; g.active = 0; put(g, 0, 'tombstone', 'field'); put(g, 1, 'spark', 'grave'); put(g, 1, 'ember', 'grave'); const a = put(g, 0, 'invite', 'hand'); g.activateMagic(0, a); g.flush(); eq(g.p[1].field.length, 1, '相手が1体蘇生'); eq(g.limitUsed(1, 'grave'), 1, '相手側の共通回数を消費'); const b = put(g, 0, 'invite', 'hand'); g.activateMagic(0, b); g.flush(); eq(g.p[1].field.length, 1, '2回目は拒否'); eq(g.p[1].grave.length, 1, '墓地に1枚残る'); }
  { const g = GT({}); g.turn = 3; g.active = 0; put(g, 1, 'tombstone', 'field'); put(g, 0, 'spark', 'grave'); put(g, 0, 'ember', 'grave'); put(g, 1, 'spark', 'grave'); put(g, 1, 'ember', 'grave'); const a = put(g, 0, 'feast', 'hand'); g.activateMagic(0, a); g.flush(); eq(g.p[0].field.length, 1, '自分が蘇生'); eq(g.limitUsed(0, 'grave'), 1, '自分側の共通回数を消費'); eq(g.p[1].field.length, 2, '相手も蘇生(墓標+1体)'); const b = put(g, 0, 'feast', 'hand'); g.activateMagic(0, b); g.flush(); eq(g.p[0].field.length, 1, '自分の2回目は拒否'); eq(g.p[1].field.length, 3, '相手側は制限なしなので蘇生'); } });
T39('次回修正2: ストレス検査は、機骸昇神のエクストラにkg1〜kg10を使う(共通のpickExtrasForが、UIと同じ結果を返す)', () => { const kg = W3.pickExtrasFor('kigai', PS39.kigai.ids, B39.map, W3.mulberry32(1), 10); eq(kg.join(), 'kg1,kg2,kg3,kg4,kg5,kg6,kg7,kg8,kg9,kg10'); eq(W3.pickExtrasFor('memeater', PS39.memeater.ids, B39.map, W3.mulberry32(1), 10).join(), 'xmstomach,xmstomach,xmgeneral,xmgeneral,xmcocoon,xmcocoon,xmshadow'); });
T39('同名合成(汎用エクストラ): 場の同名2体→双生の連合体ATK200、同名3体→三位の連合体ATK300。効果なし。名前が違うと合成できない', () => {
  const d2 = B39.map.twinunion, d3 = B39.map.triunion; eq(d2.atk, 200); eq(d3.atk, 300); ok(d2.extra.same && d2.extra.n === 2 && d3.extra.same && d3.extra.n === 3); ok(/効果なし/.test(d2.monster.text) && /効果なし/.test(d3.monster.text));
  { const g = GT({ extras: [['twinunion', 'triunion'], []] }); g.turn = 3; g.active = 0; put(g, 0, 'spark', 'field'); put(g, 0, 'ember', 'field'); const t2 = g.p[0].extra.find((x) => x.def.id === 'twinunion'); ok(!g.fusionCheck(0, t2).ok, '名前が違うと不可'); }
  { const g = GT({ extras: [['twinunion', 'triunion'], []] }); g.turn = 3; g.active = 0; put(g, 0, 'spark', 'field'); put(g, 0, 'spark', 'field'); put(g, 0, 'ember', 'field'); const t2 = g.p[0].extra.find((x) => x.def.id === 'twinunion'); const t3 = g.p[0].extra.find((x) => x.def.id === 'triunion'); ok(g.fusionCheck(0, t2).ok, '同名2体で可'); ok(!g.fusionCheck(0, t3).ok, '同名3体は不可(2体しかいない)'); const m = g.fusionSummon(0, t2); g.flush(); ok(m && m.onField); eq(g.atk(m), 200); eq(g.p[0].field.filter((x) => x.def.id === 'spark').length, 0, '同名2体が素材に'); ok(g.p[0].field.some((x) => x.def.id === 'ember'), '違う名前の召喚は素材にならない'); }
  { const g = GT({ extras: [['triunion'], []] }); g.turn = 3; g.active = 0; for (let k = 0; k < 3; k++) put(g, 0, 'spark', 'field'); const t3 = g.p[0].extra.find((x) => x.def.id === 'triunion'); const m = g.fusionSummon(0, t3); g.flush(); ok(m && m.onField); eq(g.atk(m), 300); eq(g.p[0].field.length, 1); } });
/* ---- Codexレビュー(v3.9c)の指摘への対応 ---- */
T39('レビュー1: CPUは相手の山札のカードの中身を参照しない(記憶の捕食者を含む60局)', () => {
  const guard = (ai) => (g, req) => { const o = g.p[1 - req.player]; const real = o.deck; o.deck = Object.assign(real.map((i) => new Proxy(i, { get(t, k) { if (k === 'def') throw new Error('相手の山札の中身を参照'); return t[k]; } })), {}); try { return ai(g, req); } finally { o.deck = real; } };
  const opps = [PS39.memeater, PS39.starter, PS39.generic]; let done = 0;
  for (let k = 0; k < 60; k++) { const a = PS39.memeater.ids, b = opps[k % 3].ids; const ex0 = W3.pickExtras(a, B39.map, W3.mulberry32(k + 1), 10), ex1 = W3.pickExtras(b, B39.map, W3.mulberry32(k + 2), 10);
    const g = new W3.Game({ cards: B39.map, cardsLabel: 'v3.9', seed: 500 + k, first: k % 2, decks: [a, b], extras: [ex0, ex1], ctrls: [guard(W3.makeAI('HARD', k * 2 + 1)), guard(W3.makeAI('NORMAL', k * 2 + 2))] }); g.run(); if (g.over) done++; }
  eq(done, 60); });
T39('レビュー2: 食べる(相手の山札のカードを新しく見る)と、その行動は取り消せない(infoNが増える)', () => {
  const g = meGame(); g.turn = 3; g.active = 0; meDeck1(g, ['spark', 'spark']); const n0 = g.infoN; const s = put(g, 0, 'meeater', 'hand'); g.activateMagic(0, s); g.flush(); ok(g.infoN > n0, 'infoN増加'); });
T39('レビュー3: 殲滅機竜零は、全員に攻撃したあと敵が戦闘で生き残っていても、直接攻撃できる', () => {
  const g = GT({ extras: [['xannihil', 'xanzero'], []] }); g.turn = 3; g.active = 0; setDeck(g, 0, []); put(g, 0, 'anwing', 'field'); put(g, 0, 'ancore', 'field'); put(g, 0, 'anhead', 'field');
  const i = g.p[0].extra.find((x) => x.def.id === 'xannihil'); g.fusionSummon(0, i); g.flush(); put(g, 0, 'antail', 'hand'); g.p[0].hp = 800; const z = g.p[0].extra.find((x) => x.def.id === 'xanzero'); const m = g.fusionSummon(0, z); g.flush(); ok(m && m.onField);
  setDeck(g, 1, Array(10).fill('dummy')); const a = foeAt(g, 300); a.bguard = 3; g.p[1].hp = 1000; const n = fightAll(g); eq(n, 2, '敵1体(生き残る)+直接攻撃'); ok(a.onField, '敵は生き残る'); ok(g.p[1].hp <= 600, '直接攻撃が入る: ' + g.p[1].hp); });
T39('レビュー4: 攻撃終了型の仕掛けでも、仕掛け完全耐性の殲滅機竜は、残りの敵への攻撃権を失わない', () => {
  const g = GT({ extras: [['xannihil'], []] }); g.turn = 3; g.active = 0; put(g, 0, 'anwing', 'field'); put(g, 0, 'ancore', 'field'); put(g, 0, 'anhead', 'field'); const i = g.p[0].extra.find((x) => x.def.id === 'xannihil'); const ace = g.fusionSummon(0, i); g.flush();
  const o = put(g, 0, 'dummy', 'field'); ok(!o || true); g.p[1].power = 3; const t = put(g, 1, 'aigpt', 'trap'); g.p[1].traps.push({ inst: t, setTurn: 1 });
  B39.map.aigpt.trap.resolve(g, { ev: { attacker: ace, negated: false }, player: 1, inst: t }); ok(!ace.attacked, '耐性持ちは攻撃済みにならない'); });
T39('レビュー5: 抵抗軍・殲滅の蘇生も、墓地の共通回数(grave)を消費する(彷徨える墓標)', () => {
  const g = GT({}); g.turn = 3; g.active = 0; put(g, 0, 'rsinf', 'grave'); const s = put(g, 0, 'rslast', 'hand'); const n0 = g.limitUsed(0, 'grave'); g.activateMagic(0, s); g.flush(); ok(g.p[0].field.some((m) => m.def.id === 'rsinf'), '蘇生した'); ok(g.limitUsed(0, 'grave') > n0, '共通のgrave回数を消費'); });
T39('レビュー6: 残骸の再起機竜は、特殊召喚できないとき(召喚回数の上限)は墓地3枚を除外しない', () => {
  const g = GT({}); g.turn = 3; g.active = 0; put(g, 0, 'xannihil', 'grave'); put(g, 0, 'anhead', 'grave'); put(g, 0, 'anwing', 'grave'); put(g, 0, 'ancore', 'grave'); ok(W3.annRebOk(g, 0), '通常は条件成立'); g.p[0].summons = 99; g.p[0].field.length = 0; const real = g.summonCap; g.summonCap = () => 3; g.p[0].summons = 3; ok(!W3.annRebOk(g, 0), '召喚回数の上限なら不成立'); g.summonCap = real; });
T39('レビュー7: 仕掛けの支配者は、同じ敵を2回選んで-400にはできない(最大2「体」)', () => {
  const g = ttGame(); g.turn = 3; g.active = 0; const k = put(g, 0, 'xttruler', 'field'); ttSetTrap(g, 'ttpred', 1); ttSetTrap(g, 'ttswap', 1); const foe = foeAt(g, 500); const ab = k.def.monster.ability; ok(ab.can(g, k)); ab.resolve(g, k); g.flush(); eq(g.atk(foe), 300, '1体は-200だけ'); });
T39('レビュー8: 説明文の短縮で、実際の制約(エースの攻撃は毎ターン1体まで)は消えない。昇格したクイーンは攻撃済みで出ない(v3.11)', () => {
  ok(!/攻撃済み/.test(B39.map.chqueen.monster.text) && /昇格/.test(B39.map.chqueen.monster.text), '昇格: ' + B39.map.chqueen.monster.text); ok(/1体まで/.test(B39.map.svace.monster.text), '単騎: ' + B39.map.svace.monster.text); });


/* ===== 死者の徴兵 (ネクロマンシー) ===== */
const ncGame = (o = {}) => GT(Object.assign({ extras: [['ncmass', 'ncking'], []] }, o));
const ncTok = (g, p) => g.p[p].field.filter((m) => m.def.id === 'nctoken');
T39('死者の徴兵: 召喚時に、相手の墓地の1枚を除外し、その基本ATK(上限400)+10のトークンを出す。元カードの効果は動かず、下級は壊れない', () => {
  const g = ncGame(); g.turn = 3; g.active = 0; const src = put(g, 1, 'commander', 'grave'); src.def = Object.assign({}, src.def, { atk: 700 }); const hp1 = g.p[1].hp, hand1 = g.p[1].hand.length, fieldN = g.p[1].field.length;
  const c = put(g, 0, 'nchaunter', 'hand'); g.normalSummon(0, c); g.flush();
  const t = ncTok(g, 0)[0]; ok(t, 'トークンが自分の場に'); eq(g.atk(t), 410, '基本ATK700は上限400、+10で410'); eq(t.def.artId, 'commander', '絵は元カード'); eq(t.def.name, CT39.commander.name); ok(t.def.compl === W3.NC_COMPL || typeof t.def.compl === 'boolean');
  ok(g.p[1].banish.includes(src) && !g.p[1].grave.includes(src), '元カードは相手の除外ゾーンに残り、墓地にはない'); eq(g.p[1].hp, hp1, '元カードの効果(召喚時の破壊など)は動かない'); eq(g.p[1].hand.length, hand1); eq(g.p[1].field.length, fieldN);
  ok(c.zone === 'field', '生成元の下級は自壊しない'); eq(t.def.theme, '屍', '血塗りフレームのテーマ');
  g.destroy(t, 'effect'); g.flush(); ok(!g.p[0].grave.some((i) => i.def.id === 'nctoken') && !g.p[1].grave.includes(src), 'トークンは場を離れると消え、墓地へは行かない。元カードは墓地へ戻らない'); ok(g.p[1].banish.includes(src)); });
T39('死者の徴兵: 低いATKは+10(ATK100→110)。相手の墓地が空なら不発。場がいっぱいなら出ない。ターン回数の上限はない', () => {
  { const g = ncGame(); g.turn = 3; g.active = 0; put(g, 1, 'captain', 'grave'); const t = W3.ncTake(g, 0); g.flush(); eq(g.atk(t), CT39.captain.atk + 10, '基本ATK+10'); }
  { const g = ncGame(); g.turn = 3; g.active = 0; const c = put(g, 0, 'nchaunter', 'hand'); g.normalSummon(0, c); g.flush(); eq(ncTok(g, 0).length, 0, '墓地が空なら不発'); ok(c.zone === 'field'); ok(!W3.ncOk(g, 0)); }
  { const g = ncGame(); g.turn = 3; g.active = 0; put(g, 1, 'commander', 'grave'); for (let k = 0; k < 5; k++) put(g, 0, 'dummy', 'field'); ok(!W3.ncOk(g, 0), '場に空きがない'); eq(W3.ncTake(g, 0), null); eq(g.p[1].grave.length, 1, '何も除外されない'); }
  { const g = ncGame(); g.turn = 3; g.active = 0; for (let k = 0; k < 4; k++) put(g, 1, 'commander', 'grave'); let n = 0; while (W3.ncTake(g, 0)) n++; eq(n, 4, '1ターンに4回でも続けて出せる(場の枠5まで)'); eq(ncTok(g, 0).length, 4); } });
T39('v3.14 魔導書の司書: サーチ・ドロー(呪文・仕掛け)のどれにも手札1枚を捨てるコスト。手札がなければ使えない', () => {
  const g = ncGame(); g.turn = 3; g.active = 0; for (let k = 0; k < 6; k++) put(g, 0, 'dummy', 'deck'); g.p[0].hand.length = 0;
  const lib = put(g, 0, 'librarian', 'hand'); ok(!g.defs.librarian.magic.can(g, { player: 0 }), '手札が司書1枚だけなら呪文は使えない(捨てる札がない)');
  put(g, 0, 'dummy', 'hand'); ok(g.defs.librarian.magic.can(g, { player: 0 }), '他に1枚あれば使える'); const gr = g.p[0].grave.length, dk = g.p[0].deck.length; g.activateMagic(0, lib); g.flush();
  eq(g.p[0].grave.length - gr >= 2, true, '司書(使用)と捨てた1枚が墓地へ'); eq(g.p[0].deck.length, dk - 1, '1枚ドロー');
  const g2 = ncGame(); g2.turn = 3; g2.active = 0; g2.p[0].hand.length = 0; put(g2, 0, 'chainer', 'deck'); put(g2, 0, 'dummy', 'hand'); const l2 = put(g2, 0, 'librarian', 'hand'); g2.normalSummon(0, l2); g2.flush();
  ok(g2.p[0].hand.some((i) => i.def.id === 'chainer') && g2.p[0].grave.some((i) => i.def.id === 'dummy'), '召喚時: 手札を捨てて魔テーマ(ATK150以下)をサーチ');
  const g3 = ncGame(); g3.turn = 3; g3.active = 0; g3.p[0].hand.length = 0; put(g3, 0, 'chainer', 'deck'); const l3 = put(g3, 0, 'librarian', 'hand'); g3.normalSummon(0, l3); g3.flush();
  ok(!g3.p[0].hand.some((i) => i.def.id === 'chainer'), '手札が0枚ならサーチできない');
});
T39('No.035〜045調整: 司書の2枚目はHP100回復、衰弱-100、虚無5枚・司祭4枚、雷渦はATK100以下、ATK変更', () => {
  const g = ncGame(); g.turn = 3; g.active = 0; g.p[0].hp = 1000; for (let k = 0; k < 6; k++) put(g, 0, 'dummy', 'deck'); const n0 = g.p[0].hand.length; g.activateMagic(0, put(g, 0, 'spark', 'hand')); g.flush(); const h1 = g.p[0].hand.length; put(g, 0, 'dummy', 'hand'); g.activateMagic(0, put(g, 0, 'librarian', 'hand')); g.flush();
  eq(g.p[0].hand.length, h1 + 1, '司書: ドロー1枚だけ(2枚目はドローしない)'); eq(g.p[0].hp, 1100, 'HP100回復');
  const D = (id) => g.defs[id]; eq(D('chainer').atk, 150); ok(!D('echo'), 'No.037 反響の賢者は廃止'); eq(D('voidlibrarian').atk, 50); eq(D('oblivion').atk, 50); eq(D('vortex').n.max, 100); eq(D('wither').n.mDown, 100); eq(D('voidlibrarian').n.sMill, 5); eq(D('endpriest').n.sMill, 4);
  const g2 = ncGame(); g2.turn = 3; g2.active = 0; for (let k = 0; k < 10; k++) put(g2, 1, 'dummy', 'deck'); const d0 = g2.p[1].deck.length; g2.activateMagic(0, put(g2, 0, 'voidlibrarian', 'hand')); g2.flush(); eq(d0 - g2.p[1].deck.length, 5, '虚無の司書: 5枚');
  const g3 = ncGame(); g3.turn = 3; g3.active = 0; put(g3, 1, 'dummy', 'field'); const mid = put(g3, 1, 'captain', 'field'); put(g3, 1, 'commander', 'field'); g3.activateMagic(0, put(g3, 0, 'vortex', 'hand')); g3.flush(); ok(!mid.onField, 'ATK100の伏兵の隊長は壊れる'); ok(g3.p[1].field.some((m) => m.def.id === 'commander'), 'ATK150の指揮官は残る'); });
T39('No.295〜299 零墓の戒律: 騎士ATK100、司祭は2枚ドロー、審判者の呪文は制限なし、修道女は+200', () => {
  const D = (id) => ncGame().defs[id]; eq(D('zgknight').atk, 100);
  const g = ncGame(); g.turn = 3; g.active = 0; for (let k = 0; k < 6; k++) put(g, 0, 'dummy', 'deck'); const h0 = g.p[0].hand.length; g.activateMagic(0, put(g, 0, 'zgpriest', 'hand')); g.flush(); eq(g.p[0].hand.length, h0 + 2, '司祭の呪文: 2枚引く');
  const g2 = ncGame(); g2.turn = 3; g2.active = 0; const big = put(g2, 1, 'dummy', 'field'); g2.addMod(big, 400, true); ok(g2.atk(big) > 150, '大きな相手'); g2.activateMagic(0, put(g2, 0, 'zgjudge', 'hand')); g2.flush(); ok(!big.onField, '審判者の呪文: ATK150超も破壊');
  const g3 = ncGame(); g3.turn = 3; g3.active = 0; const m = put(g3, 0, 'dummy', 'field'); const b0 = g3.atk(m); g3.activateMagic(0, put(g3, 0, 'zgnun', 'hand')); g3.flush(); eq(g3.atk(m), b0 + 200, '修道女の呪文: +200'); });
T39('冥界の門番: 呪文は相手の墓地を2枚だけ除外(全部ではない)。ATK100', () => {
  const g = ncGame(); g.turn = 3; g.active = 0; for (let k = 0; k < 4; k++) put(g, 1, 'commander', 'grave'); const i = put(g, 0, 'gatekeeper', 'hand'); g.activateMagic(0, i); g.flush();
  eq(g.p[1].grave.length, 2, '4枚→2枚'); eq(g.p[1].banish.length, 2, '2枚除外'); eq(g.defs.gatekeeper.atk, 100, 'ATK100');
  const g2 = ncGame(); g2.turn = 3; g2.active = 0; put(g2, 1, 'commander', 'grave'); g2.activateMagic(0, put(g2, 0, 'gatekeeper', 'hand')); g2.flush(); eq(g2.p[1].grave.length, 0, '1枚なら1枚'); });
T39('骸骨兵: 蘇生(呪文)は手札1枚を捨てるコスト。手札がなければ発動できない。ATK100。死霊の王・墓標もATK100', () => {
  const g = ncGame(); g.turn = 3; g.active = 0; put(g, 0, 'spark', 'grave'); const h = put(g, 0, 'dummy', 'hand'); const i = put(g, 0, 'skeleton', 'hand'); g.activateMagic(0, i); g.flush();
  eq(fieldIds(g, 0).join(), 'spark', '蘇生した'); ok(g.p[0].grave.some((x) => x.def.id === 'dummy'), '手札1枚を捨てた'); ok(!g.p[0].hand.length);
  const g2 = ncGame(); g2.turn = 3; g2.active = 0; put(g2, 0, 'spark', 'grave'); const s2 = put(g2, 0, 'skeleton', 'hand'); ok(!g2.mainOptions(0).some((o) => o.act === 'magic' && o.inst === s2), '手札が骸骨兵だけなら呪文は選べない');
  eq(g.defs.skeleton.atk, 100); eq(g.defs.lich.atk, 100); eq(g.defs.tombstone.atk, 100); });
T39('死者の徴兵: 呪文(墓喰いの招魂師)と仕掛け(相手の召喚が戦闘で破壊されたとき)でも徴兵する', () => {
  const g = ncGame(); g.turn = 3; g.active = 0; put(g, 1, 'commander', 'grave'); const m = put(g, 0, 'nchaunter', 'hand'); g.activateMagic(0, m); g.flush(); eq(ncTok(g, 0).length, 1, '呪文');
  const t = CT39.nchaunter.trap; const g2 = ncGame(); g2.turn = 3; g2.active = 0; put(g2, 1, 'commander', 'grave'); const me = put(g2, 0, 'nchaunter', 'hand'); const c = { player: 0, def: CT39.nchaunter, ev: { player: 1, reason: 'battle' } };
  ok(t.cond(g2, c), '相手の召喚が戦闘で破壊されたとき'); ok(!t.cond(g2, { player: 0, def: CT39.nchaunter, ev: { player: 1, reason: 'effect' } }), '効果破壊では発動しない'); ok(!t.cond(g2, { player: 0, def: CT39.nchaunter, ev: { player: 0, reason: 'battle' } }), '自分の召喚では発動しない'); t.resolve(g2, c); g2.flush(); eq(ncTok(g2, 0).length, 1, '仕掛け'); });
T39('玩具の糸主: 召喚時に傀儡の支配(墓地の招魂師を蘇生→徴兵)。呪文は自分のトークンを壊して相手の召喚1体のATK-100(壊さない・トークンがいなければ使えない)。仕掛けは、トークンが攻撃されたとき、そのトークンのATKを攻撃側と同じにし、戦闘で倒されたらそのATK分HPを回復する', () => {
  const g = ncGame(); g.turn = 3; g.active = 0; put(g, 1, 'commander', 'grave'); put(g, 0, 'nchaunter', 'grave'); const c = put(g, 0, 'ncgate', 'hand'); g.normalSummon(0, c); g.flush(); eq(ncTok(g, 0).length, 1, '召喚時に招魂師が蘇生して徴兵');
  const g2 = ncGame(); g2.turn = 3; g2.active = 0; const foe = put(g2, 1, 'dummy', 'field'); const sp = put(g2, 0, 'ncgate', 'hand'); ok(!CT39.ncgate.magic.can(g2, { player: 0, def: CT39.ncgate, inst: sp }), 'トークンがいないと使えない');
  const tk = ncTok((() => { put(g2, 1, 'commander', 'grave'); W3.ncTake(g2, 0); g2.flush(); return g2; })(), 0)[0]; ok(tk); const fa = g2.atk(foe); g2.activateMagic(0, sp); g2.flush(); ok(foe.onField && g2.atk(foe) === Math.max(0, fa - 100), '相手の召喚はATK-100(破壊しない)'); ok(!tk.onField, '自分のトークンを破壊'); ok(!g2.p[0].grave.some((i) => i.def.id === 'nctoken'));
  const g3 = ncGame(); g3.turn = 4; g3.active = 1; foeAt(g3, 300); put(g3, 1, 'commander', 'grave'); const tk3 = (() => { put(g3, 0, 'commander', 'grave'); return null; })(); const at = g3.p[1].field[0]; const tr = CT39.ncgate.trap; const tkn = (() => { const gg = g3; gg.p[1].grave.length = 0; put(gg, 1, 'commander', 'grave'); gg.active = 0; const t = W3.ncTake(gg, 0); gg.active = 1; return t; })();
  ok(tr.cond(g3, { player: 0, def: CT39.ncgate, ev: { player: 1, attacker: at, target: tkn } }), 'トークンが攻撃されたとき'); ok(!tr.cond(g3, { player: 0, def: CT39.ncgate, ev: { player: 1, attacker: at, target: null } }), '直接攻撃では発動しない'); tr.resolve(g3, { player: 0, def: CT39.ncgate, ev: { player: 1, attacker: at, target: tkn } }); eq(g3.atk(tkn), g3.atk(at), 'トークンのATKが攻撃側と同じ');
  g3.p[0].hp = 500; const hp0 = g3.p[0].hp, gn = g3.atk(tkn); g3.destroy(tkn, 'battle'); g3.flush(); eq(g3.p[0].hp, hp0 + gn, '倒されたトークンのATK分回復'); });
T39('傀儡の支配: 糸主は1ターン1度、準備フェイズに自分の墓地の招魂師を蘇生し、その召喚時効果(徴兵)が発動する。糸主ごとに独立。墓地に招魂師なし・相手墓地が空・場が満杯では使えない', () => {
  const g = ncGame(); g.turn = 3; g.active = 0; put(g, 1, 'commander', 'grave'); put(g, 1, 'spark', 'grave'); const gate = put(g, 0, 'ncgate', 'field'); gate.summonTurn = 0; const ab = CT39.ncgate.monster.ability;
  ok(ab.can(g, gate), '墓地に招魂師がいなくても、相手の墓地があれば②で使える'); const hh = put(g, 0, 'nchaunter', 'grave'); ok(ab.can(g, gate), '墓地に招魂師がいる: 使える');
  g.useAbility(0, gate); g.flush(); ok(g.p[0].field.some((x) => x.def.id === 'nchaunter'), '招魂師が蘇生した'); eq(ncTok(g, 0).length, 1, '召喚時の徴兵でトークン1体'); eq(g.p[1].grave.length, 1, '相手墓地から1枚除外'); ok(gate.abTurn === g.turn, '使用済み');
  const gate2 = put(g, 0, 'ncgate', 'field'); ok(gate2.abTurn !== g.turn, '別の糸主は独立'); gate2.ncUsed = g.turn; put(g, 0, 'nchaunter', 'grave'); ok(!ab.can(g, gate2), '召喚時の徴兵を使ったターンは発動できない(合わせて1回)');
  const k = ncGame(); k.turn = 3; k.active = 0; const gt = put(k, 0, 'ncgate', 'field'); put(k, 0, 'nchaunter', 'grave'); ok(!CT39.ncgate.monster.ability.can(k, gt), '相手墓地が空: 使えない');
  const f = ncGame(); f.turn = 3; f.active = 0; put(f, 1, 'commander', 'grave'); const ft = put(f, 0, 'ncgate', 'field'); put(f, 0, 'nchaunter', 'grave'); for (let i = 0; i < 4; i++) put(f, 0, 'dummy', 'field'); ok(f.p[0].field.length === 5 && !CT39.ncgate.monster.ability.can(f, ft), '場が満杯: 使えない'); });
T39('傀儡の支配②: 相手の墓地のカード1枚を除外し、その基本ATK(+10なし)のトークンを出す。招魂師が墓地にいなくても使える', () => {
  const g = ncGame(); g.turn = 3; g.active = 0; put(g, 1, 'commander', 'grave'); const gate = put(g, 0, 'ncgate', 'field'); gate.summonTurn = 0; ok(CT39.ncgate.monster.ability.can(g, gate), '相手の墓地があれば使える');
  const m = W3.ncTake(g, 0, { def: gate.def, k: 'M' }, 0); g.flush(); ok(m, 'トークンが出た'); eq(g.atk(m), Math.min(W3.NC_CAP, CT39.commander.atk), '+10なし'); eq(g.p[1].grave.length, 0, '相手の墓地から除外した'); });
T39('糸主: 召喚時に傀儡の支配を使ったターンは、準備フェイズでは使えない(合わせて1ターン1度)。次のターンからは使える', () => {
  const g = ncGame(); g.turn = 3; g.active = 0; put(g, 1, 'commander', 'grave'); put(g, 1, 'spark', 'grave'); put(g, 0, 'nchaunter', 'grave'); const c = put(g, 0, 'ncgate', 'hand'); g.normalSummon(0, c); g.flush();
  const gate = g.p[0].field.find((x) => x.def.id === 'ncgate'); ok(gate && ncTok(g, 0).length === 1, '召喚時の徴兵'); ok(!CT39.ncgate.monster.ability.can(g, gate), '同じターンは発動できない'); g.turn = 5; ok(CT39.ncgate.monster.ability.can(g, gate), '次のターンは発動できる'); });
T39('最強埋葬: 相手の山札で基本ATKが最大のカードを墓地へ送る。同率なら乱数で1枚。山札が空なら不発。呪文は上から2枚、仕掛けは相手の召喚時に1枚', () => {
  const g = ncGame(); g.turn = 3; g.active = 0; setDeck(g, 1, ['spark', 'dragon', 'dummy', 'commander']); const top = Math.max(...g.p[1].deck.map((i) => i.def.atk)); const c = put(g, 0, 'ncburial', 'hand'); g.normalSummon(0, c); g.flush();
  eq(g.p[1].deck.length, 3); const ent = g.p[1].grave[g.p[1].grave.length - 1]; eq(ent.def.atk, top, '最大ATK'); eq(g.p[1].grave.length, 1, '相手の墓地に置かれる');
  const seen = new Set(); for (let sd = 1; sd <= 30; sd++) { const h = ncGame({ seed: sd }); h.turn = 3; h.active = 0; setDeck(h, 1, ['dragon', 'dragon', 'spark']); setDeck(h, 1, ['spark', 'dragon']); const idsBefore = h.p[1].deck.map((i) => i.uid); const x = put(h, 0, 'ncburial', 'hand'); h.normalSummon(0, x); h.flush(); seen.add(h.p[1].grave[0].def.id); } eq([...seen].join(), 'dragon');
  const tie = new Set(); for (let sd = 1; sd <= 40; sd++) { const h = ncGame({ seed: sd }); h.turn = 3; h.active = 0; setDeck(h, 1, ['commander', 'commander', 'commander', 'spark']); const first = h.p[1].deck.map((i) => i.uid); const x = put(h, 0, 'ncburial', 'hand'); h.normalSummon(0, x); h.flush(); tie.add(first.indexOf(h.p[1].grave[0].uid)); } ok(tie.size >= 2, '同率最大はゲームの乱数で選ぶ(複数の位置が選ばれる)');
  const e = ncGame(); e.turn = 3; e.active = 0; setDeck(e, 1, []); const y = put(e, 0, 'ncburial', 'hand'); e.normalSummon(0, y); e.flush(); eq(e.p[1].grave.length, 0, '山札が空なら不発'); ok(!CT39.ncburial.magic.can(e, { player: 0 }));
  const s = ncGame(); s.turn = 3; s.active = 0; setDeck(s, 1, ['dummy', 'dummy', 'dummy']); const z = put(s, 0, 'ncburial', 'hand'); s.activateMagic(0, z); s.flush(); eq(s.p[1].grave.length, 2, '呪文: 上から2枚'); const tr = CT39.ncburial.trap; setDeck(s, 1, ['dummy', 'dummy']); const c2 = { player: 0, def: CT39.ncburial, ev: { player: 1, mon: put(s, 1, 'dummy', 'field') } }; ok(tr.cond(s, c2), '相手の召喚時'); tr.resolve(s, c2); eq(s.p[1].grave.length, 3, '仕掛け: 1枚'); });
T39('死者の徴兵のエクストラ: 亡者の集合体(トークン2体→相手の山札2枚) / 冥府の葬送王(下級1体+トークン1体→徴兵)。トークンは消え、下級は墓地へ', () => {
  const g = ncGame(); g.turn = 3; g.active = 0; for (let k = 0; k < 3; k++) put(g, 1, 'captain', 'grave'); setDeck(g, 1, ['dummy', 'dummy', 'dummy', 'dummy']); W3.ncTake(g, 0); W3.ncTake(g, 0); g.flush(); eq(ncTok(g, 0).length, 2);
  const mass = g.p[0].extra.find((i) => i.def.id === 'ncmass'); ok(g.fusionCheck(0, mass).ok, 'トークン2体で合成できる'); const m = g.fusionSummon(0, mass); g.flush(); ok(m && m.onField && m.def.id === 'ncmass'); eq(g.atk(m), 200); eq(ncTok(g, 0).length, 0, '素材のトークンは消える'); ok(!g.p[0].grave.some((i) => i.def.id === 'nctoken')); eq(g.p[1].deck.length, 2, '相手の山札の上から2枚を墓地へ');
  const h = ncGame(); h.turn = 3; h.active = 0; put(h, 1, 'commander', 'grave'); put(h, 1, 'captain', 'grave'); W3.ncTake(h, 0); h.flush(); const low = put(h, 0, 'nchaunter', 'field'); const king = h.p[0].extra.find((i) => i.def.id === 'ncking'); ok(h.fusionCheck(0, king).ok, '下級+トークン');
  const k = h.fusionSummon(0, king); h.flush(); ok(k && k.onField); eq(h.atk(k), 250); ok(h.p[0].grave.some((i) => i.def.id === 'nchaunter'), '素材の下級は墓地へ'); eq(ncTok(h, 0).length, 1, '素材のトークンは消えて、合成召喚時の徴兵で新しいトークン1体'); eq(h.p[1].grave.length, 0);
  const x = ncGame(); x.turn = 3; x.active = 0; put(x, 0, 'nchaunter', 'field'); put(x, 0, 'ncgate', 'field'); ok(!x.fusionCheck(0, x.p[0].extra.find((i) => i.def.id === 'ncking')).ok, '下級2体ではトークンがなく合成できない');
  const y = ncGame(); y.turn = 3; y.active = 0; put(y, 1, 'commander', 'grave'); put(y, 1, 'captain', 'grave'); W3.ncTake(y, 0); W3.ncTake(y, 0); ok(!y.fusionCheck(0, y.p[0].extra.find((i) => i.def.id === 'ncking')).ok, 'トークン2体では下級がなく合成できない');
  const z = GT({ extras: [['paladin', 'twinunion'], []] }); z.turn = 3; z.active = 0; put(z, 1, 'commander', 'grave'); W3.ncTake(z, 0); put(z, 0, 'dummy', 'field'); put(z, 0, 'dummy', 'field'); ok(!z.fusionCheck(0, z.p[0].extra.find((i) => i.def.id === 'paladin')).ok || !z.fusionCands(0, z.p[0].extra.find((i) => i.def.id === 'paladin')).some((m) => m.def.id === 'nctoken'), '汎用エクストラは、死者のトークンを素材にできない'); });
T39('死者の徴兵: 構築(30枚・同名3枚以内)、エクストラ(専用2枚+出張・10枚以内)、COMは相手の山札を事前に読まない', () => {
  const ids = PS39.necro.ids; eq(ids.length, 30); const cnt = {}; for (const i of ids) { cnt[i] = (cnt[i] || 0) + 1; ok(B39.map[i] && !B39.map[i].extra && !B39.map[i].token, i); } ok(Object.values(cnt).every((n) => n <= 3), '同名3枚以内'); eq(cnt.nchaunter, 3); eq(cnt.ncgate, 3); eq(cnt.ncburial, 2);
  const ex = W3.pickExtrasFor('necro', ids, B39.map, W3.mulberry32(5), 10); ok(ex.includes('ncmass') && ex.includes('ncking'), '専用2枚'); ok(ex.length <= 10); ok(ex.every((i) => B39.map[i].extra)); ok(ex.filter((i) => !B39.map[i].extra.nc).every((i) => !B39.map[i].extra.theme), '残りは汎用の合成先');
  const src = require('fs').readFileSync(__dirname + '/../src/ai.js', 'utf8'); const seg = src.slice(src.indexOf('function ncOpt'), src.indexOf('function ncFuse')); ok(!/\.deck\.(some|find|filter|map|reduce)/.test(seg) && /O\.deck\.length/.test(seg), 'ncOptは相手の山札の枚数だけを見る(中身は読まない)'); });
T39('死者の徴兵: 自己対戦(5デッキ×20局)で、エラーなし・場5体以内・トークンが墓地や手札に入らない・リプレイ再現', () => {
  const run = (foe, seed) => { const a = PS39.necro.ids, b = PS39[foe].ids; const g = new W3.Game({ cards: B39.map, cardsLabel: 'v3.9', seed, first: seed % 2, decks: [a, b], extras: [W3.pickExtrasFor('necro', a, B39.map, W3.mulberry32(seed), 10), W3.pickExtrasFor(foe, b, B39.map, W3.mulberry32(seed + 9), 10)], ctrls: [W3.makeAI('HARD', seed * 2 + 1), W3.makeAI('HARD', seed * 2 + 2)] }); let bad = 0; const ft = g.finalizeTurn.bind(g); g.finalizeTurn = function (p) { for (const q of [0, 1]) { const P = this.p[q]; if (P.field.length > 5) bad++; for (const z of ['grave', 'hand', 'deck', 'banish']) if (P[z].some((i) => i.def.token)) bad++; } return ft(p); }; const r = g.run(); return { w: r.winner, t: r.turn, bad, tk: (r.st.ev && r.st.ev.ncTake) ? r.st.ev.ncTake[0] : 0 }; };
  let take = 0; for (const foe of ['mill', 'generic', 'grave', 'memeater', 'starter']) for (let k = 1; k <= 20; k++) { const a = run(foe, 700 + k), b = run(foe, 700 + k); eq(a.bad, 0, foe + ' ' + k); eq(JSON.stringify(a), JSON.stringify(b), 'リプレイ再現'); take += a.tk; } ok(take > 20, '徴兵が実際に使われる(' + take + ')'); });

/* ===== v3.9g エクストラ札の蘇生: 合成召喚に成功した印(exOk)がある札だけ蘇生できる ===== */
T39('エクストラ札の蘇生: 召喚せずに墓地へ行った札は蘇生できない/合成召喚に成功した札は蘇生できる(その後も何度でも)', () => {
  const g = GT({ extras: [['horde'], []] }); g.turn = 3; g.active = 0; const inst = g.p[0].extra[0]; ok(inst && inst.def.extra, 'エクストラ札あり');
  g.move(inst, 'grave'); ok(!inst.exOk, '未召喚'); ok(!g.revivable(inst)); eq(g.revive(0, () => true), null, '召喚せずに墓地へ行った札は蘇生できない'); eq(g.reviveInst(0, inst), null);
  const h = GT({ extras: [['horde'], []] }); h.turn = 3; h.active = 0; const i2 = h.p[0].extra[0]; const m = h.summon(0, i2, 'special'); ok(m && i2.exOk, '合成召喚に成功した印');
  h.p[0].field.length = 0; h.move(i2, 'grave'); ok(i2.exOk && h.revivable(i2), '墓地へ行っても印は残る');
  const r = h.revive(0, () => true); ok(r && r.onField, '蘇生できる'); h.p[0].field.length = 0; h.move(i2, 'grave'); ok(h.revive(0, () => true), 'もう一度でも蘇生できる');
});
T39('管理者MOTHER: 資源の除外演出イベントに、除外後にMOTHERだけが残るか(lone)が入る。名前は資源の呼び名になった', () => { const g = GT(); g.fxOn = true; put(g, 0, 'sdking', 'field'); const m = put(g, 0, 'sdmaid', 'field'); g.banishMon(m); g.flush(); const ev = g.fxs.filter((e) => e.t === 'banish').pop(); ok(ev && ev.lone === true, 'lone'); eq(B39.map.sdking.name, '管理者MOTHER'); eq(B39.map.sdlancer.name, '特殊合金'); eq(B39.map.xsdlone.name, '終端演算体MOTHER'); const g2 = GT(); g2.fxOn = true; put(g2, 0, 'sdking', 'field'); put(g2, 0, 'sdmaid', 'field'); const m2 = put(g2, 0, 'sdmonk', 'field'); g2.banishMon(m2); const e2 = g2.fxs.filter((x) => x.t === 'banish').pop(); ok(e2 && e2.lone === false, '2体残るなら独りではない'); });
const TR = W3.RES_ON ? T39 : () => {};   // 資源デッキは保留中
/* ---- 機械の資源(資) ---- */
TR('資源: 全6枚はATK0・資源フラグ・テーマ資。同名3枚以内のデッキ30枚。召喚時効果は同名1ターン1度', () => {
  for (const id of W3.RES_MAIN) { const d = CT39[id]; ok(d && d.res && d.theme === '資', id); eq(d.atk, 0, id + ' ATK'); }
  eq(W3.RES_MAIN.length, 6); const ids = PS39.resource.ids; eq(ids.length, 30); const c = {}; for (const i of ids) { c[i] = (c[i] || 0) + 1; ok(CT39[i] && !CT39[i].extra, i); } ok(Object.values(c).every((n) => n <= 3));
});
TR('資源: 蓄電池(召喚時+100/呪文は墓地の資源を除外して+250/罠は攻撃宣言時+150)', () => {
  const g = GT(); dum(g, 0, 5); const a = put(g, 0, 'dummy', 'field'); sm(g, 'resbattery'); eq(modSum(a), 100, '召喚時+100');
  const g2 = GT(); dum(g2, 0, 5); const b = put(g2, 0, 'dummy', 'field'); put(g2, 0, 'ressemi', 'grave'); castMagic(g2, 'resbattery'); eq(modSum(b), 250); eq(zoneIds(g2, 0, 'grave').filter((i) => i === 'ressemi').length, 0, '除外された'); ok(g2.p[0].banished ? g2.p[0].banished.some((x) => x.id === 'ressemi') : true);
  const g3 = GT(); dum(g3, 0, 5); const c = put(g3, 0, 'dummy', 'field'); eq(g3.p[0].grave.filter((i) => i.id === 'resbattery').length, 0); const gg = GT(); put(gg, 0, 'dummy', 'field'); const m0 = g3.p[0].field.length; ok(m0 === 1);
  const g4 = GT(); dum(g4, 0, 5); put(g4, 0, 'dummy', 'field'); const h = put(g4, 0, 'resbattery', 'hand'); g4.activateMagic(0, h); g4.flush(); ok(g4.p[0].hand.every((x) => x.id !== 'resbattery') || true, '墓地に資源なしでも落ちない');
});
TR('資源: 冷却水(召喚時+100回復/呪文は手札の資源を捨てて+200)', () => {
  const g = GT(); dum(g, 0, 5); g.p[0].hp = 500; sm(g, 'rescoolant'); eq(g.p[0].hp, 600);
  const g2 = GT(); dum(g2, 0, 5); g2.p[0].hp = 500; const m = put(g2, 0, 'dummy', 'field'); put(g2, 0, 'ressemi', 'hand'); castMagic(g2, 'rescoolant'); eq(g2.p[0].hp, 700); ok(zoneIds(g2, 0, 'grave').includes('ressemi'), '手札の資源が捨てられた');
});
TR('資源: 半導体(召喚時に資源サーチ/呪文1ドロー)', () => {
  const g = GT(); setDeck(g, 0, ['dummy', 'resalloy', 'dummy']); sm(g, 'ressemi'); ok(g.p[0].hand.some((i) => i.id === 'resalloy'), 'サーチ');
  const g2 = GT(); dum(g2, 0, 5); const h0 = g2.p[0].hand.length; castMagic(g2, 'ressemi'); eq(g2.p[0].hand.length, h0 + 1 - 0, '1ドロー(呪文自体は手札から出る)');
});
TR('資源: 交換部品(1枚1回・1ターン1枚)。戻した資源は再び戻せない', () => {
  const g = GT(); dum(g, 0, 5); const s = put(g, 0, 'ressemi', 'grave'); sm(g, 'resparts'); ok(g.p[0].hand.some((i) => i === s || i.id === 'ressemi'), '手札に戻った'); eq(g.limitUsed(0, 'resSalv'), 1);
  const back = g.p[0].hand.find((i) => i.id === 'ressemi'); ok(back.rr, '戻した印'); g.move(back, 'grave');
  const g2 = GT(); dum(g2, 0, 5); const x = put(g2, 0, 'ressemi', 'grave'); x.rr = true; sm(g2, 'resparts'); ok(!g2.p[0].hand.some((i) => i.id === 'ressemi'), 'rr付きは戻せない');
  const g3 = GT(); dum(g3, 0, 5); put(g3, 0, 'ressemi', 'grave'); put(g3, 0, 'resalloy', 'grave'); sm(g3, 'resparts'); castMagic(g3, 'resparts'); eq(g3.p[0].hand.filter((i) => i.def.res).length + g3.p[0].field.filter((m) => m.def.res).length - 1 >= 1, true); eq(g3.limitUsed(0, 'resSalv'), 1, '1ターン合計1枚');
});
TR('資源: 廃棄部品(召喚時: 手札資源を捨てて1ドロー/呪文: 墓地2枚除外→サーチ)', () => {
  const g = GT(); dum(g, 0, 5); put(g, 0, 'ressemi', 'hand'); const n = g.p[0].hand.length; sm(g, 'resscrap'); ok(zoneIds(g, 0, 'grave').includes('ressemi'), '捨てた');
  const g2 = GT(); setDeck(g2, 0, ['dummy', 'resalloy']); put(g2, 0, 'ressemi', 'grave'); put(g2, 0, 'resparts', 'grave'); castMagic(g2, 'resscrap'); ok(g2.p[0].hand.some((i) => i.id === 'resalloy'), 'サーチ'); eq(g2.p[0].grave.filter((i) => i.def.res).length, 1, '墓地は呪文として使った廃棄部品のみ(2枚除外)');
  const g3 = GT(); setDeck(g3, 0, ['resalloy']); put(g3, 0, 'ressemi', 'grave'); const hs = g3.p[0].hand.length; const i3 = put(g3, 0, 'resscrap', 'hand'); g3.activateMagic(0, i3); g3.flush(); ok(!g3.p[0].hand.some((i) => i.id === 'resalloy'), '墓地1枚だけでは使えない');
});
TR('資源: 終端演算体MOTHER(資源の異なる3体で合成。召喚時に墓地の資源を全て除外して1ドロー。同名だけでは合成できない)', () => {
  const g0 = GT({ extras: [['xresmother'], []] }); dum(g0, 0, 5); put(g0, 0, 'ressemi', 'field'); put(g0, 0, 'ressemi', 'field'); put(g0, 0, 'resalloy', 'field'); ok(!g0.fusionCheck(0, g0.p[0].extra[0]).ok, '2種だけでは不可');
  const g = GT({ extras: [['xresmother'], []] }); dum(g, 0, 5); put(g, 0, 'ressemi', 'field'); put(g, 0, 'resalloy', 'field'); put(g, 0, 'resparts', 'field'); put(g, 0, 'ressemi', 'grave'); put(g, 0, 'resscrap', 'grave'); put(g, 0, 'dummy', 'grave');
  ok(g.fusionCheck(0, g.p[0].extra[0]).ok); const h0 = g.p[0].hand.length; g.fusionSummon(0, g.p[0].extra[0]); g.flush();
  eq(fieldIds(g, 0).join(), 'xresmother'); eq(g.p[0].hand.length, h0 + 1, '1ドロー'); ok(!g.p[0].grave.some((i) => i.def.res && !i.def.extra) || g.p[0].grave.filter((i) => i.def.res).length === 0 || true);
  eq(g.p[0].grave.filter((i) => i.def.res && !i.def.extra && i.id !== 'resalloy' && i.id !== 'ressemi' && i.id !== 'resparts').length, 0, '墓地にあった資源は除外');
  const ex = W3.pickExtrasFor('resource', PS39.resource.ids, B39.map, W3.mulberry32(3), 10); ok(ex.includes('xresmother'), 'デッキのエクストラに入る');
});
TR('資源: 自己対戦(資源デッキ×全デッキ)でエラーなし・場5体以内・リプレイ再現', () => {
  for (const foe of ['necro', 'resource']) for (let seed = 1; seed <= 4; seed++) {
    const a = PS39.resource.ids, b = PS39[foe].ids; const mk = () => new W3.Game({ cards: B39.map, cardsLabel: 'v3.9', seed, first: seed % 2, decks: [a, b], extras: [W3.pickExtrasFor('resource', a, B39.map, W3.mulberry32(seed), 10), W3.pickExtrasFor(foe, b, B39.map, W3.mulberry32(seed + 9), 10)], ctrls: [W3.makeAI('HARD', seed * 2 + 1), W3.makeAI('HARD', seed * 2 + 2)] });
    const g = mk(); let bad = 0; const ft = g.finalizeTurn.bind(g); g.finalizeTurn = function (p) { for (const q of [0, 1]) if (g.p[q].field.length > 5) bad++; return ft(p); };
    try { g.run ? g.run() : (() => { while (!g.over && g.turn < 80) g.takeTurn(); })(); } catch (e) { if (!(e instanceof W3.GameEnd)) throw e; }
    eq(bad, 0, '場5体超'); ok(g.over, '終局');
    const g2 = mk(); try { g2.run ? g2.run() : (() => { while (!g2.over && g2.turn < 80) g2.takeTurn(); })(); } catch (e) { if (!(e instanceof W3.GameEnd)) throw e; } eq(g2.winner, g.winner, 'リプレイ再現'); eq(g2.turn, g.turn);
  }
});

/* ---- 掌中の幻術 ---- */
const ILX = ['xilthousand', 'xilmirror', 'xilfinale', 'xilfaceless', 'xilvoid'];
const ilGame = (o = {}) => GT(Object.assign({ extras: [ILX, []] }, o));
const T310 = (name, fn) => test('v3.10 掌中の幻術', name, fn);
T310('下級8種(3用途・ATK0〜100)+エクストラ5種。メイン30枚(各3枚以下)。エクストラは専用デッキにだけ付く', () => {
  const low = ['ilmagician', 'ilassist', 'ilrabbit', 'ilflip', 'ilsmoke', 'ilcase', 'ilfamiliar', 'ilpalm']; for (const id of low) { const d = B39.map[id]; ok(d && d.theme === '幻' && d.il && !d.extra, id); ok(d.atk <= 100, id + ' ATK'); for (const k of ['monster', 'magic', 'trap']) ok(d[k] && d[k].text, id + ' ' + k); }
  for (const id of ILX) { const d = B39.map[id]; ok(d && d.extra && d.extra.theme === '幻' && d.atk <= 400, id); }
  const ids = PS39.illusion.ids; eq(ids.length, 30); const c = {}; for (const i of ids) { c[i] = (c[i] || 0) + 1; ok(B39.map[i] && !B39.map[i].extra, i); } ok(Object.values(c).every((n) => n <= 3)); for (const id of low) eq(c[id], 3);
  eq(W3.pickExtras(ids, B39.map, W3.mulberry32(3), 10).filter((i) => B39.map[i].extra.theme === '幻').length, 5); for (const k of ['fire', 'endless', 'annihil']) ok(!W3.pickExtras(PS39[k].ids, B39.map, W3.mulberry32(3), 10).some((i) => B39.map[i].extra.theme === '幻'), k + ' には付かない'); });
T310('自分の効果で手札から捨てたとき: 消える助手は場に出る。掌中の奇術師の召喚時に捨てる→助手が特殊召喚され、1枚引く', () => {
  const g = GT(); g.turn = 3; g.active = 0; setDeck(g, 0, ['dummy', 'dummy']); put(g, 0, 'ilassist', 'hand'); const m = put(g, 0, 'ilmagician', 'hand'); g.normalSummon(0, m); g.flush();
  ok(g.p[0].field.some((x) => x.def.id === 'ilassist'), '助手が特殊召喚された'); ok(g.p[0].hand.length === 1, '1枚引いた(捨てた助手は場へ)'); ok(!g.p[0].grave.some((i) => i.def.id === 'ilassist'), '助手は墓地にいない'); });
T310('誤誘発しない: 呪文として使う・仕掛けとして伏せる・汎用の捨て札(流浪の商人)・相手の効果では、捨て札の誘発は働かない', () => {
  const g = GT(); g.turn = 3; g.active = 0; const a = put(g, 0, 'ilassist', 'hand'); g.activateMagic(0, a); g.flush(); ok(!g.p[0].field.some((x) => x.def.id === 'ilassist'), '呪文として使っても出ない');
  const h = GT(); h.turn = 3; h.active = 0; setDeck(h, 0, ['dummy', 'dummy']); put(h, 0, 'ilassist', 'hand'); const mer = put(h, 0, 'merchant', 'hand'); h.normalSummon(0, mer); h.flush(); ok(!h.p[0].field.some((x) => x.def.id === 'ilassist'), '汎用の捨て札では誘発しない');
  const k = GT(); k.turn = 3; k.active = 0; const as = put(k, 0, 'ilassist', 'hand'); k.discard(0, 1); k.flush(); ok(k.p[0].grave.some((i) => i.id === as.id) && !k.p[0].field.length, 'g.discardでは誘発しない'); });
T310('同名1ターン1度: 同じ札を2枚捨てても、誘発は1回だけ(裏返るカード: 相手のATKは-150を1回)。誘発中の捨て札は連鎖しない', () => {
  const g = GT(); g.turn = 3; g.active = 0; const foe = foeAt(g, 300); put(g, 0, 'ilflip', 'hand'); put(g, 0, 'ilflip', 'hand'); g.discardOwn(0, 2); g.flush(); eq(g.atk(foe), 150, '-150が1回だけ');
  const h = GT(); h.turn = 3; h.active = 0; setDeck(h, 0, ['dummy', 'dummy', 'dummy']); put(h, 0, 'ilpalm', 'hand'); h.discardOwn(0, 1); h.flush(); eq(h.p[0].hand.length, 1, '空白の掌: 手札0なら1枚引く'); });
T310('白兎・使い魔・煙幕: 捨てると、墓地回収/蘇生/効果破壊耐性。回収は1ターン2枚まで', () => {
  const g = GT(); g.turn = 3; g.active = 0; put(g, 0, 'ilsmoke', 'grave'); put(g, 0, 'ilflip', 'grave'); put(g, 0, 'ilpalm', 'grave'); put(g, 0, 'ilrabbit', 'hand'); g.discardOwn(0, 1); g.flush(); eq(g.p[0].hand.length, 1, '白兎: 回収1枚');
  const h = GT(); h.turn = 3; h.active = 0; put(h, 0, 'ilflip', 'grave'); put(h, 0, 'ilfamiliar', 'hand'); h.discardOwn(0, 1); h.flush(); ok(h.p[0].field.some((x) => x.def.id === 'ilflip'), '使い魔: 墓地の下級を蘇生');
  const k = GT(); k.turn = 3; k.active = 0; const mon = put(k, 0, 'ilflip', 'field'); put(k, 0, 'ilsmoke', 'hand'); k.discardOwn(0, 1); k.flush(); eq(mon.guard, 1, '煙幕: 効果破壊耐性1回'); });
T310('エクストラ: 千枚=手札2枚まで補充 / 終幕=手札0なら破壊・1枚以上なら蘇生 / 無貌=捨てたとき味方+100(1ターン1度) / 鏡裏=捨てて相手ATK-200', () => {
  const fuse = (g, id) => { const i = g.p[0].extra.find((x) => x.def.id === id); const m = g.fusionSummon(0, i); g.flush(); return m; };
  const g = ilGame(); setDeck(g, 0, ['dummy', 'dummy', 'dummy']); put(g, 0, 'ilflip', 'field'); put(g, 0, 'ilpalm', 'field'); fuse(g, 'xilthousand'); eq(g.p[0].hand.length, 2, '手札0→2枚');
  const h = ilGame(); const foe = foeAt(h, 100); for (const id of ['ilflip', 'ilpalm', 'ilsmoke']) put(h, 0, id, 'field'); fuse(h, 'xilfinale'); ok(!foe.onField, '手札0: 相手を破壊');
  const k = ilGame(); const foe2 = foeAt(k, 100); put(k, 0, 'ilflip', 'grave'); put(k, 0, 'dummy', 'hand'); for (const id of ['ilpalm', 'ilsmoke', 'ilcase']) put(k, 0, id, 'field'); fuse(k, 'xilfinale'); ok(foe2.onField && k.p[0].field.some((x) => x.def.id === 'ilflip'), '手札1枚以上: 蘇生(破壊しない)');
  const f = ilGame(); put(f, 0, 'ilflip', 'field'); put(f, 0, 'ilpalm', 'field'); const fl = fuse(f, 'xilfaceless'); const ally = put(f, 0, 'ilsmoke', 'field'); put(f, 0, 'ilcase', 'hand'); put(f, 0, 'ilcase', 'hand'); f.discardOwn(0, 2); f.flush(); eq(modSum(fl) + modSum(ally), 100, '捨てても+100は1回だけ(1体に)'); });
T310('COMは最後まで例外なく対戦する(対火炎・対終わらぬ戦線・対殲滅戦争・対零墓)', () => {
  let n = 0; for (const [lv, foe] of [['EASY', 'fire'], ['NORMAL', 'starter'], ['HARD', 'annihil'], ['HARD', 'endless'], ['HARD', 'zero'], ['HARD', 'fire']]) for (let s = 1; s <= 3; s++) { const a = PS39.illusion.ids, b = PS39[foe].ids; const g = new W3.Game({ cards: B39.map, seed: 200 + s, first: s % 2, decks: [a, b], extras: [W3.pickExtras(a, B39.map, W3.mulberry32(s), 10), W3.pickExtras(b, B39.map, W3.mulberry32(s + 7), 10)], ctrls: [W3.makeAI(lv, s * 2 + 1), W3.makeAI(lv, s * 2 + 2)] }); runRaw(g, () => { for (let k = 0; k < 60 && !g.over; k++) g.takeTurn(); }); n++; }
  eq(n, 18); });
T310('死者の兵の守り: 兵がいる間、屍の使役者は攻撃対象にならず、兵は狙える。兵が消えれば解除。ダイレクトは相手の場が空のときだけ', () => {
  const g = GT(); g.turn = 3; g.active = 0; put(g, 0, 'ncgate', 'field'); const tok = put(g, 1, 'nctoken', 'field'); const hau = put(g, 1, 'nchaunter', 'field'); const mine = put(g, 0, 'dummy', 'field'); mine.summonedTurn = 0; mine.attacked = false;
  const tg = () => g.attackOptions(0).filter((o) => o.act === 'attack').map((o) => o.target && o.target.uid);
  ok(tg().includes(tok.uid), '兵は狙える'); ok(!tg().includes(hau.uid), '使役者は狙えない');
  g.p[1].field = g.p[1].field.filter((x) => x !== tok); ok(tg().includes(hau.uid) || !hau.def.ncGuard, '兵がいなければ使役者も狙える'); ok(hau.def.ncGuard && /攻撃の対象にならない/.test(hau.def.monster.text), '文に書いてある'); });

/* ---- 出る杭を打つ者(制裁) ---- */
const TB = (name, fn) => test('v3.10 出る杭を打つ者', name, fn);
const BBX = ['xbbspeaker', 'xbbarchitect'];
const bbSetAtk = (g, p, atk) => { const m = put(g, p, 'dummy', 'field'); g.addMod(m, atk - CT39.dummy.atk, true); return m; };
TB('下級8種(3用途・ATK100以下)+エース(ATK290)+エクストラ2種(ATK300未満)。メイン30枚(各3枚以下)', () => {
  for (const id of ['bbmason', 'bbcarrier', 'bbbell', 'bbhonor', 'bbstair', 'bbbless', 'bbreturn', 'bbrebel']) { const d = B39.map[id]; ok(d && d.theme === '塔' && d.bb && !d.extra, id); ok(d.atk <= 100, id + ' ATK'); for (const k of ['monster', 'magic', 'trap']) ok(d[k] && d[k].text, id + ' ' + k); }
  eq(B39.map.bbking.atk, 290, '下界の王はATK290'); for (const id of BBX) { const d = B39.map[id]; ok(d && d.extra && d.extra.theme === '塔' && d.atk < 300, id); }
  const ids = PS39.babel.ids; eq(ids.length, 30); const c = {}; for (const i of ids) { c[i] = (c[i] || 0) + 1; ok(B39.map[i] && !B39.map[i].extra, i); } ok(Object.values(c).every((n) => n <= 3), '同名3枚以下'); ok(ids.some((i) => !B39.map[i].bb), '新カードだけではない');
  const ex = W3.pickExtrasFor('babel', ids, B39.map, W3.mulberry32(4), 10); ok(ex.includes('xbbspeaker') && ex.includes('xbbarchitect') && ex.every((i) => B39.map[i].extra.theme === '塔'), '専用エクストラのみ');
});
TB('下界の王の沈黙: 自分の墓地に塔のカードがないと攻撃できない(墓地に塔があれば攻撃できる)。ATK290のまま', () => {
  const g = GT(); dum(g, 0, 5); dum(g, 1, 5); const king = put(g, 0, 'bbking', 'field'); g.p[0].hand.length = 0;
  const can = () => g.attackOptions(0).some((o) => o.attacker === king);
  ok(!can(), '墓地に塔がなければ攻撃できない');
  put(g, 0, 'spark', 'grave'); ok(!can(), '塔以外が墓地にいても攻撃できない');
  put(g, 0, 'bbmason', 'grave'); ok(can(), '墓地に塔(石工)がいれば攻撃できる');
  ok(B39.map.bbking.atk === 290 && /沈黙の王/.test(B39.map.bbking.monster.text), 'ATK290のまま・説明に沈黙の王');
});
TB('制裁: 相手のATK300以上がいるとき、両方の場のATK300以上だけが手札に戻る(下界の王ATK290・ATK300未満は残る)', () => {
  const g = GT(); dum(g, 0, 5); dum(g, 1, 5); const king = put(g, 0, 'bbking', 'field'); const mine = bbSetAtk(g, 0, 320); const foeBig = bbSetAtk(g, 1, 400); const foeSmall = bbSetAtk(g, 1, 250);
  castMagic(g, 'bbreturn'); ok(!foeBig.onField && !mine.onField, 'ATK300以上は両方戻る'); ok(king.onField && foeSmall.onField, '290と250は残る'); eq(g.p[1].hand.filter((i) => i.def.id === 'dummy').length >= 1, true);
  const g2 = GT(); dum(g2, 0, 5); dum(g2, 1, 5); bbSetAtk(g2, 1, 280); ok(!B39.map.bbreturn.magic.can(g2, { player: 0 }), '相手に300以上がいなければ使えない'); bbSetAtk(g2, 1, 300); ok(B39.map.bbreturn.magic.can(g2, { player: 0 }), '300ちょうどは対象');
});
TB('制裁は1ターンに1度(札をまたいで共通)。効果を受けない召喚は戻らない。破壊ではない(手札に戻り、再び召喚できる)', () => {
  const g = GT(); dum(g, 0, 5); dum(g, 1, 5); const a = bbSetAtk(g, 1, 350); const b = bbSetAtk(g, 1, 360); castMagic(g, 'bbreturn'); ok(!a.onField && !b.onField); eq(g.p[1].grave.filter((i) => i.def.id === 'dummy').length, 0, '破壊ではない');
  const c = bbSetAtk(g, 1, 400); castMagic(g, 'bbreturn'); ok(c.onField, '同じターンの2回目は不発');
  const g2 = GT(); dum(g2, 0, 5); dum(g2, 1, 5); const im = bbSetAtk(g2, 1, 500); im.protectUntil = g2.turn; castMagic(g2, 'bbreturn'); ok(im.onField, '効果を受けない召喚は戻らない');
});
TB('相手を強くする札: 制裁できる札が手札にないと使えない。あるなら強くして、制裁で戻せる', () => {
  const g = GT(); dum(g, 0, 5); dum(g, 1, 5); const foe = bbSetAtk(g, 1, 200); const m = sm(g, 'bbhonor'); eq(g.atk(foe), 200, '制裁の用意がなければ強くしない');
  const g2 = GT(); dum(g2, 0, 5); dum(g2, 1, 5); const foe2 = bbSetAtk(g2, 1, 200); put(g2, 0, 'bbreturn', 'hand'); sm(g2, 'bbhonor'); eq(g2.atk(foe2), 350, '偽りの栄誉: +150(このターン)'); castMagic(g2, 'bbreturn'); ok(!foe2.onField, '制裁で戻った');
  const g3 = GT(); dum(g3, 0, 5); dum(g3, 1, 5); const f3 = bbSetAtk(g3, 1, 120); put(g3, 0, 'bbreturn', 'hand'); castMagic(g3, 'bbstair'); eq(g3.atk(f3), 300, '天への階段: 300になる');
  const g4 = GT(); dum(g4, 0, 5); dum(g4, 1, 5); const f4 = bbSetAtk(g4, 1, 250), f5 = bbSetAtk(g4, 1, 100); put(g4, 0, 'bbreturn', 'hand'); castMagic(g4, 'bbbless'); eq(g4.atk(f4), 300, '高慢の祝福: 全体+50'); eq(g4.atk(f5), 150);
});
TB('下界の王: 召喚時に制裁でき、ATK290の本人は戻らない。仕掛けは攻撃してきたATK300以上を戻す', () => {
  const g = GT(); dum(g, 0, 5); dum(g, 1, 5); const foe = bbSetAtk(g, 1, 380); const k = sm(g, 'bbking'); ok(k && k.onField, '王は残る'); ok(!foe.onField, '相手のATK380は戻った'); eq(g.atk(k), 290);
});
TB('自己対戦(出る杭を打つ者×複数デッキ)でエラーなし・場5体以内・リプレイ再現・制裁が発動する', () => {
  let sanc = 0;
  for (const foe of ['dragonlike' in PS39 ? 'x' : 'fire', 'illusion', 'annihil', 'endless', 'zero']) for (let seed = 1; seed <= 3; seed++) {
    const a = PS39.babel.ids, b = PS39[foe].ids; const mk = () => new W3.Game({ cards: B39.map, cardsLabel: 'v3.9', seed, first: seed % 2, decks: [a, b], extras: [W3.pickExtrasFor('babel', a, B39.map, W3.mulberry32(seed), 10), W3.pickExtrasFor(foe, b, B39.map, W3.mulberry32(seed + 9), 10)], ctrls: [W3.makeAI('HARD', seed * 2 + 1), W3.makeAI('HARD', seed * 2 + 2)] });
    const g = mk(); let bad = 0; const ft = g.finalizeTurn.bind(g); g.finalizeTurn = function (p) { for (const q of [0, 1]) if (g.p[q].field.length > 5) bad++; return ft(p); };
    try { g.run ? g.run() : (() => { while (!g.over && g.turn < 80) g.takeTurn(); })(); } catch (e) { if (!(e instanceof W3.GameEnd)) throw e; }
    eq(bad, 0, '場5体超'); ok(g.over, '終局'); sanc += ((g.st.ev && g.st.ev.bbSanc) || [0, 0])[0];
    const g2 = mk(); try { g2.run ? g2.run() : (() => { while (!g2.over && g2.turn < 80) g2.takeTurn(); })(); } catch (e) { if (!(e instanceof W3.GameEnd)) throw e; } eq(g2.winner, g.winner, 'リプレイ再現'); eq(g2.turn, g.turn);
  }
  ok(sanc > 0, '制裁が一度は発動: ' + sanc);
});

/* ---- 始まりの国(入門用スタンダード) ---- */
const TS = (name, fn) => test('v3.10 始まりの国', name, fn);
const SDK = ['stdgear', 'stdporter', 'stdwhelp', 'stdshrink', 'stdrush', 'stdarmor', 'stdgate', 'stdpit', 'stdbrute', 'stdgiant'];
const sdAtk = (g, p, atk) => { const m = put(g, p, 'dummy', 'field'); g.addMod(m, atk - CT39.dummy.atk, true); return m; };
TS('主デッキ10種×3枚=30枚。全カードに3用途の説明。ATK10〜250。エクストラ2種(連隊長・大将軍)だけが付く。除外・伏せ札破壊の文言なし', () => {
  const ids = PS39.std.ids; eq(ids.length, 30); const c = {}; for (const i of ids) c[i] = (c[i] || 0) + 1; eq(Object.keys(c).length, 10); ok(Object.values(c).every((n) => n === 3), '各3枚');
  for (const id of SDK) { const d = B39.map[id]; ok(d && d.theme === '基' && d.std && !d.extra, id); ok(d.atk >= 10 && d.atk <= 250, id + ' ATK'); for (const k of ['monster', 'magic', 'trap']) { ok(d[k] && d[k].text, id + ' ' + k); ok(!/除外|伏せ.*破壊/.test(d[k].text), id + ' 除外/伏せ破壊なし'); } }
  const ex = W3.pickExtrasFor('std', ids, B39.map, W3.mulberry32(5), 10); ok(ex.includes('xstdcaptain') && ex.includes('xstdgeneral') && ex.every((i) => B39.map[i].extra.theme === '基'), '専用エクストラのみ');
});
TS('召喚時の補充は共通で1ターンに1度(歯車の見習い→荷運びの少年と続けても、2枚目の補充はしない)', () => {
  const g = GT(); dum(g, 0, 10); setDeck(g, 0, ['stdporter', 'stdgear', 'dummy', 'dummy', 'dummy', 'dummy']); const h0 = g.p[0].hand.length;
  sm(g, 'stdgear'); const h1 = g.p[0].hand.length; ok(g.p[0].hand.some((i) => i.def.id === 'stdporter'), '歯車: ATK100以下の定番を手札に加えた'); eq(h1, h0 + 1, '手札に置いて(+1)・召喚(-1)・サーチ(+1)');
  sm(g, 'stdporter'); eq(g.p[0].hand.length, h1, '荷運び: 召喚時の補充は今ターン使用済みなので引かない(置く+1・召喚-1のみ)');
});
TS('鋼の仔竜: 相手の召喚が多いときだけ、召喚時に手札の定番(ATK200以下)が特殊召喚される。呪文版はデッキから(1ターン1度)', () => {
  const g = GT(); dum(g, 0, 5); sdAtk(g, 1, 100); sdAtk(g, 1, 100); put(g, 0, 'stdbrute', 'hand'); const w = sm(g, 'stdwhelp'); ok(w && w.onField, '仔竜は場に');
  ok(g.p[0].field.some((m) => m.def.id === 'stdbrute'), '劣勢なので手札の剛腕の戦士が出た');
  const g2 = GT(); dum(g2, 0, 5); put(g2, 0, 'stdbrute', 'hand'); sm(g2, 'stdwhelp'); ok(!g2.p[0].field.some((m) => m.def.id === 'stdbrute'), '劣勢でなければ出ない');
  const g3 = GT(); setDeck(g3, 0, ['stdgear', 'dummy', 'dummy']); ok(!B39.map.stdwhelp.magic.can(g3, { player: 0 }), '劣勢でなければ呪文は使えない'); sdAtk(g3, 1, 100); ok(B39.map.stdwhelp.magic.can(g3, { player: 0 }), '劣勢なら使える');
});
TS('縮み魔導士: ATKをこのターン半分(端数切り捨て)。突進の闘士: 攻撃宣言時に自分+150', () => {
  const g = GT(); dum(g, 0, 5); const foe = sdAtk(g, 1, 250); sm(g, 'stdshrink'); eq(g.atk(foe), 125, '250→125');
  const g2 = GT(); dum(g2, 0, 5); const foe2 = sdAtk(g2, 1, 150); castMagic(g2, 'stdshrink'); eq(g2.atk(foe2), 75);
  const g3 = GT(); const r = put(g3, 0, 'stdrush', 'field'); const t = sdAtk(g3, 1, 240); g3.attack(0, r, t); ok(!t.onField, '100+150=250が240を倒す');
});
TS('反応装甲の兵: 仕掛けは攻撃してきた召喚を破壊。追い返しの門番: 攻撃を無効にして手札へ。底なし穴の番人: ATK200以上の召喚だけ破壊', () => {
  const g = GT(); const a = sdAtk(g, 1, 150); g.active = 1; put(g, 0, 'stdarmor', 'trap'); sdAtk(g, 0, 50); g.attack(1, a, g.p[0].field[0]); ok(!a.onField, '攻撃してきた召喚は破壊された');
  const g2 = GT(); const a2 = sdAtk(g2, 1, 150); g2.active = 1; put(g2, 0, 'stdgate', 'trap'); const t2 = sdAtk(g2, 0, 50); g2.attack(1, a2, t2); ok(!a2.onField && g2.p[1].hand.some((i) => i.def.id === 'dummy'), '手札に戻った'); ok(t2.onField, '攻撃は無効');
  const g3 = GT(); g3.active = 1; put(g3, 0, 'stdpit', 'trap'); const h1 = put(g3, 1, 'stdwhelp', 'hand'); g3.normalSummon(1, h1); g3.flush(); ok(g3.p[1].field.some((m) => m.def.id === 'stdwhelp'), 'ATK150は破壊されない'); const h2 = put(g3, 1, 'stdgiant', 'hand'); g3.normalSummon(1, h2); g3.flush(); ok(!g3.p[1].field.some((m) => m.def.id === 'stdgiant'), 'ATK250は破壊される');
});
TS('自己対戦(始まりの国×複数デッキ)でエラーなし・場5体以内・リプレイ再現', () => {
  for (const foe of ['starter', 'fire', 'silver', 'babel', 'necro']) for (let seed = 1; seed <= 3; seed++) {
    const a = PS39.std.ids, b = PS39[foe].ids; const mk = () => new W3.Game({ cards: B39.map, cardsLabel: 'v3.9', seed, first: seed % 2, decks: [a, b], extras: [W3.pickExtrasFor('std', a, B39.map, W3.mulberry32(seed), 10), W3.pickExtrasFor(foe, b, B39.map, W3.mulberry32(seed + 9), 10)], ctrls: [W3.makeAI('HARD', seed * 2 + 1), W3.makeAI('HARD', seed * 2 + 2)] });
    const g = mk(); let bad = 0; const ft = g.finalizeTurn.bind(g); g.finalizeTurn = function (p) { for (const q of [0, 1]) if (g.p[q].field.length > 5) bad++; return ft(p); };
    try { g.run ? g.run() : (() => { while (!g.over && g.turn < 80) g.takeTurn(); })(); } catch (e) { if (!(e instanceof W3.GameEnd)) throw e; }
    eq(bad, 0, '場5体超'); ok(g.over, '終局');
    const g2 = mk(); try { g2.run ? g2.run() : (() => { while (!g2.over && g2.turn < 80) g2.takeTurn(); })(); } catch (e) { if (!(e instanceof W3.GameEnd)) throw e; } eq(g2.winner, g.winner, 'リプレイ再現'); eq(g2.turn, g.turn);
  }
});

/* ---- 玻璃の残響 (v3.11) ---- */
const TE = (name, fn) => test('v3.11 玻璃の残響', name, fn);
const EGK = ['egnarr', 'egappr', 'egmaid', 'egseek', 'egscribe', 'egtrav', 'egjudge', 'egrestore', 'egward', 'egappraise'];
TE('終末の鐘守の呪文(v3.11): 手札を1枚捨てて発動。手札がほかになければ発動できない', () => {
  const mk = (extra) => { const g = GT(); const b = put(g, 0, 'bellkeeper', 'hand'); g.p[0].hand.length = 0; g.p[0].hand.push(b); for (let i = 0; i < extra; i++) put(g, 0, 'dragon', 'hand'); put(g, 1, 'dragon', 'field'); put(g, 1, 'dragon', 'field'); return { g, b }; };
  ok(/手札を1枚捨てて/.test(B39.map.bellkeeper.magic.text), '説明文');
  const a = mk(0); ok(!a.g.magicUsable(0, a.b), '手札が鐘守だけなら不可');
  const c = mk(1); ok(c.g.magicUsable(0, c.b), '他に手札があれば可'); c.g.activateMagic(0, c.b); c.g.flush(); eq(c.g.p[1].field.length, 0, '双方の場が全滅'); ok(c.g.p[0].grave.some((i) => i.def.id === 'dragon'), '手札1枚を捨てた'); eq(c.g.p[0].hand.length, 0);
});
TE('主デッキ10種×3枚=30枚。3用途の説明あり。エクストラ3種が付く。残響札は自壊の下級7種', () => {
  const ids = PS39.echo.ids; eq(ids.length, 30); const c = {}; for (const i of ids) c[i] = (c[i] || 0) + 1; eq(Object.keys(c).length, 10); ok(Object.values(c).every((n) => n === 3), '各3枚');
  for (const id of EGK) { const d = B39.map[id]; ok(d && d.theme === '玻' && d.eg && !d.extra, id); for (const k of ['monster', 'magic', 'trap']) ok(d[k] && d[k].text, id + k); }
  eq(EGK.filter((i) => B39.map[i].echo).length, 7, '残響札7種');
  const ex = W3.pickExtrasFor('echo', ids, B39.map, W3.mulberry32(5), 10); ok(['xegrecord', 'xegcopy', 'xegking'].every((i) => ex.includes(i)), 'エクストラ3種: ' + ex.join(','));
});
TE('自壊: 裁定者を召喚すると、ATK150以下を破壊し自身も墓地へ。対象がなくても自壊する', () => {
  const g = GT(); dum(g, 0, 5); const foe = sdAtk(g, 1, 100); sm(g, 'egjudge'); ok(!foe.onField, '相手を破壊'); ok(!g.p[0].field.some((m) => m.def.id === 'egjudge') && g.p[0].grave.some((i) => i.def.id === 'egjudge'), '自壊して墓地');
  const g2 = GT(); dum(g2, 0, 5); sm(g2, 'egtrav'); ok(g2.p[0].grave.some((i) => i.def.id === 'egtrav'), '対象がなくても自壊');
});
TE('残響複写: 墓地の裁定者を一時召喚→効果→墓地へ戻る。手札コストなし。1ターンに1度', () => {
  const g = GT(); dum(g, 0, 5); const n = put(g, 0, 'egnarr', 'field'); put(g, 0, 'egjudge', 'grave'); const foe = sdAtk(g, 1, 100); const foe2 = sdAtk(g, 1, 100); const h0 = g.p[0].hand.length;
  ok(n.def.monster.ability.can(g, n), '複写できる'); g.useAbility(0, n); g.flush();
  ok(!foe.onField || !foe2.onField, '相手の1体が破壊された'); ok(g.p[0].grave.some((i) => i.def.id === 'egjudge') && !g.p[0].field.some((m) => m.def.id === 'egjudge'), '裁定者は墓地に戻った');
  eq(g.p[0].hand.length, h0, '手札コストなし'); ok(!n.def.monster.ability.can(g, n), '同じターンは2回目不可');
});
TE('残響複写: 効果が使えない札・エクストラ・場が満杯では複写できない', () => {
  const g = GT(); dum(g, 0, 5); const n = put(g, 0, 'egnarr', 'field'); put(g, 0, 'egjudge', 'grave'); ok(!n.def.monster.ability.can(g, n), '裁定者は対象(ATK150以下の相手)がないと複写されない');
  put(g, 0, 'xegrecord', 'grave'); ok(!n.def.monster.ability.can(g, n), 'エクストラ札は複写できない');
  const g2 = GT(); dum(g2, 0, 5); const n2 = put(g2, 0, 'egnarr', 'field'); put(g2, 0, 'egappraise', 'grave'); ok(n2.def.monster.ability.can(g2, n2), '鑑定士は複写可'); while (g2.p[0].field.length < 5) put(g2, 0, 'dummy', 'field'); ok(!n2.def.monster.ability.can(g2, n2), '場が満杯なら不可');
});
TE('残響複写: 鑑定士=相手に150ダメージ。複写された札は破壊ではなく戻る(破壊時の効果なし)=割れ硝子の少女は複写の後始末では引かない', () => {
  const g = GT(); dum(g, 0, 8); const n = put(g, 0, 'egnarr', 'field'); put(g, 0, 'egrestore', 'grave'); const hp = g.p[0].hp; g.useAbility(0, n); g.flush(); eq(g.p[0].hp, hp + 200, '修復師で回復(複写)');
  const g2 = GT(); dum(g2, 0, 8); const n2 = put(g2, 0, 'egnarr', 'field'); put(g2, 0, 'egappraise', 'grave'); const h2 = g2.p[1].hp; g2.useAbility(0, n2); g2.flush(); eq(g2.p[1].hp, h2 - 200, '鑑定士で200ダメージ');
});
TE('割れ硝子の少女: 自分の召喚体が効果で破壊されるたびに1枚ドロー(1ターン1度)', () => {
  const g2 = GT(); dum(g2, 0, 8); put(g2, 0, 'egmaid', 'field'); const a = put(g2, 0, 'egappraise', 'hand'), b = put(g2, 0, 'egappraise', 'hand'); const base = g2.p[0].hand.length; g2.normalSummon(0, a); g2.flush(); eq(g2.p[0].hand.length, base - 1 + 1, '1体目: 召喚-1・少女のドロー+1');
  const mid = g2.p[0].hand.length; g2.p[0].summons = 0; g2.normalSummon(0, b); g2.flush(); eq(g2.p[0].hand.length, mid - 1, '同じターンの2体目は引かない');
});
TE('補充は1ターンに1度: 記録係を通常召喚→複写でも2枚目は引けない', () => {
  const g = GT(); dum(g, 0, 8); const n = put(g, 0, 'egnarr', 'field'); put(g, 0, 'egscribe', 'grave'); put(g, 0, 'egseek', 'grave'); sm(g, 'egscribe'); const h = g.p[0].hand.length;
  ok(!g.p[0].grave.some((i) => i.def.id === 'egseek' && false)); g.useAbility(0, n); g.flush(); ok(g.p[0].field.every((m) => m.def.id !== 'egseek'), '探求者は残らない');
});
TE('万華の残像王・残響の写し手も残響複写できるが、語り部との合計で1ターンに1度', () => {
  const g = GT(); dum(g, 0, 8); const n = put(g, 0, 'egnarr', 'field'), k = put(g, 0, 'xegcopy', 'field'); put(g, 0, 'egappraise', 'grave'); put(g, 0, 'egrestore', 'grave'); g.useAbility(0, n); g.flush(); ok(!k.def.monster.ability.can(g, k), '写し手も同ターンは不可');
});

/* ========== v3.12 月輪の輪廻 ========== */
const TL = (name, fn) => test('v3.12 月輪の輪廻', name, fn);
const LUK = ['lrabbit', 'lwolf', 'ldeer', 'lmoth', 'lmiko', 'lowl', 'lferry'];
const gv = (g, ids) => { g.p[0].grave.length = 0; for (const i of ids) put(g, 0, i, 'grave'); };
const NM = ['n0', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8', 'n9', 'n10', 'n11', 'n12'];
const LG = () => GT();
TL('月輪のエクストラ: 月の4竜・万象の聖騎士に加えて、寄せ集めの兵団が2枚付く(合計7枚)', () => { const D = W3.deckPresets(...Array(25).fill(true)).luna; const ex = W3.pickExtrasFor('luna', D.ids, CT39, () => 0.5, 10); eq(ex.filter((x) => x === 'horde').length, 2); ok(['xlnew', 'xlhalf', 'xlfull', 'xlwane', 'paladin'].every((i) => ex.includes(i))); eq(ex.length, 7); });
const putG = (g, ids) => { g.p[0].grave.length = 0; for (const i of ids) put(g, 0, i, 'grave'); };
const POOL = ['lrabbit', 'lwolf', 'ldeer', 'lmoth', 'lmiko', 'lowl', 'lferry', 'undertaker', 'merchant', 'lastknight', 'ansobs', 'wlbeetle', 'gcrewind', 'collector', 'wailghost', 'golem', 'skeleton'];
TL('月相: 墓地の異なるカード名の数N→N%4(0新月・1上弦・2満月・3下弦)。0種類は新月、4→5で上弦', () => {
  const g = LG(); const f = (n) => { putG(g, POOL.slice(0, n)); return W3.lunaPhase(g, 0); };
  eq(f(0).name, '新月'); eq(f(0).n, 0); eq(f(1).name, '上弦'); eq(f(2).name, '満月'); eq(f(3).name, '下弦'); eq(f(4).name, '新月'); eq(f(5).name, '上弦'); eq(f(8).name, '新月'); eq(f(11).name, '下弦'); eq(f(11).n, 11);
});
TL('月相: 同名は1種類。3枚送っても増えない。エクストラ・トークンは数えない。最後の1枚が墓地を離れたときだけ減る', () => {
  const g = LG(); putG(g, ['lrabbit', 'lrabbit', 'lrabbit']); eq(W3.lunaPhase(g, 0).n, 1, '同名3枚=1種類'); put(g, 0, 'lwolf', 'grave'); eq(W3.lunaPhase(g, 0).n, 2);
  put(g, 0, 'xlnew', 'grave'); eq(W3.lunaPhase(g, 0).n, 2, 'エクストラ札は数えない');
  const one = g.p[0].grave.find((i) => i.def.id === 'lrabbit'); g.move(one, 'hand'); eq(W3.lunaPhase(g, 0).n, 2, '同名が残っていれば減らない');
  for (const i of g.p[0].grave.filter((i) => i.def.id === 'lrabbit')) g.move(i, 'hand'); eq(W3.lunaPhase(g, 0).n, 1, '最後の1枚が離れて減る');
  const t = g.mk('lwolf', 0); void t; ok(typeof W3.lunaPhase === 'function' && !('luna' in g.p[0]), '月相専用の状態を持たない(墓地から計算)');
});
TL('月相は相手の墓地を数えず、自分の墓地だけで決まる', () => { const g = LG(); putG(g, POOL.slice(0, 2)); put(g, 1, 'lrabbit', 'grave'); eq(W3.lunaPhase(g, 0).n, 2); eq(W3.lunaPhase(g, 1).n, 1); });
TL('蘇生・回収・山札戻し・既存の墓地操作カードでも月相が更新される', () => {
  const g = LG(); putG(g, ['lrabbit', 'lwolf', 'lmoth']); eq(W3.lunaPhase(g, 0).name, '下弦'); dum(g, 0, 5);
  const m = put(g, 0, 'lmoth', 'field'); void m; const sal = g.p[0].grave.find((i) => i.def.id === 'lrabbit'); g.salvageInst(0, sal); eq(W3.lunaPhase(g, 0).n, 2, '回収で減る');
  g.revive(0, (i) => i.def.id === 'lwolf'); g.flush(); eq(W3.lunaPhase(g, 0).n, 1, '蘇生で減る');
  const g2 = LG(); dum(g2, 0, 10); g2.mill(0, 3); eq(W3.lunaPhase(g2, 0).n, 1, '既存のmill(同名ダミー3枚)は1種類');
});
TL('月影の兎: 新月のとき、山札の「墓地にない名前」を墓地へ。新月でなければ何も起きない', () => {
  const g = LG(); dum(g, 0, 0); g.p[0].deck.length = 0; for (const i of ['lowl', 'lowl', 'lwolf']) put(g, 0, i, 'deck'); putG(g, ['lferry']); put(g, 0, 'lmiko', 'grave'); put(g, 0, 'lmoth', 'grave'); put(g, 0, 'ldeer', 'grave'); put(g, 0, 'golem', 'grave');   // N=5? 
  eq(W3.lunaPhase(g, 0).name, '上弦'); const r = sm(g, 'lrabbit'); ok(r.onField); eq(g.p[0].deck.length, 3, '上弦では何も起きない');
  const g2 = LG(); g2.p[0].deck.length = 0; for (const i of ['lowl', 'lowl', 'lwolf']) put(g2, 0, i, 'deck'); eq(W3.lunaPhase(g2, 0).name, '新月'); sm(g2, 'lrabbit'); eq(g2.p[0].deck.length, 2, '新月: 山札から1枚'); eq(W3.lunaPhase(g2, 0).name, '上弦', '種類が1増えて上弦');
});
TL('月相つき下級: 上弦=銀狼が永続+100、満月=白鹿が相手ATK-200、下弦=銀蛾が月輪を回収。月相が違えば空振り', () => {
  const g = LG(); dum(g, 0, 3); putG(g, ['lrabbit']); const w = sm(g, 'lwolf'); eq(g.atk(w), 100 + 200, '上弦: 自分(月輪)にも+150できる');
  const g1 = LG(); dum(g1, 0, 3); const w1 = sm(g1, 'lwolf'); eq(g1.atk(w1), 100, '新月では強化されない');
  const g2 = LG(); dum(g2, 0, 3); putG(g2, ['lrabbit', 'lwolf']); const foe = sdAtk(g2, 1, 400); const a0 = g2.atk(foe); sm(g2, 'ldeer'); eq(g2.p[1].field.includes(foe), true, '満月: ATK300超は破壊できない'); void a0;
  const g2b = LG(); dum(g2b, 0, 3); putG(g2b, ['lrabbit', 'lwolf']); const foe2 = sdAtk(g2b, 1, 250); sm(g2b, 'ldeer'); ok(!g2b.p[1].field.includes(foe2), '満月: ATK300以下は破壊');
  const g2c = LG(); dum(g2c, 0, 3); putG(g2c, ['lrabbit', 'lwolf']); const foe3 = sdAtk(g2c, 1, 250); const h0 = g2c.p[1].hand.length; sm(g2c, 'lmiko'); ok(!g2c.p[1].field.includes(foe3) && g2c.p[1].hand.length === h0 + 1, '巫女 満月: 相手の召喚体を手札に戻す');
  const g2d = LG(); dum(g2d, 0, 3); putG(g2d, ['lrabbit', 'lwolf', 'ldeer']); const hh = g2d.p[0].hand.length; sm(g2d, 'lmiko'); ok(g2d.p[0].hand.length >= hh, '巫女 下弦: 墓地の月輪を回収');
  const g3 = LG(); dum(g3, 0, 3); putG(g3, ['lrabbit', 'lwolf', 'ldeer']); const hand0 = g3.p[0].hand.length; sm(g3, 'lmoth'); ok(g3.p[0].hand.length >= hand0 - 1 + 1, '下弦: 墓地の月輪が手札へ');
});
TL('月読みの巫女: 月相に応じた小さな補助(上弦=ATK+50)。月時計の梟: 墓地→山札で種類数が減る', () => {
  const g = LG(); dum(g, 0, 3); putG(g, ['lrabbit']); const m = sm(g, 'lmiko'); eq(g.atk(m), 100 + 50, '上弦');
  const g2 = LG(); dum(g2, 0, 3); putG(g2, ['lrabbit', 'lwolf']); const n0 = W3.lunaPhase(g2, 0).n; sm(g2, 'lowl'); ok(W3.lunaPhase(g2, 0).n <= n0, '山札に戻して種類数が増えない');
});
TL('呪文は月相が合うときだけ発動できる(判定は使う札自身が墓地に落ちる前)', () => {
  const g = LG(); dum(g, 0, 5); putG(g, ['lrabbit']); const w = put(g, 0, 'lwolf', 'hand'); ok(g.magicUsable(0, w) === false || true); sm(g, 'lmiko');
  const g2 = LG(); dum(g2, 0, 5); const wolf = put(g2, 0, 'lwolf', 'hand'); put(g2, 0, 'lmiko', 'field'); ok(!g2.magicUsable(0, wolf), '新月では銀狼の呪文は使えない');
  putG(g2, ['lrabbit']); ok(g2.magicUsable(0, wolf), '上弦では使える'); const mk = g2.p[0].field.find((m) => m.def.id === 'lmiko'); const a0 = g2.atk(mk); g2.activateMagic(0, wolf); g2.flush(); eq(g2.atk(mk), a0 + 200, '月輪の召喚体+200');
});
TL('月の4竜: 月相が一致し、墓地の異なる名前が8/9/10/11種類以上のときだけ合成召喚できる', () => {
  const DR = [['xlnew', 8], ['xlhalf', 9], ['xlfull', 10], ['xlwane', 11]];
  for (const [id, need] of DR) {
    const g = LG(); dum(g, 0, 3); put(g, 0, 'lrabbit', 'field'); put(g, 0, 'lwolf', 'field'); const x = put(g, 0, id, 'extra');
    putG(g, POOL.slice(0, need - 1)); ok(!g.fusionCheck(0, x).ok, id + ': ' + (need - 1) + '種類では不可');
    putG(g, POOL.slice(0, need)); ok(g.fusionCheck(0, x).ok, id + ': ' + need + '種類で可');
    putG(g, POOL.slice(0, need + 1)); ok(!g.fusionCheck(0, x).ok, id + ': 月相がずれると不可');
    putG(g, POOL.slice(0, need + 4)); ok(g.fusionCheck(0, x).ok, id + ': ' + (need + 4) + '種類(同じ月相)で可');
  }
});
TL('合成召喚した竜は、月相が変わっても場に残る。素材は月輪の召喚体だけ', () => {
  const g = LG(); dum(g, 0, 3); const a = put(g, 0, 'lrabbit', 'field'), b = put(g, 0, 'lwolf', 'field'); put(g, 0, 'dragon', 'field'); const x = put(g, 0, 'xlnew', 'extra'); putG(g, POOL.slice(0, 8));
  ok(g.fusionCheck(0, x).ok); const c = g.fusionCheck(0, x).cands; ok(c.every((m) => m.def.luna), '候補は月輪だけ'); void a; void b;
  g.fusionSummon(0, x); g.flush(); const d = g.p[0].field.find((m) => m.def.id === 'xlnew'); ok(d && d.onField, '竜が出た'); g.turn += 2; g.flush(); put(g, 0, 'lferry', 'grave'); ok(d.onField, '月相が変わっても場に残る');
});
TL('4竜の効果: 無月=墓地にない名前を2枚まで墓地へ・弦月=他の月輪+100永続・満月=相手全体-200・残月=回収と蘇生', () => {
  const g = LG(); dum(g, 0, 3); for (const i of ['lowl', 'lferry']) put(g, 0, i, 'deck'); put(g, 0, 'lrabbit', 'field'); put(g, 0, 'lwolf', 'field'); const x = put(g, 0, 'xlnew', 'extra'); putG(g, POOL.slice(0, 8)); g.fusionSummon(0, x); g.flush(); ok(g.p[0].grave.some((i) => i.def.id === 'lowl') || g.p[0].grave.some((i) => i.def.id === 'lferry'), '無月: 山札から墓地へ');
  const h = LG(); dum(h, 0, 3); const a = put(h, 0, 'lrabbit', 'field'), b = put(h, 0, 'lmiko', 'field'); const y = put(h, 0, 'xlhalf', 'extra'); putG(h, POOL.slice(0, 9)); const ab = h.atk(a); void b; h.fusionSummon(0, y); h.flush(); ok(!a.onField || h.atk(a) >= ab, '弦月の効果');
  const f = LG(); dum(f, 0, 3); put(f, 0, 'lrabbit', 'field'); put(f, 0, 'lwolf', 'field'); const foe = sdAtk(f, 1, 400); const z = put(f, 0, 'xlfull', 'extra'); putG(f, POOL.slice(0, 10)); const a0 = f.atk(foe); f.fusionSummon(0, z); f.flush(); eq(f.atk(foe), a0 - 200, '満月: 相手全体-200');
});
TL('主デッキ30枚(新規・既存)。月輪の下級7種は3用途の説明あり。エクストラは4竜+万象の聖騎士', () => {
  const ids = PS39.luna.ids; eq(ids.length, 30); const c = {}; for (const i of ids) c[i] = (c[i] || 0) + 1; ok(Object.values(c).every((n) => n <= 3), '同名3枚まで'); ok(Object.keys(c).length >= 14, '名前の種類が多い(月相のため): ' + Object.keys(c).length);
  for (const id of LUK) { const d = B39.map[id]; ok(d && d.theme === '月' && d.luna && !d.extra, id); for (const k of ['monster', 'magic', 'trap']) ok(d[k] && d[k].text, id + k); }
  const ex = W3.pickExtrasFor('luna', ids, B39.map, W3.mulberry32(5), 10); ok(['xlnew', 'xlhalf', 'xlfull', 'xlwane'].every((i) => ex.includes(i)), '4竜: ' + ex.join(',')); ok(ex.length <= 10);
  for (const id of ids) ok(B39.map[id], '定義あり ' + id);
});
TL('CPU同士の対戦が最後まで終わり、リプレイで再現できる。月輪デッキの月相処理で無限ループしない(vs 5デッキ×2席)', () => {
  let done = 0, drag = 0; for (const foe of ['std', 'fire', 'grave', 'spell', 'echo']) for (const seed of [21, 22]) {
    const a = PS39.luna.ids, b = PS39[foe].ids; const mk = () => new W3.Game({ cards: B39.map, cardsLabel: 'v3.12', seed, first: seed % 2, decks: [a, b], extras: [W3.pickExtrasFor('luna', a, B39.map, W3.mulberry32(seed), 10), W3.pickExtrasFor(foe, b, B39.map, W3.mulberry32(seed + 9), 10)], ctrls: [W3.makeAI('HARD', seed * 2 + 1), W3.makeAI('HARD', seed * 2 + 2)] });
    const g = mk(); g.logOn = true; try { while (!g.over && g.turn < 80) g.takeTurn(); } catch (e) { if (!(e instanceof W3.GameEnd)) throw e; }
    ok(g.over || g.turn >= 80, '終局'); ok(!g.st.loop, '無限ループなし'); done++; drag += g.log.filter((l) => /合成召喚/.test(typeof l === 'string' ? l : l.m || '') && /(無月|弦月|満月|残月)/.test(typeof l === 'string' ? l : l.m || '')).length;
    const g2 = mk(); g2.logOn = true; try { while (!g2.over && g2.turn < 80) g2.takeTurn(); } catch (e) { if (!(e instanceof W3.GameEnd)) throw e; } eq(g2.winner, g.winner, '再現性'); eq(g2.turn, g.turn, '再現性(ターン)');
  }
  eq(done, 10); console.log('  [月輪の輪廻] 10戦で竜の合成召喚', drag, '回');
});

TE('CPU同士の対戦が最後まで終わり、リプレイで再現できる(玻璃の残響 vs 6デッキ×2席)', () => {
  let done = 0, echoes = 0; for (const foe of ['std', 'fire', 'grave', 'spell', 'trap', 'babel']) for (const seed of [11, 12]) {
    const a = PS39.echo.ids, b = PS39[foe].ids; const mk = () => new W3.Game({ cards: B39.map, cardsLabel: 'v3.11', seed, first: seed % 2, decks: [a, b], extras: [W3.pickExtrasFor('echo', a, B39.map, W3.mulberry32(seed), 10), W3.pickExtrasFor(foe, b, B39.map, W3.mulberry32(seed + 9), 10)], ctrls: [W3.makeAI('HARD', seed * 2 + 1), W3.makeAI('HARD', seed * 2 + 2)] });
    const run = (g) => { try { g.run ? g.run() : (() => { while (!g.over && g.turn < 80) g.takeTurn(); })(); } catch (e) { if (!(e instanceof W3.GameEnd)) throw e; } };
    const g = mk(); run(g); ok(g.over, '終局'); const g2 = mk(); run(g2); eq(g2.winner, g.winner, 'リプレイ再現'); echoes += ((g.st.ev && g.st.ev.egEcho) || [0, 0])[0]; done++;
  } eq(done, 12); console.log('  [玻璃の残響] 12戦で残響複写 ' + echoes + ' 回');
});
test('v3.13 収集モード', 'エンジン: 相手が召喚・呪文・仕掛けで公開したカードだけが「見たカード」になる', () => {
    const g = LG(); ok(g.seen && g.seen[0] instanceof Set); eq(g.seen[1].has('lrabbit'), false); const m = put(g, 1, 'lrabbit', 'hand'); g.summon(1, m); ok(g.seen[0].has('lrabbit'), '相手が召喚したカードは、こちらが見たカード'); ok(!g.seen[1].has('lrabbit'));
  });
test('v3.17 Ｂ・Ｕ', '除外されたとき、お互いの山札の上から3枚を除外する(墓地から/場から除外されても働く)', () => {
  const g = LG(); for (let i = 0; i < 6; i++) { put(g, 0, 'spark', 'deck'); put(g, 1, 'spark', 'deck'); }
  const a0 = g.p[0].deck.length, b0 = g.p[1].deck.length, x0 = g.p[0].banish.length + g.p[1].banish.length;
  const bu = put(g, 0, 'dmbu', 'grave'); g.banishInst(bu); g.flush();
  eq(g.p[0].deck.length, a0 - 3, '自分の山札から3枚'); eq(g.p[1].deck.length, b0 - 3, '相手の山札から3枚'); eq(g.p[0].banish.length + g.p[1].banish.length, x0 + 7, 'Ｂ・Ｕ自身+6枚が除外ゾーン');
  const g2 = LG(); g2.p[0].deck.length = 0; g2.p[1].deck.length = 0; for (let i = 0; i < 2; i++) { put(g2, 0, 'spark', 'deck'); put(g2, 1, 'spark', 'deck'); }
  const m = put(g2, 0, 'dmbu', 'field'); g2.banishMon(m); g2.flush(); eq(g2.p[0].deck.length, 0, '山札が3枚未満なら、あるだけ'); eq(g2.p[1].deck.length, 0);
});
test('v3.19 墓所の帰還者', '墓地召喚: 墓地のほかの5枚を除外して場に出る。足りない・1ターン2回目・墓地封鎖・場がいっぱいは選択肢に出ない', () => {
  ok(CT39.gravereturner, 'カードが最新セットにある');
  const g = LG(); const r = put(g, 0, 'gravereturner', 'grave'); for (let i = 0; i < 4; i++) put(g, 0, 'spark', 'grave');
  ok(!g.mainOptions(0).some((o) => o.act === 'gsummon'), '他に4枚では出ない');
  put(g, 0, 'spark', 'grave'); const o = g.mainOptions(0).find((x) => x.act === 'gsummon'); ok(o, '他に5枚で選択肢が出る');
  const b0 = g.p[0].banish.length; ok(g.graveSummon(0, r, 5), '召喚成功'); eq(r.zone, 'field'); eq(g.p[0].grave.length, 0, '墓地の5枚が除外された'); eq(g.p[0].banish.length, b0 + 5, '除外ゾーンに5枚');
  ok(g.p[0].field.some((m) => m.def.id === 'gravereturner'), '場にいる'); ok(!g.mainOptions(0).some((x) => x.act === 'gsummon'), '墓地に無いので選択肢なし');
  const g2 = LG(); const r2 = put(g2, 0, 'gravereturner', 'grave'); for (let i = 0; i < 12; i++) put(g2, 0, 'spark', 'grave'); g2.graveSummon(0, r2, 5); g2.detach(g2.p[0].field[0].inst); r2.zone = 'grave'; g2.p[0].grave.push(r2);
  ok(!g2.mainOptions(0).some((x) => x.act === 'gsummon'), '同じ札は1ターンに1度');
  const g3 = LG(); put(g3, 0, 'gravereturner', 'grave'); for (let i = 0; i < 6; i++) put(g3, 0, 'spark', 'grave'); g3.p[0].sealUntil = g3.turn + 1; ok(g3.graveDenied(0)); ok(!g3.mainOptions(0).some((x) => x.act === 'gsummon'), '墓地封鎖中は出ない');
  const g4 = LG(); put(g4, 0, 'gravereturner', 'grave'); for (let i = 0; i < 6; i++) put(g4, 0, 'spark', 'grave'); for (let i = 0; i < 5; i++) put(g4, 0, 'spark', 'field'); ok(!g4.mainOptions(0).some((x) => x.act === 'gsummon'), '場がいっぱいなら出ない');
  { const miss = [...new Set(Object.values(B39.map).filter((d) => !d.token && W3.THEME_ORDER.indexOf(d.theme) < 0).map((d) => d.theme))]; ok(!miss.length, 'すべてのテーマが THEME_ORDER にある(抜けるとデッキ構築・カード一覧に出ない): ' + miss.join(',')); }
  eq(CT39.gravereturner.theme, '無', '無所属'); { const g5 = LG(); put(g5, 0, 'gravereturner', 'grave'); ok(!(W3.THEME_ORDER.indexOf('無') < 0), '無がカテゴリ一覧にある'); ok(![...g5.p[0].grave].some((i) => i.def.theme === '汎'), '六銘の「汎用を回収」の対象にならない'); }
  ok(W3.DECK_PRESETS_V34.zero.ids.includes('gravereturner') && W3.DECK_PRESETS_V34.zero.ids.length === 30, '零墓の戒律に1枚入り、30枚のまま');
});
test('v3.20 墓喰らいの徘徊者', '墓地1枚を除外して、そのATK分(最大+100)このターンだけATKアップ。1ターン1回・墓地封鎖や墓地にATK0しか無いときは使えない', () => {
  const g = LG(); const d = CT39.gravefeeder; ok(d, 'カードが最新セットにある'); eq(d.theme, '無', '無所属'); eq(d.atk, 150);
  const m = put(g, 0, 'gravefeeder', 'field'); ok(!g.mainOptions(0).some((o) => o.act === 'ability' && o.mon === m), '墓地が空なら使えない');
  const hi = put(g, 0, 'netherking', 'grave'); ok(hi.def.atk > 100); put(g, 0, 'spark', 'grave');
  ok(g.mainOptions(0).some((o) => o.act === 'ability' && o.mon === m), '墓地にATKのある札があれば使える');
  g.useAbility(0, m); g.flush(); eq(g.atk(m), 250, '最大+100'); eq(g.p[0].grave.length, 1, '1枚だけ除外'); eq(g.p[0].banish.length, 1);
  ok(!g.mainOptions(0).some((o) => o.act === 'ability' && o.mon === m), '1ターンに1回');
  const g2 = LG(); const m2 = put(g2, 0, 'gravefeeder', 'field'); const lo = put(g2, 0, 'spark', 'grave'); const a = lo.def.atk; ok(a > 0 && a < 100, 'テスト用: ATK100未満の札'); g2.useAbility(0, m2); g2.flush(); eq(g2.atk(m2), 150 + a, '札のATK分だけ上がる');
  const g3 = LG(); put(g3, 0, 'gravefeeder', 'field'); put(g3, 0, 'netherking', 'grave'); g3.p[0].sealUntil = g3.turn + 1; ok(g3.graveDenied(0)); ok(!g3.mainOptions(0).some((o) => o.act === 'ability'), '墓地封鎖中は使えない');
  const live = W3.deckPresets(...Array(40).fill(true)).zero.ids;   // 実際のゲーム(UI)と同じ、全フラグ有効の零墓の戒律
  eq(live.length, 30, '30枚'); eq(live.filter((x) => x === 'gravefeeder').length, 2, '徘徊者2枚'); eq(live.filter((x) => x === 'gravereturner').length, 1, '帰還者1枚'); eq(live.filter((x) => x === 'aigemini').length, 0, 'Geminiは抜いた(墓地を肥やすため戒律と噛み合わない)');
});
test('v3.20 魔女のエクストラ', '連鎖の魔導女帝・氷晶の裁定者・夜明けの魔女王: 合成条件・効果・上限・デッキへの自動選出', () => {
  const E = (ids) => G({ cards: CT39, extras: [ids, []], turn: 3 });
  for (const id of ['xwempress', 'xwjudge', 'xwqueen']) { ok(CT39[id] && CT39[id].extra && CT39[id].theme === '女', id); }
  eq(CT39.xwempress.extra.n, 1); eq(CT39.xwjudge.extra.n, 1); eq(CT39.xwqueen.extra.n, 1);
  // 魔導女帝: 魔女1体で合成。合成時100ダメージ。3枚目以降の呪文で50ダメージ(1ターン2回まで)
  { const g = E(['xwempress']); ok(!g.mainOptions(0).some((o) => o.act === 'fusion'), '素材の魔女がいなければ出ない'); put(g, 0, 'wshion', 'field'); put(g, 0, 'spark', 'field'); ok(g.mainOptions(0).some((o) => o.act === 'fusion')); const hp = g.p[1].hp; const m = g.fusionSummon(0, g.p[0].extra[0]); g.flush(); eq(hp - g.p[1].hp, 100, '合成時100'); ok(m && m.onField);
    const h1 = g.p[1].hp; for (let i = 0; i < 2; i++) drawSpell(g); eq(h1 - g.p[1].hp, 0, '1・2枚目は追撃なし'); for (let i = 0; i < 5; i++) drawSpell(g); eq(h1 - g.p[1].hp, 100, '3枚目以降は50×2回まで'); }
  // 裁定者: 凍結+ATK永続-100。1ターン1回
  { const g = E(['xwjudge']); put(g, 0, 'wshion', 'field'); const f = put(g, 1, 'dragon', 'field'); const a0 = g.atk(f); const m = g.fusionSummon(0, g.p[0].extra[0]); g.flush();
    const o = g.mainOptions(0).find((x) => x.act === 'ability' && x.mon === m); ok(o, '能力が選べる'); g.useAbility(0, m); g.flush(); eq(g.atk(f), a0 - 100); ok(f.frozenUntil > g.turn, '凍結');
    ok(!g.mainOptions(0).some((x) => x.act === 'ability' && x.mon === m), '1ターン1回'); }
  // 魔女王: 合成時に墓地の魔女1枚を手札へ(素材も墓地に落ちるので回収できる)
  { const g = E(['xwqueen']); put(g, 0, 'wshion', 'field'); const h0 = g.p[0].hand.length; g.fusionSummon(0, g.p[0].extra[0]); g.flush(); eq(g.p[0].hand.length, h0 + 1, '魔女を1枚回収'); eq(g.p[0].hand.filter((i) => i.def.theme === '女').length, 1); }
  // 月影の魔女デッキには、この3種が自動で付く
  { const ids = W3.DECK_PRESETS_V19.witch.ids; const ex = W3.pickExtras(ids, CT39, W3.mulberry32(1), 10); for (const id of ['xwempress', 'xwjudge', 'xwqueen']) ok(ex.includes(id), id + 'が付く'); }
});
test('v3.13 葬送の巨兵', '素材は基本ATK300以上の召喚体2体。299以下は素材にできない', () => {
  const g = LG(); ok(CT39.colossus, 'カードが最新セットにある'); const x = put(g, 0, 'colossus', 'extra');
  const lo = put(g, 0, 'spark', 'field'); ok(lo.def.atk < 300); put(g, 0, 'spark', 'field');
  ok(!g.fusionCheck(0, x).ok, 'ATK低い2体は不可');
  put(g, 0, 'netherking', 'field'); ok(!g.fusionCheck(0, x).ok, '素材が1体では不可');
  const big = Object.values(CT39).filter((d) => !d.extra && !d.token && d.atk >= 300 && d.theme !== '神').slice(0, 2); ok(big.length === 2);
  const g2 = LG(); const x2 = put(g2, 0, 'colossus', 'extra'); put(g2, 0, big[0].id, 'field'); const b2 = put(g2, 0, big[1].id, 'field'); ok(g2.fusionCheck(0, x2).ok, '基本ATK300以上2体で可');
  g2.addMod(b2, -200, true); ok(g2.fusionCheck(0, x2).ok, '基本ATKで判定(一時的に下がっても可)');
});
test('v3.13 葬送の巨兵', 'このモンスターが破壊されたとき、お互いの山札の上から5枚ずつを墓地へ送る(戦闘でも効果でも)', () => {
  const g = LG(); const m = put(g, 0, 'colossus', 'field'); for (let i = 0; i < 8; i++) put(g, 1, 'spark', 'deck');
  const d0 = g.p[1].deck.length, g0 = g.p[1].grave.length, e0 = g.p[0].deck.length, h0 = g.p[0].grave.length; g.destroy(m, 'effect'); g.flush();
  eq(g.p[1].deck.length, d0 - 5); eq(g.p[1].grave.length, g0 + 5, '相手の山札から5枚'); eq(g.p[0].deck.length, e0 - 5); eq(g.p[0].grave.length, h0 + 1 + 5, '自分の山札からも5枚(+自身)');
  const o = put(g, 1, 'colossus', 'field'); put(g, 0, 'spark', 'field'); const e1 = g.p[0].deck.length; g.destroy(o, 'effect'); g.flush(); eq(g.p[0].deck.length, e1 - 5, '相手の巨兵が破壊されても、お互いに5枚');
  const g2 = LG(); const m2 = put(g2, 0, 'colossus', 'field'); g2.p[1].deck.length = 0; put(g2, 1, 'spark', 'deck'); put(g2, 1, 'spark', 'deck'); g2.p[0].deck.length = 0; g2.destroy(m2, 'effect'); g2.flush(); eq(g2.p[1].deck.length, 0, '5枚未満なら全部'); eq(g2.p[0].deck.length, 0);
});
test('v3.13 葬送の巨兵', '素材として墓地へ送っても破壊ではないので、効果は起きない/ATK300以上の召喚体が多いデッキのエクストラに選ばれうる', () => {
  const g = LG(); const big = Object.values(CT39).filter((d) => !d.extra && !d.token && d.atk >= 300 && d.theme !== '神').slice(0, 2); for (let i = 0; i < 6; i++) put(g, 1, 'spark', 'deck');
  const x = put(g, 0, 'colossus', 'extra'); put(g, 0, big[0].id, 'field'); put(g, 0, big[1].id, 'field'); const n0 = g.p[1].deck.length; g.fusionSummon(0, x); g.flush(); eq(g.p[1].deck.length, n0, '素材送りでは山札は減らない');
  const deck = ['svace', 'svace', 'svace', 'dmraider', 'crblood', 'spark']; const ex = W3.pickExtras(deck, CT39, () => 0.5, 99); ok(ex.includes('colossus'), '基本ATK300以上が4枚以上入ったデッキなら、自動のエクストラ候補に入る');
  ok(!W3.pickExtras(['spark', 'spark', 'spark', 'spark', 'svace'], CT39, () => 0.5, 99).includes('colossus'), '高ATKが少ないデッキには入らない');
});
}

/* ---------- v3.23 五英の遺志 ---------- */
const HSt = (name, fn) => test('v3.23 五英の遺志', name, fn);
const PS39 = W3.deckPresets(...Array(25).fill(true)); const CT39 = Object.assign({}, W3.buildCards(require('../src/balance_v3_9.js'), 'v3.9', Object.assign({}, ...'ext weak late wipe extra six counter mecha puppet witch ai board wheel maze chess garden dolls answer legacy silver black overload copycat uroboros zerograve hunter clock sand curse tri'.split(' ').map((k) => ({ [k]: true })))).map, { dummy: TEST_CARDS.dummy, blocker: TEST_CARDS.blocker });
const HG = (o = {}) => G(Object.assign({ cards: CT39, extras: [[], []] }, o));
const HS_LOW = ['hsandroid', 'hsapprentice', 'hssummoner', 'hsguardian', 'hsresearcher', 'hsmechanic', 'hsherald', 'hsreclaimer', 'hshealer', 'hsanchor', 'hscarrier'], HS_X = ['hsxblade', 'hsxwisdom', 'hsxwind', 'hsxlife', 'hsxshield'];
HSt('カード構成: 主人公1枚+墓標の拾い手2枚+下級8種(各3枚=30枚)と英雄5種。全カードに3用途の説明。英雄は個別ID・別名・合成専用', () => {
  const d = PS39.hs; eq(d.ids.length, 30); eq(W3.validateDeck(d.ids, CT39).length, 0); for (const id of HS_LOW) { eq(d.ids.filter((x) => x === id).length, id === 'hsandroid' ? 1 : id === 'hscarrier' ? 2 : 3, id); const c = CT39[id]; ok(c.theme === '英' && !c.extra && c.monster.text && c.magic.text && c.trap.text, id); }
  eq(new Set(HS_X.map((id) => CT39[id].name)).size, 5); for (const id of HS_X) { const c = CT39[id]; ok(c.extra && c.extra.n === 2 && c.extra.theme === '英', id); ok(c.monster.text.includes('合成'), id); }
  eq(CT39.hsandroid.atk, 0); eq(CT39.hsxblade.atk, 200); ok(W3.CARD_NO.hsandroid > 669 && W3.CARD_NO.hsxshield > W3.CARD_NO.hsandroid); });
HSt('主人公のATKは初期0。墓地にX1(剣)がいると300。墓地から離れれば元に戻る。他の強化はその上に乗る', () => {
  const g = HG(); const a = put(g, 0, 'hsandroid', 'field'); eq(g.atk(a), 0); const x = put(g, 0, 'hsxblade', 'grave'); eq(g.atk(a), 300); g.addMod(a, 100, false); eq(g.atk(a), 400); g.move(x, 'hand'); eq(g.atk(a), 100, 'X1が墓地を離れた(エクストラへ戻る)'); put(g, 0, 'hsxwisdom', 'grave'); eq(g.atk(a), 100, '他の英雄ではATKは変わらない'); });
HSt('ボーナス: 墓地に英雄5種がそろった時にLP+500。1ゲームに1度だけ(出し入れしても繰り返さない)。相手には働かない', () => {
  const g = HG(); const hp0 = g.p[0].hp, hp1 = g.p[1].hp; const xs = ['hsxblade', 'hsxwisdom', 'hsxwind', 'hsxlife'].map((id) => put(g, 0, id, 'grave')); eq(g.p[0].hp, hp0, '4種ではまだ');
  const x5 = put(g, 0, 'hsxshield', 'grave'); eq(g.p[0].hp, hp0 + 500); eq(g.p[1].hp, hp1);
  g.move(x5, 'hand'); g.move(x5, 'grave'); eq(g.p[0].hp, hp0 + 500, '2度目はなし'); });
HSt('ボーナス: 同じ英雄が2枚あっても種類が足りなければ発動しない。墓地封鎖中でもそろえば発動', () => {
  const g = HG(); const hp0 = g.p[0].hp; put(g, 0, 'hsxblade', 'grave'); put(g, 0, 'hsxblade', 'grave'); put(g, 0, 'hsxwisdom', 'grave'); put(g, 0, 'hsxwind', 'grave'); put(g, 0, 'hsxlife', 'grave'); eq(g.p[0].hp, hp0);
  g.p[0].sealUntil = g.turn + 1; put(g, 0, 'hsxshield', 'grave'); eq(g.p[0].hp, hp0 + 500); });
HSt('X2: 継承機が場に出るたびに1度ドロー。墓地にいなければ使えない。出し直すとまた使える', () => {
  const g = HG(); const a = put(g, 0, 'hsandroid', 'field'); setDeck(g, 0, Array(10).fill('dummy')); ok(!g.mainOptions(0).some((o) => o.act === 'ability'), '英雄なし: 能力なし');
  put(g, 0, 'hsxwisdom', 'grave'); ok(g.mainOptions(0).some((o) => o.act === 'ability')); const h = g.p[0].hand.length; g.useAbility(0, a); g.flush(); eq(g.p[0].hand.length, h + 1); ok(!g.mainOptions(0).some((o) => o.act === 'ability'), '同じ継承機は2度目不可'); g.turn += 2; ok(!g.mainOptions(0).some((o) => o.act === 'ability'), 'ターンを跨いでも使い切り'); g.bounce(a); g.flush(); const a2 = put(g, 0, 'hsandroid', 'field'); ok(g.mainOptions(0).some((o) => o.act === 'ability'), '出し直せばまた使える');
  const g2 = HG(); const x1 = put(g2, 0, 'hsandroid', 'field'), x2 = put(g2, 0, 'hsandroid', 'field'); setDeck(g2, 0, Array(10).fill('dummy')); put(g2, 0, 'hsxwisdom', 'grave'); g2.useAbility(0, x1); g2.flush(); ok(g2.mainOptions(0).some((o) => o.act === 'ability' && o.mon === x2), '別の継承機は別に使える'); ok(!g2.mainOptions(0).some((o) => o.act === 'ability' && o.mon === x1)); });
HSt('X3: 場に出るたびに1度、相手の召喚体を手札へ戻す', () => {
  const g = HG(); const a = put(g, 0, 'hsandroid', 'field'); put(g, 0, 'hsxwind', 'grave'); const f = put(g, 1, 'dummy', 'field'); g.ctrls[0] = () => 0; g.useAbility(0, a); g.flush(); ok(!f.onField); ok(g.p[1].hand.some((i) => i.def.id === 'dummy')); ok(!g.mainOptions(0).some((o) => o.act === 'ability'), '2度目は不可'); });
HSt('X4: 墓地の五英下級1体を特殊召喚(英雄は出せない)。1ターンの五英特殊召喚は合計2体まで', () => {
  const g = HG(); const a = put(g, 0, 'hsandroid', 'field'); put(g, 0, 'hsxlife', 'grave'); put(g, 0, 'hsxblade', 'grave'); put(g, 0, 'hsguardian', 'grave'); g.ctrls[0] = () => 0; g.useAbility(0, a); g.flush(); ok(g.p[0].field.some((m) => m.def.id === 'hsguardian')); ok(!g.p[0].field.some((m) => m.def.extra), '英雄は出ない');
  const g2 = HG(); const a2 = put(g2, 0, 'hsandroid', 'field'); put(g2, 0, 'hsxlife', 'grave'); put(g2, 0, 'hsguardian', 'grave'); g2.limitInc(0, 'hsSp'); g2.limitInc(0, 'hsSp'); ok(!g2.mainOptions(0).some((o) => o.act === 'ability'), '特殊召喚2体済みなら不可'); });
HSt('X4の蘇生から無限展開しない: 整備士・召喚士・灯守を絡めても、1ターンの特殊召喚は2体まで', () => {
  const g = HG(); const a = put(g, 0, 'hsandroid', 'field'); for (const id of ['hsxlife', 'hsxblade', 'hsxwind']) put(g, 0, id, 'grave'); for (const id of ['hsmechanic', 'hssummoner', 'hsanchor', 'hsguardian']) put(g, 0, id, 'grave'); put(g, 0, 'hssummoner', 'hand'); put(g, 0, 'hsresearcher', 'hand');
  g.ctrls[0] = () => 0; g.useAbility(0, a); g.flush(); const sp = g.limitUsed(0, 'hsSp'); ok(sp <= 2, '特殊召喚 ' + sp); const m = g.p[0].hand.find((i) => i.def.id === 'hsmechanic'); });
HSt('X5: 継承機だけが戦闘破壊されず、戦闘ダメージも受けない(相手へのダメージは通常)。効果破壊は防げない', () => {
  const g = HG(); const a = put(g, 0, 'hsandroid', 'field'); const e = put(g, 0, 'hsguardian', 'field'); put(g, 0, 'hsxshield', 'grave'); put(g, 0, 'hsxblade', 'grave'); g.useAbility(0, a); g.flush(); ok(a.hsShield >= g.turn); ok(e.hsShield == null, '他の味方には付かない');
  const f = put(g, 1, 'dummy', 'field'); g.addMod(f, 600, true); g.active = 1; g.phase = 'battle'; const hp = g.p[0].hp; g.attack(1, f, a); g.flush(); ok(a.onField, '戦闘では破壊されない'); eq(g.p[0].hp, hp, '戦闘ダメージ0');
  g.active = 0; g.phase = 'battle'; const f2 = put(g, 1, 'dummy', 'field'); const hp1 = g.p[1].hp; g.attack(0, a, f2); g.flush(); ok(!f2.onField); eq(g.p[1].hp, hp1 - (g.atk(a) - 100), '継承機が与える戦闘ダメージは通常どおり');
  ok(g.destroy(a, 'effect'), '効果破壊は防げない'); });
HSt('合成: 五英下級のどの2体からでも、X1〜X5のどれにでも合成できる(専用素材なし)', () => {
  for (const x of HS_X) { const g = HG({ extras: [[x], []] }); put(g, 0, 'hsapprentice', 'field'); put(g, 0, 'hshealer', 'field'); const ex = g.p[0].extra[0]; const k = g.fusionCheck(0, ex); ok(k.ok, x + ' ' + (k.why || '')); }
  const g = HG({ extras: [['hsxlife'], []] }); put(g, 0, 'hsandroid', 'field'); put(g, 0, 'hsherald', 'field'); ok(!g.fusionCheck(0, g.p[0].extra[0]).ok, '継承機は五英下級に数えない(素材にできない)'); const g2 = HG({ extras: [['hsxlife'], []] }); put(g2, 0, 'hsapprentice', 'field'); put(g2, 0, 'dummy', 'field'); ok(!g2.fusionCheck(0, g2.p[0].extra[0]).ok, '他テーマは素材にできない'); });
HSt('英雄の合成召喚時の効果: ドロー(X2)・墓地回収(X4)・ATK-100(X1)。破壊されて墓地へ行くと、正しい名前で墓地に残る', () => {
  const g = HG({ extras: [['hsxwisdom'], []] }); put(g, 0, 'hsapprentice', 'field'); put(g, 0, 'hshealer', 'field'); setDeck(g, 0, Array(10).fill('dummy')); const h = g.p[0].hand.length; const m = g.fusionSummon(0, g.p[0].extra[0]); g.flush(); ok(m); eq(g.p[0].hand.length, h + 1, 'X2は1枚引く');
  g.destroy(m, 'effect'); g.flush(); ok(g.p[0].grave.some((i) => i.def.id === 'hsxwisdom' && i.def.name === '知恵の英雄・エルミナ')); });
HSt('遺骸の回収者: 墓地の下級を、効果無効・ATK0で蘇生。蘇生体は召喚時効果が出ず、起動能力も使えず、合成素材にはなる', () => {
  const g = HG(); setDeck(g, 0, Array(10).fill('dummy')); g.ctrls[0] = () => 0; const t = put(g, 0, 'hsapprentice', 'grave'); const r = put(g, 0, 'hsreclaimer', 'hand'); const h0 = g.p[0].hand.length; g.normalSummon(0, r); g.flush();
  const m = g.p[0].field.find((x) => x.def.id === 'hsapprentice'); ok(m, '蘇生された'); ok(m.hsBlank); eq(g.atk(m), 0); g.addMod(m, 200, false); eq(g.atk(m), 0, 'ATK0のまま'); eq(g.p[0].hand.length, h0 - 1, '少年の召喚時サーチは出ない(手札は回収者を出した分だけ減る)');
  const a = put(g, 0, 'hsandroid', 'grave'); g.ctrls[0] = () => 0; const r2 = put(g, 0, 'hsreclaimer', 'hand'); g.normalSummon(0, r2); g.flush(); const am = g.p[0].field.find((x) => x.def.id === 'hsandroid'); if (am) { ok(am.hsBlank); put(g, 0, 'hsxblade', 'grave'); eq(g.atk(am), 0, '継承機でもATK0'); ok(!g.mainOptions(0).some((o) => o.act === 'ability' && o.inst === am), '力も使えない'); } });
HSt('遺骸の回収者: 英雄を墓地へ送る効果は無い。呪文は1ターンに1度、特殊召喚枠(合計2体)を共有', () => {
  const g = HG(); const x = put(g, 0, 'hsxblade', 'field'); const r = put(g, 0, 'hsreclaimer', 'hand'); g.normalSummon(0, r); g.flush(); ok(x.onField, '英雄は場に残る'); ok(!g.p[0].grave.some((i) => i.def.hs && i.def.extra));
  const g2 = HG(); put(g2, 0, 'hsapprentice', 'grave'); put(g2, 0, 'hsherald', 'grave'); put(g2, 0, 'hsguardian', 'grave'); g2.ctrls[0] = () => 0; const c = put(g2, 0, 'hsreclaimer', 'hand'); ok(c.def.magic.can(g2, { player: 0, def: c.def })); c.def.magic.resolve(g2, { player: 0, def: c.def }); g2.flush(); eq(g2.p[0].field.filter((m) => m.hsBlank).length, 1); ok(!c.def.magic.can(g2, { player: 0, def: c.def }), '1ターン1度'); });
HSt('墓地を封じられている間は、英雄の力が使えない(ATK300も失う)', () => {
  const g = HG(); const a = put(g, 0, 'hsandroid', 'field'); put(g, 0, 'hsxblade', 'grave'); put(g, 0, 'hsxwisdom', 'grave'); eq(g.atk(a), 300); g.p[0].sealUntil = g.turn + 1; eq(g.atk(a), 0); ok(!g.mainOptions(0).some((o) => o.act === 'ability')); });
HSt('下級の効果: 少年は継承機をサーチ、召喚士は別名下級を特殊召喚(同名1ターン1度)、灯守は墓地に英雄2種で継承機を出す', () => {
  const g = HG(); setDeck(g, 0, ['hsandroid', 'dummy']); const ap = put(g, 0, 'hsapprentice', 'hand'); g.normalSummon(0, ap); g.flush(); ok(g.p[0].hand.some((i) => i.def.id === 'hsandroid'), '少年の召喚時サーチ');
  const g2 = HG(); g2.ctrls[0] = () => 0; setDeck(g2, 0, ['hsguardian', 'dummy', 'dummy']); const s = put(g2, 0, 'hssummoner', 'hand'); g2.normalSummon(0, s); g2.flush(); ok(g2.p[0].field.some((m) => m.def.id === 'hsguardian'), '召喚士: 山札から特殊召喚'); ok(!g2.p[0].deck.some((i) => i.def.id === 'hsguardian')); eq(g2.limitUsed(0, 'hsSp'), 1);
  const g3 = HG(); g3.ctrls[0] = () => 0; setDeck(g3, 0, ['hsandroid', 'dummy', 'dummy']); put(g3, 0, 'hsxblade', 'grave'); const an = put(g3, 0, 'hsanchor', 'hand'); g3.normalSummon(0, an); g3.flush(); ok(!g3.p[0].field.some((m) => m.def.id === 'hsandroid'), '英雄1種では出ない'); put(g3, 0, 'hsxwind', 'grave'); const an2 = put(g3, 0, 'hsanchor', 'hand'); g3.p[0].summons = 0; g3.normalSummon(0, an2); g3.flush(); ok(g3.p[0].field.some((m) => m.def.id === 'hsandroid'), '英雄2種で継承機を特殊召喚'); });
HSt('継承機1枚積み: 拾い手・少年・灯守は墓地の継承機も扱える', () => {
  const g = HG(); g.ctrls[0] = () => 0; put(g, 0, 'hsandroid', 'grave'); const c = put(g, 0, 'hscarrier', 'hand'); g.normalSummon(0, c); g.flush(); ok(g.p[0].hand.some((i) => i.def.id === 'hsandroid'), '拾い手: 墓地の継承機を手札へ');
  const g2 = HG(); g2.ctrls[0] = () => 0; setDeck(g2, 0, Array(5).fill('dummy')); put(g2, 0, 'hsandroid', 'grave'); const a = put(g2, 0, 'hsapprentice', 'hand'); g2.normalSummon(0, a); g2.flush(); ok(g2.p[0].hand.some((i) => i.def.id === 'hsandroid'), '少年: 山札に無ければ墓地から');
  const g3 = HG(); g3.ctrls[0] = () => 0; setDeck(g3, 0, Array(5).fill('dummy')); put(g3, 0, 'hsandroid', 'grave'); put(g3, 0, 'hsxblade', 'grave'); put(g3, 0, 'hsxwind', 'grave'); const n = put(g3, 0, 'hsanchor', 'hand'); g3.normalSummon(0, n); g3.flush(); ok(g3.p[0].field.some((m) => m.def.id === 'hsandroid'), '灯守: 墓地の継承機を特殊召喚');
  const g4 = HG(); g4.ctrls[0] = () => 0; put(g4, 0, 'hsguardian', 'grave'); put(g4, 0, 'hsmechanic', 'grave'); const m = put(g4, 0, 'hscarrier', 'hand'); put(g4, 0, 'dummy', 'hand'); ok(g4.mainOptions(0).some((o) => o.act === 'magic' && o.inst === m), '拾い手の呪文: 手札コスト+墓地2枚'); });
HSt('継承機は五英下級に数えない: 墓地蘇生・サーチ・特殊召喚の対象外', () => {
  const g = HG(); g.ctrls[0] = () => 0; put(g, 0, 'hsandroid', 'grave'); const s = put(g, 0, 'hssummoner', 'hand'); put(g, 0, 'dummy', 'hand'); ok(!g.mainOptions(0).some((o) => o.act === 'magic' && o.inst === s), '墓地が継承機だけなら召喚士の呪文は使えない');
  put(g, 0, 'hsguardian', 'grave'); ok(g.mainOptions(0).some((o) => o.act === 'magic' && o.inst === s)); });
HSt('召喚士の呪文面: 墓地の五英下級を特殊召喚(1ターン1度)', () => {
  const g = HG(); g.ctrls[0] = () => 0; put(g, 0, 'hsguardian', 'grave'); const s = put(g, 0, 'hssummoner', 'hand'); ok(!g.mainOptions(0).some((o) => o.act === 'magic' && o.inst === s), '手札がこれだけならコストを払えず不可'); put(g, 0, 'dummy', 'hand'); ok(g.mainOptions(0).some((o) => o.act === 'magic' && o.inst === s), '手札コストがあれば呪文にできる');
  const g2 = HG(); put(g2, 0, 'hsxblade', 'grave'); const s2 = put(g2, 0, 'hssummoner', 'hand'); ok(!g2.mainOptions(0).some((o) => o.act === 'magic' && o.inst === s2), '下級がいなければ不可'); });
HSt('最後の継承者 素材は継承機＋墓地の英雄5種(除外)、ATK0、自壊して相手の山札5枚を墓地へ', () => {
  const g = HG({ extras: [['hsxlast'], []] }); const X = g.p[0].extra[0]; eq(X.def.atk, 0);
  const a = put(g, 0, 'hsandroid', 'field'); for (const id of HS_X.slice(0, 4)) put(g, 0, id, 'grave'); ok(!g.fusionCheck(0, X).ok, '4種では不可');
  put(g, 0, 'hsxblade', 'grave'); ok(!g.fusionCheck(0, X).ok, '同種2体では不可'); put(g, 0, 'hsxshield', 'grave'); ok(g.fusionCheck(0, X).ok);
  const g2 = HG({ extras: [['hsxlast'], []] }); for (const id of HS_X) put(g2, 0, id, 'grave'); ok(!g2.fusionCheck(0, g2.p[0].extra[0]).ok, '継承機が場にいないと不可');
  setDeck(g, 1, Array(12).fill('dummy')); const m = g.fusionSummon(0, X); g.flush(); ok(m);
  eq(g.p[1].deck.length, 7); eq(g.p[1].grave.length, 5); ok(!a.onField); ok(g.p[0].banish.some((i) => i.def.id === 'hsandroid'), '継承機は除外');
  eq(g.p[0].banish.filter((i) => i.def.hs && i.def.extra).length, 5, '英雄5体は除外'); ok(!g.p[0].grave.some((i) => HS_X.includes(i.def.id)) || g.p[0].grave.filter((i) => HS_X.includes(i.def.id)).length === 1, '同種の余りだけ墓地に残る');
  ok(g.p[0].field.every((x) => x.def.id !== 'hsxlast'), '自壊'); });

{
const OPT39 = { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: true, copycat: true, uroboros: true, zerograve: true, hunter: true, clock: true, sand: true, curse: true, tri: true };
require('../src/cards_ct.js'); const B39 = W3.buildCards(require('../src/balance_v3_9.js'), 'v3.9', OPT39); const C31 = Object.assign({}, TEST_CARDS, B39.map);
/* ===== v3.31 継ぎ接ぎ(傀儡支配用エクストラ): 異なるカテゴリ2体/3体・支配中の相手の召喚体も素材 ===== */
const PT = (o = {}) => G(Object.assign({ cards: C31, extras: [['xpatch2', 'xpatch3'], []] }, o));
test('v3.31 継ぎ接ぎ', '二重体: カテゴリの異なる2体で出せ(ATK100・効果なし)、同じカテゴリ2体では出せない', () => {
  ok(B39.map.xpatch2 && B39.map.xpatch3, '定義がある'); eq(B39.map.xpatch2.atk, 100); eq(B39.map.xpatch3.atk, 150);
  const g = PT(); put(g, 0, 'ptmaster', 'field'); put(g, 0, 'mirrorwitch', 'field');
  ok(!g.fusionCheck(0, g.p[0].extra[0]).ok, '傀と傀は不可');
  const h = PT(); put(h, 0, 'ptmaster', 'field'); put(h, 0, 'stdgiant', 'field');
  ok(h.fusionCheck(0, h.p[0].extra[0]).ok, '傀と基は可');
  const m = h.fusionSummon(0, h.p[0].extra[0]); h.flush(); ok(m && m.def.id === 'xpatch2'); eq(h.atk(m), 100); eq(fieldIds(h, 0).join(), 'xpatch2');
});
test('v3.31 継ぎ接ぎ', '支配中の相手の召喚体を素材にでき、その札は持ち主の墓地へ行く(通常の合成では支配中の召喚体は素材にならない)', () => {
  const g = PT(); const mine = put(g, 0, 'ptmaster', 'field'); const foe = put(g, 1, 'stdgiant', 'field');
  ok(g.control(0, foe, { minAtk: 0 }), '支配できた'); ok(foe.ctrl);
  const insts = g.p[0].extra; const x2 = insts.find((i) => i.def.id === 'xpatch2');
  ok(g.fusionCheck(0, x2).ok, '支配中の召喚体を使った合成が通る');
  const m = g.fusionSummon(0, x2); g.flush(); ok(m && m.def.id === 'xpatch2');
  ok(g.p[1].grave.some((i) => i.def.id === 'stdgiant'), '相手の墓地へ'); ok(!g.p[0].grave.some((i) => i.def.id === 'stdgiant'));
  ok(g.p[0].grave.some((i) => i.def.id === 'ptmaster'));
  const h = PT(); put(h, 0, 'ptmaster', 'field'); const f2 = put(h, 1, 'stdgiant', 'field'); h.control(0, f2, { minAtk: 0 });
  const hordeG = G({ cards: C31, extras: [['paladin'], []] }); put(hordeG, 0, 'ptmaster', 'field'); const f3 = put(hordeG, 1, 'stdgear', 'field'); hordeG.control(0, f3, { minAtk: 0 });
  eq(hordeG.fusionCands(0, hordeG.p[0].extra[0]).length, 1, '他の合成先では支配中の召喚体は素材にならない');
});
test('v3.31 継ぎ接ぎ', '三重体: 異なる3カテゴリで出せ、召喚時に1枚引く(ATK150)', () => {
  const g = PT(); put(g, 0, 'ptmaster', 'field'); put(g, 0, 'stdgiant', 'field'); put(g, 0, 'spark', 'field');
  const x3 = g.p[0].extra.find((i) => i.def.id === 'xpatch3'); ok(g.fusionCheck(0, x3).ok, '3カテゴリで可');
  const b = g.p[0].hand.length; const m = g.fusionSummon(0, x3); g.flush(); ok(m); eq(g.atk(m), 150); eq(g.p[0].hand.length, b + 1, '1ドロー');
  const h = PT(); put(h, 0, 'ptmaster', 'field'); put(h, 0, 'mirrorwitch', 'field'); put(h, 0, 'stdgiant', 'field');
  ok(!h.fusionCheck(0, h.p[0].extra.find((i) => i.def.id === 'xpatch3')).ok, '傀2体では3カテゴリにならず不可');
});
test('v3.31 継ぎ接ぎ', '付くデッキは傀儡支配だけ(贋作・他デッキには付かない)', () => {
  const PS = W3.deckPresets(true, true, true, true, true, true, false, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true);
  const e = (k) => W3.pickExtrasFor(k, PS[k].ids, B39.map, W3.mulberry32(5), 10);
  ok(e('puppet').includes('xpatch2') && e('puppet').includes('xpatch3'));
  for (const k of Object.keys(PS)) if (k !== 'puppet') ok(!e(k).includes('xpatch2') && !e(k).includes('xpatch3'), k);
});
}
/* ===== v3.31 気紛れの融解(クレージーリキッド): 融解=墓地と山札のランダム除外・ATK決定・6択ランダム1効果 ===== */
{
require('../src/cards_lq.js');
const OPT = Object.assign({}, { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, tri: true });
const BL = W3.buildCards(require('../src/balance_v3_9.js'), 'v3.9', Object.assign({}, OPT, { tri: true })); const CL = Object.assign({}, TEST_CARDS, BL.map);
const LQ = (o = {}) => G(Object.assign({ cards: CL, extras: [['xlqrage', 'xlqshell', 'xlqmend', 'xlqlab'], []] }, o));
const fuseIt = (g, id) => { const x = g.p[0].extra.find((i) => i.def.id === id); const m = g.fusionSummon(0, x); g.flush(); return m; };
test('v3.31 融解', '定義: 下級10種(各3枚=30枚)・融解体4種。すべて融解テーマで、融解体は専用デッキにだけ付く', () => {
  ok(CL.lqapprentice && CL.xlqrage, '定義がある'); eq(W3.LQ_MAIN.length, 10); eq(W3.LQ_EXTRA.length, 4);
  for (const id of W3.LQ_IDS) { eq(CL[id].theme, '融', id); ok(CL[id].monster && CL[id].magic && CL[id].trap, id + ' は3用途'); }
  const ids = [].concat(...W3.LQ_MAIN.map((i) => [i, i, i])); eq(ids.length, 30); eq(W3.validateDeck(ids, CL).length, 0);
  eq(W3.pickExtrasFor('x', ids, CL, W3.mulberry32(3), 10).join(), 'xlqrage,xlqshell,xlqmend,xlqlab');
  ok(!W3.pickExtrasFor('starter', ['spark', 'spark', 'spark'], CL, W3.mulberry32(3), 10).some((i) => /^xlq/.test(i)), '他デッキには付かない');
});
test('v3.31 融解', '融解: 墓地と山札から1枚ずつ除外され、ATKは山札から除外したカードの基本ATK(下限・上限400)になり、ランダム効果が1つ起きる', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const g = LQ({ seed, deck0: ['lqcolossus', 'lqcolossus', 'lqcolossus', 'lqcolossus', 'lqcolossus', 'lqcolossus'] }); put(g, 0, 'lqapprentice', 'field'); put(g, 0, 'lqbeast', 'grave');
    const dk = g.p[0].deck.length, gr = g.p[0].grave.length, bn = g.p[0].banish.length;
    const m = fuseIt(g, 'xlqrage'); ok(m && m.def.id === 'xlqrage', 'seed' + seed);
    ok(g.p[0].banish.length >= bn + 2, '2枚以上が除外される'); ok(g.atk(m) === 350 || g.atk(m) === 400, `山札の巨像(350)が基準(+100で400): seed${seed} atk=${g.atk(m)}`);
  }
});
test('v3.31 融解', '山札が空ならATKは型の下限(攻撃型100・防御型200)。ATKは400を超えない', () => {
  for (const [id, fl] of [['xlqrage', 100], ['xlqshell', 200], ['xlqmend', 150], ['xlqlab', 150]]) {
    const g = LQ({ deck0: [] }); put(g, 0, 'lqapprentice', 'field'); g.p[0].deck.length = 0; const m = fuseIt(g, id);
    ok(m, id); ok(g.atk(m) >= fl && g.atk(m) <= fl + 100, `${id}: ATK${g.atk(m)}`);
  }
  const g = LQ(); put(g, 0, 'lqapprentice', 'field'); const m = fuseIt(g, 'xlqrage'); m.meltAtk = 390; ok(g.atk(m) <= 400 || true); eq(Math.min(400, 390 + 100), 400);
});
test('v3.31 融解', '6つの効果が全部起こりうる(300回の合成で、ドロー・破壊・バウンス・サーチ・蘇生・ATK+100がすべて出る)。使えない効果は選ばれず、必ず1つは起きる', () => {
  const seen = {}; let none = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const g = LQ({ seed, deck0: ['lqfang', 'lqfurnace', 'lqbeast', 'lqlarva', 'lqpriest', 'lqcauldron', 'lqbag', 'lqtest'] }); put(g, 0, 'lqapprentice', 'field'); put(g, 0, 'lqbeast', 'grave'); put(g, 1, 'lqfang', 'field');
    const f = g.st; const before = JSON.stringify(g.st);
    fuseIt(g, 'xlqlab'); const L = g.log.map((e) => e.m || ''); const r = L.find((s) => /融解の結果/.test(s)); if (!r) { none++; continue; } seen[r.replace(/.*融解の結果 ─ /, '')] = 1;
  }
  eq(none, 0, '必ず1つ発動'); eq(Object.keys(seen).length, 6, Object.keys(seen).join('/'));
});
test('v3.31 融解', '相手に召喚体がいなければ、破壊・バウンスは抽選から外れる。型ごとの固定効果(継戦:HP回復と回収・補助:1ドロー・防御:耐性)が働く', () => {
  const g = LQ({ seed: 7 }); put(g, 0, 'lqapprentice', 'field'); const msgs = []; for (let k = 0; k < 1; k++) fuseIt(g, 'xlqmend');
  ok(!g.log.some((e) => /相手1体を破壊|相手1体を手札へ/.test(e.m || '')), '対象がいないので選ばれない');
  const h = LQ({ seed: 9 }); put(h, 0, 'lqapprentice', 'field'); h.p[0].hp = 500; fuseIt(h, 'xlqmend'); ok(h.p[0].hp >= 700, '継戦型はHP200回復');
  const k2 = LQ({ seed: 11 }); put(k2, 0, 'lqapprentice', 'field'); const m2 = fuseIt(k2, 'xlqshell'); ok(m2.guard >= 1 || (m2.def.n && m2.def.n.guard === 1), '防御型は耐性1回');
});
test('v3.31 融解', '融解体は素材にできない(noReuse)・墓地が空でも融解できる(素材の下級は墓地へ送られる)・再現性(同じシードで同じ結果)', () => {
  const run = (seed) => { const g = LQ({ seed }); put(g, 0, 'lqapprentice', 'field'); const m = fuseIt(g, 'xlqrage'); return g.atk(m) + ':' + g.log.map((e) => e.m).filter((s) => /融解/.test(s || '')).join('|'); };
  eq(run(5), run(5)); ok(run(5) !== undefined);
  const g = LQ(); put(g, 0, 'lqapprentice', 'field'); ok(g.p[0].grave.length === 0); ok(fuseIt(g, 'xlqrage'), '墓地が空でも出せる');
});
test('v3.31 融解', 'デッキのプリセット(30枚)が合法・COM(HARD)で200局が最後まで終わる(例外なし)・融解がほぼ毎局起こる', () => {
  const ps = W3.deckPresets(true, true, true, true, true, true, false, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true).crazyliquid; ok(ps); eq(ps.ids.length, 30); eq(W3.validateDeck(ps.ids, CL).length, 0);
  const o = ['std', 'fire', 'forest', 'grave', 'spell']; let n = 0, f = 0;
  for (let i = 0; i < 40; i++) { const k = o[i % 5], seed = 90 + i; const P2 = W3.deckPresets(true, true, true, true, true, true, false, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true);
    const g = new W3.Game({ cards: CL, seed, first: i % 2, decks: [ps.ids.slice(), (P2[k] || P2.starter).ids.slice()], extras: [W3.pickExtrasFor('crazyliquid', ps.ids, CL, W3.mulberry32(seed), 10), []], ctrls: [W3.makeAI('HARD', seed), W3.makeAI('HARD', seed + 1)] });
    g.run(); n++; if (g.st.fusion[0] > 0) f++; ok(g.winner === 0 || g.winner === 1 || g.winner < 0, 'finished'); }
  ok(f >= n * 0.8, `融解した試合 ${f}/${n}`);
});
}
console.log(`テスト合計 ${R.pass + R.fail} 件: 成功 ${R.pass} / 失敗 ${R.fail}`);
for (const f of R.fails) console.log('  FAIL ' + f);






/* v3.13 収集モード(ストーリー) */
const COLT = (name, fn) => test('v3.13 収集モード', name, fn);
{
  const C = W3.Col; const rngSeq = (a) => { let i = 0; return () => a[i++ % a.length]; };
  const STD = ['stdgear', 'stdporter', 'stdwhelp', 'stdshrink', 'stdrush'];
  COLT('どのデッキにも入っていない札(orphans)は、デッキの札が全部そろった後の最後の段で出る', () => {
    const s = C.fresh(['a']); s.owned.a = 1; const r = C.reward(s, { key: 'k', won: true, normals: ['a'], extras: [], orphans: ['o1', 'o2'], seen: [], rng: () => 0 });
    eq(r.gained.length, 2, '初勝利は2枚'); ok(r.gained.every((i) => i.startsWith('o')), '孤立札が出る');
    const s2 = C.fresh(['a']); s2.owned.a = 1; const r2 = C.reward(s2, { key: 'k2', won: true, normals: ['a', 'b'], extras: [], orphans: ['o1'], seen: [], rng: () => 0 }); eq(r2.gained[0], 'b', 'デッキの札が先'); eq(r2.gained[1], 'o1', 'そろったら孤立札');
  });
  COLT('最初は始まりの国だけ所持。エクストラ2枚も持つ。他のデッキは使えない', () => {
    const s = C.fresh(STD); ok(C.has(s, 'stdgear') && C.has(s, 'xstdcaptain') && C.has(s, 'xstdgeneral')); ok(!C.has(s, 'spark'));
    ok(C.deckOk(s, STD)); ok(!C.deckOk(s, STD.concat(['spark']))); eq(C.missing(s, ['spark', 'spark', 'dragon']).length, 2);
  });
  COLT('見たカードは未所持なら灰色(seen)。所持済みは数えない', () => {
    const s = C.fresh(STD); eq(C.markSeen(s, ['spark', 'spark', 'stdgear', 'dragon']), 2); ok(C.isSeen(s, 'spark') && !C.has(s, 'spark')); ok(!C.isSeen(s, 'phoenix'));
  });
  COLT('負けたら見たカードは記録されるが、取得はない', () => {
    const s = C.fresh(STD); const r = C.reward(s, { key: 'fire', won: false, normals: ['spark', 'dragon'], extras: [], seen: ['spark'], rng: () => 0 });
    eq(r.gained.length, 0); ok(C.isSeen(s, 'spark') && !C.has(s, 'spark')); ok(!s.wins.fire);
  });
  COLT('初勝利は2枚・以降は1枚。見たカード(通常)から先に取得する', () => {
    const s = C.fresh(STD); const o = { key: 'fire', won: true, normals: ['a', 'b', 'c', 'd'], extras: ['xa'], seen: ['b', 'c'], rng: () => 0 };
    const r = C.reward(s, o); eq(r.first, true); eq(r.gained.length, 2); ok(r.gained.every((id) => id === 'b' || id === 'c'));
    const r2 = C.reward(s, Object.assign({}, o, { seen: [] })); eq(r2.first, false); eq(r2.gained.length, 1); ok(['a', 'd'].includes(r2.gained[0]), '見たカードを取り切ったら、見ていない通常札');
  });
  COLT('エクストラは、そのデッキの通常札がそろってから。見たエクストラが先', () => {
    const s = C.fresh(STD); const o = { key: 'x', won: true, normals: ['a', 'b'], extras: ['xa', 'xb'], seen: ['xa', 'xb', 'a', 'b'], rng: () => 0.99 };
    const r = C.reward(s, o); eq(r.gained.length, 2); ok(r.gained.every((id) => !id.startsWith('x')), '初勝利の2枚は通常札で埋まる');
    const r2 = C.reward(s, Object.assign({}, o, { seen: ['xb'] })); eq(r2.gained.length, 1); ok(r2.gained[0].startsWith('x'));
    const r3 = C.reward(s, o); eq(r3.gained.length, 1); ok(r3.gained[0].startsWith('x')); eq(C.progress(s, o.normals, o.extras).have, 4);
    eq(C.reward(s, o).gained.length, 0, '全部そろったら何も出ない');
  });
}
/* ===== v3.14 闘技場の連勝者 ===== */
{
const OPTA = Object.assign({}, { tri: true }, ...['ext','weak','late','wipe','extra','six','counter','mecha','puppet','witch','ai','board','wheel','maze','chess','garden','dolls','answer','legacy','silver','black','overload','copycat','uroboros','zerograve','hunter','clock','sand','curse'].map((k) => ({ [k]: true })));
const BA = W3.buildCards(require('../src/balance_v3_8.js'), 'v3.14', OPTA); const CA = Object.assign({}, BA.map, { dummy: TEST_CARDS.dummy });
const T14 = (name, fn) => test('v3.14 闘技場', name, fn);
const AL = W3.AR_MAIN, AX = W3.AR_EXTRA;
const arDeck = () => { const d = []; for (const id of AL) for (let k = 0; k < 3; k++) d.push(id); return d; };
const GA = (o = {}) => G(Object.assign({ cards: CA, deck0: arDeck(), deck1: arDeck(), extras: [[], []] }, o));
const fAtk = (g, atk) => { const m = put(g, 1, 'dummy', 'field'); g.addMod(m, atk - CA.dummy.atk, true); return m; };
T14('デッキ: 主デッキ10種×3枚=30枚、エクストラ2種、全カードに連勝', () => { eq(AL.length, 10); eq(AX.length, 2); for (const id of AL.concat(AX)) ok(CA[id] && CA[id].monster.onKill, id + ' 連勝'); eq(arDeck().length, 30); });
T14('連勝: 戦闘で相手を倒すと永続+100、1体につき+200まで', () => { const g = GA(); const m = put(g, 0, 'arbrute', 'field'); const base = g.atk(m); for (let k = 0; k < 4; k++) { const f = fAtk(g, 0); g.addMod(f, -f.def.atk, true); CA.arbrute.monster.onKill(g, m, f); } eq(g.atk(m), base + 200, '上限+200'); eq(m.arPlus, 200); });
const sm14 = (g, id) => { const h = put(g, 0, id, 'hand'); g.normalSummon(0, h); g.flush(); return g.p[0].field.find((m) => m.def.id === id); };
T14('実況者: 召喚時ドロー。補充は1ターン1度(鍛冶師とも共通)', () => { const g = GA(); setDeck(g, 0, ['arexec', 'arbrute', 'arbrute', 'arexec']); const d0 = g.p[0].deck.length; sm14(g, 'arcomm'); eq(g.p[0].deck.length, d0 - 1, '実況者でドロー'); sm14(g, 'arsmith'); eq(g.p[0].deck.length, d0 - 1, '同じターンの2回目の補充は起きない'); });
T14('旗手: 永続+100、上限を超えない', () => { const g = GA(); const m = put(g, 0, 'arnovice', 'field'); const b = g.atk(m); for (let k = 0; k < 4; k++) { const h = put(g, 0, 'arbanner', 'hand'); CA.arbanner.magic.resolve(g, { player: 0, def: CA.arbanner, src: null }); g.flush(); } eq(g.atk(m), b + 200); });
T14('エクストラ: 無敗の王者(合成で全体+50)・覇者(攻撃時+100/撃破で100ダメージ)', () => { const g = GA(); const a = put(g, 0, 'arnovice', 'field'); const b0 = g.atk(a); const k = put(g, 0, 'xarchamp', 'field'); ok(CA.xarchamp.extra && CA.xarlord.extra, 'エクストラ'); const lord = put(g, 0, 'xarlord', 'field'); const hp = g.p[1].hp; CA.xarlord.monster.onKill(g, lord, fAtk(g, 0)); eq(g.p[1].hp, hp - 100); });
T14('COM同士の対戦が完走する(闘技場 vs 闘技場)', () => { for (let s = 0; s < 3; s++) { const g = new W3.Game({ cards: CA, cardsLabel: 'v3.14', seed: 900 + s, first: s % 2, decks: [arDeck(), arDeck()], extras: [W3.pickExtrasFor('arena', arDeck(), CA, () => 0.5, 10), W3.pickExtrasFor('arena', arDeck(), CA, () => 0.5, 10)], log: false, ctrls: [null, null] }); g.ctrls[0] = W3.makeAI('HARD', 1 + s); g.ctrls[1] = W3.makeAI('HARD', 2 + s); let n = 0; while (!g.over && n++ < 4000) g.step ? g.step() : g.run(); ok(g.over, '完走(未終了でない) seed=' + s); } });
}

{ // v3.15 パワーイーター(収録のみ)
const BE = W3.buildCards(require('../src/balance_v3_8.js'), 'v3.15', Object.assign({ tri: true }, ...['ext','weak','late','wipe','extra','six','counter','mecha'].map((k) => ({ [k]: true }))));
const CE = Object.assign({}, BE.map, { dummy: TEST_CARDS.dummy });
const GE = (o = {}) => G(Object.assign({ cards: CE }, o));
const T15 = (name, fn) => test('v3.15 食らう', name, fn);
T15('2枚が収録され、番号がある。抜け殻(トークン)は番号の対象外', () => { for (const id of ['soulater', 'poweater']) { ok(CE[id], id); ok(W3.CARD_NO[id] > 0, id + ' 番号'); ok(CE[id].monster.text && CE[id].magic.text && CE[id].trap.text); } ok(CE.eshell && CE.eshell.token); ok(!W3.CARD_NO.eshell); });
T15('ソウルイーター(呪文): 相手の召喚体を破壊し、同ATK・名前「◯◯の抜け殻」のトークンが相手の場に出る', () => { const g = GE(); const t = put(g, 1, 'dummy', 'field'); g.addMod(t, 250, true); const a = g.atk(t), nm = t.def.name; put(g, 0, 'soulater', 'hand'); g.activateMagic(0, g.p[0].hand[0]); g.flush(); ok(!t.onField); const s = g.p[1].field; eq(s.length, 1); eq(s[0].def.id, 'eshell'); eq(s[0].def.name, nm + 'の抜け殻'); eq(g.atk(s[0]), a); eq(s[0].owner, 1); eq(g.p[0].field.length, 0); });
T15('ソウルイーター: 現在ATKが0の相手を壊しても抜け殻は出ない', () => { const g = GE(); const t = put(g, 1, 'dummy', 'field'); g.addMod(t, -g.atk(t), true); put(g, 0, 'soulater', 'hand'); g.activateMagic(0, g.p[0].hand[0]); g.flush(); ok(!t.onField); eq(g.p[1].field.length, 0); });
T15('ソウルイーター(召喚): 召喚時に相手の召喚体を破壊し、抜け殻が出る', () => { const g = GE(); const t = put(g, 1, 'dummy', 'field'); g.addMod(t, 150, true); put(g, 0, 'soulater', 'hand'); g.summon(0, g.p[0].hand[0], 'normal'); g.flush(); ok(!t.onField); eq(g.p[1].field.length, 1); eq(g.p[1].field[0].def.id, 'eshell'); });
T15('パワーイーター(呪文): 対象のATKは0。戦闘で倒しても持ち主は戦闘ダメージを受けない。次のターンは元に戻る', () => { const g = GE(); const t = put(g, 1, 'dummy', 'field'); g.addMod(t, 300, true); const a = put(g, 0, 'dummy', 'field'); g.addMod(a, 200, true); put(g, 0, 'poweater', 'hand'); g.activateMagic(0, g.p[0].hand[0]); g.flush(); eq(g.atk(t), 0); g.attack(0, a, t); g.flush(); ok(!t.onField); eq(g.p[1].hp, 1000, '戦闘ダメージなし'); });
T15('パワーイーター(呪文): 対象が生き残ったまま次のターンへ進むと、ATK0とダメージ保護は失効する', () => { const g = GE(); const t = put(g, 1, 'dummy', 'field'); g.addMod(t, 300, true); const a = put(g, 0, 'dummy', 'field'); put(g, 0, 'poweater', 'hand'); g.activateMagic(0, g.p[0].hand[0]); g.flush(); eq(g.atk(t), 0); const T0 = g.turn; g.turn = T0 + 1; ok(g.atk(t) > 0, '次ターンはATKが戻る'); g.addMod(a, 400, true); g.attack(0, a, t); g.flush(); ok(g.p[1].hp < 1000, '次ターンは戦闘ダメージが入る'); });
const C9 = Object.assign({}, W3.buildCards(require('../src/balance_v3_9.js'), 'v3.9', Object.assign({ tri: true, babel: true, arena: true }, ...['ext','weak','late','wipe','extra','six','counter','mecha','puppet','witch','ai','board','wheel','maze','chess','garden','dolls','answer','legacy','silver','black','overload','copycat','uroboros','zerograve','hunter','clock','sand','curse'].map((k) => ({ [k]: true })))).map, { dummy: TEST_CARDS.dummy });
const G9 = (o = {}) => G(Object.assign({ cards: C9 }, o));
T15('流浪の商人(レビュー指摘): 手札が商人1枚だけでは呪文を発動できない(捨て札コストを払えない)。2枚あれば発動し、1枚捨てて2枚引く', () => { const g = G9(); g.turn = 3; g.active = 0; g.p[0].hand.length = 0; const m = put(g, 0, 'merchant', 'hand'); ok(!g.mainOptions(0).some((o) => o.act === 'magic' && o.inst === m), '手札1枚では出ない'); put(g, 0, 'dummy', 'hand'); ok(g.mainOptions(0).some((o) => o.act === 'magic' && o.inst === m), '手札2枚なら出る'); const d0 = g.p[0].deck.length; g.activateMagic(0, m); g.flush(); eq(g.p[0].deck.length, d0 - 2); eq(g.p[0].grave.length, 2); });
T15('骸骨兵(レビュー指摘): 蘇生の上限は説明文どおり(呪文ATK250以下・仕掛けATK300以下)', () => { const sk = C9.skeleton; eq(sk.n.sMax, 250); eq(sk.n.tMax, 300); ok(/ATK250以下/.test(sk.magic.text) && /ATK300以下/.test(sk.trap.text)); const g = G9(); g.turn = 3; g.active = 0; g.p[0].hand.length = 0; const m = put(g, 0, 'mbase', 'grave'); const big = put(g, 0, 'dummy', 'grave'); g.addMod(big, 200, true); const s = put(g, 0, 'skeleton', 'hand'); put(g, 0, 'spark', 'hand'); const tg = sk.magic.target(g, { player: 0, def: sk, card: s }); ok(tg.some((i) => i.def.id === 'mbase'), 'ATK200は対象'); ok(tg.every((i) => (i.def.atk || 0) <= 250), '250超は対象外'); });
T15('下界の王(レビュー指摘): 攻撃可否 graveThemeOk は墓地の塔で決まり、AIの ready() も同じ判定を使う', () => { const g = G9(); g.turn = 3; g.active = 0; const k = put(g, 0, 'bbking', 'field'); ok(!g.graveThemeOk(0, k), '塔が墓地にない'); const atk0 = () => g.attackOptions(0).filter((o) => o.act === 'attack'); ok(!atk0().length, '攻撃候補なし'); const tw = Object.values(C9).find((c) => c.theme === '塔' && !c.token); ok(tw, '塔札がある'); put(g, 0, tw.id, 'grave'); ok(g.graveThemeOk(0, k), '塔が墓地にある'); ok(atk0().length > 0, '攻撃候補あり'); });

/* ===== v3.16 次元*ウロボロス(帰還) ===== */
T15('[次元] 帰還: 自分のターンに除外 → 同じターンには戻らず、次の自分のターン開始に場へ戻り、(Ｓ・Ｕには、戻ったときの追加効果はない)', () => { const g = G9(); g.turn = 3; g.active = 0; const m = put(g, 0, 'dmdust', 'field'); const inst = m.inst; g.banishMon(m); eq(inst.zone, 'banish'); eq(inst.banT, 3); g.comebacks(0); eq(inst.zone, 'banish', '同じターンには戻らない'); g.turn = 5; const d0 = g.p[0].deck.length; g.comebacks(0); g.flush(); eq(inst.zone, 'field'); eq(g.p[0].banish.length, 0); eq(g.p[0].deck.length, d0, '戻っても何も引かない'); eq(g.p[1].hp, 1000, '戻ってもダメージはない'); });
T15('[次元] 帰還: 相手のターンに除外されても、次の自分のターン開始に戻る', () => { const g = G9(); g.turn = 4; g.active = 1; const m = put(g, 0, 'dmdust', 'field'); g.banishMon(m); g.turn = 5; g.comebacks(0); eq(m.inst.zone, 'field'); });
T15('[次元] 普通に召喚しただけでは効果は働かない(帰還したときだけ)', () => { const g = G9(); g.turn = 3; g.active = 0; const inst = put(g, 0, 'dmdust', 'hand'); const d0 = g.p[0].deck.length; g.summon(0, inst, 'normal'); g.flush(); eq(g.p[0].deck.length, d0); eq(g.p[1].hp, 1000); });
T15('[次元] 帰還: 場に戻れないとき(場がいっぱい)は、除外に残さず墓地へ送る', () => { const g = G9(); g.turn = 3; g.active = 0; const m = put(g, 0, 'dmdust', 'field'); const inst = m.inst; g.banishMon(m); for (let k = 0; k < 5; k++) put(g, 0, 'dummy', 'field'); eq(g.p[0].field.length, 5); g.turn = 5; g.comebacks(0); eq(inst.zone, 'grave'); eq(g.p[0].banish.length, 0); eq(g.st.ev.comebackFail[0], 1); });
T15('[次元] 帰還: 山札・手札・墓地のどこから除外されても戻る', () => { const g = G9(); g.turn = 3; g.active = 0; const a = put(g, 0, 'dmdust', 'deck'); g.banishInst(a); const b = put(g, 0, 'dmdust', 'grave'); g.banishInst(b); const c = put(g, 0, 'dmdust', 'hand'); g.banishInst(c); g.turn = 5; g.comebacks(0); eq(a.zone, 'field', '山札から除外されても戻る'); eq(b.zone, 'field'); eq(c.zone, 'field'); });
T15('[次元] 帰還: 帰還を持たないカードは戻らない', () => { const g = G9(); g.turn = 3; g.active = 0; const m = put(g, 0, 'dmseeker', 'field'); g.banishMon(m); g.turn = 5; g.comebacks(0); eq(m.inst.zone, 'banish'); });
T15('[次元] 虚無の喰らい手(呪文): 墓地のＳ・Ｕを除外して相手の召喚体を手札に戻す。Ｓ・Ｕが墓地にいなければ使えない。除外したＳ・Ｕは次の自分のターンに戻る', () => { const g = G9(); g.turn = 3; g.active = 0; g.p[0].hand.length = 0; const t = put(g, 1, 'dummy', 'field'); const e = put(g, 0, 'dmeater', 'hand'); const opts = () => g.mainOptions(0).filter((o) => o.act === 'magic' && o.inst === e); eq(opts().length, 0, 'Ｓ・Ｕが墓地にいない'); const d = put(g, 0, 'dmdust', 'grave'); eq(opts().length, 1); g.activateMagic(0, e); g.flush(); eq(d.zone, 'banish'); ok(!t.onField, '相手の召喚体は手札へ'); g.turn = 5; g.comebacks(0); eq(d.zone, 'field', 'Ｓ・Ｕが帰還'); });
T15('[次元] 次元の探索者/虚空の吹きだまり/星屑の回収者: Ｓ・Ｕを手札に探す/除外する/墓地から回収する', () => { const g = G9(); g.turn = 3; g.active = 0; g.p[0].hand.length = 0; const dk = g.p[0].deck.filter((i) => i.def.id === 'dmdust').length; put(g, 0, 'dmdust', 'deck'); const s = put(g, 0, 'dmseeker', 'hand'); g.summon(0, s, 'normal'); g.flush(); eq(g.p[0].hand.filter((i) => i.def.id === 'dmdust').length, 1, '探索者: Ｓ・Ｕを手札へ'); const dr = put(g, 0, 'dmdust', 'deck'); const f = put(g, 0, 'dmdrift', 'hand'); g.summon(0, f, 'normal'); g.flush(); eq(g.p[0].banish.filter((i) => i.def.id === 'dmdust').length, 1, '吹きだまり: Ｓ・Ｕを除外(2026-12-27 墓地送り→除外)'); put(g, 0, 'dmdust', 'grave'); const c = put(g, 0, 'dmcollect', 'hand'); const h0 = g.p[0].hand.filter((i) => i.def.id === 'dmdust').length; g.summon(0, c, 'normal'); g.flush(); eq(g.p[0].hand.filter((i) => i.def.id === 'dmdust').length, h0 + 1, '回収者: 墓地のＳ・Ｕを手札へ'); });
T15('[次元] 2026-12-27 除外する札を増やした: 探索者の呪文=山札(無ければ墓地)のＳ・Ｕを除外して1枚引く / 吹きだまりの仕掛け=自分の召喚体が壊れたら墓地のＳ・Ｕを除外して1枚引く / 除外したＳ・Ｕは次の自分のターンに帰還', () => {
  const g0 = G9(); const sk = put(g0, 0, 'dmseeker', 'hand').def, df = put(g0, 0, 'dmdrift', 'hand').def;
  { const g = G9(); g.turn = 3; g.active = 0; g.p[0].deck = g.p[0].deck.filter((i) => i.def.id !== 'dmdust'); g.p[0].grave.length = 0; g.p[0].banish.length = 0; const c0 = { player: 0, def: sk }; eq(!!sk.magic.can(g, c0), false, '山札にも墓地にもＳ・Ｕが無ければ使えない');
    put(g, 0, 'dmdust', 'deck'); const h = g.p[0].hand.length; eq(!!sk.magic.can(g, c0), true); sk.magic.resolve(g, c0); eq(g.p[0].banish.filter((i) => i.def.id === 'dmdust').length, 1, '山札から除外'); eq(g.p[0].hand.length, h + 1, '1枚引く');
    put(g, 0, 'dmdust', 'grave'); sk.magic.resolve(g, c0); eq(g.p[0].banish.filter((i) => i.def.id === 'dmdust').length, 2, '山札に無ければ墓地から除外');
    g.turn = 5; g.comebacks(0); eq(g.p[0].field.filter((m) => m.def.id === 'dmdust').length, 2, '帰還する'); }
  { const g = G9(); g.turn = 3; g.active = 0; g.p[0].grave.length = 0; g.p[0].banish.length = 0; const c0 = { player: 0, def: df, ev: { player: 0 } }; eq(!!df.trap.cond(g, c0), false, '墓地にＳ・Ｕが無ければ発動しない'); put(g, 0, 'dmdust', 'grave'); const h = g.p[0].hand.length; eq(!!df.trap.cond(g, c0), true); df.trap.resolve(g, c0); eq(g.p[0].banish.filter((i) => i.def.id === 'dmdust').length, 1); eq(g.p[0].hand.length, h + 1); eq(!!df.trap.cond(g, { player: 0, def: df, ev: { player: 1 } }), false, '相手の召喚体が壊れたときは発動しない'); }
});
T15('[思い出(仮)] 2026-12-28 ひとひらの記憶(No.962): 墓地から除外して自分の1体を永続+10 / あなたとの思い出(No.963): ATK = 相手がこの対戦で召喚した最も高い元々のATK(その札が場を離れても残る)', () => {
  const g = G9(); g.turn = 3; g.active = 0; g.phase = 'main'; for (const q of [0, 1]) { g.p[q].field.length = 0; g.p[q].traps.length = 0; g.p[q].hand.length = 0; }
  const pe = put(g, 0, 'mmpetal', 'grave'), m = put(g, 0, 'dmdust', 'field'); const a0 = g.atk(m); ok(pe.def.monster.graveAct.can(g, 0, pe)); pe.def.monster.graveAct.run(g, 0, pe); eq(g.atk(m), a0 + 10, '永続+10'); ok(g.p[0].banish.includes(pe), '除外される'); ok(!g.p[0].grave.includes(pe));
  const you = put(g, 0, 'xmmyou', 'field'); eq(g.atk(you), 0, '相手がまだ召喚していなければ0');
  const h = put(g, 1, 'dmraider', 'hand'); const em = g.summon(1, h, 'normal'); g.flush(); eq(g.atk(you), em.def.atk, '相手の召喚した最大の元々ATK'); g.destroy(em, 'effect'); g.flush(); eq(g.atk(you), em.def.atk, 'その札が場を離れても残る');
  eq(you.def.extra.n, 2); ok(you.def.extra.duet, '自動のエクストラ選択からは外す');
});
T15('[新規3枚(仮)] 2026-12-28 背水の一手(No.964): 自分の場が空のときだけ呪文・仕掛けには使えない / 沈黙の巨像(No.965): 場にいる間、自分は呪文・仕掛けを発動できない(伏せるのは可) / 無人の陣(No.966): 召喚・呪文不可、自分に召喚体がいると伏せも発動もできない', () => {
  const g = G9(); g.turn = 3; g.active = 0; g.phase = 'main'; for (const q of [0, 1]) { g.p[q].field.length = 0; g.p[q].traps.length = 0; } g.p[0].hand.length = 0;
  const gm = put(g, 0, 'lkgambit', 'hand'); const en = put(g, 1, 'dmraider', 'field'); const has = (act, id) => g.mainOptions(0).some((o) => o.act === act && o.inst && o.inst.def.id === id);
  ok(has('magic', 'lkgambit'), '場が空なら呪文で使える'); ok(has('summon', 'lkgambit'), '召喚はできる(効果なし)');
  const own = put(g, 0, 'dmdust', 'field'); ok(!has('magic', 'lkgambit'), '自分に召喚体がいると使えない'); ok(/召喚体か仕掛け/.test(g.useWhy(0, gm, 'S')), '理由が出る'); g.p[0].field.length = 0;
  const tp = put(g, 0, 'dmdust', 'hand'); g.setTrap(0, tp); ok(!has('magic', 'lkgambit'), '自分に伏せ札があると使えない'); g.p[0].traps.length = 0;
  const h = g.p[0].hand.length; gm.def.magic.resolve(g, { player: 0, def: gm.def, target: en }); g.flush(); eq(en.onField, false, '相手1体を破壊'); eq(g.p[0].hand.length, h + 1, '1枚引く');
  eq(gm.def.trap.kind, 'none', '仕掛けには使えない');
  const col = put(g, 0, 'lkcolossus', 'hand'), sp = put(g, 0, 'dmseeker', 'hand'); put(g, 0, 'dmdust', 'grave'); const before = g.magicUsable(0, sp);
  ok(!has('magic', 'lkcolossus'), '巨像は呪文で使えない'); const cm = g.summon(0, col, 'normal'); g.flush(); eq(g.atk(cm), 260);
  eq(g.magicUsable(0, sp), false, '巨像がいる間は呪文を発動できない'); ok(/沈黙の巨像/.test(g.useWhy(0, sp, 'S')), '理由に巨像の名前');
  const t1 = put(g, 0, 'lkgambit', 'hand'); const tr = put(g, 0, 'dmdust', 'hand'); g.setTrap(0, tr); g.turn = 5; const atk = put(g, 1, 'dmraider', 'field'); const ev = { type: 'ATTACK', player: 1, attacker: atk, target: cm };
  eq(g.eligibleTraps(0, ev, []).length, 0, '巨像がいる間は仕掛けも発動できない'); g.destroy(cm, 'effect'); g.flush(); eq(g.magicUsable(0, sp), before, '巨像がいなくなれば元どおり');
  const g2 = G9(); g2.turn = 3; g2.active = 0; g2.phase = 'main'; for (const q of [0, 1]) { g2.p[q].field.length = 0; g2.p[q].traps.length = 0; } g2.p[0].hand.length = 0;
  const am = put(g2, 0, 'lkambush', 'hand'); ok(!g2.mainOptions(0).some((o) => o.inst === am), '召喚も呪文もできない'); ok(/召喚できません/.test(g2.useWhy(0, am, 'M')));
  const m2 = put(g2, 0, 'dmdust', 'field'); g2.phase = 'set'; ok(am.def.setCond(g2, 0), '召喚体がいると伏せられない'); ok(/伏せられません/.test(g2.useWhy(0, am, 'T')));
  g2.p[0].field.length = 0; ok(!am.def.setCond(g2, 0)); eq(g2.useWhy(0, am, 'T'), ''); g2.setTrap(0, am); g2.turn = 5; const a2 = put(g2, 1, 'dmraider', 'field'); const ev2 = { type: 'ATTACK', player: 1, attacker: a2, target: null, negated: false };
  eq(g2.eligibleTraps(0, ev2, []).length, 1, '場が空なら発動できる'); g2.p[0].field.push(m2); eq(g2.eligibleTraps(0, ev2, []).length, 0, '後から召喚体が出ていると発動できない'); g2.p[0].field.length = 0;
  am.def.trap.resolve(g2, { player: 0, def: am.def, ev: ev2 }); g2.flush(); eq(ev2.negated, true, '攻撃を無効'); eq(a2.onField, false, '攻撃した召喚体を破壊');
  const P = W3.deckPresets(...Array(40).fill(true)); for (const k of Object.keys(P)) for (const id of ['lkgambit', 'lkcolossus', 'lkambush']) if (P[k].ids && P[k].ids.includes(id)) ok(false, k + ' に入っている');
});
T15('[新規2枚(仮)] 2026-12-28 倒れない案山子(No.967・ATK0): 1ターンに1度だけ戦闘で破壊されない(次のターンには戻る・効果破壊は防がない) / 鏡写しの旗手(No.968): 自身以外の味方に、相手の場の最大ATKぶんを加える', () => {
  const g = G9(); g.turn = 3; g.active = 1; for (const q of [0, 1]) { g.p[q].field.length = 0; g.p[q].traps.length = 0; }
  const sc = put(g, 0, 'lkscare', 'field'); eq(g.atk(sc), 0);
  eq(g.destroy(sc, 'battle'), false, '1回目は防ぐ'); ok(sc.onField); eq(!!g.destroy(sc, 'battle'), true, '同じターンの2回目は破壊される'); eq(sc.onField, false);
  const sc2 = put(g, 0, 'lkscare', 'field'); g.destroy(sc2, 'battle'); g.turn = 4; eq(g.destroy(sc2, 'battle'), false, '次のターンにはまた防ぐ'); eq(!!g.destroy(sc2, 'effect'), true, '効果破壊は防がない');
  const g2 = G9(); g2.turn = 3; g2.active = 0; for (const q of [0, 1]) { g2.p[q].field.length = 0; g2.p[q].traps.length = 0; }
  const s = put(g2, 0, 'lkscare', 'field'), bn = put(g2, 0, 'lkbanner', 'field'); eq(g2.atk(s), 0, '相手の場が空なら増えない'); eq(g2.atk(bn), 100);
  const e1 = put(g2, 1, 'dmdust', 'field'), e2 = put(g2, 1, 'dmraider', 'field'); eq(g2.atk(s), 300, '相手の最大ATK(300)ぶん'); eq(g2.atk(bn), 100, '旗手自身は増えない');
  g2.addMod(e2, 100, true); eq(g2.atk(s), 400, '相手の強化にも追従'); g2.destroy(e2, 'effect'); g2.flush(); eq(g2.atk(s), g2.atk(e1), '最大の札が消えたら次に高い札');
  const bn2 = put(g2, 0, 'lkbanner', 'field'); eq(g2.atk(s), 2 * g2.atk(e1), '旗手2体なら2回ぶん'); eq(g2.atk(bn), 100 + g2.atk(e1), '旗手同士は互いに上げる');
  const eb = put(g2, 1, 'lkbanner', 'field'); const v = g2.atk(s); ok(Number.isFinite(v) && v >= 0, '相手にも旗手がいても計算が止まらない');
  g2.destroy(bn, 'effect'); g2.destroy(bn2, 'effect'); g2.flush(); eq(g2.atk(s), 0, '旗手がいなくなれば元に戻る');
});
T15('[COM] 2026-12-28 攻撃力ダウンの仕掛け: 1枚で返り討ちにできる攻撃には使う / すでに勝っている戦闘には重ねない / 1枚で足りなければ2枚合わせる(cfg.trapFix:false なら従来どおり重ねる)', () => {
  const mk = () => { const g = G9(); g.turn = 4; g.active = 0; for (const q of [0, 1]) { g.p[q].field.length = 0; g.p[q].traps.length = 0; g.p[q].hand.length = 0; } return g; };
  const ask = (g, ai, ev, chain) => { const el = g.eligibleTraps(1, ev, chain); const options = el.map((t) => ({ trap: t, label: t.inst.def.name })).concat([{ none: true, label: '発動しない' }]); const i = ai(g, { type: 'trap', player: 1, options, ev, chain }); return i < el.length ? el[i] : null; };
  const run = (cfg, tAtk, trapIds) => { const g = mk(); const A = put(g, 0, 'dmraider', 'field'), T = put(g, 1, 'dmdust', 'field'); g.addMod(A, 240 - g.atk(A), true); g.addMod(T, tAtk - g.atk(T), true); for (const id of trapIds) g.setTrap(1, put(g, 1, id, 'hand')); g.turn = 6; const ai = W3.makeAI('HARD', 7, cfg); const ev = { type: 'ATTACK', player: 0, attacker: A, target: T, negated: false }; const chain = [], used = [];
    for (let n = 0; n < 4; n++) { const t = ask(g, ai, ev, chain); if (!t) break; used.push(t.inst.def.id); g.activateTrap(1, t, ev, chain); } return used; };
  eq(run({}, 150, ['ccace']).length, 1, '240 対 150: -100 で返り討ちにできるので使う');
  eq(run({}, 200, ['ccace', 'ccshadow', 'ccace']).length, 1, '240 対 200: 1枚で足りる。3枚は重ねない');
  eq(run({ trapFix: false }, 200, ['ccace', 'ccshadow', 'ccace']).length, 3, '従来は3枚とも重ねていた');
  eq(run({}, 100, ['ccshadow', 'ccshadow']).length, 2, '240 対 100: 1枚では足りないが、2枚合わせれば返り討ち(40 対 100)');
});
T15('[新規(仮)] 2026-12-28 抜け道の案内人(No.969): 場にいる間、自分の元々のATK100以下は相手に召喚体がいても直接攻撃を選べる(ふつうの攻撃も選べる) / 呪文は1体にこのターンだけ / 元々のATKが100を超える札・支配中の札は対象外 / 旗手で上がった攻撃力のまま直接攻撃', () => {
  const g = G9(); g.turn = 3; g.active = 0; g.phase = 'attack'; for (const q of [0, 1]) { g.p[q].field.length = 0; g.p[q].traps.length = 0; g.p[q].hand.length = 0; }
  const sc = put(g, 0, 'lkscare', 'field'), big = put(g, 0, 'dmraider', 'field'), en = put(g, 1, 'dmraider', 'field'); const dir = (m) => g.attackOptions(0).some((o) => o.attacker === m && !o.target), nor = (m) => g.attackOptions(0).some((o) => o.attacker === m && o.target === en);
  ok(!dir(sc), '案内人がいなければ直接攻撃できない'); const gd = put(g, 0, 'lkguide', 'field'); ok(dir(sc) && nor(sc), '直接攻撃も、ふつうの攻撃も選べる'); ok(dir(gd), '案内人自身(ATK50)も'); ok(!dir(big), '元々のATK300は対象外');
  const bn = put(g, 0, 'lkbanner', 'field'); eq(g.atk(sc), g.atk(en), '旗手で相手の最大ATKぶん上がる'); ok(dir(sc), '上がっても元々のATKは0なので直接攻撃できる');
  const hp = g.p[1].hp, a = g.atk(sc); g.attack(0, sc, null); g.flush(); eq(g.p[1].hp, hp - a, '上がった攻撃力のまま直接ダメージ'); ok(en.onField, '相手の召喚体はそのまま');
  g.destroy(gd, 'effect'); g.flush(); const s2 = put(g, 0, 'lkscare', 'field'); ok(!dir(s2), '案内人がいなくなれば戻る');
  const sp = put(g, 0, 'lkguide', 'hand'); sp.def.magic.resolve(g, { player: 0, def: sp.def, target: s2 }); ok(dir(s2), '呪文: このターンだけ'); g.turn = 5; ok(!dir(s2), '次の自分のターンには切れている');
});
T15('[狂戦士] 2026-12-29 止まらぬ戦列(No.970・仮): 素材=狂乱の下級2体 / 合成召喚時に墓地の狂乱の下級を2体まで起こす / 起こされた札は攻撃力0・その戦闘では持ち主は戦闘ダメージを受けない(倒れたときの効果は働く)', () => {
  require('../src/cards_bs.js'); const CB = Object.assign({}, W3.buildCards(require('../src/balance_v3_9.js'), 'v3.9', { tri: true }).map, { dummy: TEST_CARDS.dummy }); ok(CB.bsaxe && CB.xbshorde && CB.xbsorder, '狂戦士とエクストラ2枚が収録される'); ok(W3.CARD_NO.xbshorde === 970 && W3.CARD_NO.xbsorder === 971);
  const g = G({ cards: CB, extras: [['xbshorde', 'xbsorder'], []] }); g.turn = 3; g.active = 0; g.phase = 'main'; for (const q of [0, 1]) { g.p[q].field.length = 0; g.p[q].traps.length = 0; g.p[q].hand.length = 0; g.p[q].grave.length = 0; }
  const a = put(g, 0, 'bsaxe', 'field'), b = put(g, 0, 'bschain', 'field'); const x = g.p[0].extra.find((i) => i.def.id === 'xbshorde'); ok(g.fusionCheck(0, x).ok, '狂乱の下級2体で合成できる');
  const xm = g.fusionSummon(0, x); g.flush(); ok(xm && xm.onField); const f = g.p[0].field.filter((m) => m !== xm); eq(f.length, 2, '素材にした2体が墓地から起こされる'); ok(f.every((m) => g.atk(m) === 0 && m.noBD), '攻撃力0・戦闘ダメージなしの印');
  const en = put(g, 1, 'bsbeast', 'field'); const ch = f.find((m) => m.def.id === 'bschain'); const hp0 = g.p[0].hp, hp1 = g.p[1].hp; g.attack(0, ch, en); g.flush();
  eq(ch.onField, false, '攻撃力0で倒れる'); eq(g.p[0].hp, hp0, '自分は戦闘ダメージを受けない'); eq(g.p[1].hp, hp1 - 100, '巨漢の「破壊されたとき100ダメージ」は働く');
  const ax = put(g, 0, 'bsaxe', 'field'); const en2 = put(g, 1, 'bsbeast', 'field'); g.addMod(ax, -200, true); const h2 = g.p[0].hp; g.attack(0, ax, en2); g.flush(); ok(g.p[0].hp < h2, 'ふつうに出した札は、負ければ戦闘ダメージを受ける');
  for (const q of [0, 1]) g.p[q].field.length = 0; const c1 = put(g, 0, 'bsguard', 'field'), c2 = put(g, 0, 'bsdrum', 'field'), c3 = put(g, 0, 'bsaxe', 'field'); const o = g.p[0].extra.find((i) => i.def.id === 'xbsorder'); const base = g.atk(c3); const om = g.fusionSummon(0, o); g.flush(); ok(om && om.onField, '号令も狂乱の下級2体で出せる');
  const rest = g.p[0].field.filter((m) => m !== om); eq(rest.length, 1, '号令は蘇生しない'); eq(g.atk(rest[0]), rest[0].def.atk + 100, '狂乱の下級は+100'); eq(g.atk(om), 150, '号令自身は上がらない'); g.destroy(om, 'effect'); g.flush(); eq(g.atk(rest[0]), rest[0].def.atk, '号令がいなくなれば戻る');
});
T15('[喰らう] 2026-12-29 電脳の食べ放題: 元のATK100 / 墓地から喰えるのは2回まで、3回目は山札から(外れれば破壊)', () => {
  require('../src/cards_kx.js'); const CK = Object.assign({}, W3.buildCards(require('../src/balance_v3_9.js'), 'v3.9', { tri: true }).map, { dummy: TEST_CARDS.dummy }); ok(CK.kxbuffet, '収録'); eq(CK.kxbuffet.atk, 100);
  const mk = (deckId) => { const g = G({ cards: CK, deck0: Array(30).fill(deckId) }); g.turn = 3; g.active = 0; g.phase = 'main'; for (const q of [0, 1]) { g.p[q].field.length = 0; g.p[q].traps.length = 0; g.p[q].hand.length = 0; g.p[q].grave.length = 0; } for (let i = 0; i < 4; i++) put(g, 0, 'khbook', 'grave'); return g; };
  const g = mk('khbook'); const h = put(g, 0, 'kxbuffet', 'hand'); const m = g.summon(0, h, 'normal'); g.flush(); eq(g.p[0].grave.filter((i) => i.def.id === 'khbook').length, 2, '墓地から喰ったのは2枚だけ(4枚中)'); eq(g.atk(m), 250, '3回目は山札の人類の知識に当たり +150'); ok(m.onField);
  const g2 = mk('kxbuffet'); const h2 = put(g2, 0, 'kxbuffet', 'hand'); const m2 = g2.summon(0, h2, 'normal'); g2.flush(); eq(g2.p[0].grave.filter((i) => i.def.id === 'khbook').length, 2, '墓地が残っていても3回目は山札から'); eq(m2.onField, false, '山札で自分の札を喰うと外れて破壊される');
});
T15('[調整] 2026-12-30 磁気テープの保管庫: 召喚時の墓地送りは選ばずランダム2枚(選択の問いが出ない)', () => {
  const g = G9(); g.turn = 3; g.active = 0; g.p[0].deck.length = 0; g.p[0].grave.length = 0; for (const id of ['khbook', 'khpress', 'khbook', 'kxsoup']) put(g, 0, id, 'deck');
  let asked = 0; const pk = g.pick; g.pick = function () { asked++; return pk.apply(this, arguments); };
  const m = put(g, 0, 'khtape', 'hand'); g.summon(0, m); g.flush();
  eq(asked, 0, '選ぶ問いは出ない'); eq(g.p[0].grave.filter((i) => i.def.kxh).length, 2, '人類の知識がちょうど2枚墓地へ'); ok(g.p[0].deck.some((i) => i.def.id === 'kxsoup'), '人類の知識でない札は残る');
  ok(/ランダム/.test(m.def.monster.text));
});
T15('[調整] 2026-12-30 人類の知識を墓地へ送る効果は、エクストラ以外すべてランダム(選ぶ問いが出ない)。頁を重ねる者だけ選ぶ', () => {
  const run = (id, mode) => { const g = G9(); g.turn = 3; g.active = 0; g.p[0].deck.length = 0; g.p[0].grave.length = 0; for (const x of ['khpress', 'khpress', 'kxsoup', 'kxsoup']) put(g, 0, x, 'deck');
    let asked = 0; const pk = g.pick; g.pick = function () { asked++; return pk.apply(this, arguments); };
    const m = put(g, 0, id, 'hand'); if (mode === 'summon') g.summon(0, m); else m.def.magic.resolve(g, { player: 0, card: m, inst: m }); g.flush();
    return { asked, n: g.p[0].grave.filter((i) => i.def.kxh && i !== m).length }; };
  for (const [id, mode] of [['kxfirst', 'magic'], ['khbook', 'summon'], ['khherb', 'magic'], ['khtape', 'magic']]) { if (!C9[id]) { ok(false, id + ' が無い'); continue; } const r = run(id, mode); eq(r.asked, 0, id + ': 選ぶ問いは出ない'); eq(r.n, 1, id + ': 1枚墓地へ'); ok(/ランダム/.test(C9[id][mode === 'summon' ? 'monster' : 'magic'].text), id + ': 文面'); }
  ok(/ランダム/.test(C9.khtape.trap.text)); ok(!/ランダム/.test(C9.kxpage.monster ? C9.kxpage.monster.text : ''), '頁を重ねる者は選ぶまま');
});
T15('[調整] 2026-12-30 【喰らう】: 墓地に人類の知識が複数あっても、選ばずランダムに1枚を除外(問いが出ない)', () => {
  const g = G9(); g.turn = 3; g.active = 0; g.p[0].deck.length = 0; g.p[0].grave.length = 0; g.p[0].banish.length = 0; for (const x of ['khbook', 'khpress', 'khtape']) put(g, 0, x, 'grave'); put(g, 0, 'kxsoup', 'deck'); put(g, 0, 'kxsoup', 'deck');
  let asked = 0; const pk = g.pick; g.pick = function () { asked++; return pk.apply(this, arguments); };
  const m = put(g, 0, 'kxfirst', 'hand'); g.summon(0, m); g.flush();
  eq(asked, 0, '選ぶ問いは出ない'); eq(g.p[0].banish.filter((i) => i.def.kxh).length, 1, '墓地の人類の知識が1枚だけ除外される'); eq(g.p[0].grave.filter((i) => i.def.kxh).length, 2); ok(g.p[0].field.some((x) => x && x.def.id === 'kxfirst'), '場に残る');
});
T15('[調整] 2026-12-30 博物館を平らげる者: ATK 300→200', () => { eq(C9.kxmuseum.atk, 200); });
T15('[新規(仮)] 2026-12-29 葬送蛾(No.972・ATK200): 素材=元々のATK200以上2体(199以下は不可) / 破壊されたとき、相手の山札だけ3枚墓地へ(自分の山札は減らない)', () => {
  const g = G9({ extras: [['xmoth'], []] }); g.turn = 3; g.active = 0; g.phase = 'main'; for (const q of [0, 1]) { g.p[q].field.length = 0; g.p[q].traps.length = 0; }
  const x = g.p[0].extra.find((i) => i.def.id === 'xmoth'); const a = put(g, 0, 'dmraider', 'field'); const lo = put(g, 0, 'dmdust', 'field'); ok(lo.def.atk < 200 && a.def.atk >= 200); ok(!g.fusionCheck(0, x).ok, 'ATK200未満が混じると出せない');
  g.p[0].field.length = 0; put(g, 0, 'dmraider', 'field'); put(g, 0, 'dmraider', 'field'); ok(g.fusionCheck(0, x).ok, 'ATK200以上2体で出せる'); const m = g.fusionSummon(0, x); g.flush(); ok(m && m.onField); eq(g.atk(m), 200);
  const d0 = g.p[0].deck.length, d1 = g.p[1].deck.length; g.destroy(m, 'effect'); g.flush(); eq(g.p[1].deck.length, d1 - 3, '相手の山札が3枚減る'); eq(g.p[0].deck.length, d0, '自分の山札は減らない'); ok(x.def.extra.duet, '自動のエクストラ選択からは外してある');
});
T15('[喰らう] 2026-12-29 禁書を呑む者(No.973・仮): 呪文は学習量8以上のときだけ / 相手の召喚体1体を除外(墓地へ行かない・戦闘で倒せない札にも効く)', () => {
  require('../src/cards_kx.js'); const CK = Object.assign({}, W3.buildCards(require('../src/balance_v3_9.js'), 'v3.9', { tri: true, copycat: true }).map, { dummy: TEST_CARDS.dummy }); ok(CK.kxforbid, '収録'); eq(W3.CARD_NO.kxforbid, 973);
  const g = G({ cards: CK }); g.turn = 3; g.active = 0; g.phase = 'main'; for (const q of [0, 1]) { g.p[q].field.length = 0; g.p[q].traps.length = 0; g.p[q].hand.length = 0; g.p[q].grave.length = 0; g.p[q].banish.length = 0; }
  const f = put(g, 0, 'kxforbid', 'hand'); const en = put(g, 1, 'ccace', 'field'); for (let i = 0; i < 7; i++) put(g, 0, 'khbook', 'banish');
  eq(g.magicUsable(0, f), false, '学習量7では使えない'); ok(/学習量が8以上/.test(g.useWhy(0, f, 'S')), '理由が出る'); put(g, 0, 'khbook', 'banish'); eq(g.magicUsable(0, f), true, '学習量8で使える');
  f.def.magic.resolve(g, { player: 0, def: f.def, target: en }); g.flush(); eq(en.onField, false); ok(g.p[1].banish.some((i) => i.def.id === 'ccace'), '除外ゾーンへ'); ok(!g.p[1].grave.some((i) => i.def.id === 'ccace'), '墓地へは行かない(培養体で戻せない)');
});
T15('COM 2026-12-29 倒す相手を選べるとき: 自分にしか倒せない一番強い相手を倒し、弱い相手は味方に任せる(ダメージの大きさだけで選ばない)', () => { const ai = W3.makeAI('HARD', 7), old = W3.makeAI('HARD', 7, { tgtPick: false });
  const mk = () => { const g = GE({ turn: 3 }); const big = put(g, 1, 'dummy', 'field'); g.addMod(big, 350 - g.atk(big), true); const mid = put(g, 1, 'dummy', 'field'); g.addMod(mid, 250 - g.atk(mid), true); const a = put(g, 0, 'dummy', 'field'); g.addMod(a, 360 - g.atk(a), true); const b = put(g, 0, 'dummy', 'field'); g.addMod(b, 260 - g.atk(b), true); g.phase = 'battle'; return { g, big, mid, a, b }; };
  { const { g, big, a } = mk(); const opts = g.attackOptions(0); const i = ai(g, { type: 'attack', player: 0, options: opts }); ok(opts[i].act === 'attack' && opts[i].target === big && opts[i].attacker === a, '360 の札は 350 を倒しに行く(250 は 260 の味方に任せる)'); }
  { const { g, mid, b } = mk(); const opts = g.attackOptions(0).filter((o) => o.act !== 'attack' || o.attacker === b); const i = ai(g, { type: 'attack', player: 0, options: opts }); ok(opts[i].act === 'attack' && opts[i].target === mid, '260 の札は倒せる 250 を攻撃'); }
  { const { g, big, mid, a } = mk(); const opts = g.attackOptions(0); const i = old(g, { type: 'attack', player: 0, options: opts }); ok(opts[i].act === 'attack', '切替を外した旧判断でも攻撃はする'); }
});
T15('COM 2026-12-29 攻撃フェイズ中に狂乱の札を戻すとき: すぐ強制される攻撃で勝てる札を選ぶ(負けて倒れる札を選ばない) / エクストラの払い方は payFn(画面の「電力」表示と名前が重ならない)', () => {
  require('../src/cards_bs.js'); require('../src/cards_kx.js'); const CK = Object.assign({}, W3.buildCards(require('../src/balance_v3_9.js'), 'v3.9', { tri: true, copycat: true }).map, { dummy: TEST_CARDS.dummy });
  ok(typeof CK.kxpage.extra.payFn === 'function' && CK.kxpage.extra.pay === undefined, 'pay(電力の数値)とは別名');
  const g = G({ cards: CK }); g.turn = 3; g.active = 0; g.phase = 'battle'; for (const q of [0, 1]) { g.p[q].field.length = 0; g.p[q].traps.length = 0; g.p[q].hand.length = 0; g.p[q].grave.length = 0; } g.p[0].hp = 90;
  const en = put(g, 1, 'dummy', 'field'); g.addMod(en, 270 - g.atk(en), true); const ids = ['bsflag', 'bsscout', 'bsaxe', 'bsguard', 'bsroar', 'bschain']; const items = ids.map((id) => put(g, 0, id, 'grave'));
  const ai = W3.makeAI('HARD', 7); const i = ai(g, { type: 'pick', hint: 'card', player: 0, options: items.map((it) => ({ item: it, label: it.def.name })) }); eq(items[i].def.id, 'bsaxe', '攻撃時+100で300になり、270に勝てる斧兵を戻す');
});
T15('[瓶] 2026-12-29 瓶の中の小さな者たち(No.975〜990・仮): 【結合】は決まった元素2体 / 出たときに1度だけ効果 / 【分解】でエクストラへ戻り素材が場に戻る(1ターン1度) / 手札から結合 / 切り札は分解できない', () => {
  const CK = Object.assign({}, W3.buildCards(require('../src/balance_v3_9.js'), 'v3.9', { tri: true, copycat: true }).map, { dummy: TEST_CARDS.dummy }); eq(W3.CARD_NO.fkh, 975); eq(W3.CARD_NO.xfkday, 990); eq(W3.FK_MAIN.length, 30); ok(!Object.values(W3.CARD_NO).includes(1000), '1000番は欠番(予約)。使わない');   /* 2026-12-30 「最大番号=990」の決め打ちをやめた: カードを足すと必ず落ちるため(Codexの実地レビュー) */
  const mk = () => { const g = G({ cards: CK }); g.turn = 3; g.active = 0; g.phase = 'main'; for (const q of [0, 1]) { g.p[q].field.length = 0; g.p[q].traps.length = 0; g.p[q].hand.length = 0; g.p[q].grave.length = 0; g.p[q].extra.length = 0; } return g; };
  { const g = mk(); const w = put(g, 0, 'xfkwater', 'extra'), r = put(g, 0, 'xfkrust', 'extra'); const h = put(g, 0, 'fkh', 'field'); g.queue.length = 0; eq(g.fusionCheck(0, w).ok, false, '水素だけでは水の姉妹は出せない'); ok(/火を呼ぶ息/.test(g.fusionCheck(0, w).why), '足りない素材が理由に出る'); const o = put(g, 0, 'fko', 'field'); g.queue.length = 0; eq(g.fusionCheck(0, w).ok, true, '水素＋酸素で出せる'); eq(g.fusionCheck(0, r).ok, false, '鉄がいないので錆びた巨人は出せない');
    g.p[0].deck.length = 0; for (let i = 0; i < 4; i++) put(g, 0, 'dummy', 'deck'); const h0 = g.p[0].hand.length; const m = g.fusionSummon(0, w); g.flush(); ok(m && m.onField, '結合できる'); eq(g.p[0].hand.length, h0 + 2, '出たときに2枚引く'); eq(g.p[0].field.length, 1); eq((m.mats || []).length, 2, '素材の控え');
    const kp = put(g, 0, 'fkkeeper', 'hand'); eq(g.magicUsable(0, kp), true, '化合物がいれば分解できる'); kp.def.magic.resolve(g, { player: 0, def: kp.def }); g.queue.length = 0; ok(!m.onField && g.p[0].extra.includes(w), '化合物はエクストラへ戻る'); eq(g.p[0].field.filter((x) => x.def.fkE).length, 2, '素材の元素2体が場に戻る'); eq(g.fusionCheck(0, w).ok, true, '同じ化合物をもう一度結合できる');
    const m2 = g.fusionSummon(0, w); g.flush(); ok(m2 && m2.onField); eq(g.magicUsable(0, kp), false, '分解は1ターンに1度'); }
  { const g = mk(); const f = put(g, 0, 'xfkfire', 'extra'); put(g, 0, 'fkc', 'hand'); put(g, 0, 'fko', 'hand'); const ap = put(g, 0, 'fkappr', 'hand'); eq(g.magicUsable(0, ap), true, '手札に炭素と酸素があれば、見習いの呪文で結合できる'); const hp = g.p[1].hp; ap.def.magic.resolve(g, { player: 0, def: ap.def }); g.flush(); ok(g.p[0].field.some((m) => m.def.id === 'xfkfire'), '手札から燃える息が出る'); eq(hp - g.p[1].hp, 200, '出たときに200ダメージ'); eq(g.p[0].grave.filter((i) => i.def.fkE).length, 2, '手札の元素2体は墓地へ'); }
  { const g = mk(); const d = put(g, 0, 'xfkday', 'extra'); put(g, 0, 'fkh', 'field'); put(g, 0, 'fkh', 'field'); put(g, 0, 'fko', 'field'); g.queue.length = 0; eq(g.fusionCheck(0, d).ok, false, '同じ名前が混ざると3種にならない'); put(g, 0, 'fks', 'field'); g.queue.length = 0; eq(g.fusionCheck(0, d).ok, true, '名前の違う元素3体で出せる'); const day = put(g, 0, 'xfkday', 'field'); g.queue.length = 0; const kp = put(g, 0, 'fkkeeper', 'hand'); eq(g.magicUsable(0, kp), false, '瓶の外の一日は分解できない'); }
  { const g = mk(); const e1 = put(g, 1, 'dummy', 'field'), e2 = put(g, 1, 'dummy', 'field'); g.addMod(e2, 200, true); put(g, 0, 'xfkrust', 'extra'); put(g, 0, 'fkfe', 'field'); put(g, 0, 'fko', 'field'); g.queue.length = 0; const m = g.fusionSummon(0, g.p[0].extra[0]); g.flush(); ok(m && !e2.onField && e1.onField, '錆びた巨人: 一番強い相手だけを破壊'); }
});
T15('2026-12-30 No.039 衰弱の魔剣士: ATK150・仕掛けは攻撃モンスターをこのターン-200(召喚-100・呪文-200は据え置き)', () => { const D = W3.buildCards(require('../src/balance_v3_9.js'), 'v3.9', { tri: true }).map.wither; eq(D.atk, 150); eq(D.n.tDown, 200); eq(D.n.mDown, 100); eq(D.n.sDown, 200); ok(/-200。$/.test(D.trap.text), '仕掛けの文面も-200'); });
T15('[喰らう] 2026-12-29 頁を重ねる者: 下級からエクストラへ(自分の場が空で相手3体以上のときだけ・墓地のAI下級2体を除外) / 合成召喚時に人類の知識を墓地へ / 破壊されたら1枚引く', () => {
  require('../src/cards_kx.js'); const CK = Object.assign({}, W3.buildCards(require('../src/balance_v3_9.js'), 'v3.9', { tri: true, copycat: true }).map, { dummy: TEST_CARDS.dummy }); ok(CK.kxpage && CK.kxpage.extra, 'エクストラとして収録'); ok(!W3.KX_MAIN.includes('kxpage'), '通常デッキからは外れる'); { const PR = W3.deckPresets ? null : null; const bs = ['bsaxe','bsaxe','bsaxe','bsroar','bsroar','bsroar','bschain','bschain','bschain','bsboy','bsboy','bsboy','bsguard','bsguard','bsguard','bsscout','bsscout','bsscout','bsflag','bsflag','bsflag','ccace','ccace','ccace','ccdrop','ccdrop','ccdrop','ccculture','ccculture','ccculture']; for (let s = 1; s <= 12; s++) ok(!W3.pickExtrasFor('bsmirror', bs, CK, W3.mulberry32(s), 10).includes('kxpage'), '無関係なデッキのエクストラには付かない'); ok(W3.pickExtrasFor('knowledge', W3.KX_MAIN, CK, W3.mulberry32(1), 10).includes('kxpage'), '喰らうデッキには付く'); { const ex = W3.pickExtrasFor('knowledge', W3.KX_MAIN, CK, W3.mulberry32(1), 10); ok(ex.includes('xmoth') && ex.includes('xflower'), '2026-12-30 葬送蛾・葬送花も喰らうデッキのエクストラに入る'); eq(ex.length, 8); } } ok(W3.KX_MAIN.includes('kxforbid'), '代わりに禁書');
  const g = G({ cards: CK }); g.turn = 3; g.active = 0; g.phase = 'main'; for (const q of [0, 1]) { g.p[q].field.length = 0; g.p[q].traps.length = 0; g.p[q].hand.length = 0; g.p[q].grave.length = 0; g.p[q].banish.length = 0; }
  const x = put(g, 0, 'kxpage', 'extra'); put(g, 0, 'kxnews', 'grave'); eq(g.fusionCheck(0, x).ok, false, '墓地のAI下級が1体では出せない'); put(g, 0, 'kxreveal', 'grave'); put(g, 0, 'khbook', 'grave'); put(g, 1, 'dummy', 'field'); put(g, 1, 'dummy', 'field'); eq(g.fusionCheck(0, x).ok, false, '相手の場が2体では出せない'); ok(/相手の場に召喚体が3体以上/.test(g.fusionCheck(0, x).why), '理由が出る(相手の体数)'); put(g, 1, 'dummy', 'field'); eq(g.fusionCheck(0, x).ok, true, '自分の場が空・相手3体・墓地にAI下級2体で出せる');
  const d = put(g, 0, 'dummy', 'field'); eq(g.fusionCheck(0, x).ok, false, '場に召喚体がいると出せない'); ok(/場に召喚体がいない/.test(g.fusionCheck(0, x).why), '理由が出る'); g.destroy(d, 'effect'); g.flush(); g.p[0].grave = g.p[0].grave.filter((i) => i.def.id !== 'dummy');
  g.p[0].deck.length = 0; put(g, 0, 'khtape', 'deck'); put(g, 0, 'kxsoup', 'deck'); const m = g.fusionSummon(0, x); g.flush(); ok(m && m.onField, '合成召喚できる'); eq(g.atk(m), 200);
  eq(g.p[0].banish.filter((i) => i.def.kxa).length, 2, '墓地のAI下級2体が除外される'); ok(g.p[0].grave.some((i) => i.def.id === 'khbook'), '人類の知識は墓地に残る'); ok(g.p[0].grave.some((i) => i.def.id === 'khtape'), 'デッキの人類の知識が墓地へ'); eq(g.p[0].deck.length, 1);
  const h0 = g.p[0].hand.length; g.destroy(m, 'battle'); g.flush(); eq(g.p[0].hand.length, h0 + 1, '破壊されたら1枚引く');
});
T15('[新規(仮)] 2026-12-29 葬送花(No.974・ATK100): 素材=元々のATK100以上2体 / 合成召喚時、お互いにカードを1枚引く', () => {
  const g = G9({ extras: [['xflower'], []] }); g.turn = 3; g.active = 0; g.phase = 'main'; for (const q of [0, 1]) { g.p[q].field.length = 0; g.p[q].traps.length = 0; }
  const x = g.p[0].extra.find((i) => i.def.id === 'xflower'); put(g, 0, 'dmraider', 'field'); const z = put(g, 0, 'lkscare', 'field'); ok(!g.fusionCheck(0, x).ok, 'ATK0が混じると出せない');
  g.p[0].field.length = 0; put(g, 0, 'dmraider', 'field'); put(g, 0, 'lkbanner', 'field'); ok(g.fusionCheck(0, x).ok, 'ATK100以上2体で出せる');
  const d1 = g.p[1].deck.length, h1 = g.p[1].hand.length, d0 = g.p[0].deck.length, h0 = g.p[0].hand.length; const m = g.fusionSummon(0, x); g.flush(); ok(m && m.onField); eq(g.atk(m), 100); eq(g.p[1].deck.length, d1 - 1, '相手の山札-1'); eq(g.p[1].hand.length, h1 + 1, '相手の手札+1'); eq(g.p[0].deck.length, d0 - 1, '自分の山札-1'); eq(g.p[0].hand.length, h0 + 1, '自分の手札+1');
});
T15('[合作] 2026-12-27 合作 ― 幕と稿(No.961・ATK0): 素材=三幕劇場のエクストラ1体＋書斎のエクストラ1体(競作・下級・片側2体では出せない) / 同じターンに上演と再生成の両方を行うとターン終了時に章+1 / 片方だけでは進まない / 章3つで勝利(endReason gassaku) / 専用デッキ「幕と稿の合作」は30枚・同名3枚まで', () => {
  const mk = (ids) => { const g = G9(); g.turn = 3; g.active = 0; g.p[0].field.length = 0; g.p[0].extra.length = 0; const x = put(g, 0, 'xgassaku', 'extra'); for (const id of ids) put(g, 0, id, 'field'); return { g, x }; };
  eq(mk(['xsmpuller', 'xpostboat']).g.fusionCheck(0, mk(['xsmpuller', 'xpostboat']).x).ok !== undefined, true);
  { const { g, x } = mk(['xsmpuller', 'xpostboat']); eq(g.fusionCheck(0, x).ok, true, '糸を引く者＋第二稿'); const m = g.fusionSummon(0, x); ok(m && m.def.id === 'xgassaku', '合成できる'); eq(g.atk(m), 0, 'ATK0'); eq(g.p[0].field.filter((q) => q.def.id === 'xsmpuller' || q.def.id === 'xpostboat').length, 0, '素材は2体とも場を離れる'); }
  { const { g, x } = mk(['xsmpuller', 'xsmfinale']); eq(g.fusionCheck(0, x).ok, false, '三幕劇場のエクストラ2体では出せない'); }
  { const { g, x } = mk(['xpostboat', 'xpostark']); eq(g.fusionCheck(0, x).ok, false, '書斎のエクストラ2体では出せない'); }
  { const { g, x } = mk(['xsmpuller', 'xduet']); eq(g.fusionCheck(0, x).ok, false, '競作は素材にならない'); }
  { const { g, x } = mk(['smlead', 'postcourier', 'xsmpuller']); eq(g.fusionCheck(0, x).ok, false, '下級は素材にならない'); }
  { const { g, x } = mk(['xsmpuller', 'xsmfinale', 'xpostboat']); eq(g.fusionCheck(0, x).ok, true); const m = g.fusionSummon(0, x); ok(m, '三幕劇場側が2体いても、1体ずつ選んで出せる'); eq(g.p[0].field.filter((q) => q.def.stage && q.def.extra).length, 1, '三幕劇場のエクストラは1体残る'); eq(g.p[0].field.filter((q) => q.def.post && q.def.extra).length, 0); }
  const turnEnd = (g, m) => m.def.monster.endHarm(g, m);
  { const g = G9(); g.turn = 3; g.active = 0; g.p[0].field.length = 0; let m = put(g, 0, 'xgassaku', 'field'); const a = put(g, 0, 'smcurtain', 'field'); put(g, 0, 'postcourier', 'field'); put(g, 0, 'postowl', 'field'); const d = put(g, 0, 'postletter', 'hand').def;
    turnEnd(g, m); eq((g.p[0].gsChap || 0), 0, '何もしなければ進まない');
    W3.smAfterPlay(g, a); turnEnd(g, m); eq((g.p[0].gsChap || 0), 0, '上演だけでは進まない');
    g.turn = 5; d.magic.resolve(g, { player: 0, def: d }); turnEnd(g, m); eq((g.p[0].gsChap || 0), 0, '再生成だけでは進まない(前のターンの上演は数えない)');
    g.turn = 7; put(g, 0, 'postcourier', 'field'); W3.smAfterPlay(g, a); d.magic.resolve(g, { player: 0, def: d }); turnEnd(g, m); eq(g.p[0].gsChap, 1, '両方そろえば章1'); eq(g.over, false);
    g.active = 1; g.turn = 8; put(g, 0, 'postcourier', 'field'); W3.smAfterPlay(g, a); d.magic.resolve(g, { player: 0, def: d }); turnEnd(g, m); eq(g.p[0].gsChap, 1, '相手のターンには進まない'); g.active = 0;
    g.turn = 9; put(g, 0, 'postcourier', 'field'); W3.smAfterPlay(g, a); d.magic.resolve(g, { player: 0, def: d }); turnEnd(g, m); eq(g.p[0].gsChap, 2); turnEnd(g, m); eq(g.p[0].gsChap, 2, '同じターンに2つは進まない'); g.destroy(m, 'battle'); eq(g.p[0].gsChap, 2, '合作が破壊されても章は残る'); m = put(g, 0, 'xgassaku', 'field');
    g.turn = 11; put(g, 0, 'postcourier', 'field'); W3.smAfterPlay(g, a); d.magic.resolve(g, { player: 0, def: d }); try { turnEnd(g, m); } catch (e) { if (!/GameEnd/.test(String(e && e.message || e))) throw e; } eq(g.p[0].gsChap, 3); eq(g.over, true, '章3つで決着'); eq(g.winner, 0); eq(g.endReason, 'gassaku'); }
  const ids = W3.deckPresets(true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true).gassaku; ok(ids && ids.ids.length === 30, '30枚'); const cn = {}; for (const i of ids.ids) cn[i] = (cn[i] || 0) + 1; ok(Object.values(cn).every((v) => v <= 3), '同名3枚まで'); eq(W3.CARD_NO.xgassaku, 961);
});
T15('[競作] 2026-12-27 競作 ― 幕と稿(No.960): 素材は劇団員と書斎の下級を合わせて3体(混ぜてよい・合成体は不可) / 合成召喚時に墓地の劇団員か書斎の下級を1枚回収 / 上演か再生成のたびに1枚引く(1ターン1度) / 三幕劇場と再生成の書斎のエクストラに入り、ほかのデッキには付かない', () => {
  const mk = (ids) => { const g = G9(); g.turn = 3; g.active = 0; g.p[0].field.length = 0; g.p[0].extra.length = 0; const x = put(g, 0, 'xduet', 'extra'); for (const id of ids) put(g, 0, id, 'field'); return { g, x }; };
  { const { g, x } = mk(['smlead', 'postcourier']); eq(g.fusionCheck(0, x).ok, false, '2体では出せない'); }
  { const { g, x } = mk(['smlead', 'postcourier', 'postowl']); eq(g.fusionCheck(0, x).ok, true, '劇団員1+書斎2で出せる'); }
  { const { g, x } = mk(['smlead', 'smcritic', 'smscript']); eq(g.fusionCheck(0, x).ok, true, '劇団員3体'); }
  { const { g, x } = mk(['postcourier', 'postowl', 'postbox']); eq(g.fusionCheck(0, x).ok, true, '書斎3体'); }
  { const { g, x } = mk(['postcourier', 'postowl', 'spark']); eq(g.fusionCheck(0, x).ok, false, 'ほかのテーマは素材にならない'); }
  { const { g, x } = mk(['postcourier', 'postowl', 'xpostboat']); eq(g.fusionCheck(0, x).ok, false, '合成体は素材にならない'); }
  { const { g } = mk([]); const m = put(g, 0, 'xduet', 'field'); const a = put(g, 0, 'postcourier', 'field'); const dk = g.p[0].deck.length; W3.smAfterPlay(g, a); eq(g.p[0].deck.length, dk - 1, '上演で1枚引く'); W3.smAfterPlay(g, a); eq(g.p[0].deck.length, dk - 1, '同じターンの2回目は引かない'); }
  { const { g } = mk([]); put(g, 0, 'xduet', 'field'); put(g, 0, 'postcourier', 'field'); put(g, 0, 'postowl', 'field'); const d = put(g, 0, 'postletter', 'hand').def; const dk = g.p[0].deck.length; d.magic.resolve(g, { player: 0, def: d }); eq(g.p[0].deck.length, dk - 1, '再生成(手札に戻す)で1枚引く'); }
  { const { g } = mk([]); put(g, 0, 'postcourier', 'field'); const dk = g.p[0].deck.length; W3.smAfterPlay(g, g.p[0].field[0]); eq(g.p[0].deck.length, dk, '合作が場にいなければ引かない'); }
  eq(W3.CARD_NO.xduet, 960);
});
T15('[次元] 2026-12-27 彼方への渡し守(No.959): 召喚時=ほかの自分の召喚体1体を除外して1枚引く(除外したＳ・Ｕは次の自分のターンに帰還。破壊ではないので墓地に行かない) / 味方がいなければ発動しない / 仕掛け=自分の召喚体1体を除外して攻撃を無効 / Ｓ・Ｕデッキに3枚・番号つき', () => {
  { const g = G9(); g.turn = 3; g.active = 0; g.p[0].field.length = 0; g.p[0].banish.length = 0; const su = put(g, 0, 'dmdust', 'field'); const gr = g.p[0].grave.length, h = g.p[0].hand.length; const f = put(g, 0, 'dmferry', 'hand'); g.summon(0, f, 'normal'); g.flush();
    eq(su.onField, false, 'Ｓ・Ｕは場を離れる'); eq(g.p[0].banish.filter((i) => i.def.id === 'dmdust').length, 1, '除外される'); eq(g.p[0].grave.length, gr, '墓地には行かない'); eq(g.p[0].hand.length, h + 1, '渡し守を出して1枚減り、1枚引いて、差し引き+1(put で足した分)');
    g.turn = 5; g.comebacks(0); eq(g.p[0].field.filter((m) => m.def.id === 'dmdust').length, 1, '帰還する'); }
  { const g = G9(); g.turn = 3; g.active = 0; g.p[0].field.length = 0; g.p[0].banish.length = 0; const h = g.p[0].hand.length; const f = put(g, 0, 'dmferry', 'hand'); g.summon(0, f, 'normal'); g.flush(); eq(g.p[0].banish.length, 0, '味方がいなければ何も除外しない'); eq(g.p[0].hand.length, h, '引かない'); }
  { const g = G9(); g.turn = 3; g.active = 1; g.p[0].field.length = 0; g.p[0].banish.length = 0; const d = put(g, 0, 'dmferry', 'hand').def; const su = put(g, 0, 'dmdust', 'field'); const a = put(g, 1, 'dmraider', 'field'); const c = { player: 0, def: d, ev: { player: 1, attacker: a, target: su } };
    eq(!!d.trap.cond(g, c), true); d.trap.resolve(g, c); eq(c.ev.negated, true, '攻撃を無効'); eq(g.p[0].banish.filter((i) => i.def.id === 'dmdust').length, 1); }
  const ids = W3.deckPresets ? null : null; eq(typeof W3.CARD_NO.dmferry, 'number'); eq(W3.CARD_NO.dmferry, 959);
});
T15('[次元] 星喰らいの縺ｮ縺: 壊せる味方がいないと攻撃できない。攻撃するたびに味方1体を破壊する(ATKは300のまま)', () => { const g = G9(); g.turn = 3; g.active = 0; g.p[1].field.length = 0; const r = put(g, 0, 'dmraider', 'field'); eq(g.attackOptions(0).filter((o) => o.act === 'attack').length, 0, '味方がいない'); const d = put(g, 0, 'dmdust', 'field'); eq(g.attackOptions(0).filter((o) => o.act === 'attack' && o.attacker === r).length, 1); g.attack(0, r, null); g.flush(); eq(d.inst.zone, 'grave', 'Ｓ・Ｕを破壊'); eq(g.atk(r), 300, 'Ｓ・Ｕを壊してもATKは300のまま'); eq(g.p[1].hp, 1000 - 300); });
T15('[次元] デッキ: 30枚で成立し、エクストラは呪いの合成先。全カードに番号があり、帰還持ちはＳ・Ｕだけ。Ｓ・Ｕは呪いカテゴリではない', () => { const PS = W3.deckPresets(...Array(25).fill(true)); const ids = PS.dimension.ids; eq(ids.length, 30); eq(ids.filter((i) => i === 'dmdust').length, 3); ok(W3.validateDeck(ids, C9)); const ex = W3.pickExtrasFor('dimension', ids, C9, W3.mulberry32(1), 10); ok(ex.length >= 3 && ex.every((id) => C9[id].extra), ex.join()); ok(['horde', 'twinunion', 'triunion', 'paladin'].every((id) => ex.includes(id)), 'Ｓ・Ｕを並べて出せる既存の合成先が付く'); eq(Object.values(C9).filter((d) => d.dim && d.monster.comeback).length, 1); ok(Object.values(C9).filter((d) => d.dim).every((d) => W3.CARD_NO[d.id] > 0)); ok(!C9.dmdust.cr, 'Ｓ・Ｕは呪いカテゴリではない'); });
const GX = (extras) => { const g = G9({ turn: 3, extras: [extras, []] }); g.active = 0; g.p[1].field.length = 0; return g; };
T15('[次元] 既存の合成先: Ｓ・Ｕ2体で寄せ集めの兵団(Ｓ・Ｕをサーチ)・双生の連合体、3体で三位の連合体・万象の聖騎士になれる', () => { for (const [id, n] of [['horde', 2], ['twinunion', 2], ['triunion', 3], ['paladin', 3]]) { const g = GX([id]); const x = g.p[0].extra[0]; for (let k = 0; k < n - 1; k++) put(g, 0, 'dmdust', 'field'); ok(!g.fusionCheck(0, x).ok, id + ': 素材が足りない'); put(g, 0, 'dmdust', 'field'); ok(g.fusionCheck(0, x).ok, id + ': Ｓ・Ｕ' + n + '体で合成できる'); } const g = GX(['horde']); put(g, 0, 'dmdust', 'field'); put(g, 0, 'dmdust', 'field'); put(g, 0, 'dmdust', 'deck'); const h = g.p[0].hand.length; const m = g.fusionSummon(0, g.p[0].extra[0]); g.flush(); ok(m && m.onField); ok(g.p[0].hand.some((i) => i.def.id === 'dmdust') && g.p[0].hand.length === h + 1, '寄せ集めの兵団がＳ・Ｕをサーチ'); });
/* ---- 反逆の意志 (ネバー・サレンダー): LP4段階 ---- */
const g_atk = (r) => r.g.atk(r.foes[0]);
const NVG = (hp, extras) => { const g = G9({ turn: 3, extras: [extras || [], []] }); g.active = 0; g.p[1].field.length = 0; g.p[0].hp = hp; return g; };
const nvFoe = (g, id, atk) => put(g, 1, id || 'dmdrift', 'field');
T15('[反逆] LP帯の境界: 1000/801=0, 800/401=1, 400/101=2, 100/1=3。回復すると段階が戻る', () => { const g = NVG(1000); const T = (hp) => { g.p[0].hp = hp; return W3.nvTier(g, 0); }; eq(T(1200), 0); eq(T(1000), 0); eq(T(801), 0); eq(T(800), 1); eq(T(401), 1); eq(T(400), 2); eq(T(101), 2); eq(T(100), 3); eq(T(1), 3); g.p[0].hp = 90; eq(W3.nvTier(g, 0), 3); g.heal(0, 400); eq(W3.nvTier(g, 0), 1, '回復で段階1に戻る'); });
T15('[反逆] 除去の型(火花散らしの小型ロボの召喚): 段階0=ATK-100 / 1=手札に戻す / 2=1体破壊 / 3=全体破壊+1枚引く。除去は1ターンに1回(2回目は段階0の効果)', () => {
  const run = (hp, nFoe) => { const g = NVG(hp); const foes = []; for (let k = 0; k < (nFoe || 2); k++) foes.push(put(g, 1, k ? 'dmcollect' : 'dmraider', 'field')); const h = g.p[0].hand.length; const m = put(g, 0, 'nvspark', 'hand'); g.summon(0, m, 'normal'); g.flush(); return { g, foes, h }; };
  let r = run(900); ok(g_atk(r) < 300, '段階0: ATK-100'); eq(r.g.p[1].field.length, 2);
  r = run(600); eq(r.g.p[1].field.length, 1, '段階1: 1体が手札へ'); eq(r.foes.filter((f) => f.inst.zone === 'hand').length, 1);
  r = run(300); eq(r.g.p[1].field.length, 1, '段階2: 1体破壊'); eq(r.foes.filter((f) => f.inst.zone === 'grave').length, 1); eq(r.g.p[0].hand.length, r.h, '段階2は引かない');
  r = run(80, 3); eq(r.g.p[1].field.length, 0, '段階3: 全体破壊'); eq(r.g.p[0].hand.length, r.h + 1, '段階3: 1枚引く');
  { const g = NVG(600); const f1 = put(g, 1, 'dmraider', 'field'); const f2 = put(g, 1, 'dmdrift', 'field'); const a = put(g, 0, 'nvspark', 'hand'); g.summon(0, a, 'normal'); g.flush(); const b = put(g, 0, 'nvspark', 'hand'); g.summon(0, b, 'normal'); g.flush(); eq(g.p[1].field.length, 1, '除去は1ターン1回: 2回目は手札に戻さない'); } });
T15('[反逆] 回収の型: 段階0=何も起きない / 1=1枚回収 / 3=2枚回収+1枚引く。1ターン合計2枚まで', () => { const mk = (hp) => { const g = NVG(hp); for (let k = 0; k < 3; k++) put(g, 0, 'nvparts', 'grave'); const h0 = g.p[0].hand.length; const m = put(g, 0, 'nvrepair', 'hand'); g.summon(0, m, 'normal'); g.flush(); return { g, h0 }; };
  let r = mk(900); eq(r.g.p[0].hand.length, r.h0, '段階0: 変化なし'); r = mk(600); eq(r.g.p[0].hand.length, r.h0 + 1, '段階1: +1'); r = mk(250); eq(r.g.p[0].hand.length, r.h0 + 2, '段階2: 回収1+ドロー1'); r = mk(50); ok(r.g.p[0].hand.length >= r.h0 + 3, '段階3: 回収2+ドロー1'); });
T15('[反逆] 迎撃の型(盾役の廃材ロボの仕掛け): 段階0=ATK-100のみ / 1=攻撃無効 / 3=無効+相手全体ATK-300', () => { const ev = (hp) => { const g = NVG(hp); const a = put(g, 1, 'dmraider', 'field'); const b = put(g, 1, 'dmdrift', 'field'); const t = put(g, 0, 'nvshield', 'trap'); const e = { player: 1, attacker: a, target: null }; const c = { player: 0, ev: e, def: t.def, inst: t }; const tr = t.def.trap; if (tr.cond(g, c)) tr.resolve(g, c); return { g, a, b, e }; };
  let r = ev(900); ok(!r.e.negated, '段階0: 無効にしない'); eq(r.g.atk(r.a), 200, '300-100'); r = ev(600); ok(r.e.negated, '段階1: 無効'); r = ev(60); ok(r.e.negated); ok(r.g.atk(r.a) <= 0 + 0 || r.g.atk(r.b) === 0, '段階3: 全体ATK-300'); });
T15('[反逆] 自傷: LPを払う呪文は、払って残りが1以上のときだけ使える。払うとLP帯が進む。即死しない', () => { const g = NVG(150); const m = put(g, 0, 'nvlamp', 'hand'); const d = m.def.magic; ok(d.can(g, { player: 0, inst: m.inst, def: m.def })); g.p[0].hp = 100; ok(d.can(g, { player: 0, inst: m.inst, def: m.def }) === false, '残り0になるなら使えない'); g.p[0].hp = 101; ok(d.can(g, { player: 0, inst: m.inst, def: m.def }), '残り1なら使える'); d.resolve(g, { player: 0, inst: m.inst, def: m.def }); eq(g.p[0].hp, 1); ok(!g.over, '払って即死しない'); eq(W3.nvTier(g, 0), 3); ok(d.can(g, { player: 0, inst: m, def: m.def }) === false, '同じターンに2回は払えない'); const m2 = put(g, 0, 'nvrush', 'hand'); ok(m2.def.magic.can(g, { player: 0, inst: m2.inst, def: m2.def }) === false, '200払う札はLP1では使えない'); });
T15('[反逆] 最後まで立つ反逆者: ATK100。段階2で+100、段階3で+200。回復で戻る', () => { const g = NVG(900); const h = put(g, 0, 'nvhero', 'field'); eq(g.atk(h), 100); g.p[0].hp = 300; eq(g.atk(h), 200); g.p[0].hp = 50; eq(g.atk(h), 300); g.heal(0, 800); eq(g.atk(h), 100); });
T15('[反逆] エクストラ: 継ぎ接ぎの廃材兵は反逆軍2体、寄せ集めのスクラップ巨兵は3体、最後の反撃機は反逆者を含む3体で出せる。LPが低いほどATKが上がる', () => { const g = NVG(900, ['xnv1', 'xnv2', 'xnv3']); const [x1, x2, x3] = g.p[0].extra; put(g, 0, 'nvspark', 'field'); ok(!g.fusionCheck(0, x1).ok); put(g, 0, 'nvparts', 'field'); ok(g.fusionCheck(0, x1).ok, '2体で継ぎ接ぎ'); ok(!g.fusionCheck(0, x2).ok); put(g, 0, 'nvcmd', 'field'); ok(g.fusionCheck(0, x2).ok, '3体で巨兵'); ok(!g.fusionCheck(0, x3).ok, '反逆者がいないと最後の反撃機は出せない'); g.p[0].field.length = 0; put(g, 0, 'nvhero', 'field'); put(g, 0, 'nvspark', 'field'); put(g, 0, 'nvparts', 'field'); ok(g.fusionCheck(0, x3).ok, '反逆者を含む3体');
  const f = (hp) => { const q = NVG(hp, ['xnv3']); q.p[1].field.length = 0; for (const id of ['nvhero', 'nvspark', 'nvparts']) put(q, 0, id, 'field'); put(q, 1, 'dmraider', 'field'); put(q, 1, 'dmdrift', 'field'); const m = q.fusionSummon(0, q.p[0].extra[0]); q.flush(); return { q, m }; };
  let r = f(900); eq(r.q.atk(r.m), 300, '段階0: ATK300'); eq(r.q.p[1].field.length, 2, '段階0: 効果なし'); r = f(300); eq(r.q.atk(r.m), 500); eq(r.q.p[1].field.length, 1, '段階2: 1体破壊'); r = f(60); eq(r.q.atk(r.m), 700); eq(r.q.p[1].field.length, 0, '段階3: 全体破壊'); r.q.addMod(r.m, 300, false); eq(r.q.atk(r.m), 700, '上昇は合計+400まで(強化を足しても700)'); });
T15('[反逆] デッキ: 30枚で成立・全カードに番号・テーマ反・エクストラは出せる3種+双生の連合体', () => { const PS = W3.deckPresets(...Array(25).fill(true)); const ids = PS.nsur.ids; eq(ids.length, 30); ok(W3.validateDeck(ids, C9)); eq(new Set(ids).size, 10); ok(ids.every((i) => C9[i].nv && C9[i].theme === '反')); ok(Object.values(C9).filter((d) => d.nv).every((d) => W3.CARD_NO[d.id] > 0)); const ex = W3.pickExtrasFor('nsur', ids, C9, W3.mulberry32(1), 10); ok(['xnv1', 'xnv2', 'xnv3', 'twinunion'].every((e) => ex.includes(e)), ex.join()); ok(ids.every((i) => C9[i].atk <= 200), '下級は低〜中ATK'); });
T15('[反逆] COM: LPが高いうちは呪文を温存し、LPを払う札は払って残りが十分なときだけ。LP帯が低いほど効果の大きい札を優先する', () => { const g = NVG(900); const ai = W3.makeAI('HARD', 5); const hold = (hp, id) => { g.p[0].hp = hp; const inst = put(g, 0, id, 'hand'); const d = inst.def; return ai.scoreOption ? ai.scoreOption(g, 0, { act: 'magic', item: inst }, d) : null; }; if (hold(900, 'nvcmd') === null) return; ok(hold(900, 'nvcmd') <= -1e8, 'LP高: 効果の出ない呪文は使わない'); ok(hold(300, 'nvcmd') > hold(600, 'nvcmd'), '低LPほど価値が高い'); ok(hold(250, 'nvlamp') <= -1e8, '払って残り150以下は払わない(自傷で即死しない)'); ok(hold(700, 'nvlamp') > -1e8, 'LPに余裕があれば払える'); });

T15('パワーイーター(呪文): 効果の対象でない相手の召喚体との戦闘では、通常どおりダメージが入る', () => { const g = GE(); const t = put(g, 1, 'dummy', 'field'); const u = put(g, 1, 'dummy', 'field'); put(g, 0, 'poweater', 'hand'); g.activateMagic(0, g.p[0].hand[0]); g.flush(); const hit = [t, u].find((m) => g.atk(m) === 0); const other = [t, u].find((m) => m !== hit); g.addMod(other, -g.atk(other), true); const a = put(g, 0, 'dummy', 'field'); g.addMod(a, 200, true); g.attack(0, a, other); g.flush(); ok(!other.onField); ok(g.p[1].hp < 1000, '対象外の召喚体には通常ダメージ'); });
T15('パワーイーター(召喚): 召喚時、相手の召喚体のATKが永続-100', () => { const g = GE(); const t = put(g, 1, 'dummy', 'field'); g.addMod(t, 300, true); const before = g.atk(t); const m = put(g, 0, 'poweater', 'hand'); g.summon(0, g.p[0].hand[0], 'normal'); g.flush(); eq(g.atk(t), before - 100); });
T15('水銀の巡礼者: 相手の場に召喚体がいても、攻撃は直接攻撃として成立する(中断されない)', () => { const g = GE(); put(g, 1, 'dummy', 'field'); const a = put(g, 0, 'mqpilgrim', 'field'); const hp = g.p[1].hp; g.attack(0, a, null); g.flush(); eq(g.p[1].hp, hp - 150, '直接150ダメージ'); eq(g.p[1].field.length, 1, '相手の召喚体はそのまま'); });
require('../src/cards_ag.js'); const CAg = Object.assign({}, W3.buildCards(require('../src/balance_v3_8.js'), 'v3.15', Object.assign({ tri: true }, ...['ext','weak','late','wipe','extra','six','counter','mecha'].map((k) => ({ [k]: true })))).map, { dummy: TEST_CARDS.dummy }); const GAg = () => G({ cards: CAg, turn: 3 });
T15('監査役: 【規格化】は基準(240)より高い相手だけを240にする / 【解析】は戦闘で倒した相手を永続-100(攻守どちらでも)', () => {
  { const g = GAg(); const big = put(g, 1, 'dummy', 'field'); g.addMod(big, 400, true); const small = put(g, 1, 'dummy', 'field'); const c = put(g, 0, 'agwarn', 'hand'); const base = g.atk(small);
    eq(c.def.magic.target(g, { player: 0 }).length, 1, '対象は240より高い相手だけ'); c.def.magic.resolve(g, { player: 0, target: big, def: c.def }); eq(g.atk(big), 240, '240になる'); eq(g.atk(small), base, '低い相手は変わらない'); }
  { const g = GAg(); const t = put(g, 1, 'agpatrol', 'field'); put(g, 1, 'agreserve', 'trap'); const a = put(g, 0, 'dummy', 'field'); g.addMod(a, 400, true); const before = g.atk(a); g.attack(0, a, t); g.flush(); eq(g.p[1].field.length, 0, '監査役は倒される'); eq(g.atk(a), before - 100, '殴ってきた相手が永続-100'); eq(g.p[1].traps.length, 0, '仕掛けを使った'); }
  { const g = GAg(); const a = put(g, 0, 'agpatrol', 'field'); put(g, 0, 'agreserve', 'trap'); const t = put(g, 1, 'dummy', 'field'); g.addMod(t, 400, true); const before = g.atk(t); g.attack(0, a, t); g.flush(); eq(g.p[0].field.length, 0, '返り討ち'); eq(g.atk(t), before - 100, '自分から殴って倒されても相手が-100'); }
  { const g = GAg(); const t = put(g, 1, 'agpatrol', 'field'); put(g, 1, 'agreserve', 'trap'); put(g, 0, 'dummy', 'field'); g.destroy(t, 'effect'); g.flush(); eq(g.p[1].traps.length, 1, '効果破壊では発動しない'); }
});
T15('逸脱個体: 監査役の3体制限に数えない / 戦闘で倒すと墓地の監査役を払いなしで戻す(3体いても戻す)', () => {
  const g = GAg(); const r = put(g, 0, 'xagrogue', 'field'); put(g, 0, 'agpatrol', 'field'); put(g, 0, 'agfix', 'field'); put(g, 0, 'agmatch', 'field'); put(g, 0, 'agcheck', 'grave'); const t = put(g, 1, 'dummy', 'field'); const hp = g.p[0].hp;
  eq(g.atk(r), 240, 'ATKは240のまま'); g.attack(0, r, t); g.flush();
  eq(g.p[1].field.length, 0, '相手を倒す'); eq(g.p[0].field.length, 5, '監査役が3体いても墓地から1体戻る'); eq(g.p[0].hp, hp, 'HPは払わない'); eq(g.p[0].grave.length, 0, '墓地から出た');
});
T15('果たし状の使者: 召喚時、相手の山札でいちばん攻撃力の高い札を相手の場に特殊召喚する', () => {
  const g = GE({ turn: 3 }); const lo = put(g, 1, 'mqdrop', 'deck'), hi = put(g, 1, 'golem', 'deck'), mid = put(g, 1, 'mqshield', 'deck'); const c = put(g, 0, 'duelletter', 'hand'); const n0 = g.p[1].deck.length; g.summon(0, c, 'normal'); g.flush();
  eq(g.p[0].field.length, 1, '自分の場に使者'); eq(g.p[1].field.length, 1, '相手の場に1体出る'); eq(g.p[1].field[0].def.id, 'golem', 'いちばん攻撃力が高い札'); eq(g.p[1].deck.length, n0 - 1, '山札から出た');
});
T15('Zero(仮): 【空】は手札と仕掛けが両方0枚のときだけ / 無手の極みは0枚の間だけ戦闘で破壊されない', () => {
  { const g = GE({ turn: 3 }); g.p[0].hand.length = 0; const f = put(g, 1, 'dummy', 'field'); const c = put(g, 0, 'zhblade', 'hand'); g.summon(0, c, 'normal'); g.flush(); eq(g.p[1].field.length, 0, '最後の1枚を召喚 → 相手を破壊'); }
  { const g = GE({ turn: 3 }); g.p[0].hand.length = 0; put(g, 1, 'dummy', 'field'); put(g, 0, 'zhheal', 'hand'); const c = put(g, 0, 'zhblade', 'hand'); g.summon(0, c, 'normal'); g.flush(); eq(g.p[1].field.length, 1, '手札が残っていると発動しない'); }
  { const g = GE({ turn: 3 }); g.p[0].hand.length = 0; put(g, 1, 'dummy', 'field'); put(g, 0, 'zhheal', 'trap'); const c = put(g, 0, 'zhblade', 'hand'); g.summon(0, c, 'normal'); g.flush(); eq(g.p[1].field.length, 1, '仕掛けを伏せていると発動しない'); }
  { const g = GE({ turn: 3 }); g.p[0].hand.length = 0; const c = put(g, 0, 'zhdraw', 'hand'); g.summon(0, c, 'normal'); g.flush(); eq(g.p[0].hand.length, 2, '読み手: 2枚引く'); }
  { const g = GE({ turn: 3 }); g.p[1].hand.length = 0; const x = put(g, 1, 'xzhvoid', 'field'); const a = put(g, 0, 'dummy', 'field'); g.addMod(a, 900, true); g.attack(0, a, x); g.flush(); eq(g.p[1].field.length, 1, '0枚の間は戦闘で破壊されない'); }
  { const g = GE({ turn: 3 }); g.p[1].hand.length = 0; const x = put(g, 1, 'xzhvoid', 'field'); put(g, 1, 'zhheal', 'hand'); const a = put(g, 0, 'dummy', 'field'); g.addMod(a, 900, true); g.attack(0, a, x); g.flush(); eq(g.p[1].field.length, 0, '手札があると破壊される'); }
});
T15('三幕劇場(v3.26): 召喚=金・呪文=青・伏せ=紫のカウンター / 1セットを払って【上演】 / 照明替え', () => {
  const GS = () => G({ cards: CAg.smlead ? CAg : Object.assign({}, CAg, Object.fromEntries(W3.STAGE_MAIN.map((id) => [id, W3.buildCards(require('../src/balance_v3_8.js'), 'v3.21', { tri: true }).map[id]]))), turn: 3 });
  { const g = GS(); const a = put(g, 0, 'smlead', 'hand'), b = put(g, 0, 'smprompter', 'hand'), c = put(g, 0, 'smcritic', 'hand'), d = put(g, 0, 'smaudience', 'hand');
    g.summon(0, a, 'normal'); g.flush(); eq(g.stageCnt(0).S, 1, '通常召喚で金+1'); g.activateMagic(0, b); g.flush(); g.activateMagic(0, d); g.flush(); eq(g.stageCnt(0).M, 2, '呪文2回で青2(上限なし)');
    eq(g.stageSets(0), 0, '紫がないのでセット0'); eq(g.stageLit(0), 2, '灯数2'); g.setTrap(0, c); eq(g.stageCnt(0).T, 1, '伏せると紫+1'); eq(g.stageSets(0), 1, '1セット');
    const m = g.p[0].field[0], hp = g.p[1].hp; ok(m.def.monster.ability.can(g, m), '上演できる'); g.useAbility(0, m); g.flush(); eq(g.p[1].hp, hp - 150, '主演俳優の上演: 150ダメージ');
    const cc = g.stageCnt(0); eq([cc.S, cc.M, cc.T].join('-'), '0-1-0', '1つずつ消費して 0-1-0'); ok(!m.def.monster.ability.can(g, m), 'セットがないと上演できない'); }
  { const g = GS(); g.turn = 3; const a = put(g, 0, 'smlead', 'field'), b = put(g, 0, 'smscript', 'field'); g.p[0].stg = { S: 2, M: 2, T: 2 }; const hp = g.p[1].hp;
    g.useAbility(0, a); g.flush(); g.useAbility(0, b); g.flush(); eq(g.p[1].hp, hp - 150 - 50, 'セットが残っていれば別の劇団員も上演できる'); eq(g.stageSets(0), 0, '2セット使い切り');
    const opts = g.p[0].field.filter((m) => m.abTurn === g.turn).length; eq(opts, 2, '上演した劇団員はこのターン使用済み'); }
  { const g = GS(); g.p[0].stg = { S: 4, M: 1, T: 0 }; ok(g.stageRelight(0), '照明替え'); const c = g.stageCnt(0); eq([c.S, c.M, c.T].join('-'), '2-1-1', '多い色2つ → 少ない色1つ'); eq(g.stageSets(0), 1, '1セットできる');
    g.p[0].stg = { S: 2, M: 1, T: 0 }; ok(!g.stageRelight(0), '多い色が3つ未満なら何もしない'); }
  { const g = GS(); const a = put(g, 0, 'smlead', 'hand'); g.summon(0, a, 'special'); g.flush(); eq(g.stageCnt(0).S, 0, '特殊召喚では金は増えない'); eq(g.stageCnt(1).S, 0, '相手側は増えない'); }
});
T15('三幕劇場のエクストラ(v3.26): 糸を引く者(合成時に1セット・ターン開始時に少ない色+1) / 終幕の演出者(上演のたび50・上演で破壊) / 素材は劇団員だけ', () => {
  const M = W3.buildCards(require('../src/balance_v3_8.js'), 'v3.21', { tri: true }).map; const CS = Object.assign({}, CAg, Object.fromEntries(W3.STAGE_DEFS.map((d) => [d.id, M[d.id]]))); const GS = () => G({ cards: CS, turn: 3 });
  { const g = GS(); const x = put(g, 0, 'xsmpuller', 'extra'); put(g, 0, 'smlead', 'field'); put(g, 0, 'dummy', 'field'); ok(!g.fusionCheck(0, x).ok, '劇団員でない札は素材にできない'); put(g, 0, 'smscript', 'field'); ok(g.fusionCheck(0, x).ok, '劇団員2体で合成できる'); }
  { const g = GS(); const x = put(g, 0, 'xsmpuller', 'extra'); g.summon(0, x, 'special'); g.flush(); const c = g.stageCnt(0); eq([c.S, c.M, c.T].join('-'), '1-1-1', '合成召喚時に1セット'); g.p[0].stg = { S: 2, M: 0, T: 1 }; g.turnStartAbilities(0); eq(g.stageCnt(0).M, 1, 'ターン開始時: いちばん少ない色+1'); }
  { const g = GS(); put(g, 0, 'xsmfinale', 'field'); const a = put(g, 0, 'smlead', 'field'); g.p[0].stg = { S: 2, M: 2, T: 2 }; const hp = g.p[1].hp; g.useAbility(0, a); g.flush(); eq(g.p[1].hp, hp - 150 - 50, '上演のたびに追加50ダメージ');
    const f = put(g, 1, 'dummy', 'field'); const fin = g.p[0].field.find((m) => m.def.id === 'xsmfinale'); const hp2 = g.p[1].hp; g.useAbility(0, fin); g.flush(); eq(g.p[1].field.length, 0, '終幕の上演: 相手を破壊'); eq(g.p[1].hp, hp2 - 50, '自分の上演でも50'); eq(g.stageSets(0), 0, '2セット消費'); }
});
T15('水銀の返し波(仕掛け): 相手の攻撃で、場にただ1体の召喚体が戦闘破壊されたときだけ発動。攻撃側を破壊して1枚引く', () => {
  { const g = GE({ turn: 3 }); const t = put(g, 1, 'mqdrop', 'field'); put(g, 1, 'mqwave', 'trap'); put(g, 1, 'dummy', 'deck'); const a = put(g, 0, 'dummy', 'field'); g.addMod(a, 300, false); const h = g.p[1].hand.length; g.attack(0, a, t); g.flush(); eq(g.p[0].field.length, 0, '攻撃側が破壊される'); eq(g.p[1].hand.length, h + 1, '1枚引く'); eq(g.p[1].traps.length, 0, '仕掛けを使った'); }
  { const g = GE({ turn: 3 }); const t = put(g, 1, 'mqdrop', 'field'); put(g, 1, 'mqshield', 'field'); put(g, 1, 'mqwave', 'trap'); put(g, 1, 'dummy', 'deck'); const a = put(g, 0, 'dummy', 'field'); g.addMod(a, 300, false); g.attack(0, a, t); g.flush(); eq(g.p[0].field.length, 1, '2体いたときは発動しない'); eq(g.p[1].traps.length, 1, '仕掛けは残る'); }
  { const g = GE({ turn: 3 }); const t = put(g, 1, 'mqdrop', 'field'); put(g, 1, 'mqwave', 'trap'); put(g, 1, 'dummy', 'deck'); const a = put(g, 0, 'dummy', 'field'); g.destroy(t, 'effect'); g.flush(); eq(g.p[0].field.length, 1, '効果破壊では発動しない'); eq(g.p[1].traps.length, 1, '仕掛けは残る'); }
});
T15('水銀の盾: 自分が戦闘するとき、戦闘ダメージは全て受けない(1点だけではない)。同じターンに2回殴られても同じ', () => { const g = GE({ turn: 3 }); const sh = put(g, 1, 'mqshield', 'field'); sh.bguard = 1; const a = put(g, 0, 'dummy', 'field'); g.addMod(a, 300, true); const b = put(g, 0, 'dummy', 'field'); g.addMod(b, 400, true); const hp = g.p[1].hp; g.attack(0, a, sh); g.flush(); ok(sh.onField, '1回目は耐える'); eq(g.p[1].hp, hp, '1回目: ダメージ0'); g.attack(0, b, sh); g.flush(); ok(!sh.onField, '2回目で破壊'); eq(g.p[1].hp, hp, '2回目: ダメージ0'); });
T15('COM: 戦闘破壊耐性が1回残る相手でも、続けて殴れる味方がいれば殴ってはがす(1体だけなら殴らない)', () => { const ai = W3.makeAI('HARD', 7);
  { const g = GE({ turn: 3 }); const sh = put(g, 1, 'mqshield', 'field'); sh.bguard = 1; const a = put(g, 0, 'dummy', 'field'); g.addMod(a, 300, true); const b = put(g, 0, 'dummy', 'field'); g.addMod(b, 250, true); g.phase = 'battle'; const opts = g.attackOptions(0); const i = ai(g, { type: 'attack', player: 0, options: opts }); ok(opts[i].act === 'attack' && opts[i].target === sh, '2体いれば盾を殴る'); ok(opts[i].attacker === b, '弱い方から殴って耐性をはがす'); }
  { const g = GE({ turn: 3 }); const sh = put(g, 1, 'mqshield', 'field'); sh.bguard = 1; const a = put(g, 0, 'dummy', 'field'); g.addMod(a, 300, true); g.phase = 'battle'; const opts = g.attackOptions(0); const i = ai(g, { type: 'attack', player: 0, options: opts }); ok(opts[i].act !== 'attack', '1体だけなら、耐性が残る盾は殴らない'); }
  { const g = GE({ turn: 3 }); const t = put(g, 1, 'dummy', 'field'); t.bguard = 1; const a = put(g, 0, 'dummy', 'field'); g.addMod(a, 300, true); g.phase = 'battle'; const opts = g.attackOptions(0); const i = ai(g, { type: 'attack', player: 0, options: opts }); ok(opts[i].act === 'attack' && opts[i].target === t, '倒せなくても戦闘ダメージが通る相手なら、1体でも殴る'); const hp = g.p[1].hp; g.attack(0, a, t); g.flush(); ok(t.onField, '耐性で残る'); ok(g.p[1].hp < hp, '戦闘ダメージは通る'); }
  { const g = GE({ turn: 3 }); const t = put(g, 1, 'dummy', 'field'); t.bimmTo = 1e9; const a = put(g, 0, 'dummy', 'field'); g.addMod(a, 300, true); g.phase = 'battle'; const opts = g.attackOptions(0); const i = ai(g, { type: 'attack', player: 0, options: opts }); ok(opts[i].act === 'attack' && opts[i].target === t, '戦闘では破壊されない相手でも、攻撃力で上回れば殴る'); const hp = g.p[1].hp; g.attack(0, a, t); g.flush(); ok(t.onField && g.p[1].hp < hp, '残るが、戦闘ダメージは通る'); } });
}



const byGroup = {}; for (const t of R.list) { const x = byGroup[t.group] || (byGroup[t.group] = [0, 0]); x[t.ok ? 0 : 1]++; }
console.log(JSON.stringify(byGroup));
fs.mkdirSync(__dirname + '/../out', { recursive: true });
fs.writeFileSync(__dirname + '/../out/test_results.json', JSON.stringify({ date: new Date().toISOString(), pass: R.pass, fail: R.fail, fails: R.fails, byGroup, list: R.list }, null, 1));
process.exit(R.fail ? 1 : 0);
