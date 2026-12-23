/* AIテーマ「MOTHER SYSTEM / 終末演算」 (v2.0): AI端末10種 + 危険カード4種。元の定義には手を入れない(opts.ai)。
 * コンセプト: 基本ATK0。ATKでは戦わず、再利用・連鎖・変換・資源管理で勝つ。動かすほど山札と専用資源「電力」を削られ、自滅に近づく。
 * v3.23: 電力は廃止。効果はLP100〜150を払って使う(払って残るLPが1以上のときだけ)。負け筋はHP0と山札切れ。
 * 再生成(regenerate): 墓地のAIカードを手札へ戻す/使う効果。戻した(使った)カードには「再生成」フラグが付き、そのカードは二度と再生成できない(1枚につき1回)。さらに回収は1ターンに合計2枚まで。
 * 反応する効果は「自分がAI呪文(AIテーマの札を手札から呪文として使った)」に反応する(エンジンの MAGIC イベントを流用)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const own = (g, c) => g.p[c.player].field, foe = (g, c) => g.p[1 - c.player].field;
const oppAtk = (c) => c.ev.player !== c.player;
const isAI = (i) => i.def.theme === '電';
const DANGER = ['aioverclock', 'aireboot', 'aipatch', 'aifinal'];
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const SALV_CAP = 2;
const salvOk = (g, p) => g.limitUsed(p, 'asalv') < SALV_CAP;
const regenList = (g, p) => (salvOk(g, p) ? graveOf(g, p, (i) => isAI(i) && !i.regen) : []);   // 再生成できる墓地のAI(未フラグ)
const regen = (g, p, inst) => { if (!inst || inst.regen || !salvOk(g, p) || !g.salvageInst(p, inst)) return false; inst.regen = true; g.limitInc(p, 'asalv'); g.stat('regen', p); return true; };
const aiSpell = (g, m, ev) => ev.player === m.owner && ev.card && ev.card.def.theme === '電' && ev.field.includes(m.uid);
const aiOn = (g, p) => g.p[p].field.filter((m) => m.def.theme === '電').length;
const loot = (g, p) => { g.draw(p, 1); g.discard(p, 1); };
const rnd = (g, n) => { g.infoN++; return Math.floor(g.rng() * n); };
const drawN = (g, p, n) => { g.draw(p, n); g.stat('aDraw', p, n); };
const EXEC_FLOOR = +((typeof process !== 'undefined' && process.env && process.env.EXFLOOR) || 120);   // 実行機械のATK下限(電力が少なくても、最低限は戦える)
const raw = []; const def = (o) => raw.push(o);

/* ---- 端末(GPT・Claude・Gemini・Grok): 電力がどんなときでも使え、電力が苦しいときは逆転札になる ----
 * 呪文=電力が多いときに伸びる / 召喚(出陣)=電力が少ないときの展開 / 仕掛け=電力3以下だけのまくり札 */
const pwr = (g, p) => (g.p[p].power == null ? 0 : g.p[p].power);
const LOWPW = 3;
const zeroAI = (i) => isAI(i) && i.def.atk === 0 && !i.def.exec && !i.def.extra && !DANGER.includes(i.id) && i.id !== 'aimother';
const anyAI = (i) => isAI(i) && !i.def.extra && !DANGER.includes(i.id) && i.id !== 'aimother';
const endAttacks = (g, c) => { c.ev.negated = true; for (const m of g.p[c.ev.attacker.owner].field) if (!(m.def.monster.trapImmune && !m.ctrl)) m.attacked = true; };   // 今ターンの相手の攻撃をすべて終える
const reviveZeroAI = (g, p, d) => { const t = graveOf(g, p, (i) => zeroAI(i) && !i.regen); if (!t.length || !g.canSummon(p) || !salvOk(g, p)) return false; const pk = t.length === 1 ? t[0] : g.pick(p, 'card', '場に出すAI', t, { def: d, k: 'T' }); pk.regen = true; g.limitInc(p, 'asalv'); return !!g.reviveInst(p, pk); };

