/* 呪いの人形工房 (v2.6): 自分の人形を壊して利益を得る。自壊 → 遺言 → 人形補充 → 再び自壊。基本ATK0〜100。
 * 下級8種 + エクストラ3種。元の定義には手を入れない(opts.dolls)。新しいエンジン処理はなし(v2.5 の起動能力 monster.ability と、既存の遺言 on.DESTROYED を使う)。
 *
 * 自壊: 「味方人形1体を破壊する」効果(能力・呪文・仕掛け)。効果による破壊(destroy 'effect')で、破壊時の誘発(遺言など)が働く。
 *       合成素材として墓地へ送るのは破壊ではない(sendCost)ので、遺言は働かない。
 * ループ防止(共通): 人形の補充・ドローには、1ターンあたりの上限を設けた。
 *   遺言などで引く: 1ターンに合計3枚まで('dolldraw') / デッキからリクルートする: 1ターンに合計3体まで('dollrec') / 墓地から蘇生・回収: 1ターンに合計3回まで('dollrev')
 *   さらに、各カードの誘発は「同名1ターン1度」や「各ターン1回」。同じ個体の同じ破壊イベントでは、1つの効果が1回しか働かない(エンジンの破壊イベントは、1体の破壊につき1回)。
 *   エンジン全体の安全弁(1ターンの処理数の上限)も、そのまま働く。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field, opp = (c) => 1 - c.player;
const oppAtk = (c) => c.ev.player !== c.player;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const DOLL = (i) => !!i.def.doll;
const D0 = (i) => !!i.def.doll && i.def.atk === 0;
const selfDestroyed = (g, m, ev) => ev.mon === m;
const ownDollDestroyed = (g, m, ev) => ev.mon.owner === m.owner && !!ev.mon.def.doll;
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '形', doll: true }, o));
/* 共通の回数制限 */
const CAP = { dolldraw: 3, dollrec: 3, dollrev: 3 };
const capLeft = (g, p, key) => CAP[key] - g.limitUsed(p, key);
const useCap = (g, p, key, n = 1) => { for (let k = 0; k < n; k++) g.limitInc(p, key); };
const dDraw = (g, p, n) => { const k = Math.min(n, capLeft(g, p, 'dolldraw')); if (k <= 0) { g.stat('dollCapped', p); return 0; } useCap(g, p, 'dolldraw', k); g.stat('testament', p); return g.draw(p, k); };
const dRecruit = (g, p, f) => { if (capLeft(g, p, 'dollrec') <= 0) { g.stat('dollCapped', p); return null; } const m = g.recruit(p, f); if (m) { useCap(g, p, 'dollrec'); g.stat('dollRecruit', p); } return m; };
const dRevive = (g, p, f) => { if (capLeft(g, p, 'dollrev') <= 0) { g.stat('dollCapped', p); return null; } const m = g.revive(p, f); if (m) { useCap(g, p, 'dollrev'); g.stat('dollRevive', p); } return m; };
const dSalvage = (g, p, inst) => { if (capLeft(g, p, 'dollrev') <= 0) { g.stat('dollCapped', p); return false; } if (g.salvageInst(p, inst)) { useCap(g, p, 'dollrev'); g.stat('dollSalvage', p); return true; } return false; };
/* 自壊: 自分の人形(except 以外)から1体を選んで破壊する。破壊できたら、その札(の定義)を返す */
const others = (g, p, except) => g.p[p].field.filter((m) => m.def.doll && m !== except);
const sacrifice = (g, p, except) => { const l = others(g, p, except); if (!l.length) return null; const t = g.pick(p, 'sacrifice', '破壊する人形を選択', l, null); if (!t) return null; const d = t.def; g.stat('selfBreak', p); return g.destroy(t, 'effect') ? d : null; };
const canSac = (g, p, except) => others(g, p, except).length > 0;

