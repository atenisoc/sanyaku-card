/* トランプ兵の王国 (v3.21 試作): 「同じ名前を揃えれば、役が生まれる。」
 * 生きたトランプ兵(トークン4種)を並べ、同名のモンスターで【ポーカーの役】を作り、汎用エクストラ(スリーカード/フォーカード/フルハウス)を合成召喚する。
 * 役は「同じカード名」で数える(本ゲーム独自の判定。トークンも通常の召喚体も素材にできる)。
 * 【ループ防止】トークンを出す効果は、1ターンに合計4体まで。場は5体までなので、同名トークンが何体でも並ぶわけではない。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '札', trump: true, n: {} }, o));
const SUITS = { tkspade: ['スペード兵', 80, '黒い槍の兵'], tkheart: ['ハート兵', 50, '赤い盾の兵'], tkdiamond: ['ダイヤ兵', 30, '宝石の射手'], tkclub: ['クラブ兵', 100, '棍棒の重装兵'] };
const SID = Object.keys(SUITS);
for (const id of SID) raw.push({ id, name: SUITS[id][0], theme: '札', trump: true, atk: SUITS[id][1], token: true, n: {},
  monster: { kind: 'none', text: `トランプ兵のトークン(${SUITS[id][2]})。効果なし。同じ名前を揃えて、役の素材にする。`, on: {}, resolve: () => {} },
  magic: { kind: 'util', text: '(使用不可)', can: () => false, resolve: () => {} },
  trap: { kind: 'x', trig: 'attack', text: '(使用不可)', cond: () => false, resolve: () => {} } });
const isTok = (m) => !!m.def.trump && !!m.def.token;
const toks = (g, p) => g.p[p].field.filter((m) => isTok(m) && !m.ctrl);
const TL = 4;   // 1ターンに出せるトークンの合計
const room = (g, p) => g.canSummon(p) && g.limitUsed(p, 'tjGen') < TL;
/* トークンを1体出す(種類を選ぶ)。kinds: 選べる種類(省略で4種) */
function spawn(g, p, kinds, src) {
  if (!room(g, p)) return null; const ks = kinds || SID;
  const id = ks.length === 1 ? ks[0] : ks[g.choose(p, { type: 'pick', hint: 'pokerTok', label: '出すトランプ兵を選択', src, options: ks.map((k) => ({ item: { id: k, def: { name: SUITS[k][0] } }, label: SUITS[k][0] + `(ATK${SUITS[k][1]})` })) })];
  const inst = g.mk(id, p); const m = g.summon(p, inst, 'special'); if (m) { g.limitInc(p, 'tjGen'); g.stat('tjTok', p); } return m;
}
function swap(g, p, src) {   // 場のトークン1体を、別の種類のトークンに置き換える
  const l = toks(g, p); if (!l.length) return false; const t = l.length === 1 ? l[0] : g.pick(p, 'pokerOut', '置き換える自分のトークンを選択', l, src); if (!t) return false;
  const others = SID.filter((k) => k !== t.def.id); const k = others[g.choose(p, { type: 'pick', hint: 'pokerTok', label: '新しく出すトランプ兵を選択', src, options: others.map((q) => ({ item: { id: q, def: { name: SUITS[q][0] } }, label: SUITS[q][0] })) })];
  const slot = t.slot; g.sendCost(t); const m = g.summon(p, g.mk(k, p), 'special'); if (m) g.stat('tjSwap', p); return !!m;
}
const ownBody = (g, p) => g.p[p].field.filter((m) => !m.ctrl && !m.def.token && !m.def.extra);
const okSwap = (g, p) => toks(g, p).length > 0;
const TJ = (i) => !!i.def.trump && !i.def.token && !i.def.extra;
const drawN = (g, p, n) => { const k = Math.min(n, g.p[p].deck.length); if (k > 0) g.draw(p, k); };
const topFoe = (g, p) => g.p[1 - p].field.filter((m) => !g.immune(m)).sort((a, b) => g.atk(b) - g.atk(a))[0] || null;
const mkM = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, opt: true,
  on: s.sum ? { SUMMON: (g, m, ev) => ev.mon === m && s.sum.ok(g, m.owner, m) } : {},
  resolve: (g, c) => { if (s.sum && s.sum.ok(g, c.player, c.mon)) s.sum.act(g, c); } });
