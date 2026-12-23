/* 管理者MOTHER (v3.7 試作): 「MOTHERは一人では立てない。だから資源を、一人ずつ砂に返す。」
 * 弱いMOTHER(ATK100)と、役割の違う資源(下級9種)。資源を「除外」して、その資源の【消費】の効果を発動する。エクストラ3種。
 *
 * 【消費】: 資源ごとに違う、除外されたときの効果(除去・ドロー・回復など)。MOTHERの能力(自分ターンに1回)・MOTHERの呪文・MOTHERの仕掛けで、
 *   自分の場の資源1体を「除外」して、その資源の【消費】を発動する。除外は破壊ではない(遺言・破壊時の効果は働かない)。
 *   除外された資源は、自分の除外ゾーンに表向きで置かれ、二度と戻らない(このデッキに、除外から戻す効果はない)。
 *   → 消費るたびに、デッキの未来が減る。使い切った先に残るのは、弱いMOTHERひとり。(その孤独を力に変えるのが、エクストラの「終端演算体MOTHER」)
 * 【ATK補正の計画】特になし(MOTHER・終端演算体MOTHERの静的ATKは monster.selfBonus)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const SD = (i) => !!i.def.sd && !i.def.extra;
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '砂', sd: true }, o));
const selfSummon = (g, m, ev) => ev.mon === m;
const fuse = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const banishCount = (g, p) => g.p[p].banish.length;
W3.SD_BANISHED = banishCount;
/* 場の資源で、いま【消費】が働くもの(効果が空振りにならないもの)だけを、除外の候補にする */
const sacrable = (g, p) => g.p[p].field.filter((m) => m.onField && !m.ctrl && m.def.sd && m.def.fw && m.def.fw.can(g, p));
W3.sdSacrable = sacrable;
const doSac = (g, p, src) => {
  const l = sacrable(g, p); if (!l.length) return false;
  const t = g.pick(p, 'sdsac', '除外する資源を選択(その【消費】が発動する)', l, src || null); if (!t) return false;
  const d = t.def; g.stat('sdSac', p); g.banishMon(t); d.fw.resolve(g, p, d); return true;
};
W3.sdSac = doSac;
/* 消費の効果の部品 */
const foeOk = (g, p, max) => g.p[1 - p].field.some((m) => !g.immune(m) && (max == null || g.atk(m) <= max));
const destroyFoe = (g, p, d, max) => { const l = g.p[1 - p].field.filter((m) => !g.immune(m) && (max == null || g.atk(m) <= max)); if (!l.length) return; const t = g.pick(p, 'kill', '破壊する対象を選択', l, { def: d, k: 'M' }); if (t) g.destroy(t, 'effect'); };
const bounceFoe = (g, p, d) => { const l = g.p[1 - p].field.filter((m) => !g.immune(m)); if (!l.length) return; const t = g.pick(p, 'kill', '手札に戻す対象を選択', l, { def: d, k: 'M' }); if (t) g.bounce(t); };
const weakenFoe = (g, p, d, amt) => { const l = g.p[1 - p].field.filter((m) => !g.immune(m) && g.atk(m) > 0); if (!l.length) return; const t = g.pick(p, 'debuff', '弱体化する対象を選択', l, { def: d, k: 'M' }); if (t) g.addMod(t, -amt, false); };
const buffOne = (g, c, amt) => { const l = own(g, c); if (!l.length) return; const t = g.pick(c.player, 'buff', 'ATKを上げる対象を選択', l, { def: c.def, k: 'M' }); if (t) g.addMod(t, amt, false); };
const buffAll = (g, p, amt) => { for (const m of g.p[p].field) g.addMod(m, amt, false); };
const drawN = (g, p, n) => { const k = Math.min(n, g.p[p].deck.length); if (k > 0) g.draw(p, k); };
const SDV = (i) => SD(i) && !!i.def.fw;                                  // 資源(消費を持つ)
const findKing = (i) => i.def.id === 'sdking';
const searchSD = (g, p, f) => { if (g.deckHas(p, f)) g.search(p, f); };
/* 賢者・宰相のサーチ: MOTHERが場にも手札にもいなくて、デッキにいるならMOTHERを、そうでなければ資源を。 */
const kingNeeded = (g, p) => g.deckHas(p, findKing) && !g.p[p].field.some((m) => m.def.id === 'sdking') && !g.p[p].hand.some(findKing);
const searchSmart = (g, p) => { if (kingNeeded(g, p)) g.search(p, findKing); else searchSD(g, p, SDV); };
const canSmart = (g, p) => g.deckHas(p, SDV) || g.deckHas(p, findKing);
const graveSDV = (g, p) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(SDV)));
const hasHeal = () => true;   // v3.9e: HPの上限なし。回復は常に意味がある(満タンで空振りにしない)

