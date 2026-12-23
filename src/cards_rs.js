/* 終戦の抵抗軍 (レジスタンス) (v3.9 試作): 「戦争は終わった。だが、壊れた兵器はまだ戦い続けている。」
 * 廃棄された小型の作業ロボットたち(下級は全員ATK10)。戦う力はないが、戦闘では自分のHPを守り、戦闘で壊されるたびに仲間へ記録と部品を残す。
 * 地味で弱くてよい。狙いは、故障して暴走する「殲滅機竜」(殲滅戦争)を、力ではなく粘りで止めること(対殲滅戦争の勝率が5割を超えるのを目標に調整)。
 *
 * 【決死の防衛】(下級の共通能力 monster.noBDmg) このカードが相手の召喚体と戦闘するとき、その戦闘で自分のプレイヤーが受ける戦闘ダメージは0。
 *   engine.bdamage が、戦闘ダメージを与える瞬間だけを見る(効果ダメージは通常どおり受ける)。戦闘破壊は通常どおり起きる。召喚体の効果であり、仕掛けではないので、殲滅機竜の仕掛け耐性とは無関係に働く。
 * 【遺言】(戦闘で破壊されたとき) 各カードの個別効果。DESTROYED(reason=battle)の誘発で、自分が破壊されたときだけ。効果破壊・除外・バウンスでは働かない。
 * 【無限ループ防止】墓地から手札に戻す回収は1ターン合計2枚まで、蘇生は1ターン2体まで、反撃のダメージは1ターン2回まで(プレイヤー単位)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const RSL = (i) => !!i.def.rs && !i.def.extra;   // 抵抗軍の下級
const RSC = (i) => !!i.def.rs;                   // 抵抗軍のカード全て
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '抵', rs: true }, o));
const gravePool = (g, p, f) => (g.graveDenied(p) ? [] : g.p[p].grave.filter(f));
const TUNE = (typeof process !== 'undefined' && process.env && process.env.RS_TUNE) ? JSON.parse(process.env.RS_TUNE) : {};   // 検証用: 回収・蘇生・反撃の1ターン上限を変えて試す
const BCAP = (TUNE.blocks || 0) * 100000 + (TUNE.cap != null ? TUNE.cap : 99999);   // 決死の防衛: 1ターンに遮断できる戦闘ダメージの合計(プレイヤー単位)。無制限だと、殲滅機竜をほぼ完全に封殺してしまうため(対殲滅戦争の調整)
const LIM = { rsSalv: TUNE.salv || 1, rsRev: TUNE.rev || 1, rsBurn: TUNE.burn || 2 };   // 蘇生・回収は1ターンに1回(終わらぬ戦線との相性のため。戦闘ダメージ0の基本特性は残す)
const lim = (g, p, key, max) => g.limitUsed(p, key) < (LIM[key] != null ? Math.min(max, LIM[key]) : max);
const foeAtkOk = (g, p) => g.p[1 - p].field.some((m) => !g.immune(m) && g.atk(m) > 0);
const weaken = (g, p, d, amt) => { const l = g.p[1 - p].field.filter((m) => !g.immune(m) && g.atk(m) > 0); if (!l.length) return; const t = g.pick(p, 'debuff', '弱体化する対象を選択', l, { def: d, k: 'M' }); if (t) g.addMod(t, -amt, false); };
const ownRs = (g, p, except) => g.p[p].field.filter((m) => !m.ctrl && m.def.rs && m !== except);
const drawN = (g, p, n) => { const k = Math.min(n, g.p[p].deck.length); if (k > 0) { g.draw(p, k); g.stat('rsDraw', p, k); } };
const salvage = (g, p, except) => { if (!lim(g, p, 'rsSalv', 2) || g.graveLimited(p)) return; const l = U(gravePool(g, p, (i) => RSL(i) && i !== except)); if (!l.length) return; const t = g.pick(p, 'card', '回収する抵抗軍の下級を選択', l); if (t && g.salvageInst(p, g.p[p].grave.find((i) => i.id === t.id))) { g.limitInc(p, 'rsSalv'); g.stat('rsSalv', p); } };
const revive = (g, p, except) => { if (!lim(g, p, 'rsRev', 2) || g.graveLimited(p) || !g.canSummon(p)) return; const l = U(gravePool(g, p, (i) => RSL(i) && i !== except)); if (!l.length) return; const t = g.pick(p, 'card', '蘇生する抵抗軍の下級を選択', l); const inst = t && g.p[p].grave.find((i) => i.id === t.id); if (inst && g.reviveInst(p, inst)) { g.limitInc(p, 'rsRev'); g.stat('rsRev', p); } };
const search = (g, p, f) => { if (g.deckHas(p, f)) { g.search(p, f); g.stat('rsSearch', p); } };
const burn = (g, p, amt) => { if (!lim(g, p, 'rsBurn', 2)) return; g.limitInc(p, 'rsBurn'); g.burn(1 - p, amt); g.stat('rsBurn', p, amt); };
const heal = (g, p, amt0) => { const amt = Math.round(amt0 * (TUNE.healMul != null ? TUNE.healMul : 1)); return heal0(g, p, amt); };
const heal0 = (g, p, amt) => { const b = g.p[p].hp; g.heal(p, amt); g.stat('rsHeal', p, Math.max(0, g.p[p].hp - b)); };
const guardOne = (g, p, d, except) => { const l = ownRs(g, p, except); if (!l.length) return; const t = g.pick(p, 'buff', '守る味方を選択', l, { def: d, k: 'M' }); if (t) t.guard = (t.guard || 0) + 1; };
const buffRs = (g, p, d) => { const l = ownRs(g, p); if (!l.length) return; const t = g.pick(p, 'buff', '強化する抵抗軍を選択', l, { def: d, k: 'M' }); if (t) g.addMod(t, 100, false); };

const COMMON = `【決死の防衛】このカードが相手の召喚体と戦闘するとき、その戦闘で自分が受ける戦闘ダメージ(攻撃超過のダメージ)は0になる。\n`;
/* 召喚用途 = 決死の防衛 + 遺言(戦闘で破壊されたとき) */
const mkM = (will, text) => ({ kind: will.kind, hint: will.hint, text: COMMON + '【遺言】戦闘で破壊されたとき：' + text, noBDmg: TUNE.noblock ? 0 : BCAP,
  on: { DESTROYED: (g, m, ev) => ev.mon === m && ev.reason === 'battle' && !TUNE.nowill && will.ok(g, m.owner, m) },
  resolve: (g, c) => { if (will.ok(g, c.player, c.mon)) will.act(g, c); } });
