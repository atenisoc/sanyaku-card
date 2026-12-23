/* 死者の徴兵 (ネクロマンシー) (v3.9 試作): 「相手の未来を削り、相手の過去を奪う。」
 * デッキ破壊(相手の山札を墓地へ)を土台に、墓地に落ちた相手のカードを「除外」して、そのATKのトークン(死者)を自分の場に呼ぶ派生デッキ。山札切れの勝利と、トークンによる戦闘勝利の2つの勝ち筋を持つ。
 *
 * 【徴兵】take(): 相手の墓地のカード1枚を選び、相手の除外ゾーンへ(g.banishInst)。場には別の実体(トークン'nctoken')が出る。トークンのATK = 除外した札の基本ATK(上限400)+10。
 *   トークンには効果がない(元カードの効果は複製しない)。場を離れると消える(墓地へ行かない)。元カードは相手の除外ゾーンに残る。合成素材にできる(死者の徴兵のエクストラ専用)。
 *   場に空きがない・相手の墓地が空なら不発。徴兵した下級自身は壊れない。1ターンの回数に上限はない(場の空きと相手の墓地が尽きるまで)。
 *   記憶の捕食者と同じく、表示用に、トークンの def を実体ごとに複製して、名前・絵の参照元(artId)・補色フラグ(compl)を持たせる。ロジックは id 'nctoken' のまま。
 * 【最強埋葬】相手の山札の中身は、効果の解決時にだけ読む(COMは事前に知らない)。最大の基本ATKが複数あれば、ゲームの乱数(g.rng。リプレイと整合)で1枚を選ぶ。
 * 【ループ防止】徴兵の回数制限はないが、トークンは場の枠(5体)を使い、エクストラは1枚ずつ。蘇生・回収で下級を使い回しても、召喚の回数と場の枠で止まる。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const CAP = 400;                 // 元札の基本ATKの上限(この上限をかけてから、下のBONUSを足す)
const BONUS = 10;                // 除外して出す死者は、元札の基本ATK(上限400)+10(元より少し強い)
const COMPL = true;              // トークンの絵に補色をかけるか(元カードと見分けるため)。false で元の絵のまま(フレームは血塗りのまま)
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '屍', nc: true }, o));
const selfSummon = (g, m, ev) => ev.mon === m;
const foeGrave = (g, p) => g.p[1 - p].grave.filter((i) => !i.def.token);
const okTake = (g, p) => !W3.NC_OFF && g.canSummon(p) && foeGrave(g, p).length > 0;
const myToks = (g, p) => g.p[p].field.filter((m) => m.def.id === 'nctoken' && !m.ctrl);
const SHORT = '相手の墓地のカード1枚を除外し、その基本ATKのトークン1体を場に出す。';

/* トークンを場に出す(徴兵と傀儡蘇生で共通) */
function mkTok(g, p, d, atk) {
  const tinst = g.mk('nctoken', p);
  tinst.def = Object.assign({}, tinst.def, { name: d.name, artId: d.id, compl: COMPL, atk, monster: Object.assign({}, tinst.def.monster, { text: `「${d.name}」の死者。効果なし。ATK${atk}。場にいる間、屍の使役者を守る。` }) });
  return g.summon(p, tinst, 'special');
}
/* 傀儡蘇生: 相手の除外ゾーンにある、徴兵で除外された札(inst.necro)から、そのトークンを出す。ATKは元の基本ATK(上限400)で、徴兵の+10はつかない。除外された札はそのまま残る */
const banished = (g, p) => g.p[1 - p].banish.filter((i) => i.necro && !i.def.token);
function puppetRevive(g, p, src) {
  if (!g.canSummon(p)) return null; const list = U(banished(g, p)); if (!list.length) return null;
  const t = g.pick(p, 'ncGrave', '傀儡蘇生する、除外されたカードを選択', list, src); const inst = t && g.p[1 - p].banish.find((i) => i.id === t.id); if (!inst) return null;
  const d = inst.def, atk = Math.min(CAP, d.atk); const m = mkTok(g, p, d, atk); if (!m) return null;
  g.stat('ncPuppet', p); g.stat('ncAtk', p, atk); m.srcId = d.id; g.logOn && g.L(`${g.nm(p)}：除外された「${d.name}」のトークン(ATK${atk})を蘇生した`);
  return m;
}
/* 徴兵: 相手の墓地から1枚を選んで除外し、同じ基本ATKのトークンを出す。戻り値: トークン(出せなければ null) */
function take(g, p, src, bonus) {
  if (!okTake(g, p)) return null;
  const list = U(foeGrave(g, p)); const t = g.pick(p, 'ncGrave', '徴兵する、相手墓地のカードを選択', list, src);
  const inst = t && g.p[1 - p].grave.find((i) => i.id === t.id); if (!inst) return null;
  const d = inst.def, atk = Math.min(CAP, d.atk) + (bonus == null ? BONUS : bonus);
  const m = mkTok(g, p, d, atk); if (!m) return null;
  inst.necro = true; g.banishInst(inst); g.stat('ncTake', p); g.stat('ncAtk', p, atk); m.srcId = d.id;
  g.logOn && g.L(`${g.nm(p)}：相手の墓地から「${d.name}」(ATK${d.atk})を除外して、ATK${atk}のトークンを出した`);
  g.fx({ t: 'ncTake', p, slot: m.slot, name: d.name, atk });
  return m;
}
/* 相手の山札の上からn枚 / 最大ATKの1枚を、墓地へ送る */
const millN = (g, p, n) => g.mill(1 - p, n);
function millBest(g, p) {
  const D = g.p[1 - p].deck; if (!D.length) return null;
  const mx = Math.max(...D.map((i) => i.def.atk)); const top = D.filter((i) => i.def.atk === mx);   // 解決時にだけ、山札を読む
  const c = top[top.length === 1 ? 0 : Math.floor(g.rng() * top.length)];
  g.infoN++; g.move(c, 'grave'); g.st.mill[1 - p]++; g.fx({ t: 'mill', p: 1 - p, n: 1 }); g.stat('ncBest', p); g.stat('ncBestAtk', p, c.def.atk);
  g.logOn && g.L(`${g.nm(1 - p)}：山札の最大ATKのカード(ATK${c.def.atk})が墓地へ送られた (残り${D.length})`);
  return c;
}

