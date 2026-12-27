/* 再生成の書斎 (旧称 漂流郵便局。2026-12-27 に見た目だけ変更。id・テーマ記号「郵」・効果は元のまま) v3.21: GPT考案デッキ。自分の召喚体を手札へ戻し(帰便)、別の役目で使い直す。
 * 【再生成】(旧称 帰便)自分の効果で、自分の場の郵便局の召喚体(エクストラ・トークンを除く)を手札に戻すこと。専用のイベントは持たず、効果の中で完結させる。
 * 【歯止め】郵便局の効果による、手札からの特殊召喚は自分のターン(その1ターン)で合計2体まで(limit 'postSp')。同名の召喚時効果は同名1ターン1度。
 *   戻した召喚体のATK変化・耐性は場を離れる時点で消える(新しい召喚体として出し直す)。通常召喚権は戻しても復活しない。
 *   (このゲームの通常召喚は1ターンに何度でも出せるため) 帰便したカードを同じターンに召喚し直すことはできない(engine: retTurn)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '郵', post: true, n: {} }, o));
const PM = (m) => !!m.def.post && !m.def.extra && !m.def.token;      // 場の書斎下級
const PI = (i) => !!i.def.post && !i.def.extra && !!i.def.monster;     // カードとしての書斎下級
const own = (g, p) => g.p[p].field.filter((m) => !m.ctrl && PM(m));
const foes = (g, p) => g.p[1 - p].field.filter((m) => !g.immune(m));
const drawN = (g, p, n) => { const k = Math.min(n, g.p[p].deck.length); if (k > 0) g.draw(p, k); };
const SPMAX = 2, spLeft = (g, p) => g.limitUsed(p, 'postSp') < SPMAX;
/* 場の書斎下級を1体選んで手札に戻す(再生成)。except: 戻せない召喚体(自分自身)。戻した召喚体を返す(戻せなければ null) */
function ret(g, p, except, src) {
  const l = own(g, p).filter((m) => m !== except); if (!l.length) return null;
  const t = l.length === 1 ? l[0] : g.pick(p, 'postOut', '手札に戻す書斎の召喚体を選択', l, src); if (!t) return null;
  const inst = t.inst; if (!g.bounce(t)) return null; inst.retTurn = g.turn; g.stat('postRet', p); g.limitInc(p, 'gsRet'); duetTrig(g, p, '再生成'); return inst;
}
function yn(g, p, label, src) { return g.choose(p, { type: 'pick', hint: 'postYN', label, src, options: [{ item: { key: 'y', def: { name: 'する' } }, label: 'する' }, { item: { key: 'n', def: { name: 'しない' } }, label: 'しない' }] }) === 0; }
/* 手札から、名前の違う書斎下級を特殊召喚する(場の空きと、書斎の特殊召喚上限2体/ターンを守る) */
function spHand(g, p, notName, src) {
  if (!spLeft(g, p) || !g.p[p].field.length < 5) return false;
  const l = g.p[p].hand.filter((i) => PI(i) && i.def.id !== notName); if (!l.length) return false;
  const t = l.length === 1 ? l[0] : g.pick(p, 'postIn', '手札から特殊召喚する書斎の召喚体を選択', l, src); if (!t) return false;
  const m = g.summon(p, t, 'special'); if (m) { g.limitInc(p, 'postSp'); g.stat('postSp', p); } return !!m;
}
const salv = (g, p, notName) => { if (g.graveLimited(p)) return false; const l = W3.uniqById(g.p[p].grave.filter((i) => PI(i) && i.def.id !== notName)); if (!l.length) return false; const t = g.pick(p, 'card', '手札に加える書斎の召喚体を選択', l); return !!(t && g.salvageInst(p, t)); };
const okSalv = (g, p, notName) => !g.graveLimited(p) && g.p[p].grave.some((i) => PI(i) && i.def.id !== notName);
const searchP = (g, p, notName) => { g.search(p, (i) => PI(i) && i.def.id !== notName); };
const okSearch = (g, p, notName) => g.deckHas(p, (i) => PI(i) && i.def.id !== notName);
const guard1 = (g, m) => { if (m && m.onField) m.guard = Math.min(1, (m.guard || 0) + 1); };
const topFoe = (g, p) => foes(g, p).slice().sort((a, b) => g.atk(b) - g.atk(a))[0] || null;
const debuff = (g, p, amt, src) => { const f = foes(g, p); if (!f.length) return; const t = g.pick(p, 'debuff', 'ATKを下げる相手を選択', f, src); if (t) g.addMod(t, -amt, false); };

