/* 玻璃の残響 (エコー・グラス) (v3.11 試作): 「失われた仲間の最後の行動を、硝子細工で再演する職人。」
 * 仕組み: 下級の多くは「召喚時に効果を使い、そのあと自分を破壊する」(自壊)。語り部(と写し手・残像王)の起動能力【残響複写】で、
 *   自分の墓地の「残響札」(def.echo)を一時的に特殊召喚 → 召喚時の効果が働く → 場に残っていれば墓地へ戻す(破壊ではない=破壊時の効果なし)。
 *   手札コストなし・自分の墓地だけ・1ターンに1度(語り部・写し手・残像王で共通)。エクストラ札・トークンは複写できない。
 * 新しいエンジン処理はなし(monster.ability・reviveInst・sendCost の既存機能のみ)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '玻', eg: true, n: {} }, o));
const lim = (g, p, key, max) => g.limitUsed(p, key) < max;
const foes = (g, p) => g.p[1 - p].field.filter((m) => !g.immune(m));
const own = (g, p) => g.p[p].field.filter((m) => !m.ctrl);
const whenAtk = (g, c) => c.ev.player !== c.player && c.ev.attacker.onField;
const whenSum = (g, c) => c.ev.player !== c.player && c.ev.mon.onField;
const EGM = (i) => !!i.def.eg && (!!i.def.echo || i.def.id === 'egappr');   // 召喚時サーチ: 残響札+工房の見習い(語り部・少女は探せない)
const EG = () => (i) => !!i.def.eg && !!i.def.echo;   // v3.11b 全員ATK20になったので、サーチ対象はATKでなく「残響札」で絞る
const fillOk = (g, p) => lim(g, p, 'egFill', 1);                 // 召喚時の補充(サーチ・ドロー)は、1ターンに1度(全カード共通。残響複写でも数える)
const fillUse = (g, p) => g.limitInc(p, 'egFill');
const pickFoe = (g, p, def, hint, label, f) => { const l = foes(g, p).filter(f || (() => true)); if (!l.length) return null; return g.pick(p, hint, label, l, { def, k: 'M' }); };

/* ---- 残響複写 ---- */
const echoCands = (g, p) => U(g.p[p].grave.filter((i) => i.def.echo && !i.def.extra && !i.def.token && g.revivable(i) && g.p[p].optN[i.def.id] !== g.turn && i.def.echoOk && i.def.echoOk(g, p)));
const echoReady = (g, p) => lim(g, p, 'egEcho', 1) && !g.graveDenied(p) && !g.graveLimited(p) && g.canSummon(p) && echoCands(g, p).length > 0;
const echoRun = (g, p) => {
  const l = echoCands(g, p); if (!l.length || !g.canSummon(p)) return false;
  const t = g.pick(p, 'card', '残響複写する札を選択', l); const inst = t && g.p[p].grave.find((i) => i.id === t.id); if (!inst) return false;
  g.limitInc(p, 'egEcho'); g.stat('egEcho', p);
  const m = g.reviveInst(p, inst); g.flush();
  if (m && m.onField) g.sendCost(m);                              // 場に残っていれば、破壊ではなく墓地へ戻す(破壊時の効果は働かない)
  return !!m;
};
const ECHO_AB = { cost: 0, label: '残響複写: 墓地の残響札1枚を一時的に召喚し、召喚時の効果を使う(1ターンに1度)', can: (g, m) => echoReady(g, m.owner), why: (g, m) => echoWhy(g, m), resolve: (g, m) => { echoRun(g, m.owner); } };
const echoWhy = (g, m) => {   // v3.11b 押せない理由(画面に出す)
  const p = m.owner; if (!lim(g, p, 'egEcho', 1)) return '今ターン使用済み';
  if (g.graveDenied(p) || g.graveLimited(p)) return '墓地を使えない';
  if (!g.canSummon(p)) return '召喚できない(場が満杯など)';
  if (!g.p[p].grave.some((i) => i.def.echo && !i.def.extra)) return '墓地に残響札がない';
  return '対象なし(今ターン召喚時効果を使った札・効果が空振りになる札は選べません)';
};
W3.egEchoReady = echoReady; W3.egEchoCands = echoCands;

