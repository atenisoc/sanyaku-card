/* 復興の灯 (ティータイム) (v3.9 試作): 「戦争が終わり、世界に優雅な午後が訪れた。」
 * 自分と相手のHPを同時に回復する。ただし、その回復を手札・盤面・ATK強化などの利益に変えるのは自分だけ。平和で優雅な、中速〜長期戦のデッキ。
 *
 * 【回復時】(monster.onHeal) 自分のHPが増えたとき、場にいる自分の召喚の回復時効果が働く(HPの上限はない)。
 *   実装: Game.heal() の解決時に、増えた量が1以上のときだけ Game.healed(p, 増えた量) を呼ぶ(専用カウンター・累計管理なし)。
 *   他のカードによる自分の回復でも誘発する(汎用の回復札・聖域の守護者など)。回復時効果の中で起きた回復では誘発しない(連鎖しない)。
 *   同名の回復時効果は、1ターンに1度まで(Game.limitUsed 'teaH_<id>')。共通回復(自分と相手)は、自分→相手の順に別々の回復として解決する。相手に回復時効果を持つ札があれば、相手側でも同じ規則で働く。
 * 【ループ防止】回収は1ターン合計2枚、展開(手札から特殊召喚)は1ターン1体、伏せは1ターン1枚まで。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const TEAL = (i) => !!i.def.tea && !i.def.extra;   // 復興の灯の下級
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '茶', tea: true }, o));
const TUNE = (typeof process !== 'undefined' && process.env && process.env.TEA_TUNE) ? JSON.parse(process.env.TEA_TUNE) : {};   // 検証用
const HEAL = TUNE.heal != null ? TUNE.heal : 100;   // 共通回復の量
const gravePool = (g, p, f) => (g.graveDenied(p) ? [] : g.p[p].grave.filter(f));
const lim = (g, p, key, max) => g.limitUsed(p, key) < max;
const healers = (g, p) => g.p[p].field.filter((m) => !m.ctrl && m.def.monster.onHeal);
const both = (g, p, amt) => { g.heal(p, amt); g.heal(1 - p, amt); g.stat('teaBoth', p); };   // 自分→相手の順
const selfHeal = (g, p, amt) => { g.heal(p, amt); };
const drawN = (g, p, n) => { const k = Math.min(n, g.p[p].deck.length); if (k > 0) { g.draw(p, k); g.stat('teaDraw', p, k); } };
const salvage = (g, p) => { if (!lim(g, p, 'teaSalv', 2) || g.graveLimited(p)) return false; const l = U(gravePool(g, p, (i) => i.def.tea)); if (!l.length) return false; const t = g.pick(p, 'card', '回収する街角のカードを選択', l); if (t && g.salvageInst(p, g.p[p].grave.find((i) => i.id === t.id))) { g.limitInc(p, 'teaSalv'); g.stat('teaSalv', p); return true; } return false; };
const searchTea = (g, p) => { if (g.deckHas(p, TEAL)) { g.search(p, TEAL); g.stat('teaSearch', p); } };
const okSalv = (g, p) => gravePool(g, p, (i) => i.def.tea).length > 0 && !g.graveLimited(p) && lim(g, p, 'teaSalv', 2);
const okSearch = (g, p) => g.deckHas(p, TEAL);
const ownMons = (g, p) => g.p[p].field.filter((m) => !m.ctrl);
const buffOne = (g, p, d, amt, perm) => { const l = ownMons(g, p).filter((m) => g.atk(m) + amt <= 400); if (!l.length) return; const t = l.length === 1 ? l[0] : g.pick(p, 'buff', '強化する味方を選択', l, { def: d, k: 'M' }); if (t) g.addMod(t, amt, perm); };
const weakenOne = (g, p, d, amt, perm) => { const l = g.p[1 - p].field.filter((m) => !g.immune(m) && g.atk(m) > 0); if (!l.length) return; const t = g.pick(p, 'debuff', 'ATKを下げる相手を選択', l, { def: d, k: 'M' }); if (t) g.addMod(t, -amt, perm); };
const foeAtkOk = (g, p) => g.p[1 - p].field.some((m) => !g.immune(m) && g.atk(m) > 0);
const nTea = (g, p) => g.p[p].field.filter((m) => !m.ctrl && m.def.tea).length;
const healAmt = (g, p) => HEAL + (nTea(g, p) >= 3 ? 50 : 0);   // 看護師: 街角の召喚体が3体以上なら回復量+50

/* monster: {kind,text,hint,sum:{ok,act}(召喚時),heal:{ok,act}(回復時),selfBonus,aura} */
const mkM = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, opt: true,
  on: s.sum ? { SUMMON: (g, m, ev) => ev.mon === m && s.sum.ok(g, m.owner, m) } : {},
  resolve: (g, c) => { if (s.sum && s.sum.ok(g, c.player, c.mon)) s.sum.act(g, c); },
  onHeal: s.heal ? { ok: s.heal.ok, act: s.heal.act } : undefined, aura: s.aura });
