/* 黎明演算(プロトタイプ) v3.33(プレビュー試作): 沈黙の防衛網が侵入者を殲滅した結果、起動してしまった終末演算の前身(試作機)。
 * 物語: 宇宙からの飛来→バイオハザード→バーサーカー・ソウル→沈黙の防衛網→(これ)。性能は終末演算に遠く及ばず、廃墟の部品で自分を直しながら動く。
 * ギミック「学習ログ」: 相手が直近に選んだ使い方(召喚・呪文・仕掛け)を最大4回ぶん覚える(engine.use が P.rl に記録)。試作機は覚えた用途に合わせて強くなる。
 * 下級10種は各3枚=30枚。エクストラ「覚醒した試作中枢」: 黎明の下級2体を素材に出る。ATK=100×(ログで最も多い用途の回数)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '黎', n: {} }, o));
const PT = (i) => i.def.theme === '黎' && !i.def.extra;
const selfSummon = (g, m, ev) => ev.mon === m;
/* ---- 学習ログ: 相手の直近4回の使い方(0=召喚 1=呪文 2=仕掛け) ---- */
const rlOf = (g, p) => g.p[1 - p].rl || [];
const cnt = (g, p, k) => rlOf(g, p).filter((x) => x === k).length;
const topCnt = (g, p) => Math.max(0, cnt(g, p, 0), cnt(g, p, 1), cnt(g, p, 2));
const foeTop = (g, c) => { const f = foe(g, c); return f.length ? f.reduce((a, b) => (g.atk(b) > g.atk(a) ? b : a)) : null; };
const atkDown = (n) => ({ kind: 'debuff', trig: 'attack', text: `相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-${n}する。`, cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -n, false) });
const learnAtkDown = () => ({ kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100する。相手の直近4回の行動に「仕掛け」が1回以上あれば-200する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, cnt(g, c.player, 2) >= 1 ? -200 : -100, false) });
const learnSumDown = () => ({ kind: 'debuff', trig: 'summon', text: '相手の召喚時：その召喚体のATKをこのターン-100する。相手の直近4回の行動に「召喚」が2回以上あれば-200する。', cond: (g, c) => oppAtk(c) && c.ev.mon.onField, resolve: (g, c) => g.addMod(c.ev.mon, cnt(g, c.player, 0) >= 2 ? -200 : -100, false) });
const negAtk = () => ({ kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: (g, c) => oppAtk(c), resolve: (g, c) => { c.ev.negated = true; } });
const reflect = () => ({ kind: 'burn', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKの半分のダメージを、相手に与える。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField && g.atk(c.ev.attacker) >= 100, resolve: (g, c) => { g.burn(1 - c.player, Math.floor(g.atk(c.ev.attacker) / 2)); } });
const buffMagic = (n) => ({ kind: 'buff', text: `自分のモンスター1体のATKをこのターン+${n}する。`, hint: 'buff', can: (g, c) => own(g, c).length > 0, target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, n, false) });
const searchMagic = () => ({ kind: 'search', text: 'デッキから黎明の札(エクストラ以外)1枚を手札に加える。', can: (g, c) => g.deckHas(c.player, PT), resolve: (g, c) => g.search(c.player, PT) });
const drawDisc = () => ({ kind: 'draw', text: 'カードを1枚引き、手札を1枚墓地へ送る。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => { const p = c.player; g.draw(p, 1); if (g.p[p].hand.length) g.discard(p, 1); } });
const salvMagic = () => ({ kind: 'revive', hint: 'card', text: '自分の墓地の黎明の札(エクストラ以外)1枚を手札に加える。', can: (g, c) => graveOf(g, c.player, PT).length > 0, target: (g, c) => graveOf(g, c.player, PT), resolve: (g, c) => g.salvageInst(c.player, c.target) });
const salvTrap = () => ({ kind: 'revive', trig: 'destroyed', hint: 'card', text: '自分のモンスターが破壊されたとき：自分の墓地の黎明の札(エクストラ以外)1枚を手札に加える。', cond: (g, c) => c.ev.player === c.player && graveOf(g, c.player, PT).length > 0, target: (g, c) => graveOf(g, c.player, PT), resolve: (g, c) => g.salvageInst(c.player, c.target) });
const reBoot = () => ({ kind: 'revive', trig: 'destroyed', text: '自分の黎明の召喚体が破壊されたとき：自分の墓地の黎明の下級1体を場に出す。', cond: (g, c) => c.ev.player === c.player && c.ev.mon.def.theme === '黎' && g.canSummon(c.player) && graveOf(g, c.player, PT).length > 0, resolve: (g, c) => { g.revive(c.player, PT); } });
const drawOnMagic = () => ({ kind: 'draw', trig: 'magic', text: '相手の呪文の発動時：カードを1枚引く。', cond: (g, c) => oppAtk(c) && g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); } });
const onSum = (kind, text, extra) => Object.assign({ kind, text: '召喚時：' + text + '(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true }, extra);
const NONE = { kind: 'none', text: '効果はない。' };

def({ id: 'prscout', name: '錆びた観測機', atk: 50,
  monster: onSum('search', 'デッキから黎明の札(エクストラ以外)1枚を手札に加える。', { can: (g, c) => g.deckHas(c.player, PT), resolve: (g, c) => g.search(c.player, PT) }),
  magic: searchMagic(), trap: learnSumDown() });
def({ id: 'prgear', name: '継ぎ接ぎの演算核', atk: 0,
  monster: onSum('draw', 'カードを1枚引く。', { can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); } }),
  magic: drawDisc(), trap: learnAtkDown() });