const mkS = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, can: (g, c) => s.ok(g, c.player), resolve: (g, c) => { if (s.ok(g, c.player)) s.act(g, c); } });
/* 仕掛け: 自分の抵抗軍が戦闘破壊されたとき(destroyed)、または相手の攻撃宣言時(attack) */
const lostRs = (g, c) => c.ev.player === c.player && c.ev.reason === 'battle' && c.ev.mon.def.rs;
const mkT = (s) => ({ kind: s.kind, trig: s.trig || 'destroyed', text: s.text, cond: (g, c) => (s.when ? s.when(g, c) : lostRs(g, c)) && (!s.ok || s.ok(g, c.player)), resolve: (g, c) => { if (!s.ok || s.ok(g, c.player)) s.act(g, c); } });
const okDraw = (g, p) => g.p[p].deck.length > 0;
const okSalv = (g, p) => gravePool(g, p, RSL).length > 0 && !g.graveLimited(p) && lim(g, p, 'rsSalv', 2);
const okRev = (g, p) => gravePool(g, p, RSL).length > 0 && g.canSummon(p) && !g.graveLimited(p) && lim(g, p, 'rsRev', 2);
const okAlly = (g, p) => ownRs(g, p).length > 0;
const whenAtk = (g, c) => c.ev.player !== c.player && c.ev.attacker.onField;
const low = (o) => def(Object.assign({ atk: 10, n: {} }, o));

low({ id: 'rsinf', name: '廃鉄の歩兵',
  monster: mkM({ kind: 'draw', ok: (g, p) => okDraw(g, p), act: (g, c) => drawN(g, c.player, 1) }, 'カードを1枚引く。'),
  magic: mkS({ kind: 'buff', hint: 'buff', ok: okAlly, text: '自分の抵抗軍の召喚体1体のATKをこのターン+100する。', act: (g, c) => buffRs(g, c.player, c.def) }),
  trap: mkT({ kind: 'draw', ok: okDraw, text: '自分の抵抗軍の召喚体が戦闘で破壊されたとき：カードを1枚引く。', act: (g, c) => drawN(g, c.player, 1) }) });