const mkS = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, can: (g, c) => s.ok(g, c.player), resolve: (g, c) => { if (s.ok(g, c.player)) s.act(g, c); } });
const whenAtk = (g, c) => c.ev.player !== c.player && c.ev.attacker.onField;
const mkT = (s) => ({ kind: s.kind, trig: s.trig || 'attack', text: s.text, hint: s.hint, cond: (g, c) => (s.when ? s.when(g, c) : whenAtk(g, c)) && (!s.ok || s.ok(g, c.player)), resolve: (g, c) => { if (!s.ok || s.ok(g, c.player)) s.act(g, c); } });
const low = (o) => def(Object.assign({ n: {} }, o));
const T_ATK = (txt, amt) => mkT({ kind: 'debuff', text: `相手の攻撃宣言時：自分のHPを100回復し、攻撃してきたモンスターのATKをこのターン-${amt}する。`, act: (g, c) => { selfHeal(g, c.player, 100); g.addMod(c.ev.attacker, -amt, false); } });
const T_LOST = () => mkT({ kind: 'heal', trig: 'destroyed', when: (g, c) => c.ev.player === c.player, text: '自分の召喚体が破壊されたとき：自分のHPを100回復する。', act: (g, c) => selfHeal(g, c.player, 100) });
const T_SUMMON = () => mkT({ kind: 'heal', trig: 'summon', when: (g, c) => c.ev.player !== c.player && c.ev.mon.onField, text: '相手の召喚時：自分のHPを100回復する。', act: (g, c) => selfHeal(g, c.player, 100) });
const SUM_HEAL = { ok: () => true, act: (g, c) => selfHeal(g, c.player, 100) };
const TXT_SUM_HEAL = '召喚時：自分のHPを100回復する。(同名1ターン1度)\n';
const HT = '【回復時】自分のHPが増えたとき：';

/* ① 街角の給仕: 回復を手札に変える */
low({ id: 'tpwaiter', name: '街角の給仕', atk: 50,
  monster: mkM({ kind: 'draw', text: TXT_SUM_HEAL + HT + '自分の手札が3枚以下なら、カードを1枚引く。(同名1ターン1度)', sum: SUM_HEAL, heal: { ok: (g, m) => g.p[m.owner].hand.length <= 3 && g.p[m.owner].deck.length > 0, act: (g, m) => drawN(g, m.owner, 1) } }),
  magic: mkS({ kind: 'heal', ok: () => true, text: `自分と相手のHPを${HEAL}回復する。`, act: (g, c) => both(g, c.player, HEAL) }),
  trap: T_ATK('', 100) });
/* ② 菓子職人: 回復をATKに変える */
low({ id: 'tpbaker', name: '菓子職人', atk: 100,
  monster: mkM({ kind: 'buff', text: TXT_SUM_HEAL + HT + '自分の召喚体1体のATKを永続+100する。(ATK400まで)(同名1ターン1度)', sum: SUM_HEAL, heal: { ok: (g, m) => ownMons(g, m.owner).some((x) => g.atk(x) + 100 <= 400), act: (g, m) => buffOne(g, m.owner, m.def, 100, true) } }),
  magic: mkS({ kind: 'heal', ok: () => true, text: '自分のHPを150回復する。', act: (g, c) => selfHeal(g, c.player, 150) }),
  trap: T_SUMMON() });
