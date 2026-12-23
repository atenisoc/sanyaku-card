/* 呪いの共鳴 (カース・レゾナンス) (v3.13 作り直し): 「仲間を壊して力に変え、壊れた呪いも力に変える。」
 * 見た目は「呪具と人形」(釘・鏡・蝋燭・数珠・小棺・焼き印・藁人形・形代・陶器人形)。下級は全員ATK0。エクストラは、呪具や人形が呪いを束ねた存在。
 * 【共通の骨格】どの用途も、コストは「自分の場の召喚体を1体破壊する」だけ。払えたときだけ利益を得る(払えないときは何も消費しない)。
 *   召喚時 : このカード以外の自分の召喚体1体を破壊し、利益A。(同名1ターン1度)　＋　このカードが破壊されたとき、利益B。
 *   呪文   : 自分の召喚体1体を破壊し、利益A。
 *   仕掛け : 条件のとき、自分の召喚体1体を破壊し、利益B(相手を狙う利益は、攻撃してきた召喚体が対象)。
 * 【利益 6種】ドロー / 相手の召喚体を破壊 / 相手の召喚体を手札へバウンス / 相手の召喚体のATK-200(このターン) / 山札から呪いカード1枚を墓地へ / 墓地の呪い下級1体を蘇生。
 * 【共鳴】自分の呪い効果で自分の召喚体を破壊したとき、エクストラの「呪われた存在」が各ターン1回ずつ小さな利益を得る(crRes(g,p,'destroy'))。
 * 【呪詛返し】エクストラの起動能力(自分ターンに1回): 自分の召喚体を破壊して、相手へ返す。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const oppAtk = (c) => c.ev.player !== c.player;
const CRC = (i) => !!i.def.cr;                    // 呪いカード(メイン・エクストラ共通)
const CRL = (i) => !!i.def.cr && !i.def.extra;    // 呪い下級
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '呪', cr: true }, o));
const graveCRL = (g, p) => (g.graveDenied(p) ? [] : g.p[p].grave.filter(CRL));
const foeOk = (g, p) => g.p[1 - p].field.some((m) => !g.immune(m));

/* ---- 共鳴(コストを払い終えたあとに呼ぶ) ---- */
const resonate = (g, p, kind) => {
  for (const m of g.p[p].field.slice()) {
    const r = !m.ctrl && m.onField && m.def.crRes && m.def.crRes[kind]; if (!r) continue;
    const key = 'crres_' + m.def.id; if (g.limitUsed(p, key) >= 1) continue;   // 共鳴持ちごとに、各ターン1回(種類は問わない)
    if (r.can && !r.can(g, p, m)) continue;
    g.limitInc(p, key); g.stat('crRes', p); r.fn(g, p, m);
  }
};
W3.crRes = resonate;

/* ---- コスト: 自分の場の召喚体を1体破壊する(用途ごとに「このカード以外」) ---- */
const sacList = (g, p, x) => g.p[p].field.filter((m) => !m.ctrl && m !== (x && x.mon) && !g.immune(m));
const DS = () => ({ can: (g, p, x) => sacList(g, p, x).length > 0,
  pay: (g, p, x) => { const l = sacList(g, p, x); const t = l.length ? g.pick(p, 'sacrifice', '破壊する自分の召喚体を選択', l, null) : null; if (!t || !g.destroy(t, 'effect')) return false; g.stat('crDestroy', p); resonate(g, p, 'destroy'); return true; } });
const ready = (s, g, p, x) => DS().can(g, p, x) && (!s.ok || s.ok(g, p, x));