/* ① ひび割れ人形 */
def({ id: 'dollcrack', name: 'ひび割れ人形', atk: 0, n: {},
  monster: { kind: 'recruit', text: '遺言：このカードが破壊されたとき、デッキから別名のATK0の人形1体を場に出す。(人形の補充は1ターンに合計3体まで)', on: { DESTROYED: selfDestroyed }, resolve: (g, c) => dRecruit(g, c.player, (i) => D0(i) && i.id !== c.def.id) },
  magic: { kind: 'search', text: 'デッキから人形1枚を手札に加える。', can: (g, c) => g.deckHas(c.player, DOLL), resolve: (g, c) => g.search(c.player, DOLL) },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：カードを1枚引く。(ドローは1ターンに合計3枚まで)', cond: (g, c) => c.ev.player === c.player && capLeft(g, c.player, 'dolldraw') > 0, resolve: (g, c) => { dDraw(g, c.player, 1); } } });

/* ② 魂宿る人形 */
def({ id: 'dollsoul', name: '魂宿る人形', atk: 0, n: { dmg: 100 },
  monster: { kind: 'draw', text: '遺言：このカードが破壊されたとき、カードを1枚引く。(ドローは1ターンに合計3枚まで)', on: { DESTROYED: selfDestroyed }, resolve: (g, c) => { dDraw(g, c.player, 1); } },
  magic: { kind: 'revive', text: '自分の墓地の人形1枚を手札に加える。', hint: 'card', target: (g, c) => graveOf(g, c.player, DOLL), can: (g, c) => capLeft(g, c.player, 'dollrev') > 0, resolve: (g, c) => dSalvage(g, c.player, c.target) },
  trap: { kind: 'burn', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：相手に100ダメージ。', cond: (g, c) => c.ev.player === c.player, resolve: (g, c) => { g.stat('dollBurn', c.player, c.def.n.dmg); g.burn(opp(c), c.def.n.dmg); } } });

/* ③ 双子の呪人形 */
def({ id: 'dolltwin', name: '双子の呪人形', atk: 0, n: { max: 2 },
  monster: { kind: 'recruit', text: '遺言：このカードが破壊されたとき、デッキから別名の人形を最大2体、場に出す。(同名1ターン1度・人形の補充は1ターンに合計3体まで)', on: { DESTROYED: selfDestroyed }, opt: true,
    resolve: (g, c) => { const got = new Set(); for (let k = 0; k < c.def.n.max; k++) { const m = dRecruit(g, c.player, (i) => DOLL(i) && !got.has(i.id)); if (!m) break; got.add(m.def.id); } } },
  magic: { kind: 'recruit', text: 'デッキからATK0の人形1体を場に出す。', can: (g, c) => g.canSummon(c.player) && g.deckHas(c.player, D0) && capLeft(g, c.player, 'dollrec') > 0, resolve: (g, c) => dRecruit(g, c.player, D0) },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の墓地の人形1枚を手札に加える。', hint: 'card', cond: (g, c) => c.ev.player === c.player && capLeft(g, c.player, 'dollrev') > 0 && graveOf(g, c.player, DOLL).length > 0,
    resolve: (g, c) => { const t = g.pick(c.player, 'card', '回収する人形を選択', graveOf(g, c.player, DOLL)); if (t) dSalvage(g, c.player, t); } } });

/* ④ 呪針の人形師 */
def({ id: 'dollmaker', name: '呪針の人形師', atk: 50, n: { dmg: 150 },
  monster: { kind: 'burn', text: '【能力】自分ターンに1回、自分の他の人形1体を破壊して、相手に150ダメージを与える。',
    ability: { cost: 0, label: '他の人形1体を破壊して、相手に150ダメージ', can: (g, m) => canSac(g, m.owner, m), resolve: (g, m) => { if (sacrifice(g, m.owner, m)) { g.stat('dollBurn', m.owner, m.def.n.dmg); g.burn(1 - m.owner, m.def.n.dmg); } } } },
  magic: { kind: 'draw', text: '自分の人形1体を破壊して、カードを1枚引く。', can: (g, c) => canSac(g, c.player) && g.p[c.player].deck.length > 0, resolve: (g, c) => { if (sacrifice(g, c.player)) dDraw(g, c.player, 1); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：自分の人形1体を破壊して、その攻撃を無効にする。', cond: (g, c) => oppAtk(c) && canSac(g, c.player), resolve: (g, c) => { if (sacrifice(g, c.player)) c.ev.negated = true; } } });

/* ⑤ 破砕の執事 */
def({ id: 'dollbutler', name: '破砕の執事', atk: 100, n: { down: 200, max: 150 },
  monster: { kind: 'debuff', text: '【能力】自分ターンに1回、自分の他の人形1体を破壊して、相手のモンスター1体のATKを永続-200する。',
    ability: { cost: 0, label: '他の人形1体を破壊して、相手1体のATKを永続-200', can: (g, m) => canSac(g, m.owner, m) && g.p[1 - m.owner].field.some((x) => g.atk(x) > 0), resolve: (g, m) => { const l = g.p[1 - m.owner].field.filter((x) => g.atk(x) > 0); if (!l.length || !canSac(g, m.owner, m)) return; const t = g.pick(m.owner, 'debuff', 'ATKを下げる対象を選択', l, { def: m.def, k: 'M' }); if (sacrifice(g, m.owner, m)) g.drain(m.owner, t, m.def.n.down, false); } } },
  magic: { kind: 'destroy', text: '自分の人形1体を破壊して、相手の基本ATK150以下のモンスター1体を破壊する。', hint: 'debuff', can: (g, c) => canSac(g, c.player), target: (g, c) => foe(g, c).filter((m) => m.def.atk <= c.def.n.max), resolve: (g, c) => { if (sacrifice(g, c.player)) g.destroy(c.target, 'effect'); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：自分の人形1体を破壊して、攻撃してきたモンスターのATKを永続-200する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField && canSac(g, c.player), resolve: (g, c) => { if (sacrifice(g, c.player)) g.drain(c.player, c.ev.attacker, c.def.n.down, false); } } });

/* ⑥ 修復の少女 */
def({ id: 'dollmend', name: '修復の少女', atk: 0, n: {},
  monster: { kind: 'revive', text: '自分の人形が破壊されたとき：自分の墓地の人形1枚を手札に加える。(各ターン1回)', hint: 'card', on: { DESTROYED: (g, m, ev) => ownDollDestroyed(g, m, ev) && capLeft(g, m.owner, 'dollrev') > 0 && graveOf(g, m.owner, DOLL).length > 0 }, opt: true,
    resolve: (g, c) => { const t = g.pick(c.player, 'card', '回収する人形を選択', graveOf(g, c.player, DOLL)); if (t) dSalvage(g, c.player, t); } },
  magic: { kind: 'revive', text: '自分の墓地の人形1枚を手札に加える。', hint: 'card', target: (g, c) => graveOf(g, c.player, DOLL), can: (g, c) => capLeft(g, c.player, 'dollrev') > 0, resolve: (g, c) => dSalvage(g, c.player, c.target) },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の墓地の人形1体を場に出す。', cond: (g, c) => c.ev.player === c.player && g.canSummon(c.player) && capLeft(g, c.player, 'dollrev') > 0 && graveOf(g, c.player, DOLL).length > 0, resolve: (g, c) => { dRevive(g, c.player, DOLL); } } });

/* ⑦ 縫合の魔女 */
def({ id: 'dollstitch', name: '縫合の魔女', atk: 50, n: {},
  monster: { kind: 'revive', text: '【能力】自分ターンに1回、自分の他の人形1体を破壊して、自分の墓地から、その人形とは別名の人形1体を場に出す。',
    ability: { cost: 0, label: '他の人形1体を破壊して、墓地から別名の人形1体を蘇生', can: (g, m) => canSac(g, m.owner, m) && g.canSummon(m.owner) && capLeft(g, m.owner, 'dollrev') > 0 && graveOf(g, m.owner, DOLL).length > 0,
      resolve: (g, m) => { const d = sacrifice(g, m.owner, m); if (d) dRevive(g, m.owner, (i) => DOLL(i) && i.def.id !== d.id); } } },
  magic: { kind: 'revive', text: '自分の墓地のATK0の人形1体を場に出す。', can: (g, c) => g.canSummon(c.player) && capLeft(g, c.player, 'dollrev') > 0 && graveOf(g, c.player, D0).length > 0, resolve: (g, c) => dRevive(g, c.player, D0) },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の墓地の人形1枚を手札に加える。', hint: 'card', cond: (g, c) => c.ev.player === c.player && capLeft(g, c.player, 'dollrev') > 0 && graveOf(g, c.player, DOLL).length > 0,
    resolve: (g, c) => { const t = g.pick(c.player, 'card', '回収する人形を選択', graveOf(g, c.player, DOLL)); if (t) dSalvage(g, c.player, t); } } });

/* ⑧ 人形工房の主 */
def({ id: 'dollmaster', name: '人形工房の主', atk: 100, n: { step: 50, cap: 200, dmg: 150 },
  monster: { kind: 'grow', statKey: 'dgrow', text: '自分の人形が破壊されるたび、このカードのATK+50。(累計+200まで・場を離れると元に戻る)', selfBonus: (g, m) => m.dgrow || 0,
    on: { DESTROYED: (g, m, ev) => ownDollDestroyed(g, m, ev) && m.onField && (m.dgrow || 0) < m.def.n.cap }, resolve: (g, c) => { const m = c.mon; m.dgrow = Math.min(m.def.n.cap, (m.dgrow || 0) + m.def.n.step); g.stat('masterGrow', c.player, m.def.n.step); } },
  magic: { kind: 'draw', text: '自分の人形1体を破壊して、カードを2枚引く。', can: (g, c) => canSac(g, c.player) && g.p[c.player].deck.length > 1, resolve: (g, c) => { if (sacrifice(g, c.player)) dDraw(g, c.player, 2); } },
  trap: { kind: 'burn', trig: 'attack', text: '相手の攻撃宣言時：自分の人形1体を破壊して、相手に150ダメージを与える。', cond: (g, c) => oppAtk(c) && canSac(g, c.player), resolve: (g, c) => { if (sacrifice(g, c.player)) { g.stat('dollBurn', c.player, c.def.n.dmg); g.burn(opp(c), c.def.n.dmg); } } } });

/* ================= エクストラ: 人形 (合成召喚。素材は破壊ではなく通常の素材移動) ================= */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '形', magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (n, o) => Object.assign({ theme: '形', n, once: true, noReuse: true, atkCap: 400, exclusive: true }, o || {});
const fuseSummon = (g, m, ev) => ev.mon === m && ev.from === 'extra';

xdef({ id: 'xdollqueen', name: '呪繰女王マリオネ', atk: 200, extra: X(2), n: {},
  monster: { kind: 'revive', text: '【合成: 人形2体】【能力】自分ターンに1回、自分の他の人形1体を破壊して、自分の墓地から、その人形とは別名の人形1体を場に出す。',
    ability: { cost: 0, label: '他の人形1体を破壊して、墓地から別名の人形1体を蘇生', can: (g, m) => canSac(g, m.owner, m) && g.canSummon(m.owner) && capLeft(g, m.owner, 'dollrev') > 0 && graveOf(g, m.owner, DOLL).length > 0,
      resolve: (g, m) => { const d = sacrifice(g, m.owner, m); if (d) dRevive(g, m.owner, (i) => DOLL(i) && i.def.id !== d.id); } } } });

xdef({ id: 'xdolldestra', name: '万骸人形デストラ', atk: 250, extra: X(3), n: { dmg: 50, cap: 150 },
  monster: { kind: 'burn', text: '【合成: 人形3体】自分の人形が破壊されたとき：相手に50ダメージ。(1ターンに合計150まで)', on: { DESTROYED: (g, m, ev) => ownDollDestroyed(g, m, ev) && g.limitUsed(m.owner, 'destra') * m.def.n.dmg < m.def.n.cap },
    resolve: (g, c) => { g.limitInc(c.player, 'destra'); g.stat('dollBurn', c.player, c.def.n.dmg); g.burn(opp(c), c.def.n.dmg); } } });

xdef({ id: 'xdollarke', name: '縫命機関アルケ', atk: 150, extra: X(2), n: {},
  monster: { kind: 'revive', text: '【合成: 人形2体】合成召喚時：自分の墓地のATK0の人形1体を場に出す。\n自分の人形が破壊されたとき：カードを1枚引く。(各ターン1回)',
    on: { SUMMON: (g, m, ev) => fuseSummon(g, m, ev) && g.canSummon(m.owner) && graveOf(g, m.owner, D0).length > 0, DESTROYED: (g, m, ev) => ownDollDestroyed(g, m, ev) && g.p[m.owner].deck.length > 0 && g.limitUsed(m.owner, 'arke') < 1 },
    resolve: (g, c) => { if (c.ev.type === 'SUMMON') dRevive(g, c.player, D0); else { g.limitInc(c.player, 'arke'); dDraw(g, c.player, 1); } } } });

W3.DOLLS_DEFS = raw; W3.DOLLS_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.DOLLS_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