/* ③ 午後の淑女: 共通回復の起点 */
low({ id: 'tplady', name: '午後の淑女', atk: 100,
  monster: mkM({ kind: 'heal', text: `召喚時：自分と相手のHPを${HEAL}回復する。(同名1ターン1度)\n` + HT + '自分の場に「平穏の住人」(ATK50)を1体出す。(同名1ターン1度)', sum: { ok: () => true, act: (g, c) => both(g, c.player, healAmt(g, c.player)) },
    heal: { ok: (g, m) => g.canSummon(m.owner), act: (g, m) => { if (g.summon(m.owner, g.mk('tptoken', m.owner), 'special')) g.stat('teaToken', m.owner); } } }),
  magic: mkS({ kind: 'heal', ok: () => true, text: `自分と相手のHPを${HEAL}回復する。`, act: (g, c) => both(g, c.player, HEAL) }),
  trap: mkT({ kind: 'debuff', text: '相手の攻撃宣言時：自分と相手のHPを100回復し、攻撃してきたモンスターのATKをこのターン-150する。', act: (g, c) => { both(g, c.player, 100); g.addMod(c.ev.attacker, -150, false); } }) });
/* ④ 休戦の案内人: 回復を墓地回収に変える */
low({ id: 'tpguide', name: '休戦の案内人', atk: 50,
  monster: mkM({ kind: 'revive', hint: 'card', text: TXT_SUM_HEAL + HT + '自分の墓地の街角のカード1枚を手札に加える。(同名1ターン1度)', sum: SUM_HEAL, heal: { ok: (g, m) => okSalv(g, m.owner), act: (g, m) => salvage(g, m.owner) } }),
  magic: mkS({ kind: 'revive', hint: 'card', ok: okSalv, text: '自分の墓地の街角のカード1枚を手札に加える。', act: (g, c) => salvage(g, c.player) }),
  trap: T_LOST() });
/* ⑤ 甘味の見習い: 回復を展開に変える */
low({ id: 'tpapprentice', name: '甘味の見習い', atk: 50,
  monster: mkM({ kind: 'search', hint: 'card', text: '召喚時：デッキから街角の下級1枚を手札に加える。(同名1ターン1度)\n' + HT + '手札の街角の下級1体を場に出す。手札になければ、デッキから街角の下級1枚を手札に加える。(同名1ターン1度)', sum: { ok: (g, p) => okSearch(g, p), act: (g, c) => searchTea(g, c.player) },
    heal: { ok: (g, m) => { const p = m.owner; return (g.canSummon(p) && g.p[p].hand.some(TEAL)) || (g.p[p].hand.length <= 4 && okSearch(g, p)); },
      act: (g, m) => { const p = m.owner; const l = U(g.p[p].hand.filter(TEAL)); if (g.canSummon(p) && l.length && lim(g, p, 'teaRep', 1)) { const t = l.length === 1 ? l[0] : g.pick(p, 'card', '場に出す街角の下級を選択', l); const inst = t && g.p[p].hand.find((i) => i.id === t.id); if (inst && g.summon(p, inst, 'special')) { g.limitInc(p, 'teaRep'); g.stat('teaRep', p); return; } } if (g.p[p].hand.length <= 4) searchTea(g, p); } } }),
  magic: mkS({ kind: 'search', hint: 'card', ok: okSearch, text: 'デッキから街角の下級1枚を手札に加える。', act: (g, c) => searchTea(g, c.player) }),
  trap: T_ATK('', 100) });
/* ⑥ 銀盆の執事: 回復を守りに変える */
low({ id: 'tpbutler', name: '銀盆の執事', atk: 100,
  monster: mkM({ kind: 'util', hint: 'card', text: TXT_SUM_HEAL + HT + '自分の伏せ仕掛けが2枚以下なら、デッキから街角の下級1枚を仕掛けとして伏せる。(同名1ターン1度)', sum: SUM_HEAL, heal: { ok: (g, m) => g.p[m.owner].traps.length <= 2 && g.deckHas(m.owner, TEAL) && lim(g, m.owner, 'teaSet', 1), act: (g, m) => { if (g.setFromDeck(m.owner, TEAL)) g.limitInc(m.owner, 'teaSet'); } } }),
  magic: mkS({ kind: 'util', hint: 'card', ok: (g, p) => g.deckHas(p, TEAL) && lim(g, p, 'teaSet', 1), text: 'デッキから街角の下級1枚を、仕掛けとして伏せる。', act: (g, c) => { if (g.setFromDeck(c.player, TEAL)) g.limitInc(c.player, 'teaSet'); } }),
  trap: T_ATK('', 100) });
