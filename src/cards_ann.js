/* 殲滅戦争 (v3.9 試作): 「戦争は終わった。ただ、この兵器だけがそれを知らない。」
 * エースは、長年の戦闘で壊れかけた巨大な機竜「殲滅機竜」(エクストラ)。専用下級の異なる3体を素材に合成召喚する。
 * 起動の代償=自分のHPと山札を半分失う。起動後は単騎で、相手の召喚体全てに1体ずつ攻撃し、戦闘破壊のたびにATKが上がる。
 * 相手を増やして戦い続ける汎用カード「死者への招待」は、テーマには所属しない(どのデッキでも使える)。
 *
 * 【最終戦争の代償】プレイヤーごとに、1対戦で最初の合成召喚だけ(P.annPaid)。HPは半分(端数切り上げで残る)、山札は上から半分(端数切り上げ)を表向きに除外。
 * 【単騎の殲滅兵器】engine.lone(p): 殲滅機竜がいる間、ほかの自分の召喚体は出せない(summon()が断る)。合成召喚時に、ほかの自軍召喚体は「素材と同じコスト扱い」で墓地へ送る(破壊ではない)。
 * 【殲滅命令】engine.annTargets: そのターンの攻撃対象を最初の確認時に確定し、1体に1回ずつ攻撃する。残っている間は攻撃フェイズを終えられない(強制)。無効にされた攻撃も使用済み。敵がいなければ直接攻撃1回。
 * 【仕掛け完全耐性】engine.trapCtx(相手の仕掛けの解決中だけ立つ)の間、殲滅機竜は immune になる(破壊・弱体化・バウンス・支配・対象にする効果は効かない)。攻撃の無効・対象変更も効かない。呪文・召喚の効果は通常どおり効く。
 * 【戦闘学習】onKill: 戦闘破壊に成功するたびに永続ATK+20(上限400)。効果破壊・直接攻撃では上がらない。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const oppAtk = (c) => c.ev.player !== c.player;
const ANL = (i) => !!i.def.ann && !i.def.extra;   // 殲滅戦争の下級
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '殲', ann: true }, o));
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const foeAtkOk = (g, p) => g.p[1 - p].field.some((m) => !g.immune(m) && g.atk(m) > 0);
const weaken = (g, p, d, amt) => { const l = g.p[1 - p].field.filter((m) => !g.immune(m) && g.atk(m) > 0); if (!l.length) return; const t = g.pick(p, 'debuff', '弱体化する対象を選択', l, { def: d, k: 'M' }); if (t) g.addMod(t, -amt, false); };
const pickOwn = (g, c, label) => { const l = g.p[c.player].field.filter((m) => !m.ctrl); if (!l.length) return null; return g.pick(c.player, 'buff', label, l, { def: c.def, k: 'M' }); };
const gravePool = (g, p, f) => (g.graveDenied(p) ? [] : g.p[p].grave.filter(f));
const okSalv = (g, p) => gravePool(g, p, ANL).length > 0 && !g.graveLimited(p);
const okRev = (g, p) => gravePool(g, p, ANL).length > 0 && g.canSummon(p) && !g.graveLimited(p);
const salvage = (g, p) => { const l = U(gravePool(g, p, ANL)); if (!l.length) return; const t = g.pick(p, 'card', '回収する殲滅戦争の下級を選択', l); if (t) g.salvageInst(p, g.p[p].grave.find((i) => i.id === t.id)); };
const recruitDiff = (g, p) => { const f = (i) => ANL(i) && !g.p[p].field.some((m) => m.def.id === i.def.id); if (!(g.canSummon(p) && g.deckHas(p, f))) return; const pc = (i) => f(i) && i.def.id === 'ancore'; g.recruit(p, g.deckHas(p, pc) ? pc : f); };   // 優先: ドローの亀裂炉心機竜   // 場にいない名前の下級(異なる名前の素材をそろえる)
const mkM = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, opt: true, on: { SUMMON: (g, m, ev) => ev.mon === m && s.ok(g, m.owner) }, resolve: (g, c) => { if (s.ok(g, c.player)) s.act(g, c); } });
const mkS = (s) => ({ kind: s.kind, hint: s.hint, text: s.text, can: (g, c) => s.ok(g, c.player), resolve: (g, c) => { if (s.ok(g, c.player)) s.act(g, c); } });
const mkT = (s) => ({ kind: s.kind, trig: s.trig, text: s.text, cond: (g, c) => s.when(g, c), resolve: (g, c) => s.act(g, c) });
const whenAtk = (g, c) => oppAtk(c) && c.ev.attacker.onField;
const low = (o) => def(Object.assign({ n: {} }, o));

/* ① 破損頭部機竜: 相手を弱らせる(殲滅機竜が戦いやすくなる) */
low({ id: 'anhead', name: '破損頭部機竜', atk: 50,
  monster: mkM({ kind: 'debuff', hint: 'debuff', ok: foeAtkOk, text: '召喚時：相手のモンスター1体のATKをこのターン-100する。(同名1ターン1度)', act: (g, c) => weaken(g, c.player, c.def, 100) }),
  magic: mkS({ kind: 'debuff', hint: 'debuff', ok: foeAtkOk, text: '相手のモンスター1体のATKをこのターン-150する。', act: (g, c) => weaken(g, c.player, c.def, 150) }),
  trap: mkT({ kind: 'debuff', trig: 'attack', when: whenAtk, text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100する。', act: (g, c) => g.addMod(c.ev.attacker, -100, false) }) });
/* ② 断翼機竜: 下級の追加展開・回収・攻撃無効 */
low({ id: 'anwing', name: '断翼機竜', atk: 100,
  monster: mkM({ kind: 'search', hint: 'card', ok: (g, p) => g.canSummon(p) && g.deckHas(p, (i) => ANL(i) && !g.p[p].field.some((m) => m.def.id === i.def.id)), text: '召喚時：デッキから、自分の場にいない名前の殲滅戦争の下級1体を場に出す。(同名1ターン1度)', act: (g, c) => recruitDiff(g, c.player) }),
  magic: mkS({ kind: 'revive', hint: 'card', ok: okSalv, text: '自分の墓地の殲滅戦争の下級1枚を手札に加える。', act: (g, c) => salvage(g, c.player) }),
  trap: mkT({ kind: 'negateAttack', trig: 'attack', when: whenAtk, text: '相手の攻撃宣言時：その攻撃を無効にする。', act: (g, c) => { c.ev.negated = true; } }) });
/* ③ 亀裂炉心機竜: 控えめなドロー・蘇生・回復 */
low({ id: 'ancore', name: '亀裂炉心機竜', atk: 0,
  monster: mkM({ kind: 'draw', ok: (g, p) => g.p[p].deck.length > 0, text: '召喚時：カードを1枚引く。(同名1ターン1度)', act: (g, c) => g.draw(c.player, 1) }),
  magic: mkS({ kind: 'revive', ok: okRev, text: '自分の墓地の殲滅戦争の下級1体を場に出す。', act: (g, c) => g.revive(c.player, ANL) }),
  trap: mkT({ kind: 'heal', trig: 'attack', when: whenAtk, text: '相手の攻撃宣言時：自分のHPを150回復する。', act: (g, c) => g.heal(c.player, 150) }) });
/* ④ 欠損尾部機竜: 防御・味方強化・殲滅機竜の保護 */
low({ id: 'antail', name: '欠損尾部機竜', atk: 100,
  monster: mkM({ kind: 'buff', hint: 'buff', ok: (g, p) => g.p[p].field.length >= 2, text: '召喚時：自分のモンスター1体のATKをこのターン+100する。(同名1ターン1度)', act: (g, c) => { const t = pickOwn(g, c, '強化する味方を選択'); if (t) g.addMod(t, 100, false); } }),
  magic: mkS({ kind: 'buff', hint: 'buff', ok: (g, p) => g.p[p].field.some((m) => !m.ctrl), text: '自分のモンスター1体に、効果で破壊されない耐性(1回)を与える。', act: (g, c) => { const t = pickOwn(g, c, '守る味方を選択'); if (t) t.guard = (t.guard || 0) + 1; } }),
  trap: mkT({ kind: 'buff', trig: 'attack', when: (g, c) => oppAtk(c) && c.ev.target && c.ev.target.onField && c.ev.target.owner === c.player, text: '相手の攻撃宣言時：攻撃対象になった自分のモンスターのATKを、このターン+150する。', act: (g, c) => g.addMod(c.ev.target, 150, false) }) });

/* ⑤ 裂傷装甲機竜: 回復と、攻撃してくる敵の弱体化 */
low({ id: 'anarmor', name: '裂傷装甲機竜', atk: 100,
  monster: mkM({ kind: 'heal', ok: (g, p) => true, text: '召喚時：自分のHPを100回復する。(同名1ターン1度)', act: (g, c) => g.heal(c.player, 100) }),
  magic: mkS({ kind: 'heal', ok: (g, p) => true, text: '自分のHPを200回復する。', act: (g, c) => g.heal(c.player, 200) }),
  trap: mkT({ kind: 'debuff', trig: 'attack', when: whenAtk, text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-150する。', act: (g, c) => g.addMod(c.ev.attacker, -150, false) }) });
/* ⑥ 断線脚部機竜: 下級のサーチ(殲滅機竜の素材をそろえる)と、相手の召喚の弱体化 */
low({ id: 'anleg', name: '断線脚部機竜', atk: 50,
  monster: mkM({ kind: 'search', hint: 'card', ok: (g, p) => g.deckHas(p, ANL), text: '召喚時：デッキから、殲滅戦争の下級1枚を手札に加える。(同名1ターン1度)', act: (g, c) => { const pw = (i) => ANL(i) && i.def.id === 'anwing'; g.search(c.player, g.deckHas(c.player, pw) ? pw : ANL); } }),
  magic: mkS({ kind: 'revive', hint: 'card', ok: okSalv, text: '自分の墓地の殲滅戦争の下級1枚を手札に加える。', act: (g, c) => salvage(g, c.player) }),
  trap: mkT({ kind: 'debuff', trig: 'summon', when: (g, c) => oppAtk(c) && c.ev.mon.onField, text: '相手の召喚時：その召喚体のATKを永続-100する。', act: (g, c) => g.addMod(c.ev.mon, -100, true) }) });

/* ⑦ 応急修復機竜: 壊れた殲滅機竜を、何度でも墓地から呼び戻す(蘇生のたび代償を払う)。1ターンに1回まで */
const aceInGrave = (g, p) => (g.graveDenied(p) ? null : g.p[p].grave.find((i) => i.def.id === 'xannihil'));
const reviveOk = (g, p) => !!aceInGrave(g, p) && g.canSummon(p) && !g.graveLimited(p) && g.limitUsed(p, 'annRev') < 1;
const reviveAce = (g, p) => { const inst = aceInGrave(g, p); if (!inst || !reviveOk(g, p)) return; g.limitInc(p, 'annRev'); const m = g.reviveInst(p, inst); if (m) g.stat('annRevive', p); };
low({ id: 'anrepair', name: '応急修復機竜', atk: 0,
  monster: mkM({ kind: 'revive', ok: reviveOk, text: '召喚時：自分の墓地の殲滅機竜1体を場に出す。(蘇生のたび代償を払う・1ターン1回)', act: (g, c) => reviveAce(g, c.player) }),
  magic: mkS({ kind: 'revive', ok: reviveOk, text: '自分の墓地の殲滅機竜1体を場に出す。(蘇生のたび代償を払う・1ターン1回)', act: (g, c) => reviveAce(g, c.player) }),
  trap: mkT({ kind: 'revive', trig: 'destroyed', when: (g, c) => c.ev.player === c.player && c.ev.mon.def.id === 'xannihil' && reviveOk(g, c.player) && g.p[c.player].hp >= 100, text: '自分の殲滅機竜が破壊されたとき：自分の墓地の殲滅機竜1体を場に出す。(蘇生のたび代償を払う・1ターン1回)', act: (g, c) => reviveAce(g, c.player) }) });

/* ===== エース: 殲滅機竜(エクストラ) ===== */
const fuse = (g, m, ev) => ev.mon === m && (ev.from === 'extra' || ev.from === 'grave');   // 合成召喚か、墓地からの蘇生(応急修復機竜)
def({ id: 'xannihil', name: '殲滅機竜', atk: 300, n: {}, magic: NO_MAGIC, trap: NO_TRAP,
  extra: { theme: '殲', n: 3, distinct: true, noReuse: true, atkCap: 400, exclusive: true, cap: 10 },
  monster: { kind: 'static', hint: 'grow', annAll: true, trapImmune: true, lone: true,
    text: '【合成: 異なる名前の殲滅戦争の下級3体】\n【最終戦争の代償】初めての合成召喚時、HPを半分にし、山札の上から半分を除外する。\n【孤立した殲滅兵器】いる間、ほかの自分の召喚体は出せない。合成召喚時、ほかの自分の召喚体は墓地へ送る。\n【終わらない代償】召喚したターンより後、自分のターン終了時ごとに、HPを半分にし、山札の上から半分を除外する。\n【殲滅命令】相手の召喚体全てに1体ずつ攻撃する(全員に攻撃するまで攻撃フェイズを終えられない)。敵がいなければ直接攻撃できる。\n【仕掛け完全耐性】相手の仕掛けの効果を受けない。\n【戦闘学習】戦闘で相手の召喚体を破壊するたび、ATK永続+20。(最大400)',
    endDrain: (g, m) => { const p = m.owner, P = g.p[p]; g.stat('annDrain', p); g.loseHp(p, Math.floor(P.hp / 2)); g.banishTop(p, Math.ceil(P.deck.length / 2), '殲滅機竜の代償'); g.stat('annDrainDeck', p, 1); },
    on: { SUMMON: fuse }, onKill: (g, m, victim) => { g.stat('annKill', m.owner); if (victim && victim.invited) g.stat('annInvKill', m.owner); if (g.atk(m) < 400) { const before = g.atk(m); g.addMod(m, 20, true); g.stat('annGrow', m.owner, g.atk(m) - before); if (g.atk(m) >= 400) g.stat('ann400', m.owner); } },
    resolve: (g, c) => {
      const p = c.player, P = g.p[p], m = c.mon;
      g.stat('annFuse', p);
      const revived = c.ev && c.ev.from === 'grave';   // 墓地から蘇生したときも、代償を払う(合成召喚の初回だけでなく、蘇生のたびに)
      if (!P.annPaid || revived) {
        P.annPaid = true; g.stat('annHp', p, P.hp); g.stat('annDeck', p, P.deck.length);
        g.loseHp(p, Math.floor(P.hp / 2));
        g.banishTop(p, Math.ceil(P.deck.length / 2), '殲滅機竜の代償');
        g.stat('annHpAfter', p, P.hp); g.stat('annDeckAfter', p, P.deck.length); g.stat('annPay', p);
      }
      for (const x of P.field.slice()) if (x !== m && !x.ctrl) { g.sendCost(x); g.stat('annSend', p); }
    } } });


/* ===== エクストラ: 残骸の再起機竜(殲滅下級2体で合成。ATK0。墓地の異なる殲滅下級3体を除外して、墓地の殲滅機竜を場に出す。蘇生のたびに代償を払う。殲滅機竜が出ると、このカードは素材と同じ扱いで墓地へ送られる) ===== */
const REB_KEEP = ['anwing', 'ancore', 'anleg', 'anrepair', 'antail'];   // 除外するときは、使い道の少ない下級から(頭部・装甲・尾部の順)
const rebKey = (i) => REB_KEEP.indexOf(i.def.id);
const rebPick = (g, p) => { const seen = new Set(), out = []; for (const i of gravePool(g, p, ANL).slice().sort((x, y) => rebKey(x) - rebKey(y))) if (!seen.has(i.def.id)) { seen.add(i.def.id); out.push(i); } return out; };
const rebOk = (g, p) => !!aceInGrave(g, p) && rebPick(g, p).length >= 3 && !g.graveLimited(p) && g.canSummon(p);
W3.annRebOk = rebOk;
def({ id: 'xanreboot', name: '残骸の再起機竜', atk: 0, n: {}, magic: NO_MAGIC, trap: NO_TRAP,
  extra: { theme: '殲', n: 2, noReuse: true, exclusive: true, cap: 10 },
  monster: { kind: 'revive', hint: 'card', opt: true,
    text: '【合成: 殲滅戦争の下級2体】\n召喚時：自分の墓地の、異なるカード名の殲滅戦争の下級3体を除外して、自分の墓地の殲滅機竜1体を場に出す。(蘇生のたび代償を払う)',
    on: { SUMMON: (g, m, ev) => ev.mon === m && ev.from === 'extra' && rebOk(g, m.owner) },
    resolve: (g, c) => {
      const p = c.player; if (!rebOk(g, p)) return;
      const ace = aceInGrave(g, p); const cost = rebPick(g, p).slice(0, 3); if (!ace || cost.length < 3) return;
      for (const i of cost) g.banishInst(i); g.stat('annReb', p);
      const m = g.reviveInst(p, ace); if (m) g.stat('annRevive', p);
    } } });


/* ===== エクストラ: 殲滅機竜零(場の殲滅機竜+手札の殲滅下級1枚が素材。自分の山札が0枚のときだけ召喚できる。ATK400。全敵攻撃のあと直接攻撃。山札0=次の自分のターン開始で敗北なので、召喚したターンに勝ち切る最後の一撃) ===== */
def({ id: 'xanzero', name: '殲滅機竜零', atk: 400, n: {}, magic: NO_MAGIC, trap: NO_TRAP,
  extra: { theme: '殲', n: 1, need: ['xannihil'], deckZero: true, handLow: true, exclusive: true, cap: 10 },
  monster: { kind: 'static', hint: 'grow', annAll: true, annDirect: true, trapImmune: true, lone: true,
    text: '【合成: 場の殲滅機竜+手札の殲滅戦争の下級1枚】【山札が0枚のときだけ召喚可】\n【殲滅命令】相手の召喚体全てに1体ずつ攻撃し、そのあと直接攻撃もできる。\n【仕掛け完全耐性】相手の仕掛けで、破壊・弱体化・対象変更・攻撃の無効はされない。\n【孤立した殲滅兵器】いる間、ほかの自分の召喚体は出せない。',
    onKill: (g, m) => { g.stat('annKill', m.owner); g.stat('zeroKill', m.owner); } } });

/* ===== 汎用カード: 死者への招待(殲滅戦争には所属しない。どのデッキでも使えるが、普通は相手を助けるだけ) ===== */
const lowestFoe = (g, p) => { const opp = 1 - p; const l = g.p[opp].grave.filter((i) => !i.def.extra && !i.def.god && !i.def.token); let best = null; for (const i of l) if (!best || i.def.atk < best.def.atk) best = i; return best; };   // 基本ATKが最も低い下級。同値は墓地の並び順で最初
const canRev = (g, q) => g.canSummon(q) && !g.graveDenied(q) && !g.graveLimited(q);   // 蘇生される側の、墓地の制限(使用済み回数・墓地封じ)
const inviteOk = (g, p) => !!lowestFoe(g, p) && canRev(g, 1 - p);
const invite = (g, p) => {
  const inst = lowestFoe(g, p); if (!inst || !canRev(g, 1 - p)) return;
  const m = g.reviveInst(1 - p, inst); if (!m) return;   // 通常の蘇生と同じ(墓地の共通回数を消費する)
  m.invited = true; g.stat('annInvite', p);
  for (let i = g.queue.length - 1; i >= 0; i--) if (g.queue[i].type === 'SUMMON' && g.queue[i].mon === m) g.queue.splice(i, 1);   // この蘇生では、召喚時の効果は発動しない
};
raw.push({ id: 'invite', name: '死者への招待', theme: '汎', atk: 0, n: {}, invite: true,
  monster: mkM({ kind: 'revive', ok: inviteOk, text: '召喚時：相手の墓地から、基本ATKが最も低い下級の召喚体1体を、相手の場に出す。(召喚時効果は発動しない)(同名1ターン1度)', act: (g, c) => invite(g, c.player) }),
  magic: mkS({ kind: 'revive', ok: inviteOk, text: '相手の墓地から、基本ATKが最も低い下級の召喚体1体を、相手の場に出す。(召喚時効果は発動しない)', act: (g, c) => invite(g, c.player) }),
  trap: mkT({ kind: 'revive', trig: 'destroyed', when: (g, c) => c.ev.reason === 'battle' && c.ev.player !== c.player && inviteOk(g, c.player), text: '相手の召喚体が戦闘で破壊されたとき：相手の墓地から、基本ATKが最も低い下級の召喚体1体を、相手の場に出す。(召喚時効果は発動しない)', act: (g, c) => invite(g, c.player) }) });

/* ===== 汎用カード: 死者の饗宴(お互いに、自分の墓地の基本ATKが最も低い下級を蘇生する。相手も得をするのが代償) ===== */
const lowestOwn = (g, p) => { let best = null; for (const i of g.p[p].grave) if (!i.def.extra && !i.def.god && !i.def.token && (!best || i.def.atk < best.def.atk)) best = i; return best; };
const feastOk = (g, p) => (!!lowestOwn(g, p) && canRev(g, p)) || (!!lowestOwn(g, 1 - p) && canRev(g, 1 - p));
const feast = (g, p) => {
  const mine = lowestOwn(g, p); if (mine && canRev(g, p)) { if (g.reviveInst(p, mine)) g.stat('feastOwn', p); }   // 自分の蘇生は、召喚時の効果も通常どおり働く
  const theirs = lowestOwn(g, 1 - p); if (theirs && canRev(g, 1 - p)) { const m = g.reviveInst(1 - p, theirs); if (m) { m.invited = true; g.stat('feastFoe', p); for (let i = g.queue.length - 1; i >= 0; i--) if (g.queue[i].type === 'SUMMON' && g.queue[i].mon === m) g.queue.splice(i, 1); } }   // 相手の蘇生では、召喚時の効果は発動しない
};
raw.push({ id: 'feast', name: '死者の饗宴', theme: '汎', atk: 0, n: {}, feast: true,
  monster: mkM({ kind: 'revive', ok: feastOk, text: '召喚時：お互いに、自分の墓地から基本ATKが最も低い下級の召喚体1体を、自分の場に出す。(相手側の蘇生は召喚時効果なし)(同名1ターン1度)', act: (g, c) => feast(g, c.player) }),
  magic: mkS({ kind: 'revive', ok: feastOk, text: 'お互いに、自分の墓地から基本ATKが最も低い下級の召喚体1体を、自分の場に出す。(相手側の蘇生は召喚時効果なし)', act: (g, c) => feast(g, c.player) }),
  trap: mkT({ kind: 'revive', trig: 'destroyed', when: (g, c) => c.ev.player === c.player && feastOk(g, c.player), text: '自分の召喚体が破壊されたとき：お互いに、自分の墓地から基本ATKが最も低い下級の召喚体1体を、自分の場に出す。(相手側の蘇生は召喚時効果なし)', act: (g, c) => feast(g, c.player) }) });

/* ===== 汎用カード: 強襲支援機(機竜・殲滅機竜の突撃を助ける。単独ではあまり強くない) ===== */
const oppTraps = (g, p) => g.p[1 - p].traps.length > 0;
const assistOk = (g, p) => g.p[p].field.some((m) => !m.ctrl);
const boost = (g, c) => {
  const l = g.p[c.player].field.filter((m) => !m.ctrl); if (!l.length) return;
  const t = c.target && c.target.onField ? c.target : g.pick(c.player, 'buff', 'ATKを最大にするモンスターを選択', l, { def: c.def, k: 'M' }); if (!t) return;
  let top = 0; for (const P of g.p) for (const m of P.field) if (m !== t) top = Math.max(top, g.atk(m));
  if (g.atk(t) <= top) g.addMod(t, top - g.atk(t) + 10, false);   // 盤面のほかのどのモンスターより、10だけ高いATKになる(このターンだけ)
  g.noDmg = { who: c.player, turn: g.turn }; g.stat('assistBoost', c.player);
};
raw.push({ id: 'assist', name: '強襲支援機', theme: '汎', atk: 50, n: {}, assist: true,
  monster: { kind: 'static', hint: 'trap', text: '召喚時：相手の場に伏せた仕掛けがあるなら、このターン、相手は仕掛けを発動できない。(同名1ターン1度)', opt: true,
    on: { SUMMON: (g, m, ev) => ev.mon === m && oppTraps(g, m.owner) }, resolve: (g, c) => { g.p[1 - c.player].trapLock = g.turn; g.stat('assistLock', c.player); } },
  magic: { kind: 'buff', hint: 'buff', text: '自分のモンスター1体を選ぶ。このターン、そのモンスターのATKは、盤面の他のどのモンスターよりも10高くなる。ただし、このターン自分は、相手にダメージを与えられない。', can: (g, c) => assistOk(g, c.player),
    target: (g, c) => g.p[c.player].field.filter((m) => !m.ctrl), resolve: (g, c) => boost(g, c) },
  trap: { kind: 'debuff', trig: 'attack', text: '相手の攻撃宣言時：攻撃してきたモンスターのATKをこのターン-100する。', cond: (g, c) => oppAtk(c) && c.ev.attacker.onField, resolve: (g, c) => g.addMod(c.ev.attacker, -100, false) } });

W3.ANN_DEFS = raw; W3.ANN_MAIN = ['anhead', 'anwing', 'ancore', 'antail', 'anarmor', 'anleg', 'anrepair']; W3.ANN_ACE = 'xannihil'; W3.ANN_EXTRA = ['xannihil', 'xanreboot', 'xanzero'];
})();
