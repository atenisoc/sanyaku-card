/* 星喰らい (メモリーイーター) (v3.9 試作): 相手の山札からランダムに1枚を「食べ」て、その記憶(生成体)を自分の場に呼ぶ。
 * 「どんなカードを食べたか」で、得られる利益が変わる。元カードの効果そのものは複製しない。
 *
 * 【食べる】eat(): 相手の山札(エクストラ・神竜・トークンを除く)からランダムに1枚を選び(g.rng。リプレイと整合)、その札を相手の除外ゾーンへ(g.banishInst)。
 *   元カードの実体は除外ゾーンに残り、場に出るのは別の実体(生成体=トークン'metoken')。同じ実体が除外ゾーンと場に同時に存在することはない。生成体は場を離れると消える(墓地へ行かない)。
 *   食べた札には印 inst.eaten を付けるだけ(専用カウンターなし)。相手の除外ゾーンの印付きの札を数えれば、「食べた枚数・テーマ・分類」が分かる。
 *   生成体のATK = 食べた札の基本ATK(上限400)。固有の能力はなく、元カードの召喚時効果も発動しない。合成素材にもできない(トークンの既存ルール)。
 *   表示用に、生成体の def を実体ごとに複製して、名前・絵の参照元(artId)・補色フラグ(compl)を持たせる。ロジックはid 'metoken' のまま。
 * 【食べた札の分類による利益】食べた札の召喚用途の kind(既存の分類。自然言語の解析はしない)で、決まった利益: ドロー系→1枚引く / サーチ・リクルート系→デッキから食の札1枚をサーチ / 蘇生・回収系→墓地の食の札1枚を回収 /
 *   回復系→HP100回復 / 妨害系(弱体化・除去・凍結・バウンスなど)→相手の召喚体1体のATK永続-100 / 強化系→生成体のATK+50 / それ以外(常時効果など)→生成体に効果破壊耐性1回。
 * 【ループ防止】食べる回数に1ターンの上限はない(場の空きと相手の山札が尽きるまで)。場に空きがないと食べない。回収は1ターン1枚。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const MEL = (i) => !!i.def.me && !i.def.extra && !i.def.token;   // メモリーイーターの下級
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '食', me: true }, o));
const lim = (g, p, key, max) => g.limitUsed(p, key) < max;
const gravePool = (g, p, f) => (g.graveDenied(p) ? [] : g.p[p].grave.filter(f));
const DRAW = new Set(['draw', 'oppdraw']), FIND = new Set(['search', 'recruit']), BACK = new Set(['revive', 'salvage']), HEALK = new Set(['heal']), BUFF = new Set(['buff', 'grow', 'power', 'copyatk', 'clone']);
const HARM = new Set(['debuff', 'removal', 'freeze', 'bounce', 'control', 'steal', 'burn', 'mill', 'drain', 'forced', 'purify']);
const catOf = (d) => { const k = d.monster && d.monster.kind; return DRAW.has(k) ? 'draw' : FIND.has(k) ? 'find' : BACK.has(k) ? 'back' : HEALK.has(k) ? 'heal' : HARM.has(k) ? 'harm' : BUFF.has(k) ? 'buff' : 'other'; };
const GAIN_SHORT = { draw: '1枚引く', find: '食の札をサーチ', back: '食の札を回収', heal: 'HP+100', harm: '相手のATK-100', buff: '生成体ATK+50', other: '生成体に耐性' };
const CAT_NAME = { draw: 'ドロー', find: 'サーチ', back: '回収', heal: '回復', harm: '妨害', buff: '強化', other: '耐性' };
const eatCands = (g, p) => g.p[1 - p].deck.filter((i) => !i.def.extra && !i.def.god && !i.def.token);
const okEat = (g, p) => g.canSummon(p) && eatCands(g, p).length > 0;
const drawN = (g, p, n) => { const k = Math.min(n, g.p[p].deck.length); if (k > 0) { g.draw(p, k); g.stat('meDraw', p, k); } };
const salvage = (g, p) => { if (!lim(g, p, 'meSalv', 1) || g.graveLimited(p)) return false; const l = U(gravePool(g, p, MEL)); if (!l.length) return false; const t = g.pick(p, 'card', '回収するメモリーイーターのカードを選択', l); if (t && g.salvageInst(p, g.p[p].grave.find((i) => i.id === t.id))) { g.limitInc(p, 'meSalv'); return true; } return false; };
const weakenOne = (g, p, d, amt) => { const l = g.p[1 - p].field.filter((m) => !g.immune(m) && g.atk(m) > 0); if (!l.length) return; const t = g.pick(p, 'debuff', 'ATKを下げる相手を選択', l, { def: d, k: 'M' }); if (t) g.addMod(t, -amt, true); };
/* 食べた札の分類による利益(tok: 生成体) */
function gain(g, p, d, tok, atk) {
  const c = catOf(d); g.stat('meGain_' + c, p);
  if (c === 'draw') drawN(g, p, 1);
  else if (c === 'find') { if (g.deckHas(p, MEL)) g.search(p, MEL); }
  else if (c === 'back') salvage(g, p);
  else if (c === 'heal') g.heal(p, 100);
  else if (c === 'harm') weakenOne(g, p, d, 100);
  else if (c === 'buff') { if (tok && tok.onField && g.atk(tok) + 50 <= 400) g.addMod(tok, 50, true); }
  else if (tok && tok.onField) tok.guard = (tok.guard || 0) + 1;
  g.logOn && g.L(`${g.nm(p)}：食べた札の分類は「${CAT_NAME[c]}」`);
  g.fx({ t: 'meGain', p, slot: tok && tok.onField ? tok.slot : null, name: d.name, cat: c, label: CAT_NAME[c], gain: GAIN_SHORT[c] });   // 画面に「どの分類が当たったか」を出す
}
/* 食べる: pickFn(cands)=候補から選ぶ(省略時はランダム)。opts.noGain=利益なし。戻り値: 生成体 */
function eat(g, p, opts) {
  opts = opts || {}; if (!okEat(g, p)) return null;
  const cands = eatCands(g, p); let inst; g.infoN++;   // 相手の山札の札を新しく見る(抽選・公開)ので、Undoできなくする
  if (opts.choose) { const two = []; const pool = cands.slice(); for (let k = 0; k < 2 && pool.length; k++) two.push(pool.splice(Math.floor(g.rng() * pool.length), 1)[0]); const t = two.length === 1 ? two[0] : g.pick(p, 'card', '食べるカードを選択(公開された候補)', U(two)); inst = two.find((i) => i.id === t.id) || two[0]; }
  else inst = cands[Math.floor(g.rng() * cands.length)];
  const d = inst.def, sameTheme = g.p[1 - p].banish.filter((i) => i.eaten && i.def.theme === d.theme).length;   // 以前に食べた同テーマの札(偏食)
  const tinst = g.mk('metoken', p); tinst.def = Object.assign({}, tinst.def, { name: d.name, artId: d.id, compl: true, monster: Object.assign({}, tinst.def.monster, { text: `「${d.name}」の記憶。効果なし。エクストラの素材にできる。` }) });
  const m = g.summon(p, tinst, 'special'); if (!m) return null;
  inst.eaten = true; g.banishInst(inst); g.limitInc(p, 'meEat'); g.stat('meEat', p); g.stat('meAtk', p, d.atk);
  g.addMod(m, Math.min(400, d.atk), true); m.srcId = d.id;
  g.logOn && g.L(`${g.nm(p)}：相手の山札から「${d.name}」(ATK${d.atk})を食べた(除外)`);
  if (opts.bonus && sameTheme > 0 && m.onField && g.atk(m) + opts.bonus <= 400) { g.addMod(m, opts.bonus, true); g.stat('meTheme', p); }
  if (!opts.noGain) gain(g, p, d, m, d.atk);
  return { m, d, inst };
}
const eaten = (g, p) => g.p[1 - p].banish.filter((i) => i.eaten);
const nKinds = (g, p) => new Set(eaten(g, p).map((i) => catOf(i.def))).size;
const mkM = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, opt: true, on: { SUMMON: (g, m, ev) => ev.mon === m && s.ok(g, m.owner, m) }, resolve: (g, c) => { if (!s.ok(g, c.player, c.mon)) return; const n0 = g.limitUsed(c.player, 'meEat'); s.act(g, c); if (g.limitUsed(c.player, 'meEat') > n0 && c.mon && c.mon.onField) { g.logOn && g.L(`${c.mon.def.name} は食べ終えて、破壊された`); g.stat('meSelf', c.player); g.destroy(c.mon, 'self'); } } });
const mkS = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, can: (g, c) => s.ok(g, c.player), resolve: (g, c) => { if (s.ok(g, c.player)) s.act(g, c); } });
const mkT = (s) => ({ kind: s.kind, trig: s.trig || 'attack', text: s.text, hint: s.hint, cond: (g, c) => s.when(g, c) && okEat(g, c.player), resolve: (g, c) => s.act(g, c) });
const whenAtk = (g, c) => c.ev.player !== c.player && c.ev.attacker.onField;
const low = (o) => def(Object.assign({ n: {} }, o));
const EAT_TXT = '相手の山札からランダムに1枚を除外し、そのATKの生成体を出す。';
const GAIN_TXT = '食べた札の分類で利益を得る。';