/* ⑦ 優雅な客人: 共通回復と、小さな追加利益 */
low({ id: 'tpguest', name: '優雅な客人', atk: 50,
  monster: mkM({ kind: 'heal', text: `召喚時：自分と相手のHPを${HEAL}回復する。自分の場に回復時効果を持つ召喚体がいるなら、さらに自分のHPを50回復する。(同名1ターン1度)\n` + HT + 'デッキの一番上のカードを、召喚できるなら場に出す。(同名1ターン1度)', sum: { ok: () => true, act: (g, c) => { both(g, c.player, HEAL); if (healers(g, c.player).some((m) => m !== c.mon)) selfHeal(g, c.player, 50); } },
    heal: { ok: (g, m) => g.canSummon(m.owner) && g.p[m.owner].deck.length > 0 && !g.p[m.owner].deck[0].def.extra, act: (g, m) => { const p = m.owner, top = g.p[p].deck[0]; if (top && g.canSummon(p) && g.summon(p, top, 'special')) g.stat('teaTop', p); } } }),
  magic: mkS({ kind: 'heal', ok: () => true, text: `自分と相手のHPを${HEAL}回復する。`, act: (g, c) => both(g, c.player, HEAL) }),
  trap: T_SUMMON() });
/* ⑧ 平穏の看護師: 共通回復の増量と守り */
low({ id: 'tpnurse', name: '平穏の看護師', atk: 0,
  monster: mkM({ kind: 'heal', text: `召喚時：自分と相手のHPを${HEAL}回復する。自分の場に街角の召喚体が3体以上いるなら、回復量は${HEAL + 50}になる。(同名1ターン1度)\n` + HT + '自分の召喚体1体に、効果で破壊されない耐性(1回)を与える。(同名1ターン1度)', sum: { ok: () => true, act: (g, c) => both(g, c.player, healAmt(g, c.player)) },
    heal: { ok: (g, m) => ownMons(g, m.owner).some((x) => !(x.guard > 0)), act: (g, m) => { const l = ownMons(g, m.owner).filter((x) => !(x.guard > 0)); const t = l.length === 1 ? l[0] : g.pick(m.owner, 'buff', '耐性を与える味方を選択', l, { def: m.def, k: 'M' }); if (t) t.guard = (t.guard || 0) + 1; } } }),
  magic: mkS({ kind: 'heal', ok: () => true, text: `自分と相手のHPを${HEAL}回復する。自分の場に街角の召喚体が3体以上いるなら、回復量は${HEAL + 50}になる。`, act: (g, c) => both(g, c.player, healAmt(g, c.player)) }),
  trap: T_LOST() });

/* ===== 無所属(汎)・ライフポイントを使うカード(v3.20): HPを「払って」打点に変える(コスト。ダメージではない=軽減・防壁を通らない)。復興の灯の穴埋め候補 ===== */
const gen = (o) => raw.push(Object.assign({ theme: '汎', n: {} }, o));
const canPay = (g, p, n) => g.p[p].hp > n;   // 払えるのは、HPが払う額より多いときだけ(ちょうど0にはならない)
const gTrapAtk = (c) => c.ev.player !== c.player && c.ev.attacker.onField;
/* ① 捨て身の闘士: ATK0。召喚時にHPを300支払い、ATK300になる */
gen({ id: 'lpgladiator', name: '捨て身の闘士', atk: 0,
  monster: { kind: 'buff', opt: true, text: '召喚時：自分のHPを300支払い(HPが300より多いときだけ)、このカードのATKを300にする。',
    on: { SUMMON: (g, m, ev) => ev.mon === m && canPay(g, m.owner, 300) },
    resolve: (g, c) => { if (c.mon && c.mon.onField && canPay(g, c.player, 300) && g.loseHp(c.player, 300)) { g.addMod(c.mon, 300, true); g.stat('lpPay', c.player, 300); } } },
  magic: { kind: 'buff', hint: 'buff', text: '自分のHPを300支払い(HPが300より多いときだけ)、自分のモンスター1体のATKをこのターン+300する。',
    can: (g, c) => canPay(g, c.player, 300) && g.p[c.player].field.some((m) => !m.ctrl),
    resolve: (g, c) => { const l = g.p[c.player].field.filter((m) => !m.ctrl); if (!l.length || !canPay(g, c.player, 300)) return; const t = l.length === 1 ? l[0] : g.pick(c.player, 'buff', '強化する味方を選択', l, { def: c.def, k: 'M' }); if (t && g.loseHp(c.player, 300)) { g.addMod(t, 300, false); g.stat('lpPay', c.player, 300); } } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：自分のHPを200支払い(HPが200より多いときだけ)、攻撃してきたモンスターのATKをこのターン-300する。',
    cond: (g, c) => gTrapAtk(c) && canPay(g, c.player, 200), resolve: (g, c) => { if (canPay(g, c.player, 200) && g.loseHp(c.player, 200)) { g.addMod(c.ev.attacker, -300, false); g.stat('lpPay', c.player, 200); } } } });

