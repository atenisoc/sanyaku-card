/* 伏魔迷城 (v2.3): 仕掛けを大量に伏せ、攻め込んできた相手を迎え撃つテーマ。メインデッキ用10枚 + エクストラ用4枚。
 * 元の定義には手を入れない(opts.maze)。数値の目安は v2.2 のスケール(下級ATKは0〜50、仕掛けが主役、ATK上限は強化込みで350)。
 *
 * 新効果 set_count(伏せ枚数):
 *   - 自分の場の伏せ仕掛けの枚数を数える。発動する仕掛け自身も含める。
 *   - 仕掛けの発動条件(cond)は発動宣言のときに確かめる(そのとき、発動しようとする仕掛けは、まだ伏せ札に含まれる)。
 *     発動後の解決は、宣言時に確定した枚数 c.sc を使う(解決中に伏せ枚数が減っても、成立した条件は変わらない)。
 *   - ATKの動的補正(selfBonus)は、いつでも現在の伏せ枚数で計算し直す。
 *   - 伏せ枚数の上限は、このゲームにはない(手札から伏せる分だけ増える)。そのため「伏せ上限枚数」の条件は4枚にした。
 * 墓地からの再設置(engine.js resetFromGrave): 合成召喚の時だけ。1枚のカードは1試合に1回(inst.rset)。通常の伏せと同じで、次のターンから発動できる。
 * 永続奪取(engine.js control の perm): 絶対支配の魔女の仕掛け。同時に1体まで、持ち主は変わらない。合成・神降臨の素材にはできない。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field, opp = (c) => 1 - c.player;
const oppAtk = (c) => c.ev.player !== c.player;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const MAZE = (i) => i.def.theme === '伏' && !i.def.extra;
const sc = (g, c) => (c.sc != null ? c.sc : g.p[c.player].traps.length);   // 仕掛けの解決では、宣言時に確定した枚数
const scNow = (g, m) => g.p[m.owner].traps.length;                          // ATKの動的補正は、現在の伏せ枚数
const selfSummon = (g, m, ev) => ev.mon === m;
const fuseSummon = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const top = (g, list, n) => list.slice().sort((a, b) => g.atk(b) - g.atk(a)).slice(0, n);
const ENV = (typeof process !== 'undefined' && process.env && process.env.MZ) ? JSON.parse(process.env.MZ) : {};   // 実験用: 例 MZ='{"th":{"exec":3},"step":50}'
const TH = Object.assign({ watch: 2, trapper: 3, exec: 4, seal: 3, puppet: 3, priest: 2, gate: 4, arch: 3, pit: 4, queen: 4 }, ENV.th || {});   // 仕掛けの発動に必要な伏せ枚数(発動する仕掛け自身を含む)
const STEP = ENV.step != null ? ENV.step : 50, SCAP = ENV.scap != null ? ENV.scap : 250;   // 伏せ1枚あたりのATK・上限
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '伏' }, o));

/* 伏せ枚数×50のATK(最大250)。呪文・召喚の効果は弱め、仕掛けが主役 */
const scaleAtk = (cap) => ({ selfBonus: (g, m) => Math.min(cap, scNow(g, m) * STEP) });