/* ① 星喰らい: 基本の捕食 */
low({ id: 'meeater', name: '星喰らいの幼体', atk: 50,
  monster: mkM({ kind: 'util', hint: 'card', ok: okEat, text: `召喚時：${EAT_TXT}${GAIN_TXT}その後、このカードは破壊される。(同名1ターン1度)`, act: (g, c) => eat(g, c.player) }),
  magic: mkS({ kind: 'util', ok: okEat, text: EAT_TXT + '', act: (g, c) => eat(g, c.player, { noGain: true }) }),
  trap: mkT({ kind: 'debuff', when: whenAtk, text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100し、' + EAT_TXT + '', act: (g, c) => { g.addMod(c.ev.attacker, -100, false); eat(g, c.player, { noGain: true }); } }) });
/* ② 記憶を選り分ける触手: 候補を2枚見て選ぶ */
low({ id: 'melibrarian', name: '記憶を選り分ける触手', atk: 0,
  monster: mkM({ kind: 'util', hint: 'card', ok: okEat, text: `召喚時：相手の山札からランダムな2枚を公開し、1枚を選んで除外し、そのATKの生成体を出す。${GAIN_TXT}その後、このカードは破壊される。(同名1ターン1度)`, act: (g, c) => eat(g, c.player, { choose: true }) }),
  magic: mkS({ kind: 'util', ok: okEat, text: '相手の山札からランダムな2枚を公開し、1枚を選んで除外し、そのATKの生成体を出す。', act: (g, c) => eat(g, c.player, { choose: true, noGain: true }) }),
  trap: mkT({ kind: 'util', trig: 'summon', when: (g, c) => c.ev.player !== c.player && c.ev.mon.onField, text: '相手の召喚時：相手の山札からランダムな2枚を公開し、1枚を選んで除外し、そのATKの生成体を出す。', act: (g, c) => eat(g, c.player, { choose: true, noGain: true }) }) });
/* ③ 反芻する外套膜: 食べた札の仕掛けの条件で、反応が変わる */
const RUM = { attack: '攻撃してきたモンスターのATKをこのターン-150', summon: 'カードを1枚引く', destroyed: 'HPを100回復', activate: '自分の召喚体1体に効果破壊耐性(1回)' };
low({ id: 'meruminant', name: '反芻する外套膜', atk: 50,
  monster: mkM({ kind: 'util', hint: 'card', ok: okEat, text: `召喚時：${EAT_TXT}${GAIN_TXT}その後、このカードは破壊される。(同名1ターン1度)`, act: (g, c) => eat(g, c.player) }),
  magic: mkS({ kind: 'util', ok: okEat, text: EAT_TXT + GAIN_TXT, act: (g, c) => eat(g, c.player) }),
  trap: mkT({ kind: 'debuff', when: whenAtk, text: `相手の攻撃宣言時：${EAT_TXT}食べた札の仕掛けの条件で利益を得る。`,
    act: (g, c) => { const r = eat(g, c.player, { noGain: true }); if (!r) return; const t = r.d.trap && r.d.trap.trig; g.stat('meRum_' + t, c.player); if (t === 'attack') g.addMod(c.ev.attacker, -150, false); else if (t === 'summon') drawN(g, c.player, 1); else if (t === 'destroyed') g.heal(c.player, 100); else { const l = g.p[c.player].field.filter((m) => !m.ctrl && !(m.guard > 0)); if (l.length) { const x = l.length === 1 ? l[0] : g.pick(c.player, 'buff', '耐性を与える召喚体を選択', l, { def: c.def, k: 'M' }); if (x) x.guard = (x.guard || 0) + 1; } } } }) });
/* ④ 名を奪う針: 同名の残りを読む */
low({ id: 'menamer', name: '名を奪う針', atk: 50,
  monster: mkM({ kind: 'util', hint: 'card', ok: okEat, text: `召喚時：${EAT_TXT}${GAIN_TXT}同名のカードが相手の山札にまだ2枚以上あれば、さらに1枚除外して生成体を出す。その後、このカードは破壊される。(同名1ターン1度)`, act: (g, c) => { const r = eat(g, c.player); if (r && g.p[1 - c.player].deck.filter((i) => i.def.id === r.d.id).length >= 2) eat(g, c.player, { noGain: true }); } }),
  magic: mkS({ kind: 'util', ok: okEat, text: EAT_TXT + '', act: (g, c) => eat(g, c.player, { noGain: true }) }),
  trap: mkT({ kind: 'util', trig: 'destroyed', when: (g, c) => c.ev.player === c.player, text: '自分の召喚体が破壊されたとき：' + EAT_TXT + '', act: (g, c) => eat(g, c.player, { noGain: true }) }) });
/* ⑤ 偏食する根: 同じテーマを食べ続けると強い */
low({ id: 'mepicky', name: '偏食する根', atk: 50,
  monster: mkM({ kind: 'util', hint: 'card', ok: okEat, text: `召喚時：${EAT_TXT}すでに除外した札と同じテーマなら、生成体のATK+100。${GAIN_TXT}その後、このカードは破壊される。(同名1ターン1度)`, act: (g, c) => eat(g, c.player, { bonus: 100 }) }),
  magic: mkS({ kind: 'util', ok: okEat, text: EAT_TXT + 'すでに除外した札と同じテーマなら、生成体のATK+100。', act: (g, c) => eat(g, c.player, { bonus: 100, noGain: true }) }),
  trap: mkT({ kind: 'debuff', when: whenAtk, text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100し、' + EAT_TXT + '', act: (g, c) => { g.addMod(c.ev.attacker, -100, false); eat(g, c.player, { noGain: true }); } }) });

/* ===== エクストラ2種(召喚専用) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '食', me: true, magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (n) => ({ theme: '食', eatMat: true, n, noReuse: true, atkCap: 400, exclusive: true, cap: 10 });
const fuseOn = (g, m, ev) => ev.mon === m && ev.from === 'extra';
xdef({ id: 'xmstomach', name: '星の胃袋', atk: 100, extra: X(2), n: {},
  monster: { kind: 'util', text: '【合成: 星喰らいの下級か生成体 2体】\n食べた札の分類1種類につき、ATK+30。\n合成召喚時：' + EAT_TXT + '', selfBonus: (g, m) => 30 * nKinds(g, m.owner), opt: true, on: { SUMMON: (g, m, ev) => fuseOn(g, m, ev) && okEat(g, m.owner) }, resolve: (g, c) => eat(g, c.player, { noGain: true }) } });
xdef({ id: 'xmgeneral', name: '満ちた親個体', atk: 250, extra: X(3), n: {},
  monster: { kind: 'debuff', text: '【合成: 星喰らいの下級か生成体 3体】\n合成召喚時：' + EAT_TXT + GAIN_TXT + '食べた札が3枚以上なら、相手の召喚体全てのATKを永続-100する。', opt: true, on: { SUMMON: (g, m, ev) => fuseOn(g, m, ev) }, resolve: (g, c) => { eat(g, c.player); if (eaten(g, c.player).length >= 3) for (const x of g.p[1 - c.player].field) if (!g.immune(x)) g.addMod(x, -100, true); } } });

/* v3.37 星喰らいの新エクストラ2種(汎用の兵団・聖騎士の代わり) */
xdef({ id: 'xmcocoon', name: '星を孕む繭', atk: 50, extra: X(2), n: {},
  monster: { kind: 'grow', text: '【合成: 星喰らいの下級か生成体 2体】\n食べた札1枚につき、ATK+20(最大+200)。\n自分のターン開始時：' + EAT_TXT,
    selfBonus: (g, m) => Math.min(200, 20 * eaten(g, m.owner).length),
    turnStart: (g, m) => { if (m.onField && okEat(g, m.owner)) { eat(g, m.owner, { noGain: true }); g.stat('meCocoon', m.owner); } } } });
xdef({ id: 'xmshadow', name: '降りてくる本体の影', atk: 300, extra: X(4), n: {},
  monster: { kind: 'removal', hint: 'kill', text: '【合成: 星喰らいの下級か生成体 4体】\n合成召喚時：相手の召喚体1体を除外し(喰らう)、そのATKの生成体を自分の場に出す。',
    opt: true, on: { SUMMON: (g, m, ev) => fuseOn(g, m, ev) && g.p[1 - m.owner].field.some((x) => !g.immune(x)) },
    resolve: (g, c) => { const p = c.player; const l = g.p[1 - p].field.filter((x) => !g.immune(x)); if (!l.length) return; const t = g.pick(p, 'removal', '喰らう相手の召喚体を選択', l, { def: c.def, k: 'M' }); if (!t) return;
      const d = t.def, a = Math.min(400, g.atk(t)), inst = t.inst; g.banishMon(t); if (inst) inst.eaten = true; g.stat('meShadow', p);
      if (!g.canSummon(p) || d.token) return; const tinst = g.mk('metoken', p); tinst.def = Object.assign({}, tinst.def, { name: d.name, artId: d.artId || d.id, compl: true, monster: Object.assign({}, tinst.def.monster, { text: `「${d.name}」の記憶。効果なし。エクストラの素材にできる。` }) });
      const m = g.summon(p, tinst, 'special'); if (m) { g.addMod(m, a, true); m.srcId = d.id; } } } });

/* ===== 生成体(トークン。デッキには入らない) ===== */
def({ id: 'metoken', name: '記憶の残像', atk: 0, token: true, n: {},
  monster: { kind: 'none', text: '食べた札の記憶。効果なし。エクストラの素材にできる。' },
  magic: { kind: 'util', text: '(使用不可)', can: () => false, resolve: () => {} },
  trap: { kind: 'x', trig: 'attack', text: '(使用不可)', cond: () => false, resolve: () => {} } });

W3.ME_DEFS = raw; W3.ME_MAIN = raw.filter((d) => !d.extra && !d.token).map((d) => d.id); W3.ME_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
W3.meCat = catOf; W3.meEatOk = okEat;
})();