def({ id: 'prsentry', name: '眠れる迎撃機', atk: 150, monster: NONE, magic: buffMagic(100), trap: reflect() });
def({ id: 'prlearn', name: '学習する亡霊', atk: 100,
  monster: { kind: 'static', hint: 'grow', text: '相手の直近4回の行動(召喚・呪文・仕掛け)のうち、最も多い用途の回数×50、このカードのATKが上がる。', selfBonus: (g, m) => 50 * topCnt(g, m.owner) },
  magic: buffMagic(100), trap: negAtk() });
def({ id: 'prwarden', name: '廃墟の番人機', atk: 200, monster: NONE, magic: buffMagic(100), trap: negAtk() });
def({ id: 'prrepair', name: '自走修理蜘蛛', atk: 50,
  monster: onSum('revive', '自分の墓地の黎明の札(エクストラ以外)1枚を手札に加える。', { hint: 'card', can: (g, c) => graveOf(g, c.player, PT).length > 0, target: (g, c) => graveOf(g, c.player, PT), resolve: (g, c) => g.salvageInst(c.player, c.target) }),
  magic: salvMagic(), trap: salvTrap() });
def({ id: 'prcell', name: '廃電池の吸収体', atk: 0,
  monster: onSum('heal', '自分のHPを150回復する。', { resolve: (g, c) => { g.heal(c.player, 150); } }),
  magic: { kind: 'heal', text: '自分のHPを200回復する。', resolve: (g, c) => { g.heal(c.player, 200); } }, trap: drawOnMagic() });
def({ id: 'prmimic', name: '模倣する残像', atk: 100,
  monster: onSum('debuff', '相手の場のATK最大のモンスター1体のATKを、このターン-(50×相手の直近4回の行動の「召喚」の回数)する。', { can: (g, c) => foe(g, c).length > 0 && cnt(g, c.player, 0) > 0, resolve: (g, c) => { const t = foeTop(g, c); if (t) g.addMod(t, -50 * cnt(g, c.player, 0), false); } }),
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKをこのターン-100する。', hint: 'debuff', can: (g, c) => foe(g, c).length > 0, target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -100, false) },
  trap: atkDown(100) });
def({ id: 'prhalo', name: '光輪の管制機', atk: 150,
  monster: onSum('burn', '相手に100ダメージを与える。', { resolve: (g, c) => { g.burn(1 - c.player, 100); } }),
  magic: buffMagic(100), trap: reflect() });
def({ id: 'prcore', name: '眠る試作中枢', atk: 0,
  monster: { kind: 'static', hint: 'grow', text: '自分の墓地の黎明の札の枚数×50(最大300)、このカードのATKが上がる。', selfBonus: (g, m) => 50 * Math.min(6, graveOf(g, m.owner, PT).length) },
  magic: drawDisc(), trap: reBoot() });

const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
raw.push({ id: 'xprawaken', name: '覚醒した試作中枢', theme: '黎', atk: 0, extra: { theme: '黎', n: 2, noReuse: true }, n: { bguard: 1 }, magic: NO_MAGIC, trap: NO_TRAP,
  monster: { kind: 'static', hint: 'grow', text: '相手の直近4回の行動のうち、最も多い用途の回数×100、このカードのATKが上がる。戦闘で破壊されない耐性を1回持つ。', selfBonus: (g, m) => 100 * topCnt(g, m.owner) } });

W3.PT_DEFS = raw; W3.PT_IDS = raw.map((d) => d.id);
})();