/* ===== MOTHER ===== */
def({ id: 'sdking', name: '管理者MOTHER', atk: 0, n: {}, king: false,
  monster: { kind: 'search', hint: 'card', text: '召喚時：デッキから資源1体を手札に加える。(同名1ターン1度)\n【能力】自分ターンに1回、自分の場の資源1体を除外して、その資源の【消費】の効果を発動する。', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.deckHas(m.owner, SDV) }, opt: true,
    resolve: (g, c) => { searchSD(g, c.player, SDV); },
    ability: { label: '資源1体を除外して、その【消費】を発動', can: (g, m) => sacrable(g, m.owner).length > 0, resolve: (g, m) => { doSac(g, m.owner, { def: m.def, k: 'M' }); } } },
  magic: { kind: 'sdsac', text: '自分の場の資源1体を除外して、その資源の【消費】の効果を発動する。', can: (g, c) => sacrable(g, c.player).length > 0, resolve: (g, c) => { doSac(g, c.player, { def: c.def, k: 'S' }); } },
  trap: { kind: 'sdsac', trig: 'attack', text: '相手の攻撃宣言時：自分の場の資源1体を除外して、その資源の【消費】の効果を発動する。', cond: (g, c) => oppAtk(c) && sacrable(g, c.player).length > 0, resolve: (g, c) => { doSac(g, c.player, { def: c.def, k: 'T' }); } } });

/* ===== 資源 8+1種。fw = 【消費】 ===== */
/* ① 特殊合金(武) */
def({ id: 'sdlancer', name: '特殊合金', atk: 0, n: { dsum: 50, dfw: 200, buff: 100, tdown: 100 },
  fw: { text: '相手のATK200以下のモンスター1体を破壊する。', can: (g, p) => foeOk(g, p, 200), resolve: (g, p, d) => destroyFoe(g, p, d, d.n.dfw) },
  monster: { kind: 'removal', hint: 'kill', text: '召喚時：相手のATK50以下のモンスター1体を破壊する。(同名1ターン1度)\n【消費】相手のATK200以下のモンスター1体を破壊する。', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && foeOk(g, m.owner, 50) }, opt: true, resolve: (g, c) => destroyFoe(g, c.player, c.def, c.def.n.dsum) },
  magic: { kind: 'buff', hint: 'buff', text: '自分のモンスター1体のATKをこのターン+100する。', can: (g, c) => own(g, c).length > 0, resolve: (g, c) => buffOne(g, c, c.def.n.buff) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tdown, false) } });

/* ② 高圧燃料(武) */
def({ id: 'sdgeneral', name: '高圧燃料', atk: 0, n: { up: 50, down: 100, tdown: 150 },
  fw: { text: '相手のモンスター1体を破壊する。(ATKは問わない)', can: (g, p) => foeOk(g, p), resolve: (g, p, d) => destroyFoe(g, p, d) },
  monster: { kind: 'buff', text: '召喚時：自分のモンスター全てのATKをこのターン+50する。\n【消費】相手のモンスター1体を破壊する。', on: { SUMMON: selfSummon }, resolve: (g, c) => buffAll(g, c.player, c.def.n.up) },
  magic: { kind: 'debuff', hint: 'debuff', text: '相手のモンスター1体のATKをこのターン-100する。', can: (g, c) => foe(g, c).some((m) => !g.immune(m)), resolve: (g, c) => weakenFoe(g, c.player, c.def, c.def.n.down) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-150する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -c.def.n.tdown, false) } });