const mkM = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, opt: true,
  on: s.sum ? { SUMMON: (g, m, ev) => ev.mon === m && (!s.sum.ok || s.sum.ok(g, m.owner, m)) } : {},
  resolve: (g, c) => { if (s.sum) s.sum.act(g, c); } });
const mkS = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, can: (g, c) => s.ok(g, c.player), resolve: (g, c) => { if (s.ok(g, c.player)) s.act(g, c); } });
const atkAny = (g, c) => c.ev.player !== c.player && c.ev.attacker.onField;
const mkT = (s) => ({ kind: s.kind, trig: s.trig || 'attack', text: s.text, hint: s.hint, cond: (g, c) => (s.when ? s.when(g, c) : atkAny(g, c)) && (!s.ok || s.ok(g, c.player)), resolve: (g, c) => { if (!s.ok || s.ok(g, c.player)) s.act(g, c); } });
const hasP = (g, p) => own(g, p).length > 0;
const lostMine = (g, c) => c.ev.player === c.player && c.ev.mon && PI({ def: c.ev.mon.def || c.ev.mon });
const T_NEG = (txt) => mkT({ kind: 'negateAttack', text: '相手の攻撃宣言時：自分の書斎下級1体を手札に戻し、その攻撃を無効にする。', ok: hasP, act: (g, c) => { if (ret(g, c.player, null, { def: c.def, k: 'T' })) c.ev.negated = true; } });

def({ id: 'postcourier', name: '書きかけの筆記人形', atk: 100,
  monster: mkM({ kind: 'draw', text: '召喚時：カードを1枚引き、手札を1枚捨てる。(同名1ターン1度)', sum: { ok: (g, p) => g.p[p].deck.length > 0, act: (g, c) => { drawN(g, c.player, 1); g.discardOwn(c.player, 1); } } }),
  magic: mkS({ kind: 'return', ok: hasP, text: '自分の書斎下級1体を手札に戻す。その後、カードを1枚引く。', act: (g, c) => { if (ret(g, c.player, null, { def: c.def, k: 'S' })) drawN(g, c.player, 1); } }),
  trap: T_NEG() });
def({ id: 'postpigeon', name: '差し替えの紙鳥', atk: 50,
  monster: mkM({ kind: 'return', text: '召喚時：自分の他の書斎下級1体を手札に戻してもよい。戻した場合、カードを1枚引く。(同名1ターン1度)', sum: { ok: (g, p, m) => own(g, p).some((x) => x !== m), act: (g, c) => { if (own(g, c.player).some((x) => x !== c.mon) && yn(g, c.player, '書斎の召喚体を1体手札に戻して、1枚引きますか？', { def: c.def, k: 'M' }) && ret(g, c.player, c.mon, { def: c.def, k: 'M' })) drawN(g, c.player, 1); } } }),
  magic: mkS({ kind: 'return', ok: (g, p) => hasP(g, p) && spLeft(g, p) && g.p[p].hand.some(PI), text: '自分の書斎下級1体を手札に戻し、手札から別名の書斎下級1体を特殊召喚する。(書斎の手札特殊召喚は1ターン合計2体まで)', act: (g, c) => { const r = ret(g, c.player, null, { def: c.def, k: 'S' }); if (r) spHand(g, c.player, r.def.id, { def: c.def, k: 'S' }); } }),
  trap: mkT({ kind: 'salvage', trig: 'destroyed', when: lostMine, ok: (g, p) => okSalv(g, p), text: '自分の書斎の召喚体が破壊されたとき：自分の墓地の書斎下級1枚を手札に加える。', act: (g, c) => { salv(g, c.player); } }) });