def({ id: 'mzwatch', name: '伏魔の監視者', atk: 0, n: { mill: 1 },
  monster: { kind: 'selfmill', text: '召喚時：自分の山札の上から1枚を墓地へ送る。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[m.owner].deck.length > 8 }, opt: true, resolve: (g, c) => { g.mill(c.player, c.def.n.mill); } },
  magic: { kind: 'draw', text: 'カードを1枚引き、手札を1枚捨てる。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); g.discard(c.player, 1); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: `相手の攻撃宣言時：自分の伏せ仕掛けが${TH.watch}枚以上なら、その攻撃を無効にする。`, cond: (g, c) => oppAtk(c) && sc(g, c) >= TH.watch, resolve: (g, c) => { c.ev.negated = true; } } });

def({ id: 'mztrapper', name: '千眼の罠師', atk: 0, n: { cap: SCAP, buff: 100 },
  monster: Object.assign({ kind: 'grow', statKey: 'mzsc', text: `自分の伏せ仕掛け1枚につき、このカードのATK+${STEP}。(最大+${SCAP})` }, scaleAtk(SCAP)),
  magic: { kind: 'buff', text: '自分のモンスター1体のATKをこのターン+100する。', hint: 'buff', target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, c.def.n.buff, false) },
  trap: { kind: 'destroy', trig: 'attack', text: `相手の攻撃宣言時：自分の伏せ仕掛けが${TH.trapper}枚以上なら、攻撃してきたモンスターを破壊する。`, cond: (g, c) => oppAtk(c) && sc(g, c) >= TH.trapper && c.ev.attacker.onField, resolve: (g, c) => { g.destroy(c.ev.attacker, 'effect'); } } });

def({ id: 'mzexec', name: '奈落の執行人', atk: 50, n: { down: 50, tDown: 50, kills: 2 },
  monster: { kind: 'debuff', text: '召喚時：相手のモンスター1体のATKをこのターン-50する。(同名1ターン1度)', hint: 'debuff', on: { SUMMON: selfSummon }, opt: true, target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.down, false) },
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKをこのターン-50する。', hint: 'debuff', target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.tDown, false) },
  trap: { kind: 'destroy', trig: 'attack', text: `相手の攻撃宣言時：自分の伏せ仕掛けが${TH.exec}枚以上なら、相手のATKが低いモンスターから最大2体を破壊する。`, cond: (g, c) => oppAtk(c) && sc(g, c) >= TH.exec && foe(g, c).length > 0,
    resolve: (g, c) => { let k = 0; for (const m of foe(g, c).slice().sort((a, b) => g.atk(a) - g.atk(b)).slice(0, c.def.n.kills)) if (g.destroy(m, 'effect')) k++; g.stat('mzSweep', c.player, k); } } });

def({ id: 'mzseal', name: '封陣の魔女', atk: 0, n: { heal: 50, heal2: 100, down: 100 },
  monster: { kind: 'heal', text: '召喚時：自分のHPを50回復する。(同名1ターン1度)', on: { SUMMON: selfSummon }, opt: true, resolve: (g, c) => g.heal(c.player, c.def.n.heal) },
  magic: { kind: 'heal', text: '自分のHPを100回復する。', resolve: (g, c) => g.heal(c.player, c.def.n.heal2) },
  trap: { kind: 'debuff', trig: 'attack', text: `相手の攻撃宣言時：自分の伏せ仕掛けが${TH.seal}枚以上なら、相手のモンスター全てのATKを永続-100する。`, cond: (g, c) => oppAtk(c) && sc(g, c) >= TH.seal && foe(g, c).length > 0,
    resolve: (g, c) => { for (const m of foe(g, c).slice()) g.addMod(m, -c.def.n.down, true); } } });

def({ id: 'mzpuppet', name: '逆襲の傀儡', atk: 0, n: { cap: SCAP, tDown: 100 },
  monster: Object.assign({ kind: 'grow', statKey: 'mzsc', text: `自分の伏せ仕掛け1枚につき、このカードのATK+${STEP}。(最大+${SCAP})` }, scaleAtk(SCAP)),
  magic: { kind: 'debuff', text: '相手のモンスター1体のATKをこのターン-100する。', hint: 'debuff', target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.tDown, false) },
  trap: { kind: 'bounce', trig: 'attack', text: `相手の攻撃宣言時：自分の伏せ仕掛けが${TH.puppet}枚以上なら、攻撃してきたモンスターを持ち主の手札に戻す。`, cond: (g, c) => oppAtk(c) && sc(g, c) >= TH.puppet && c.ev.attacker.onField, resolve: (g, c) => { g.bounce(c.ev.attacker); } } });

def({ id: 'mzpriest', name: '影縫いの司祭', atk: 0, n: { hand: 3 },
  monster: { kind: 'draw', text: '召喚時：自分の手札が3枚以下なら、カードを1枚引く。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[m.owner].hand.length <= m.def.n.hand && g.p[m.owner].deck.length > 0 }, opt: true, resolve: (g, c) => { g.draw(c.player, 1); } },
  magic: { kind: 'draw', text: 'カードを1枚引く。', resolve: (g, c) => g.draw(c.player, 1) },
  trap: { kind: 'negate', trig: 'activate', text: `相手が呪文を発動したとき：自分の伏せ仕掛けが${TH.priest}枚以上なら、その効果を無効にする。`, cond: (g, c) => c.link.kind === 'magic' && sc(g, c) >= TH.priest, resolve: (g, c) => { c.link.negated = true; } } });

def({ id: 'mzgate', name: '断罪の門番', atk: 50, n: { up: 50, buff: 100, freeze: 3 },
  monster: { kind: 'buff', text: '召喚時：自分のモンスター1体のATKを永続+50する。(同名1ターン1度)', hint: 'buff', on: { SUMMON: selfSummon }, opt: true, target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, c.def.n.up, true) },
  magic: { kind: 'buff', text: '自分のモンスター1体のATKをこのターン+100する。', hint: 'buff', target: (g, c) => own(g, c), resolve: (g, c) => g.addMod(c.target, c.def.n.buff, false) },
  trap: { kind: 'freeze', trig: 'attack', text: `相手の攻撃宣言時：自分の伏せ仕掛けが${TH.gate}枚以上なら、相手のATKが高いモンスターから最大3体を凍結する。(次の相手ターンの終わりまで攻撃できない)`, cond: (g, c) => oppAtk(c) && sc(g, c) >= TH.gate && foe(g, c).length > 0,
    resolve: (g, c) => { for (const m of top(g, foe(g, c), c.def.n.freeze)) g.freeze(m); } } });

def({ id: 'mzarch', name: '黒幕の設計者', atk: 0, n: { cap: SCAP },
  monster: Object.assign({ kind: 'grow', statKey: 'mzsc', text: `自分の伏せ仕掛け1枚につき、このカードのATK+${STEP}。(最大+${SCAP})` }, scaleAtk(SCAP)),
  magic: { kind: 'revive', text: '自分の墓地の伏魔のカード1枚を手札に加える。(1ターンに1度)', hint: 'card', can: (g, c) => g.limitUsed(c.player, 'recycle') < 1,
    target: (g, c) => graveOf(g, c.player, MAZE), resolve: (g, c) => { g.limitInc(c.player, 'recycle'); if (g.salvageInst(c.player, c.target)) g.stat('recycle', c.player); } },
  trap: { kind: 'trap', trig: 'summon', text: `相手の召喚時：自分の伏せ仕掛けが${TH.arch}枚以上なら、デッキから伏魔のカード1枚を仕掛けとして伏せる。(伏せた次のターンから発動できる)`, cond: (g, c) => oppAtk(c) && sc(g, c) >= TH.arch && g.deckHas(c.player, MAZE),
    resolve: (g, c) => { if (g.setFromDeck(c.player, MAZE)) g.stat('mzRefill', c.player); } } });

def({ id: 'mzpit', name: '深淵の罠床', atk: 0, n: { down: 50 },
  monster: { kind: 'debuff', text: '召喚時：相手のモンスター1体のATKをこのターン-50する。(同名1ターン1度)', hint: 'debuff', on: { SUMMON: selfSummon }, opt: true, target: (g, c) => foe(g, c), resolve: (g, c) => g.addMod(c.target, -c.def.n.down, false) },
  magic: { kind: 'debuff', text: '相手のモンスター全てのATKをこのターン-50する。', can: (g, c) => foe(g, c).length > 0, resolve: (g, c) => { for (const m of foe(g, c).slice()) g.addMod(m, -c.def.n.down, false); } },
  trap: { kind: 'bounce', trig: 'attack', text: `相手の攻撃宣言時：自分の伏せ仕掛けが${TH.pit}枚以上なら、相手のモンスター全てを持ち主の手札に戻す。(エクストラの札はエクストラデッキに戻る)`, cond: (g, c) => oppAtk(c) && sc(g, c) >= TH.pit && foe(g, c).length > 0,
    resolve: (g, c) => { let k = 0; for (const m of foe(g, c).slice()) if (g.bounce(m)) k++; g.stat('mzBounceAll', c.player, k); } } });

def({ id: 'mzqueen', name: '絶対支配の魔女', atk: 0, n: { cap: SCAP, dmg: 100 },
  monster: Object.assign({ kind: 'grow', statKey: 'mzsc', text: `自分の伏せ仕掛け1枚につき、このカードのATK+${STEP}。(最大+${SCAP})` }, scaleAtk(SCAP)),
  magic: { kind: 'burn', text: '相手に100ダメージを与える。', resolve: (g, c) => g.burn(opp(c), c.def.n.dmg) },
  trap: { kind: 'control', trig: 'attack', hint: 'debuff', text: `相手の攻撃宣言時：自分の伏せ仕掛けが${TH.queen}枚以上なら、相手のATKが最も高いモンスター1体の操作権を永続的に得る。(同時に1体まで・持ち主は変わらない・合成や神降臨の素材にはできない)`,
    target: (g, c) => { if (!oppAtk(c)) return []; const l = foe(g, c).filter((m) => g.canControl(c.player, m, 0)); if (!l.length) return []; const mx = Math.max(...l.map((m) => g.atk(m))); return l.filter((m) => g.atk(m) === mx); },
    cond: (g, c) => oppAtk(c) && sc(g, c) >= TH.queen,
    resolve: (g, c) => { const t = c.target; const ok = g.control(c.player, t, { perm: true, minAtk: 0 }); if (ok) { g.stat('mzSteal', c.player); g.stat('mzStealAtk', c.player, g.atk(t)); if (t === c.ev.attacker) c.ev.negated = true; } } } });

/* ================= エクストラデッキ: 合成召喚 (召喚専用) ================= */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '伏', magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (n, o) => Object.assign({ theme: '伏', n, once: true, noReuse: true, atkCap: 350 }, o || {});
const reset = (n) => (g, c) => { g.resetFromGrave(c.player, n, MAZE); };

xdef({ id: 'xmzguard', name: '伏魔城の守護機', atk: 150, extra: X(2), n: { reset: 2 },
  monster: Object.assign({ kind: 'grow', statKey: 'mzsc', on: { SUMMON: fuseSummon }, text: '【合成: 伏魔2体】合成時：自分の墓地の伏魔のカードを最大2枚、仕掛けとして伏せ直す。(1枚のカードは1試合に1回)\n自分の伏せ仕掛け1枚につき、このカードのATK+50。(最大350)', resolve: reset(2), opt: false }, { selfBonus: (g, m) => scNow(g, m) * 50 }) });

xdef({ id: 'xmzgate', name: '深層迷宮の門番', atk: 200, extra: X(2), n: { reset: 1, cut: 100 },
  monster: { kind: 'static', on: { SUMMON: fuseSummon }, text: '【合成: 伏魔2体】合成時：自分の墓地の伏魔のカード1枚を、仕掛けとして伏せ直す。(1枚のカードは1試合に1回)\n自分の伏せ仕掛けが3枚以上のとき、相手の攻撃で自分が最初に受けるダメージ(戦闘ダメージ・直接攻撃)を100軽減する。(相手ターンに1回)',
    resolve: reset(1), directCut: (g, m) => (scNow(g, m) >= 3 ? 100 : 0) } });

xdef({ id: 'xmzqueen', name: '迷宮城の女王', atk: 200, extra: X(3), n: { reset: 2, dmg: 100 },
  monster: { kind: 'burn', on: { SUMMON: fuseSummon }, text: '【合成: 伏魔3体】合成時：自分の墓地の伏魔のカードを最大2枚、仕掛けとして伏せ直す。(1枚のカードは1試合に1回)\n相手ターン中、自分の仕掛けの効果が最初に解決されたとき、相手に100ダメージを与える。',
    resolve: reset(2), counter: (g, m, info) => { if (info.n !== 1 || g.active === m.owner) return; g.stat('mzQueenDmg', m.owner, m.def.n.dmg); g.burn(1 - m.owner, m.def.n.dmg); } } });

xdef({ id: 'xmzdeus', name: '終局機関デウス', atk: 250, extra: X(3), n: { reset: 3, dmg: 50, perTurn: 2 },
  monster: { kind: 'burn', on: { SUMMON: fuseSummon }, text: '【合成: 伏魔3体】合成時：自分の墓地の伏魔のカードを最大3枚、仕掛けとして伏せ直す。(1枚のカードは1試合に1回)\n自分の仕掛けの効果が解決されるたび、相手に50ダメージを与える。(1ターンに100まで)',
    resolve: reset(3), counter: (g, m) => { if (g.limitUsed(m.owner, 'deus') >= m.def.n.perTurn) return; g.limitInc(m.owner, 'deus'); g.stat('mzDeusDmg', m.owner, m.def.n.dmg); g.burn(1 - m.owner, m.def.n.dmg); } } });

W3.MAZE_DEFS = raw; W3.MAZE_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.MAZE_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