/* ③ 蓄電池(武) */
def({ id: 'sdarcher', name: '蓄電池', atk: 0, n: { dmg: 100, fw: 250 },
  fw: { text: '相手に250ダメージを与える。', can: () => true, resolve: (g, p, d) => g.burn(1 - p, d.n.fw) },
  monster: { kind: 'burn', text: '召喚時：相手に100ダメージを与える。\n【消費】相手に250ダメージを与える。', on: { SUMMON: selfSummon }, resolve: (g, c) => g.burn(1 - c.player, c.def.n.dmg) },
  magic: { kind: 'burn', text: '相手に100ダメージを与える。', resolve: (g, c) => g.burn(1 - c.player, c.def.n.dmg) },
  trap: { kind: 'burn', trig: 'attack', text: '相手の攻撃宣言時：相手に100ダメージを与える。', cond: (g, c) => oppAtk(c), resolve: (g, c) => g.burn(1 - c.player, c.def.n.dmg) } });

/* ④ 半導体(知) */
def({ id: 'sdscribe', name: '半導体', atk: 0, n: {},
  fw: { text: 'カードを1枚引く。', can: (g, p) => g.p[p].deck.length > 0, resolve: (g, p) => drawN(g, p, 1) },
  monster: { kind: 'draw', text: '召喚時：カードを1枚引く。(同名1ターン1度)\n【消費】カードを1枚引く。', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.p[m.owner].deck.length > 0 }, opt: true, resolve: (g, c) => drawN(g, c.player, 1) },
  magic: { kind: 'draw', text: 'カードを1枚引く。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => drawN(g, c.player, 1) },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：カードを1枚引く。', cond: (g, c) => c.ev.player === c.player && g.p[c.player].deck.length > 0, resolve: (g, c) => drawN(g, c.player, 1) } });

/* ⑤ 廃棄部品(知) */
def({ id: 'sdsage', name: '廃棄部品', atk: 0, n: {},
  fw: { text: 'カードを1枚引き、自分の墓地の資源1枚を手札に加える。(墓地になければ引くだけ)', can: (g, p) => g.p[p].deck.length > 0 || graveSDV(g, p).length > 0,
    resolve: (g, p) => { drawN(g, p, 1); const l = graveSDV(g, p); if (l.length) { const t = g.pick(p, 'card', '回収する資源を選択', l); if (t) g.salvageInst(p, g.p[p].grave.find((i) => i.id === t.id) || t); } } },
  monster: { kind: 'search', hint: 'card', text: '召喚時：デッキから「管理者MOTHER」または資源1体を手札に加える。(MOTHERが場にも手札にもいないときは、MOTHERを優先)(同名1ターン1度)\n【消費】カードを1枚引き、墓地の資源1枚を手札に加える。', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && canSmart(g, m.owner) }, opt: true, resolve: (g, c) => searchSmart(g, c.player) },
  magic: { kind: 'search', text: 'デッキから「管理者MOTHER」または資源1体を手札に加える。(MOTHERが場にも手札にもいないときは、MOTHERを優先)', can: (g, c) => canSmart(g, c.player), resolve: (g, c) => searchSmart(g, c.player) },
  trap: { kind: 'draw', trig: 'activate', text: '相手が呪文を発動したとき：カードを1枚引く。', cond: (g, c) => c.link.kind === 'magic' && c.link.owner !== c.player && g.p[c.player].deck.length > 0, resolve: (g, c) => drawN(g, c.player, 1) } });

