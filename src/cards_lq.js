/* 気紛れの融解(クレージーリキッド) v3.31(プレビュー): 禁断の錬金術。墓地の残滓と山札の未知を溶かし合わせ、毎回違う怪物を生み出す。
 * 新しい仕組みは足さない。既存の合成召喚(extra.n=1: 場の専用下級1体が素材)の「召喚時効果」で、すべてを処理する。
 *  ① 融解: 自分の墓地からランダム1枚・山札からランダム1枚を除外する(墓地がなければ墓地側は飛ばす)。
 *  ② ATK: 山札から除外したカードの基本ATK(合成体ごとに下限あり・上限400)。山札が空なら下限になる。
 *  ③ 6択ランダム効果から1つ発動(ドロー/相手1体破壊/相手1体バウンス/専用カードサーチ/専用下級の蘇生/このカードATK+100)。
 *     使えない効果(相手に召喚体がいない、山札が空…)は抽選から外す。ドローとATK+100は必ず使えるので、必ず1つは発動する。
 *  ④ 合成体4種は固定能力(攻撃/防御/継戦/補助)を持ち、選べるのは「型」だけ。ATKと追加効果はランダム。
 * 合成体は素材にできない(noReuse)・1ターンに1回(once, COMのみ)・ATK上限400。専用デッキ(THEME 融)以外には付かない。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field, opp = (c) => 1 - c.player;
const oppAtk = (c) => c.ev.player !== c.player;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '融', n: {} }, o));
const MAIN = (i) => i.def.theme === '融' && !i.def.extra;                          // 専用カード(エクストラを除く)
const selfSummon = (g, m, ev) => ev.mon === m;
const fuseSummon = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const rnd = (g, n) => { g.infoN++; return Math.floor(g.rng() * n); };
const atkDown = (n) => ({ kind: 'debuff', trig: 'attack', text: `相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-${n}する。`, cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -n, false) });
const negAtk = () => ({ kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: (g, c) => oppAtk(c), resolve: (g, c) => { c.ev.negated = true; } });
const buffMagic = (n) => ({ kind: 'buff', text: `自分のモンスター1体のATKをこのターン+${n}する。`, hint: 'buff', can: (g, c) => own(g, c).length > 0, target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, n, false) });
const millT = (n) => ({ kind: 'mill', trig: 'summon', text: `相手の召喚時：自分の山札の上から${n}枚を墓地へ送る。`, cond: (g, c) => oppAtk(c) && g.p[c.player].deck.length > 0, resolve: (g, c) => g.milled(c.player, n) });
const drawDisc = () => (g, c) => { const p = c.player; g.draw(p, 1); if (g.p[p].hand.length) g.discard(p, 1); };

/* ================= メインデッキ: 専用下級10種×3枚(どれも融解の素材になる) ================= */
def({ id: 'lqapprentice', name: '見習い錬金術師', atk: 100,
  monster: { kind: 'mill', text: '召喚時：自分の山札の上から2枚を墓地へ送る。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => g.milled(c.player, 2) },
  magic: { kind: 'mill', text: '自分の山札の上から3枚を墓地へ送る。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => g.milled(c.player, 3) },
  trap: millT(2) });
def({ id: 'lqcauldron', name: '錬成釜の使い魔', atk: 100,
  monster: { kind: 'draw', text: '召喚時：カードを1枚引き、手札を1枚墓地へ送る。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, can: (g, c) => g.p[c.player].deck.length > 0, resolve: drawDisc() },
  magic: { kind: 'draw', text: 'カードを1枚引き、手札を1枚墓地へ送る。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: drawDisc() },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：カードを1枚引き、手札を1枚墓地へ送る。', cond: (g, c) => oppAtk(c) && g.p[c.player].deck.length > 0, resolve: drawDisc() } });
def({ id: 'lqfurnace', name: '融解炉の番人', atk: 150,
  monster: { kind: 'search', text: '召喚時：デッキから融解の札(エクストラ以外)1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, can: (g, c) => g.deckHas(c.player, MAIN), resolve: (g, c) => g.search(c.player, MAIN) },
  magic: { kind: 'search', text: 'デッキから融解の札(エクストラ以外)1枚を手札に加える。', can: (g, c) => g.deckHas(c.player, MAIN), resolve: (g, c) => g.search(c.player, MAIN) },
  trap: atkDown(100) });
def({ id: 'lqbag', name: '回収の錬金鞄', atk: 50,
  monster: { kind: 'revive', text: '召喚時：自分の墓地の融解の札(エクストラ以外)1枚を手札に加える。(同名1ターン1度)', hint: 'card', on: { SUMMON: selfSummon }, opt: true, can: (g, c) => graveOf(g, c.player, MAIN).length > 0, target: (g, c) => graveOf(g, c.player, MAIN), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  magic: { kind: 'revive', text: '自分の墓地の融解の札(エクストラ以外)1枚を手札に加える。', hint: 'card', can: (g, c) => graveOf(g, c.player, MAIN).length > 0, target: (g, c) => graveOf(g, c.player, MAIN), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の墓地の融解の札(エクストラ以外)1枚を手札に加える。', hint: 'card',
    cond: (g, c) => c.ev.player === c.player && graveOf(g, c.player, MAIN).length > 0, target: (g, c) => graveOf(g, c.player, MAIN), resolve: (g, c) => g.salvageInst(c.player, c.target) } });
def({ id: 'lqlarva', name: '失敗作の幼体', atk: 100,
  monster: { kind: 'draw', text: '召喚時：自分の墓地が3枚以上なら、カードを1枚引く。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, can: (g, c) => g.p[c.player].grave.length >= 3 && g.p[c.player].deck.length > 0, resolve: (g, c) => g.draw(c.player, 1) },
  magic: { kind: 'draw', text: '自分の墓地が3枚以上なら、カードを1枚引く。', can: (g, c) => g.p[c.player].grave.length >= 3 && g.p[c.player].deck.length > 0, resolve: (g, c) => g.draw(c.player, 1) },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分の融解体(エクストラ)が破壊されたとき：カードを1枚引く。', cond: (g, c) => c.ev.player === c.player && !!c.ev.mon.def.extra && c.ev.mon.def.theme === '融' && g.p[c.player].deck.length > 0, resolve: (g, c) => g.draw(c.player, 1) } });
def({ id: 'lqpriest', name: '蒸留の司祭', atk: 150,
  monster: { kind: 'mill', text: '召喚時：山札の上から3枚を見て、1枚を選んで墓地へ送る。(同名1ターン1度)', hint: 'card', on: { SUMMON: selfSummon }, opt: true, can: (g, c) => g.p[c.player].deck.length > 0,
    resolve: (g, c) => { const p = c.player, top = g.p[p].deck.slice(0, 3); if (!top.length) return; const pk = top.length === 1 ? top[0] : g.pick(p, 'discard', '墓地へ送る山札の上のカードを選択', top, { def: c.def, k: 'M' }); const real = g.p[p].deck.find((i) => i.id === pk.id); if (real) g.move(real, 'grave'); } },
  magic: { kind: 'draw', text: 'カードを1枚引き、山札の上から1枚を墓地へ送る。', can: (g, c) => g.p[c.player].deck.length > 1, resolve: (g, c) => { g.draw(c.player, 1); g.milled(c.player, 1); } },
  trap: atkDown(100) });
def({ id: 'lqbeast', name: '骨継ぎの獣', atk: 200,
  monster: { kind: 'none', text: '効果はない。' }, magic: buffMagic(100), trap: atkDown(100) });
def({ id: 'lqfang', name: '溶けかけの牙獣', atk: 250,
  monster: { kind: 'none', text: '効果はない。' }, magic: buffMagic(100), trap: negAtk() });
def({ id: 'lqtest', name: '暴走した試験体', atk: 300,
  monster: { kind: 'none', text: '効果はない。' }, magic: buffMagic(100), trap: atkDown(200) });
def({ id: 'lqcolossus', name: '錬成失敗の巨像', atk: 350,
  monster: { kind: 'none', text: '効果はない。' },
  magic: { kind: 'mill', text: '自分の山札の上から2枚を墓地へ送る。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => g.milled(c.player, 2) },
  trap: millT(2) });

/* ================= エクストラ: 融解体4種(型は選べる・ATKと追加効果はランダム) ================= */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(この札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '融', magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (o) => Object.assign({ theme: '融', n: 1, once: true, noReuse: true, atkCap: 400 }, o || {});
const live = (g, c) => foe(g, c).filter((m) => m.onField && !g.immune(m));
/* 融解: ①墓地と山札からランダム1枚ずつ除外 ②ATK決定 ③ランダム1効果 ④(型ごとの固定効果) */
const melt = (g, c, fixed) => {
  const p = c.player, m = c.mon, P = g.p[p], floor = c.def.n.floor || 0;
  if (!m || !m.onField) return;
  const gr = P.grave.filter((i) => !i.def.extra);
  if (gr.length && !g.graveDenied(p)) { const k = gr[rnd(g, gr.length)]; g.banishInst(k); g.stat('lqGrave', p); g.logOn && g.L(`${g.nm(p)}：融解 ─ 墓地の${k.def.name}を除外`); }
  let atk = 0;
  if (P.deck.length) { const k = P.deck[rnd(g, P.deck.length)]; atk = k.def.atk || 0; g.banishInst(k); g.stat('lqDeck', p); g.logOn && g.L(`${g.nm(p)}：融解 ─ 山札の${k.def.name}(基本ATK${atk})を除外`); }
  m.meltAtk = Math.min(400, Math.max(floor, atk)); g.stat('lqAtk', p, m.meltAtk);
  // ランダム1効果(使えないものは抽選から外す)
  const opts = [
    { k: 'draw', ok: () => P.deck.length > 0, run: () => g.draw(p, 1), t: '1枚ドロー' },
    { k: 'kill', ok: () => live(g, c).length > 0, run: () => { const l = live(g, c); const t = l.length === 1 ? l[0] : g.pick(p, 'kill', '破壊する相手のモンスターを選択', l, { def: c.def, k: 'M' }); if (t) g.destroy(t, 'effect'); }, t: '相手1体を破壊' },
    { k: 'bounce', ok: () => live(g, c).length > 0, run: () => { const l = live(g, c); const t = l.length === 1 ? l[0] : g.pick(p, 'bounce', '手札に戻す相手のモンスターを選択', l, { def: c.def, k: 'M' }); if (t) g.bounce(t); }, t: '相手1体を手札へ' },
    { k: 'search', ok: () => g.deckHas(p, MAIN), run: () => g.search(p, MAIN), t: '専用カードをサーチ' },
    { k: 'revive', ok: () => g.canSummon(p) && graveOf(g, p, MAIN).length > 0, run: () => g.revive(p, MAIN), t: '専用下級を蘇生' },
    { k: 'atk', ok: () => true, run: () => { m.meltAtk = Math.min(400, m.meltAtk + 100); }, t: 'ATK+100' },
  ].filter((o) => o.ok());
  const pick = opts[rnd(g, opts.length)]; g.stat('lq_' + pick.k, p); g.logOn && g.L(`${g.nm(p)}：融解の結果 ─ ${pick.t}`); pick.run();
  if (fixed) fixed(g, c, p, m);
};
const lqText = (head, fixed) => `【融解: 融解の札1体】融解時：自分の墓地と山札からランダムに1枚ずつ除外する。このカードのATKは、山札から除外したカードの基本ATKになる(${head}・最大400)。さらに次のうち1つがランダムで発動する：①1枚ドロー ②相手1体破壊 ③相手1体を手札へ ④融解の札をサーチ ⑤融解の下級を蘇生 ⑥このカードATK+100。${fixed}`;
const MON = (head, fixed, fn) => ({ kind: 'static', hint: 'grow', text: lqText(head, fixed), on: { SUMMON: fuseSummon }, resolve: (g, c) => melt(g, c, fn),
  selfBonus: (g, m) => (m.ctrl ? 0 : (m.meltAtk || 0)) });
xdef({ id: 'xlqrage', name: '溶爪の暴獣ガルヴァ', atk: 0, extra: X(), n: { floor: 100 },
  monster: Object.assign(MON('下限100', '【攻撃型】戦闘で相手のモンスターを破壊するたび、このカードのATKが永続+50される。', null), { onKill: (g, m) => { m.meltAtk = Math.min(400, (m.meltAtk || 0) + 50); } }) });
xdef({ id: 'xlqshell', name: '甲殻の溶解体シェルゴーレム', atk: 0, extra: X(), n: { floor: 200, guard: 1 },
  monster: MON('下限200', '【防御型】効果で破壊されない耐性を1回持つ。', null) });
xdef({ id: 'xlqmend', name: '継ぎ足しの再生体ミュート', atk: 0, extra: X(), n: { floor: 150 },
  monster: MON('下限150', '【継戦型】融解時、自分のHPを200回復し、自分の墓地の融解の札(エクストラ以外)1枚を手札に加える。', (g, c, p) => { g.heal(p, 200); const l = graveOf(g, p, MAIN); if (l.length) { const t = l.length === 1 ? l[0] : g.pick(p, 'card', '手札に加えるカードを選択', l, { def: c.def, k: 'M' }); if (t) g.salvageInst(p, t); } }) });
xdef({ id: 'xlqlab', name: '再実験の多腕体オルケミア', atk: 0, extra: X(), n: { floor: 150 },
  monster: MON('下限150', '【補助型】融解時、カードを1枚引く。(ランダム効果とは別)', (g, c, p) => { if (g.p[p].deck.length) g.draw(p, 1); }) });

W3.LQ_DEFS = raw; W3.LQ_IDS = raw.map((d) => d.id); W3.LQ_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.LQ_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
