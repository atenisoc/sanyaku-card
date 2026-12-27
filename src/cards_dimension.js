/* 次元*ウロボロス (v3.16 作り直し): 「たった1種類の札『Ｓ・Ｕ』を、徹底的に使いまわす。」
 * 看板は「Ｓ・Ｕ」(ATK0・3枚)。効果は【帰還】(戻ること自体)だけ。戻ったときの追加効果も、呪文・仕掛けの効果もない。呪いの札のコスト(自分の召喚体を破壊)や、墓地を除外して働く札の「餌」として使いつぶされるのが仕事。
 *   使いつぶされたＳ・Ｕは、墓地から除外されると、次の自分のターンに場へ戻る(【帰還】。戻ったときの追加効果はない)。→ また呪いで壊せる。
 * Ｓ・Ｕは呪いカテゴリではない(呪いの蘇生・墓地送りの対象にならない)。あくまで、呪いの効果を発動するための餌と、墓地を除外する札の餌。
 * 【帰還】(monster.comeback): 除外された次の(最初の)自分のターン開始時に、特殊召喚で場に戻る。場に戻れないとき(場がいっぱいなど)は墓地へ送る(engine.comebacks)。
 *   場・手札・墓地・山札のどこから除外された札も戻る。トークンは戻らない。
 * 【墓地のＳ・Ｕを除外する】次元の札の呪文・仕掛け・召喚時効果のコスト。Ｓ・Ｕが帰還するので、実質的にコストは「1ターン遅れ」だけ。
 * 【生贄の突撃】星喰らいの縺ｮ縺(ATK300)は、攻撃するたびに自分の場のほかの召喚体1体を破壊しなければならない(デメリットアタッカー。Ｓ・Ｕが餌になる)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player, returned = (g, m, ev) => ev.mon === m && ev.from === 'banish', summoned = (g, m, ev) => ev.mon === m;
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '次', dim: true, n: {} }, o));
const DUST = 'dmdust', isDust = (i) => i.def.id === DUST;
const graveDust = (g, p) => (g.graveDenied(p) ? [] : g.p[p].grave.filter(isDust));
const hasDust = (g, p) => graveDust(g, p).length > 0;
const deckDust = (g, p) => g.p[p].deck.some(isDust);
const exileDust = (g, c, k) => {
  const l = graveDust(g, c.player); if (!l.length) return false;
  const inst = l[0]; g.banishInst(inst); g.stat('dmExile', c.player); return true;
};
const canExile = (g, c) => hasDust(g, c.player);
const handOk = (g, c) => g.p[c.player].hand.length > 0;   // 手札を1枚捨てるコスト(この札は使用中で、手札に残っていない)
const salvageDust = (g, p, n) => { for (let k = 0; k < n; k++) { const l = graveDust(g, p); if (!l.length) break; if (!g.salvageInst(p, l[0])) break; } };
const fx = {
  draw: (g, p) => { if (g.p[p].deck.length > 0) g.draw(p, 1); },
  searchDust: (g, p) => { if (deckDust(g, p)) g.search(p, isDust); },
  milDust: (g, p) => { const i = g.p[p].deck.find(isDust); if (i) g.move(i, 'grave'); },
  exDust: (g, c) => { const i = g.p[c.player].deck.find(isDust); if (i) { g.banishInst(i); g.stat('dmExile', c.player); return true; } return exileDust(g, c, 'S'); },   // 山札のＳ・Ｕを除外(無ければ墓地から)
};
const targ = (g, c) => foe(g, c).filter((m) => !g.immune(m));

/* ---- 看板: Ｓ・Ｕ ---- */
def({ id: 'dmdust', name: 'Ｓ・Ｕ', atk: 0,
  monster: { kind: 'dimsend', comeback: true, text: '【帰還】このカードが除外されたとき、次の自分のターンの開始時に、特殊召喚で場に戻る。' },
  magic: { kind: 'none', text: '(このカードに呪文の効果はない)', can: () => false, resolve: () => {} },
  trap: { kind: 'none', trig: 'summon', text: '(このカードに仕掛けの効果はない)', cond: () => false, resolve: () => {} } });

