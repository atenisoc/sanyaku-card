/* 蠱毒 v3.34(プレビュー試作): 壺の中で毒虫を共食いさせ、最後の一匹だけが残る。
 * 下級(毒虫)共通: 【共食い】召喚時に、自分の他の召喚体を全て破壊し、壊した分のATK合計を自分に加える(場には常に1体だけ)。
 *                  【捕食】戦闘で相手の召喚体を破壊したとき、そのATK分を永続で加える。上昇は合計+500まで(engine.atk の def.kd)。
 * 単独では強くない作り: 召喚のたびに自分の盤面を壊す・基礎ATKは50〜100・呪文/仕掛けの利益は蠱毒カードの枚数や破壊に依存する(他デッキへの出張は損)。
 * 呪いの共鳴の下級(crecho・crsacrifice)を混ぜる: 共食いで壊れるたびに「破壊されたとき」の利益(蘇生)が働く。
 * エクストラ「蠱毒の王・最後の一匹」: 場の毒虫1体＋墓地の蠱毒カード4枚以上で出る。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '蠱', kd: true, n: {} }, o));
const KD = (i) => i.def.theme === '蠱' && !i.def.extra;
const KDC = (i) => i.def.theme === '蠱';
const graveKD = (g, p) => (g.graveDenied(p) ? [] : g.p[p].grave.filter(KDC));
const selfSummon = (g, m, ev) => ev.mon === m;

/* ---- 共通: 共食い(召喚時) と 捕食(戦闘破壊) ---- */
const EAT = '【共食い】召喚時：このカード以外の自分の召喚体を全て破壊し、壊した召喚体のATK合計を、このカードのATKに永続で加える。';
const HUNT = '【捕食】戦闘で相手の召喚体を破壊したとき、その召喚体のATK分、このカードのATKを永続で加える。(上昇は合計+400まで)';
const hunt = (g, m, victim) => { if (!victim) return; const a = Math.floor(g.atk(victim) / 10) * 10; if (a > 0) { g.addMod(m, a, true); g.stat('kdHunt', m.owner, a); } };
const eatMonster = () => ({ kind: 'removal', text: EAT + '\n' + HUNT, on: { SUMMON: selfSummon }, onKill: hunt,
  can: (g, c) => g.p[c.player].field.some((x) => x !== c.mon && x.onField),
  resolve: (g, c) => { const m = c.mon; let sum = 0; for (const x of g.p[c.player].field.slice()) { if (x === m || !x.onField) continue; const a = g.atk(x); if (g.destroy(x, 'effect')) sum += a; }
    const gain = Math.floor(sum / 10) * 10; if (gain > 0 && m.onField) { g.addMod(m, gain, true); g.stat('kdEat', c.player, gain); } } });