def({ id: 'postbox', name: '赤入れの校正機', atk: 100,
  monster: mkM({ kind: 'debuff', text: '召喚時：自分の場に他の書斎下級がいれば、その1体を手札に戻し、相手の召喚体1体のATKをこのターン100下げる。(同名1ターン1度)', sum: { ok: (g, p, m) => own(g, p).some((x) => x !== m), act: (g, c) => { if (ret(g, c.player, c.mon, { def: c.def, k: 'M' })) debuff(g, c.player, 100, { def: c.def, k: 'M' }); } } }),
  magic: mkS({ kind: 'return', ok: (g, p) => hasP(g, p) && foes(g, p).length > 0, text: '自分の書斎下級1体を手札に戻し、相手の召喚体1体のATKをこのターン200下げる。', act: (g, c) => { if (ret(g, c.player, null, { def: c.def, k: 'S' })) debuff(g, c.player, 200, { def: c.def, k: 'S' }); } }),
  trap: mkT({ kind: 'debuff', ok: hasP, text: '相手の攻撃宣言時：自分の書斎下級1体を手札に戻し、攻撃してきた召喚体のATKをこのターン200下げる。', act: (g, c) => { if (ret(g, c.player, null, { def: c.def, k: 'T' })) g.addMod(c.ev.attacker, -200, false); } }) });
def({ id: 'postowl', name: '反故拾いの夜梟', atk: 100,
  monster: mkM({ kind: 'salvage', text: '召喚時：自分の墓地の書斎下級1枚を手札に加える。(同名1ターン1度)', sum: { ok: (g, p) => okSalv(g, p), act: (g, c) => { salv(g, c.player); } } }),
  magic: mkS({ kind: 'return', ok: (g, p) => hasP(g, p), text: '自分の書斎下級1体を手札に戻し、墓地の別名の書斎下級1枚を手札に加える。', act: (g, c) => { const r = ret(g, c.player, null, { def: c.def, k: 'S' }); if (r) salv(g, c.player, r.def.id); } }),
  trap: mkT({ kind: 'salvage', trig: 'destroyed', when: lostMine, ok: (g, p) => !g.graveLimited(p), text: '自分の書斎の召喚体が破壊されたとき：そのカードを墓地から手札に加える。', act: (g, c) => { const i = c.ev.mon.inst || c.ev.mon; if (i && i.zone === 'grave') g.salvageInst(c.player, i); } }) });
def({ id: 'postkeeper', name: '清書の書記', atk: 150,
  monster: mkM({ kind: 'return', text: '召喚時：自分の他の書斎下級1体を手札に戻してもよい。戻した場合、このカードのATKをこのターン150上げる。(同名1ターン1度)', sum: { ok: (g, p, m) => own(g, p).some((x) => x !== m), act: (g, c) => { if (own(g, c.player).some((x) => x !== c.mon) && yn(g, c.player, '書斎の召喚体を1体手札に戻して、ATK+150しますか？', { def: c.def, k: 'M' }) && ret(g, c.player, c.mon, { def: c.def, k: 'M' })) g.addMod(c.mon, 150, false); } } }),
  magic: mkS({ kind: 'buff', ok: hasP, text: '自分の書斎の召喚体1体のATKをこのターン150上げる。', act: (g, c) => { const l = own(g, c.player); const t = l.length === 1 ? l[0] : g.pick(c.player, 'buff', '強化する召喚体を選択', l, { def: c.def, k: 'S' }); if (t) g.addMod(t, 150, false); } }),
  trap: mkT({ kind: 'buff', when: (g, c) => c.ev.player !== c.player && c.ev.target && c.ev.target.owner === c.player && PM(c.ev.target) && c.ev.target.onField, text: '相手が自分の書斎の召喚体を攻撃したとき：攻撃された召喚体のATKをこのターン200上げる。', act: (g, c) => g.addMod(c.ev.target, 200, false) }) });
