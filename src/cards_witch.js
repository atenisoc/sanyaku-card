/* 魔女テーマ (v1.9): 魔女(呪文駆使型)8枚。元の定義には手を入れない(opts.witch)。
 * コンセプト: 呪文を連続で使うほど強い。場の魔女が「このターン2枚目/3枚目の呪文」に反応して、ドロー・回収・凍結・ダメージを連鎖させる。
 * 呪文連鎖(spell_chain)の実装: エンジンの P.magics(手札から呪文として発動した枚数・ターン開始でリセット)と MAGIC イベント {n, field}(既存・v1.5)を使う。
 *   - 手札から「魔法として発動」した呪文だけが数えられる(効果で呪文をコピーする copyMagic・誘発効果の追加処理は数えない)。
 *   - 反応する魔女は、呪文を発動した時点で場にいた個体だけ(その呪文の解決で出てきた個体は反応しない)。
 *   - 「n枚目で1ターンに1回」は monster.opt(同名1ターン1度)、「呪文のたび」の系統は limitUsed/limitInc で1ターンの上限を持たせる。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const isW = (i) => i.def.theme === '女';
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const mine = (m, ev) => ev.player === m.owner && ev.field.includes(m.uid);   // 自分の呪文で、発動時点で場にいた魔女
const nth = (k) => (g, m, ev) => mine(m, ev) && ev.n === k;
const witches = (g, p) => g.p[p].field.filter((m) => m.def.theme === '女').length;
const SALV_CAP = 2;   // 魔女の回収は、1ターンに合計2枚まで(同じ呪文を使い回して無限に回るのを防ぐ)
const salvOk = (g, p) => g.limitUsed(p, 'wsalv') < SALV_CAP;
const wsalv = (g, p, inst) => { if (!salvOk(g, p) || !g.salvageInst(p, inst)) return false; g.limitInc(p, 'wsalv'); return true; };
const loot = (g, p) => { g.draw(p, 1); g.discard(p, 1); };
const raw = []; const def = (o) => raw.push(o);

def({ id: 'wshion', name: '紫苑の魔女', theme: '女', atk: 100, n: { d: 1, td: 1 },
  monster: { kind: 'draw', witch2: true, text: '連鎖：自分がこのターン2枚目の呪文を使ったとき、カードを1枚引く。(1ターンに1度)', on: { MAGIC: nth(2) }, opt: true, resolve: (g, c) => { g.draw(c.player, c.def.n.d); g.stat('wDraw', c.player, c.def.n.d); } },
  magic: { kind: 'draw', text: 'カードを1枚引く。', resolve: (g, c) => { g.draw(c.player, 1); g.stat('wDraw', c.player, 1); } },
  trap: { kind: 'draw', trig: 'activate', text: '相手が魔法を発動したとき：カードを1枚引く。', cond: (g, c) => c.link.kind === 'magic', resolve: (g, c) => { g.draw(c.player, c.def.n.td); g.stat('wDraw', c.player, c.def.n.td); } } });

def({ id: 'wguren', name: '紅蓮の魔女', theme: '女', atk: 150, n: { dmg: 50, cap: 2, sdmg: 100, s3: 100, tdmg: 200 },
  monster: { kind: 'burn', witchAll: true, text: '自分が呪文を使うたび、相手に50ダメージ。(1ターンに100まで)', on: { MAGIC: (g, m, ev) => mine(m, ev) && g.limitUsed(m.owner, 'wguren') < m.def.n.cap },
    resolve: (g, c) => { if (g.limitUsed(c.player, 'wguren') >= c.def.n.cap) return; g.limitInc(c.player, 'wguren'); g.stat('wBurn', c.player, c.def.n.dmg); g.burn(1 - c.player, c.def.n.dmg); } },
  magic: { kind: 'burn', text: '相手に100ダメージ。このターン3枚目の呪文なら、さらに100ダメージ。', resolve: (g, c) => { let d = c.def.n.sdmg; if (g.p[c.player].magics === 3) { d += c.def.n.s3; g.stat('w3rd', c.player); } g.stat('wBurn', c.player, d); g.burn(1 - c.player, d); } },
  trap: { kind: 'burn', trig: 'attack', text: '相手の攻撃宣言時：相手に200ダメージ。', cond: (g, c) => oppAtk(c), resolve: (g, c) => { g.stat('wBurn', c.player, c.def.n.tdmg); g.burn(1 - c.player, c.def.n.tdmg); } } });

def({ id: 'wfrost', name: '氷晶の魔女', theme: '女', atk: 100, n: { down: 100 },
  monster: { kind: 'freeze', hint: 'debuff', text: '連鎖：自分がこのターン2枚目の呪文を使ったとき、相手の召喚体1体を凍結する。(1ターンに1度)', on: { MAGIC: nth(2) }, opt: true,
    target: (g, c) => foe(g, c).filter((m) => m.frozenUntil < g.turn + 1), resolve: (g, c) => { g.freeze(c.target); g.stat('wFreeze', c.player); } },
  magic: { kind: 'debuff', hint: 'debuff', text: '相手の召喚体1体のATKを永続-100する。', target: (g, c) => foe(g, c).filter((m) => g.atk(m) > 0), resolve: (g, c) => g.addMod(c.target, -c.def.n.down, true) },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: (g, c) => oppAtk(c), resolve: (g, c) => { c.ev.negated = true; } } });

def({ id: 'wherb', name: '翠薬の魔女', theme: '女', atk: 50, n: { heal: 200 },
  monster: { kind: 'revive', hint: 'card', text: '連鎖：自分がこのターン2枚目の呪文を使ったとき、墓地から魔女のカード1枚を手札に加える。(1ターンに1度)', on: { MAGIC: nth(2) }, opt: true,
    target: (g, c) => (salvOk(g, c.player) ? graveOf(g, c.player, isW) : []), resolve: (g, c) => { if (wsalv(g, c.player, c.target)) g.stat('wSalv', c.player); } },
  magic: { kind: 'heal', text: '自分のHPを200回復する。', resolve: (g, c) => g.heal(c.player, c.def.n.heal) },
  trap: { kind: 'draw', trig: 'destroyed', text: '自分の召喚体が破壊されたとき：カードを1枚引く。', cond: (g, c) => c.ev.mon.owner === c.player, resolve: (g, c) => { g.draw(c.player, 1); g.stat('wDraw', c.player, 1); } } });

def({ id: 'wmoon', name: '月影の魔女', theme: '女', atk: 100, n: { step: 50, cap: 150, down: 100 },
  monster: { kind: 'static', statKey: 'wmoon', text: '自分のターン中、このターンに使った呪文1枚につきこのカードのATK+50。(最大+150・ターン終了で元に戻る)',
    selfBonus: (g, m) => (g.active === m.owner ? Math.min(m.def.n.cap, m.def.n.step * g.p[m.owner].magics) : 0) },
  magic: { kind: 'search', hint: 'card', text: 'デッキから魔女のカード1枚を手札に加える。', can: (g, c) => g.deckHas(c.player, isW), resolve: (g, c) => { if (g.search(c.player, isW)) g.stat('wSearch', c.player); } },
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：その召喚体のATKを永続-100する。', cond: (g, c) => oppAtk(c) && c.ev.mon.onField && !g.immune(c.ev.mon), resolve: (g, c) => g.addMod(c.ev.mon, -c.def.n.down, true) } });

def({ id: 'wcat', name: '黒猫の使い魔', theme: '女', atk: 50, n: { maxAtk: 100 },
  monster: { kind: 'search', hint: 'card', text: '召喚時：デッキからATK100以下の魔女のカード1枚を手札に加える。', on: { SUMMON: (g, m, ev) => ev.mon === m },
    target: (g, c) => g.deckCands(c.player, (i) => isW(i) && i.def.atk <= c.def.n.maxAtk), resolve: (g, c) => { if (g.search(c.player, (i) => i.id === c.target.id)) g.stat('wSearch', c.player); } },
  magic: { kind: 'draw', text: 'カードを1枚引く。', resolve: (g, c) => { g.draw(c.player, 1); g.stat('wDraw', c.player, 1); } },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：カードを1枚引き、1枚捨てる。', cond: (g, c) => oppAtk(c), resolve: (g, c) => loot(g, c.player) } });

def({ id: 'wraven', name: '夜鴉の使い魔', theme: '女', atk: 50, n: {},
  monster: { kind: 'draw', text: '召喚時：カードを1枚引き、1枚捨てる。', on: { SUMMON: (g, m, ev) => ev.mon === m }, resolve: (g, c) => loot(g, c.player) },
  magic: { kind: 'search', hint: 'card', text: 'デッキから魔女のカード(使い魔を除く)1枚を手札に加える。', can: (g, c) => g.deckHas(c.player, (i) => isW(i) && i.def.atk >= 100),
    resolve: (g, c) => { if (g.search(c.player, (i) => isW(i) && i.def.atk >= 100)) g.stat('wSearch', c.player); } },
  trap: { kind: 'draw', trig: 'activate', text: '相手が魔法を発動したとき：カードを1枚引く。', cond: (g, c) => c.link.kind === 'magic', resolve: (g, c) => { g.draw(c.player, 1); g.stat('wDraw', c.player, 1); } } });

const MODES = { destroy: '相手の召喚体1体を破壊する', burn: '相手に200ダメージを与える', draw: 'カードを2枚引く' };
def({ id: 'wgrand', name: '宵闇の大魔女', theme: '女', atk: 200, n: { burn: 200, draw: 2, rec: 2, need: 2 },
  monster: { kind: 'removal', witch3: true, text: '連鎖：自分がこのターン3枚目の呪文を使ったとき、次から1つ選ぶ。①相手の召喚体1体を破壊 ②相手に200ダメージ ③カードを2枚引く。(1ターンに1度)', on: { MAGIC: nth(3) }, opt: true,
    resolve: (g, c) => {
      const items = []; if (foe(g, c).length) items.push({ key: 'destroy' }); items.push({ key: 'burn' }); if (g.p[c.player].deck.length > 2) items.push({ key: 'draw' });
      for (const it of items) { it.modeLabel = MODES[it.key]; it.toString = () => it.modeLabel; }
      const pk = g.pick(c.player, 'witchMode', '大魔女の効果を選択', items, { def: c.def, k: 'M' }); if (!pk) return; g.stat('w3rd', c.player); g.stat('wGrand', c.player); g.logOn && g.L(`${c.def.name}：${pk.modeLabel}`);
      if (pk.key === 'destroy') { const t = g.pick(c.player, 'kill', '破壊する相手の召喚体を選択', foe(g, c), { def: c.def, k: 'M' }); if (t) g.destroy(t, 'effect'); } else if (pk.key === 'burn') { g.stat('wBurn', c.player, c.def.n.burn); g.burn(1 - c.player, c.def.n.burn); } else { g.draw(c.player, c.def.n.draw); g.stat('wDraw', c.player, c.def.n.draw); } } },
  magic: { kind: 'revive', hint: 'card', text: '自分の墓地から魔女のカードを2枚まで手札に加える。(回収は1ターンに合計2枚まで)', target: (g, c) => (salvOk(g, c.player) ? graveOf(g, c.player, isW) : []),
    resolve: (g, c) => { let n = 0; if (wsalv(g, c.player, c.target)) n++; if (c.def.n.rec >= 2 && salvOk(g, c.player)) { const rest = graveOf(g, c.player, isW); if (rest.length) { const t = g.pick(c.player, 'card', '2枚目に回収するカード', rest, { def: c.def, k: 'S' }); if (wsalv(g, c.player, t)) n++; } } g.stat('wSalv', c.player, n); } },
  trap: { kind: 'negate', trig: 'activate', text: '相手が魔法を発動したとき：自分の場に魔女が2体以上いるなら、その効果を無効にする。', cond: (g, c) => c.link.kind === 'magic' && witches(g, c.player) >= c.def.n.need, resolve: (g, c) => { c.link.negated = true; } } });

/* ---------- v3.20 魔女のエクストラ3種(合成召喚・素材は場の魔女) ----------
 * 弱点の補完: ①決め手不足(魔導女帝) ②大型の相手(裁定者) ③全滅・場の立て直し(魔女王)。数値は「少し弱め」に置いてある。 */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '女', magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (n, o) => Object.assign({ theme: '女', n, once: true, noReuse: true, atkCap: 400, exclusive: false }, o || {});
