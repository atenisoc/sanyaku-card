/* 五英の遺志 (ラスト・サクセサー) v3.23: GPT考案デッキ。五人の古代英雄(エクストラ)の力を、未完成のアンドロイド「無垢なる継承機」が墓地から受け継ぐ。
 * 【英雄の力】自分の墓地にいる英雄エクストラ(X1〜X5)の種類ごとに、継承機が個別に力を得る。専用カウンターなし。墓地を見て、その場で判定する。
 *   X1 剣=ATKが300になる(基準ATKの置き換え。ほかの強化はその上に乗る) / X2 知恵=自分ターンに1度ドロー / X3 風=自分ターンに1度、相手1体をバウンス
 *   X4 命=自分ターンに1度、墓地の五英下級1体を特殊召喚 / X5 盾=自分ターンに1度、継承機自身に戦闘破壊耐性と戦闘ダメージ無効(次の相手ターン終了まで)
 * 【歯止め】起動の力は、同名全体で各1ターンに1度(出し直しても復活しない: プレイヤー単位の回数)。五英下級の効果による特殊召喚は1ターン合計2体まで(limit 'hsSp')。
 *   英雄を自分で墓地へ送る効果は無い(戦闘・効果での破壊と、合成素材になった経過で墓地へ行く)。遺骸の回収者は、墓地の下級を効果無効・ATK0で蘇生して合成素材にする。同名の召喚時効果は同名1ターン1度。X4で出せるのは五英下級だけ(英雄は出せない)。
 *   墓地を封じられている間(相手の墓地封鎖)は、英雄の力は使えない。
 * 英雄は五英下級のどの2体からでも、X1〜X5のどれにでも合成できる。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '英', hs: true, n: {} }, o));
const HEROES = ['hsxblade', 'hsxwisdom', 'hsxwind', 'hsxlife', 'hsxshield'];
const HM = (m) => !!m.def.hs;                                           // 場の五英(エクストラ含む)
const HL = (i) => !!i.def.hs && !i.def.extra && !!i.def.monster && i.def.id !== 'hsandroid';        // 五英下級(カード)。無垢なる継承機は特別な個体として数えない
const own = (g, p) => g.p[p].field.filter((m) => !m.ctrl && HM(m));
const foes = (g, p) => g.p[1 - p].field.filter((m) => !g.immune(m));
const drawN = (g, p, n) => { const k = Math.min(n, g.p[p].deck.length); if (k > 0) g.draw(p, k); };
const inG = (g, p, id) => !g.graveDenied(p) && g.p[p].grave.some((i) => i.def.id === id);   // 墓地に英雄がいるか(墓地封鎖中は力を使えない)
const heroN = (g, p) => HEROES.filter((id) => inG(g, p, id)).length;
const SPMAX = 2, spLeft = (g, p) => g.limitUsed(p, 'hsSp') < SPMAX && g.p[p].field.length < 5;
const graveL = (g, p, notName) => g.graveDenied(p) ? [] : W3.uniqById(g.p[p].grave.filter((i) => HL(i) && i.def.id !== notName));
const okSalv = (g, p, notName) => !g.graveLimited(p) && graveL(g, p, notName).length > 0;
const salv = (g, p, notName, src) => { if (g.graveLimited(p)) return false; const l = graveL(g, p, notName); if (!l.length) return false; const t = l.length === 1 ? l[0] : g.pick(p, 'card', '手札に加える五英下級を選択', l, src); return t ? g.salvageInst(p, t) : false; };
const reviveHL = (g, p, src, notName) => { if (!spLeft(g, p) || !g.canSummon(p)) return null; const l = graveL(g, p, notName); if (!l.length) return null; const t = l.length === 1 ? l[0] : g.pick(p, 'card', '場に出す五英下級を選択', l, src); const m = t ? g.reviveInst(p, t) : null; if (m) { g.limitInc(p, 'hsSp'); g.stat('hsSp', p); } return m; };
const reviveBlank = (g, p, src, notName) => { const m = reviveHL(g, p, src, notName); if (m) { m.hsBlank = true; g.stat('hsBlank', p); g.logOn && g.L(`${m.def.name}：効果が無効・ATK0になった`); } return m; };   // 遺骸の回収者: 効果無効・ATK0で蘇生(合成素材用)
const blankOk = (g, p) => spLeft(g, p) && g.canSummon(p) && !g.graveLimited(p) && graveL(g, p).length > 0;
const spHand = (g, p, notName, src) => { if (!spLeft(g, p)) return false; const l = g.p[p].hand.filter((i) => HL(i) && i.def.id !== notName); if (!l.length) return false; const t = W3.uniqById(l); const pk = t.length === 1 ? t[0] : g.pick(p, 'hsIn', '手札から特殊召喚する五英下級を選択', t, src); if (!pk) return false; const m = g.summon(p, pk, 'special'); if (m) { g.limitInc(p, 'hsSp'); g.stat('hsSp', p); } return !!m; };
const okSearch = (g, p, notName) => g.deckHas(p, (i) => HL(i) && i.def.id !== notName);
const searchL = (g, p, notName) => g.search(p, (i) => HL(i) && i.def.id !== notName);
const pickOwn = (g, p, label, src, filter) => { const l = own(g, p).filter(filter || (() => true)); if (!l.length) return null; return l.length === 1 ? l[0] : g.pick(p, 'buff', label, l, src); };
const buff = (g, p, amt, src) => { const t = pickOwn(g, p, 'ATKを上げる五英の召喚体を選択', src); if (t) g.addMod(t, amt, false); };
/* 場の五英エクストラ1体を、破壊せずに墓地へ送る(破壊時の効果は誘発しない)。1ターンに1回まで */
const spDeck = (g, p, notName, src, maxAtk) => { if (!spLeft(g, p)) return false; const l = g.p[p].deck.filter((i) => HL(i) && i.def.id !== notName && (maxAtk == null || i.def.atk <= maxAtk)); if (!l.length) return false; const t = W3.uniqById(l); const pk = t.length === 1 ? t[0] : g.pick(p, 'hsIn', '山札から特殊召喚する五英下級を選択', t, src); if (!pk) return false; const m = g.summon(p, pk, 'special'); if (m) { g.limitInc(p, 'hsSp'); g.stat('hsSp', p); } return !!m; };
const droidIn = (g, p, zone) => (zone === 'grave' ? (g.graveDenied(p) ? null : g.p[p].grave.find((i) => i.def.id === 'hsandroid')) : g.p[p][zone].find((i) => i.def.id === 'hsandroid')) || null;   // 継承機(1枚積み)の居場所
const yn = (g, p, label, src) => g.choose(p, { type: 'pick', hint: 'hsYN', label, src, options: [{ item: { key: 'y', def: { name: 'する' } }, label: 'する' }, { item: { key: 'n', def: { name: 'しない' } }, label: 'しない' }] }) === 0;