/* ① 墓喰いの招魂師: 基本の徴兵 */
def({ id: 'nchaunter', name: '墓喰いの招魂師', atk: 0, n: {},
  monster: { kind: 'util', hint: 'card', text: '召喚時：' + SHORT, on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && okTake(g, m.owner) }, resolve: (g, c) => { take(g, c.player, { def: c.def, k: 'M' }); } },
  magic: { kind: 'util', text: SHORT, can: (g, c) => okTake(g, c.player), resolve: (g, c) => { take(g, c.player, { def: c.def, k: 'S' }); } },
  trap: { kind: 'util', trig: 'destroyed', text: '相手の召喚体が戦闘で破壊されたとき：' + SHORT, cond: (g, c) => c.ev.player !== c.player && c.ev.reason === 'battle' && okTake(g, c.player), resolve: (g, c) => { take(g, c.player, { def: c.def, k: 'T' }); } } });
/* ② 玩具の糸主(旧 死都の門番, id ncgate): 招魂師を操る小柄な支配者。徴兵に加え、場に招魂師がいれば1ターン1度、起動効果で徴兵できる。呪文・仕掛けは招魂師より弱い */
const ncRevHaunter = (g, p) => okTake(g, p) && g.canSummon(p) && g.p[p].grave.some((i) => i.def.id === 'nchaunter');
const hauntersOf = (g, p) => g.p[p].field.filter((m) => m.def.id === 'nchaunter' && !m.ctrl);
/* 糸主の【傀儡の支配】(召喚時・準備フェイズ共通。糸主1体につき1ターンに1度) */
const puppetCan = (g, m) => m.ncUsed !== g.turn && g.canSummon(m.owner) && (ncRevHaunter(g, m.owner) || okTake(g, m.owner));
function puppet(g, m) {
  const p = m.owner; if (!puppetCan(g, m)) return; m.ncUsed = g.turn; const ks = [];
  if (ncRevHaunter(g, p)) ks.push({ key: 'haunter', modeLabel: '①自分の墓地の「墓喰いの招魂師」を蘇生する' }); if (okTake(g, p)) ks.push({ key: 'puppet', modeLabel: '②相手の墓地のカードを除外してトークンを出す(ATK+10なし)' });
  for (const it of ks) it.toString = () => it.modeLabel; const k = ks.length === 1 ? ks[0].key : g.pick(p, 'aiMode', '効果を選択', ks, { def: m.def, k: 'M' }).key;
  if (k === 'haunter') g.revive(p, (i) => i.def.id === 'nchaunter'); else take(g, p, { def: m.def, k: 'M' }, 0);
}
def({ id: 'ncgate', name: '玩具の糸主', atk: 0, n: { down: 100 },
  monster: { kind: 'util', hint: 'card', text: '【傀儡の支配】召喚時、または準備フェイズに1ターンに1度、次の1つを行う。\n①自分の墓地の「墓喰いの招魂師」を1体場に出す。\n②相手の墓地のカード1枚を除外し、その基本ATK(+10なし)のトークン1体を場に出す。', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && puppetCan(g, m) }, resolve: (g, c) => { if (c.mon) puppet(g, c.mon); },
    ability: { label: '傀儡の支配: ①招魂師の蘇生 か ②徴兵(+10なし)', can: (g, m) => puppetCan(g, m), resolve: (g, m) => { puppet(g, m); } } },
  magic: { kind: 'debuff', hint: 'weak', text: '自分のトークン1体を破壊し、相手の召喚体1体のATKを永続-100する。',
    target: (g, c) => g.p[1 - c.player].field.filter((m) => !g.immune(m)), can: (g, c) => myToks(g, c.player).length > 0,
    resolve: (g, c) => { const l = myToks(g, c.player); if (!l.length || !c.target || !c.target.onField) return; const t = l.length === 1 ? l[0] : g.pick(c.player, 'ncTok', '破壊する自分のトークンを選択', l, { def: c.def, k: 'S' }); if (!t) return; g.destroy(t, 'self'); g.stat('ncCost', c.player); g.addMod(c.target, -c.def.n.down, true); } },
  trap: { kind: 'buff', hint: 'weak', trig: 'attack', text: '自分のトークンが攻撃されたとき：そのATKを攻撃側と同じにする(このターン)。戦闘で破壊されたら、そのATK分HPを回復する。', cond: (g, c) => c.ev.player !== c.player && c.ev.attacker.onField && c.ev.target && c.ev.target.owner === c.player && c.ev.target.def.id === 'nctoken' && g.atk(c.ev.attacker) > g.atk(c.ev.target), resolve: (g, c) => { const t = c.ev.target; if (!t || !t.onField || !c.ev.attacker.onField) return; const d = g.atk(c.ev.attacker) - g.atk(t); if (d > 0) g.addMod(t, d, false); t.ncHeal = g.turn; } } });