/* ---- 利益(6種) ---- */
const weaken = (g, p, d, amt, perm) => { const l = g.p[1 - p].field.filter((m) => !g.immune(m) && g.atk(m) > 0); if (!l.length) return; const t = g.pick(p, 'debuff', '弱体化する対象を選択', l, { def: d, k: 'M' }); if (t) g.addMod(t, -amt, !!perm); };
const killFoe = (g, p, d) => { const l = g.p[1 - p].field.filter((m) => !g.immune(m)); if (!l.length) return; const t = g.pick(p, 'kill', '破壊する対象を選択', l, { def: d, k: 'M' }); if (t) g.destroy(t, 'effect'); };
const bounceFoe = (g, p, d) => { const l = g.p[1 - p].field.filter((m) => !g.immune(m)); if (!l.length) return; const t = g.pick(p, 'bounce', '手札に戻す対象を選択', l, { def: d, k: 'M' }); if (t) g.bounce(t); };
const drawN = (g, p, n) => { const k = Math.min(n, g.p[p].deck.length); if (k > 0) g.draw(p, k); };
const millCR = (g, p) => { const l = U(g.p[p].deck.filter(CRC)); if (!l.length) return; const t = g.pick(p, 'card', '墓地へ送る呪いカードを選択', l); const inst = t && g.p[p].deck.find((i) => i.id === t.id); if (!inst) return; g.move(inst, 'grave'); g.fx({ t: 'mill', p, n: 1 }); g.logOn && g.L(`${g.nm(p)}：${inst.def.name}を山札から墓地へ`); g.infoN++; };
const revive = (g, p) => { g.revive(p, CRL); };
const okDraw = (g, p) => g.p[p].deck.length > 0;
const okFoe = (g, p) => foeOk(g, p);
const okFoeAtk = (g, p) => g.p[1 - p].field.some((m) => !g.immune(m) && g.atk(m) > 0);
const okMill = (g, p) => g.deckHas(p, CRC);
const okRev = (g, p) => graveCRL(g, p).length > 0 && g.canSummon(p) && !g.graveLimited(p);
const whenAtk = (g, c) => oppAtk(c) && c.ev.attacker.onField;
const whenSum = (g, c) => oppAtk(c) && c.ev.mon.onField;
const whenDead = (g, c) => c.ev.player === c.player;
const imm = (g, m) => !g.immune(m);
/* 利益の定義: text=効果文 / ok=発動できるか / act=実行(召喚・呪文・自壊時) / trap=仕掛けとしての発動条件・文・実行(攻撃してきた召喚体が対象) */
const BEN = {
  draw: { kind: 'draw', text: 'カードを1枚引く', ok: okDraw, act: (g, c) => drawN(g, c.player, 1),
    trap: { trig: 'attack', when: whenAtk, pre: '相手の攻撃宣言時：', text: 'カードを1枚引く', ok: okDraw, act: (g, c) => drawN(g, c.player, 1) } },
  kill: { kind: 'removal', hint: 'kill', text: '相手のモンスター1体を破壊する', ok: okFoe, act: (g, c) => killFoe(g, c.player, c.def),
    trap: { trig: 'attack', when: whenAtk, pre: '相手の攻撃宣言時：', text: '攻撃してきたモンスターを破壊する', ok: (g, p, c) => imm(g, c.ev.attacker), act: (g, c) => { g.destroy(c.ev.attacker, 'effect'); } } },
  bounce: { kind: 'removal', hint: 'bounce', text: '相手のモンスター1体を手札に戻す', ok: okFoe, act: (g, c) => bounceFoe(g, c.player, c.def),
    trap: { trig: 'attack', when: whenAtk, pre: '相手の攻撃宣言時：', text: '攻撃してきたモンスターを手札に戻す', ok: (g, p, c) => imm(g, c.ev.attacker), act: (g, c) => { g.bounce(c.ev.attacker); } } },
  debuff: { kind: 'debuff', hint: 'debuff', text: '相手のモンスター1体のATKをこのターン-200する', ok: okFoeAtk, act: (g, c) => weaken(g, c.player, c.def, 200, false),
    trap: { trig: 'attack', when: whenAtk, pre: '相手の攻撃宣言時：', text: '攻撃してきたモンスターのATKをこのターン-200する', ok: (g, p, c) => imm(g, c.ev.attacker), act: (g, c) => { g.addMod(c.ev.attacker, -200, false); } } },
  mill: { kind: 'selfmill', text: 'デッキから呪いカード1枚を墓地に送る', ok: okMill, act: (g, c) => millCR(g, c.player),
    trap: { trig: 'summon', when: whenSum, pre: '相手の召喚時：', text: 'デッキから呪いカード1枚を墓地に送る', ok: okMill, act: (g, c) => millCR(g, c.player) } },
  revive: { kind: 'revive', text: '自分の墓地の呪い下級1体を場に出す', ok: okRev, act: (g, c) => revive(g, c.player),
    trap: { trig: 'destroyed', when: whenDead, pre: '自分のモンスターが破壊されたとき：', text: '自分の墓地の呪い下級1体を場に出す', ok: okRev, act: (g, c) => revive(g, c.player) } },
};