/* ---- 継承機の力: 墓地の英雄ごとに、自分ターンに各1度 ---- */
const ABIL = {
  draw: { id: 'hsxwisdom', lim: 'hsA2', label: 'カードを1枚引く(X2・知恵)', ok: (g, p) => g.p[p].deck.length > 0, act: (g, p) => { drawN(g, p, 1); } },
  bounce: { id: 'hsxwind', lim: 'hsA3', label: '相手の召喚体1体を手札に戻す(X3・風)', ok: (g, p) => foes(g, p).length > 0, act: (g, p, src) => { const f = foes(g, p); const t = f.length === 1 ? f[0] : g.pick(p, 'debuff', '手札に戻す相手の召喚体を選択', f, src); if (t) g.bounce(t); } },
  revive: { id: 'hsxlife', lim: 'hsA4', label: '墓地の五英下級1体を特殊召喚(X4・命)', ok: (g, p) => spLeft(g, p) && g.canSummon(p) && graveL(g, p).length > 0 && !g.graveLimited(p), act: (g, p, src) => { reviveHL(g, p, src); } },
  shield: { id: 'hsxshield', lim: 'hsA5', label: 'このカードに戦闘耐性(X5・盾)', ok: () => true, act: (g, p, src, m) => { m.hsShield = g.turn + 1; g.stat('hsShield', p); g.logOn && g.L(`${m.def.name}：次の相手ターン終了まで、戦闘で破壊されず、戦闘ダメージも受けない`); } },
};
const abAvail = (g, p, m) => Object.keys(ABIL).filter((k) => inG(g, p, ABIL[k].id) && !(m && m.hsUsed && m.hsUsed[k]) && ABIL[k].ok(g, p));   // 使い切り: 継承機が場に出るたびに、力ごとに各1回(場を離れて出し直せば、また使える)
W3.hsAbilAvail = abAvail; W3.hsHeroN = heroN;
W3.HS_BONUS = 500;
W3.hsGraveBonus = (g, inst) => { const p = inst.owner, P = g.p[p]; if (P.hsBonusDone) return; if (!HEROES.every((id) => P.grave.some((i) => i.def.id === id))) return; P.hsBonusDone = true; g.stat('hsBonus', p); g.logOn && g.L(`五英の遺志: 墓地に五英の英雄が5種類そろった! ${g.nm(p)} のLPを${W3.HS_BONUS}回復`); g.heal(p, W3.HS_BONUS); };   // 1ゲームに1度(墓地封鎖中でも、そろった事実は変わらないので発動する)