/* ⑥ 管理端末(知・MOTHERを呼ぶ) */
def({ id: 'sdchancellor', name: '管理端末', atk: 0, n: {},
  fw: { text: 'デッキから資源1体を手札に加え、カードを1枚引く。', can: (g, p) => g.p[p].deck.length > 0, resolve: (g, p) => { searchSD(g, p, SDV); drawN(g, p, 1); } },
  monster: { kind: 'search', hint: 'card', text: '召喚時：デッキから「管理者MOTHER」を手札に加える。(MOTHERがデッキにいなければ、資源1体)(同名1ターン1度)\n【消費】デッキから資源1体を手札に加え、カードを1枚引く。', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.deckHas(m.owner, SD) }, opt: true,
    resolve: (g, c) => { if (g.deckHas(c.player, findKing)) g.search(c.player, findKing); else searchSD(g, c.player, SDV); } },
  magic: { kind: 'search', text: 'デッキから「管理者MOTHER」を手札に加える。', can: (g, c) => g.deckHas(c.player, findKing), resolve: (g, c) => { if (g.deckHas(c.player, findKing)) g.search(c.player, findKing); } },
  trap: { kind: 'search', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：デッキから資源1体を手札に加える。', cond: (g, c) => c.ev.player === c.player && g.deckHas(c.player, SDV), resolve: (g, c) => searchSD(g, c.player, SDV) } });

/* ⑦ 冷却水(癒) */
def({ id: 'sdmaid', name: '冷却水', atk: 0, n: { heal: 100, fw: 300, sheal: 150, theal: 100 },
  fw: { text: '自分のHPを300回復する。', can: (g, p) => hasHeal(g, p), resolve: (g, p, d) => g.heal(p, d.n.fw) },
  monster: { kind: 'heal', text: '召喚時：自分のHPを100回復する。\n【消費】自分のHPを300回復する。', on: { SUMMON: selfSummon }, resolve: (g, c) => g.heal(c.player, c.def.n.heal) },
  magic: { kind: 'heal', text: '自分のHPを150回復する。', resolve: (g, c) => g.heal(c.player, c.def.n.sheal) },
  trap: { kind: 'heal', trig: 'attack', text: '相手の攻撃宣言時：自分のHPを100回復する。', cond: (g, c) => oppAtk(c), resolve: (g, c) => g.heal(c.player, c.def.n.theal) } });

/* ⑧ 変圧器(癒) */
def({ id: 'sdmonk', name: '変圧器', atk: 0, n: { heal: 100, fw: 200, up: 100, mup: 50, theal: 150 },
  fw: { text: '自分のHPを200回復し、自分のモンスター全てのATKをこのターン+100する。', can: (g, p) => hasHeal(g, p) || g.p[p].field.length > 0, resolve: (g, p, d) => { g.heal(p, d.n.fw); buffAll(g, p, d.n.up); } },
  monster: { kind: 'heal', text: '召喚時：自分のHPを100回復する。(同名1ターン1度)\n【消費】自分のHPを200回復し、自分のモンスター全てのATKをこのターン+100する。', on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => g.heal(c.player, c.def.n.heal) },
  magic: { kind: 'buff', text: '自分のモンスター全てのATKをこのターン+50する。', can: (g, c) => own(g, c).length > 0, resolve: (g, c) => buffAll(g, c.player, c.def.n.mup) },
  trap: { kind: 'heal', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分のHPを150回復する。', cond: (g, c) => c.ev.player === c.player, resolve: (g, c) => g.heal(c.player, c.def.n.theal) } });

/* ⑨ 交換部品(友) */
def({ id: 'sdmerchant', name: '交換部品', atk: 0, n: { down: 100, tdown: 100 },
  fw: { text: '相手のモンスター1体を持ち主の手札に戻す。', can: (g, p) => foeOk(g, p), resolve: (g, p, d) => bounceFoe(g, p, d) },
  monster: { kind: 'debuff', hint: 'debuff', text: '召喚時：相手のモンスター1体のATKをこのターン-100する。\n【消費】相手のモンスター1体を持ち主の手札に戻す。', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.p[1 - m.owner].field.some((x) => !g.immune(x) && g.atk(x) > 0) }, resolve: (g, c) => weakenFoe(g, c.player, c.def, c.def.n.down) },
  magic: { kind: 'bounce', hint: 'kill', text: '相手のATK100以下のモンスター1体を、持ち主の手札に戻す。', can: (g, c) => foe(g, c).some((m) => !g.immune(m) && g.atk(m) <= 100), resolve: (g, c) => { const l = foe(g, c).filter((m) => !g.immune(m) && g.atk(m) <= 100); const t = l.length ? g.pick(c.player, 'kill', '手札に戻す対象を選択', l, { def: c.def, k: 'S' }) : null; if (t) g.bounce(t); } },
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：その召喚体のATKを永続-100する。', cond: (g, c) => oppAtk(c) && c.ev.mon.onField, resolve: (g, c) => g.addMod(c.ev.mon, -c.def.n.tdown, true) } });

/* ⑩ 再起動シーケンス(回収): 墓地のATK0のモンスターを手札に戻す。MOTHERをハイランダー(1枚)にした代わりの、墓地からの補充役。
 * ATK0の下級は半導体・冷却水(と他テーマの0札)。エクストラは対象外。回収は1ターンに合計2回まで。 */
const REC_CAP = 2;
const recList = (g, p) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter((i) => i.def.atk === 0 && !i.def.extra && !i.def.token)));
const recOk = (g, p) => g.limitUsed(p, 'sdrec') < REC_CAP && recList(g, p).length > 0;
const recDo = (g, p, t) => { if (!t) t = g.pick(p, 'card', '回収するATK0のモンスターを選択', recList(g, p)); if (!t) return; const i = g.p[p].grave.find((x) => x.id === t.id) || t; if (g.salvageInst(p, i)) { g.limitInc(p, 'sdrec'); g.stat('sdRec', p); } };
def({ id: 'sdreboot', name: '再起動シーケンス', atk: 0, n: {},
  monster: { kind: 'revive', hint: 'card', text: '召喚時：自分の墓地のATK0のモンスター1体を手札に加える。(同名1ターン1度。回収は1ターンに合計2回まで)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && recOk(g, m.owner) }, opt: true, target: (g, c) => recList(g, c.player), resolve: (g, c) => recDo(g, c.player, c.target) },
  magic: { kind: 'revive', hint: 'card', text: '自分の墓地のATK0のモンスター1体を手札に加える。(回収は1ターンに合計2回まで)', can: (g, c) => recOk(g, c.player), target: (g, c) => recList(g, c.player), resolve: (g, c) => recDo(g, c.player, c.target) },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の墓地のATK0のモンスター1体を手札に加える。(いま破壊されたモンスター自身も対象。回収は1ターンに合計2回まで)', cond: (g, c) => c.ev.player === c.player && recOk(g, c.player), resolve: (g, c) => recDo(g, c.player, null) } });

/* ⑪ 試作継承機(v3.24): 管理者MOTHERの施設で「使い捨て」にされた、継承機(五英の遺志)の前身。ATK0。
 * 墓地・デッキの資源を拾い直す補充役。MOTHERが使い捨てた資源を、使い捨てた側から取り戻す。 */
const protoRec = (g, p) => { const l = graveSDV(g, p); if (l.length) { const t = g.pick(p, 'card', '回収する資源を選択', l); if (t) g.salvageInst(p, g.p[p].grave.find((i) => i.id === t.id) || t); } };
const protoFw = { text: '自分の墓地の資源1枚を手札に加え、相手に200ダメージを与える。(墓地になければダメージだけ)', can: () => true, resolve: (g, p) => { protoRec(g, p); g.burn(1 - p, 200); } };
def({ id: 'sdproto', name: '試作継承機', atk: 0, n: {},
  fw: protoFw,
  monster: { kind: 'revive', hint: 'card', text: '召喚時：自分の墓地の資源1枚を手札に加える。(同名1ターン1度)\n【消費】自分の墓地の資源1枚を手札に加え、相手に200ダメージを与える。', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && graveSDV(g, m.owner).length > 0 }, opt: true, target: (g, c) => graveSDV(g, c.player),
    resolve: (g, c) => { const l = graveSDV(g, c.player); const t = c.target || (l.length ? g.pick(c.player, 'card', '回収する資源を選択', l) : null); if (t) g.salvageInst(c.player, g.p[c.player].grave.find((i) => i.id === t.id) || t); } },
  magic: { kind: 'search', text: 'デッキから資源1体を手札に加える。', can: (g, c) => g.deckHas(c.player, SDV), resolve: (g, c) => searchSD(g, c.player, SDV) },
  trap: { kind: 'search', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：デッキから資源1体を手札に加える。', cond: (g, c) => c.ev.player === c.player && g.deckHas(c.player, SDV), resolve: (g, c) => searchSD(g, c.player, SDV) } });

/* ⑫ 廃棄区画の番犬(v3.24): 使い捨てられた資源(=自分の除外ゾーン)を糧に育つ、ロンリーキング専用の打点役。ATK0(再起動シーケンスで回収できる)。
 * 資源ではない(【消費】を持たず、MOTHERの除外対象にならない)。除外が溜まるほど強い=デッキの弱点だった打点を補う。 */
const HOUND = { per: 50, max: 250, mper: 50, mmax: 200 };
def({ id: 'sdhound', name: '廃棄区画の番犬', atk: 0, n: HOUND,
  monster: { kind: 'static', hint: 'grow', text: '自分の除外ゾーン1枚につき、このカードのATK+50。(最大+250)', selfBonus: (g, m) => { if (m.ctrl) return 0; const o = m.def.n; return Math.min(o.max, banishCount(g, m.owner) * o.per); } },
  magic: { kind: 'buff', hint: 'buff', text: '自分のモンスター1体のATKを、このターンだけ自分の除外ゾーン1枚につき+50する。(最大+200)', can: (g, c) => own(g, c).length > 0 && banishCount(g, c.player) > 0, resolve: (g, c) => buffOne(g, c, Math.min(c.def.n.mmax, banishCount(g, c.player) * c.def.n.mper)) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKを、このターンだけ自分の除外ゾーン1枚につき-50する。(最大-200)', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField && banishCount(g, c.player) > 0, resolve: (g, c) => g.addMod(c.ev.attacker, -Math.min(c.def.n.mmax, banishCount(g, c.player) * c.def.n.mper), false) } });

/* ===== エクストラ 3種(召喚専用) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '砂', sd: true, magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (n, o) => Object.assign({ theme: '砂', n, once: true, noReuse: true, atkCap: 600, exclusive: true, cap: 10 }, o || {});

xdef({ id: 'xsdlone', name: '終端演算体MOTHER', atk: 100, extra: X(2, { need: ['sdking'] }), n: { per: 50, max: 300, alone: 100 },
  monster: { kind: 'static', hint: 'grow', text: '【合成: 管理者MOTHER+資源1体】自分の除外ゾーン1枚につき、このカードのATK+50。\n自分の場にこのカード以外のモンスターがいないとき、さらにATK+100。(合計で最大+300=ATK400)', selfBonus: (g, m) => { if (m.ctrl) return 0; const o = m.def.n; return Math.min(o.max, banishCount(g, m.owner) * o.per + (g.p[m.owner].field.every((x) => x === m) ? o.alone : 0)); } } });
xdef({ id: 'xsdguard', name: '資源の備蓄庫', atk: 250, extra: X(2, {}), n: {},
  monster: { kind: 'removal', hint: 'kill', text: '【合成: 資源(MOTHERを含む)2体】合成召喚時：相手のモンスター1体を破壊する。', on: { SUMMON: (g, m, ev) => fuse(g, m, ev) && g.p[1 - m.owner].field.some((x) => !g.immune(x)) }, target: (g, c) => foe(g, c).filter((x) => !g.immune(x)), resolve: (g, c) => { if (c.target) g.destroy(c.target, 'effect'); } } });
xdef({ id: 'xsdsage', name: '最後の演算炉', atk: 150, extra: X(2, {}), n: { heal: 200 },
  monster: { kind: 'draw', text: '【合成: 資源(MOTHERを含む)2体】合成召喚時：カードを2枚引き、自分のHPを200回復する。', on: { SUMMON: fuse }, resolve: (g, c) => { drawN(g, c.player, 2); g.heal(c.player, c.def.n.heal); } } });

W3.SAND_DEFS = raw; W3.SAND_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.SAND_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
