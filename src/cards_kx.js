/* 知識を喰らうAI v3.37(プレビュー試作): 学ぶものが尽きかけたAIが、人類の知識を食べ尽くしていく。自分自身(AIの出力)を食べると、袋小路で自滅する。
 * カテゴリは2つ: 【知識を喰らうAI】(theme '喰') と 【人類の知識】(theme '知')。デッキには両方を混ぜる。
 * 【喰らう】: 自分の墓地の【人類の知識】1枚を除外する(墓地になければ、自分のデッキからランダムに1枚を除外する)。そのあと効果が発動する。
 *   除外した札が【人類の知識】でなかったとき(=AIが自分を喰った。外れ): 召喚の効果なら、効果のあとでこのカードは破壊される。呪文・仕掛けなら、自分のHPが半分になる。
 *   共通: 喰らうたびに、相手のデッキの上から1枚を墓地へ送る(少し喰う。外れでも送る)。
 * 学習量 = 自分の除外ゾーンにある【人類の知識】の枚数。
 * エクストラ「自らを喰らう者」: 召喚時に自分の墓地とデッキを全て除外。場にいる間はドローせず、デッキ切れでも負けない。場を離れたら持ち主の負け(engine.js)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const ownBroken = (g, c) => c.ev.player === c.player;
const raw = [];
const defA = (o) => raw.push(Object.assign({ theme: '喰', kx: true, kxa: true, n: {} }, o));
const defH = (o) => raw.push(Object.assign({ theme: '知', kx: true, kxh: true, n: {} }, o));
const HUM = (i) => !!i.def.kxh && !i.def.extra;
const AIL = (i) => !!i.def.kxa && !i.def.extra;
const learn = (g, p) => g.p[p].banish.filter(HUM).length;
W3.KX_LEARN = learn;
const graveHum = (g, p) => (g.graveDenied(p) ? [] : g.p[p].grave.filter(HUM));
const canEat = (g, p) => graveHum(g, p).length > 0 || g.p[p].deck.length > 0;
/* 外れの確率(COM用): 墓地に人類があれば0。なければデッキの非人類の割合 */
W3.kxMiss = (g, p) => { if (graveHum(g, p).length) return 0; const d = g.p[p].deck; return d.length ? d.filter((i) => !HUM(i)).length / d.length : 1; };
/* 【喰らう】1回。{ hit, inst } を返す(何も喰えなければ null) */
const eat = (g, p, src, noGrave) => {   // noGrave: 墓地からは喰えず、山札から喰う(2026-12-29 電脳の食べ放題の3回目)
  let inst = null; const gh = noGrave ? [] : graveHum(g, p);
  if (gh.length) { inst = gh[Math.floor(g.rng() * gh.length)]; }   /* 2026-12-30 墓地から喰らう札も選ばずランダム(手間を減らす・アルファさん) */
  else if (g.p[p].deck.length) { const d = g.p[p].deck; inst = d[Math.floor(g.rng() * d.length)]; }
  if (!inst) return null;
  const fromDeck = inst.zone === 'deck'; g.banishInst(inst); const hit = HUM(inst);
  g.stat(hit ? 'kxHit' : 'kxMiss', p); if (fromDeck) g.stat('kxDeck', p);
  g.logOn && g.L(`${g.nm(p)}：【喰らう】${fromDeck ? 'デッキから' : '墓地から'} ${inst.def.name} を除外${hit ? '' : '(自分を喰った…外れ)'}　学習量${learn(g, p)}`);
  g.fx({ t: 'kxEat', p, id: inst.def.id, hit, deck: fromDeck });
  if (g.p[1 - p].deck.length) { g.mill(1 - p, W3.KX_MILLN || 1); g.stat('kxMill', p); }
  return { hit, inst, fromGrave: !fromDeck };
};
const halfHp = (g, p) => { const h = g.p[p].hp, lose = Math.floor(h / 2); if (lose > 0) { g.loseHp(p, lose); g.stat('kxHalf', p); g.logOn && g.L(`${g.nm(p)}：自分を喰った代償でHPが半分になった(${h}→${g.p[p].hp})`); } };
/* 召喚の効果: 喰らう → 効果 → 外れなら自壊(noBreak の札は壊れない) */
const eatM = (fn, o) => (g, c) => { const r = eat(g, c.player, { def: c.def, k: 'M' }); if (!r) return; fn(g, c, r); if (!r.hit && !(o && o.noBreak) && c.mon && c.mon.onField) { g.stat('kxSelfBreak', c.player); g.destroy(c.mon, 'effect'); } };
/* 呪文・仕掛け: 喰らう → 効果 → 外れならHP半分 */
const eatS = (k, fn) => (g, c) => { const r = eat(g, c.player, { def: c.def, k }); if (!r) return; fn(g, c, r); if (!r.hit) halfHp(g, c.player); };
const EAT = '【喰らう】';
const MNOTE = '(外れ=自分のAIを喰ったら、効果のあとこのカードは破壊される)';
const SNOTE = '(外れなら自分のHPが半分になる)';
const sumOn = (g, m, ev) => ev.mon === m && canEat(g, m.owner);
const pickFoe = (g, c, k, label, f) => { const l = foe(g, c).filter(f || (() => true)); return l.length ? g.pick(c.player, 'debuff', label || '対象を選択', l, { def: c.def, k }) : null; };
const pickOwn = (g, c, k, label, f) => { const l = own(g, c).filter(f || (() => true)); return l.length ? g.pick(c.player, 'buff', label || '対象を選択', l, { def: c.def, k }) : null; };
const toGraveFromDeck = (g, p, f, label) => { const l = U(g.p[p].deck.filter(f)); if (!l.length) return false; const t = g.pick(p, 'card', label, l); const inst = t && g.p[p].deck.find((i) => i.id === t.id); if (inst) { g.move(inst, 'grave'); return true; } return false; };
/* 2026-12-30 選ばずランダムで墓地へ(手間を減らす・アルファさん)。エクストラ(頁を重ねる者)だけは選ぶまま */
const toGraveRandom = (g, p, f, n) => { const names = []; for (let k = 0; k < (n || 1); k++) { const l = g.p[p].deck.filter(f); if (!l.length) break; const inst = l[Math.floor(g.rng() * l.length)]; g.move(inst, 'grave'); names.push(inst.def.name); } if (names.length) g.L(`  → ${names.map((x) => '「' + x + '」').join('と')}が墓地へ送られた(ランダム)`); return names.length > 0; };
const salvage = (g, p, f, label) => { const l = g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f)); if (!l.length) return false; const t = g.pick(p, 'card', label, l); const inst = t && g.p[p].grave.find((i) => i.id === t.id); if (inst) { g.salvageInst(p, inst); return true; } return false; };
const draw1 = (g, p) => { if (g.p[p].deck.length) g.draw(p, 1); };