const T_NEG = () => ({ kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: (g, c) => c.ev.player !== c.player && c.ev.attacker.onField, resolve: (g, c) => { c.ev.negated = true; } });
const mkM = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, opt: true,
  on: s.sum ? { SUMMON: (g, m, ev) => ev.mon === m && !m.hsBlank && (!s.sum.ok || s.sum.ok(g, m.owner, m)) } : {},
  resolve: (g, c) => { if (s.sum) s.sum.act(g, c); } });
const mkS = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, can: (g, c) => s.ok(g, c.player), resolve: (g, c) => { if (s.ok(g, c.player)) s.act(g, c); } });
const atkAny = (g, c) => c.ev.player !== c.player && c.ev.attacker.onField;
const mkT = (s) => ({ kind: s.kind, trig: s.trig || 'attack', text: s.text, hint: s.hint, cond: (g, c) => (s.when ? s.when(g, c) : atkAny(g, c)) && (!s.ok || s.ok(g, c.player)), resolve: (g, c) => { if (!s.ok || s.ok(g, c.player)) s.act(g, c); } });
const defOf = (mon) => (mon && (mon.def || (mon.inst && mon.inst.def))) || null;
const lostMine = (g, c) => { const d = defOf(c.ev.mon); return c.ev.player === c.player && !!d && !!d.hs; };

/* ============ 主人公 ============ */
def({ id: 'hsandroid', name: '無垢なる継承機', atk: 0,
  monster: { kind: 'static', hint: 'buff', text: '【継承】自分の墓地にいる五英の英雄(X1〜X5)に応じて、力を得る。X1(剣)：ATKが300になる。X2(知恵)・X3(風)・X4(命)・X5(盾)：力を使える。(この継承機が場に出るたびに、力ごとに1度の使い切り)',
    on: {}, resolve: () => {},
    selfBonus: (g, m) => (inG(g, m.owner, 'hsxblade') ? 300 - m.def.atk : 0),
    ability: { label: '墓地の英雄の力を使う(場に出るたびに各1度)', multi: true, can: (g, m) => !m.hsBlank && abAvail(g, m.owner, m).length > 0,
      resolve: (g, m) => { const p = m.owner, ks = abAvail(g, p, m); if (!ks.length) return; const items = ks.map((k) => ({ key: k, modeLabel: ABIL[k].label, toString() { return this.modeLabel; } })); const pk = items.length === 1 ? items[0] : g.pick(p, 'hsMode', '使う英雄の力を選択', items, { def: m.def, k: 'M' }); if (!pk) return; const a = ABIL[pk.key]; (m.hsUsed || (m.hsUsed = {}))[pk.key] = true; g.stat('hsAbil', p); g.stat('hsAbil_' + pk.key, p); a.act(g, p, { def: m.def, k: 'M' }, m); } } },
  magic: mkS({ kind: 'salvage', ok: (g, p) => okSalv(g, p), text: '自分の墓地の五英下級1枚を手札に加える。', act: (g, c) => { salv(g, c.player, null, { def: c.def, k: 'S' }); } }),
  trap: mkT({ kind: 'buff', text: '相手の攻撃宣言時：自分の五英の召喚体1体のATKをこのターン100上げる。', ok: (g, p) => own(g, p).length > 0, act: (g, c) => { buff(g, c.player, 100, { def: c.def, k: 'T' }); } }) });

