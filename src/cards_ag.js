/* 世界の監査役(エージェント) v3.36(プレビュー試作): 持ち主のいない治安維持システム。異常を排除するたび、同じ個体が配置し直される。
 * 下級10種(各3枚)はすべてATK240(250以上には届かない=設計者が決めた上限。試作は290で勝率76%と強すぎ、240で57%)。召喚効果なし、呪文と仕掛けで動く。
 * 【再配置】墓地の監査役1体を特殊召喚する。自分のHPを100払い、1ターンに1回まで。 場に出せる監査役は同時に3体まで。
 * ATKは、他の札からも上げられるが、このデッキの札は自分では上げない(強化なし・弱体なし)。エクストラは逸脱個体のみ(2026-12-26 追加)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const AGART = 'agagent';   // 全員同じ顔(黒白のスーツ)。背景だけ違う絵を札ごとに持つ(2026-12-26)。まだ絵が無い札はこの共通の1枚
const AGATK = 240, REVCOST = 100, ANALYZE = 100;
const capN = () => W3.AG_CAP || 3;   // 場に出せる監査役の数(調整用に外から変えられる)
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '監', ag: true, atk: AGATK, n: {}, sumWhy: '場の監査役は3体までです', sumCond: (g, p) => agN(g, p) >= capN() }, o));
const AG = (i) => !!i.def.ag && !i.def.extra;
const agN = (g, p) => g.p[p].field.filter((m) => m.def.ag).length;
const graveAg = (g, p) => (g.graveDenied(p) || g.graveLimited(p) ? [] : U(g.p[p].grave.filter((i) => AG(i) && g.revivable(i))));
const REV = '【再配置】自分のHPを100払い、墓地の監査役1体を特殊召喚する。(1ターンに1回)';
/* 【再配置】: HP100(コストなので防壁を通らない・1ターン1回・場に3体まで)。成功したら払う */
const canRev = (g, p) => g.p[p].hp > REVCOST && g.limitUsed(p, 'agrev') < 1 && agN(g, p) < capN() && g.canSummon(p) && graveAg(g, p).length > 0;
const agRevive = (g, p) => { if (!canRev(g, p)) return null; const m = g.revive(p, AG); if (m) { g.limitInc(p, 'agrev'); g.loseHp(p, REVCOST); g.stat('agRev', p); } return m; };
const handAg = (g, p) => U(g.p[p].hand.filter(AG));
const none = { kind: 'none', text: '効果なし。', opt: false };
const negAtk = { kind: 'negate', trig: 'attack', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField };
const ownBroken = (g, c) => c.ev.player === c.player;
const ownAgBroken = (g, c) => c.ev.player === c.player && c.ev.mon && c.ev.mon.def.ag;

def({ id: 'agpatrol', name: '巡回の監査役', monster: none,
  magic: { kind: 'revive', hint: 'card', text: REV, can: (g, c) => canRev(g, c.player), resolve: (g, c) => { agRevive(g, c.player); } },
  trap: { kind: 'revive', trig: 'destroyed', hint: 'card', text: '自分の召喚体が破壊されたとき：' + REV, cond: (g, c) => ownBroken(g, c) && canRev(g, c.player), resolve: (g, c) => { agRevive(g, c.player); } } });