/* 召喚時の効果 + 自壊 */
const mkE = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, opt: true, on: { SUMMON: (g, m, ev) => ev.mon === m },
  resolve: (g, c) => { if (s.ok(g, c.player, c.mon)) s.act(g, c); if (c.mon.onField) g.destroy(c.mon, 'effect'); } });
const mkS = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, can: (g, c) => s.ok(g, c.player), resolve: (g, c) => { if (s.ok(g, c.player)) s.act(g, c); } });
const mkT = (s) => ({ kind: s.kind, trig: s.trig || 'attack', text: s.text, cond: (g, c) => (s.when ? s.when(g, c) : whenAtk(g, c)) && (!s.ok || s.ok(g, c.player, c)), resolve: (g, c) => { if (!s.ok || s.ok(g, c.player, c)) s.act(g, c); } });
const echo = (o) => { def(Object.assign({ echo: true }, o)); };

/* ① 硝子細工の語り部 ATK100: 残響複写 */
def({ id: 'egnarr', name: '硝子細工の語り部', atk: 20, n: { bguard: 1 },
  monster: { kind: 'echo', text: '起動(自分のターン1度)：自分の墓地の残響札1枚を一時的に特殊召喚し、その召喚時の効果を使う。そのあと墓地へ戻す。(残響複写は1ターンに1度)\n【守り】戦闘で1回破壊されない。', ability: ECHO_AB },
  magic: mkS({ kind: 'salvage', ok: (g, p) => lim(g, p, 'egSalv', 1) && !g.graveLimited(p) && !g.graveDenied(p) && g.p[p].grave.some((i) => i.def.echo), text: '自分の墓地の残響札1枚を手札に加える。(1ターンに1度)', act: (g, c) => { const l = U(g.p[c.player].grave.filter((i) => i.def.echo)); if (!l.length) return; const t = g.pick(c.player, 'card', '手札に加える札を選択', l); const inst = t && g.p[c.player].grave.find((i) => i.id === t.id); if (inst && g.salvageInst(c.player, inst)) g.limitInc(c.player, 'egSalv'); } }),
  trap: mkT({ kind: 'debuff', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン-100する。', act: (g, c) => g.addMod(c.ev.attacker, -100, false) }) });

/* ② 工房の見習い ATK40: 語り部をサーチ */
def({ id: 'egappr', name: '工房の見習い', atk: 20,
  monster: { kind: 'search', text: '召喚時：デッキから「硝子細工の語り部」1枚を手札に加える。(召喚時の補充は1ターンに1度)', opt: true,
    on: { SUMMON: (g, m, ev) => ev.mon === m && fillOk(g, m.owner) && g.deckHas(m.owner, (i) => i.def.id === 'egnarr') },
    resolve: (g, c) => { if (fillOk(g, c.player) && g.deckHas(c.player, (i) => i.def.id === 'egnarr')) { g.search(c.player, (i) => i.def.id === 'egnarr'); fillUse(g, c.player); } } },
  magic: mkS({ kind: 'search', ok: (g, p) => lim(g, p, 'egMS', 1) && g.deckHas(p, EG()), text: 'デッキから玻璃の残響の残響札(自壊するカード)を1枚手札に加える。(1ターンに1度)', act: (g, c) => { if (g.search(c.player, EG())) g.limitInc(c.player, 'egMS'); } }),
  trap: mkT({ kind: 'draw', trig: 'summon', when: whenSum, ok: (g, p) => g.p[p].deck.length > 0, text: '相手の召喚時：カードを1枚ドローする。', act: (g, c) => { g.draw(c.player, 1); } }) });

/* ③ 割れ硝子の少女 ATK90: 自分の召喚体が効果で破壊されたらドロー */
def({ id: 'egmaid', name: '割れ硝子の少女', atk: 20, n: { bguard: 1 },
  monster: { kind: 'draw', text: '自分の召喚体が効果で破壊されたとき：相手に100ダメージを与え、さらにカードを1枚ドローする。(ドローは1ターンに1度)\n【守り】戦闘で1回破壊されない。',
    on: { DESTROYED: (g, m, ev) => ev.player === m.owner && ev.mon !== m && ev.reason === 'effect' },
    resolve: (g, c) => { g.burn(1 - c.player, 100); g.stat('egMaid', c.player); if (lim(g, c.player, 'egMaid', 1) && g.p[c.player].deck.length > 0) { g.limitInc(c.player, 'egMaid'); g.draw(c.player, 1); } } },
  magic: mkS({ kind: 'buff', hint: 'buff', ok: (g, p) => own(g, p).length > 0, text: '自分の召喚体1体のATKをこのターン+100する。', act: (g, c) => { const l = own(g, c.player); const t = g.pick(c.player, 'buff', 'ATKを上げる召喚体を選択', l, { def: c.def, k: 'M' }); if (t) g.addMod(t, 100, false); } }),
  trap: mkT({ kind: 'negate', when: (g, c) => whenAtk(g, c) && g.atk(c.ev.attacker) <= 100, text: '相手のATK100以下の召喚体が攻撃宣言したとき：その攻撃を無効にする。', act: (g, c) => { c.ev.negated = true; } }) });

/* ④〜⑩ 自壊する下級(残響札) */
echo({ id: 'egseek', name: '最期の探求者', atk: 20,
  echoOk: (g, p) => fillOk(g, p) && g.deckHas(p, EGM), echoVal: () => 62,
  monster: mkE({ kind: 'search', ok: (g, p) => fillOk(g, p) && g.deckHas(p, EGM), text: '召喚時：デッキから玻璃の残響の残響札(自壊するカード)か「工房の見習い」を1枚手札に加える。(召喚時の補充は1ターンに1度) そのあと、このカードを破壊する。', act: (g, c) => { if (g.search(c.player, EGM)) fillUse(g, c.player); } }),
  magic: mkS({ kind: 'search', ok: (g, p) => lim(g, p, 'egMS', 1) && g.deckHas(p, EG()), text: 'デッキから玻璃の残響の残響札(自壊するカード)を1枚手札に加える。(1ターンに1度)', act: (g, c) => { if (g.search(c.player, EG())) g.limitInc(c.player, 'egMS'); } }),
  trap: mkT({ kind: 'debuff', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン-100する。', act: (g, c) => g.addMod(c.ev.attacker, -100, false) }) });

echo({ id: 'egscribe', name: '忘れない記録係', atk: 20,
  echoOk: (g, p) => fillOk(g, p) && g.p[p].deck.length > 0, echoVal: (g, p) => (g.p[p].hand.length <= 3 ? 60 : 44),
  monster: mkE({ kind: 'draw', ok: (g, p) => fillOk(g, p) && g.p[p].deck.length > 0, text: '召喚時：カードを1枚ドローする。(召喚時の補充は1ターンに1度) そのあと、このカードを破壊する。', act: (g, c) => { fillUse(g, c.player); g.draw(c.player, 1); } }),
  magic: mkS({ kind: 'draw', ok: (g, p) => g.p[p].deck.length > 1, text: 'カードを2枚ドローし、手札を1枚捨てる。', act: (g, c) => { g.draw(c.player, 2); g.discard(c.player, 1); } }),
  trap: mkT({ kind: 'draw', trig: 'summon', when: whenSum, ok: (g, p) => g.p[p].deck.length > 0, text: '相手の召喚時：カードを1枚ドローする。', act: (g, c) => { g.draw(c.player, 1); } }) });

echo({ id: 'egtrav', name: '帰らぬ旅人', atk: 20,
  echoOk: (g, p) => foes(g, p).length > 0, echoVal: (g, p) => 50 + Math.min(40, Math.max(0, ...foes(g, p).map((m) => g.atk(m))) / 5),
  monster: mkE({ kind: 'bounce', hint: 'kill', ok: (g, p) => foes(g, p).length > 0, text: '召喚時：相手の召喚体1体を持ち主の手札に戻す。そのあと、このカードを破壊する。', act: (g, c) => { const t = pickFoe(g, c.player, c.def, 'kill', '手札に戻す召喚体を選択'); if (t) g.bounce(t); } }),
  magic: mkS({ kind: 'bounce', hint: 'kill', ok: (g, p) => foes(g, p).length > 0, text: '相手の召喚体1体のATKをこのターン半分にする。(端数切り捨て)', act: (g, c) => { const t = pickFoe(g, c.player, c.def, 'debuff', 'ATKを下げる召喚体を選択'); if (t) g.addMod(t, -Math.floor(g.atk(t) / 2), false); } }),
  trap: mkT({ kind: 'bounce', text: '相手の攻撃宣言時：攻撃してきた召喚体を持ち主の手札に戻す。', ok: (g, p, c) => !!c.ev.attacker.onField && !g.immune(c.ev.attacker), act: (g, c) => { g.bounce(c.ev.attacker); } }) });

echo({ id: 'egjudge', name: '最後の裁定者', atk: 20,
  echoOk: (g, p) => foes(g, p).some((m) => g.atk(m) <= 200), echoVal: (g, p) => 84,
  monster: mkE({ kind: 'removal', hint: 'kill', ok: (g, p) => foes(g, p).some((m) => g.atk(m) <= 200), text: '召喚時：相手のATK200以下の召喚体1体を破壊する。そのあと、このカードを破壊する。', act: (g, c) => { const t = pickFoe(g, c.player, c.def, 'kill', '破壊する召喚体を選択', (m) => g.atk(m) <= 200); if (t) g.destroy(t, 'effect'); } }),
  magic: mkS({ kind: 'debuff', hint: 'debuff', ok: (g, p) => foes(g, p).length > 0, text: '相手の召喚体1体のATKをこのターン-150する。', act: (g, c) => { const t = pickFoe(g, c.player, c.def, 'debuff', 'ATKを下げる召喚体を選択'); if (t) g.addMod(t, -150, false); } }),
  trap: mkT({ kind: 'destroy', trig: 'summon', when: (g, c) => whenSum(g, c) && g.atk(c.ev.mon) <= 100 && !g.immune(c.ev.mon), text: '相手がATK100以下の召喚を行ったとき：その召喚体を破壊する。', act: (g, c) => { g.destroy(c.ev.mon, 'effect'); } }) });

echo({ id: 'egrestore', name: '未完の修復師', atk: 20,
  echoOk: () => true, echoVal: (g, p) => (g.p[p].hp <= 600 ? 52 : g.p[p].hp <= 850 ? 30 : 12),
  monster: mkE({ kind: 'heal', ok: () => true, text: '召喚時：自分のHPを200回復する。そのあと、このカードを破壊する。', act: (g, c) => { g.heal(c.player, 200); } }),
  magic: mkS({ kind: 'heal', ok: () => true, text: '自分のHPを150回復する。', act: (g, c) => { g.heal(c.player, 150); } }),
  trap: mkT({ kind: 'negate', when: (g, c) => whenAtk(g, c) && !c.ev.target, text: '相手がダイレクトアタックを宣言したとき：その攻撃を無効にする。', act: (g, c) => { c.ev.negated = true; } }) });

echo({ id: 'egward', name: '約束の守護者', atk: 20,
  echoOk: (g, p) => foes(g, p).length > 0, echoVal: (g, p) => 36 + foes(g, p).length * 8,
  monster: mkE({ kind: 'debuff', ok: (g, p) => foes(g, p).length > 0, text: '召喚時：相手の召喚体全てのATKをこのターン-100する。そのあと、このカードを破壊する。', act: (g, c) => { for (const m of foes(g, c.player)) g.addMod(m, -100, false); } }),
  magic: mkS({ kind: 'buff', hint: 'buff', ok: (g, p) => own(g, p).length > 0, text: '自分の召喚体全てのATKをこのターン+50する。', act: (g, c) => { for (const m of own(g, c.player)) g.addMod(m, 50, false); } }),
  trap: mkT({ kind: 'negate', when: (g, c) => whenAtk(g, c) && g.atk(c.ev.attacker) <= 150, text: '相手のATK150以下の召喚体が攻撃宣言したとき：その攻撃を無効にする。', act: (g, c) => { c.ev.negated = true; } }) });

echo({ id: 'egappraise', name: '硝子の鑑定士', atk: 20,
  echoOk: () => true, echoVal: (g, p) => (g.p[1 - p].hp <= 200 ? 900 : 48),
  monster: mkE({ kind: 'burn', ok: () => true, text: '召喚時：相手に200ダメージを与える。そのあと、このカードを破壊する。', act: (g, c) => { g.burn(1 - c.player, 200); } }),
  magic: mkS({ kind: 'burn', ok: () => true, text: '相手に100ダメージを与える。', act: (g, c) => { g.burn(1 - c.player, 100); } }),
  trap: mkT({ kind: 'debuff', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン-100する。', act: (g, c) => g.addMod(c.ev.attacker, -100, false) }) });

/* ===== エクストラ3種(召喚専用) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '玻', eg: true, magic: NO_MAGIC, trap: NO_TRAP, n: {} }, o));
const X = (n) => ({ theme: '玻', n, noReuse: true, exclusive: true, cap: 10 });
const fuseOn = (g, m, ev) => ev.mon === m && ev.from === 'extra';
xdef({ id: 'xegrecord', name: '玻璃の記録者', atk: 20, extra: X(2),
  monster: { kind: 'salvage', text: '【合成: 玻璃の残響の召喚体2体】\n合成召喚時：自分の墓地の残響札1枚を手札に加える。', on: { SUMMON: (g, m, ev) => fuseOn(g, m, ev) && !g.graveLimited(m.owner) && !g.graveDenied(m.owner) && g.p[m.owner].grave.some((i) => i.def.echo) },
    resolve: (g, c) => { const l = U(g.p[c.player].grave.filter((i) => i.def.echo)); if (!l.length) return; const t = g.pick(c.player, 'card', '手札に加える札を選択', l); const inst = t && g.p[c.player].grave.find((i) => i.id === t.id); if (inst) g.salvageInst(c.player, inst); } } });
xdef({ id: 'xegcopy', name: '残響の写し手', atk: 20, extra: X(2),
  monster: { kind: 'echo', text: '【合成: 玻璃の残響の召喚体2体】\n起動(自分のターン1度)：残響複写。(残響複写は、語り部・写し手・残像王を合わせて1ターンに1度)', ability: ECHO_AB } });
xdef({ id: 'xegking', name: '万華の残像王', atk: 20, extra: X(3),
  monster: { kind: 'debuff', text: '【合成: 玻璃の残響の召喚体3体】\n合成召喚時：相手の召喚体全てのATKをこのターン-100する。\n起動(自分のターン1度)：残響複写。(残響複写は1ターンに1度)', ability: ECHO_AB,
    on: { SUMMON: (g, m, ev) => fuseOn(g, m, ev) && foes(g, m.owner).length > 0 }, resolve: (g, c) => { for (const m of foes(g, c.player)) g.addMod(m, -100, false); } } });

W3.EG_DEFS = raw; W3.EG_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.EG_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