for (const k in BEN) BEN[k].key = k;
/* ---- 3用途の組み立て(A=召喚時・呪文の利益 / B=破壊されたとき・仕掛けの利益) ---- */
const OK = (b, g, p, c) => !b.ok || b.ok(g, p, c);
/* 召喚時の効果が出ない理由を、ログに残す(プレイヤーが「バグ?」と迷わないように) */
const WHY = { draw: '山札がない', kill: '相手の召喚体がいない', bounce: '相手の召喚体がいない', debuff: 'ATKを下げられる相手の召喚体がいない', mill: '山札に呪いカードがない', revive: '墓地に蘇生できる呪い下級がいない(または場がいっぱい)' };
const note = (g, m, ev, A) => { if (!g.logOn || m.crNote === ev) return; m.crNote = ev; const why = g.limitUsed(m.owner, 'crs_' + m.def.id) >= 1 ? '同名1ターン1度を使用済み' : !DS().can(g, m.owner, { mon: m }) ? '壊せる自分の召喚体がいない' : (WHY[A.key] || '条件を満たさない'); g.L(`  ${m.def.name}の召喚時効果は発動しなかった(${why})`); };
const mkM = (A, B) => ({ kind: A.kind, hint: A.hint, opt: false, ico: [A.key, B.key],
  text: `召喚時：このカード以外の自分の召喚体1体を破壊し、${A.text}。(同名1ターン1度)\nこのカードが破壊されたとき、${B.text}。`,
  on: { SUMMON: (g, m, ev) => { if (ev.mon !== m) return false; if (g.limitUsed(m.owner, 'crs_' + m.def.id) < 1 && ready(A, g, m.owner, { mon: m })) return true; note(g, m, ev, A); return false; }, DESTROYED: (g, m, ev) => ev.mon === m && OK(B, g, m.owner, { mon: m }) },
  resolve: (g, c) => {
    if (c.ev.type === 'DESTROYED') { if (OK(B, g, c.player, c)) B.act(g, c); return; }
    const x = { mon: c.mon }; if (g.limitUsed(c.player, 'crs_' + c.def.id) >= 1 || !ready(A, g, c.player, x)) return;
    g.limitInc(c.player, 'crs_' + c.def.id); if (!DS().pay(g, c.player, x)) return; A.act(g, c); } });
const mkS = (A) => ({ kind: A.kind, hint: A.hint, ico: [A.key], text: `自分の召喚体1体を破壊し、${A.text}。`, can: (g, c) => ready(A, g, c.player, { src: c.src }),
  resolve: (g, c) => { if (!ready(A, g, c.player, {}) || !DS().pay(g, c.player, {})) return; A.act(g, c); } });
const mkT = (B) => { const t = B.trap; return { kind: B.kind, ico: [B.key], trig: t.trig, text: `${t.pre}自分の召喚体1体を破壊し、${t.text}。`,
  cond: (g, c) => t.when(g, c) && ready({ ok: null }, g, c.player, {}) && (!t.ok || t.ok(g, c.player, c)),
  resolve: (g, c) => { if (!DS().can(g, c.player, {}) || (t.ok && !t.ok(g, c.player, c)) || !DS().pay(g, c.player, {})) return; t.act(g, c); } }; };