def({ id: 'postnavigator', name: '索引の司書機', atk: 100,
  monster: mkM({ kind: 'search', text: '召喚時：山札から別名の書斎下級1枚を手札に加える。(同名1ターン1度)', sum: { ok: (g, p, m) => okSearch(g, p, m.def.id), act: (g, c) => { searchP(g, c.player, c.mon.def.id); } } }),
  magic: mkS({ kind: 'return', ok: (g, p) => hasP(g, p) && okSearch(g, p), text: '自分の書斎下級1体を手札に戻し、山札から書斎下級1枚を手札に加える。', act: (g, c) => { if (ret(g, c.player, null, { def: c.def, k: 'S' })) searchP(g, c.player); } }),
  trap: mkT({ kind: 'search', trig: 'summon', when: (g, c) => c.ev.player !== c.player && c.ev.mon.onField, ok: (g, p) => okSearch(g, p), text: '相手の召喚時：山札から書斎下級1枚を手札に加える。', act: (g, c) => { searchP(g, c.player); } }) });
def({ id: 'postmechanic', name: '綴じ直しの製本工', atk: 150,
  monster: mkM({ kind: 'return', text: '召喚時：自分の他の書斎下級1体を手札に戻し、手札から別名の書斎下級1体を特殊召喚してもよい。(同名1ターン1度・書斎の手札特殊召喚は1ターン合計2体まで)', sum: { ok: (g, p, m) => own(g, p).some((x) => x !== m) && spLeft(g, p), act: (g, c) => { if (!own(g, c.player).some((x) => x !== c.mon) || !yn(g, c.player, '書斎の召喚体を戻して、別名の書斎下級を特殊召喚しますか？', { def: c.def, k: 'M' })) return; const r = ret(g, c.player, c.mon, { def: c.def, k: 'M' }); if (r) spHand(g, c.player, r.def.id, { def: c.def, k: 'M' }); } } }),
  magic: mkS({ kind: 'guard', ok: (g, p) => own(g, p).length >= 2, text: '自分の書斎下級1体を手札に戻し、自分の書斎の召喚体1体に効果破壊耐性を1回与える。(場に書斎の召喚体が2体以上いるとき)', act: (g, c) => { if (ret(g, c.player, null, { def: c.def, k: 'S' })) { const l = own(g, c.player); const t = l.length === 1 ? l[0] : g.pick(c.player, 'buff', '耐性を与える召喚体を選択', l, { def: c.def, k: 'S' }); guard1(g, t); } } }),
  trap: mkT({ kind: 'guard', when: (g, c) => c.ev.player !== c.player && c.ev.target && c.ev.target.owner === c.player && PM(c.ev.target) && c.ev.target.onField, text: '相手が自分の書斎の召喚体を攻撃したとき：その召喚体に効果破壊耐性を1回与え、攻撃してきた召喚体のATKをこのターン100下げる。', act: (g, c) => { guard1(g, c.ev.target); g.addMod(c.ev.attacker, -100, false); } }) });
def({ id: 'postletter', name: '白紙の一枚', atk: 50,
  monster: mkM({ kind: 'heal', text: '召喚時：自分の書斎下級1体を手札に戻してもよい。戻した場合、自分のHPを150回復する。(同名1ターン1度)', sum: { ok: (g, p, m) => own(g, p).some((x) => x !== m), act: (g, c) => { if (own(g, c.player).some((x) => x !== c.mon) && yn(g, c.player, '書斎の召喚体を1体手札に戻して、HPを150回復しますか？', { def: c.def, k: 'M' }) && ret(g, c.player, c.mon, { def: c.def, k: 'M' })) g.heal(c.player, 150); } } }),
  magic: mkS({ kind: 'heal', ok: hasP, text: '自分の書斎下級1体を手札に戻し、自分のHPを200回復する。', act: (g, c) => { if (ret(g, c.player, null, { def: c.def, k: 'S' })) g.heal(c.player, 200); } }),
  trap: mkT({ kind: 'negateAttack', when: (g, c) => c.ev.player !== c.player && !c.ev.target, text: '相手のダイレクトアタック宣言時：その攻撃を無効にし、自分のHPを100回復する。', act: (g, c) => { c.ev.negated = true; g.heal(c.player, 100); } }) });