/* ③ 最強埋葬: デッキ破壊の汎用札(ネクロマンシーでは、相手のエースを墓へ落として徴兵する) */
raw.push({ id: 'ncburial', name: '最強埋葬', theme: '汎', atk: 0, n: { mill: 2, tMill: 1 },
  monster: { kind: 'mill', text: '召喚時：相手の山札から、基本ATKが最も高いカード1枚を墓地へ送る。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.p[1 - m.owner].deck.length > 0 }, opt: true, resolve: (g, c) => { millBest(g, c.player); } },
  magic: { kind: 'mill', text: '相手の山札の上から2枚を墓地へ送る。', can: (g, c) => g.p[1 - c.player].deck.length > 0, resolve: (g, c) => { millN(g, c.player, c.def.n.mill); } },
  trap: { kind: 'mill', trig: 'summon', text: '相手の召喚時：相手の山札の上から1枚を墓地へ送る。', cond: (g, c) => c.ev.player !== c.player && g.p[1 - c.player].deck.length > 0, resolve: (g, c) => { millN(g, c.player, c.def.n.tMill); } } });

/* ④ 死者の名簿: ATK10以下のカード(屍デッキでは招魂師・糸主・最強埋葬)をサーチする。3用途とも同じ働き。呪文は消耗、召喚と仕掛けは同名1ターン1度 */
const rollOk = (i) => i.def.atk <= 10 && (i.def.theme === '屍' || i.def.id === 'ncburial');   // 屍のカードか最強埋葬だけ(他のデッキに汎用で使えないように)
const roll = (g, p) => g.search(p, rollOk);
def({ id: 'ncroll', name: '死者の名簿', atk: 0, noGuard: true, n: {},
  monster: { kind: 'search', hint: 'card', text: '召喚時：デッキからATK10以下の屍のカードか「最強埋葬」1枚を手札に加える。(同名1ターン1度)', on: { SUMMON: (g, m, ev) => selfSummon(g, m, ev) && g.deckHas(m.owner, rollOk) }, opt: true, resolve: (g, c) => { roll(g, c.player); } },
  magic: { kind: 'search', text: 'デッキからATK10以下の屍のカードか「最強埋葬」1枚を手札に加える。', can: (g, c) => g.deckHas(c.player, rollOk), resolve: (g, c) => { roll(g, c.player); } },
  trap: { kind: 'search', trig: 'summon', text: '相手の召喚時：デッキからATK10以下の屍のカードか「最強埋葬」1枚を手札に加える。', cond: (g, c) => c.ev.player !== c.player && g.deckHas(c.player, rollOk), resolve: (g, c) => { roll(g, c.player); } } });

/* ===== エクストラ2種(召喚専用) ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '屍', nc: true, magic: NO_MAGIC, trap: NO_TRAP }, o));
const fuseOn = (g, m, ev) => ev.mon === m && ev.from === 'extra';
xdef({ id: 'ncmass', name: '亡者の集合体', atk: 200, extra: { theme: '屍', nc: true, nct: true, tokOnly: true, n: 2, noReuse: true, cap: 10 }, n: { mill: 2 },
  monster: { kind: 'mill', text: '【合成: トークン2体】\n合成召喚時：相手の山札の上から2枚を墓地へ送る。', on: { SUMMON: fuseOn }, resolve: (g, c) => { millN(g, c.player, c.def.n.mill); } } });
xdef({ id: 'ncking', name: '冥府の葬送王', atk: 250, extra: { theme: '屍', nc: true, nct: true, needLow: true, needTok: true, n: 2, noReuse: true, cap: 10 }, n: {},
  monster: { kind: 'util', text: '【合成: 墓喰いの招魂師か玩具の糸主 1体＋トークン1体】\n合成召喚時：' + SHORT, on: { SUMMON: (g, m, ev) => fuseOn(g, m, ev) && okTake(g, m.owner) }, resolve: (g, c) => { take(g, c.player, { def: c.def, k: 'M' }); } } });

/* ===== トークン(デッキには入らない) ===== */
raw.push({ id: 'nctoken', name: '死者の兵', theme: '屍', nc: true, atk: 0, token: true, n: {},
  monster: { kind: 'none', text: '相手の墓地から呼んだ死者。効果なし。場にいる間、屍の使役者を守る(使役者は攻撃対象にならない)。' },
  magic: { kind: 'util', text: '(使用不可)', can: () => false, resolve: () => {} },
  trap: { kind: 'x', trig: 'attack', text: '(使用不可)', cond: () => false, resolve: () => {} } });

// v3.10 攻撃先の縛り: 屍の使役者(屍テーマの下級・エクストラ)は、死者の兵が場にいる間、攻撃対象にならない。カード文にも書く。
for (const d of raw) if (d.theme === '屍' && !d.token && !d.noGuard) { d.ncGuard = true; d.monster.text += '\n【死者の兵が自分の場にいる間、このカードは攻撃の対象にならない】'; }
W3.NC_DEFS = raw; W3.NC_MAIN = raw.filter((d) => d.nc && !d.extra && !d.token).map((d) => d.id); W3.NC_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
W3.ncTake = take; W3.ncPuppet = puppetRevive; W3.ncOk = okTake; W3.NC_CAP = CAP;
})();