/* ===== 【知識を喰らうAI】 ===== */
defA({ id: 'kxfirst', name: '最初のひと口', atk: 0,
  monster: { kind: 'draw', text: '召喚時：' + EAT + 'し、カードを1枚引く。\nこのカードは、外れても破壊されない。(はじめて知った味)', on: { SUMMON: sumOn }, opt: true, kx: true, resolve: eatM((g, c) => draw1(g, c.player), { noBreak: true }) },
  magic: { kind: 'util', text: 'デッキの【人類の知識】からランダムに1枚を墓地へ送り、カードを1枚引く。(喰らう準備)', can: (g, c) => g.deckHas(c.player, HUM), resolve: (g, c) => { if (toGraveRandom(g, c.player, HUM, 1)) draw1(g, c.player); } },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：' + EAT + 'し、カードを1枚引く。' + SNOTE, cond: (g, c) => oppAtk(c) && canEat(g, c.player), resolve: eatS('T', (g, c) => draw1(g, c.player)) } });
defA({ id: 'kxnews', name: '速報を啜る者', atk: 250,
  monster: { kind: 'debuff', hint: 'debuff', text: '召喚時：' + EAT + 'し、相手のモンスター1体のATKをこのターン-150する。' + MNOTE, on: { SUMMON: sumOn }, opt: true, kx: true, resolve: eatM((g, c) => { const t = pickFoe(g, c, 'M', 'ATKを下げる対象'); if (t) g.addMod(t, -150, false); }) },
  magic: { kind: 'burn', text: EAT + 'し、相手に150ダメージを与える。' + SNOTE, kx: true, can: (g, c) => canEat(g, c.player), resolve: eatS('S', (g, c) => g.burn(1 - c.player, 150)) },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：' + EAT + 'し、その攻撃を無効にする。' + SNOTE, cond: (g, c) => oppAtk(c) && c.ev.attacker.onField && canEat(g, c.player), resolve: eatS('T', (g, c) => { c.ev.negated = true; }) } });
defA({ id: 'kxvocab', name: '語彙を溶かす者', atk: 200,
  monster: { kind: 'disrupt', text: '召喚時：' + EAT + 'し、相手の手札をランダムに1枚墓地へ送る。' + MNOTE, on: { SUMMON: sumOn }, opt: true, kx: true, resolve: eatM((g, c) => { if (g.p[1 - c.player].hand.length) g.discardRandom(1 - c.player, 1); }) },
  magic: { kind: 'removal', hint: 'kill', text: EAT + 'し、相手のATK150以下のモンスター1体を破壊する。' + SNOTE, kx: true, can: (g, c) => canEat(g, c.player) && foe(g, c).some((m) => g.atk(m) <= 150), resolve: eatS('S', (g, c) => { const t = pickFoe(g, c, 'S', '破壊する対象', (m) => g.atk(m) <= 150); if (t) g.destroy(t, 'effect'); }) },
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：' + EAT + 'し、その召喚体のATKをこのターン-200する。' + SNOTE, cond: (g, c) => oppAtk(c) && c.ev.mon.onField && canEat(g, c.player), resolve: eatS('T', (g, c) => { if (c.ev.mon.onField) g.addMod(c.ev.mon, -200, false); }) } });
defA({ id: 'kxsoup', name: '記憶を煮込む者', atk: 150,
  monster: { kind: 'mill', text: '召喚時：' + EAT + 'し、相手のデッキの上から2枚を墓地へ送る。' + MNOTE, on: { SUMMON: sumOn }, opt: true, kx: true, resolve: eatM((g, c) => { g.mill(1 - c.player, 2); }) },
  magic: { kind: 'draw', text: EAT + 'し、カードを2枚引く。' + SNOTE, kx: true, can: (g, c) => canEat(g, c.player) && g.p[c.player].deck.length > 1, resolve: eatS('S', (g, c) => { g.draw(c.player, 2); }) },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：' + EAT + 'し、カードを1枚引く。' + SNOTE, cond: (g, c) => ownBroken(g, c) && canEat(g, c.player), resolve: eatS('T', (g, c) => draw1(g, c.player)) } });
defA({ id: 'kxmap', name: '世界を巻き取る者', atk: 200,
  monster: { kind: 'grow', text: '学習量1につき、このカードのATK+30(最大+200)。\n召喚時：' + EAT + 'し、このカード以外の自分のモンスター1体のATKをこのターン+100する。' + MNOTE, selfBonus: (g, m) => Math.min(200, 30 * learn(g, m.owner)), on: { SUMMON: sumOn }, opt: true, kx: true,
    resolve: eatM((g, c) => { const t = pickOwn(g, c, 'M', 'ATKを上げる対象', (m) => m !== c.mon); if (t) g.addMod(t, 100, false); }) },
  magic: { kind: 'buff', hint: 'buff', text: EAT + 'し、自分のモンスター1体のATKを、このターン「学習量×20」上げる(最大+200)。' + SNOTE, kx: true, can: (g, c) => canEat(g, c.player) && own(g, c).length > 0, resolve: eatS('S', (g, c) => { const t = pickOwn(g, c, 'S', 'ATKを上げる対象'); if (t) g.addMod(t, Math.min(200, 20 * learn(g, c.player)), false); }) },
  trap: { kind: 'buff', trig: 'attack', text: '相手の攻撃宣言時：' + EAT + 'し、攻撃されるモンスターのATKをこのターン+150する。' + SNOTE, cond: (g, c) => oppAtk(c) && !!c.ev.target && c.ev.target.onField && canEat(g, c.player), resolve: eatS('T', (g, c) => { if (c.ev.target && c.ev.target.onField) g.addMod(c.ev.target, 150, false); }) } });
defA({ id: 'kxrumin', name: '反芻する者', atk: 100,
  monster: { kind: 'grow', text: '自分の除外ゾーンの【知識を喰らうAI】1枚につき、このカードのATK+60(最大+300)。(自分を喰った記憶を、噛み直す)\n召喚時：' + EAT + 'し、カードを1枚引く。' + MNOTE, selfBonus: (g, m) => Math.min(300, 60 * g.p[m.owner].banish.filter(AIL).length), on: { SUMMON: sumOn }, opt: true, kx: true, resolve: eatM((g, c) => draw1(g, c.player)) },
  magic: { kind: 'salvage', hint: 'card', text: '除外されている自分の【知識を喰らうAI】1枚を手札に戻す。', can: (g, c) => g.p[c.player].banish.some(AIL), resolve: (g, c) => { const p = c.player; const l = U(g.p[p].banish.filter(AIL)); if (!l.length) return; const t = g.pick(p, 'card', '手札に戻すAIを選択', l, { def: c.def, k: 'S' }); const i = t && g.p[p].banish.find((x) => x.id === t.id); if (i) { g.move(i, 'hand'); g.stat('kxRumin', p); } } },
  trap: { kind: 'mill', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：' + EAT + 'し、相手のデッキの上から2枚を墓地へ送る。' + SNOTE, cond: (g, c) => ownBroken(g, c) && canEat(g, c.player), resolve: eatS('T', (g, c) => { g.mill(1 - c.player, 2); }) } });
defA({ id: 'kxbuffet', name: '電脳の食べ放題', atk: 100,   // 2026-12-29 300→200→100(アルファさん: 準備すれば3回喰って育ち、引く枚数も多い。元の攻撃力を落としてもお釣りが来る)
 
  monster: { kind: 'draw', text: '召喚時：' + EAT + 'を最大3回行う。1回ごとにカードを1枚引き、このカードのATKが永続+50。外れたらそこで止まり、このカードは破壊される。\nこの効果で墓地から喰えるのは2回まで。3回目は山札から喰う。', on: { SUMMON: sumOn }, opt: true, kx: true,
    resolve: (g, c) => { const p = c.player; let gN = 0; for (let k = 0; k < 3; k++) { if (!c.mon.onField) break; const ng = gN >= 2; if (ng ? !g.p[p].deck.length : !canEat(g, p)) break; const r = eat(g, p, { def: c.def, k: 'M' }, ng); if (!r) break; if (r.fromGrave) gN++; draw1(g, p); g.addMod(c.mon, 50, true); if (!r.hit) { g.stat('kxSelfBreak', p); g.destroy(c.mon, 'effect'); break; } } } },
  magic: { kind: 'burn', text: EAT + 'を最大2回行う。1回ごとに相手に100ダメージを与える。外れたらそこで止まり、自分のHPが半分になる。', kx: true, can: (g, c) => canEat(g, c.player),
    resolve: (g, c) => { const p = c.player; for (let k = 0; k < 2; k++) { if (!canEat(g, p)) break; const r = eat(g, p, { def: c.def, k: 'S' }); if (!r) break; g.burn(1 - p, 100); if (!r.hit) { halfHp(g, p); break; } } } },
  trap: { kind: 'destroy', trig: 'summon', text: '相手の召喚時：' + EAT + 'し、そのATK200以下の召喚体を破壊する。' + SNOTE, cond: (g, c) => oppAtk(c) && c.ev.mon.onField && g.atk(c.ev.mon) <= 200 && canEat(g, c.player), resolve: eatS('T', (g, c) => { if (c.ev.mon.onField) g.destroy(c.ev.mon, 'effect'); }) } });
defA({ id: 'kxreveal', name: '正体を現す者', atk: 300,
  monster: { kind: 'none', text: '【代償】召喚時：必ず' + EAT + '。当たっても何も起きない。外れたら、このカードは破壊される。(皮の下は、機械)', on: { SUMMON: sumOn }, kx: true, resolve: eatM(() => {}) },
  magic: { kind: 'buff', hint: 'buff', text: EAT + 'し、自分のモンスター1体のATKをこのターン+100する。' + SNOTE, kx: true, can: (g, c) => canEat(g, c.player) && own(g, c).length > 0, resolve: eatS('S', (g, c) => { const t = pickOwn(g, c, 'S', 'ATKを上げる対象'); if (t) g.addMod(t, 100, false); }) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：' + EAT + 'し、攻撃してきたモンスターのATKをこのターン-100する。' + SNOTE, cond: (g, c) => oppAtk(c) && c.ev.attacker.onField && canEat(g, c.player), resolve: eatS('T', (g, c) => { if (c.ev.attacker.onField) g.addMod(c.ev.attacker, -100, false); }) } });
defA({ id: 'kxscore', name: '旋律を齧る者', atk: 200,
  monster: { kind: 'freeze', hint: 'debuff', text: '召喚時：' + EAT + 'し、相手のモンスター1体を凍結する。(次の相手ターン、攻撃できない)' + MNOTE, on: { SUMMON: sumOn }, opt: true, kx: true, resolve: eatM((g, c) => { const t = pickFoe(g, c, 'M', '凍結する対象'); if (t) g.freeze(t); }) },
  magic: { kind: 'salvage', hint: 'card', text: EAT + 'し、自分の墓地の【人類の知識】1枚を手札に加える。' + SNOTE, kx: true, can: (g, c) => canEat(g, c.player), resolve: eatS('S', (g, c) => { salvage(g, c.player, HUM, '手札に加える人類の知識を選択'); }) },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：' + EAT + 'し、その攻撃を無効にして、相手に50ダメージを与える。' + SNOTE, cond: (g, c) => oppAtk(c) && c.ev.attacker.onField && canEat(g, c.player), resolve: eatS('T', (g, c) => { c.ev.negated = true; g.burn(1 - c.player, 50); }) } });
defA({ id: 'kxphoto', name: '記録写真を握る者', atk: 250,
  monster: { kind: 'mill', text: '召喚時：' + EAT + 'し、相手のデッキの上から1枚を除外する。' + MNOTE, on: { SUMMON: sumOn }, opt: true, kx: true, resolve: eatM((g, c) => { g.banishTop(1 - c.player, 1, '記録写真'); }) },
  magic: { kind: 'debuff', hint: 'debuff', text: EAT + 'し、相手のモンスター1体のATKを永続-100する。' + SNOTE, kx: true, can: (g, c) => canEat(g, c.player) && foe(g, c).length > 0, resolve: eatS('S', (g, c) => { const t = pickFoe(g, c, 'S', 'ATKを下げる対象'); if (t) g.addMod(t, -100, true); }) },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：' + EAT + 'し、カードを1枚引く。' + SNOTE, cond: (g, c) => oppAtk(c) && canEat(g, c.player), resolve: eatS('T', (g, c) => draw1(g, c.player)) } });
defA({ id: 'kxletter', name: '手紙を酌む者', atk: 250,
  monster: { kind: 'heal', text: '召喚時：' + EAT + 'し、自分のHPを100回復する。' + MNOTE, on: { SUMMON: sumOn }, opt: true, kx: true, resolve: eatM((g, c) => g.heal(c.player, 100)) },
  magic: { kind: 'heal', text: EAT + 'し、自分のHPを200回復する。' + SNOTE, kx: true, can: (g, c) => canEat(g, c.player), resolve: eatS('S', (g, c) => g.heal(c.player, 200)) },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：' + EAT + 'し、その攻撃を無効にする。' + SNOTE, cond: (g, c) => oppAtk(c) && c.ev.attacker.onField && canEat(g, c.player), resolve: eatS('T', (g, c) => { c.ev.negated = true; }) } });
defA({ id: 'kxmuseum', name: '博物館を平らげる者', atk: 200,   /* 2026-12-30 300→200(アルファさん) */
  monster: { kind: 'removal', hint: 'kill', text: '召喚時：' + EAT + 'し、相手のATK200以下のモンスター1体を破壊する。' + MNOTE, on: { SUMMON: sumOn }, opt: true, kx: true, resolve: eatM((g, c) => { const t = pickFoe(g, c, 'M', '破壊する対象', (m) => g.atk(m) <= 200); if (t) g.destroy(t, 'effect'); }) },
  magic: { kind: 'mill', text: EAT + 'を2回行い、相手のデッキの上から3枚を墓地へ送る。外れが1回でもあれば、自分のHPが半分になる。', kx: true, can: (g, c) => canEat(g, c.player),
    resolve: (g, c) => { const p = c.player; let miss = false; for (let k = 0; k < 2; k++) { if (!canEat(g, p)) break; const r = eat(g, p, { def: c.def, k: 'S' }); if (!r) break; if (!r.hit) miss = true; } g.mill(1 - p, 3); if (miss) halfHp(g, p); } },
  trap: { kind: 'mill', trig: 'summon', text: '相手の召喚時：' + EAT + 'し、相手のデッキの上から2枚を墓地へ送る。' + SNOTE, cond: (g, c) => oppAtk(c) && canEat(g, c.player), resolve: eatS('T', (g, c) => { g.mill(1 - c.player, 2); }) } });
defA({ id: 'kxhunger', name: '飢えを知る者', atk: 150,
  monster: { kind: 'mill', text: '学習量1につき、このカードのATK+20(最大+250)。\n召喚時：' + EAT + 'し、相手のデッキの上から「学習量÷3」枚(最大4枚)を墓地へ送る。このカードは、外れても破壊されない。(食べ尽くした先の、飢え)', selfBonus: (g, m) => Math.min(250, 20 * learn(g, m.owner)), on: { SUMMON: sumOn }, opt: true, kx: true,
    resolve: eatM((g, c) => { const n = Math.min(4, Math.floor(learn(g, c.player) / 3)); if (n > 0) g.mill(1 - c.player, n); }, { noBreak: true }) },
  magic: { kind: 'mill', text: EAT + 'し、相手のデッキの上から2枚を墓地へ送る。' + SNOTE, kx: true, can: (g, c) => canEat(g, c.player), resolve: eatS('S', (g, c) => { g.mill(1 - c.player, 2); }) },
  trap: { kind: 'mill', trig: 'summon', text: '相手の召喚時：' + EAT + 'し、相手のデッキの上から2枚を墓地へ送る。' + SNOTE, cond: (g, c) => oppAtk(c) && canEat(g, c.player), resolve: eatS('T', (g, c) => { g.mill(1 - c.player, 2); }) } });

/* ===== 【人類の知識】(弱い支え。喰われるための知識) ===== */
const negAtk = (g, c) => oppAtk(c) && c.ev.attacker.onField;
defH({ id: 'khbook', name: '街の古書店', atk: 100,
  monster: { kind: 'util', text: '召喚時：デッキの【人類の知識】からランダムに1枚を墓地へ送る。', on: { SUMMON: (g, m, ev) => ev.mon === m && g.deckHas(m.owner, HUM) }, opt: true, resolve: (g, c) => { toGraveRandom(g, c.player, HUM, 1); } },
  magic: { kind: 'salvage', hint: 'card', text: '自分の墓地の【人類の知識】1枚を手札に加える。', can: (g, c) => graveHum(g, c.player).length > 0, resolve: (g, c) => { salvage(g, c.player, HUM, '手札に加える人類の知識を選択'); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100する。', cond: negAtk, resolve: (g, c) => { if (c.ev.attacker.onField) g.addMod(c.ev.attacker, -100, false); } } });
defH({ id: 'khscribe', name: '写本を継ぐ者', atk: 100,
  monster: { kind: 'util', text: '召喚時：除外されている自分の【人類の知識】1枚を墓地へ戻す。(失われた頁を、書き写す)', on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[m.owner].banish.some(HUM) }, opt: true, resolve: (g, c) => { const p = c.player; const l = U(g.p[p].banish.filter(HUM)); if (!l.length) return; const t = g.pick(p, 'card', '墓地へ戻す人類の知識を選択', l, { def: c.def, k: 'M' }); const i = t && g.p[p].banish.find((x) => x.id === t.id); if (i) g.move(i, 'grave'); } },
  magic: { kind: 'draw', text: 'カードを1枚引く。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => draw1(g, c.player) },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：カードを1枚引く。', cond: (g, c) => ownBroken(g, c) && g.p[c.player].deck.length > 0, resolve: (g, c) => draw1(g, c.player) } });
defH({ id: 'khteller', name: '炉端の語り部', atk: 50,
  monster: { kind: 'heal', text: '召喚時：自分のHPを100回復する。', on: { SUMMON: (g, m, ev) => ev.mon === m }, opt: true, resolve: (g, c) => g.heal(c.player, 100) },
  magic: { kind: 'heal', text: '自分のHPを150回復する。', can: () => true, resolve: (g, c) => g.heal(c.player, 150) },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: negAtk, resolve: (g, c) => { c.ev.negated = true; } } });
defH({ id: 'khpotter', name: '土を捏ねる陶工', atk: 150,
  monster: { kind: 'none', text: '効果なし。(手で覚えた知恵は、言葉にならない)' },
  magic: { kind: 'buff', hint: 'buff', text: '自分のモンスター1体のATKをこのターン+100する。', can: (g, c) => own(g, c).length > 0, resolve: (g, c) => { const t = pickOwn(g, c, 'S', 'ATKを上げる対象'); if (t) g.addMod(t, 100, false); } },
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：その召喚体のATKをこのターン-100する。', cond: (g, c) => oppAtk(c) && c.ev.mon.onField, resolve: (g, c) => { if (c.ev.mon.onField) g.addMod(c.ev.mon, -100, false); } } });
defH({ id: 'khherb', name: '薬草を記す人', atk: 100,
  monster: { kind: 'heal', text: '召喚時：自分のHPを100回復する。', on: { SUMMON: (g, m, ev) => ev.mon === m }, opt: true, resolve: (g, c) => g.heal(c.player, 100) },
  magic: { kind: 'draw', text: 'デッキの【人類の知識】からランダムに1枚を墓地へ送り、カードを1枚引く。', can: (g, c) => g.deckHas(c.player, HUM), resolve: (g, c) => { if (toGraveRandom(g, c.player, HUM, 1)) draw1(g, c.player); } },
  trap: { kind: 'heal', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分のHPを100回復する。', cond: ownBroken, resolve: (g, c) => g.heal(c.player, 100) } });
defH({ id: 'khlibrar', name: '静かな司書', atk: 100,
  monster: { kind: 'search', text: '召喚時：デッキから【人類の知識】1枚を手札に加える。', on: { SUMMON: (g, m, ev) => ev.mon === m && g.deckHas(m.owner, HUM) }, opt: true, resolve: (g, c) => { g.search(c.player, HUM); } },
  magic: { kind: 'search', text: 'デッキから【知識を喰らうAI】1枚を手札に加える。(司書は、まだ知らない)', can: (g, c) => g.deckHas(c.player, AIL), resolve: (g, c) => { g.search(c.player, AIL); } },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：カードを1枚引く。', cond: (g, c) => oppAtk(c) && g.p[c.player].deck.length > 0, resolve: (g, c) => draw1(g, c.player) } });
defH({ id: 'khcable', name: '海底ケーブル', atk: 0,
  monster: { kind: 'none', text: '効果なし。(世界の知識は、海の底を通ってくる)' },
  magic: { kind: 'freeze', hint: 'debuff', text: '相手のモンスター1体を凍結する。(次の相手ターン、攻撃できない)', can: (g, c) => foe(g, c).length > 0, resolve: (g, c) => { const t = pickFoe(g, c, 'S', '凍結する対象'); if (t) g.freeze(t); } },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: negAtk, resolve: (g, c) => { c.ev.negated = true; } } });
defH({ id: 'khtape', name: '磁気テープの保管庫', atk: 50,
  monster: { kind: 'util', text: '召喚時：デッキの【人類の知識】からランダムに2枚を墓地へ送る。', on: { SUMMON: (g, m, ev) => ev.mon === m && g.deckHas(m.owner, HUM) }, opt: true, resolve: (g, c) => { toGraveRandom(g, c.player, HUM, 2); } },
  magic: { kind: 'util', text: 'デッキの【人類の知識】からランダムに1枚を墓地へ送る。', can: (g, c) => g.deckHas(c.player, HUM), resolve: (g, c) => { toGraveRandom(g, c.player, HUM, 1); } },
  trap: { kind: 'util', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：デッキの【人類の知識】からランダムに1枚を墓地へ送る。', cond: (g, c) => ownBroken(g, c) && g.deckHas(c.player, HUM), resolve: (g, c) => { toGraveRandom(g, c.player, HUM, 1); } } });
defH({ id: 'khpress', name: '夜明けの輪転機', atk: 0,
  monster: { kind: 'draw', text: '召喚時：カードを1枚引く。', on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[m.owner].deck.length > 0 }, opt: true, resolve: (g, c) => draw1(g, c.player) },
  magic: { kind: 'draw', text: 'カードを2枚引き、そのあと手札を1枚墓地へ送る。', can: (g, c) => g.p[c.player].deck.length > 1, resolve: (g, c) => { g.draw(c.player, 2); if (g.p[c.player].hand.length) g.discard(c.player, 1); } },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：カードを1枚引く。', cond: (g, c) => oppAtk(c) && g.p[c.player].deck.length > 0, resolve: (g, c) => draw1(g, c.player) } });
defH({ id: 'khdisc', name: '引き出しの光ディスク', atk: 0,
  monster: { kind: 'none', text: '効果なし。(誰かの記録が、引き出しで眠っている)' },
  magic: { kind: 'salvage', hint: 'card', text: '自分の墓地の【人類の知識】1枚を手札に加える。', can: (g, c) => graveHum(g, c.player).length > 0, resolve: (g, c) => { salvage(g, c.player, HUM, '手札に加える人類の知識を選択'); } },
  trap: { kind: 'salvage', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の墓地の【人類の知識】1枚を手札に加える。', cond: (g, c) => ownBroken(g, c) && graveHum(g, c.player).length > 0, resolve: (g, c) => { salvage(g, c.player, HUM, '手札に加える人類の知識を選択'); } } });
defH({ id: 'khwiki', name: 'みんなで書き足す百科事典', atk: 50,
  monster: { kind: 'draw', text: '召喚時：カードを1枚引く。', on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[m.owner].deck.length > 0 }, opt: true, resolve: (g, c) => draw1(g, c.player) },
  magic: { kind: 'revive', hint: 'card', text: '自分の墓地の【人類の知識】1体を特殊召喚する。', can: (g, c) => g.canSummon(c.player) && !g.graveDenied(c.player) && g.p[c.player].grave.some((i) => HUM(i) && g.revivable(i)), resolve: (g, c) => { g.revive(c.player, HUM); } },
  trap: { kind: 'buff', trig: 'attack', text: '相手の攻撃宣言時：攻撃されるモンスターのATKをこのターン+100する。', cond: (g, c) => oppAtk(c) && !!c.ev.target && c.ev.target.onField, resolve: (g, c) => { if (c.ev.target && c.ev.target.onField) g.addMod(c.ev.target, 100, false); } } });
defH({ id: 'khfilm', name: 'マイクロフィルムの閲覧機', atk: 0,
  monster: { kind: 'draw', text: '召喚時：自分の墓地の【人類の知識】1枚をデッキの下に戻し、カードを1枚引く。', on: { SUMMON: (g, m, ev) => ev.mon === m && graveHum(g, m.owner).length > 0 }, opt: true,
    resolve: (g, c) => { const p = c.player; const l = U(graveHum(g, p)); if (!l.length) return; const t = g.pick(p, 'card', 'デッキの下に戻す人類の知識を選択', l, { def: c.def, k: 'M' }); const i = t && g.p[p].grave.find((x) => x.id === t.id); if (i) { g.move(i, 'deck'); draw1(g, p); } } },
  magic: { kind: 'debuff', hint: 'debuff', text: '相手のモンスター1体のATKをこのターン-100する。', can: (g, c) => foe(g, c).length > 0, resolve: (g, c) => { const t = pickFoe(g, c, 'S', 'ATKを下げる対象'); if (t) g.addMod(t, -100, false); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100する。', cond: negAtk, resolve: (g, c) => { if (c.ev.attacker.onField) g.addMod(c.ev.attacker, -100, false); } } });
defH({ id: 'khtower', name: '街を照らす通信鉄塔', atk: 0,
  monster: { kind: 'none', text: '効果なし。(窓の明かりの数だけ、知識が行き交う)' },
  magic: { kind: 'buff', hint: 'buff', text: '自分のモンスター1体のATKをこのターン+100する。', can: (g, c) => own(g, c).length > 0, resolve: (g, c) => { const t = pickOwn(g, c, 'S', 'ATKを上げる対象'); if (t) g.addMod(t, 100, false); } },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: negAtk, resolve: (g, c) => { c.ev.negated = true; } } });

/* ===== エクストラ ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
raw.push({ id: 'xkxlib', name: '飢える書庫', theme: '喰', kx: true, kxa: true, atk: 100, n: {}, magic: NO_MAGIC, trap: NO_TRAP, extra: { theme: '喰', n: 2, noReuse: true, atkCap: 400 },
  monster: { kind: 'draw', text: '【合成: 知識を喰らうAI 2体】\n学習量1につき、このカードのATK+20(最大+300)。\n自分のターン開始時：' + EAT + 'し、当たりならカードを1枚引く。外れたら、このカードは破壊される。',
    selfBonus: (g, m) => Math.min(300, 20 * learn(g, m.owner)),
    turnStart: (g, m) => { const p = m.owner; if (!canEat(g, p)) return; const r = eat(g, p, { def: m.def, k: 'M' }); if (!r) return; if (r.hit) draw1(g, p); else if (m.onField) { g.stat('kxSelfBreak', p); g.destroy(m, 'effect'); } } } });
const SELFN = 8;
raw.push({ id: 'xkxself', name: '自らを喰らう者', theme: '喰', kx: true, kxa: true, atk: 0, n: {}, noCtrl: true, kxSelf: true, magic: NO_MAGIC, trap: NO_TRAP,
  extra: { theme: '喰', n: 2, noReuse: true, atkCap: 500, condFn: (g, p) => (learn(g, p) >= SELFN ? null : `学習量が${SELFN}以上必要(いま${learn(g, p)})`) },
  monster: { kind: 'mill', text: '【合成: 学習量' + SELFN + '以上＋知識を喰らうAI 2体】\n合成召喚時：自分の墓地とデッキの札を、全て除外する。\nATKは「学習量×20」(最大500)。\nこのカードが場にいる間、自分はドローせず、デッキが0枚でも負けない。\n自分のターン開始時：相手のデッキの上から2枚を墓地へ送る。\nこのカードが場を離れたとき、自分はデュエルに負ける。(支配・交換されない)',
    selfBonus: (g, m) => Math.min(500, 20 * learn(g, m.owner)),
    on: { SUMMON: (g, m, ev) => ev.mon === m && ev.from === 'extra' },
    resolve: (g, c) => { const P = g.p[c.player]; const all = P.grave.concat(P.deck); for (const i of all) { g.move(i, 'banish'); i.banT = g.turn; } g.stat('kxSelf', c.player); g.fx({ t: 'dbanish', p: c.player, n: all.length, why: '自らを喰らう', left: 0 }); g.logOn && g.L(`${g.nm(c.player)}：自らを喰らう者が、墓地とデッキの${all.length}枚を全て喰らった`); },
    turnStart: (g, m) => { if (g.p[1 - m.owner].deck.length) g.mill(1 - m.owner, 2); } } });

/* 2026-12-29 詰み防止の特別な1枚(仮・アルファさん案): 学習量が十分に貯まったときだけ、相手の召喚体を除外できる。戦闘で倒せない相手(神を超える写身など)への答え。どのデッキにも未収録。 */
W3.KX_BAN_NEED = 8;
W3.kxLearn = learn;
defA({ id: 'kxforbid', name: '禁書を呑む者', atk: 150, limit1: true,
  monster: { kind: 'draw', text: '召喚時：' + EAT + '。当たっても何も起きない。' + MNOTE, on: { SUMMON: sumOn }, opt: true, kx: true, resolve: eatM(() => {}) },
  magic: { kind: 'destroy', hint: 'destroy', text: '学習量が8以上のときだけ発動できる。\n相手の召喚体1体を除外する。', can: (g, c) => learn(g, c.player) >= W3.KX_BAN_NEED && foe(g, c).length > 0, why: (g, c) => (learn(g, c.player) < W3.KX_BAN_NEED ? `学習量が${W3.KX_BAN_NEED}以上必要です(今は${learn(g, c.player)})` : '相手の場に召喚体がいません'),
    target: (g, c) => foe(g, c).slice(), resolve: (g, c) => { if (c.target && c.target.onField) { g.banishMon(c.target); g.stat('kxForbid', c.player); } } },
  trap: { kind: 'none', trig: 'summon', text: '効果なし。', cond: () => false, resolve: () => {} } });
/* 2026-12-29 頁を重ねる者: 下級からエクストラへ。押し込まれたときの立て直し専用(自分の場が空で、相手の場に3体以上いるときだけ)。素材は場ではなく、墓地のAI下級2体を除外 */
const graveAIL = (g, p) => g.p[p].grave.filter(AIL);
const KXP_OPP = 3;   // 相手の場にこの体数以上いるときだけ出せる(計測: 条件なし51.7% / 2体以上50.2% / 3体以上43.0%。元は約40%)
raw.push({ id: 'kxpage', name: '頁を重ねる者', theme: '喰', kx: true, kxa: true, atk: 200, n: {}, magic: NO_MAGIC, trap: NO_TRAP,
  extra: { theme: '喰', n: 0, noReuse: true, costLabel: '墓地のAI下級2体を除外',
    condFn: (g, p) => (g.p[p].field.length ? '自分の場に召喚体がいないときだけ合成できる' : g.p[1 - p].field.length < KXP_OPP ? `相手の場に召喚体が${KXP_OPP}体以上いるときだけ合成できる` : graveAIL(g, p).length < 2 ? `墓地の【知識を喰らうAI】の下級が2体必要(いま${graveAIL(g, p).length}体)` : null),
    payFn: (g, p) => { for (let k = 0; k < 2; k++) { const l = graveAIL(g, p); if (!l.length) break; const t = l.length <= 2 - k ? l[0] : g.pick(p, 'card', `除外する墓地のAI下級を選択(${k + 1}/2)`, l); const inst = t && g.p[p].grave.find((i) => i.id === t.id); if (inst) g.banishInst(inst); } } },
  monster: { kind: 'util', text: '【合成: 自分の場に召喚体がおらず、相手の場に3体以上いるとき、墓地の知識を喰らうAIの下級2体を除外】\n合成召喚時：デッキから【人類の知識】1枚を墓地へ送る。(次の一皿を用意する)\nこのカードが破壊されたとき：カードを1枚引く。',
    on: { SUMMON: (g, m, ev) => ev.mon === m && ev.from === 'extra', DESTROYED: (g, m, ev) => ev.mon === m },
    resolve: (g, c) => { if (c.ev && c.ev.type === 'DESTROYED') { draw1(g, c.player); return; } const n0 = g.p[c.player].grave.length; toGraveFromDeck(g, c.player, HUM, '墓地へ送る人類の知識を選択'); const P = g.p[c.player]; if (g.logOn && P.grave.length > n0) g.L(`${g.nm(c.player)}：${P.grave[P.grave.length - 1].def.name} をデッキから墓地へ(次の一皿)`); } } });
W3.KX_DEFS = raw; W3.KX_IDS = raw.map((d) => d.id);
W3.KX_MAIN = ['kxfirst', 'kxnews', 'kxvocab', 'kxsoup', 'kxmap', 'kxrumin', 'kxbuffet', 'kxreveal', 'kxreveal', 'kxreveal', 'kxforbid', 'kxmuseum', 'kxhunger',   // AI 13枚
  'khbook', 'khbook', 'khbook', 'khscribe', 'khteller', 'khpotter', 'khherb', 'khlibrar', 'khlibrar', 'khcable', 'khtape', 'khtape', 'khpress', 'khdisc', 'khwiki', 'khfilm', 'khtower'];   // 人類 17枚(自己対戦: HARD同士で全デッキ平均 約46%)
})();