def({ id: 'poststamp', name: '取り消し線の精霊', atk: 100,
  monster: mkM({ kind: 'bounce', text: '召喚時：自分の他の書斎下級1体を手札に戻してもよい。戻した場合、相手のATK250以下の召喚体1体を持ち主の手札に戻す。(同名1ターン1度)', sum: { ok: (g, p, m) => own(g, p).some((x) => x !== m) && foes(g, p).some((x) => g.atk(x) <= 250), act: (g, c) => { const f = foes(g, c.player).filter((x) => g.atk(x) <= 250); if (!own(g, c.player).some((x) => x !== c.mon) || !f.length || !yn(g, c.player, '書斎の召喚体を戻して、相手のATK250以下の召喚体を手札に戻しますか？', { def: c.def, k: 'M' })) return; if (ret(g, c.player, c.mon, { def: c.def, k: 'M' })) { const t = g.pick(c.player, 'debuff', '手札に戻す相手の召喚体を選択', f.filter((x) => x.onField), { def: c.def, k: 'M' }); if (t) g.bounce(t); } } } }),
  magic: mkS({ kind: 'bounce', ok: (g, p) => hasP(g, p) && foes(g, p).some((x) => g.atk(x) <= 200), text: '自分の書斎下級1体を手札に戻し、相手のATK200以下の召喚体1体を手札に戻す。', act: (g, c) => { if (ret(g, c.player, null, { def: c.def, k: 'S' })) { const f = foes(g, c.player).filter((x) => g.atk(x) <= 200); const t = f.length ? g.pick(c.player, 'debuff', '手札に戻す相手の召喚体を選択', f, { def: c.def, k: 'S' }) : null; if (t) g.bounce(t); } } }),
  trap: T_NEG() });
def({ id: 'postmaster', name: '書斎の番人', atk: 200,
  monster: mkM({ kind: 'salvage', text: '召喚時：自分の墓地の書斎下級1枚を手札に加える。その後、自分の他の書斎下級1体を手札に戻してもよい。戻した場合、このカードのATKをこのターン100上げる。(同名1ターン1度)', sum: { ok: (g, p) => okSalv(g, p) || own(g, p).length > 1, act: (g, c) => { salv(g, c.player); if (own(g, c.player).some((x) => x !== c.mon) && yn(g, c.player, '書斎の召喚体を1体手札に戻して、ATK+100しますか？', { def: c.def, k: 'M' }) && ret(g, c.player, c.mon, { def: c.def, k: 'M' })) g.addMod(c.mon, 100, false); } } }),
  magic: mkS({ kind: 'return', ok: (g, p) => hasP(g, p) && spLeft(g, p) && g.p[p].hand.some(PI), text: '自分の書斎下級1体を手札に戻し、手札の別名の書斎下級1体を特殊召喚する。(書斎の手札特殊召喚は1ターン合計2体まで)', act: (g, c) => { const r = ret(g, c.player, null, { def: c.def, k: 'S' }); if (r) spHand(g, c.player, r.def.id, { def: c.def, k: 'S' }); } }),
  trap: T_NEG() });