const selfS = (g, m, ev) => ev.mon === m;
const pay = (g, p, n) => { if (!canPay(g, p, n)) return false; const k = g.loseHp(p, n); if (k) g.stat('lpPay', p, k); return !!k; };
/* ② 命の両替商: HPを手札に変える */
gen({ id: 'lpchanger', name: '命の両替商', atk: 0,
  monster: { kind: 'draw', opt: true, text: '召喚時：自分のHPを300支払い(HPが300より多いときだけ)、カードを2枚引く。', on: { SUMMON: (g, m, ev) => ev.mon === m && canPay(g, m.owner, 300) && g.p[m.owner].deck.length > 0 },
    resolve: (g, c) => { if (g.p[c.player].deck.length > 0 && pay(g, c.player, 300)) g.draw(c.player, Math.min(2, g.p[c.player].deck.length)); } },
  magic: { kind: 'draw', text: '自分のHPを200支払い(HPが200より多いときだけ)、カードを1枚引く。', can: (g, c) => canPay(g, c.player, 200) && g.p[c.player].deck.length > 0,
    resolve: (g, c) => { if (g.p[c.player].deck.length > 0 && pay(g, c.player, 200)) g.draw(c.player, 1); } },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：自分のHPを100支払い(HPが100より多いときだけ)、カードを1枚引く。', cond: (g, c) => c.ev.player !== c.player && c.ev.mon.onField && canPay(g, c.player, 100) && g.p[c.player].deck.length > 0,
    resolve: (g, c) => { if (g.p[c.player].deck.length > 0 && pay(g, c.player, 100)) g.draw(c.player, 1); } } });
/* ③ 血の砲台: HPを効果ダメージに変える(数値は小さめ) */
gen({ id: 'lpcannon', name: '血の砲台', atk: 0,
  monster: { kind: 'burn', opt: true, text: '召喚時：自分のHPを200支払い(HPが200より多いときだけ)、相手に200の効果ダメージを与える。', on: { SUMMON: (g, m, ev) => ev.mon === m && canPay(g, m.owner, 200) },
    resolve: (g, c) => { if (pay(g, c.player, 200)) g.burn(1 - c.player, 200); } },
  magic: { kind: 'burn', text: '自分のHPを300支払い(HPが300より多いときだけ)、相手に300の効果ダメージを与える。', can: (g, c) => canPay(g, c.player, 300),
    resolve: (g, c) => { if (pay(g, c.player, 300)) g.burn(1 - c.player, 300); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手のダイレクトアタック宣言時：自分のHPを200支払い(HPが200より多いときだけ)、攻撃を無効にし、相手に200の効果ダメージを与える。', cond: (g, c) => gTrapAtk(c) && !c.ev.target && canPay(g, c.player, 200),
    resolve: (g, c) => { if (pay(g, c.player, 200)) { c.ev.negated = true; g.burn(1 - c.player, 200); } } } });
/* ④ 命の再起: HPを墓地の回収・蘇生に変える */
const anyG = (g, p) => gravePool(g, p, (i) => !i.def.token);
gen({ id: 'lprevive', name: '命の再起', atk: 0,
  monster: { kind: 'revive', opt: true, text: '召喚時：自分のHPを400支払い(HPが400より多いときだけ)、自分の墓地のモンスター1体を場に出す。', on: { SUMMON: (g, m, ev) => ev.mon === m && canPay(g, m.owner, 400) && g.canSummon(m.owner) && anyG(g, m.owner).some((i) => g.revivable(i)) },
    resolve: (g, c) => { if (g.canSummon(c.player) && canPay(g, c.player, 400)) { const l = anyG(g, c.player).filter((i) => g.revivable(i)); if (l.length && pay(g, c.player, 400)) g.revive(c.player, (i) => !i.def.token); } } },
  magic: { kind: 'revive', hint: 'card', text: '自分のHPを300支払い(HPが300より多いときだけ)、自分の墓地のカード1枚を手札に加える。', can: (g, c) => canPay(g, c.player, 300) && anyG(g, c.player).length > 0 && !g.graveLimited(c.player),
    resolve: (g, c) => { const l = W3.uniqById(anyG(g, c.player)); if (!l.length || !canPay(g, c.player, 300)) return; const t = g.pick(c.player, 'card', '回収するカードを選択', l); const inst = t && g.p[c.player].grave.find((i) => i.id === t.id); if (inst && pay(g, c.player, 300)) g.salvageInst(c.player, inst); } },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分のHPを200支払い(HPが200より多いときだけ)、そのモンスターを手札に戻す。', hint: 'card',
    cond: (g, c) => c.ev.player === c.player && canPay(g, c.player, 200) && !g.graveLimited(c.player) && !!c.ev.mon && !!c.ev.mon.inst && c.ev.mon.inst.zone === 'grave' && !c.ev.mon.def.token,
    resolve: (g, c) => { const inst = c.ev.mon && c.ev.mon.inst; if (inst && inst.zone === 'grave' && pay(g, c.player, 200)) g.salvageInst(c.player, inst); } } });