const mkS = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, can: (g, c) => s.ok(g, c.player), resolve: (g, c) => { if (s.ok(g, c.player)) s.act(g, c); } });
const whenAtk = (g, c) => c.ev.player !== c.player && c.ev.attacker.onField;
const mkT = (s) => ({ kind: s.kind, trig: s.trig || 'attack', text: s.text, hint: s.hint, cond: (g, c) => (s.when ? s.when(g, c) : whenAtk(g, c)) && (!s.ok || s.ok(g, c.player)), resolve: (g, c) => { if (!s.ok || s.ok(g, c.player)) s.act(g, c); } });
const ANY = (g, p) => room(g, p);
const TXT_LIM = '(トークンを出す効果は、1ターン合計4体まで)';

/* ---- 汎用エクストラ: ポーカーの役。素材は「同じカード名」。トークンも通常の召喚体も使える ---- */
const xdef = (o) => raw.push(Object.assign({ theme: '汎', n: {} }, o));
xdef({ id: 'xpthree', name: 'スリーカード', atk: 300, extra: { theme: null, n: 3, same: true, tokOk: true, noReuse: true, poker: true },
  monster: mkM({ kind: 'draw', text: '【合成: 同名のモンスター3体(トークン可)】召喚時：カードを1枚引く。', sum: { ok: (g, p) => g.p[p].deck.length > 0, act: (g, c) => drawN(g, c.player, 1) } }) });
xdef({ id: 'xpfour', name: 'フォーカード', atk: 450, extra: { theme: null, n: 4, same: true, tokOk: true, noReuse: true, poker: true },
  monster: mkM({ kind: 'debuff', text: '【合成: 同名のモンスター4体(トークン可)】召喚時：相手のATK最大の召喚体のATKを、このターン300下げる。', sum: { ok: (g, p) => !!topFoe(g, p), act: (g, c) => { const t = topFoe(g, c.player); if (t) g.addMod(t, -300, false); } } }) });
xdef({ id: 'xpfull', name: 'フルハウス', atk: 400, extra: { theme: null, n: 5, fh: true, tokOk: true, noReuse: true, poker: true },
  monster: mkM({ kind: 'debuff', text: '【合成: 同名3体＋別の同名2体(トークン可)】召喚時：相手の召喚体すべてのATKを、このターン100下げる。', sum: { ok: (g, p) => g.p[1 - p].field.some((m) => !g.immune(m)), act: (g, c) => { for (const m of g.p[1 - c.player].field.slice()) if (!g.immune(m)) g.addMod(m, -100, false); } } }) });

/* ---- メインデッキ(各3枚×8種) ---- */
def({ id: 'tjdealer', name: '謎のディーラー', atk: 150,
  monster: mkM({ kind: 'token', text: '召喚時：好きなトランプ兵のトークンを1体出す。(同名1ターン1度)' + TXT_LIM, sum: { ok: ANY, act: (g, c) => spawn(g, c.player, null, { def: c.def, k: 'M' }) } }),
  magic: mkS({ kind: 'search', ok: (g, p) => g.deckHas(p, TJ), text: '山札からトランプ王国の召喚体を1枚手札に加える。', act: (g, c) => { g.search(c.player, TJ); } }),
  trap: mkT({ kind: 'debuff', text: '相手の攻撃宣言時：自分のトークン1体を別の種類に置き換え、攻撃してきた召喚体のATKをこのターン100下げる。', ok: okSwap, act: (g, c) => { swap(g, c.player, { def: c.def, k: 'T' }); g.addMod(c.ev.attacker, -100, false); } }) });