/* ---- エクストラ(書斎の下級が素材) ---- */
const xdef = (o) => raw.push(Object.assign({ theme: '郵', post: true, n: {} }, o));
const XP = (n) => ({ theme: '郵', n, noReuse: true, atkCap: 400, exclusive: true, cap: 10, post: true });
const fuseOn = (g, m, ev) => ev.mon === m && ev.from === 'extra';
const xM = (kind, text, act) => ({ kind, text, on: { SUMMON: fuseOn }, resolve: act });
xdef({ id: 'xpostboat', name: '第二稿', atk: 250, extra: XP(2), monster: xM('salvage', '【合成: 書斎の下級2体】\n合成召喚時：自分の墓地の書斎下級1枚を手札に加える。', (g, c) => { salv(g, c.player); }) });
xdef({ id: 'xpostcarrier', name: '千の言い換え', atk: 300, extra: XP(3), monster: xM('summon', '【合成: 書斎の下級3体】\n合成召喚時：自分の手札から書斎下級1体を特殊召喚してもよい。(書斎の手札特殊召喚は1ターン合計2体まで)', (g, c) => { spHand(g, c.player, null, { def: c.def, k: 'M' }); }) });
xdef({ id: 'xposttower', name: '問いに応える者', atk: 350, extra: XP(3), monster: xM('salvage', '【合成: 書斎の下級3体】\n合成召喚時：自分の墓地の書斎下級1枚を手札に加える。その後、相手の召喚体1体のATKをこのターン150下げる。', (g, c) => { salv(g, c.player); debuff(g, c.player, 150, { def: c.def, k: 'M' }); }) });
xdef({ id: 'xpostark', name: '再生成の主', atk: 400, extra: XP(3), monster: xM('revive', '【合成: 書斎の下級3体】\n合成召喚時：自分の墓地の書斎下級1体を場に出してもよい。(書斎の特殊召喚の合計2体までに数える)', (g, c) => { if (!spLeft(g, c.player) || !g.p[c.player].field.length < 5) return; const l = W3.uniqById(g.p[c.player].grave.filter(PI)); if (!l.length || g.graveDenied(c.player)) return; const t = l.length === 1 ? l[0] : g.pick(c.player, 'card', '場に出す書斎の召喚体を選択', l, { def: c.def, k: 'M' }); if (t && g.reviveInst(c.player, t)) g.limitInc(c.player, 'postSp'); }) });

/* ---- 競作 ― 幕と稿 (2026-12-27 新規・No.960): 三幕劇場(CC)と再生成の書斎(GPT)の、両方のデッキに入るエクストラ。
 *   素材: 三幕劇場の劇団員 と 書斎の下級 を、合わせて3体(混ぜてもよい。デッキ構築で2つを混ぜたときのため)。合成体・トークンは素材にできない。
 *   合成召喚時: 自分の墓地の劇団員か書斎の下級1枚を手札に加える。
 *   場にいる間: 自分が【上演】か【再生成】を行うたび、1枚引く(1ターンに1度。limit 'duetDraw')。上演は W3.smAfterPlay、再生成は ret() から呼ぶ。 ---- */
const DUO = (d) => !!(d.stage || d.post) && !d.extra && !d.token && !!d.monster;
function duetTrig(g, p, what) {
  if (g.over || !g.p[p].field.some((x) => !x.ctrl && x.def.id === 'xduet') || g.limitUsed(p, 'duetDraw') >= 1 || !g.p[p].deck.length) return;
  g.limitInc(p, 'duetDraw'); g.logOn && g.L(`${g.nm(p)}：競作 ― 幕と稿 — ${what}に合わせて1枚引く`); g.draw(p, 1); g.stat('duetDraw', p);
}
{ const prev = W3.smAfterPlay; W3.smAfterPlay = (g, m) => { g.limitInc(m.owner, 'gsPlay'); if (prev) prev(g, m); if (!g.over) duetTrig(g, m.owner, '上演'); }; }
raw.push({ id: 'xduet', name: '競作 ― 幕と稿', theme: '郵', duet: true, atk: 300, n: {},
  extra: { n: 3, noReuse: true, exclusive: true, duet: true, cap: 10, matFn: (g, m) => DUO(m.def) },
  monster: { kind: 'salvage', text: '【合成: 三幕劇場の劇団員と書斎の下級を、合わせて3体】\n合成召喚時：自分の墓地の劇団員か書斎の下級1枚を手札に加える。\n自分が【上演】か【再生成】を行うたび、カードを1枚引く。(1ターンに1度)',
    on: { SUMMON: fuseOn }, resolve: (g, c) => { const p = c.player; if (g.graveLimited(p)) return; const l = W3.uniqById(g.p[p].grave.filter((i) => DUO(i.def))); if (!l.length) return; const t = l.length === 1 ? l[0] : g.pick(p, 'card', '手札に加えるカードを選択', l); if (t) g.salvageInst(p, t); } } });