const lowDef = (id, name, a, b) => def({ id, name, atk: 0, n: {}, monster: mkM(BEN[a], BEN[b]), magic: mkS(BEN[a]), trap: mkT(BEN[b]) });

/* ===== 下級10種(ATK0)。A=召喚時・呪文 / B=破壊されたとき・仕掛け。AとBは別の利益 ===== */
lowDef('crblood',    '血吸いの釘',   'draw',   'debuff');
lowDef('crforget',   '忘却の藁人形', 'mill',   'draw');
lowDef('crbreak',    '砕け鏡',       'kill',   'bounce');
lowDef('crvanish',   '燃え尽きの蝋燭', 'debuff', 'mill');
lowDef('crcarrier',  '呪縛の数珠',   'bounce', 'debuff');
lowDef('crcoffin',   '封じの小棺',   'revive', 'draw');
lowDef('crecho',     '木霊の藁人形', 'draw',   'revive');
lowDef('crsacrifice', '身代わりの形代', 'kill',  'revive');
lowDef('crmirror',   '写し人形',     'mill',   'bounce');
lowDef('crbrand',    '刻印の焼き印', 'debuff', 'kill');

/* ===== エクストラ 5種(召喚専用)。素材は呪い下級(noReuse=エクストラは素材にできない)。共鳴は crRes('destroy')、呪詛返しは ability ===== */
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const xdef = (o) => raw.push(Object.assign({ theme: '呪', cr: true, magic: NO_MAGIC, trap: NO_TRAP }, o));
const X = (n, o) => Object.assign({ theme: '呪', n, once: true, noReuse: true, atkCap: 400, exclusive: true, cap: 10 }, o || {});
const RES = '自分の呪い効果で自分の召喚体を破壊したとき';

xdef({ id: 'xcrchant', name: '呪詠の琵琶', atk: 150, extra: X(2), n: {},
  crRes: { destroy: { can: (g, p) => g.p[p].deck.length > 0, fn: (g, p) => drawN(g, p, 1) } },
  monster: { kind: 'draw', text: `【合成: 呪い下級2体】【共鳴】${RES}、カードを1枚引く。(このカードが場にいる間、1ターンに1度)` } });
xdef({ id: 'xcrking', name: '血呪の大釘', atk: 250, extra: X(2), n: { down: 150, dmg: 200 },
  crRes: { destroy: { can: (g, p) => g.p[1 - p].field.some((m) => !g.immune(m) && g.atk(m) > 0), fn: (g, p, m) => weaken(g, p, m.def, m.def.n.down, false) } },
  monster: { kind: 'debuff', text: `【合成: 呪い下級2体】【共鳴】${RES}、相手のモンスター1体のATKをこのターン-150する。(1ターンに1度)\n【呪詛返し】自分ターンに1回、自分の召喚体1体を破壊して、相手に200ダメージを与える。`,
    ability: { label: '【呪詛返し】自分の召喚体1体を破壊して、相手に200ダメージ', can: (g, m) => DS().can(g, m.owner, { mon: m }), resolve: (g, m) => { if (DS().pay(g, m.owner, { mon: m })) { g.stat('crCurse', m.owner); g.burn(1 - m.owner, m.def.n.dmg); } } } } });
xdef({ id: 'xcrcoffin', name: '呪棺の人形守', atk: 200, extra: X(2), n: {},
  crRes: { destroy: { can: (g, p) => okRev(g, p), fn: (g, p) => revive(g, p) } },
  monster: { kind: 'revive', text: `【合成: 呪い下級2体】【共鳴】${RES}、自分の墓地の呪い下級1体を場に出す。(このカードが場にいる間、1ターンに1度)` } });
xdef({ id: 'xcrangel', name: '消失の陶天使', atk: 250, extra: X(3), n: {},
  crRes: { destroy: { can: (g, p) => foeOk(g, p), fn: (g, p, m) => killFoe(g, p, m.def) } },
  monster: { kind: 'removal', hint: 'kill', text: `【合成: 呪い下級3体】【共鳴】${RES}、相手のモンスター1体を破壊する。(このカードが場にいる間、1ターンに1度)` } });
