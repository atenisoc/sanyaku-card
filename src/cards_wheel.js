/* 墓地進化テーマ「終焉の輪廻」 (v2.2): 下級9種 + エクストラ5種。元の定義には手を入れない(opts.wheel)。
 * コンセプト: 序盤は極端に弱い。自分の山札を墓地へ送る(自己ミル)ほど強くなり、エクストラから強力な召喚体を出して逆転する。ただし山札を削りすぎると山札切れで自滅する。
 * 実装: 機竜(v1.7)のエクストラ召喚機構をそのまま再利用(extra:{theme,n,maxAtk,once,noReuse,atkCap})。追加したエンジン処理は1つだけ:
 *   extra.grave = 「自分の墓地がN枚以上」の召喚条件(素材を送る前の枚数で判定。fusionCheck)。
 * 墓地比例のATK: selfBonus = 50 × floor(自分の墓地枚数 ÷ 3)(下級の骨の幼竜は最大+150)。墓地が増減すれば自動で再計算される(永続バフ(mods)とは別管理)。
 *   エクストラ体の有効ATKは extra.atkCap(300〜400)で上限。素材は墓地へ送られるので、召喚後のATKは「素材を送ったあとの墓地枚数」で決まる。
 * 山札切れ: 既存ルールのまま。ターン開始のドローで山札が空だと、そのターンのプレイヤーの負け。自己ミルで山札が0になっても、次に引くまでは負けない(COMはそれを理解して、山札が少ないと自己ミルを止める)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const selfSummon = (g, m, ev) => ev.mon === m;
const fuseSummon = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const isW = (i) => i.def.theme === '輪';
const gr = (g, p) => g.p[p].grave.length;
const deckN = (g, p) => g.p[p].deck.length;
const mill = (g, p, n) => { const k = g.milled(p, n); if (k) g.stat('wlMill', p, k); return k; };
const loot = (g, p) => { g.draw(p, 1); g.discard(p, 1); };
const myMagic = (g, m, ev) => ev.player === m.owner && ev.field.includes(m.uid);
const raw = []; const def = (o) => raw.push(o);
const LOW = (i) => isW(i) && !i.def.extra && i.def.atk <= 100;

def({ id: 'wlsapling', name: '枯死の苗木', theme: '輪', atk: 0, n: { m: 2, s: 3, t: 2, smill: 2 },
  monster: { kind: 'selfmill', text: '召喚時：自分の山札の上から2枚を墓地へ送る。', on: { SUMMON: selfSummon }, resolve: (g, c) => mill(g, c.player, c.def.n.m) },
  magic: { kind: 'selfmill', text: '自分の山札の上から3枚を墓地へ送る。', can: (g, c) => deckN(g, c.player) > 3, resolve: (g, c) => mill(g, c.player, c.def.n.s) },
  trap: { kind: 'selfmill', trig: 'destroyed', text: '自分の召喚体が破壊されたとき：自分の山札の上から2枚を墓地へ送る。', cond: (g, c) => c.ev.mon.owner === c.player && deckN(g, c.player) > 5, resolve: (g, c) => mill(g, c.player, c.def.n.t) } });

def({ id: 'wlroot', name: '魂喰らいの根', theme: '輪', atk: 0, n: { m: 1, t: 2 },
  monster: { kind: 'selfmill', text: '自分が呪文を使ったとき、自分の山札の上から1枚を墓地へ送る。(1ターンに1度)', on: { MAGIC: myMagic }, opt: true, resolve: (g, c) => mill(g, c.player, c.def.n.m) },
  magic: { kind: 'draw', text: 'カードを1枚引き、1枚捨てる。', can: (g, c) => deckN(g, c.player) > 2, resolve: (g, c) => loot(g, c.player) },
  trap: { kind: 'selfmill', trig: 'summon', text: '相手の召喚時：自分の山札の上から2枚を墓地へ送る。', cond: (g, c) => oppAtk(c) && deckN(g, c.player) > 5, resolve: (g, c) => mill(g, c.player, c.def.n.t) } });

def({ id: 'wlbeetle', name: '墓守の虫', theme: '輪', atk: 0, n: { m: 2, s: 2, t: 1, smill: 2 },
  monster: { kind: 'draw', text: '召喚時：カードを1枚引いてから、自分の山札の上から2枚を墓地へ送る。', on: { SUMMON: selfSummon }, resolve: (g, c) => { g.draw(c.player, 1); mill(g, c.player, c.def.n.m); } },
  magic: { kind: 'draw', text: 'カードを1枚引き、自分の山札の上から2枚を墓地へ送る。', can: (g, c) => deckN(g, c.player) > 4, resolve: (g, c) => { g.draw(c.player, 1); mill(g, c.player, c.def.n.s); } },
  trap: { kind: 'draw', trig: 'attack', text: '相手の攻撃宣言時：カードを1枚引き、自分の山札の上から1枚を墓地へ送る。', cond: (g, c) => oppAtk(c) && deckN(g, c.player) > 4, resolve: (g, c) => { g.draw(c.player, 1); mill(g, c.player, c.def.n.t); } } });

def({ id: 'wlspore', name: '腐敗の胞子', theme: '輪', atk: 0, n: { m: 1, s: 2, t: 1, smill: 1, th: 8 },
  monster: { kind: 'selfmill', text: '召喚時：自分の山札の上から1枚を墓地へ送る。', on: { SUMMON: selfSummon }, resolve: (g, c) => mill(g, c.player, c.def.n.m) },
  magic: { kind: 'selfmill', text: '自分の山札の上から2枚を墓地へ送る。その後、自分の墓地が8枚以上ならカードを1枚引く。', can: (g, c) => deckN(g, c.player) > 3, resolve: (g, c) => { mill(g, c.player, c.def.n.s); if (gr(g, c.player) >= c.def.n.th) g.draw(c.player, 1); } },
  trap: { kind: 'selfmill', trig: 'destroyed', text: '自分の召喚体が破壊されたとき：自分の山札の上から1枚を墓地へ送る。', cond: (g, c) => c.ev.mon.owner === c.player && deckN(g, c.player) > 4, resolve: (g, c) => mill(g, c.player, c.def.n.t) } });

def({ id: 'wlwyrm', name: '骨の幼竜', theme: '輪', atk: 100, n: { s: 2, per: 3, step: 50, cap: 150 },
  monster: { kind: 'static', statKey: 'wlwyrm', text: '墓地3枚につき、このカードのATK+50。(最大+150)', selfBonus: (g, m) => Math.min(m.def.n.cap, m.def.n.step * Math.floor(gr(g, m.owner) / m.def.n.per)) },
  magic: { kind: 'selfmill', text: '自分の山札の上から2枚を墓地へ送る。', can: (g, c) => deckN(g, c.player) > 3, resolve: (g, c) => mill(g, c.player, c.def.n.s) },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分の召喚体が破壊されたとき：自分の墓地のATK100以下の下級1体を場に出す。', cond: (g, c) => c.ev.mon.owner === c.player && g.canSummon(c.player),
    target: (g, c) => (g.graveDenied(c.player) ? [] : W3.uniqById(g.p[c.player].grave.filter(LOW))), hint: 'card', resolve: (g, c) => { g.reviveInst(c.player, c.target); } } });

def({ id: 'wlpriest', name: '朽ちた祭司', theme: '輪', atk: 0, n: { m: 5, s: 8, dmg: 150, t: 8 },
  monster: { kind: 'draw', text: '召喚時：自分の墓地が5枚以上なら、カードを1枚引く。', on: { SUMMON: (g, m, ev) => ev.mon === m && gr(g, m.owner) >= m.def.n.m }, resolve: (g, c) => { g.draw(c.player, 1); } },
  magic: { kind: 'burn', text: '自分の墓地が8枚以上なら、相手に150ダメージ。そうでなければ自分の山札の上から1枚を墓地へ送る。', resolve: (g, c) => { if (gr(g, c.player) >= c.def.n.s) g.burn(1 - c.player, c.def.n.dmg); else mill(g, c.player, 1); } },
  trap: { kind: 'draw', trig: 'activate', text: '相手が魔法を発動したとき：自分の墓地が8枚以上なら、カードを1枚引く。', cond: (g, c) => c.link.kind === 'magic' && gr(g, c.player) >= c.def.n.t, resolve: (g, c) => { g.draw(c.player, 1); } } });

def({ id: 'wlvoid', name: '虚無の種子', theme: '輪', atk: 0, n: { th: 10, down: 100, s: 2, dmg: 100 },
  monster: { kind: 'debuff', hint: 'debuff', text: '召喚時：自分の墓地が10枚以上なら、相手の召喚体1体のATKを永続-100する。', on: { SUMMON: (g, m, ev) => ev.mon === m && gr(g, m.owner) >= m.def.n.th }, target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.down, true) },
  magic: { kind: 'selfmill', text: '自分の山札の上から2枚を墓地へ送る。その後、自分の墓地が10枚以上なら相手に100ダメージ。', can: (g, c) => deckN(g, c.player) > 3, resolve: (g, c) => { mill(g, c.player, c.def.n.s); if (gr(g, c.player) >= c.def.n.th) g.burn(1 - c.player, c.def.n.dmg); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：自分の墓地が10枚以上なら、その攻撃を無効にする。', cond: (g, c) => oppAtk(c) && gr(g, c.player) >= c.def.n.th, resolve: (g, c) => { c.ev.negated = true; } } });

def({ id: 'wlscribe', name: '終焉の書記', theme: '輪', atk: 0, n: {},
  monster: { kind: 'search', text: '召喚時：デッキから終焉の輪廻の下級1枚を手札に加える。', on: { SUMMON: selfSummon }, resolve: (g, c) => { if (g.search(c.player, LOW)) g.stat('wlSearch', c.player); } },
  magic: { kind: 'draw', text: 'カードを1枚引き、1枚捨てる。', can: (g, c) => deckN(g, c.player) > 2, resolve: (g, c) => loot(g, c.player) },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：カードを1枚引き、1枚捨てる。', cond: (g, c) => oppAtk(c) && deckN(g, c.player) > 2, resolve: (g, c) => loot(g, c.player) } });

def({ id: 'wlguide', name: '墓穴の案内人', theme: '輪', atk: 0, n: { th: 5, s: 2, t: 2 },
  monster: { kind: 'recruit', text: '召喚時：自分の墓地が5枚以上なら、デッキからATK0の終焉の輪廻の下級1体を場に出す。', on: { SUMMON: (g, m, ev) => ev.mon === m && gr(g, m.owner) >= m.def.n.th }, resolve: (g, c) => { g.recruit(c.player, (i) => LOW(i) && i.def.atk === 0 && i.id !== 'wlguide'); } },
  magic: { kind: 'selfmill', text: '自分の山札の上から2枚を墓地へ送る。', can: (g, c) => deckN(g, c.player) > 3, resolve: (g, c) => mill(g, c.player, c.def.n.s) },
  trap: { kind: 'selfmill', trig: 'destroyed', text: '自分の召喚体が破壊されたとき：自分の山札の上から2枚を墓地へ送る。', cond: (g, c) => c.ev.mon.owner === c.player && deckN(g, c.player) > 5, resolve: (g, c) => mill(g, c.player, c.def.n.t) } });

/* ===== エクストラ: 墓地が育つと出せる。素材=自分の場の終焉の輪廻の下級(ATK100以下) ===== */
const X = (n, grave, cap) => ({ theme: '輪', n, maxAtk: 100, noReuse: true, atkCap: cap, grave });
const grow = (g, m) => (m.def.n.step || 50) * Math.floor(gr(g, m.owner) / (m.def.n.per || 3));   // 墓地per枚につきATK+step(既定: 3枚につき+50)
const xdef = (o) => raw.push(Object.assign({ n: {} }, o));
xdef({ id: 'xlnecros', name: '骨骸竜ネクロス', theme: '輪', atk: 250, extra: X(2, 5, 350),
  monster: { kind: 'static', statKey: 'wlgrow', text: '【召喚条件: 墓地5枚以上+下級2体】墓地3枚につきATK+50。(有効ATK最大350)', selfBonus: grow } });