low({ id: 'rsrepair', name: '最後の修理機',
  monster: mkM({ kind: 'heal', ok: () => true, act: (g, c) => heal(g, c.player, 150) }, '自分のHPを150回復する。'),
  magic: mkS({ kind: 'heal', ok: () => true, text: '自分のHPを100回復する。', act: (g, c) => heal(g, c.player, 100) }),
  trap: mkT({ kind: 'heal', text: '自分の抵抗軍の召喚体が戦闘で破壊されたとき：自分のHPを100回復する。', act: (g, c) => heal(g, c.player, 100) }) });
low({ id: 'rscomm', name: '廃都の通信機',
  monster: mkM({ kind: 'search', hint: 'card', ok: (g, p) => g.deckHas(p, RSC), act: (g, c) => search(g, c.player, RSC) }, 'デッキから抵抗軍のカード1枚を手札に加える。'),
  magic: mkS({ kind: 'search', hint: 'card', ok: (g, p) => g.deckHas(p, RSL), text: 'デッキから抵抗軍の下級1枚を手札に加える。', act: (g, c) => search(g, c.player, RSL) }),
  trap: mkT({ kind: 'revive', hint: 'card', ok: okSalv, text: '自分の抵抗軍の召喚体が戦闘で破壊されたとき：自分の墓地の抵抗軍の下級1枚を手札に加える。', act: (g, c) => salvage(g, c.player) }) });