xdef({ id: 'xcrall', name: '万呪の依代', atk: 300, extra: X(3, { atkCap: 450 }), n: { retDmg: 100, finDmg: 200, finDown: 200 },
  crRes: { destroy: { can: (g, p) => foeOk(g, p), fn: (g, p, m) => bounceFoe(g, p, m.def) } },
  monster: { kind: 'removal', text: `【合成: 呪い下級3体】【共鳴】${RES}、相手のモンスター1体を手札に戻す。(このカードが場にいる間、1ターンに1度)\n【呪詛返し】自分ターンに1回：自分の召喚体1体を破壊→相手の召喚体1体を破壊し、相手に100ダメージ。または、自分の召喚体2体を破壊→【終焉の呪詛】相手の召喚体全てのATKを永続-200し、相手に200ダメージ(1対戦に1度)。`,
    ability: { label: '【呪詛返し】自分の召喚体1体を破壊(召喚体1体破壊+100ダメージ) / 2体を破壊(終焉の呪詛)',
      can: (g, m) => DS().can(g, m.owner, { mon: m }),
      resolve: (g, m) => {
        const p = m.owner, x = { mon: m }, n = sacList(g, p, x).length, fin = n >= 2 && !g.p[p].crFin; let mode = 'ret';
        if (fin) { const it = [{ key: 'ret', modeLabel: '呪詛返し: 自分の召喚体1体を破壊し、相手の召喚体1体を破壊+相手に100ダメージ' }, { key: 'fin', modeLabel: '終焉の呪詛: 自分の召喚体2体を破壊し、相手の召喚体全てのATKを永続-200+相手に200ダメージ(1対戦に1度)' }]; const t = g.pick(p, 'crMode', '呪詛の種類を選択', it, { def: m.def, k: 'M' }); mode = t ? t.key : 'ret'; }
        if (mode === 'fin') { if (!DS().pay(g, p, x)) return; if (!DS().pay(g, p, x)) return; g.p[p].crFin = true; g.stat('crFinal', p); for (const y of g.p[1 - p].field.slice()) if (!g.immune(y)) g.addMod(y, -m.def.n.finDown, true); g.burn(1 - p, m.def.n.finDmg); }
        else { if (!DS().pay(g, p, x)) return; g.stat('crCurse', p); killFoe(g, p, m.def); g.burn(1 - p, m.def.n.retDmg); } } } } });

/* v3.14 出張: 黄金の覇竜を素材にして出す、呪いの大型エクストラ。覇竜の「他は攻撃できない」制限はこのカードにはない。
 * 黄金の覇竜(デッキに入っているときだけエクストラに付く) + 召喚体1体。呪い下級でなくてもよい(素材は場の召喚体なら何でも)。 */
xdef({ id: 'xcrdragon', name: '呪縛の覇竜王', atk: 350, cr: false, extra: X(2, { theme: null, need: ['bkace'], atkCap: 500 }), n: { down: 100, dmg: 150 },
  monster: { kind: 'debuff', text: '【合成: 黄金の覇竜+召喚体1体】合成召喚時：相手の召喚体全てのATKを永続-100する。\n戦闘で相手の召喚体を破壊したとき：相手に150ダメージを与える。',
    on: { SUMMON: (g, m, ev) => ev.mon === m && ev.from === 'extra' }, resolve: (g, c) => { for (const y of g.p[1 - c.player].field.slice()) if (!g.immune(y)) g.addMod(y, -c.def.n.down, true); },
    onKill: (g, m) => { g.burn(1 - m.owner, m.def.n.dmg); } } });

W3.CURSE_DEFS = raw; W3.CURSE_MAIN = raw.filter((d) => !d.extra).map((d) => d.id); W3.CURSE_EXTRA = raw.filter((d) => d.extra).map((d) => d.id);
})();