xdef({ id: 'xlmordis', name: '冥樹竜モルディス', theme: '輪', atk: 300, extra: X(2, 8, 380), n: { m: 1 },
  monster: { kind: 'selfmill', statKey: 'wlgrow', text: '【召喚条件: 墓地8枚以上+下級2体】墓地3枚につきATK+50。(有効ATK最大380)　合成召喚時：自分の山札の上から1枚を墓地へ送る。', selfBonus: grow, on: { SUMMON: fuseSummon }, resolve: (g, c) => mill(g, c.player, c.def.n.m) } });
xdef({ id: 'xlabyss', name: '骸王竜アビス', theme: '輪', atk: 330, extra: X(3, 11, 400), n: { max: 150 },
  monster: { kind: 'removal', hint: 'kill', statKey: 'wlgrow', text: '【召喚条件: 墓地11枚以上+下級3体】墓地3枚につきATK+50。(有効ATK最大400)　合成召喚時：相手のATK150以下の召喚体1体を破壊する。', selfBonus: grow, on: { SUMMON: fuseSummon }, target: (g, c) => foe(g, c).filter((m) => g.atk(m) <= c.def.n.max), resolve: (g, c) => g.destroy(c.target, 'effect') } });
xdef({ id: 'xlyggra', name: '終焉樹ユグラ', theme: '輪', atk: 360, extra: X(3, 13, 400), n: { mill: 2 },
  monster: { kind: 'draw', statKey: 'wlgrow', text: '【召喚条件: 墓地13枚以上+下級3体】墓地3枚につきATK+50。(有効ATK最大400)　合成召喚時：カードを1枚引き、自分の山札の上から2枚を墓地へ送る。', selfBonus: grow, on: { SUMMON: fuseSummon }, resolve: (g, c) => { g.draw(c.player, 1); mill(g, c.player, c.def.n.mill); } } });
xdef({ id: 'xlazarg', name: '深淵邪竜アザルグ', theme: '輪', atk: 380, extra: X(3, 14, 400), n: { th: 18, dmg: 100 },
  monster: { kind: 'removal', hint: 'kill', statKey: 'wlgrow', text: '【召喚条件: 墓地14枚以上+下級3体】墓地3枚につきATK+50。(有効ATK最大400)　合成召喚時：相手の召喚体1体を破壊する。その後、自分の墓地が18枚以上なら相手に100ダメージ。', selfBonus: grow, on: { SUMMON: fuseSummon }, target: (g, c) => foe(g, c),
    resolve: (g, c) => { g.destroy(c.target, 'effect'); if (gr(g, c.player) >= c.def.n.th) { g.stat('wlBurn', c.player, c.def.n.dmg); g.burn(1 - c.player, c.def.n.dmg); } } } });
// エクストラ札の3用途: 召喚(合成)のみ。呪文・仕掛けは使えない(既存のエクストラと同じ)
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
for (const d of raw) if (d.extra) { d.magic = NO_MAGIC; d.trap = NO_TRAP; }

W3.WHEEL_DEFS = raw; W3.WHEEL_IDS = raw.map((d) => d.id); W3.WHEEL_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.WHEEL_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
