/* バーサーカー・ソウル v3.32(プレビュー試作): 止まれない魂の群れ。前章の災厄(バイオハザード)のあと、戦場に縛られた魂だけが戦い続ける。
 * 共通効果【狂乱】(下級すべて): 手札にあると、自分の準備フェイズの始めに(1ターン1体)自動で場に出る。攻撃できるなら必ず攻撃する(攻撃フェイズを終えられない)。
 *   エンジン側: Game.rageSummon / attackOptions(def.monster.rage)。呪文「拘束の鎖」は、そのターンだけ強制攻撃を解く(P.rageFree)。
 * 召喚時効果は持たせず、効果は攻撃時と破壊時に置く(勝手に出るので、死んで得をする札が中心)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '狂', n: {} }, o));
const RG = (i) => i.def.theme === '狂' && !i.def.extra;                      // 狂乱の下級
const selfDestroyed = (g, m, ev) => ev.mon === m;
const selfAtk = (g, m, ev) => ev.attacker === m;
const R = (o) => Object.assign({ rage: true, kind: 'none' }, o);            // 【狂乱】持ちの召喚体
const HEAD = '【狂乱】';
/* 共通の呪文・仕掛け */
const atkDown = (n) => ({ kind: 'debuff', trig: 'attack', text: `相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-${n}する。`, cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -n, false) });
const negAtk = () => ({ kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: (g, c) => oppAtk(c), resolve: (g, c) => { c.ev.negated = true; } });
const buffMagic = (n) => ({ kind: 'buff', text: `自分のモンスター1体のATKをこのターン+${n}する。`, hint: 'buff', can: (g, c) => own(g, c).length > 0, target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, n, false) });
const searchMagic = () => ({ kind: 'search', text: 'デッキから狂乱の札1枚を手札に加える。(次の自分のターンの始めに場に出る)', can: (g, c) => g.deckHas(c.player, RG), resolve: (g, c) => g.search(c.player, RG) });
const salvageMagic = () => ({ kind: 'revive', hint: 'card', text: '自分の墓地の狂乱の札1枚を手札に加える。', can: (g, c) => graveOf(g, c.player, RG).length > 0, target: (g, c) => graveOf(g, c.player, RG), resolve: (g, c) => g.salvageInst(c.player, c.target) });
const chainMagic = () => ({ kind: 'buff', text: 'このターン、自分の【狂乱】の「必ず攻撃する」を解く。', can: (g, c) => own(g, c).some((m) => m.def.monster.rage), resolve: (g, c) => { g.p[c.player].rageFree = g.turn; g.stat('rageFree', c.player); } });
const drawDisc = () => ({ kind: 'draw', text: 'カードを1枚引き、手札を1枚墓地へ送る。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => { const p = c.player; g.draw(p, 1); if (g.p[p].hand.length) g.discard(p, 1); } });
const salvageTrap = () => ({ kind: 'revive', trig: 'destroyed', hint: 'card', text: '自分のモンスターが破壊されたとき：自分の墓地の狂乱の札1枚を手札に加える。', cond: (g, c) => c.ev.player === c.player && graveOf(g, c.player, RG).length > 0, target: (g, c) => graveOf(g, c.player, RG), resolve: (g, c) => g.salvageInst(c.player, c.target) });

/* ================= 下級10種(各3枚): 全員【狂乱】 ================= */
def({ id: 'bsaxe', name: '血染めの斧兵', atk: 200,
  monster: R({ kind: 'buff', text: HEAD + '攻撃するとき、このカードのATKをこのターン+100する。', on: { ATTACK: selfAtk }, resolve: (g, c) => g.addMod(c.mon, 100, false) }),
  magic: buffMagic(100), trap: atkDown(100) });
def({ id: 'bsroar', name: '咆哮の突撃兵', atk: 150,
  monster: R({ kind: 'revive', hint: 'card', text: HEAD + 'このカードが破壊されたとき：自分の墓地の別の狂乱の札1枚を手札に加える。(同名1ターン1度)', on: { DESTROYED: selfDestroyed }, opt: true,
    can: (g, c) => graveOf(g, c.player, (i) => RG(i) && i.id !== c.def.id).length > 0, target: (g, c) => graveOf(g, c.player, (i) => RG(i) && i.id !== c.def.id), resolve: (g, c) => g.salvageInst(c.player, c.target) }),
  magic: salvageMagic(), trap: atkDown(100) });
def({ id: 'bschain', name: '鎖に繋がれた巨漢', atk: 200,
  monster: R({ kind: 'burn', text: HEAD + 'このカードが破壊されたとき：相手に100ダメージを与える。', on: { DESTROYED: selfDestroyed }, resolve: (g, c) => { g.burn(1 - c.player, 100); } }),
  magic: chainMagic(), trap: atkDown(200) });
def({ id: 'bsboy', name: '怨嗟の少年兵', atk: 0,
  monster: R({ kind: 'revive', text: HEAD + 'このカードが破壊されたとき：自分の墓地の別の狂乱の召喚体1体を場に出す。(同名1ターン1度)', on: { DESTROYED: selfDestroyed }, opt: true,
    can: (g, c) => g.canSummon(c.player) && graveOf(g, c.player, (i) => RG(i) && i.id !== c.def.id).length > 0, resolve: (g, c) => { g.revive(c.player, (i) => RG(i) && i.id !== c.def.id); } }),
  magic: searchMagic(), trap: salvageTrap() });
def({ id: 'bsguard', name: '錆びた盾の兵', atk: 100,
  monster: R({ kind: 'debuff', text: HEAD + '攻撃するとき、攻撃対象のATKをこのターン-100する。', on: { ATTACK: (g, m, ev) => ev.attacker === m && !!ev.target }, resolve: (g, c) => { const t = c.ev.target; if (t && t.onField) g.addMod(t, -100, false); } }),
  magic: buffMagic(100), trap: atkDown(100) });
def({ id: 'bsdrum', name: '戦太鼓の兵', atk: 0,
  monster: R({ kind: 'draw', text: HEAD + 'このカードが破壊されたとき：カードを1枚引く。', on: { DESTROYED: selfDestroyed }, can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); } }),
  magic: drawDisc(), trap: atkDown(100) });