def({ id: 'aigpt', name: 'GPT・生成端末', theme: '電', atk: 0, n: { hi: 8, lo: 7, tlo: LOWPW },
  monster: { kind: 'recruit', opt: true, text: '出陣：召喚時、デッキからATK0のAI端末1体を場に出す。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => ev.mon === m && g.canSummon(m.owner) && g.deckHas(m.owner, zeroAI) },
    resolve: (g, c) => { if (g.recruit(c.player, zeroAI)) g.stat('aRecruit', c.player); },
    useful: (g, p) => g.p[p].field.length < 5 && g.deckHas(p, zeroAI) },
  magic: { kind: 'search', text: 'デッキからAIカード(MOTHERと危険カードを除く)1枚を手札に加える。', can: (g, c) => g.deckHas(c.player, anyAI), resolve: (g, c) => { if (g.search(c.player, anyAI)) g.stat('aSearch', c.player); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にする。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField,
    resolve: (g, c) => { c.ev.negated = true; g.stat('aGptTrap', c.player); } } });

def({ id: 'aiclaude', name: 'Claude・推論端末', theme: '電', atk: 0, n: { hi: 6, lo: 4, tlo: LOWPW },
  monster: { kind: 'search', text: '変換：召喚時、手札1枚を墓地へ送り、デッキからAIカード(MOTHERと危険カードを除く)1枚を手札に加える。', on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[m.owner].hand.length > 0 && g.deckHas(m.owner, anyAI) },
    resolve: (g, c) => { const p = c.player; const pk = g.pick(p, 'discard', '変換: 墓地へ送る手札を選択', U(g.p[p].hand), { def: c.def, k: 'M' }); const inst = g.p[p].hand.find((i) => i.id === pk.id); if (inst) { g.move(inst, 'grave'); g.stat('convert', p); } if (g.search(p, anyAI)) g.stat('aSearch', p); },
    useful: (g, p) => g.p[p].hand.length > 1 && g.deckHas(p, anyAI) },
  magic: { kind: 'search', text: 'デッキからAIカード(MOTHERと危険カードを除く)1枚を手札に加える。', can: (g, c) => g.deckHas(c.player, anyAI), resolve: (g, c) => { if (g.search(c.player, anyAI)) g.stat('aSearch', c.player); } },
  trap: { kind: 'negate', trig: 'activate', text: '相手が魔法を発動したとき：その効果を無効にする。(1ターンに1度)', cond: (g, c) => c.link.kind === 'magic' && g.limitUsed(c.player, 'aclaudeT') < 1, resolve: (g, c) => { g.limitInc(c.player, 'aclaudeT'); c.link.negated = true; g.stat('aComeback', c.player); } } });

def({ id: 'aigemini', name: 'Gemini・並列端末', theme: '電', atk: 0, n: { hi: 7, lo: 5, tlo: LOWPW, back: 2 },
  monster: { kind: 'revive', hint: 'card', text: '並列：召喚時、自分の墓地のATK0のAI端末1体を場に出す。(再生成済みのカードは対象外・再生成は1ターンに合計2枚まで)', on: { SUMMON: (g, m, ev) => ev.mon === m },
    target: (g, c) => (g.canSummon(c.player) && salvOk(g, c.player) ? graveOf(g, c.player, (i) => zeroAI(i) && !i.regen) : []),
    resolve: (g, c) => { const t = c.target; t.regen = true; g.limitInc(c.player, 'asalv'); if (g.reviveInst(c.player, t)) g.stat('aComeback', c.player); },
    useful: (g, p) => g.p[p].field.length < 5 && salvOk(g, p) && graveOf(g, p, (i) => zeroAI(i) && !i.regen).length > 0 },
  magic: { kind: 'draw', text: 'カードを2枚引き、1枚捨てる。', can: (g, c) => g.p[c.player].deck.length > 4, resolve: (g, c) => { drawN(g, c.player, 2); g.discard(c.player, 1); } },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分のAI召喚体が破壊されたとき：カードを1枚引く。(1ターンに1度)', cond: (g, c) => c.ev.mon.owner === c.player && c.ev.mon.def.theme === '電' && g.limitUsed(c.player, 'agemback') < 1 && g.p[c.player].deck.length > 4,
    resolve: (g, c) => { g.limitInc(c.player, 'agemback'); drawN(g, c.player, 1); g.stat('aComeback', c.player); } } });

const grokFx = (g, p) => { const r = rnd(g, 3); if (r === 0) { g.stat('aBurn', p, 100); g.burn(1 - p, 100); } else if (r === 1) g.heal(p, 200); else drawN(g, p, 1); };
def({ id: 'aigrok', name: 'Grok・異常端末', theme: '電', atk: 0, n: { hi: 8, tlo: LOWPW },
  monster: { kind: 'power', text: '異常：召喚時、ダイスでLPを100〜300回復し、自分の山札の上から2枚を墓地へ送る。', on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[m.owner].deck.length > 6 },
    resolve: (g, c) => { const k = 1 + rnd(g, 3); g.heal(c.player, 100 * k); g.milled(c.player, 2); g.stat('aDice', c.player); },
    useful: (g, p) => g.p[p].hp <= 700 && g.p[p].deck.length > 8 },
  magic: { kind: 'burn', text: 'ランダムで「相手に100ダメージ／200回復／1枚ドロー」のどれか1つ。', resolve: (g, c) => { grokFx(g, c.player); } },
  trap: { kind: 'destroy', trig: 'attack', text: '相手の攻撃宣言時：その攻撃を無効にし、相手に100ダメージ。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField,
    resolve: (g, c) => { c.ev.negated = true; g.stat('aBurn', c.player, 100); g.burn(1 - c.player, 100); g.stat('aComeback', c.player); } } });