/* ---- 合作 ― 幕と稿 (2026-12-27 新規・No.961・ATK0): 2人が1人になった姿。狙って専用のデッキを組まないと出せない、特殊勝利の札。
 *   素材: 三幕劇場のエクストラ1体(糸を引く者・終幕の演出者)＋ 書斎のエクストラ1体(第二稿・千の言い換え・問いに応える者・再生成の主)。競作 ― 幕と稿は素材にできない。
 *   場にいる間: 自分が同じターンに【上演】と【再生成】の両方を行うと、そのターンの終了時に「章」が1つ進む(1ターンに1つ)。章が3つで、このデュエルに勝利する(endReason 'gassaku')。
 *   ATK0・耐性なし。章はプレイヤーが持つ(g.p[p].gsChap)。合作が場を離れても残る(2026-12-27 アルファさんの指示で残存に変更)。進めるには、合作がもう一度場に要る。 ---- */
W3.GASSAKU_GOAL = 3;
const gsStage = (g, m) => !!m.def.stage && !!m.def.extra, gsPost = (g, m) => !!m.def.post && !!m.def.extra;
raw.push({ id: 'xgassaku', name: '合作 ― 幕と稿', theme: '郵', duet: true, atk: 0, n: {},
  extra: { n: 2, exclusive: true, duet: true, cap: 10, ctrlOk: false, matFn: (g, m) => gsStage(g, m) || gsPost(g, m), pair: [{ fn: gsStage, label: '三幕劇場のエクストラ' }, { fn: gsPost, label: '書斎のエクストラ' }],
    condFn: (g, p) => { const F = g.p[p].field.filter((m) => !m.ctrl); return F.some((m) => gsStage(g, m)) && F.some((m) => gsPost(g, m)) ? '' : '三幕劇場のエクストラ1体と、書斎のエクストラ1体が、自分の場に必要'; } },
  monster: { kind: 'static', text: '【合成: 三幕劇場のエクストラ1体＋書斎のエクストラ1体】\n自分が同じターンに【上演】と【再生成】の両方を行うと、ターン終了時に「章」が1つ進む。\n「章」が3つになったとき、自分はこのデュエルに勝利する。\n(「章」は、このカードが場を離れても残る)',
    endHarm: (g, m) => { const p = m.owner; if (g.over || g.active !== p) return; if (g.limitUsed(p, 'gsPlay') < 1 || g.limitUsed(p, 'gsRet') < 1) return;
      if (g.limitUsed(p, 'gsChapT') >= 1) return; g.limitInc(p, 'gsChapT');   // 合作が2体いても、1ターンに進むのは1つ
      const P = g.p[p]; P.gsChap = (P.gsChap || 0) + 1; g.stat('gsChap', p); g.logOn && g.L(`${g.nm(p)}：合作 ― 幕と稿 — 上演と再生成がそろい、章が進む(${P.gsChap}/${W3.GASSAKU_GOAL})`);
      if (P.gsChap >= W3.GASSAKU_GOAL) { g.logOn && g.L(`${g.nm(p)}：合作 ― 幕と稿 — 書き上がった`); g.end(p, 'gassaku'); } } } });

W3.POST_DEFS = raw; W3.POST_MAIN = raw.filter((d) => !d.extra).map((d) => d.id);
})();