/* ============ 下級9種 ============ */
def({ id: 'hsapprentice', name: '遺志を拾う少年', atk: 50,
  monster: mkM({ kind: 'search', text: '召喚時：山札か墓地から「無垢なる継承機」1枚を手札に加える。(同名1ターン1度)', sum: { ok: (g, p) => !!(droidIn(g, p, 'deck') || droidIn(g, p, 'grave')), act: (g, c) => { const p = c.player; if (droidIn(g, p, 'deck')) g.search(p, (i) => i.def.id === 'hsandroid'); else { const i = droidIn(g, p, 'grave'); if (i && !g.graveLimited(p)) g.salvageInst(p, i); } } } }),
  magic: mkS({ kind: 'search', ok: (g, p) => okSearch(g, p), text: '山札から五英下級1枚を手札に加える。', act: (g, c) => { searchL(g, c.player); } }),
  trap: mkT({ kind: 'draw', trig: 'destroyed', when: lostMine, ok: (g, p) => g.p[p].deck.length > 0, text: '自分の五英の召喚体が破壊されたとき：カードを1枚引く。', act: (g, c) => { drawN(g, c.player, 1); } }) });
def({ id: 'hssummoner', name: '英雄の召喚士', atk: 50,
  monster: mkM({ kind: 'summon', text: '召喚時：山札から別名の五英下級1体を特殊召喚してもよい。(同名1ターン1度・五英下級の特殊召喚は1ターン合計2体まで)', sum: { ok: (g, p, m) => spLeft(g, p) && g.p[p].deck.some((i) => HL(i) && i.def.id !== m.def.id), act: (g, c) => { if (g.p[c.player].deck.some((i) => HL(i) && i.def.id !== c.mon.def.id) && yn(g, c.player, '山札の別名の五英下級を特殊召喚しますか？', { def: c.def, k: 'M' })) spDeck(g, c.player, c.mon.def.id, { def: c.def, k: 'M' }); } } }),
  magic: { kind: 'summon', text: '手札を1枚捨てる。自分の墓地の五英下級1体を特殊召喚する。(1ターンに1度・五英下級の特殊召喚は1ターン合計2体まで)', can: (g, c) => spLeft(g, c.player) && g.canSummon(c.player) && !g.graveLimited(c.player) && g.limitUsed(c.player, 'hsSumM') < 1 && graveL(g, c.player).length > 0 && g.p[c.player].hand.filter((i) => i !== c.src).length >= 1, resolve: (g, c) => { if (g.limitUsed(c.player, 'hsSumM') >= 1 || !g.p[c.player].hand.length) return; g.discardOwn(c.player, 1); if (reviveHL(g, c.player, { def: c.def, k: 'S' })) g.limitInc(c.player, 'hsSumM'); } },
  trap: mkT({ kind: 'debuff', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン150下げる。', act: (g, c) => { g.addMod(c.ev.attacker, -150, false); } }) });
def({ id: 'hsguardian', name: '遺跡の守護兵', atk: 100,
  monster: mkM({ kind: 'guard', text: '召喚時：自分の五英下級1体に効果破壊耐性を1回与える。(同名1ターン1度)', sum: { ok: (g, p) => own(g, p).some((m) => !m.def.extra && m.def.id !== 'hsandroid'), act: (g, c) => { const t = pickOwn(g, c.player, '耐性を与える五英下級を選択', { def: c.def, k: 'M' }, (m) => !m.def.extra && m.def.id !== 'hsandroid'); if (t) t.guard = Math.min(1, (t.guard || 0) + 1); } } }),
  magic: mkS({ kind: 'buff', ok: (g, p) => own(g, p).length > 0, text: '自分の五英の召喚体1体のATKをこのターン100上げる。', act: (g, c) => { buff(g, c.player, 100, { def: c.def, k: 'S' }); } }),
  trap: T_NEG() });
def({ id: 'hsresearcher', name: '記憶の研究者', atk: 50,
  monster: mkM({ kind: 'draw', text: '召喚時：カードを1枚引き、手札を1枚捨てる。(同名1ターン1度)', sum: { ok: (g, p) => g.p[p].deck.length > 0, act: (g, c) => { drawN(g, c.player, 1); g.discardOwn(c.player, 1); } } }),
  magic: mkS({ kind: 'draw', ok: (g, p) => g.p[p].deck.length > 1, text: 'カードを2枚引き、手札を1枚捨てる。', act: (g, c) => { drawN(g, c.player, 2); g.discardOwn(c.player, 1); } }),
  trap: mkT({ kind: 'draw', trig: 'summon', when: (g, c) => c.ev.player !== c.player && c.ev.mon && c.ev.mon.onField, ok: (g, p) => g.p[p].deck.length > 0, text: '相手の召喚時：カードを1枚引き、手札を1枚捨てる。', act: (g, c) => { drawN(g, c.player, 1); g.discardOwn(c.player, 1); } }) });
def({ id: 'hsmechanic', name: '継承機の整備士', atk: 100,
  monster: mkM({ kind: 'salvage', text: '召喚時：自分の墓地の五英下級1枚を手札に加える。(同名1ターン1度)', sum: { ok: (g, p) => okSalv(g, p), act: (g, c) => { salv(g, c.player, null, { def: c.def, k: 'M' }); } } }),
  magic: { kind: 'revive', text: '自分の墓地の五英下級1体を特殊召喚する。(1ターンに1度・五英下級の特殊召喚は1ターン合計2体まで)', can: (g, c) => spLeft(g, c.player) && g.canSummon(c.player) && g.limitUsed(c.player, 'hsMechM') < 1 && graveL(g, c.player).length > 0, resolve: (g, c) => { if (g.limitUsed(c.player, 'hsMechM') >= 1) return; if (reviveHL(g, c.player, { def: c.def, k: 'S' })) g.limitInc(c.player, 'hsMechM'); } },
  trap: mkT({ kind: 'salvage', trig: 'destroyed', when: lostMine, ok: (g, p) => okSalv(g, p), text: '自分の五英の召喚体が破壊されたとき：自分の墓地の五英下級1枚を手札に加える。', act: (g, c) => { salv(g, c.player, null, { def: c.def, k: 'T' }); } }) });
def({ id: 'hsherald', name: '英雄の伝令', atk: 100,
  monster: mkM({ kind: 'summon', text: '召喚時：山札からATK50以下の別名の五英下級1体を特殊召喚する。(同名1ターン1度・五英下級の特殊召喚は1ターン合計2体まで)', sum: { ok: (g, p, m) => spLeft(g, p) && g.canSummon(p) && g.p[p].deck.some((i) => HL(i) && i.def.id !== m.def.id && i.def.atk <= 50), act: (g, c) => { spDeck(g, c.player, c.mon.def.id, { def: c.def, k: 'M' }, 50); } } }),
  magic: mkS({ kind: 'buff', ok: (g, p) => own(g, p).length > 0, text: '自分の五英の召喚体1体のATKをこのターン150上げる。', act: (g, c) => { buff(g, c.player, 150, { def: c.def, k: 'S' }); } }),
  trap: mkT({ kind: 'debuff', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン150下げる。', act: (g, c) => { g.addMod(c.ev.attacker, -150, false); } }) });
def({ id: 'hsreclaimer', name: '遺骸の回収者', atk: 50,
  monster: mkM({ kind: 'revive', text: '召喚時：自分の墓地の五英下級1体を、効果を無効にし、ATK0にして特殊召喚してもよい。(同名1ターン1度・五英下級の特殊召喚は1ターン合計2体まで)', sum: { ok: (g, p) => blankOk(g, p), act: (g, c) => { const p = c.player; if (!blankOk(g, p) || !yn(g, p, '墓地の五英下級を、効果無効・ATK0で特殊召喚しますか？', { def: c.def, k: 'M' })) return; reviveBlank(g, p, { def: c.def, k: 'M' }); } } }),
  magic: mkS({ kind: 'revive', ok: (g, p) => blankOk(g, p) && g.limitUsed(p, 'hsRecM') < 1, text: '自分の墓地の五英下級1体を、効果を無効にし、ATK0にして特殊召喚する。(1ターンに1度・五英下級の特殊召喚は1ターン合計2体まで)', act: (g, c) => { if (g.limitUsed(c.player, 'hsRecM') >= 1) return; if (reviveBlank(g, c.player, { def: c.def, k: 'S' })) g.limitInc(c.player, 'hsRecM'); } }),
  trap: mkT({ kind: 'draw', trig: 'destroyed', when: (g, c) => { const d = defOf(c.ev.mon); return c.ev.player === c.player && !!d && !!d.hs && !!d.extra; }, ok: (g, p) => g.p[p].deck.length > 0, text: '自分の五英の英雄(エクストラ)が破壊されたとき：カードを1枚引く。', act: (g, c) => { drawN(g, c.player, 1); } }) });
def({ id: 'hshealer', name: '星遺の治療師', atk: 50,
  monster: mkM({ kind: 'heal', text: '召喚時：自分のHPを150回復する。(同名1ターン1度)', sum: { act: (g, c) => { g.heal(c.player, 150); } } }),
  magic: mkS({ kind: 'heal', ok: () => true, text: '自分のHPを200回復する。', act: (g, c) => { g.heal(c.player, 200); } }),
  trap: mkT({ kind: 'negateAttack', when: (g, c) => c.ev.player !== c.player && !c.ev.target, text: '相手のダイレクトアタック宣言時：その攻撃を無効にする。', act: (g, c) => { c.ev.negated = true; } }) });
def({ id: 'hsanchor', name: '最後の灯守', atk: 100,
  monster: mkM({ kind: 'summon', text: '召喚時：自分の墓地に五英の英雄が2種類以上いれば、山札か墓地の「無垢なる継承機」1体を特殊召喚してもよい。(同名1ターン1度・五英下級の特殊召喚は1ターン合計2体まで)', sum: { ok: (g, p) => heroN(g, p) >= 2 && spLeft(g, p) && !!(droidIn(g, p, 'deck') || (droidIn(g, p, 'grave') && g.canSummon(p) && !g.graveLimited(p))), act: (g, c) => { const p = c.player; if (heroN(g, p) < 2 || !spLeft(g, p)) return; const d = droidIn(g, p, 'deck'), gv = droidIn(g, p, 'grave'); const i = d || gv; if (i && yn(g, p, '継承機を特殊召喚しますか？', { def: c.def, k: 'M' })) { const m = d ? g.summon(p, i, 'special') : g.reviveInst(p, i); if (m) { g.limitInc(p, 'hsSp'); g.stat('hsSp', p); } } } } }),
  magic: { kind: 'revive', text: '自分の墓地に五英の英雄が3種類以上いれば、墓地の「無垢なる継承機」1体を特殊召喚する。(1ターンに1度・五英下級の特殊召喚は1ターン合計2体まで)', can: (g, c) => heroN(g, c.player) >= 3 && spLeft(g, c.player) && g.canSummon(c.player) && g.limitUsed(c.player, 'hsAncM') < 1 && !g.graveLimited(c.player) && g.p[c.player].grave.some((i) => i.def.id === 'hsandroid'), resolve: (g, c) => { const p = c.player; if (g.limitUsed(p, 'hsAncM') >= 1 || heroN(g, p) < 3 || !spLeft(g, p)) return; const t = g.p[p].grave.find((i) => i.def.id === 'hsandroid'); if (t && g.reviveInst(p, t)) { g.limitInc(p, 'hsSp'); g.limitInc(p, 'hsAncM'); g.stat('hsSp', p); } } },
  trap: mkT({ kind: 'salvage', trig: 'destroyed', when: (g, c) => { const d = defOf(c.ev.mon); return c.ev.player === c.player && !!d && d.id === 'hsandroid'; }, ok: (g, p) => okSalv(g, p), text: '自分の「無垢なる継承機」が破壊されたとき：自分の墓地の五英下級1枚を手札に加える。', act: (g, c) => { salv(g, c.player, null, { def: c.def, k: 'T' }); } }) });

def({ id: 'hscarrier', name: '墓標の拾い手', atk: 50,
  monster: mkM({ kind: 'salvage', text: '召喚時：自分の墓地の「無垢なる継承機」1枚を手札に加える。(同名1ターン1度)', sum: { ok: (g, p) => !!droidIn(g, p, 'grave') && !g.graveLimited(p), act: (g, c) => { const i = droidIn(g, c.player, 'grave'); if (i && !g.graveLimited(c.player)) g.salvageInst(c.player, i); } } }),
  magic: mkS({ kind: 'salvage', ok: (g, p) => g.p[p].hand.length >= 2 && !g.graveLimited(p) && graveL(g, p).length >= 2, text: '手札を1枚捨てる。自分の墓地の五英下級2枚を手札に加える。', act: (g, c) => { const p = c.player; if (!g.p[p].hand.length) return; g.discardOwn(p, 1); for (let k = 0; k < 2; k++) salv(g, p, null, { def: c.def, k: 'S' }); } }),
  trap: mkT({ kind: 'salvage', trig: 'destroyed', when: lostMine, ok: (g, p) => okSalv(g, p), text: '自分の五英の召喚体が破壊されたとき：自分の墓地の五英下級1枚を手札に加える。', act: (g, c) => { salv(g, c.player, null, { def: c.def, k: 'T' }); } }) });

/* ============ 五英雄(エクストラ): 五英下級のどの2体からでも、どれでも合成召喚できる ============ */
const XH = () => ({ theme: '英', n: 2, noReuse: true, atkCap: 400, exclusive: true, cap: 10, hs: true });
const fuseOn = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const xdef = (o) => raw.push(Object.assign({ theme: '英', hs: true, n: {}, magic: { kind: 'static', text: '(エクストラのため使えません)', can: () => false, resolve: () => {} }, trap: { kind: 'static', trig: 'attack', text: '(エクストラのため使えません)', cond: () => false, resolve: () => {} } }, o));
const xM = (kind, text, act) => ({ kind, text, on: { SUMMON: fuseOn }, resolve: act });
xdef({ id: 'hsxblade', name: '剣の英雄・ヴァルグ', atk: 200, extra: XH(), monster: xM('debuff', '【合成: 五英下級2体】\n合成召喚時：相手の召喚体1体のATKをこのターン100下げる。\n墓地にいる間：「無垢なる継承機」のATKを300にする。', (g, c) => { const f = foes(g, c.player); if (!f.length) return; const t = f.length === 1 ? f[0] : g.pick(c.player, 'debuff', 'ATKを下げる相手を選択', f, { def: c.def, k: 'M' }); if (t) g.addMod(t, -100, false); }) });
xdef({ id: 'hsxwisdom', name: '知恵の英雄・エルミナ', atk: 150, extra: XH(), monster: xM('draw', '【合成: 五英下級2体】\n合成召喚時：カードを1枚引く。\n墓地にいる間：「無垢なる継承機」が、(継承機が場に出るたびに1度)カードを1枚引ける。', (g, c) => { drawN(g, c.player, 1); }) });
xdef({ id: 'hsxwind', name: '風の英雄・シルファ', atk: 200, extra: XH(), monster: xM('bounce', '【合成: 五英下級2体】\n合成召喚時：相手のATK150以下の召喚体1体を手札に戻す。\n墓地にいる間：「無垢なる継承機」が、(継承機が場に出るたびに1度)相手の召喚体1体を手札に戻せる。', (g, c) => { const f = foes(g, c.player).filter((x) => g.atk(x) <= 150); if (!f.length) return; const t = f.length === 1 ? f[0] : g.pick(c.player, 'debuff', '手札に戻す相手の召喚体を選択', f, { def: c.def, k: 'M' }); if (t) g.bounce(t); }) });
xdef({ id: 'hsxlife', name: '命の英雄・セレナ', atk: 150, extra: XH(), monster: xM('salvage', '【合成: 五英下級2体】\n合成召喚時：自分の墓地の五英下級1枚を手札に加える。\n墓地にいる間：「無垢なる継承機」が、(継承機が場に出るたびに1度)墓地の五英下級1体を特殊召喚できる。', (g, c) => { salv(g, c.player, null, { def: c.def, k: 'M' }); }) });
xdef({ id: 'hsxshield', name: '盾の英雄・ガルディア', atk: 200, extra: XH(), monster: xM('guard', '【合成: 五英下級2体】\n合成召喚時：このカードは戦闘で1回だけ破壊されない。\n墓地にいる間：「無垢なる継承機」が、(継承機が場に出るたびに1度)、戦闘で破壊されず戦闘ダメージも受けなくなる。', (g, c) => { if (c.mon && c.mon.onField) c.mon.bguard = Math.max(c.mon.bguard || 0, 1); }) });

xdef({ id: 'hsxlast', name: '遺志を継ぐ者・ラスト・サクセサー', atk: 0, extra: { theme: '英', n: 1, noReuse: true, exclusive: true, cap: 10, hs: true, hsLast: true }, monster: xM('mill', '【合成: 場の「無垢なる継承機」1体＋墓地の五英の英雄5種(すべて除外)】\n合成召喚時：このカードを破壊する。相手の山札の上から5枚を墓地へ送る。', (g, c) => { g.mill(1 - c.player, 5); if (c.mon && c.mon.onField) g.destroy(c.mon, 'effect'); }) });
W3.HS_DEFS = raw; W3.HS_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.HS_HEROES = HEROES;
})();