def({ id: 'bsscout', name: '先走りの斥候', atk: 100,
  monster: R({ kind: 'buff', text: HEAD + '相手の場が空のときに攻撃するなら、このカードのATKをこのターン+200する。', on: { ATTACK: (g, m, ev) => ev.attacker === m && !ev.target }, resolve: (g, c) => g.addMod(c.mon, 200, false) }),
  magic: buffMagic(100), trap: negAtk() });
def({ id: 'bsflag', name: '戦場の旗手', atk: 0,
  monster: R({ kind: 'search', text: HEAD + 'このカードが破壊されたとき：デッキから狂乱の札1枚を手札に加える。(同名1ターン1度)', on: { DESTROYED: selfDestroyed }, opt: true, can: (g, c) => g.deckHas(c.player, RG), resolve: (g, c) => g.search(c.player, RG) }),
  magic: searchMagic(), trap: atkDown(100) });
def({ id: 'bsbeast', name: '飢えた猛獣', atk: 150,
  monster: R({ text: HEAD + '効果はない。' }), magic: buffMagic(100), trap: atkDown(100) });
def({ id: 'bscage', name: '檻の番人', atk: 100,
  monster: R({ text: HEAD + '効果はない。' }), magic: chainMagic(), trap: negAtk() });

/* 2026-12-29 専用エクストラ(仮・アルファさん案): 墓地の狂乱の下級を2体まで起こす。起こされた札は攻撃力0になり、その戦闘では持ち主は戦闘ダメージを受けない。
   狙い: ATK0の狂戦士は必ず攻撃して倒れる → 倒れたときの効果(ダメージ・ドロー・回収・蘇生)だけを、痛手なしで使う。 */
raw.push({ id: 'xbshorde', name: '止まらぬ戦列', theme: '狂', atk: 200, n: {}, extra: { theme: '狂', n: 2 },
  monster: { kind: 'revive', text: '【合成: 狂乱の下級2体】\n合成召喚時：自分の墓地の狂乱の下級を2体まで場に出す。その攻撃力は0になり、その召喚体の戦闘では、自分は戦闘ダメージを受けない。',
    on: { SUMMON: (g, m, ev) => ev.mon === m && ev.from === 'extra' },
    resolve: (g, c) => { const p = c.player; for (let k = 0; k < 2; k++) { if (!g.canSummon(p) || g.graveDenied(p) || g.graveLimited(p)) break; const l = U(g.p[p].grave.filter((i) => RG(i) && g.revivable(i))); if (!l.length) break;
      const t = l.length === 1 ? l[0] : g.pick(p, 'card', `起こす狂乱の札を選択(${k + 1}/2)`, l); if (!t) break; const m = g.reviveInst(p, t); if (m) { const a = g.atk(m); if (a > 0) g.addMod(m, -a, true); m.noBD = true; g.stat('bsHorde', p); g.logOn && g.L(`${m.def.name} が起こされた(攻撃力0・この札の戦闘では戦闘ダメージを受けない)`); } } g.flush(); } },
  magic: { kind: 'none', text: '効果なし。', can: () => false, resolve: () => {} }, trap: { kind: 'none', trig: 'summon', text: '効果なし。', cond: () => false, resolve: () => {} } });
/* 2026-12-29 専用エクストラ2枚目(仮・アルファさん案): 蘇生はしない。場にいる間、狂乱の下級の攻撃力を上げる。 */
raw.push({ id: 'xbsorder', name: '鳴りやまぬ号令', theme: '狂', atk: 150, n: {}, extra: { theme: '狂', n: 2 },
  monster: { kind: 'static', aura: (g, m, f) => (m.def.theme === '狂' && !m.def.extra ? 100 : 0), text: '【合成: 狂乱の下級2体】\nこのカードが場にあるかぎり、自分の狂乱の下級の攻撃力は+100される。' },
  magic: { kind: 'none', text: '効果なし。', can: () => false, resolve: () => {} }, trap: { kind: 'none', trig: 'summon', text: '効果なし。', cond: () => false, resolve: () => {} } });
W3.BS_DEFS = raw; W3.BS_IDS = raw.map((d) => d.id); W3.BS_MAIN = raw.filter((d) => !d.extra).map((d) => d.id);
})();
