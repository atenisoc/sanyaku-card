/* 沈黙の防衛網 v3.32(プレビュー試作): バーサーカー・ソウルに抵抗する「盾」のデッキ。物語: 宇宙からの飛来→バイオハザード→バーサーカー・ソウル→(これ)。
 * エクストラ「防疫の大盾」: 盾の下級2体を素材に出る。相手ターンだけATK300・戦闘ダメージを相手に与えない・いる間は相手の攻撃対象を盾に限る(taunt)。
 * 下級10種は仮(試作用)。ギミックは物語から逆算して後で作り込む。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '盾', n: {} }, o));
const SH = (i) => i.def.theme === '盾' && !i.def.extra;
const selfSummon = (g, m, ev) => ev.mon === m;
const atkDown = (n) => ({ kind: 'debuff', trig: 'attack', text: `相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-${n}する。`, cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -n, false) });
const negAtk = () => ({ kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: (g, c) => oppAtk(c), resolve: (g, c) => { c.ev.negated = true; } });
const buffMagic = (n) => ({ kind: 'buff', text: `自分のモンスター1体のATKをこのターン+${n}する。`, hint: 'buff', can: (g, c) => own(g, c).length > 0, target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, n, false) });
const searchMagic = () => ({ kind: 'search', text: 'デッキから盾の札(エクストラ以外)1枚を手札に加える。', can: (g, c) => g.deckHas(c.player, SH), resolve: (g, c) => g.search(c.player, SH) });
const drawDisc = () => ({ kind: 'draw', text: 'カードを1枚引き、手札を1枚墓地へ送る。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => { const p = c.player; g.draw(p, 1); if (g.p[p].hand.length) g.discard(p, 1); } });
const NONE = { kind: 'none', text: '効果はない。' };

const reflect = () => ({ kind: 'burn', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKの半分のダメージを、相手に与える。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField && g.atk(c.ev.attacker) >= 100, resolve: (g, c) => { g.burn(1 - c.player, Math.floor(g.atk(c.ev.attacker) / 2)); } });
const reShield = () => ({ kind: 'revive', trig: 'destroyed', text: '自分の「古の大盾」が破壊されたとき：自分の墓地の盾の下級1体を場に出す。', cond: (g, c) => c.ev.player === c.player && c.ev.mon.def.id === 'xshbulwark' && g.canSummon(c.player) && graveOf(g, c.player, SH).length > 0, resolve: (g, c) => { g.revive(c.player, SH); } });
const salvTrap = () => ({ kind: 'revive', trig: 'destroyed', hint: 'card', text: '自分のモンスターが破壊されたとき：自分の墓地の盾の札(エクストラ以外)1枚を手札に加える。', cond: (g, c) => c.ev.player === c.player && graveOf(g, c.player, SH).length > 0, target: (g, c) => graveOf(g, c.player, SH), resolve: (g, c) => g.salvageInst(c.player, c.target) });
const salvMagic = () => ({ kind: 'revive', hint: 'card', text: '自分の墓地の盾の札(エクストラ以外)1枚を手札に加える。', can: (g, c) => graveOf(g, c.player, SH).length > 0, target: (g, c) => graveOf(g, c.player, SH), resolve: (g, c) => g.salvageInst(c.player, c.target) });
const onSum = (kind, text, extra) => Object.assign({ kind, text: '召喚時：' + text + '(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true }, extra);

def({ id: 'shmender', name: '遺跡の修理屋', atk: 100,
  monster: onSum('revive', '自分の墓地の盾の札(エクストラ以外)1枚を手札に加える。', { hint: 'card', can: (g, c) => graveOf(g, c.player, SH).length > 0, target: (g, c) => graveOf(g, c.player, SH), resolve: (g, c) => g.salvageInst(c.player, c.target) }),
  magic: salvMagic(), trap: reflect() });
def({ id: 'shtwin', name: '双極の反射塔', atk: 150, monster: NONE, magic: buffMagic(100), trap: reflect() });
def({ id: 'shwatcher', name: '見張りの生存者', atk: 100,
  monster: onSum('search', 'デッキから盾の札(エクストラ以外)1枚を手札に加える。', { can: (g, c) => g.deckHas(c.player, SH), resolve: (g, c) => g.search(c.player, SH) }),
  magic: searchMagic(), trap: atkDown(100) });
def({ id: 'shdigger', name: '錆びた発掘機', atk: 50,
  monster: onSum('draw', 'カードを1枚引き、手札を1枚墓地へ送る。', { can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => { const p = c.player; g.draw(p, 1); if (g.p[p].hand.length) g.discard(p, 1); } }),
  magic: drawDisc(), trap: reShield() });
def({ id: 'shring', name: '環状の防壁炉', atk: 0,
  monster: onSum('heal', '自分のHPを150回復する。', { resolve: (g, c) => { g.heal(c.player, 150); } }),
  magic: buffMagic(100), trap: negAtk() });
def({ id: 'shcollector', name: '継ぎ接ぎの蒐集家', atk: 0,
  monster: onSum('revive', '自分の墓地の盾の札(エクストラ以外)1枚を手札に加える。', { hint: 'card', can: (g, c) => graveOf(g, c.player, (i) => SH(i) && i.id !== c.def.id).length > 0, target: (g, c) => graveOf(g, c.player, (i) => SH(i) && i.id !== c.def.id), resolve: (g, c) => g.salvageInst(c.player, c.target) }),
  magic: salvMagic(), trap: salvTrap() });
def({ id: 'shscrap', name: 'スクラップの壁', atk: 200, monster: NONE, magic: buffMagic(100), trap: negAtk() });
def({ id: 'shstarter', name: '古代装置の起動者', atk: 50,
  monster: onSum('seal', '相手の墓地の効果を、相手の次のターン終わりまで封じる。', { resolve: (g, c) => { g.p[1 - c.player].sealUntil = Math.max(g.p[1 - c.player].sealUntil || 0, g.turn + 2); } }),
  magic: searchMagic(), trap: atkDown(100) });
def({ id: 'shnode', name: '翠の演算塔', atk: 0,
  monster: onSum('draw', 'カードを1枚引く。', { can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); } }),
  magic: drawDisc(), trap: reflect() });
def({ id: 'shfragment', name: '動く遺物の欠片', atk: 150, monster: NONE, magic: buffMagic(100), trap: reShield() });

const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(この札は召喚専用)', cond: () => false, resolve: () => {} };
raw.push({ id: 'xshbulwark', name: '古の大盾', theme: '盾', atk: 0, extra: { theme: '盾', n: 2, noReuse: true }, n: { bguard: 1 }, magic: NO_MAGIC, trap: NO_TRAP,
  monster: { kind: 'static', hint: 'grow', text: '相手のターンの間だけ、このカードのATKは300になる。戦闘で破壊されない耐性を1回持つ。このカードは、戦闘で相手にダメージを与えない。このカードがいる間、相手のモンスターは、このカードにしか攻撃できない。',
    noDeal: true, taunt: true, selfBonus: (g, m) => (m.ctrl ? 0 : (g.active !== m.owner ? 300 : 0)) } });

W3.SH_DEFS = raw; W3.SH_IDS = raw.map((d) => d.id);
})();