/* ---- Ｂ・Ｕ: 除外されると、お互いの山札を削る ---- */
def({ id: 'dmbu', name: 'Ｂ・Ｕ', atk: 0,
  monster: { kind: 'mill', text: 'このカードが除外されたとき、お互いのデッキの上から3枚のカードを除外する。', onBanish: (g, inst) => { g.banishTop(inst.owner, 3, 'Ｂ・Ｕ'); g.banishTop(1 - inst.owner, 3, 'Ｂ・Ｕ'); } },
  magic: { kind: 'none', text: '(このカードに呪文の効果はない)', can: () => false, resolve: () => {} },
  trap: { kind: 'none', trig: 'summon', text: '(このカードに仕掛けの効果はない)', cond: () => false, resolve: () => {} } });

/* ---- 支援: 探す役 ---- */
def({ id: 'dmseeker', name: '次元の探索者', atk: 100,
  monster: { kind: 'search', hint: 'search', text: '召喚時：デッキから「Ｓ・Ｕ」1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && deckDust(g, m.owner) }, opt: true, resolve: (g, c) => { fx.searchDust(g, c.player); } },
  magic: { kind: 'selfmill', hint: 'draw', text: 'デッキか自分の墓地の「Ｓ・Ｕ」1枚を除外して、カードを1枚引く。', can: (g, c) => deckDust(g, c.player) || hasDust(g, c.player), resolve: (g, c) => { if (fx.exDust(g, c)) fx.draw(g, c.player); } },   // 2026-12-27: 墓地へ送る→除外する(除外→帰還がほとんど起きなかったため、除外する札を増やした)
  trap: { kind: 'search', trig: 'summon', text: '相手の召喚時：デッキから「Ｓ・Ｕ」1枚を手札に加える。', cond: (g, c) => oppAtk(c) && c.ev.mon.onField && deckDust(g, c.player), resolve: (g, c) => { fx.searchDust(g, c.player); } } });

/* ---- 支援: 墓地へ送る役 ---- */
def({ id: 'dmdrift', name: '虚空の吹きだまり', atk: 100,
  monster: { kind: 'selfmill', hint: 'draw', text: '召喚時：デッキか自分の墓地の「Ｓ・Ｕ」1枚を除外して、カードを1枚引く。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && (deckDust(g, m.owner) || hasDust(g, m.owner)) }, opt: true, resolve: (g, c) => { if (fx.exDust(g, c)) fx.draw(g, c.player); } },   // 2026-12-27: 墓地へ送る→除外する
  magic: { kind: 'selfmill', hint: 'draw', text: '手札を1枚捨てて、デッキから「Ｓ・Ｕ」1枚を墓地に送り、カードを2枚引く。', can: (g, c) => handOk(g, c) && deckDust(g, c.player) && g.p[c.player].deck.length > 1, resolve: (g, c) => { if (!handOk(g, c)) return; g.discardOwn(c.player, 1); fx.milDust(g, c.player); fx.draw(g, c.player); fx.draw(g, c.player); } },
  trap: { kind: 'selfmill', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の墓地の「Ｓ・Ｕ」1枚を除外して、カードを1枚引く。', cond: (g, c) => c.ev.player === c.player && hasDust(g, c.player), resolve: (g, c) => { if (exileDust(g, c, 'T')) fx.draw(g, c.player); } } });   // 2026-12-27: 呪いで壊したＳ・Ｕを、そのまま除外して帰還につなげる

/* ---- 支援: 補充役(墓地のＳ・Ｕを手札へ) ---- */
def({ id: 'dmcollect', name: '星屑の回収者', atk: 100,
  monster: { kind: 'salvage', hint: 'salvage', text: '召喚時：自分の墓地の「Ｓ・Ｕ」1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && hasDust(g, m.owner) }, opt: true, resolve: (g, c) => { salvageDust(g, c.player, 1); } },
  magic: { kind: 'salvage', hint: 'salvage', text: '手札を1枚捨てて、自分の墓地の「Ｓ・Ｕ」2枚を手札に加える。', can: (g, c) => handOk(g, c) && graveDust(g, c.player).length >= 2, resolve: (g, c) => { if (!handOk(g, c)) return; g.discardOwn(c.player, 1); salvageDust(g, c.player, 2); } },
  trap: { kind: 'salvage', trig: 'destroyed', text: '自分のモンスターが破壊されたとき：自分の墓地の「Ｓ・Ｕ」1枚を手札に加える。', cond: (g, c) => c.ev.player === c.player && hasDust(g, c.player), resolve: (g, c) => { salvageDust(g, c.player, 1); } } });

/* ---- 墓地を除外して働く役(Ｓ・Ｕが戻るので、除去を繰り返せる) ---- */
def({ id: 'dmeater', name: '虚無の喰らい手', atk: 100,
  monster: { kind: 'removal', hint: 'kill', text: '召喚時：自分の墓地の「Ｓ・Ｕ」1枚を除外して、相手のモンスター1体を破壊する。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && hasDust(g, m.owner) && g.p[1 - m.owner].field.some((t) => !g.immune(t)) }, opt: true, target: (g, c) => targ(g, c), resolve: (g, c) => { if (exileDust(g, c, 'M')) g.destroy(c.target, 'effect'); } },
  magic: { kind: 'bounce', hint: 'bounce', text: '自分の墓地の「Ｓ・Ｕ」1枚を除外して、相手のモンスター1体を手札に戻す。', can: (g, c) => canExile(g, c) && targ(g, c).length > 0, target: (g, c) => targ(g, c), resolve: (g, c) => { if (exileDust(g, c, 'S')) g.bounce(c.target); } },
  trap: { kind: 'removal', trig: 'attack', text: '相手の攻撃宣言時：自分の墓地の「Ｓ・Ｕ」1枚を除外して、攻撃してきたモンスターを破壊する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField && canExile(g, c) && !g.immune(c.ev.attacker), resolve: (g, c) => { if (c.ev.attacker.onField && exileDust(g, c, 'T')) g.destroy(c.ev.attacker, 'effect'); } } });

/* ---- 場から直接除外する役(2026-12-27 新規・No.959): 呪いの札と同じ「自分の召喚体を1体差し出す」形だが、破壊ではなく除外。呪いカテゴリではなく、破壊されたときの効果もない。
 *      Ｓ・Ｕを差し出せば次の自分のターンに帰還する(実質ただ)。Ｓ・Ｕ以外を差し出すと戻らない(本当に失う)ので、ほかのデッキでは使いにくい。 ---- */
const ferryList = (g, p, self) => g.p[p].field.filter((m) => m !== self && m.onField && !m.ctrl);
const ferryPay = (g, p, self, src) => { const l = ferryList(g, p, self); if (!l.length) return false; const t = l.length === 1 ? l[0] : g.pick(p, 'ferry', '除外する自分の召喚体を選択', l, src); if (!t) return false; if (!g.banishMon(t)) return false; g.stat('dmExile', p); return true; };
def({ id: 'dmferry', name: '彼方への渡し守', atk: 100,
  monster: { kind: 'draw', hint: 'draw', text: '召喚時：このカード以外の自分の召喚体1体を除外し、カードを1枚引く。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && ferryList(g, m.owner, m).length > 0 && g.p[m.owner].deck.length > 0 }, opt: true, resolve: (g, c) => { if (ferryPay(g, c.player, c.mon, { def: c.def, k: 'M' })) fx.draw(g, c.player); } },
  magic: { kind: 'bounce', hint: 'bounce', text: '自分の召喚体1体を除外し、相手のモンスター1体を手札に戻す。', can: (g, c) => ferryList(g, c.player, null).length > 0 && targ(g, c).length > 0, target: (g, c) => targ(g, c), resolve: (g, c) => { if (ferryPay(g, c.player, null, { def: c.def, k: 'S' }) && c.target && c.target.onField) g.bounce(c.target); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：自分の召喚体1体を除外し、その攻撃を無効にする。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField && ferryList(g, c.player, null).length > 0, resolve: (g, c) => { if (ferryPay(g, c.player, null, { def: c.def, k: 'T' })) c.ev.negated = true; } } });

/* ---- 打点: デメリットアタッカー ---- */
def({ id: 'dmraider', name: '星喰らいの縺ｮ縺', atk: 300,
  monster: { kind: 'sac', atkSac: true, text: '【生贄の突撃】このカードが攻撃するたびに、自分の場のほかの召喚体1体を破壊しなければならない。(壊せる召喚体がいないと攻撃できない)' },
  magic: { kind: 'buff', hint: 'buff', text: '自分の墓地の「Ｓ・Ｕ」1枚を除外して、自分のモンスター1体のATKをこのターン+300する。', can: (g, c) => canExile(g, c) && own(g, c).length > 0, resolve: (g, c) => { const l = own(g, c); if (!l.length || !exileDust(g, c, 'S')) return; const t = g.pick(c.player, 'buff', 'ATKを上げる対象を選択', l, { def: c.def, k: 'S' }); if (t) g.addMod(t, 300, false); } },
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：自分の墓地の「Ｓ・Ｕ」1枚を除外して、召喚されたモンスターのATKを永続-200する。', cond: (g, c) => oppAtk(c) && c.ev.mon.onField && canExile(g, c), resolve: (g, c) => { if (c.ev.mon.onField && exileDust(g, c, 'T')) g.addMod(c.ev.mon, -200, true); } } });

/* ======================================================================
 * 反逆の意志 (ネバー・サレンダー) (v3.16): 戦争で滅ぼされた近未来都市で、生き残った若者と小さなスクラップロボット達が抗う反乱。
 * 自分のLPが減るほど、同じカードの効果が強くなる(LP帯は4段階)。
 *   段階0 LP1000以上〜801 : ほぼ効果なし / 段階1 800〜401 : 1対1交換程度 / 段階2 400〜101 : 1枚分の得 / 段階3 100〜1 : 全体規模の反撃
 * 実装は「現在のLPを見て効果量と対象範囲を変えるだけ」。カウンター・継続監視・新しい状態フラグは持たない(回復すれば段階は自然に戻る)。
 * 効果は5つの型(remove/recover/rally/guard/pay)で組み、カードごとに「召喚・呪文・仕掛け」へ割り当てる。
 * 無限・暴走防止: 墓地回収は1ターン合計2枚、全体効果(段階3)は同名カード1ターン1度、LP支払いは「払って残りが1以上」のときだけ。 */
const NVC = (i) => !!i.def.nv, NVL = (i) => !!i.def.nv && !i.def.extra;
const tierOf = (g, p) => { const h = g.p[p].hp; return h > 800 ? 0 : h > 400 ? 1 : h > 100 ? 2 : 3; };
W3.nvTier = tierOf;
const LB = ['LP1000〜801', 'LP800〜401', 'LP400〜101', 'LP100〜1'];
const nvDef = (o) => raw.push(Object.assign({ theme: '反', nv: true, n: {} }, o));
const nvFoes = (g, p) => g.p[1 - p].field.filter((m) => !g.immune(m));
const nvGravePool = (g, p) => (g.graveDenied(p) || g.graveLimited(p) || g.limitUsed(p, 'nvSalv') >= 2 ? [] : g.p[p].grave.filter(NVL));
const nvDraw = (g, p, n) => { const k = Math.min(n, g.p[p].deck.length); if (k > 0) g.draw(p, k); };
const nvSalv = (g, p, n) => { for (let i = 0; i < n; i++) { const l = W3.uniqById(nvGravePool(g, p)); if (!l.length) return; const t = g.pick(p, 'card', '回収する反逆軍のカードを選択', l); const inst = t && g.p[p].grave.find((x) => x.id === t.id); if (inst && g.salvageInst(p, inst)) g.limitInc(p, 'nvSalv'); else return; } };
const nvOwn = (g, p) => g.p[p].field.filter((m) => !m.ctrl);
const nvTierStat = (g, p, t) => g.stat('nvT' + t, p);
const nvText = (head, tiers) => head + (head ? '\n' : '') + tiers.map((s, i) => s ? '【' + LB[i] + '】' + s : '').filter(Boolean).join('\n');
/* 型: remove=相手への干渉 / recover=回収・ドロー / rally=味方の強化・保護 / guard=迎撃(攻撃宣言時の仕掛け専用) */
const FAM = {
  remove: { kind: 'removal', hint: 'kill', tiers: ['相手1体のATK-100(このターン)', '相手1体を手札に戻す', '相手1体を破壊', '相手全体を破壊し、1枚引く'],
    act: (g, p, t, tg) => { if (t === 0) { if (tg && tg.onField) g.addMod(tg, -100, false); } else if (t === 1) { if (tg && tg.onField && !g.immune(tg)) g.bounce(tg); } else if (t === 2) { if (tg && tg.onField && !g.immune(tg)) g.destroy(tg, 'effect'); } else { for (const m of nvFoes(g, p)) g.destroy(m, 'effect'); nvDraw(g, p, 1); } } },
  recover: { kind: 'salvage', hint: 'salvage', tiers: ['', '墓地から反逆軍1枚を回収', '反逆軍1枚を回収。手札2枚以下なら1枚引く', '反逆軍2枚を回収し、1枚引く'],
    act: (g, p, t) => { if (t === 1) nvSalv(g, p, 1); else if (t === 2) { nvSalv(g, p, 1); if (g.p[p].hand.length <= 2) nvDraw(g, p, 1); } else if (t === 3) { nvSalv(g, p, 2); nvDraw(g, p, 1); } } },
  rally: { kind: 'buff', hint: 'buff', tiers: ['', '味方1体のATK+100(このターン)', '味方1体のATK+200(このターン)', '味方全体のATK+300(このターン)、効果破壊を1回防ぐ'],
    act: (g, p, t) => { const l = nvOwn(g, p); if (!l.length) return; if (t === 1 || t === 2) { const m = g.pick(p, 'buff', '強化する召喚体を選択', l); if (m) g.addMod(m, t === 1 ? 100 : 200, false); } else if (t === 3) { for (const m of l) { g.addMod(m, 300, false); m.guard = (m.guard || 0) + 1; } } } },
  guard: { kind: 'negate', tiers: ['攻撃側のATK-100(このターン)', '攻撃を無効', '攻撃を無効、攻撃側のATK-200', '攻撃を無効、相手全体のATK-300(このターン)'],
    act: (g, p, t, tg, ev) => { if (t === 0) { if (ev.attacker.onField) g.addMod(ev.attacker, -100, false); return; } ev.negated = true; if (t === 2 && ev.attacker.onField) g.addMod(ev.attacker, -200, false); if (t === 3) for (const m of nvFoes(g, p)) g.addMod(m, -300, false); } },
};
/* 全体効果(段階3)は同名カード1ターン1度 */
const nvRun = (g, c, fam, tgt) => { const p = c.player; let t = tierOf(g, p);
  if (fam === 'remove') { if (g.limitUsed(p, 'nvRem') >= 1) t = Math.min(t, 0); else if (t >= 1) g.limitInc(p, 'nvRem'); }   // 除去は1ターンに1回まで(2回目は弱い効果になる)
  nvTierStat(g, p, t); if (t === 3 && fam === 'remove') { const key = 'nv3_' + c.def.id; if (g.limitUsed(p, key) >= 1) { FAM[fam].act(g, p, 2, tgt || nvFoes(g, p)[0], c.ev); return; } g.limitInc(p, key); } FAM[fam].act(g, p, t, tgt, c.ev); };
const nvS = (fam) => ({ kind: FAM[fam].kind, hint: FAM[fam].hint, text: nvText('召喚時：', FAM[fam].tiers), on: { SUMMON: (g, m, ev) => ev.mon === m && (fam !== 'remove' || nvFoes(g, m.owner).length > 0) }, opt: true,
  target: fam === 'remove' ? (g, c) => nvFoes(g, c.player) : undefined, resolve: (g, c) => nvRun(g, c, fam, c.target) });
const nvM = (fam) => ({ kind: FAM[fam].kind, hint: FAM[fam].hint, text: nvText('', FAM[fam].tiers), can: (g, c) => fam === 'remove' ? nvFoes(g, c.player).length > 0 : fam === 'rally' ? nvOwn(g, c.player).length > 0 : true,
  target: fam === 'remove' ? (g, c) => nvFoes(g, c.player) : undefined, resolve: (g, c) => nvRun(g, c, fam, c.target) });
/* 仕掛け: guard=相手の攻撃宣言時 / removeS=相手の召喚時(召喚された召喚体が対象) / recoverD=自分の召喚体が破壊されたとき */
const nvT = (kind) => kind === 'guard' ? { kind: 'negate', trig: 'attack', text: nvText('相手の攻撃宣言時：', FAM.guard.tiers), cond: (g, c) => c.ev.player !== c.player && c.ev.attacker.onField, resolve: (g, c) => nvRun(g, c, 'guard') }
  : kind === 'remove' ? { kind: 'removal', trig: 'summon', text: nvText('相手の召喚時、その召喚体に：', ['ATK-100(このターン)', '手札に戻す', '破壊', '相手全体を破壊し、1枚引く']), cond: (g, c) => c.ev.player !== c.player && c.ev.mon.onField && !g.immune(c.ev.mon), resolve: (g, c) => nvRun(g, c, 'remove', c.ev.mon) }
  : { kind: 'salvage', trig: 'destroyed', text: nvText('自分の召喚体の破壊時：', FAM.recover.tiers), cond: (g, c) => c.ev.player === c.player, resolve: (g, c) => nvRun(g, c, 'recover') };
/* 自傷補助: LPを払って、小さな見返り(払って残りが1以上のときだけ。LPが減るので段階が進む) */
const nvPay = (cost, n, text) => ({ kind: 'draw', hint: 'draw', text: 'LP' + cost + '払う(1ターン1度)：' + text, can: (g, c) => g.p[c.player].hp - cost >= 1 && g.p[c.player].deck.length > 0 && g.limitUsed(c.player, 'nvPay') < 1, resolve: (g, c) => { if (g.p[c.player].hp - cost < 1 || g.limitUsed(c.player, 'nvPay') >= 1) return; g.limitInc(c.player, 'nvPay'); g.damage(c.player, cost); g.stat('nvPay', c.player, cost); nvDraw(g, c.player, n); if (tierOf(g, c.player) >= 2) nvSalv(g, c.player, 1); } });
const nvPayText = (n) => n + '枚引く。払った後のLPが400以下なら、さらに反逆軍1枚を回収。';

nvDef({ id: 'nvcmd', name: '抵抗軍の指揮者', atk: 100, monster: nvS('rally'), magic: nvM('recover'), trap: nvT('guard') });
nvDef({ id: 'nvrepair', name: 'スクラップ修理工', atk: 100, monster: nvS('recover'), magic: nvM('rally'), trap: nvT('recover') });
nvDef({ id: 'nvspark', name: '火花散らしの小型ロボ', atk: 100, monster: nvS('remove'), magic: nvM('remove'), trap: nvT('remove') });
nvDef({ id: 'nvshield', name: '盾役の廃材ロボ', atk: 150, monster: nvS('rally'), magic: nvM('recover'), trap: nvT('guard') });
nvDef({ id: 'nvrush', name: '自爆まがいの突撃ロボ', atk: 150, monster: nvS('rally'), magic: nvPay(200, 2, nvPayText(2)), trap: nvT('guard') });
nvDef({ id: 'nvparts', name: '記録・部品回収担当ロボ', atk: 100, monster: nvS('recover'), magic: nvM('recover'), trap: nvT('recover') });
nvDef({ id: 'nvhero', name: '最後まで立つ反逆者', atk: 100, monster: Object.assign(nvS('remove'), { selfBonus: (g, m) => [0, 0, 100, 200][tierOf(g, m.owner)], text: '【LP400以下でATK+100、100以下で+200】\n' + nvText('召喚時：', FAM.remove.tiers) }), magic: nvM('rally'), trap: nvT('guard') });
nvDef({ id: 'nvlamp', name: '非常灯を背負う支援機', atk: 100, monster: nvS('rally'), magic: nvPay(100, 1, nvPayText(1)), trap: nvT('guard') });
nvDef({ id: 'nvboy', name: 'スラムの少年工兵', atk: 100, monster: nvS('recover'), magic: nvPay(100, 1, nvPayText(1)), trap: nvT('recover') });
nvDef({ id: 'nvbrute', name: '錆びた用心棒ロボ', atk: 200, monster: nvS('rally'), magic: nvM('remove'), trap: nvT('recover') });

/* ---- エクストラ: 寄せ集めの大型スクラップ機兵(LPが低いほど真価) ---- */
const nvNoM = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const nvNoT = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const nvFuse = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const nvX = (o) => nvDef(Object.assign({ magic: nvNoM, trap: nvNoT }, o));
nvX({ id: 'xnv1', name: '継ぎ接ぎの廃材兵', atk: 100, extra: { theme: '反', n: 2, noReuse: true, cap: 10 },
  monster: { kind: 'salvage', hint: 'salvage', text: '【合成: 反逆軍2体】LP400以下でATK+100、100以下で+300\n' + nvText('合成召喚時：', FAM.recover.tiers), selfBonus: (g, m) => [0, 0, 100, 300][tierOf(g, m.owner)], on: { SUMMON: nvFuse }, resolve: (g, c) => nvRun(g, c, 'recover') } });
nvX({ id: 'xnv2', name: '寄せ集めのスクラップ巨兵', atk: 200, extra: { theme: '反', n: 3, noReuse: true, cap: 10 },
  monster: { kind: 'removal', hint: 'kill', text: '【合成: 反逆軍3体】LP400以下でATK+200、100以下で+400\n' + nvText('合成召喚時：', FAM.remove.tiers), selfBonus: (g, m) => [0, 0, 200, 400][tierOf(g, m.owner)], on: { SUMMON: (g, m, ev) => nvFuse(g, m, ev) && nvFoes(g, m.owner).length > 0 }, target: (g, c) => nvFoes(g, c.player), resolve: (g, c) => nvRun(g, c, 'remove', c.target) } });
nvX({ id: 'xnv3', name: '最後の反撃機 ネバー・サレンダー', atk: 300, extra: { theme: '反', n: 3, need: ['nvhero'], noReuse: true, cap: 10 },
  monster: { kind: 'removal', hint: 'kill', text: '【合成: 「最後まで立つ反逆者」を含む反逆軍3体】LP400以下でATK+200、100以下で+400\n合成召喚時：LP400以下なら相手1体を破壊。100以下なら相手全体を破壊し、2枚引く', selfBonus: (g, m) => [0, 0, 200, 400][tierOf(g, m.owner)],
    on: { SUMMON: (g, m, ev) => nvFuse(g, m, ev) && tierOf(g, m.owner) >= 2 && nvFoes(g, m.owner).length > 0 }, target: (g, c) => nvFoes(g, c.player),
    resolve: (g, c) => { const p = c.player, t = tierOf(g, p); nvTierStat(g, p, t); if (t === 3) { for (const m of nvFoes(g, p)) g.destroy(m, 'effect'); nvDraw(g, p, 2); } else if (t === 2 && c.target && c.target.onField && !g.immune(c.target)) g.destroy(c.target, 'effect'); } } });

W3.DIM_DEFS = raw; W3.DIM_IDS = raw.map((d) => d.id);
})();