/* 午後の淑女のトークン(デッキには入らない)。街角の下級ではない(回収・サーチ・合成素材の対象外) */
raw.push({ id: 'tptoken', name: '平穏の住人', theme: '茶', atk: 50, token: true, n: {},
  monster: { kind: 'none', text: '効果なし。場を離れると消える(墓地へ行かない)。' },
  magic: { kind: 'util', text: '(使用不可)', can: () => false, resolve: () => {} },
  trap: { kind: 'x', trig: 'attack', text: '(使用不可)', cond: () => false, resolve: () => {} } });

/* ===== エクストラ4種(召喚専用) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '茶', tea: true, magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (n) => ({ theme: '茶', n, noReuse: true, atkCap: 400, exclusive: true, cap: 10 });
const fuseOn = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const xm = (o) => Object.assign({ opt: true }, o);
xdef({ id: 'xtqueen', name: '戦後の旗手', atk: 200, extra: X(2), n: {},
  monster: xm({ kind: 'heal', text: `【合成: 街角の下級2体】\n合成召喚時：自分と相手のHPを${HEAL}回復する。\n${HT}このカードのATKを永続+50する。(ATK400まで)(同名1ターン1度)`, on: { SUMMON: fuseOn }, resolve: (g, c) => both(g, c.player, HEAL),
    onHeal: { ok: (g, m) => g.atk(m) + 50 <= 400, act: (g, m) => g.addMod(m, 50, true) } }) });
xdef({ id: 'xtmarquis', name: '平穏の侯爵', atk: 200, extra: X(2), n: {},
  monster: xm({ kind: 'debuff', text: `【合成: 街角の下級2体】\n${HT}相手の召喚体1体のATKを永続-100する。(同名1ターン1度)`, on: {}, resolve: () => {},
    onHeal: { ok: (g, m) => foeAtkOk(g, m.owner), act: (g, m) => weakenOne(g, m.owner, m.def, 100, true) } }) });
xdef({ id: 'xtfeast', name: '祝宴の主', atk: 250, extra: X(3), n: {},
  monster: xm({ kind: 'draw', text: `【合成: 街角の下級3体】\n${HT}自分の手札が2枚以下ならカードを1枚引く。そうでなければ、自分の墓地の街角のカード1枚を手札に加える。(同名1ターン1度)`, on: {}, resolve: () => {},
    onHeal: { ok: (g, m) => (g.p[m.owner].hand.length <= 2 && g.p[m.owner].deck.length > 0) || okSalv(g, m.owner), act: (g, m) => { if (g.p[m.owner].hand.length <= 2 && g.p[m.owner].deck.length > 0) drawN(g, m.owner, 1); else salvage(g, m.owner); } } }) });
xdef({ id: 'xtgarden', name: '永休の庭園主', atk: 300, extra: X(3), n: {},
  monster: xm({ kind: 'heal', text: `【合成: 街角の下級3体】\n合成召喚時：自分と相手のHPを${HEAL}回復する。\n自分の場の、このカード以外の街角の召喚体全てのATK+50。`, on: { SUMMON: fuseOn }, resolve: (g, c) => both(g, c.player, HEAL),
    aura: (g, m, f) => (m.def.tea ? 50 : 0) }) });

W3.TEA_DEFS = raw; W3.TEA_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.TEA_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