def({ id: 'aisearch', name: '検索エンジン', theme: '電', atk: 0, n: {},
  monster: { kind: 'search', hint: 'card', text: '召喚時：デッキからAIカード(MOTHERと危険カードを除く)1枚を手札に加える。', on: { SUMMON: (g, m, ev) => ev.mon === m },
    target: (g, c) => g.deckCands(c.player, (i) => isAI(i) && !DANGER.includes(i.id) && i.id !== 'aimother'), resolve: (g, c) => { if (g.search(c.player, (i) => i.id === c.target.id)) g.stat('aSearch', c.player); } },
  magic: { kind: 'search', hint: 'card', text: '自分の山札の上から3枚を見て、1枚を手札に加え、残りを墓地へ送る。', can: (g, c) => g.p[c.player].deck.length >= 5,
    resolve: (g, c) => { const P = g.p[c.player]; const top = P.deck.slice(0, 3); g.infoN++; const pk = g.pick(c.player, 'card', '手札に加えるカード', U(top), { def: c.def, k: 'S' }); const t = top.find((i) => i.id === pk.id); g.move(t, 'hand'); g.stat('aSearch', c.player); const rest = top.filter((i) => i !== t); for (const i of rest) g.move(i, 'grave'); g.stat('selfMill', c.player, rest.length); } },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：カードを1枚引き、1枚捨てる。', cond: (g, c) => oppAtk(c), resolve: (g, c) => loot(g, c.player) } });

def({ id: 'aicache', name: 'キャッシュメモリ', theme: '電', atk: 0, n: {},
  monster: { kind: 'revive', hint: 'card', text: '召喚時：墓地のAIカード1枚を手札に加える。(再生成済みのカードは戻せない)', on: { SUMMON: (g, m, ev) => ev.mon === m }, target: (g, c) => regenList(g, c.player), resolve: (g, c) => { regen(g, c.player, c.target); } },
  magic: { kind: 'copy', hint: 'card', text: '墓地のAIの呪文1枚(危険カードを除く)を、墓地に置いたまま再生成状態で使う。そのカードはもう再生成できない。', target: (g, c) => regenList(g, c.player).filter((i) => !DANGER.includes(i.id) && i.id !== 'aicache' && (!i.def.magic.target || i.def.magic.target(g, { player: c.player, src: i, def: i.def }).length) && (!i.def.magic.can || i.def.magic.can(g, { player: c.player, src: i, def: i.def }))),
    resolve: (g, c) => { const t = c.target; t.regen = true; g.stat('regen', c.player); g.stat('regenCast', c.player); g.copyMagic(c.player, t); } },
  trap: { kind: 'revive', hint: 'card', trig: 'destroyed', text: '自分の召喚体が破壊されたとき：墓地のAIカード1枚を手札に加える。', cond: (g, c) => c.ev.mon.owner === c.player, target: (g, c) => regenList(g, c.player), resolve: (g, c) => { regen(g, c.player, c.target); } } });

def({ id: 'aigpu', name: 'GPU演算炉', theme: '電', atk: 0, n: { lp: 100, dmg: 200, mill: 4 },
  monster: { kind: 'burn', text: '演算：自分がAI呪文を使ったとき、LP100を払って、相手に200ダメージ。(1ターンに1度)', on: { MAGIC: (g, m, ev) => aiSpell(g, m, ev) && g.hasLP(m.owner, m.def.n.lp) }, opt: true,
    resolve: (g, c) => { if (g.payLP(c.player, c.def.n.lp)) { g.stat('aBurn', c.player, c.def.n.dmg); g.burn(1 - c.player, c.def.n.dmg); } } },
  magic: { kind: 'selfmill', text: '自分の山札の上から4枚を墓地へ送る。その後、カードを1枚引く。', can: (g, c) => g.p[c.player].deck.length > 5, resolve: (g, c) => { g.milled(c.player, c.def.n.mill); drawN(g, c.player, 1); } },
  trap: { kind: 'burn', trig: 'attack', text: '相手の攻撃宣言時：相手に100ダメージ。', cond: (g, c) => oppAtk(c), resolve: (g, c) => { g.stat('aBurn', c.player, 100); g.burn(1 - c.player, 100); } } });

def({ id: 'aisecure', name: 'セキュリティAI', theme: '電', atk: 0, n: { lp: 150 },
  monster: { kind: 'freeze', hint: 'debuff', shield: { cap: 3 }, text: '防壁：場にいる間、自分が300以上のダメージを受けるたび、LP50を払って、そのダメージを半分にする。(1ターンに3回まで)　召喚時：自分の場にAIが2体以上いるなら、相手の召喚体1体を凍結する。', on: { SUMMON: (g, m, ev) => ev.mon === m && aiOn(g, m.owner) >= 2 }, target: (g, c) => foe(g, c).filter((m) => m.frozenUntil < g.turn + 1), resolve: (g, c) => g.freeze(c.target) },
  magic: { kind: 'freeze', hint: 'debuff', text: '相手の召喚体1体を凍結する。', target: (g, c) => foe(g, c).filter((m) => m.frozenUntil < g.turn + 1), resolve: (g, c) => g.freeze(c.target) },
  trap: { kind: 'negate', trig: 'activate', text: '相手が魔法を発動したとき：LP150を払って、その効果を無効にする。', cond: (g, c) => c.link.kind === 'magic' && g.hasLP(c.player, c.def.n.lp), resolve: (g, c) => { if (g.payLP(c.player, c.def.n.lp)) c.link.negated = true; } } });

def({ id: 'aibackup', name: 'バックアップ装置', theme: '電', atk: 0, n: {},
  monster: { kind: 'revive', hint: 'card', text: '召喚時：墓地のAIカード1枚を手札に加える。(再生成済みのカードは戻せない)', on: { SUMMON: (g, m, ev) => ev.mon === m }, target: (g, c) => regenList(g, c.player), resolve: (g, c) => { regen(g, c.player, c.target); } },
  magic: { kind: 'revive', hint: 'card', text: '墓地から基本ATK0のAI召喚体1体を場に出す。(再生成済みは不可)', target: (g, c) => (g.canSummon(c.player) && salvOk(g, c.player) ? graveOf(g, c.player, (i) => isAI(i) && !i.regen && i.def.atk === 0 && !i.def.extra) : []),
    resolve: (g, c) => { c.target.regen = true; g.limitInc(c.player, 'asalv'); g.reviveInst(c.player, c.target); } },
  trap: { kind: 'revive', trig: 'destroyed', text: '自分のAI召喚体が破壊されたとき：それを手札に戻す。(1ターンに1度)', cond: (g, c) => c.ev.mon.owner === c.player && c.ev.mon.def.theme === '電' && g.limitUsed(c.player, 'abackup') < 1 && !c.ev.mon.inst.regen,
    resolve: (g, c) => { g.limitInc(c.player, 'abackup'); const i = c.ev.mon.inst; if (i.zone === 'grave') { g.move(i, 'hand'); i.regen = true; g.stat('regen', c.player); } } } });

const MODES = { draw: 'カードを1枚引く', burn: '相手に100ダメージ', salv: '墓地のAIカード1枚を手札に加える', weak: '相手の召喚体1体のATKを永続-100', guard: '自分のAI召喚体1体に効果破壊耐性1回', conv: '手札1枚を墓地へ送り、デッキからAIカード1枚を手札に加える', par: 'カードを1枚引き、山札の上から3枚を墓地へ送る' };
const strongestFoe = (g, p) => g.p[1 - p].field.filter((m) => !g.immune(m)).sort((a, b) => g.atk(b) - g.atk(a))[0];
const unguardedAI = (g, p) => g.p[p].field.filter((m) => m.def.theme === '電' && !(m.guard > 0)).sort((a, b) => g.atk(b) - g.atk(a))[0];
const findable = (g, p) => g.deckHas(p, (i) => isAI(i) && !DANGER.includes(i.id) && i.id !== 'aimother');
/* 臨機応変: 端末の効果は、そのときの状況で使い道を選ぶ。選べる使い道(keys)のうち、今できるものだけを並べる */
const modes = (g, p, keys) => keys.filter((k) => (k === 'draw' ? g.p[p].deck.length > 5 : k === 'burn' ? true : k === 'salv' ? regenList(g, p).length > 0 : k === 'weak' ? !!strongestFoe(g, p) : k === 'guard' ? !!unguardedAI(g, p) : k === 'conv' ? g.p[p].hand.length > 0 && findable(g, p) : k === 'par' ? g.p[p].deck.length > 6 : false));
const doMode = (g, c, key) => {
  const p = c.player;
  if (key === 'draw') drawN(g, p, 1); else if (key === 'burn') { g.stat('aBurn', p, 100); g.burn(1 - p, 100); }
  else if (key === 'salv') { const t = regenList(g, p); const pk = t.length === 1 ? t[0] : g.pick(p, 'card', '手札に加えるAIカード', t, { def: c.def, k: 'M' }); regen(g, p, pk); }
  else if (key === 'weak') { const t = strongestFoe(g, p); if (t) g.addMod(t, -100, true); }
  else if (key === 'guard') { const t = unguardedAI(g, p); if (t) { t.guard = Math.max(t.guard || 0, 1); g.stat('aGuard', p); } }
  else if (key === 'conv') { const pk = g.pick(p, 'discard', '変換: 墓地へ送る手札を選択', U(g.p[p].hand), { def: c.def, k: 'M' }); const inst = g.p[p].hand.find((i) => i.id === pk.id); if (inst) { g.move(inst, 'grave'); g.stat('convert', p); } if (g.search(p, (i) => isAI(i) && !DANGER.includes(i.id) && i.id !== 'aimother')) g.stat('aSearch', p); }
  else if (key === 'par') { drawN(g, p, 1); g.milled(p, 3); g.stat('parallel', p); }
};
const flex = (g, c, keys) => { const ks = modes(g, c.player, keys); if (!ks.length || !g.payPower(c.player, c.def.n.pw)) return; let k = ks[0]; if (ks.length > 1) { const items = ks.map((x) => ({ key: x, modeLabel: MODES[x], toString() { return this.modeLabel; } })); k = g.pick(c.player, 'aiMode', '効果を選択', items, { def: c.def, k: 'M' }).key; } doMode(g, c, k); };
const motherTargets = (g, p, used) => graveOf(g, p, (i) => isAI(i) && !i.regen && !i.def.exec && !i.def.extra && !DANGER.includes(i.id) && i.id !== 'aimother' && !(used && used.has(i.id)));   // 蘇生できる汎用AI(端末): 実行機械・エクストラ・危険カード・MOTHER・再生成済みは除く
def({ id: 'aimother', name: 'MOTHER・中央演算母体', theme: '電', atk: 0, n: { lp: 50, cap: 1, tlp: 100, mlp: 150 },
  monster: { kind: 'draw', text: '統括：自分がAI呪文を使うたび、LP50を払って、次から1つ選ぶ。①1枚ドロー ②墓地のAIカード1枚を手札に加える。(1ターンに1回まで)',
    on: { MAGIC: (g, m, ev) => aiSpell(g, m, ev) && g.hasLP(m.owner, m.def.n.lp) && g.limitUsed(m.owner, 'amother') < m.def.n.cap },
    resolve: (g, c) => { if (!g.hasLP(c.player, c.def.n.lp)) return; const items = [{ key: 'draw' }]; if (regenList(g, c.player).length) items.push({ key: 'salv' }); for (const it of items) { it.modeLabel = MODES[it.key]; it.toString = () => it.modeLabel; }
      const pk = items.length === 1 ? items[0] : g.pick(c.player, 'aiMode', 'MOTHERの効果を選択', items, { def: c.def, k: 'M' }); g.payLP(c.player, c.def.n.lp); g.limitInc(c.player, 'amother'); g.stat('mother', c.player);
      if (pk.key === 'draw') drawN(g, c.player, 1); else { const t = g.pick(c.player, 'card', '手札に加えるAIカード', regenList(g, c.player), { def: c.def, k: 'M' }); regen(g, c.player, t); } } },
  magic: { kind: 'revive', text: 'LP150を払って、自分の墓地から名前の異なる汎用AI(端末)を3体まで場に出す。(再生成済みのカードは対象外)', can: (g, c) => g.hasLP(c.player, c.def.n.mlp) && g.canSummon(c.player) && motherTargets(g, c.player).length > 0,
    resolve: (g, c) => { const p = c.player; if (!g.payLP(p, c.def.n.mlp)) return; const used = new Set(); for (let k = 0; k < 3; k++) { if (!g.canSummon(p)) break; const t = motherTargets(g, p, used); if (!t.length) break; const pk = t.length === 1 ? t[0] : g.pick(p, 'card', `場に出す汎用AI(${k + 1}/3)`, t, { def: c.def, k: 'S' }); pk.regen = true; used.add(pk.id); if (g.reviveInst(p, pk)) g.stat('motherRev', p); } } },
  trap: { kind: 'negate', trig: 'activate', text: '相手が魔法を発動したとき：自分の場にAIが2体以上いて、LP100を払えるなら、その効果を無効にする。', cond: (g, c) => c.link.kind === 'magic' && aiOn(g, c.player) >= 2 && g.hasLP(c.player, c.def.n.tlp), resolve: (g, c) => { if (g.payLP(c.player, c.def.n.tlp)) c.link.negated = true; } } });

/* ---- 危険カード(暴走・システム暴走): 強い代わりに、山札や電力を大きく失う ---- */
def({ id: 'aioverclock', name: 'オーバークロック', theme: '電', atk: 0, n: { lp: 150, dmg: 400, mill: 3, tlp: 150 },
  monster: { kind: 'burn', text: '召喚時：カードを1枚引き、自分の山札の上から1枚を墓地へ送る。', on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[m.owner].deck.length > 4 }, resolve: (g, c) => { drawN(g, c.player, 1); g.milled(c.player, 1); } },
  magic: { kind: 'burn', text: 'LP150を払って、相手に400ダメージ。このターンの終わりに、自分の山札の上から3枚を墓地へ送る。', can: (g, c) => g.hasLP(c.player, c.def.n.lp),
    resolve: (g, c) => { if (!g.payLP(c.player, c.def.n.lp)) return; g.stat('aBurn', c.player, c.def.n.dmg); g.stat('overclock', c.player); g.burn(1 - c.player, c.def.n.dmg); const P = g.p[c.player]; P.endMill = (P.endMill || 0) + c.def.n.mill; } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：LP150を払って、その攻撃を無効にし、自分の山札の上から2枚を墓地へ送る。', cond: (g, c) => oppAtk(c) && g.hasLP(c.player, c.def.n.tlp) && g.p[c.player].deck.length > 4, resolve: (g, c) => { if (g.payLP(c.player, c.def.n.tlp)) { c.ev.negated = true; g.milled(c.player, 2); } } } });

def({ id: 'aireboot', name: '強制再起動', theme: '電', atk: 0, n: { mill: 5, tlp: 150 },
  monster: { kind: 'selfmill', text: '召喚時：自分の山札の上から3枚を墓地へ送り、カードを1枚引く。', on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[m.owner].deck.length > 8 }, resolve: (g, c) => { g.milled(c.player, 3); drawN(g, c.player, 1); } },
  magic: { kind: 'revive', hint: 'card', text: '墓地のAIカードを2枚まで手札に加える。その後、自分の山札の上から5枚を墓地へ送る。', can: (g, c) => g.p[c.player].deck.length > 10, target: (g, c) => regenList(g, c.player),
    resolve: (g, c) => { let n = 0; if (regen(g, c.player, c.target)) n++; const rest = regenList(g, c.player); if (rest.length) { const t = g.pick(c.player, 'card', '2枚目に手札へ加えるAIカード', rest, { def: c.def, k: 'S' }); if (regen(g, c.player, t)) n++; } g.milled(c.player, c.def.n.mill); g.stat('reboot', c.player); } },
  trap: { kind: 'bounce', trig: 'summon', text: '相手の召喚時：LP150を払って、そのモンスターを持ち主の手札に戻す。', cond: (g, c) => oppAtk(c) && c.ev.mon.onField && g.hasLP(c.player, c.def.n.tlp), resolve: (g, c) => { if (g.payLP(c.player, c.def.n.tlp)) g.bounce(c.ev.mon); } } });

def({ id: 'aipatch', name: '緊急パッチ', theme: '電', atk: 0, n: { lp: 50 },
  monster: { kind: 'static', text: '召喚時：カードを1枚引く。', on: { SUMMON: (g, m, ev) => ev.mon === m && g.p[m.owner].deck.length > 4 }, resolve: (g, c) => { drawN(g, c.player, 1); } },
  magic: { kind: 'buff', hint: 'buff', text: 'LP50を払って、自分の召喚体1体に「効果で破壊されない」耐性を1回与える。', can: (g, c) => g.hasLP(c.player, c.def.n.lp), target: (g, c) => own(g, c).filter((m) => !(m.guard > 0)), resolve: (g, c) => { if (g.payLP(c.player, c.def.n.lp)) c.target.guard = 1; } },
  trap: { kind: 'guard', trig: 'attack', guard: 50, text: '自分の召喚体が破壊されるとき(伏せたあと): LP50を払って、その破壊を防ぐ。', cond: () => false, resolve: () => {} } });

def({ id: 'aifinal', name: '最終命令', theme: '電', atk: 0, n: { lp: 150, dmg: 500, tlp: 100, tdmg: 200 },
  monster: { kind: 'burn', text: '召喚時：相手に50ダメージ。自分の山札の上から1枚を墓地へ送る。', on: { SUMMON: (g, m, ev) => ev.mon === m }, resolve: (g, c) => { g.stat('aBurn', c.player, 50); g.burn(1 - c.player, 50); g.milled(c.player, 1); } },
  magic: { kind: 'burn', text: 'LP150を払って、相手に500ダメージ。', can: (g, c) => g.hasLP(c.player, c.def.n.lp), resolve: (g, c) => { if (!g.payLP(c.player, c.def.n.lp)) return; g.stat('aBurn', c.player, c.def.n.dmg); g.stat('final', c.player); g.burn(1 - c.player, c.def.n.dmg); } },
  trap: { kind: 'burn', trig: 'attack', text: '相手の攻撃宣言時：LP100を払って、相手に200ダメージ。', cond: (g, c) => oppAtk(c) && g.hasLP(c.player, c.def.n.tlp), resolve: (g, c) => { if (g.payLP(c.player, c.def.n.tlp)) { g.stat('aBurn', c.player, c.def.tdmg); g.burn(1 - c.player, c.def.tdmg); } } } });

/* ---- 実行機械(エグゼキューター): 端末(AI)が指示を出し、実行機が攻撃する。攻撃力は電力に連動(電力×pk、上限pcap) ---- */
def({ id: 'aixassault', name: '突撃実行機', theme: '電', exec: true, atk: 0, n: { lp: 100, dmg: 200, up: 150, down: 200, pk: 60, pcap: 300 },
  monster: { kind: 'burn', text: '突入：召喚時、LP100を払って、相手に200ダメージ。', on: { SUMMON: (g, m, ev) => ev.mon === m && g.hasLP(m.owner, m.def.n.lp) }, resolve: (g, c) => { if (g.payLP(c.player, c.def.n.lp)) { g.stat('aBurn', c.player, c.def.n.dmg); g.burn(1 - c.player, c.def.n.dmg); } } },
  magic: { kind: 'buff', hint: 'buff', text: '命令：LP100を払って、自分のAI1体のATKをこのターンの間+150する。', can: (g, c) => g.hasLP(c.player, c.def.n.lp), target: (g, c) => own(g, c).filter(isAI), resolve: (g, c) => { if (g.payLP(c.player, c.def.n.lp)) { g.addMod(c.target, c.def.n.up, false); g.stat('order', c.player); } } },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：LP100を払って、攻撃モンスターのATKを永続-200する。', cond: (g, c) => oppAtk(c) && g.hasLP(c.player, c.def.n.lp) && c.ev.attacker.onField, resolve: (g, c) => { if (g.payLP(c.player, c.def.n.lp)) g.addMod(c.ev.attacker, -c.def.n.down, true); } } });
def({ id: 'aixkiller', name: '殲滅実行機', theme: '電', exec: true, atk: 0, n: { mlp: 150, tlp: 100, down: 250, pk: 60, pcap: 300 },
  monster: { kind: 'static', text: '(召喚時の効果はない)', on: {}, resolve: () => {} },
  magic: { kind: 'removal', hint: 'kill', text: '排除命令：LP150を払って、相手の召喚体1体を破壊する。', can: (g, c) => g.hasLP(c.player, c.def.n.mlp), target: (g, c) => foe(g, c), resolve: (g, c) => { if (g.payLP(c.player, c.def.n.mlp)) g.destroy(c.target, 'effect'); } },
  trap: { kind: 'debuff', trig: 'summon', text: '相手の召喚時：LP100を払って、そのモンスターのATKを永続-250する。', cond: (g, c) => oppAtk(c) && g.hasLP(c.player, c.def.n.tlp) && c.ev.mon.onField && !g.immune(c.ev.mon), resolve: (g, c) => { if (g.payLP(c.player, c.def.n.tlp)) g.addMod(c.ev.mon, -c.def.n.down, true); } } });
def({ id: 'aixguard', name: '装甲実行機', theme: '電', exec: true, atk: 0, n: { lp: 150, pk: 50, pcap: 300 },
  monster: { kind: 'static', text: '装甲：召喚時、このカードは効果で破壊されない耐性を1回得る。', on: { SUMMON: (g, m, ev) => ev.mon === m }, resolve: (g, c) => { c.mon.guard = Math.max(c.mon.guard || 0, 1); } },
  magic: { kind: 'freeze', hint: 'debuff', text: '制圧：相手の召喚体1体を凍結する。', target: (g, c) => foe(g, c).filter((m) => m.frozenUntil < g.turn + 1), resolve: (g, c) => g.freeze(c.target) },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：LP150を払って、そのターンの攻撃をすべて無効にする。', cond: (g, c) => oppAtk(c) && g.hasLP(c.player, c.def.n.lp) && c.ev.attacker.onField, resolve: (g, c) => { if (g.payLP(c.player, c.def.n.lp)) endAttacks(g, c); } } });
def({ id: 'aixscout', name: '偵察実行機', theme: '電', exec: true, atk: 0, n: { pk: 44, pcap: 290 },
  monster: { kind: 'search', hint: 'card', text: '索敵：召喚時、デッキからAIカード(MOTHERと危険カードを除く)1枚を手札に加える。', on: { SUMMON: (g, m, ev) => ev.mon === m }, target: (g, c) => g.deckCands(c.player, (i) => isAI(i) && !DANGER.includes(i.id) && i.id !== 'aimother'), resolve: (g, c) => { if (g.search(c.player, (i) => i.id === c.target.id)) g.stat('aSearch', c.player); } },
  magic: { kind: 'draw', text: 'カードを1枚引く。', can: (g, c) => g.p[c.player].deck.length > 6, resolve: (g, c) => drawN(g, c.player, 1) },
  trap: { kind: 'draw', trig: 'summon', text: '相手の召喚時：カードを1枚引き、1枚捨てる。', cond: (g, c) => oppAtk(c), resolve: (g, c) => loot(g, c.player) } });

/* ---- AI専用エクストラ(合成): 端末・実行機械2〜3体を墓地へ送り、足りないところ(防御・山札・攻撃力)を補う。電力を払う ---- */
const XA = (n, payLP, o) => Object.assign({ theme: '電', n, maxAtk: 0, once: false, noReuse: true, atkCap: 400, payLP }, o || {});
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const fuseSum = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const xadef = (o) => raw.push(Object.assign({ theme: '電', magic: NO_MAGIC, trap: NO_TRAP }, o));
xadef({ id: 'xaifort', name: '防衛要塞「イージス」', atk: 250, n: { guard: 2 }, extra: XA(2, 150),
  monster: { kind: 'static', shield: { cap: 2 }, text: '【合成: AI2体・LP150】防壁：場にいる間、自分が300以上のダメージを受けるたび、LP50を払って、そのダメージを半分にする。(1ターンに2回まで)　合成召喚時：このカードは効果で破壊されない耐性を2回得る。', on: { SUMMON: fuseSum }, resolve: (g, c) => { c.mon.guard = Math.max(c.mon.guard || 0, c.def.n.guard); } } });
xadef({ id: 'xairestore', name: '復元母機「リブート」', atk: 100, n: { back: 4 }, extra: XA(2, 100),
  monster: { kind: 'selfmill', text: '【合成: AI2体・LP100】合成召喚時：自分の墓地のカードを最大4枚、山札に戻してシャッフルする。(山札切れを防ぐ)', on: { SUMMON: fuseSum }, resolve: (g, c) => { const P = g.p[c.player]; const back = P.grave.slice(-c.def.n.back); for (const i of back) g.move(i, 'deck'); if (back.length) { g.shuffle(P.deck); g.stat('restore', c.player, back.length); g.logOn && g.L(`${g.nm(c.player)}：墓地${back.length}枚を山札に戻した`); } } } });
xadef({ id: 'xaicmd', name: '全軍指揮機「コマンダー」', atk: 300, n: { up: 100 }, extra: XA(3, 150),
  monster: { kind: 'revive', hint: 'card', text: '【合成: AI3体・LP150】指揮：場にいる間、自分の実行機械のATK+100。　合成召喚時：自分の墓地の実行機械1体を場に出す。', aura: (g, t, s) => (t.owner === s.owner && t.def.exec ? s.def.n.up : 0), on: { SUMMON: fuseSum },
    target: (g, c) => (g.canSummon(c.player) && !g.graveDenied(c.player) ? W3.uniqById(g.p[c.player].grave.filter((i) => i.def.exec)) : []), resolve: (g, c) => { g.reviveInst(c.player, c.target); } } });

// 電力ATK: 印刷ATKは0。電力が多いほど場のAIは強い(電力1につきATK+pk、上限pcap)。端末(汎用AI)は低め(pk12・上限100)、実行機械が主な攻撃役(pk24〜48・上限200〜300)。電力を使うほど弱くなる=アクセルを踏むほど危うい
const NOPK = new Set(['aigpt', 'aiclaude', 'aigemini', 'aigrok', 'aisearch', 'aicache', 'aigpu', 'aisecure', 'aibackup', 'aioverclock', 'aireboot', 'aipatch', 'aifinal', 'aixscout']);   // v3.9f 偵察実行機もATK0固定(v3.9i)。 v3.9f No.103〜116の端末・AIカードは、電力ATKなし(ATK0のまま)
const EA = +((typeof process !== 'undefined' && process.env && process.env.EA) || 250), EB = +((typeof process !== 'undefined' && process.env && process.env.EB) || 50);
const EARLY = new Set(['aixassault', 'aixkiller']), EARLY_DECK = 20;   // 突撃・殲滅: 基礎ATK150、山札が20枚以上のあいだ+100(序盤に強い)
for (const d of raw.filter((x) => EARLY.has(x.id))) { d.atk = EA; d.n.pk = 0; d.n.pcap = 0; d.monster.text = `基礎ATK${EA}。自分の山札が${EARLY_DECK}枚以上のあいだ、ATK+${EB}。　` + d.monster.text; d.monster.selfBonus = (g, m) => (g.p[m.owner].deck.length >= EARLY_DECK ? EB : 0); }
{ const d = raw.find((x) => x.id === 'aixguard'); d.n.pk = 0; d.n.pcap = 0; d.monster.text = 'ATKは自分の山札の枚数×10(最大250・最低100)。【実行機械】　' + d.monster.text; d.monster.selfBonus = (g, m) => Math.max(100, Math.min(250, g.p[m.owner].deck.length * 10)); }
for (const d of raw.filter((x) => !x.extra && x.id !== 'aimother' && !EARLY.has(x.id) && x.id !== 'aixguard')) { if (NOPK.has(d.id)) { d.n.pk = 0; d.n.pcap = 0; continue; } if (!d.n.pk) { d.n.pk = 12; d.n.pcap = 100; } const FL = d.exec ? EXEC_FLOOR : 0; d.monster.text = `電力ATK：場にいる間のATKは電力×${d.n.pk}(最大${d.n.pcap}${FL ? '・最低' + FL : ''})。${d.exec ? '【実行機械】' : ''}　` + d.monster.text; d.monster.powAtk = true; d.monster.selfBonus = (g, m) => { const v = g.p[m.owner].power; return v == null ? 0 : Math.max(FL, Math.min(m.def.n.pcap, m.def.n.pk * v)); }; }
W3.AI_DEFS = raw; W3.AI_IDS = raw.map((d) => d.id); W3.AI_DANGER = DANGER; W3.AI_EXEC = raw.filter((d) => d.exec).map((d) => d.id); W3.AI_EXTRA = raw.filter((d) => d.extra).map((d) => d.id); W3.AI_MAIN = raw.filter((d) => !d.extra).map((d) => d.id);
})();