const fuse = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const EMP_CAP = 2;   // 魔導女帝の「3枚目以降の呪文」の追撃は、1ターンに2回まで
xdef({ id: 'xwempress', name: '連鎖の魔導女帝', atk: 150, extra: X(1), n: { fuse: 100, chain: 50 },
  monster: { kind: 'burn', hint: 'damage', text: '【合成: 魔女1体】合成召喚時：相手に100ダメージ。\n自分がこのターン3枚目以降の呪文を使うたび、相手に50ダメージ。(1ターンに2回まで)',
    on: { SUMMON: (g, m, ev) => fuse(g, m, ev), MAGIC: (g, m, ev) => mine(m, ev) && ev.n >= 3 && g.limitUsed(m.owner, 'wemp') < EMP_CAP },
    resolve: (g, c) => { const ev = c.ev; if (ev && ev.n != null && ev.field) { if (g.limitUsed(c.player, 'wemp') >= EMP_CAP) return; g.limitInc(c.player, 'wemp'); g.stat('wBurn', c.player, c.def.n.chain); g.burn(1 - c.player, c.def.n.chain); } else { g.stat('wBurn', c.player, c.def.n.fuse); g.burn(1 - c.player, c.def.n.fuse); } } } });
xdef({ id: 'xwjudge', name: '氷晶の裁定者', atk: 100, extra: X(1), n: { down: 100 },
  monster: { kind: 'freeze', hint: 'debuff', text: '【合成: 魔女1体】【能力】自分ターンに1回、相手の召喚体1体を凍結し、そのATKを永続-100する。',
    ability: { cost: 0, label: '相手の召喚体1体を凍結し、ATKを永続-100', can: (g, m) => g.p[1 - m.owner].field.some((x) => !g.immune(x)),
      resolve: (g, m) => { const l = g.p[1 - m.owner].field.filter((x) => !g.immune(x)); if (!l.length) return; const t = g.pick(m.owner, 'debuff', '凍結する対象を選択', l, { def: m.def, k: 'M' }); if (!t) return; g.freeze(t); g.addMod(t, -m.def.n.down, true); g.stat('wFreeze', m.owner); } } } });
xdef({ id: 'xwqueen', name: '夜明けの魔女王', atk: 100, extra: X(1), n: {},
  monster: { kind: 'revive', hint: 'card', text: '【合成: 魔女1体】合成召喚時：自分の墓地から魔女のカード1枚を手札に加える。(回収は1ターンに合計2枚まで)',
    on: { SUMMON: (g, m, ev) => fuse(g, m, ev) && salvOk(g, m.owner) && graveOf(g, m.owner, isW).length > 0 },
    resolve: (g, c) => { const l = graveOf(g, c.player, isW); if (!l.length || !salvOk(g, c.player)) return; const t = g.pick(c.player, 'card', '回収する魔女のカードを選択', l, { def: c.def, k: 'S' }); if (t && wsalv(g, c.player, t)) g.stat('wSalv', c.player, 1); } } });

W3.WITCH_DEFS = raw; W3.WITCH_IDS = raw.map((d) => d.id);
})();