def({ id: 'agrecord', name: '記録の監査役', monster: none,
  magic: { kind: 'revive', hint: 'card', text: '自分の墓地の監査役1枚を手札に加える。', can: (g, c) => graveAg(g, c.player).length > 0, target: (g, c) => graveAg(g, c.player), resolve: (g, c) => g.salvageInst(c.player, c.target) },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分の監査役が破壊されたとき：その監査役を手札に加える。', cond: (g, c) => ownAgBroken(g, c) && !g.graveDenied(c.player), resolve: (g, c) => { const i = c.ev.mon.inst; if (i && i.zone === 'grave') g.salvageInst(c.player, i); } } });
def({ id: 'agwarn', name: '警告の監査役', monster: none,
  /* 【規格化】(2026-12-26): 自分は250に届かないまま、相手の数値を基準値(監査役と同じ)へ上書きする。基準より高い相手だけが対象(低い相手を上げない) */
  magic: { kind: 'debuff', hint: 'debuff', text: '【規格化】ATKが' + AGATK + 'より高い相手の召喚体1体のATKを、このターン' + AGATK + 'にする。', can: (g, c) => foe(g, c).some((m) => g.atk(m) > AGATK), target: (g, c) => foe(g, c).filter((m) => g.atk(m) > AGATK), resolve: (g, c) => { const d = AGATK - g.atk(c.target); if (d < 0) { g.addMod(c.target, d, false); g.stat('agNorm', c.player); } } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン-100する。', cond: negAtk.cond, resolve: (g, c) => g.addMod(c.ev.attacker, -100, false) } });
def({ id: 'agexec', name: '執行の監査役', monster: none,
  magic: { kind: 'removal', hint: 'kill', text: '相手のATK' + AGATK + '以下の召喚体1体を破壊する。', can: (g, c) => foe(g, c).some((m) => g.atk(m) <= AGATK), target: (g, c) => foe(g, c).filter((m) => g.atk(m) <= AGATK), resolve: (g, c) => g.destroy(c.target, 'effect') },
  trap: { kind: 'destroy', trig: 'attack', text: '相手のATK' + AGATK + '以下の召喚体が攻撃宣言したとき：その攻撃を無効にして、その召喚体を破壊する。', cond: (g, c) => negAtk.cond(g, c) && g.atk(c.ev.attacker) <= AGATK, resolve: (g, c) => { c.ev.negated = true; if (c.ev.attacker.onField) g.destroy(c.ev.attacker, 'effect'); } } });
def({ id: 'agcheck', name: '検査の監査役', monster: none,
  magic: { kind: 'draw', text: 'カードを1枚ドローする。', can: (g, c) => g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); } },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：カードを1枚ドローする。', cond: (g, c) => oppAtk(c) && c.ev.mon.onField && g.p[c.player].deck.length > 0, resolve: (g, c) => { g.draw(c.player, 1); } } });
def({ id: 'agblock', name: '遮断の監査役', monster: none,
  magic: { kind: 'freeze', hint: 'debuff', text: '相手の召喚体1体を凍結する。(次の相手ターン、攻撃できない)', can: (g, c) => foe(g, c).length > 0, target: (g, c) => foe(g, c), resolve: (g, c) => g.freeze(c.target) },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: negAtk.cond, resolve: (g, c) => { c.ev.negated = true; } } });
def({ id: 'agspare', name: '補充の監査役', monster: none,
  magic: { kind: 'util', text: '自分の墓地の監査役を最大2枚まで、山札の下へ戻す。', can: (g, c) => graveAg(g, c.player).length > 0,
    resolve: (g, c) => { const p = c.player; for (let k = 0; k < 2; k++) { const l = graveAg(g, p); if (!l.length) break; const t = g.pick(p, 'card', '山札の下へ戻す監査役を選択', l, { def: c.def, k: 'S' }); const i = t && g.p[p].grave.find((x) => x.id === t.id); if (i) g.move(i, 'deck'); } } },
  trap: { kind: 'revive', trig: 'attack', hint: 'card', text: '相手の攻撃宣言時：手札の監査役1体を特殊召喚する。', cond: (g, c) => oppAtk(c) && agN(g, c.player) < capN() && g.canSummon(c.player) && handAg(g, c.player).length > 0,
    resolve: (g, c) => { const p = c.player; if (agN(g, p) >= capN()) return; const t = g.pick(p, 'card', '特殊召喚する監査役を選択', handAg(g, p), { def: c.def, k: 'T' }); const i = t && g.p[p].hand.find((x) => x.id === t.id); if (i) g.summon(p, i, 'special'); } } });
def({ id: 'agfix', name: '是正の監査役', monster: none,
  magic: { kind: 'burn', text: '相手に100ダメージを与える。', can: () => true, resolve: (g, c) => { g.burn(1 - c.player, 100); } },
  trap: { kind: 'burn', trig: 'attack', text: '相手の攻撃宣言時：相手に100ダメージを与える。', cond: (g, c) => oppAtk(c), resolve: (g, c) => { g.burn(1 - c.player, 100); } } });
def({ id: 'agmatch', name: '照合の監査役', monster: none,
  magic: { kind: 'search', text: 'デッキから監査役1枚を手札に加える。', can: (g, c) => g.deckHas(c.player, AG), resolve: (g, c) => { g.search(c.player, AG); } },
  trap: { kind: 'negate', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にして、カードを1枚ドローする。', cond: negAtk.cond, resolve: (g, c) => { c.ev.negated = true; if (g.p[c.player].deck.length > 0) g.draw(c.player, 1); } } });
def({ id: 'agreserve', name: '予備の監査役', monster: none,
  magic: { kind: 'revive', hint: 'card', text: '自分のHPを100払い、手札の監査役1体を特殊召喚する。', can: (g, c) => g.p[c.player].hp > REVCOST && agN(g, c.player) < capN() && g.canSummon(c.player) && handAg(g, c.player).length > 0,
    resolve: (g, c) => { const p = c.player; const t = g.pick(p, 'card', '特殊召喚する監査役を選択', handAg(g, p), { def: c.def, k: 'S' }); const i = t && g.p[p].hand.find((x) => x.id === t.id); if (i && g.summon(p, i, 'special')) g.loseHp(p, REVCOST); } },
  /* 【解析】(2026-12-26): 倒されるたびに相手を学ぶ。戦闘で倒した相手のATKを永続で下げる(攻めて返り討ちでも、殴られて倒されても) */
  trap: { kind: 'debuff', trig: 'destroyed', text: '【解析】自分の監査役が戦闘で破壊されたとき：戦った相手の召喚体のATKを永続で-' + ANALYZE + 'する。', cond: (g, c) => ownAgBroken(g, c) && c.ev.reason === 'battle' && !!c.ev.vs && c.ev.vs.onField && c.ev.vs.owner !== c.player, resolve: (g, c) => { const t = c.ev.vs; if (t && t.onField) { g.addMod(t, -ANALYZE, true); g.stat('agAnalyze', c.player); } } } });

/* ---- エクストラ: 逸脱個体(2026-12-26 プレビュー試作) ----
 * 体系から外れた1体が、自分を増やし始める。ATKは240のまま(250に届かない決まりは守る)。
 * 場の「監査役は3体まで」には数えない(ag を付けない)。戦闘で倒すたび、墓地の監査役を払いなしで戻す(3体制限も無視。場の空きは必要) */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
raw.push({ id: 'xagrogue', name: '逸脱個体', theme: '監', atk: AGATK, n: {}, magic: NO_MAGIC, trap: NO_TRAP,
  extra: { theme: '監', n: 2, noReuse: true, exclusive: true, matFn: (g, m) => !!m.def.ag && !m.def.extra },
  monster: { kind: 'revive', text: '【合成: 監査役 2体】\n場の「監査役は3体まで」には数えない。\n戦闘で相手の召喚体を破壊したとき：自分の墓地の監査役1体を特殊召喚する。(HPを払わない。3体までの制限も受けない)',
    onKill: (g, m) => { const p = m.owner; if (!g.canSummon(p) || !graveAg(g, p).length) return; if (g.revive(p, AG)) g.stat('agRogue', p); } } });
/* COMの使い方: 【規格化】は、基準より高い相手がいて、それを片づけられるとき(殴れる監査役がいる/執行が手札にある)だけ撃つ */
W3.AG_AI = (g, p, o) => {
  const d = o.inst && o.inst.def; if (!d) return null;
  const P = g.p[p], big = g.p[1 - p].field.filter((m) => g.atk(m) > AGATK);
  if (d.id === 'xagrogue') { if (o.act !== 'fusion') return null;   // 逸脱個体: 倒せる相手がいて、墓地に戻せる監査役がいる(素材2体が墓地へ行くので、合成すれば必ずいる)ときに出す
    if (g.turn <= 1) return -40; const prey = g.p[1 - p].field.filter((m) => g.atk(m) < AGATK).length;
    const full = agN(g, p) >= capN(), refill = g.canSummon(p) && P.hand.some((i) => AG(i));   // 体を1つ減らす合成なので、場が上限のとき(枠が空く)か、手札から出し直せるときだけ
    return prey && (full || refill) ? 84 + Math.min(prey, 3) * 4 : -40; }
  if (!d.ag) return null;
  if (d.id === 'agreserve' && o.act === 'setTrap') return big.length ? 76 : null;   // 【解析】: 大きい相手がいるなら伏せておく
  if (d.id !== 'agwarn') return null;
  if (o.act === 'magic') { if (!big.length) return -50;
    const canAtk = g.turn > 1 && (P.field.some((m) => m.def.ag && !m.attacked && m.frozenUntil !== g.turn) || (g.canSummon(p) && agN(g, p) < capN() && P.hand.some((i) => i !== o.inst && AG(i))));
    const exec = P.hand.some((i) => i.def.id === 'agexec' && i !== o.inst);
    return exec ? 92 : canAtk ? 86 : -20; }
  if (o.act === 'summon' && big.length && P.hand.some((i) => i !== o.inst && AG(i))) return -15;   // 大きい相手がいる間は、規格化として手札に残す(他に出せる監査役がいるとき)
  return null;
};
W3.AG_DEFS = raw; W3.AG_IDS = raw.map((d) => d.id);
})();
