/* 傀儡支配テーマ (v1.8): 8枚 + 複製トークン1種。元の定義には手を入れない(opts.puppet)。
 * コンセプト: 自分の召喚体は弱い。相手の強い召喚(機竜・神竜など)が出てから、その力を借りて戦うコントロール。
 * 新効果(エンジン側 engine.js の control / releaseCtrl / forcedBattle と、atk の bmod):
 *  一時支配 temporary_control : 相手の召喚(基本は現在ATK250以上)を、今ターンの終わりまで自分の場で使う。
 *      - 同時に支配できるのは1体まで。持ち主は変わらない(破壊されたら持ち主の墓地へ)。ターン終了時に持ち主の場へ戻り、満杯なら持ち主の手札へ戻る。
 *      - 支配中の召喚体の効果は働かない(ATKと攻撃だけ使える)。合成・神降臨・コストの素材にはできない。
 *      - 支配中の召喚体は、確実に倒せる(ATKが上の)相手にしか攻撃できない。ダイレクトアタックは可。
 *      - 効果への耐性(効果で破壊されない・効果を受けない)を持つ召喚体は支配できない。耐性(guard)は1回分が消えて失敗する。
 *  ATK模倣 atk_copy   : 相手の最大ATKを参照して、自分の召喚体のATKをそのターンだけ同じ値にする(上限あり)。能力はコピーしない。
 *  ATK吸収 atk_drain  : 相手の召喚体のATKを下げ(そのターンだけ)、同じ量を自分の召喚に移す。相手を0未満にはしない。
 *  同士討ち forced_battle : 相手の召喚体2体を戦わせる(1ターンに1回)。ATKの低い方(同値なら両方)が破壊される。プレイヤーへのダメージなし。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const selfSummon = (g, m, ev) => ev.mon === m;
const maxFoeAtk = (g, c) => foe(g, c).reduce((a, m) => Math.max(a, g.atk(m)), 0);
const raw = []; const def = (o) => raw.push(o);
const noop = () => {};
// 支配できる相手(ATK下限つき)
const ctl = (k) => (g, c) => foe(g, c).filter((m) => g.canControl(c.player, m, c.def.n[k]));   // k: 下限ATKを入れた n のキー(調整しやすいよう数値は n に置く)
const ctlRes = (noAtk, k) => (g, c) => g.control(c.player, c.target, { noAtk, minAtk: c.def.n[k] });
const weakOk = (g, m, min) => m.onField && g.atk(m) >= min && !g.immune(m);
const big = (g, c, k) => foe(g, c).filter((m) => weakOk(g, m, c.def.n[k]));
const setAtk = (g, m, v, cap) => { const to = Math.min(cap, v), d = to - g.atk(m); if (d > 0) { g.addMod(m, d, false); g.stat('copyAtk', m.owner, d); } return Math.max(0, d); };   // ATK模倣: そのターンだけ。上がった分だけ数える
const room = (g, p) => g.canSummon(p);
const makeClone = (g, p, atk) => {   // 複製(固有能力なし・素材にできない・場を離れたら消滅)
  if (!room(g, p) || atk <= 0) return null; const inst = g.mk('pclone', p); const m = g.summon(p, inst, 'special'); if (!m) return null; g.addMod(m, atk, true); g.stat('clone', p); g.stat('cloneAtk', p, atk); return m;
};

def({ id: 'ptmaster', name: '傀儡の糸使い', theme: '傀', atk: 0, n: { m: 250, s: 300, t: 250 },
  monster: { kind: 'control', hint: 'control', ctl: { key: 'm', noAtk: false }, text: '召喚時：相手のATK250以上の召喚体1体を、このターンの終わりまで支配する。',
    on: { SUMMON: selfSummon }, target: ctl('m'), resolve: ctlRes(false, 'm') },
  magic: { kind: 'control', hint: 'control', ctl: { key: 's', noAtk: true }, text: '相手のATK300以上の召喚体1体を、このターンの終わりまで支配する。奪った召喚体は攻撃できない。',
    target: ctl('s'), resolve: ctlRes(true, 's') },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手のATK250以上の召喚体が攻撃したとき：その攻撃を無効にし、次の自分のターンの間、その召喚体を支配する。',
    cond: (g, c) => oppAtk(c) && c.ev.attacker.onField && g.atk(c.ev.attacker) >= c.def.n.t && !g.immune(c.ev.attacker),
    resolve: (g, c) => { c.ev.negated = true; const P = g.p[c.player]; (P.pend || (P.pend = [])).push({ mon: c.ev.attacker }); g.stat('ctlPend', c.player); } } });

def({ id: 'mirrorwitch', name: '鏡界の魔女', theme: '傀', atk: 50, n: { cap: 300, tcap: 300 },
  monster: { kind: 'copyatk', text: '召喚時：相手の最も高いATKを参照し、このターンの間、このカードのATKを同じ値にする。(最大300)',
    on: { SUMMON: selfSummon }, resolve: (g, c) => { setAtk(g, c.mon, maxFoeAtk(g, c), c.def.n.cap); } },
  magic: { kind: 'copyatk', hint: 'copyTo', text: '自分の召喚体1体のATKを、このターンの間、相手の最大ATKと同じ値にする。(最大300)',
    target: (g, c) => own(g, c).filter((m) => maxFoeAtk(g, c) > g.atk(m)), resolve: (g, c) => { setAtk(g, c.target, maxFoeAtk(g, c), c.def.n.cap); } },
  trap: { kind: 'buff', trig: 'attack', text: '相手の攻撃宣言時：攻撃対象の自分の召喚体のATKを、その戦闘の間だけ、攻撃してきた召喚と同じ値にする。',
    cond: (g, c) => oppAtk(c) && c.ev.target && c.ev.target.onField && c.ev.target.owner === c.player && c.ev.attacker.onField && g.atk(c.ev.attacker) > g.atk(c.ev.target),
    resolve: (g, c) => { const t = c.ev.target; t.bmod = (t.bmod || 0) + (g.atk(c.ev.attacker) - g.atk(t)); g.stat('copyAtk', c.player, 1); } } });

def({ id: 'soulpuppet', name: '魂喰いの人形', theme: '傀', atk: 50, n: { drain: 100, dmin: 200, down: 150, smin: 250, bd: 100 },
  monster: { kind: 'drain', hint: 'drain', text: '召喚時：相手のATK200以上の召喚体1体からATK100を吸収する。(このターンの間)',
    on: { SUMMON: selfSummon }, target: (g, c) => big(g, c, 'dmin'),
    resolve: (g, c) => { const d = Math.min(c.def.n.drain, g.atk(c.target)); if (d <= 0) return; g.addMod(c.target, -d, false); g.addMod(c.mon, d, false); g.stat('drain', c.player, d); } },
  magic: { kind: 'debuff', hint: 'debuff', text: '相手のATK250以上の召喚体1体のATKを、このターンの間、150下げる。',
    target: (g, c) => big(g, c, 'smin'), resolve: (g, c) => { g.addMod(c.target, -Math.min(c.def.n.down, g.atk(c.target)), false); } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKを100下げ、攻撃対象の自分の召喚体のATKを100上げる。(その戦闘の間だけ)',
    cond: (g, c) => oppAtk(c) && c.ev.target && c.ev.target.onField && c.ev.target.owner === c.player && c.ev.attacker.onField,
    resolve: (g, c) => { const a = c.ev.attacker, t = c.ev.target, d = Math.min(c.def.n.bd, g.atk(a)); a.bmod = (a.bmod || 0) - d; t.bmod = (t.bmod || 0) + c.def.n.bd; g.stat('drain', c.player, d); } } });

def({ id: 'jester', name: '操心の道化師', theme: '傀', atk: 100, n: { s: 250 },
  monster: { kind: 'forced', limKey: 'forced', hint: 'forcedA', text: '召喚時：相手の召喚体が2体以上いるなら、そのうち2体を選んで同士討ちさせる。(1ターンに1回)',
    on: { SUMMON: selfSummon }, target: (g, c) => (foe(g, c).length >= 2 && g.limitUsed(c.player, 'forced') < 1 ? foe(g, c) : []),
    resolve: (g, c) => { const A = c.target; const rest = foe(g, c).filter((m) => m !== A); if (!A.onField || !rest.length) return; const B = g.pick(c.player, 'forcedB', '同士討ち: 戦わせる相手の召喚体を選択', rest, { def: c.def, k: 'M', a: A }); g.forcedBattle(c.player, A, B); } },
  magic: { kind: 'freeze', hint: 'debuff', text: '相手のATK250以上の召喚体1体を、次の相手のターンの間、攻撃できなくする。',
    target: (g, c) => big(g, c, 's').filter((m) => m.frozenUntil < g.turn + 1), resolve: (g, c) => g.freeze(c.target) },
  trap: { kind: 'redirect', trig: 'attack', text: '相手の攻撃宣言時：相手に別の召喚体がいるなら、攻撃の対象をその召喚体に変更する。(同士討ち・プレイヤーにダメージなし)',
    cond: (g, c) => oppAtk(c) && c.ev.attacker.onField && g.p[1 - c.player].field.length >= 2,
    resolve: (g, c) => { const A = c.ev.attacker; const rest = g.p[1 - c.player].field.filter((m) => m !== A); if (!rest.length) return; c.ev.redirect = g.pick(c.player, 'forcedB', '攻撃の新しい対象を選択', rest, { def: c.def, k: 'T', a: A }); g.stat('redirect', c.player); } } });

def({ id: 'pactdemon', name: '契約の悪魔', theme: '傀', atk: 50, n: { m: 300, s: 250, hp: 100, tr: 300, down: 100 },
  monster: { kind: 'control', hint: 'control', ctl: { key: 'm', noAtk: true }, text: '召喚時：相手のATK300以上の召喚体1体を、このターンの終わりまで支配する。奪った召喚体は攻撃できない。',
    on: { SUMMON: selfSummon }, target: ctl('m'), resolve: ctlRes(true, 'm') },
  magic: { kind: 'control', hint: 'control', ctl: { key: 's', noAtk: false, hp: 100 }, text: '相手のATK250以上の召喚体1体を、このターンの終わりまで支配する。使用後、自分は100ダメージを受ける。',
    target: ctl('s'), resolve: (g, c) => { if (g.control(c.player, c.target, { noAtk: false, minAtk: c.def.n.s })) g.burn(c.player, c.def.n.hp); } },
  trap: { kind: 'debuff', trig: 'summon', text: '相手がATK300以上の召喚体を出したとき：その召喚体のATKを永続-100する。',
    cond: (g, c) => oppAtk(c) && c.ev.mon.onField && g.atk(c.ev.mon) >= c.def.n.tr && !g.immune(c.ev.mon), resolve: (g, c) => g.addMod(c.ev.mon, -c.def.n.down, true) } });

def({ id: 'bindpriest', name: '呪縛の司祭', theme: '傀', atk: 0, n: { m: 250, s: 250, down: 100, t: 250 },
  monster: { kind: 'freeze', hint: 'debuff', text: '召喚時：相手のATK250以上の召喚体1体を、次の相手のターンの間、攻撃できなくする。',
    on: { SUMMON: selfSummon }, target: (g, c) => big(g, c, 'm').filter((m) => m.frozenUntil < g.turn + 1), resolve: (g, c) => g.freeze(c.target) },
  magic: { kind: 'debuff', hint: 'debuff', text: '相手のATK250以上の召喚体1体のATKを、このターンの間、100下げる。',
    target: (g, c) => big(g, c, 's'), resolve: (g, c) => g.addMod(c.target, -Math.min(c.def.n.down, g.atk(c.target)), false) },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手のATK250以上の召喚体が攻撃したとき：その攻撃を無効にする。',
    cond: (g, c) => oppAtk(c) && c.ev.attacker.onField && g.atk(c.ev.attacker) >= c.def.n.t, resolve: (g, c) => { c.ev.negated = true; } } });

def({ id: 'cloner', name: '影の複製師', theme: '傀', atk: 50, n: { m: 250, cap: 250, tcap: 300, tclone: 100, t: 300 },
  monster: { kind: 'clone', hint: 'copy', text: '召喚時：相手のATK250以上の召喚体1体を選び、その基本ATK(最大250)の複製を1体出す。複製は能力を持たず、合成や神降臨などの素材にできず、場を離れると消える。',
    on: { SUMMON: selfSummon }, target: (g, c) => (room(g, c.player) ? foe(g, c).filter((m) => g.atk(m) >= c.def.n.m) : []),
    resolve: (g, c) => { makeClone(g, c.player, Math.min(c.def.n.cap, c.target.def.atk)); } },
  magic: { kind: 'copyatk', hint: 'copyTo', text: '自分の召喚体1体のATKを、このターンの間、相手の最大ATKと同じ値にする。(最大300)',
    target: (g, c) => own(g, c).filter((m) => maxFoeAtk(g, c) > g.atk(m)), resolve: (g, c) => { setAtk(g, c.target, maxFoeAtk(g, c), c.def.n.tcap); } },
  trap: { kind: 'clone', trig: 'summon', text: '相手がATK300以上の召喚体を出したとき：ATK100の複製を自分の場に1体出す。(能力なし・素材にできない・場を離れると消える)',
    cond: (g, c) => oppAtk(c) && c.ev.mon.onField && g.atk(c.ev.mon) >= c.def.n.t && room(g, c.player), resolve: (g, c) => { makeClone(g, c.player, c.def.n.tclone); } } });

def({ id: 'puppetqueen', name: '傀儡の女王', theme: '傀', atk: 100, n: { up: 50, cap: 400, s: 250, tr: 300, down: 150 },
  monster: { kind: 'buff', hint: 'buff', text: '召喚時：自分が支配している相手の召喚体のATKを、このターンの間、50上げる。(最大400)',
    on: { SUMMON: selfSummon }, target: (g, c) => (g.ctrlMon(c.player) ? [g.ctrlMon(c.player)] : []),
    resolve: (g, c) => { const m = c.target; const d = Math.min(c.def.n.up, Math.max(0, c.def.n.cap - g.atk(m))); if (d > 0) { g.addMod(m, d, false); g.stat('queenUp', c.player, d); } } },
  magic: { kind: 'control', hint: 'control', ctl: { key: 's', noAtk: true }, text: '相手のATK250以上の召喚体1体を、このターンの終わりまで支配する。奪った召喚体は攻撃できない。',
    target: ctl('s'), resolve: ctlRes(true, 's') },
  trap: { kind: 'debuff', trig: 'summon', text: '相手がATK300以上の召喚体を出したとき：その召喚体のATKを永続-150する。',
    cond: (g, c) => oppAtk(c) && c.ev.mon.onField && g.atk(c.ev.mon) >= c.def.n.tr && !g.immune(c.ev.mon), resolve: (g, c) => g.addMod(c.ev.mon, -c.def.n.down, true) } });

// 複製トークン(デッキには入らない)
def({ id: 'pclone', name: '傀儡の複製', theme: '傀', atk: 0, token: true, n: {},
  monster: { kind: 'none', text: '複製。固有の能力はなく、合成や神降臨などの素材にできない。場を離れると消える。' },
  magic: { kind: 'util', text: '(使えない)', resolve: noop },
  trap: { kind: 'x', trig: 'attack', text: '(使えない)', cond: () => false, resolve: noop } });

W3.PUPPET_DEFS = raw; W3.PUPPET_IDS = raw.filter((d) => !d.token).map((d) => d.id);
})();
