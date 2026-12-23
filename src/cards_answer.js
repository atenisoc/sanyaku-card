/* 万象の解答者 ラストアンサー (v2.7): 相手の戦術を見てから、対策の専門家をエクストラから合成召喚する「後出し型ツールボックス」。
 * 下級8種(ATK0〜50・素材と手札調整の役) + エクストラの専門家10種(ATK100〜150)。元の定義には手を入れない(opts.answer)。
 * 専門家の効果は、条件が合うときだけ働く。条件外では「ATK100〜150の素材2体の合成」でしかない(弱い)。
 * エンジン側の追加(最小): guardSpell/guardBurn/guardMod(場の専門家が持つ防御効果の呼び出し口)、特殊召喚の回数(P.sp)、墓地封鎖(P.sealUntil)。
 * ループ防止: 下級のリクルート・墓地からの蘇生/回収は、1ターンに合計3回まで('ansrec')。ドローは1ターンに合計3枚まで('ansdraw')。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const LOW = (i) => !!i.def.answer && !i.def.extra;
const L0 = (i) => LOW(i) && i.def.atk === 0;
const selfSummon = (g, m, ev) => ev.mon === m;
const fuseSummon = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '答', answer: true }, o));
const CAP = { ansrec: 3, ansdraw: 3 };
const capLeft = (g, p, key) => CAP[key] - g.limitUsed(p, key);
const useCap = (g, p, key, n = 1) => { for (let k = 0; k < n; k++) g.limitInc(p, key); };
const aDraw = (g, p, n) => { const k = Math.min(n, capLeft(g, p, 'ansdraw')); if (k <= 0) return 0; useCap(g, p, 'ansdraw', k); return g.draw(p, k); };
const aRecruit = (g, p, f) => { if (capLeft(g, p, 'ansrec') <= 0) return null; const m = g.recruit(p, f); if (m) useCap(g, p, 'ansrec'); return m; };
const aRevive = (g, p, f) => { if (capLeft(g, p, 'ansrec') <= 0) return null; const m = g.revive(p, f); if (m) useCap(g, p, 'ansrec'); return m; };
const aSalvage = (g, p, inst) => { if (capLeft(g, p, 'ansrec') <= 0) return false; if (g.salvageInst(p, inst)) { useCap(g, p, 'ansrec'); return true; } return false; };
const hasLowDeck = (g, p) => g.deckHas(p, LOW), hasLowGrave = (g, p) => graveOf(g, p, LOW).length > 0, hasL0Grave = (g, p) => graveOf(g, p, L0).length > 0;

/* ===== 下級 8種 ===== */
def({ id: 'ansobs', name: '万象の観測者', atk: 0, n: {},
  monster: { kind: 'draw', text: '召喚時：カードを1枚引き、手札1枚を捨てる。(同名1ターン1度。ドローは1ターンに合計3枚まで)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.p[m.owner].deck.length > 0 && capLeft(g, m.owner, 'ansdraw') > 0 }, opt: true, resolve: (g, c) => { if (aDraw(g, c.player, 1)) g.discard(c.player, 1); } },
  magic: { kind: 'draw', text: 'カードを1枚引く。', can: (g, c) => g.p[c.player].deck.length > 0 && capLeft(g, c.player, 'ansdraw') > 0, resolve: (g, c) => { aDraw(g, c.player, 1); } },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：カードを1枚引く。(ドローは1ターンに合計3枚まで)', cond: (g, c) => oppAtk(c) && g.p[c.player].deck.length > 0 && capLeft(g, c.player, 'ansdraw') > 0, resolve: (g, c) => { aDraw(g, c.player, 1); } } });

def({ id: 'ansaide', name: '無名の従者', atk: 0, n: {},
  monster: { kind: 'recruit', text: '召喚時：デッキから別名のATK0の答下級1体を場に出す。(同名1ターン1度。補充は1ターンに合計3回まで)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.canSummon(m.owner) && g.deckHas(m.owner, (i) => L0(i) && i.id !== m.def.id) && capLeft(g, m.owner, 'ansrec') > 0 }, opt: true, resolve: (g, c) => { aRecruit(g, c.player, (i) => L0(i) && i.id !== c.def.id); } },
  magic: { kind: 'recruit', text: 'デッキからATK0の答下級1体を場に出す。', can: (g, c) => g.canSummon(c.player) && g.deckHas(c.player, L0) && capLeft(g, c.player, 'ansrec') > 0, resolve: (g, c) => { aRecruit(g, c.player, L0); } },
  trap: { kind: 'recruit', trig: 'attack', text: '相手の攻撃宣言時：デッキからATK0の答下級1体を場に出す。', cond: (g, c) => oppAtk(c) && g.canSummon(c.player) && g.deckHas(c.player, L0) && capLeft(g, c.player, 'ansrec') > 0, resolve: (g, c) => { aRecruit(g, c.player, L0); } } });

def({ id: 'ansguide', name: '次元の案内人', atk: 0, n: {},
  monster: { kind: 'revive', text: '召喚時：自分の墓地のATK0の答下級1体を場に出す。(同名1ターン1度。補充は1ターンに合計3回まで)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.canSummon(m.owner) && hasL0Grave(g, m.owner) && capLeft(g, m.owner, 'ansrec') > 0 }, opt: true, resolve: (g, c) => { aRevive(g, c.player, L0); } },
  magic: { kind: 'revive', text: '自分の墓地のATK0の答下級1体を場に出す。', can: (g, c) => g.canSummon(c.player) && hasL0Grave(g, c.player) && capLeft(g, c.player, 'ansrec') > 0, resolve: (g, c) => { aRevive(g, c.player, L0); } },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の墓地のATK0の答下級1体を場に出す。', cond: (g, c) => c.ev.player === c.player && g.canSummon(c.player) && hasL0Grave(g, c.player) && capLeft(g, c.player, 'ansrec') > 0, resolve: (g, c) => { aRevive(g, c.player, L0); } } });

def({ id: 'anslib', name: '選択の司書', atk: 0, n: {},
  monster: { kind: 'search', text: '召喚時：デッキから別名の答下級1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.deckHas(m.owner, (i) => LOW(i) && i.id !== m.def.id) }, opt: true, resolve: (g, c) => g.search(c.player, (i) => LOW(i) && i.id !== c.def.id) },
  magic: { kind: 'search', text: 'デッキから答下級1枚を手札に加える。', can: (g, c) => hasLowDeck(g, c.player), resolve: (g, c) => g.search(c.player, LOW) },
  trap: { kind: 'search', trig: 'activate', text: '相手が呪文を発動したとき：デッキから答下級1枚を手札に加える。', cond: (g, c) => c.link.kind === 'magic' && hasLowDeck(g, c.player), resolve: (g, c) => g.search(c.player, LOW) } });

def({ id: 'ansrepair', name: '異界の修復師', atk: 0, n: {},
  monster: { kind: 'revive', text: '召喚時：自分の墓地の答下級1枚を手札に加える。(同名1ターン1度。回収は1ターンに合計3回まで)', hint: 'card', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && hasLowGrave(g, m.owner) && capLeft(g, m.owner, 'ansrec') > 0 }, opt: true, target: (g, c) => graveOf(g, c.player, LOW), resolve: (g, c) => { aSalvage(g, c.player, c.target); } },
  magic: { kind: 'revive', text: '自分の墓地の答下級1枚を手札に加える。', hint: 'card', can: (g, c) => hasLowGrave(g, c.player) && capLeft(g, c.player, 'ansrec') > 0, target: (g, c) => graveOf(g, c.player, LOW), resolve: (g, c) => { aSalvage(g, c.player, c.target); } },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の墓地の答下級1枚を手札に加える。', cond: (g, c) => c.ev.player === c.player && hasLowGrave(g, c.player) && capLeft(g, c.player, 'ansrec') > 0, resolve: (g, c) => { const t = g.pick(c.player, 'card', '回収する札を選択', graveOf(g, c.player, LOW)); if (t) aSalvage(g, c.player, t); } } });

def({ id: 'ansprophet', name: '分岐の預言者', atk: 0, n: {},
  monster: { kind: 'draw', text: '自分が合成召喚したとき：カードを1枚引く。(同名1ターン1度。ドローは1ターンに合計3枚まで)', on: { SUMMON: (g, m, ev) => ev.player === m.owner && ev.from === 'extra' && ev.mon !== m && g.p[m.owner].deck.length > 0 && capLeft(g, m.owner, 'ansdraw') > 0 }, opt: true, resolve: (g, c) => { aDraw(g, c.player, 1); } },
  magic: { kind: 'buff', text: '自分の場の答モンスター全てのATKをこのターン+50する。', can: (g, c) => own(g, c).some((m) => m.def.answer), resolve: (g, c) => { for (const m of own(g, c)) if (m.def.answer) g.addMod(m, 50, false); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -100, false) } });

def({ id: 'ansguard', name: '無力な守護者', atk: 50, n: {},
  monster: { kind: 'static', text: '召喚時：自分の場の答モンスター1体に、効果で破壊されない耐性を1回与える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.p[m.owner].field.some((x) => x.def.answer && !(x.guard > 0)) }, opt: true, resolve: (g, c) => { const l = own(g, c).filter((x) => x.def.answer && !(x.guard > 0)); const t = l.length ? g.pick(c.player, 'guard', '耐性を与える対象を選択', l, { def: c.def, k: 'M' }) : null; if (t) t.guard = (t.guard || 0) + 1; } },
  magic: { kind: 'heal', text: '自分のHPを200回復する。', resolve: (g, c) => g.heal(c.player, 200) },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: (g, c) => oppAtk(c), resolve: (g, c) => { c.ev.negated = true; } } });

def({ id: 'ansrecord', name: '終末の記録者', atk: 0, n: {},
  monster: { kind: 'heal', text: '召喚時：自分の山札が8枚以下なら、自分のHPを200回復する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.p[m.owner].deck.length <= 8 }, opt: true, resolve: (g, c) => g.heal(c.player, 200) },
  magic: { kind: 'draw', text: '自分の山札が10枚以下なら、カードを1枚引き、HPを100回復する。', can: (g, c) => g.p[c.player].deck.length > 0 && g.p[c.player].deck.length <= 10, resolve: (g, c) => { aDraw(g, c.player, 1); g.heal(c.player, 100); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：自分の山札が10枚以下なら、その攻撃を無効にする。', cond: (g, c) => oppAtk(c) && g.p[c.player].deck.length <= 10, resolve: (g, c) => { c.ev.negated = true; } } });

/* ===== エクストラ: 専門家10種 (合成召喚。条件が合うときだけ強い) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '答', answer: true, magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (n, o) => Object.assign({ theme: '答', n, once: true, noReuse: true, atkCap: 400, exclusive: true, cap: 10 }, o || {});
const foeBig = (g, p, min) => g.p[1 - p].field.filter((m) => g.atk(m) >= min);

xdef({ id: 'xanhunt', name: '竜狩りの専門家', atk: 150, extra: X(2), n: { min: 300, down: 200, bon: 150 },
  monster: { selfBonus: (g, m) => (g.p[1 - m.owner].field.some((x) => g.atk(x) >= 300) ? m.def.n.bon : 0), kind: 'debuff', hint: 'debuff', text: '【合成: 答下級2体】合成召喚時：相手の場にATK300以上のモンスターがいるなら、その1体のATKを永続-200する。\n【条件成立中】相手の場にATK300以上のモンスターがいる間、このカードのATK+150。',
    on: { SUMMON: (g, m, ev) => fuseSummon(g, m, ev) }, target: (g, c) => foeBig(g, c.player, c.def.n.min), resolve: (g, c) => { g.stat('hunt', c.player); g.addMod(c.target, -c.def.n.down, true); } } });

xdef({ id: 'xanspell', name: '呪文解析の専門家', atk: 100, extra: X(2), n: { bon: 100 },
  monster: { selfBonus: (g, m) => (g.p[1 - m.owner].grave.filter((i) => i.lastUse === 'magic').length >= 3 ? m.def.n.bon : 0), kind: 'static', text: '【合成: 答下級2体】相手がこのターンに2枚目以降の呪文を発動したとき：その呪文を無効にする。(1ターンに1回)\n【条件成立中】相手の墓地に呪文として使われたカードが3枚以上ある間、このカードのATK+100。',
    guardSpell: (g, m, link, n) => { if (link.kind !== 'magic' || n < 2 || g.limitUsed(m.owner, 'anspell') >= 1) return false; g.limitInc(m.owner, 'anspell'); g.stat('anspell', m.owner); return true; } } });

xdef({ id: 'xangrave', name: '墓地封鎖の専門家', atk: 100, extra: X(2), n: { min: 10, bon: 100 },
  monster: { selfBonus: (g, m) => (g.p[1 - m.owner].grave.length >= m.def.n.min ? m.def.n.bon : 0), kind: 'static', text: '【合成: 答下級2体】合成召喚時：相手の墓地が10枚以上なら、相手は次の自分のターンの終わりまで、墓地のカードを回収・蘇生できない。\n【条件成立中】相手の墓地が10枚以上ある間、このカードのATK+100。',
    on: { SUMMON: (g, m, ev) => fuseSummon(g, m, ev) && g.p[1 - m.owner].grave.length >= m.def.n.min }, resolve: (g, c) => { g.stat('grave', c.player); g.p[1 - c.player].sealUntil = g.turn + 1; } } });

xdef({ id: 'xantrap', name: '罠解除の専門家', atk: 100, extra: X(2), n: { min: 3, max: 2, bon: 100 },
  monster: { selfBonus: (g, m) => (g.p[1 - m.owner].traps.length >= m.def.n.min ? m.def.n.bon : 0), kind: 'removal', text: '【合成: 答下級2体】合成召喚時：相手の伏せ仕掛けが3枚以上なら、そのうち最大2枚(ランダム)を墓地へ送る。\n【条件成立中】相手の伏せ仕掛けが3枚以上ある間、このカードのATK+100。',
    on: { SUMMON: (g, m, ev) => fuseSummon(g, m, ev) && g.p[1 - m.owner].traps.length >= m.def.n.min }, resolve: (g, c) => { const P = g.p[1 - c.player]; for (let k = 0; k < c.def.n.max && P.traps.length; k++) { g.infoN++; const t = P.traps[Math.floor(g.rng() * P.traps.length)]; g.move(t.inst, 'grave'); g.stat('trapOut', c.player); } } } });

xdef({ id: 'xanswarm', name: '群体討伐の専門家', atk: 150, extra: X(2), n: { min: 4, down: 100, bon: 100 },
  monster: { selfBonus: (g, m) => (g.p[1 - m.owner].field.length >= m.def.n.min ? m.def.n.bon : 0), kind: 'debuff', text: '【合成: 答下級2体】合成召喚時：相手の場にモンスターが4体以上いるなら、相手のモンスター全てのATKを永続-100する。\n【条件成立中】相手の場にモンスターが4体以上いる間、このカードのATK+100。',
    on: { SUMMON: (g, m, ev) => fuseSummon(g, m, ev) && g.p[1 - m.owner].field.length >= m.def.n.min }, resolve: (g, c) => { g.stat('swarm', c.player); for (const t of foe(g, c).slice()) if (!g.immune(t)) g.addMod(t, -c.def.n.down, true); } } });

xdef({ id: 'xanbio', name: '生態解析の専門家', atk: 100, extra: X(2), n: { bon: 100 },
  monster: { selfBonus: (g, m) => (g.p[m.owner].field.some((x) => x.mods.some((y) => y.amt < 0)) || g.p[1 - m.owner].field.some((x) => /debuff|drain/.test(x.def.monster.kind)) ? m.def.n.bon : 0), kind: 'static', text: '【合成: 答下級2体】相手の効果で自分のモンスターのATKが下がるとき：その低下を無効にする。(1ターンに1回)\n【条件成立中】自分のモンスターのATKが下がっているか、相手に弱体化を持つモンスターがいる間、このカードのATK+100。',
    guardMod: (g, m, target, amt) => { if (g.limitUsed(m.owner, 'anbio') >= 1) return false; g.limitInc(m.owner, 'anbio'); g.stat('anbio', m.owner); return true; } } });

xdef({ id: 'xanmech', name: '機構停止の専門家', atk: 100, extra: X(2), n: { cut: 200, bon: 100 },
  monster: { selfBonus: (g, m) => (g.p[1 - m.owner].field.some((x) => x.def.theme === '電' || x.def.theme === '形' || x.def.theme === '寄') ? m.def.n.bon : 0), kind: 'static', text: '【合成: 答下級2体】相手のカード効果で自分のHPにダメージを受けるとき：そのダメージを最大200軽減する。(1ターンに1回)\n【条件成立中】相手の場にAI・人形・捕食植物のモンスターがいる間、このカードのATK+100。',
    guardBurn: (g, m, amt) => { if (amt <= 0 || g.limitUsed(m.owner, 'anmech') >= 1) return amt; g.limitInc(m.owner, 'anmech'); g.stat('anmech', m.owner, Math.min(amt, m.def.n.cut)); return Math.max(0, amt - m.def.n.cut); } } });

xdef({ id: 'xansurvey', name: '特殊召喚の監察官', atk: 150, extra: X(2), n: { down: 150, bon: 100 },
  monster: { selfBonus: (g, m) => (g.p[1 - m.owner].field.some((x) => x.def.extra) ? m.def.n.bon : 0), kind: 'debuff', text: '【合成: 答下級2体】相手がこのターンに2回目以降の特殊召喚をしたとき：そのモンスターのATKを永続-150する。(1ターンに1回)\n【条件成立中】相手の場に合成召喚されたモンスターがいる間、このカードのATK+100。',
    on: { SUMMON: (g, m, ev) => ev.player !== m.owner && ev.how !== 'normal' && (ev.sp || 0) >= 2 && ev.mon.onField && !g.immune(ev.mon) }, opt: true, resolve: (g, c) => { g.stat('survey', c.player); g.addMod(c.ev.mon, -c.def.n.down, true); } } });

xdef({ id: 'xanmed', name: '救命医療の専門家', atk: 100, extra: X(2), n: { hp: 300, heal: 300, bon: 150 },
  monster: { selfBonus: (g, m) => (g.p[m.owner].hp <= m.def.n.hp ? m.def.n.bon : 0), kind: 'heal', text: '【合成: 答下級2体】合成召喚時：自分のHPが300以下なら、HPを300回復する。\n【条件成立中】自分のHPが300以下の間、このカードのATK+150。',
    on: { SUMMON: (g, m, ev) => fuseSummon(g, m, ev) && g.p[m.owner].hp <= m.def.n.hp }, resolve: (g, c) => { g.stat('med', c.player); g.heal(c.player, c.def.n.heal); } } });

xdef({ id: 'xanrec', name: '最終記録の専門家', atk: 100, extra: X(2), n: { deck: 3, k: 2, bon: 100 },
  monster: { selfBonus: (g, m) => (g.p[m.owner].deck.length <= m.def.n.deck ? m.def.n.bon : 0), kind: 'revive', text: '【合成: 答下級2体】合成召喚時：自分の山札が3枚以下なら、自分の墓地の答下級を最大2枚、山札の下に戻す。\n【条件成立中】自分の山札が3枚以下の間、このカードのATK+100。',
    on: { SUMMON: (g, m, ev) => fuseSummon(g, m, ev) && g.p[m.owner].deck.length <= m.def.n.deck && hasLowGrave(g, m.owner) },
    resolve: (g, c) => { for (let k = 0; k < c.def.n.k; k++) { const l = graveOf(g, c.player, LOW); if (!l.length) break; const t = g.pick(c.player, 'card', '山札に戻す札を選択', l); if (!t) break; g.move(t, 'deck'); g.stat('rec', c.player); } } } });

W3.ANSWER_DEFS = raw; W3.ANSWER_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.ANSWER_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