low({ id: 'rseng', name: '老朽の工兵',
  monster: mkM({ kind: 'debuff', hint: 'debuff', ok: foeAtkOk, act: (g, c) => weaken(g, c.player, c.def, 150) }, '相手のモンスター1体のATKをこのターン-150する。'),
  magic: mkS({ kind: 'debuff', hint: 'debuff', ok: foeAtkOk, text: '相手のモンスター1体のATKをこのターン-100する。', act: (g, c) => weaken(g, c.player, c.def, 100) }),
  trap: mkT({ kind: 'debuff', trig: 'attack', when: whenAtk, text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-150する。', act: (g, c) => g.addMod(c.ev.attacker, -150, false) }) });
low({ id: 'rsmsg', name: '反乱の伝令機',
  monster: mkM({ kind: 'revive', hint: 'card', ok: okSalv, act: (g, c) => salvage(g, c.player, c.src) }, '自分の墓地の抵抗軍の下級1枚を手札に加える。'),
  magic: mkS({ kind: 'revive', hint: 'card', ok: okSalv, text: '自分の墓地の抵抗軍の下級1枚を手札に加える。', act: (g, c) => salvage(g, c.player) }),
  trap: mkT({ kind: 'revive', hint: 'card', ok: okSalv, text: '自分の抵抗軍の召喚体が戦闘で破壊されたとき：自分の墓地の抵抗軍の下級1枚を手札に加える。', act: (g, c) => salvage(g, c.player) }) });
low({ id: 'rsshield', name: '決死の盾機',
  monster: mkM({ kind: 'buff', hint: 'buff', ok: (g, p, m) => ownRs(g, p, m).length > 0, act: (g, c) => guardOne(g, c.player, c.def, c.mon) }, '自分の別の抵抗軍の召喚体1体に、効果で破壊されない耐性(1回)を与える。'),
  magic: mkS({ kind: 'buff', hint: 'buff', ok: okAlly, text: '自分の抵抗軍の召喚体1体に、効果で破壊されない耐性(1回)を与える。', act: (g, c) => guardOne(g, c.player, c.def) }),
  trap: mkT({ kind: 'negateAttack', trig: 'attack', when: whenAtk, text: '相手の攻撃宣言時：その攻撃を無効にする。', act: (g, c) => { c.ev.negated = true; } }) });
low({ id: 'rssniper', name: '廃都の狙撃機',
  monster: mkM({ kind: 'burn', ok: (g, p) => lim(g, p, 'rsBurn', 2), act: (g, c) => burn(g, c.player, 100) }, '相手に100ダメージを与える。(自分の抵抗軍の反撃は、1ターンに2回まで)'),
  magic: mkS({ kind: 'debuff', hint: 'debuff', ok: foeAtkOk, text: '相手のモンスター1体のATKをこのターン-100する。', act: (g, c) => weaken(g, c.player, c.def, 100) }),
  trap: mkT({ kind: 'burn', ok: (g, p) => lim(g, p, 'rsBurn', 2), text: '自分の抵抗軍の召喚体が戦闘で破壊されたとき：相手に50ダメージを与える。(1ターンに2回まで)', act: (g, c) => burn(g, c.player, 50) }) });
low({ id: 'rslast', name: '最後の生存機',
  monster: mkM({ kind: 'revive', ok: (g, p, m) => gravePool(g, p, (i) => RSL(i) && i !== m.inst).length > 0 && g.canSummon(p) && lim(g, p, 'rsRev', 2), act: (g, c) => revive(g, c.player, c.src) }, '自分の墓地の別の抵抗軍の下級1体を場に出す。(1ターンに1体まで)'),
  magic: mkS({ kind: 'revive', ok: okRev, text: '自分の墓地の抵抗軍の下級1体を場に出す。(1ターンに1体まで)', act: (g, c) => revive(g, c.player) }),
  trap: mkT({ kind: 'revive', hint: 'card', ok: okSalv, text: '自分の抵抗軍の召喚体が戦闘で破壊されたとき：自分の墓地の抵抗軍の下級1枚を手札に加える。', act: (g, c) => salvage(g, c.player) }) });

/* ===== エクストラ3種(廃材の防衛装置。召喚専用) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '抵', rs: true, magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (n) => ({ theme: '抵', n, noReuse: true, atkCap: 400, exclusive: true, cap: 10 });
const fuseOn = (g, m, ev) => ev.mon === m && ev.from === 'extra';
xdef({ id: 'xrstower', name: '廃鉄の防衛塔', atk: 150, extra: X(2), n: { heal: 150 },
  monster: { kind: 'heal', text: '【合成: 抵抗軍の下級2体】合成召喚時：自分のHPを150回復する。\n自分の抵抗軍の召喚体が戦闘で破壊されたとき：自分の墓地の抵抗軍の下級1枚を手札に加える。(自分のターンでも相手のターンでも、1ターンに1回)',
    on: { SUMMON: fuseOn, DESTROYED: (g, m, ev) => ev.mon !== m && ev.reason === 'battle' && ev.mon.owner === m.owner && ev.mon.def.rs && g.limitUsed(m.owner, 'rstower') < 1 && gravePool(g, m.owner, RSL).length > 0 && g.limitUsed(m.owner, 'rsSalv') < 2 },
    resolve: (g, c) => { if (c.ev.type === 'SUMMON') heal(g, c.player, c.def.n.heal); else if (g.limitUsed(c.player, 'rstower') < 1) { g.limitInc(c.player, 'rstower'); salvage(g, c.player); } } } });
xdef({ id: 'xrsfactory', name: '最後の修復工場', atk: 150, extra: X(2), n: {},
  monster: { kind: 'revive', text: '【合成: 抵抗軍の下級2体】合成召喚時：自分の墓地の抵抗軍の下級1体を場に出す。\n【修復】自分ターンに1回、自分の墓地の抵抗軍の下級1枚を手札に加える。',
    on: { SUMMON: fuseOn }, resolve: (g, c) => revive(g, c.player),
    ability: { label: '【修復】墓地の抵抗軍の下級1枚を手札に加える', can: (g, m) => okSalv(g, m.owner), resolve: (g, m) => salvage(g, m.owner) } } });
xdef({ id: 'xrscannon', name: '終戦の電磁砲', atk: 250, extra: X(3), n: { need: 5 },
  monster: { kind: 'removal', text: '【合成: 抵抗軍の下級3体】合成召喚時、自分の墓地に抵抗軍のカードが5枚以上あるなら、相手の召喚体1体を破壊する。',
    on: { SUMMON: (g, m, ev) => ev.mon === m && ev.from === 'extra' && gravePool(g, m.owner, RSC).length >= m.def.n.need }, hint: 'kill',
    resolve: (g, c) => { const l = g.p[1 - c.player].field.filter((m) => !g.immune(m)); if (!l.length) return; const t = g.pick(c.player, 'kill', '破壊する対象を選択', l, { def: c.def, k: 'M' }); if (t && g.destroy(t, 'effect')) g.stat('rsCannon', c.player); } } });

W3.RS_DEFS = raw; W3.RS_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.RS_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
