/* 大器晩成カード6種(v1.4): 序盤は弱く、墓地・ターン経過・手札などの状況でATKが伸びる。元の定義には手を入れない(opts.late)。数値は v1.3 のスケール。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const selfSummon = (g, m, ev) => ev.mon === m;
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field, opp = (c) => 1 - c.player;
const oppAtk = (c) => c.ev.player !== c.player;
const graveN = (g, p) => g.p[p].grave.length;
const raw = []; const def = (o) => raw.push(o);

def({ id: 'sleeper', name: '眠れる亡者', theme: '墓', atk: 50, n: { per: 25, cap: 300, need: 5, tDown: 50, tCap: 400 },
  monster: { kind: 'static', text: '自分の墓地のカード1枚につき、このカードのATKを+25(最大+300)。', selfBonus: (g, m) => Math.min(m.def.n.cap, graveN(g, m.owner) * m.def.n.per) },
  magic: { kind: 'removal', text: '自分の墓地が5枚以上のとき、相手のモンスター1体を破壊する。', hint: 'kill', can: (g, c) => graveN(g, c.player) >= c.def.n.need, target: (g, c) => foe(g, c), resolve: (g, c) => g.destroy(c.target, 'effect') },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃モンスターのATKをこのターン、自分の墓地のカード1枚につき-50(最大-400)。', cond: (g, c) => oppAtk(c),
    resolve: (g, c) => g.addMod(c.ev.attacker, -Math.min(c.def.n.tCap, graveN(g, c.player) * c.def.n.tDown), false) } });

def({ id: 'harvester', name: '遺骨の収穫者', theme: '墓', atk: 100, n: { per: 25, cap: 250, mMill: 2, sMill: 3, tMill: 2 },
  monster: { kind: 'mill', text: '召喚時：相手の山札の上から2枚を墓地へ送る。(同名1ターン1度) 相手の墓地のカード1枚につき、このカードのATKを+25(最大+250)。', on: { SUMMON: selfSummon }, opt: true,
    resolve: (g, c) => g.mill(opp(c), c.def.n.mMill), selfBonus: (g, m) => Math.min(m.def.n.cap, graveN(g, 1 - m.owner) * m.def.n.per) },
  magic: { kind: 'mill', text: '相手の山札の上から3枚を墓地へ送る。', resolve: (g, c) => g.mill(opp(c), c.def.n.sMill) },
  trap: { kind: 'mill', trig: 'summon', text: '相手の召喚時：相手の山札の上から2枚を墓地へ送る。', cond: (g, c) => oppAtk(c), resolve: (g, c) => g.mill(opp(c), c.def.n.tMill) } });

def({ id: 'endpriest', name: '終焉の司祭', theme: '魔', atk: 50, n: { per: 20, cap: 300, base: 20, mMill: 3, sMill: 4, tDown: 100 },
  monster: { kind: 'mill', text: '召喚時：相手の山札の上から3枚を墓地へ送る。(同名1ターン1度) 相手の山札が20枚より少ないとき、1枚少ないごとにこのカードのATKを+20(最大+300)。', on: { SUMMON: selfSummon }, opt: true,
    resolve: (g, c) => g.mill(opp(c), c.def.n.mMill), selfBonus: (g, m) => Math.min(m.def.n.cap, Math.max(0, m.def.n.base - g.p[1 - m.owner].deck.length) * m.def.n.per) },
  magic: { kind: 'mill', text: '相手の山札の上から4枚を墓地へ送る。', resolve: (g, c) => g.mill(opp(c), c.def.n.sMill) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃モンスターのATKをこのターン-100。相手の山札が15枚以下ならさらに-200。', cond: (g, c) => oppAtk(c),
    resolve: (g, c) => g.addMod(c.ev.attacker, -(c.def.n.tDown + (g.p[1 - c.player].deck.length <= 15 ? 200 : 0)), false) } });

def({ id: 'sapling', name: '育ちゆく若木', theme: '森', atk: 50, n: { per: 50, cap: 300, buff: 100, tBuff: 200 },
  monster: { kind: 'static', text: '場に出てから自分のターンが過ぎるごとに、このカードのATKを+50(最大+300)。', selfBonus: (g, m) => Math.min(m.def.n.cap, Math.floor(Math.max(0, g.turn - m.summonTurn) / 2) * m.def.n.per) },
  magic: { kind: 'buff', text: '自分のモンスター1体のATKを永続+100。', hint: 'buff', target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, c.def.n.buff, true) },
  trap: { kind: 'buff', trig: 'attack', text: '相手が自分のモンスターを攻撃した時：その攻撃対象のATKをこのターン+200。', cond: (g, c) => oppAtk(c) && c.ev.target && c.ev.target.owner === c.player, resolve: (g, c) => g.addMod(c.ev.target, c.def.n.tBuff, false) } });

def({ id: 'ember', name: '燻る残り火', theme: '火', atk: 50, n: { per: 50, cap: 300, burn: 100, tBurn: 100 },
  monster: { kind: 'static', text: '自分の墓地の火カード1枚につき、このカードのATKを+50(最大+300)。', selfBonus: (g, m) => Math.min(m.def.n.cap, g.p[m.owner].grave.filter((i) => i.def.theme === '火').length * m.def.n.per) },
  magic: { kind: 'burn', text: '相手に100ダメージ。', resolve: (g, c) => g.burn(opp(c), c.def.n.burn) },
  trap: { kind: 'burn', trig: 'destroyed', text: '自分のモンスターが破壊された時：相手に100ダメージ。', cond: (g, c) => c.ev.player === c.player, resolve: (g, c) => g.burn(opp(c), c.def.n.tBurn) } });

def({ id: 'mercenary', name: '背水の傭兵', theme: '汎', atk: 50, n: { per: 50, cap: 250, hand: 5 },
  monster: { kind: 'static', text: '自分の手札が5枚より少ないとき、1枚少ないごとにこのカードのATKを+50(最大+250)。', selfBonus: (g, m) => Math.min(m.def.n.cap, Math.max(0, m.def.n.hand - g.p[m.owner].hand.length) * m.def.n.per) },
  magic: { kind: 'draw', text: '自分の手札が2枚以下のとき、カードを2枚ドローする。', can: (g, c) => g.p[c.player].hand.length <= 2, resolve: (g, c) => g.draw(c.player, 2) },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：自分の手札が1枚以下なら、攻撃を無効にする。', cond: (g, c) => oppAtk(c) && g.p[c.player].hand.length <= 1, resolve: (g, c) => { c.ev.negated = true; } } });

W3.LATE_DEFS = raw; W3.LATE_IDS = raw.map((d) => d.id);
})();