def({ id: 'tjjoker', name: '笑う道化(ジョーカー)', atk: 100,
  monster: mkM({ kind: 'token', text: '召喚時：自分のトークン1体を、別の種類のトークンに置き換える。(同名1ターン1度)', sum: { ok: okSwap, act: (g, c) => { swap(g, c.player, { def: c.def, k: 'M' }); } } }),
  magic: mkS({ kind: 'token', ok: (g, p) => ANY(g, p) && toks(g, p).length > 0, text: '自分の場に最も多い種類のトランプ兵を、1体出す。' + TXT_LIM, act: (g, c) => { const cnt = {}; for (const m of toks(g, c.player)) cnt[m.def.id] = (cnt[m.def.id] || 0) + 1; const k = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0]; if (k) spawn(g, c.player, [k], { def: c.def, k: 'S' }); } }),
  trap: mkT({ kind: 'token', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKをこのターン100下げ、自分の場にいる種類のトランプ兵を1体出す。', ok: (g, p) => ANY(g, p) && toks(g, p).length > 0, act: (g, c) => { g.addMod(c.ev.attacker, -100, false); const cnt = {}; for (const m of toks(g, c.player)) cnt[m.def.id] = (cnt[m.def.id] || 0) + 1; const k = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0]; if (k) spawn(g, c.player, [k], { def: c.def, k: 'T' }); } }) });
const suitCap = (id, nm, atk, tk, hint, flav) => ({ id, nm, atk, tk, hint, flav });
def({ id: 'tjspade', name: '槍兵長スペード', atk: 200,
  monster: mkM({ kind: 'token', text: '召喚時：スペード兵を2体出す。(場に空きがある分だけ)(同名1ターン1度)' + TXT_LIM, sum: { ok: ANY, act: (g, c) => { spawn(g, c.player, ['tkspade']); spawn(g, c.player, ['tkspade']); } } }),
  magic: mkS({ kind: 'token', ok: (g, p) => room(g, p) && g.p[p].field.length <= 3, text: 'スペード兵を2体出す。(場に2体分の空きが必要)' + TXT_LIM, act: (g, c) => { spawn(g, c.player, ['tkspade']); spawn(g, c.player, ['tkspade']); } }),
  trap: mkT({ kind: 'debuff', text: '相手の攻撃宣言時：攻撃してきた召喚体のATKを、このターン150下げる。', act: (g, c) => g.addMod(c.ev.attacker, -150, false) }) });
def({ id: 'tjheart', name: '盾兵長ハート', atk: 150,
  monster: mkM({ kind: 'token', text: '召喚時：ハート兵を2体出す。(場に空きがある分だけ)(同名1ターン1度)' + TXT_LIM, sum: { ok: ANY, act: (g, c) => { spawn(g, c.player, ['tkheart']); spawn(g, c.player, ['tkheart']); } } }),
  magic: mkS({ kind: 'token', ok: (g, p) => room(g, p) && g.p[p].field.length <= 3, text: 'ハート兵を2体出す。(場に2体分の空きが必要)' + TXT_LIM, act: (g, c) => { spawn(g, c.player, ['tkheart']); spawn(g, c.player, ['tkheart']); } }),
  trap: mkT({ kind: 'heal', text: '相手の攻撃宣言時：自分のHPを200回復する。', act: (g, c) => g.heal(c.player, 200) }) });
def({ id: 'tjdiamond', name: '射手長ダイヤ', atk: 150,
  monster: mkM({ kind: 'token', text: '召喚時：ダイヤ兵を2体出す。(場に空きがある分だけ)(同名1ターン1度)' + TXT_LIM, sum: { ok: ANY, act: (g, c) => { spawn(g, c.player, ['tkdiamond']); spawn(g, c.player, ['tkdiamond']); } } }),
  magic: mkS({ kind: 'token', ok: (g, p) => room(g, p) && g.p[p].field.length <= 3, text: 'ダイヤ兵を2体出す。(場に2体分の空きが必要)' + TXT_LIM, act: (g, c) => { spawn(g, c.player, ['tkdiamond']); spawn(g, c.player, ['tkdiamond']); } }),
  trap: mkT({ kind: 'burn', trig: 'summon', when: (g, c) => c.ev.player !== c.player && c.ev.mon.onField, text: '相手の召喚時：相手に100ダメージを与える。', act: (g, c) => g.burn(1 - c.player, 100) }) });
def({ id: 'tjclub', name: '重装長クラブ', atk: 250,
  monster: mkM({ kind: 'token', text: '召喚時：クラブ兵を2体出す。(場に空きがある分だけ)(同名1ターン1度)' + TXT_LIM, sum: { ok: ANY, act: (g, c) => { spawn(g, c.player, ['tkclub']); spawn(g, c.player, ['tkclub']); } } }),
  magic: mkS({ kind: 'token', ok: (g, p) => room(g, p) && g.p[p].field.length <= 3, text: 'クラブ兵を2体出す。(場に2体分の空きが必要)' + TXT_LIM, act: (g, c) => { spawn(g, c.player, ['tkclub']); spawn(g, c.player, ['tkclub']); } }),
  trap: mkT({ kind: 'token', trig: 'destroyed', when: (g, c) => c.ev.player === c.player, ok: ANY, text: '自分の召喚体が破壊されたとき：クラブ兵を1体出す。' + TXT_LIM, act: (g, c) => spawn(g, c.player, ['tkclub']) }) });
def({ id: 'tjredeal', name: '配り直しの手', atk: 100,
  monster: mkM({ kind: 'token', text: '召喚時：自分のトークン1体を、別の種類のトークンに置き換える。(同名1ターン1度)', sum: { ok: okSwap, act: (g, c) => { swap(g, c.player, { def: c.def, k: 'M' }); } } }),
  magic: mkS({ kind: 'token', ok: (g, p) => okSwap(g, p) || (ownBody(g, p).length > 0 && room(g, p)), text: '次の2つのうち1つを選んで行う。①自分のトークン1体を別の種類に置き換え、カードを1枚引く。②自分の通常の召喚体1体を墓地へ送り、好きなトランプ兵を2体出す。' + TXT_LIM, act: (g, c) => { const bd = ownBody(g, c.player), can2 = bd.length > 0 && room(g, c.player), can1 = okSwap(g, c.player); const m2 = can2 && (!can1 || g.choose(c.player, { type: 'pick', hint: 'pokerMode', label: '効果を選択', src: { def: c.def, k: 'S' }, options: [{ item: { key: 'swap', def: { name: '置き換えて1枚引く' } }, label: '①置き換えて1枚引く' }, { item: { key: 'melt', def: { name: '通常の召喚体を2体のトランプ兵に' } }, label: '②召喚体を墓地へ送り、トランプ兵を2体' }] }) === 1); if (m2) { const t = bd.length === 1 ? bd[0] : g.pick(c.player, 'pokerOut', '墓地へ送る召喚体を選択', bd, { def: c.def, k: 'S' }); g.sendCost(t); spawn(g, c.player, null, { def: c.def, k: 'S' }); spawn(g, c.player, null, { def: c.def, k: 'S' }); } else if (swap(g, c.player, { def: c.def, k: 'S' })) drawN(g, c.player, 1); } }),
  trap: mkT({ kind: 'token', trig: 'destroyed', when: (g, c) => c.ev.player === c.player && isTok(c.ev.mon), ok: ANY, text: '自分のトークンが破壊されたとき：好きなトランプ兵を1体出す。' + TXT_LIM, act: (g, c) => spawn(g, c.player, null, { def: c.def, k: 'T' }) }) });
def({ id: 'tjshuffle', name: 'シャッフルの魔術師', atk: 150,
  monster: mkM({ kind: 'draw', text: '召喚時：手札を1枚捨てて、カードを2枚引く。(同名1ターン1度)', sum: { ok: (g, p) => g.p[p].hand.length >= 2 && g.p[p].deck.length >= 2, act: (g, c) => { g.discardOwn(c.player, 1); drawN(g, c.player, 2); } } }),
  magic: mkS({ kind: 'salvage', ok: (g, p) => !g.graveLimited(p) && g.limitUsed(p, 'tjSalv') < 1 && g.p[p].grave.some((i) => TJ(i)), text: '自分の墓地からトランプ王国のカードを1枚手札に加える。(1ターン1度)', act: (g, c) => { const l = W3.uniqById(g.p[c.player].grave.filter(TJ)); const t = g.pick(c.player, 'card', '回収するカードを選択', l); if (t && g.salvageInst(c.player, t)) g.limitInc(c.player, 'tjSalv'); } }),
  trap: mkT({ kind: 'freeze', text: '相手の攻撃宣言時：攻撃してきた召喚体を凍結する。', act: (g, c) => g.freeze(c.ev.attacker) }) });

W3.TRUMP_DEFS = raw; W3.TRUMP_MAIN = raw.filter((d) => !d.extra && !d.token).map((d) => d.id);
})();