/* ---- 呪文 ---- */
const salvMagic = () => ({ kind: 'revive', hint: 'card', text: '自分の墓地の蠱毒の札(エクストラ以外)1枚を手札に加える。', can: (g, c) => graveOf(g, c.player, KD).length > 0, target: (g, c) => graveOf(g, c.player, KD), resolve: (g, c) => g.salvageInst(c.player, c.target) });
const searchMagic = () => ({ kind: 'search', text: 'デッキから蠱毒の札(エクストラ以外)1枚を手札に加える。', can: (g, c) => g.deckHas(c.player, KD), resolve: (g, c) => g.search(c.player, KD) });
const foeDown = () => ({ kind: 'debuff', hint: 'debuff', text: '相手のモンスター1体のATKをこのターン-100する。', can: (g, c) => foe(g, c).length > 0, target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -100, false) });
const drawDisc = () => ({ kind: 'draw', text: 'カードを1枚引き、手札を1枚墓地へ送る。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => { const p = c.player; g.draw(p, 1); if (g.p[p].hand.length) g.discard(p, 1); } });
const buffMagic = () => ({ kind: 'buff', hint: 'buff', text: '自分のモンスター1体のATKをこのターン+100する。', can: (g, c) => own(g, c).length > 0, target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, 100, false) });
const burnMagic = () => ({ kind: 'burn', text: '相手に100ダメージを与える。', resolve: (g, c) => { g.burn(1 - c.player, 100); } });
const millDraw = () => ({ kind: 'draw', text: 'デッキから蠱毒の札(エクストラ以外)1枚を墓地へ送り、カードを1枚引く。', can: (g, c) => g.deckHas(c.player, KD) && g.p[c.player].deck.length > 1,
  resolve: (g, c) => { const p = c.player; const l = U(g.p[p].deck.filter(KD)); if (!l.length) return; const t = g.pick(p, 'card', '墓地へ送る蠱毒の札を選択', l); const inst = t && g.p[p].deck.find((i) => i.id === t.id); if (inst) g.move(inst, 'grave'); g.draw(p, 1); } });
const graveBurn = () => ({ kind: 'burn', text: '相手に、自分の墓地の蠱毒カードの枚数×50のダメージを与える(最大300)。', can: (g, c) => graveKD(g, c.player).length > 0, resolve: (g, c) => { g.burn(1 - c.player, Math.min(300, 50 * graveKD(g, c.player).length)); } });

/* ---- 仕掛け ---- */
const atkDown = (n) => ({ kind: 'debuff', trig: 'attack', text: `相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-${n}する。`, cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -n, false) });
const sumDown = () => ({ kind: 'debuff', trig: 'summon', text: '相手の召喚時：その召喚体のATKをこのターン-100する。', cond: (g, c) => oppAtk(c) && c.ev.mon.onField, resolve: (g, c) => g.addMod(c.ev.mon, -100, false) });
const reflect = () => ({ kind: 'burn', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKの半分のダメージを、相手に与える。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField && g.atk(c.ev.attacker) >= 100, resolve: (g, c) => { g.burn(1 - c.player, Math.floor(g.atk(c.ev.attacker) / 2)); } });
const drawOnLoss = () => ({ kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：カードを1枚引く。', cond: (g, c) => c.ev.player === c.player && g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); } });
const salvTrap = () => ({ kind: 'revive', trig: 'destroyed', hint: 'card', text: '自分のモンスターが破壊されたとき：自分の墓地の蠱毒の札(エクストラ以外)1枚を手札に加える。', cond: (g, c) => c.ev.player === c.player && graveOf(g, c.player, KD).length > 0, target: (g, c) => graveOf(g, c.player, KD), resolve: (g, c) => g.salvageInst(c.player, c.target) });
const negSac = () => ({ kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：自分のモンスター1体を破壊して、その攻撃を無効にする。', cond: (g, c) => oppAtk(c) && g.p[c.player].field.some((m) => !m.ctrl && m.onField && !g.immune(m)),
  resolve: (g, c) => { const l = g.p[c.player].field.filter((m) => !m.ctrl && m.onField && !g.immune(m)); const t = l.length ? g.pick(c.player, 'sacrifice', '破壊する自分の召喚体を選択', l, null) : null; if (t && g.destroy(t, 'effect')) c.ev.negated = true; } });
const graveKill = () => ({ kind: 'destroy', trig: 'attack', text: '相手の攻撃宣言時：自分の墓地に蠱毒カードが3枚以上あれば、攻撃してきたモンスターを破壊する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField && graveKD(g, c.player).length >= 3 && !g.immune(c.ev.attacker), resolve: (g, c) => { if (graveKD(g, c.player).length >= 3) g.destroy(c.ev.attacker, 'effect'); } });
const burnOnLoss = () => ({ kind: 'burn', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：相手に100ダメージを与える。', cond: (g, c) => c.ev.player === c.player, resolve: (g, c) => { g.burn(1 - c.player, 100); } });

/* ================= 毒虫8種(各3枚)。下級は全員、共食い+捕食 ================= */
def({ id: 'kdsnake',  name: '壺底の毒蛇',     atk: 100, monster: eatMonster(), magic: salvMagic(),   trap: atkDown(100) });
def({ id: 'kdcenti',  name: '這い出す百足',   atk: 50,  monster: eatMonster(), magic: searchMagic(),  trap: sumDown() });
def({ id: 'kdscorp',  name: '針尾の蠍',       atk: 100, monster: eatMonster(), magic: foeDown(),      trap: reflect() });
def({ id: 'kdspider', name: '巣張りの女郎蜘蛛', atk: 50,  monster: eatMonster(), magic: drawDisc(),     trap: drawOnLoss() });
def({ id: 'kdtoad',   name: '膨れた蝦蟇',     atk: 100, monster: eatMonster(), magic: buffMagic(),    trap: salvTrap() });
def({ id: 'kdmantis', name: '飢えた蟷螂',     atk: 100, monster: eatMonster(), magic: burnMagic(),    trap: negSac() });
def({ id: 'kdant',    name: '群れなす毒蟻',   atk: 50,  monster: eatMonster(), magic: millDraw(),     trap: graveKill() });
def({ id: 'kdleech',  name: '血啜りの蛭',     atk: 100, monster: eatMonster(), magic: graveBurn(),    trap: burnOnLoss() });

/* ================= エクストラ: 蠱毒の王・最後の一匹 ================= */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
raw.push({ id: 'xkdlast', name: '蠱毒の王・最後の一匹', theme: '蠱', atk: 100, n: {}, magic: NO_MAGIC, trap: NO_TRAP,
  extra: { theme: '蠱', n: 1, noReuse: true, exclusive: true, cap: 10, atkCap: 500, condFn: (g, p) => (graveKD(g, p).length >= 4 ? null : `墓地の蠱毒カードが4枚以上必要(いま${graveKD(g, p).length}枚)`) },
  monster: { kind: 'static', hint: 'grow', text: '【合成: 自分の場の蠱毒の下級1体＋墓地の蠱毒カード4枚以上】\n自分の墓地の蠱毒カード1枚につき、このカードのATKが50上がる(最大+400)。\n' + HUNT.replace('(上昇は合計+400まで)', ''),
    selfBonus: (g, m) => 50 * Math.min(8, graveKD(g, m.owner).length), onKill: hunt } });

W3.KD_DEFS = raw; W3.KD_IDS = raw.map((d) => d.id);
})();
