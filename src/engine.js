/* 3WAYカードゲーム ゲームエンジン (カードデータ非依存)
 * - 全処理は同期。乱数はシード固定(mulberry32)。
 * - 決定(choose)は全てコントローラ関数経由。決定列を記録すればリプレイ可能。
 * - UI用: コントローラが NeedInput を投げ、決定列を貯めて最初から再実行(決定論的リプレイ)する。
 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
W3.VERSION = '1.0.0';
const CFG = (W3.CFG = { HP: 1000, DECK: 30, DECK_MAX: 50, HAND: 5, MAXMON: 5, COPIES: 3, POWER: 10, POWER_REGEN: +((typeof process !== 'undefined' && process.env && process.env.PWREGEN) || 1), SHIELD_BASE: +((typeof process !== 'undefined' && process.env && process.env.SHBASE) || 0), NUT_MAX: 6, NUT_START: +((typeof process !== 'undefined' && process.env && process.env.NUTSTART) || 0), NUT_PER: +((typeof process !== 'undefined' && process.env && process.env.NUTPER) || 1), NUT_TURN_CAP: +((typeof process !== 'undefined' && process.env && process.env.NUTCAP) || 0), MAXTURN: 400, EFFECT_LIMIT: 2500, TURN_EFFECT_LIMIT: 250, CHAIN_MAX: 30, QUEUE_MAX: 300 });

function mulberry32(a) {
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
W3.mulberry32 = mulberry32;
class NeedInput extends Error { constructor(req) { super('NeedInput'); this.req = req; } }
class GameEnd extends Error { constructor() { super('GameEnd'); } }
W3.NeedInput = NeedInput; W3.GameEnd = GameEnd;
const uniqById = (a) => { const s = new Set(), o = []; for (const x of a) { if (!s.has(x.id)) { s.add(x.id); o.push(x); } } return o; };
W3.uniqById = uniqById;
const IM_NOCAT = new Set(['汎', '基', '無']);
const ZONES = ['deck', 'hand', 'grave', 'banish', 'extra'];

class Game {
  constructor(o) {
    this.defs = o.cards;                 // { id: def }
    this.cardsLabel = o.cardsLabel || 'v1.0';
    this.seed = o.seed >>> 0;
    this.rng = mulberry32(this.seed);
    this.ctrls = o.ctrls;
    this.ctrlNames = o.ctrlNames || ['?', '?'];
    this.decks = o.decks.map((d) => d.slice());
    this.extraIds = (o.extras || [[], []]).map((d) => (d || []).slice());   // エクストラデッキ(各プレイヤー)
    this.confirmEnd = o.confirmEnd || [false, false];   // 人間用: やることがなくても、各フェイズの終了を確認(ボタン)にする(ターンが突然終わった錯覚を防ぐ)。CPUとシミュには影響しない
    this.turnCap = o.turnCap || 0; this.infoN = 0;   // 「新しい情報が見えた」できごとの回数(ドロー/シャッフル/ランダム/山札の公開/罠の反応)。Undoの可否判定に使う(対戦結果には影響しない)
    this.uidN = 0; this.turn = 0; this.active = 0; this.phase = 'init';
    this.lastAct = [null, null]; this.log = []; this.queue = []; this.over = false; this.winner = null; this.endReason = null; this.endTurn = 0;
    this.castN = [{}, {}]; this.decisions = []; this.effCount = 0; this.flushing = false; this.logOn = o.log !== false;
    this.turnDmg = [0, 0]; this.turnChainMax = 0; this.fxs = []; this.fxOn = false; this.seen = [new Set(), new Set()];   // 収集用: seen[p] = 相手(1-p)のカードのうち、pが見たカードのid(召喚・発動・呪文使用で公開されたもの)
    this.st = { use: {}, trapAct: {}, search: [0, 0], recruit: [0, 0], revive: [0, 0], salvage: [0, 0], fizzle: 0, negated: 0, fusion: [0, 0],
      maxTurnDmg: [0, 0], maxSummons: [0, 0], maxChain: 0, combos: [{}, {}], dmgTotal: [0, 0], mill: [0, 0] };
    const coin = this.rng();
    this.first = o.first != null ? o.first : (coin < 0.5 ? 0 : 1);
    this.p = [0, 1].map((i) => ({ i, hp: (o.hp && o.hp[i] != null ? o.hp[i] : CFG.HP), hp0: (o.hp && o.hp[i] != null ? o.hp[i] : CFG.HP), deck: [], hand: [], field: [], grave: [], banish: [], kills: 0, traps: [], summons: 0, magics: 0,
      optN: {}, extra: [], tl: { search: 0, revive: 0, salvage: 0, magic: 0 }, tAct: { t: 0, n: 0 }, tRes: { t: 0, n: 0 } }));
    for (let p = 0; p < 2; p++) {
      this.p[p].deck = this.decks[p].map((id) => this.mk(id, p));
      this.shuffle(this.p[p].deck);
    }
    for (let p = 0; p < 2; p++) this.p[p].nut = this.decks[p].some((id) => this.defs[id] && this.defs[id].theme === '寄') ? CFG.NUT_START : null;   // v2.5 養分: 捕食庭園の札が入っているデッキだけが持つ(0〜6)
    for (let p = 0; p < 2; p++) { this.p[p].power = null; this.p[p].aiDeck = this.decks[p].some((id) => this.defs[id] && this.defs[id].theme === '電'); }   // v2.0 電力: AIテーマの札が入っているデッキだけが持つ追加資源(相手デッキには導入しない)
    this.optStack = o.stack; this.optHand = o.hand; this.optHp = o.hp;
    if (o.stack) for (let p = 0; p < 2; p++) { const d = this.p[p].deck, front = []; for (const id of (o.stack[p] || [])) { const k = d.findIndex((c) => c.id === id); if (k >= 0) front.push(d.splice(k, 1)[0]); } d.unshift(...front); }   // チュートリアル用: 山札の上から決めた順に並べる
    for (let p = 0; p < 2; p++) this.draw(p, o.hand && o.hand[p] != null ? o.hand[p] : CFG.HAND);
    for (let p = 0; p < 2; p++) for (const id of this.extraIds[p]) { const i = this.mk(id, p); i.zone = 'extra'; this.p[p].extra.push(i); }
    this.fxOn = !!o.fx;   // UI演出用イベント(対戦ロジックには影響しない)
  }
  fx(o) { if (this.fxOn) { Object.defineProperty(o, 'snap', { value: this.viewSnap(), enumerable: false }); this.fxs.push(o); } }
  /* 表示用の写し: 演出の1コマごとの盤面(場・手札・墓地・山札など)を、その時点の姿で残す。CPUの手番を一気に計算しても、画面はこの写しを順に描けば、実際の処理と同じ順序で更新される */
  viewSnap() {
    const cp = (o) => Object.assign(Object.create(Object.getPrototypeOf(o)), o);
    const snap = cp(this);
    snap.p = this.p.map((P) => { const q = cp(P); for (const k of Object.keys(q)) if (Array.isArray(q[k])) q[k] = q[k].slice(); q.field = P.field.map((m) => { const c = cp(m); if (Array.isArray(c.mods)) c.mods = c.mods.slice(); return c; }); return q; });
    return snap;
  }
  mk(id, p) {
    const def = this.defs[id];
    if (!def) throw new Error('unknown card ' + id);
    return { uid: ++this.uidN, id, def, owner: p, zone: 'deck', lastUse: null };
  }
  nm(p) { return 'P' + (p + 1); }
  L(s) { this.log.push({ t: this.turn, p: this.active, m: s }); }
  shuffle(a) { this.infoN++; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } }
  use(id, k, p) { const u = this.st.use[id] || (this.st.use[id] = [0, 0, 0]); u[k]++; if (p != null) { const P = this.p[p]; if (P) { const rl = P.rl || (P.rl = []); rl.push(k); if (rl.length > 4) rl.shift(); }   /* v3.33 黎明演算「学習ログ」: 直近4回の使い方(0召喚/1呪文/2仕掛け) */ const q = this.st.useP || (this.st.useP = [[0, 0, 0], [0, 0, 0]]); q[p][k]++; } }   // useP: プレイヤー別の 召喚/呪文/仕掛け の選択回数(測定用)

  /* ---------- ゾーン操作 ---------- */
  detach(inst) {
    const P = this.p[inst.owner];
    if (ZONES.includes(inst.zone)) { const a = P[inst.zone]; const i = a.indexOf(inst); if (i >= 0) a.splice(i, 1); }
    else if (inst.zone === 'trap') { const i = P.traps.findIndex((t) => t.inst === inst); if (i >= 0) P.traps.splice(i, 1); }
    else if (inst.zone === 'field') { for (const Q of this.p) { const i = Q.field.findIndex((m) => m.inst === inst); if (i >= 0) { Q.field[i].onField = false; Q.field.splice(i, 1); break; } }  if (inst.def.kxSelf && !this.over) { this.stat('kxSelfLost', inst.owner); this.logOn && this.L(`${inst.def.name} が場を離れた: ${this.nm(inst.owner)} の負け`); this.end(1 - inst.owner, 'selfeat'); } }   // v3.37 自らを喰らう者: 場を離れたら持ち主の負け   // v1.8: 支配中の召喚体は持ち主ではなく支配者の場にいる
  }
  move(inst, zone) { if (inst.def.extra && (zone === 'hand' || zone === 'deck')) zone = 'extra';   // エクストラの札は手札/山札に入らず、エクストラデッキへ戻る
    this.detach(inst); inst.zone = zone; if (ZONES.includes(zone)) this.p[inst.owner][zone].push(inst);
    if (zone === 'grave') this.graveEnter(inst); }
  draw(p, n) {
    const P = this.p[p]; let k = 0;
    const uids = [];
    for (; k < n && P.deck.length; k++) { const c = P.deck.shift(); c.zone = 'hand'; P.hand.push(c); uids.push(c.uid); }
    if (k) { this.infoN++; this.fx({ t: 'draw', p, uids }); }
    return k;
  }

  /* ---------- 効果の1ターン回数制限(カード単位。バランス調整用) ---------- */
  limitUsed(p, key) { const x = this.p[p].lim && this.p[p].lim[key]; return x && x.t === this.turn ? x.n : 0; }
  limitInc(p, key) { const P = this.p[p]; P.lim = P.lim || {}; const x = P.lim[key]; if (x && x.t === this.turn) x.n++; else P.lim[key] = { t: this.turn, n: 1 }; }

  /* ---------- 静的効果・ATK ---------- */
  ownStatic(p, key) {
    let v = 0;
    for (const m of this.p[p].field) { if (m.ctrl) continue; const s = m.def.monster.static; if (s && s[key]) v = Math.max(v, s[key] === true ? 1 : s[key]); }
    return v;
  }
  graveDenied(p) { return this.ownStatic(1 - p, 'denyGrave') > 0 || (this.p[p].sealUntil || 0) >= this.turn; }   // v2.7: 墓地封鎖の専門家(相手の次のターン終わりまで)
  atk(m) {
    if (m.hsBlank) return 0;   // 五英の遺志: 遺骸の回収者に蘇生された下級は、効果無効・ATK0
    let a = m.def.atk;
    for (const x of m.mods) if (x.perm || x.turn === this.turn) a += x.amt;
    if (m.bmod) a += m.bmod;   // v1.8: その戦闘の間だけの増減(攻撃の終わりに消える)
    const d = m.def.monster; if (d.selfBonus && !m._sb) { m._sb = true; try { a += d.selfBonus(this, m); } finally { m._sb = false; } }   // 再入ガード: 互いのATKを読み合う条件ボーナス(答デッキの同型戦)が無限再帰にならないよう、読み合いの途中では片方のボーナスを数えない
    for (const f of this.p[m.owner].field) if (f !== m && !f.ctrl && f.def.monster.aura) a += f.def.monster.aura(this, m, f);
    const cap = m.def.extra && m.def.extra.atkCap; if (cap != null && a > cap) a = cap;   // v1.7 機竜: エクストラ札だけの有効ATK上限(素材ボーナス・強化を含めて)
    if (m.def.rb && a > m.def.atk + 500) a = m.def.atk + 500;   // v3.35 再起動の継承機: 上昇分は合計+500まで
    if (m.def.kd && a > m.def.atk + 400) a = m.def.atk + 400;   // v3.34 蠱毒: 共食い・捕食で増えるATKは合計+400まで
    if (m.def.nv && a > m.def.atk + 400) a = m.def.atk + 400;   // v3.17 反逆の意志: 上昇分は合計+400まで(自身のボーナス・強化・オーラを合わせて)
    return Math.max(0, a);
  }
  stat(key, p, amt = 1) { const e = this.st.ev || (this.st.ev = {}); (e[key] || (e[key] = [0, 0]))[p] += amt; }   // v1.5: 新効果の発動回数(測定用)
  /* v1.6 カウンター: ターンごとの仕掛けの回数。tAct=発動した枚数(無効にされても数える) / tRes=効果が解決された枚数(無効・不発は数えない) */
  bumpTrap(p, key) { const T = this.p[p][key]; if (T.t !== this.turn) { T.t = this.turn; T.n = 0; } return ++T.n; }
  trapCount(p, key) { const T = this.p[p][key || 'tAct']; return T.t === this.turn ? T.n : 0; }
  afterTrap(owner, snap) {   // 仕掛けの効果が解決された直後: 解決の直前に場にいた自分の「カウンター持ち」を働かせる(その仕掛けで出てきた個体は対象外)
    const n = this.bumpTrap(owner, 'tRes');
    for (const m of snap) if (m.onField && m.def.monster.counter) m.def.monster.counter(this, m, { n });
  }
  selfDestruct(a) {   // v1.7: 「次の自分のターン終了時に自壊」(オメガ・一時蘇生)。破壊の扱い(墓地へ・破壊時の誘発/仕掛けの対象)だが、効果破壊耐性では防げない
    // 自壊の連鎖(終了時の誘発で新しく一時蘇生された個体など)も、同じ終了時に処理する。破壊を防がれた個体は、次の自分のターン終了時にもう一度(同じ終了時には再試行しない)
    const tried = new Set();
    for (let guard = 0; guard < 50; guard++) {
      const l = this.p[a].field.filter((m) => m.sdTurn != null && m.sdTurn <= this.turn && !tried.has(m)); if (!l.length) break;
      for (const m of l) { tried.add(m); if (!m.onField) continue; this.logOn && this.L(`${m.def.name} は自壊した`); this.stat('selfDestruct', a); if (m.smTemp) this.stat('smSelf', a); if (!this.destroy(m, 'self') && m.onField) m.sdTurn = this.turn + 2; }
      this.flush();
    }
  }
  ambush(p) {   // 相手ターン終了時: そのターンに自分の仕掛けが1枚も発動していなければ、待ち伏せ持ちが場にいる分だけ(最大1回)ドロー
    const P = this.p[p]; const m = P.field.find((x) => x.def.monster.ambush); if (!m || this.trapCount(p, 'tAct') > (m.def.n.aMax || 0)) return;   // aMax: 許す発動枚数(既定0=1枚も発動していない)
    this.logOn && this.L(`${this.nm(p)}：待ち伏せ(${m.def.name}) 仕掛けが発動しなかったのでドロー`); const k = this.draw(p, m.def.n.aDraw || 1); if (k) this.stat('ambush', p, k);
  }
  /* v3.6 十二刻の鐘楼: 刻 = 自分がこれまでに迎えたターン数(最大12)。既存のターン番号(g.turn)と先攻から計算するので、専用の記録はない。自分のターン開始で+1・相手のターンでは増えない・対戦ごとに0から */
  clock(p) { const t = this.turn; return Math.min(12, p === this.first ? Math.ceil(t / 2) : Math.floor(t / 2)); }
  /* v3.5 魂狩りの記録: 戦闘で相手の召喚体を破壊した累計数(討伐数)。プレイヤーごと・対戦中は減らない。効果破壊・自壊・合成素材・同士討ちは数えない(戦闘破壊に成功したときだけ、この関数を1度呼ぶ) */
  isFirst(m) {   // v3.9 一閃の剣豪: 自分ターンの「最初の攻撃」か。攻撃中は m.inFirst、攻撃前は(自分の攻撃フェイズで、まだ誰も攻撃宣言していなければ)予告として真
    if (!m || m.ctrl) return false; if (m.inFirst) return true;
    return this.phase === 'battle' && this.active === m.owner && !(this.p[m.owner].atkDecl > 0) && !m.attacked;
  }
  battleKill(killer, victim) {
    if (!killer || !victim || killer.owner === victim.owner) return; const p = killer.owner;
    this.p[p].kills = (this.p[p].kills || 0) + 1; this.stat('kills', p); this.logOn && this.L(`  討伐数 ${this.p[p].kills} (${this.nm(p)})`);
    const f = killer.def.monster.onKill; if (f && killer.onField && !killer.ctrl) f(this, killer, victim);
    if (killer.inFirst && killer.def.theme === '閃') this.stat('ikKill', p);   // v3.9 測定: 最初の攻撃での戦闘破壊
    if (killer.onKillX && killer.onField && !killer.ctrl) killer.onKillX(this, killer, victim);   // v3.9 墨喰いの妖神: 一時蘇生させた妖怪の戦闘破壊の追加効果
  }
  battleGrow(m) {   // v1.5 成長: 戦闘で敵を破壊した個体が場に残っていれば、ATKが段階的に増える(場を離れると消える)
    const d = m.def; if (!m.onField || !d.monster.grow) return;
    const b = m.grow || 0; m.grow = Math.min(d.n.gCap, b + d.n.gStep);
    if (m.grow > b) { this.stat('grow', m.owner); this.fx({ t: 'mod', uid: m.uid, amt: m.grow - b }); this.logOn && this.L(`${d.name} が成長 ATK+${m.grow - b} → ${this.atk(m)}`); }
  }
  guardOf(p, key) { for (const m of this.p[p].field) { if (m.ctrl) continue; const f = m.def.monster[key]; if (f) return { m, f }; } return null; }   // v2.7 ラストアンサー: 場の専門家が持つ防御の効果
  addMod(m, amt, perm) { if (!m || !m.onField) return;
    if (amt < 0 && this.trapCtx != null && this.trapCtx !== m.owner && m.def.monster.trapImmune && !m.ctrl) return;   // 殲滅機竜: 相手の仕掛けによるATK低下は受けない
    if (amt < 0) { const gd = this.guardOf(m.owner, 'guardMod'); if (gd && gd.f(this, gd.m, m, amt)) return; } this.fx({ t: 'mod', uid: m.uid, amt }); m.mods.push({ amt, perm: !!perm, turn: this.turn }); this.logOn && this.L(`${m.def.name} ATK${amt >= 0 ? '+' : ''}${amt}${perm ? '(永続)' : '(このターン)'} → ${this.atk(m)}`); }
  immune(m) {
    const s = m.def.monster.static;
    if (s && s.effectImmune) return true;
    if (m.def.monster.selfImmune && m.def.monster.selfImmune(this, m)) return true;   // v3.4 零墓の戒律: 自分の墓地が0枚のあいだだけ効果を受けない(条件つきの耐性)
    if (this.trapCtx != null && this.trapCtx !== m.owner && m.def.monster.trapImmune && !m.ctrl) return true;   // v3.9 殲滅機竜: 相手の仕掛けの効果を受けない(破壊・弱体化・バウンス・支配など、対象にする効果全て)
    if (m.protectUntil >= this.turn) return true;
    return this.p[m.owner].field.some((f) => f !== m && f.def.monster.protect && f.def.monster.protect(this, m, f));
  }
  mons(p) { return this.p[p].field; }
  freeze(m) { if (!m || !m.onField) return; m.frozenUntil = this.active === m.owner ? this.turn + 2 : this.turn + 1; this.fx({ t: 'freeze', uid: m.uid }); this.logOn && this.L(`${m.def.name} は凍結(次の自分ターン攻撃不可)`); }

  /* ---------- ダメージ・勝敗 ---------- */
  end(winner, reason) { this.fx({ t: 'end', winner }); this.over = true; this.winner = winner; this.endReason = reason; this.endTurn = this.turn; this.logOn && this.L(`★ 決着: ${winner < 0 ? '引き分け' : this.nm(winner) + ' の勝利'} (${reason})`); throw new GameEnd(); }
  checkHp() {
    const a = this.p[0].hp <= 0, b = this.p[1].hp <= 0;
    if (a && b) this.end(-1, 'hp-both'); else if (a) this.end(1, 'hp'); else if (b) this.end(0, 'hp');
  }
  loseHp(p, amt) {   // v3.9 コストとしてHPを払う(ダメージではない: 防壁・ダメージ軽減を通らない。呼ぶ側が払える額かを先に確認する)
    amt = Math.max(0, Math.round(amt)); if (!amt || this.p[p].hp <= amt) return 0;
    this.p[p].hp -= amt; this.fx({ t: 'damage', p, amt, hp: this.p[p].hp }); this.logOn && this.L(`${this.nm(p)} はHPを${amt}支払った (HP ${this.p[p].hp})`); return amt;
  }
  bdamage(p, amt, atk, tgt) {   // 戦闘ダメージ(v3.9 終戦の抵抗軍: 決死の防衛=抵抗軍の召喚体が戦闘しているとき、その持ち主が受ける戦闘ダメージは0)
    if ((atk && atk.owner === p && atk.noBD) || (tgt && tgt.owner === p && tgt.noBD)) { this.stat('noBD', p, amt); return 0; }   // 2026-12-29 止まらぬ戦列(仮): 起こされた狂戦士の戦闘では、持ち主は戦闘ダメージを受けない
    if (amt > 0 && ((atk && atk.owner === p && !atk.ctrl && atk.def.monster.imGuard && this.imMatch(atk, tgt)) || (tgt && tgt.owner === p && !tgt.ctrl && tgt.def.monster.imGuard && this.imMatch(tgt, atk)))) { this.stat('imGuard', p, amt); return 0; }   // v3.25 透明な防衛膜: 抗体一致の相手との戦闘で、持ち主が受ける戦闘ダメージは0
    if ((atk && atk.owner !== p && !atk.ctrl && atk.def.monster.noDeal) || (tgt && tgt.owner !== p && !tgt.ctrl && tgt.def.monster.noDeal)) return 0;   // v3.32 防疫の大盾: 戦闘で相手に戦闘ダメージを与えない
    if ((atk && atk.noBdT === this.turn && atk.owner === p) || (tgt && tgt.noBdT === this.turn && tgt.owner === p)) return 0;
    if ((atk && atk.hsShield != null && atk.hsShield >= this.turn && atk.owner === p) || (tgt && tgt.hsShield != null && tgt.hsShield >= this.turn && tgt.owner === p)) { this.stat('hsShieldDmg', p, amt); return 0; }   // v3.23 五英の遺志 X5: 継承機が戦闘しているとき、その持ち主が受ける戦闘ダメージは0   // v3.15 パワーイーター: ATK0にされたモンスターの戦闘で、その持ち主は戦闘ダメージを受けない
    const ds = (m) => (m && !m.ctrl && m.owner === p ? m.def.monster.noBDmg : 0);
    const cap0 = Math.max(ds(atk) || 0, ds(tgt) || 0);
    if (amt > 0 && cap0) {   // noBDmg=1回の戦闘で遮断できる量の上限が、1ターンあたりの合計でcap0(true=無制限)
      const P = this.p[p]; const B = (P.bblk && P.bblk.t === this.turn) ? P.bblk : (P.bblk = { t: this.turn, used: 0, n: 0 }); const cnt = Math.floor(cap0 / 100000); const capAmt = cap0 % 100000;   // cap0 = 回数*100000 + 量(回数0=回数無制限)
      const room = (cnt && B.n >= cnt) ? 0 : (capAmt ? Math.max(0, capAmt - B.used) : amt); const blocked = Math.min(amt, room); B.used += blocked; if (blocked > 0) B.n++;
      if (blocked > 0) { this.stat('rsBlock', p); this.stat('rsBlockAmt', p, blocked); this.logOn && this.L(`  ${this.nm(p)} は${(ds(atk) ? atk : tgt).def.rs ? '決死の防衛' : (ds(atk) ? atk : tgt).def.name + 'の効果'}で戦闘ダメージ${blocked}を受けない`); }
      if (blocked >= amt) return 0; amt -= blocked;
    }
    return this.damage(p, amt);
  }
  damage(p, amt) {
    amt = Math.max(0, Math.round(amt)); if (!amt) return 0;
    if (this.noDmg && this.noDmg.turn === this.turn && this.noDmg.who === 1 - p) { this.logOn && this.L(`  ${this.nm(1 - p)} はこのターン相手にダメージを与えられない`); return 0; }   // v3.9 強襲支援機: このターン、自分は相手にダメージを与えられない
    amt = this.shieldCut(p, amt);   // v2.0 防壁: 場の防壁持ち(AI)が電力を払って、受けるダメージを半分にする
    if (!amt) return 0;
    this.p[p].hp -= amt; this.turnDmg[p] += amt; this.fx({ t: 'damage', p, amt, hp: this.p[p].hp }); this.st.dmgTotal[p] += amt;
    if (this.turnDmg[p] > this.st.maxTurnDmg[p]) this.st.maxTurnDmg[p] = this.turnDmg[p];
    this.logOn && this.L(`${this.nm(p)} に${amt}ダメージ (HP ${this.p[p].hp})`);
    this.checkHp(); return amt;
  }
  burn(p, amt) { { const gd = this.guardOf(p, 'guardBurn'); if (gd) amt = gd.f(this, gd.m, amt); } if (this.ownStatic(p, 'noEffectDmg')) { this.logOn && this.L(`${this.nm(p)} 効果ダメージ無効(聖域)`); return 0; } return this.damage(p, amt); }
  /* v3.9e HPの上限なし: 回復で1000を超えられる(復興の灯などの回復を活かすため) */
  heal(p, amt) { const P = this.p[p]; if (P.hp0 !== CFG.HP && amt > 0) amt = Math.max(1, Math.round(amt * P.hp0 / CFG.HP));   // ストーリー用: 初期HPを減らした分、回復量も同じ割合で減らす(通常対戦=HP1000は変わらない)
    const b = P.hp; P.hp = P.hp + amt; this.fx({ t: 'heal', p, amt: P.hp - b, hp: P.hp }); this.logOn && this.L(`${this.nm(p)} HP回復 ${b}→${P.hp}`); if (P.hp > b && !this.inHeal) this.healed(p, P.hp - b); }
  healed(p, got) {   // v3.9 復興の灯: 自分のHPが増えたとき、場の自分の召喚の回復時効果(monster.onHeal)を解決する。同名1ターン1度。回復時効果の中の回復では誘発しない
    this.inHeal = true;
    try { for (const m of this.p[p].field.slice()) { const h = !m.ctrl && m.onField && m.def.monster.onHeal; if (!h) continue; const key = 'teaH_' + m.def.id; if (this.limitUsed(p, key) >= 1) continue; if (h.ok && !h.ok(this, m, got)) continue; this.limitInc(p, key); this.logOn && this.L(`${m.def.name}：回復時の効果`); this.stat('teaTrig', p); h.act(this, m, got); } } finally { this.inHeal = false; }
  }

  /* ---------- 召喚・破壊 ---------- */
  summonCap(p) { const c = this.ownStatic(1 - p, 'summonCap'); return c || Infinity; }
  lone(p) { return this.p[p].field.some((m) => !m.ctrl && m.def.monster.lone); }   // v3.9 殲滅機竜: 単騎の殲滅兵器(場にいる間、ほかの自分の召喚体は出せない)
  bsumX(inst) { return inst.def.bsum || (inst.def.extra && inst.def.extra.bsum) || null; }   // v3.28 除外召喚: 山札の指定カードを除外して召喚する(贋作)
  bsumCands(p, inst) { const x = this.bsumX(inst); if (!x) return []; return this.p[p][x.zone || 'deck'].filter((i) => x.ids.includes(i.def.id)); }
  bsumName(inst) { const x = this.bsumX(inst); return x ? (x.zone === 'hand' ? '手札の' : '山札の') + [...new Set(x.ids)].map((id) => this.defs[id].name).join('・') : ''; }
  bsumPay(p, inst) { const x2 = this.bsumX(inst); const c = this.bsumCands(p, inst); if (!c.length) return false; const u = uniqById(c); const t = u.length === 1 ? u[0] : this.pick(p, 'card', '除外するカードを選択', u); const real = this.p[p][x2.zone || 'deck'].find((i) => i.id === t.id); if (!real) return false; this.banishInst(real); this.stat('bsum', p); this.logOn && this.L(`${this.nm(p)}：${x2.zone === 'hand' ? '手札' : '山札'}の${real.def.name}を除外して召喚`); return true; }
  canSummon(p) { return this.p[p].field.length < CFG.MAXMON && this.p[p].summons < this.summonCap(p) && !this.lone(p) && this.p[p].noSum !== this.turn; }   // noSum: 終戦協定を召喚したターン
  summon(p, inst, how) {
    if (!this.canSummon(p)) return null;
    const from = inst.zone;
    if (inst.def.god && from !== 'hand') return null;
    if (this.lone(p) && !inst.def.monster.lone) return null;   // 殲滅機竜がいる間は、ほかの召喚体を出せない(効果での蘇生・リクルートも)
    if (inst.def.extra && inst.def.extra.kg && from !== 'extra') return null;   // v3.9 機骸昇神: 進化(合成召喚)以外では出ない(墓地・手札・山札からの蘇生・特殊召喚でレベルを飛ばせない)   // 神竜は手札からの神降臨でしか場に出ない(蘇生・リクルート不可)
    if (from === 'grave' && this.graveDenied(p)) return null;
    if (inst.def.extra && from === 'extra') inst.exOk = true;   // 合成召喚に成功した印(その後、墓地へ行っても残る)
    this.detach(inst); this.seen[1 - p].add(inst.def.id);
    const used = new Set(this.p[p].field.map((x) => x.slot)); let slot = 0; while (used.has(slot)) slot++;   // 表示位置は固定(破壊されても横詰めしない)
    const m = { uid: inst.uid, inst, owner: p, def: inst.def, mods: [], attacked: false, onField: true, summonTurn: this.turn, frozenUntil: 0, protectUntil: 0, slot };
    if (inst.def.n && inst.def.n.sd) m.sdTurn = this.turn + (this.active === p ? 2 : 1);   // v1.7: 「次の自分のターン終了時に自壊」(召喚した側の次のターン)
    if (inst.def.n && inst.def.n.guard) m.guard = inst.def.n.guard;
    if (inst.def.n && inst.def.n.bguard) m.bguard = inst.def.n.bguard;   // 戦闘破壊を防ぐ回数(三神竜)
    if (from === 'grave' && inst.def.rb) { inst.rbN = (inst.rbN || 0) + 1; this.stat('rbReboot', p); }   // v3.35 再起動の継承機: 墓地から戻るたびに強くなる(カード個体に数を持つ)
    inst.zone = 'field'; this.p[p].field.push(m); this.p[p].summons++;
    if (inst.def.monster.mimic && inst.def.monster.mimic.def === 'snap') { const F = this.p[1 - p].field; const top = F.reduce((x, y) => Math.max(x, this.atk(y)), 0); const src = F.find((y) => this.atk(y) === top); if (src) { m.mimicOf = src.def.artId || src.def.id; this.logOn && this.L(`  超越模倣: ${inst.def.name} が ${src.def.name} を写す(ATK${top + 10})`); } this.addMod(m, top + 10, true); this.stat('mimic', p); this.stat('mimicTgt', p, top); }   // 2026-12-29 神を超える写身: 場に出たときの、相手の場で最も高いATK+10で固定(戦闘のたびに写す方式から変更)
    if (inst.def.atk > (this.p[p].topSum || 0)) this.p[p].topSum = inst.def.atk;   // 2026-12-28 この対戦で召喚した中で最も高い「元々の攻撃力」(あなたとの思い出(仮)が相手側の値を読む)
    if (this.p[p].summons > this.st.maxSummons[p]) this.st.maxSummons[p] = this.p[p].summons;
    this.logOn && this.L(`${this.nm(p)}：${inst.def.name}を${how === 'normal' ? '召喚' : '特殊召喚'}(${from}→場, ATK${this.atk(m)})`);
    this.lastAct[p] = m.def.id;   // 結果画面の「最後に行動したモンスター」用
    this.fx({ t: 'summon', p, uid: m.uid, id: inst.id, from, how });
    if (m.def.monster && m.def.monster.sumHeal) { const hl = m.def.monster.sumHeal(this, m); if (hl > 0) { this.stat('sumHeal', p, hl); this.heal(p, hl); } }   // 物の塚の下級: 召喚時にHPを回復(常時の共通効果。確認なし)
    if (how !== 'normal') this.p[p].sp = (this.p[p].sp || 0) + 1;   // v2.7: 今ターンの特殊召喚の回数(特殊召喚の監察官)
    this.queue.push({ type: 'SUMMON', player: p, mon: m, from, how, sp: this.p[p].sp || 0 });
    return m;
  }
  patchSave(m, reason) {   // 自分の場の召喚体が破壊されるとき、伏せた「緊急パッチ」(trap.guard)があり電力が足りれば、1枚を消費して防ぐ
    const P = this.p[m.owner]; if (!P.aiDeck) return false; const t = P.traps.find((x) => x.inst.def.trap.guard && x.setTurn < this.turn && this.hasLP(m.owner, x.inst.def.trap.guard));
    if (!t) return false; this.payLP(m.owner, t.inst.def.trap.guard); this.fx({ t: 'trapact', p: m.owner, id: t.inst.id, tn: m.def.name }); P.traps.splice(P.traps.indexOf(t), 1); t.inst.zone = 'grave'; P.grave.push(t.inst); this.stat('patchSave', m.owner);
    this.logOn && this.L(`${t.inst.def.name} が発動: ${m.def.name} の破壊を防いだ`); return true;
  }
  banishMon(m) {   // v3.7 砂上の王: 場の召喚体を「除外」する(破壊ではない=破壊時の効果は働かない。除外ゾーンに表向きで置かれ、戻らない)
    if (!m || !m.onField) return false; const inst = m.inst; this.fx({ t: 'banish', p: m.owner, slot: m.slot, id: inst.id, atk: this.atk(m), lone: this.p[m.owner].field.filter((x) => x !== m && x.onField).length === 1 });
    if (inst.def.token) { this.detach(inst); inst.zone = 'gone'; return true; } this.banishInst(inst); return true;
  }
  destroy(m, reason) {
    if (!m || !m.onField) return false;
    if (reason === 'effect' && this.immune(m)) { this.logOn && this.L(`${m.def.name} は効果では破壊されない`); return false; }
    if (reason === 'effect' && m.guard > 0) { m.guard--; this.stat('guardUsed', m.owner); this.fx({ t: 'guard', p: m.owner, slot: m.slot, id: m.def.id }); this.logOn && this.L(`${m.def.name} は効果破壊耐性で破壊を免れた(残り${m.guard}回)`); return false; }   // v1.7: 効果破壊を1回防ぐ(素材ボーナス/固有)
    if (reason === 'battle' && (m.bimm === this.turn || (m.bimmTo != null && m.bimmTo >= this.turn) || (m.hsShield != null && m.hsShield >= this.turn) || (this.active === m.owner && this.p[m.owner].field.some((x) => !x.ctrl && x.def.monster.bImmOwn)) || (!m.ctrl && m.def.monster.bImmIf && m.def.monster.bImmIf(this, m))))   /* bImmIf: 条件つきの戦闘破壊耐性(Zero の無手の極み) */ { this.stat('bimmUsed', m.owner); this.fx({ t: 'guard', p: m.owner, slot: m.slot, id: m.def.id }); this.logOn && this.L(`${m.def.name} は戦闘では破壊されない`); return false; }   // v3.22 不滅の誓約者: 戦闘破壊だけを防ぐ(ダメージ・効果破壊は別)
    if (reason === 'battle' && !m.ctrl && m.def.monster.bOnce && m.bOnceT !== this.turn) { m.bOnceT = this.turn; this.stat('bOnceUsed', m.owner); this.fx({ t: 'guard', p: m.owner, slot: m.slot, id: m.def.id }); this.logOn && this.L(`${m.def.name} は戦闘で破壊されなかった(1ターンに1度)`); return false; }   // 2026-12-28 bOnce: 1ターンに1度だけ戦闘破壊を防ぐ(毎ターン戻る)
    if (reason === 'battle' && m.bguard > 0) { m.bguard--; this.stat('bguardUsed', m.owner); this.fx({ t: 'guard', p: m.owner, slot: m.slot, id: m.def.id }); this.logOn && this.L(`${m.def.name} は戦闘で破壊されなかった(残り${m.bguard}回)`); return false; }
    if (this.patchSave(m, reason)) return false;   // v2.0 緊急パッチ: 伏せてあれば、電力を払って破壊を防ぐ
    if (m.def.extra && m.def.extra.kg) this.stat('kgLost', m.owner);   // v3.9 測定: 進化の途中で破壊された
    this.fx({ t: 'destroy', p: m.owner, slot: m.slot, id: m.def.id, reason, atk: this.atk(m) });
    const ncH = reason === 'battle' && m.ncHeal === this.turn ? this.atk(m) : 0;   // v3.10 玩具の糸主の仕掛け: 戦闘で倒された兵のATK分、持ち主のHPを回復する
    const inst = m.inst; this.detach(inst); if (inst.def.token) inst.zone = 'gone'; else { inst.zone = 'grave'; this.p[inst.owner].grave.push(inst); this.graveEnter(inst); }   // 複製(token)は場を離れたら消滅
    if (this.p[m.owner].power != null && m.def.theme === '電' && this.p[m.owner].power <= 2 && !inst.def.token && this.limitUsed(m.owner, 'dpow') < 1) { this.limitInc(m.owner, 'dpow'); const g0 = this.gainPower(m.owner, 1); if (g0) { this.stat('destroyPow', m.owner); this.logOn && this.L(`${this.nm(m.owner)}：召喚体が破壊され、電力を1回復(1ターンに1回)`); } }   // v2.2 電力デッキ: 破壊されると電力+1(後半の失速対策)
    this.logOn && this.L(`${m.def.name} が${reason === 'battle' ? '戦闘' : '効果'}で破壊された`);
    if (ncH > 0) { this.stat('ncHeal', m.owner, ncH); this.heal(m.owner, ncH); }
    this.queue.push({ type: 'DESTROYED', player: m.owner, mon: m, reason, by: reason === 'battle' && this._bAtk && this._bAtk !== m && this._bAtk.owner !== m.owner ? this._bAtk : null, vs: reason === 'battle' && this._bAtk && this._bTgt ? (m === this._bTgt ? this._bAtk : m === this._bAtk ? this._bTgt : null) : null });
    return true;
  }
  bounce(m) { if (!m || !m.onField) return false; if (this.trapCtx != null && this.trapCtx !== m.owner && m.def.monster.trapImmune && !m.ctrl) return false; const inst = m.inst; this.fx({ t: 'bounce', p: m.owner, slot: m.slot, id: inst.id, atk: this.atk(m) }); if (inst.def.token) { this.detach(inst); inst.zone = 'gone'; return true; } this.move(inst, 'hand'); this.logOn && this.L(`${inst.def.name} は手札に戻った`); return true; }

  /* ---------- デッキ・墓地操作 (効果用) ---------- */
  deckCands(p, f) { return uniqById(this.p[p].deck.filter(f)); }
  deckHas(p, f) { return this.p[p].deck.some(f); }
  search(p, f) {
    const c = this.deckCands(p, f); if (!c.length) return null;
    const pk = this.pick(p, 'card', 'サーチするカード', c);
    const inst = this.p[p].deck.find((i) => i.id === pk.id);
    this.move(inst, 'hand'); this.shuffle(this.p[p].deck); this.fx({ t: 'search', p, id: inst.id }); this.st.search[p]++; this.p[p].tl.search++;
    this.logOn && this.L(`${this.nm(p)}：${inst.def.name}をサーチ`); return inst;
  }
  recruit(p, f) {
    if (!this.canSummon(p)) return null;
    const c = this.deckCands(p, f); if (!c.length) return null;
    const pk = this.pick(p, 'card', 'リクルートするカード', c);
    const inst = this.p[p].deck.find((i) => i.id === pk.id);
    const m = this.summon(p, inst, 'special'); this.shuffle(this.p[p].deck);
    if (m) { this.st.recruit[p]++; this.p[p].tl.search++; }
    return m;
  }
  // 蘇生してよい札か: エクストラ札は「合成召喚に成功した」印(exOk)があるものだけ(除外・墓地送りなどで、召喚せずに墓地へ行った札は蘇生できない)。測定用に W3.REVCAP(蘇生できるATKの上限)も使える
  revivable(inst) { if (inst.def.extra && !inst.exOk) return false; const cap = globalThis.W3 && globalThis.W3.REVCAP; return !(cap != null && inst.def.atk > cap); }
  reviveInst(p, inst) {
    if (!inst || inst.zone !== 'grave' || this.graveDenied(p) || this.graveLimited(p)) return null;
    if (!this.revivable(inst)) return null;   // v3.9g: エクストラ札は、合成召喚に成功したことがあるものだけ蘇生できる
    const NF = (globalThis.W3 && globalThis.W3.REVNERF) || {}, P = this.p[p], src = this.effSrc;
    if (NF.once && src && P.revOnce && P.revOnce[src] === this.turn) return null;   // v3.9g: 同じカードの効果による蘇生は、1ターンに1回まで
    if (NF.cost && !P.hand.length) return null;   // v3.9g: 蘇生の代償は、手札1枚(捨てる)。手札がなければ蘇生できない
    if (NF.cost) this.discard(p, 1);
    if (NF.once && src) { P.revOnce = P.revOnce || {}; P.revOnce[src] = this.turn; }
    const m = this.summon(p, inst, 'special'); if (m) { this.st.revive[p]++; this.p[p].tl.revive++; this.limitInc(p, 'grave'); }
    return m;
  }
  revive(p, f) {
    if (this.graveDenied(p) || this.graveLimited(p) || !this.canSummon(p)) return null;
    const c = uniqById(this.p[p].grave.filter((i) => this.revivable(i) && f(i))); if (!c.length) return null;
    return this.reviveInst(p, this.pick(p, 'card', '蘇生するカード', c));
  }
  salvageInst(p, inst) {
    if (!inst || inst.zone !== 'grave' || this.graveDenied(p) || this.graveLimited(p)) return false;
    this.limitInc(p, 'grave'); this.move(inst, 'hand'); this.st.salvage[p]++; this.p[p].tl.salvage++; this.logOn && this.L(`${this.nm(p)}：${inst.def.name}を墓地から手札へ`); return true;
  }
  banishTop(p, n, why) {   // v3.9 山札の上からn枚を、表向きで除外する(演出つき)。実際に除外した枚数を返す
    const P = this.p[p]; let k = 0; for (; k < n && P.deck.length; k++) this.banishInst(P.deck[0]);
    if (k) { this.infoN++; this.fx({ t: 'dbanish', p, n: k, why: why || '', left: P.deck.length }); this.logOn && this.L(`${this.nm(p)}：山札の上から${k}枚を除外${why ? '(' + why + ')' : ''} (残り${P.deck.length})`); }
    return k;
  }
  banishInst(inst) { if (!inst) return; const z = inst.zone; this.move(inst, 'banish'); inst.banT = this.turn; this.logOn && this.L(`${inst.def.name} を除外`);
    const bx = inst.def.monster && inst.def.monster.onBanish; if (bx && !inst.def.token && (this.banDepth || 0) < 12) { this.banDepth = (this.banDepth || 0) + 1; try { bx(this, inst); } finally { this.banDepth--; } } }   // v3.17 Ｂ・Ｕ: 「このカードが除外されたとき」(どこから除外されても働く)   // v3.16 banT=除外したターン(山札からの除外は帰還の対象外)
  /* v3.16 次元*ウロボロス: 帰還。monster.comeback の札は、除外された後の最初の自分のターン開始時に、特殊召喚で場へ戻る(召喚時の効果が再び働く)。
   *   場に戻れないとき(場がいっぱい・召喚できない状態)は、除外に残さず墓地へ送る。予約リストは持たず、カードの banT と除外ゾーンの中身が状態のすべて。 */
  comebacks(a) {
    const P = this.p[a]; if (!P.banish.length) return;
    for (const inst of P.banish.slice()) {
      if (inst.zone !== 'banish' || !inst.def.monster || !inst.def.monster.comeback || inst.def.token || inst.banT == null || inst.banT >= this.turn) continue;
      const m = this.canSummon(a) ? this.summon(a, inst, 'special') : null;
      if (m) { this.stat('comeback', a); this.logOn && this.L(`${this.nm(a)}：${inst.def.name} が次元から帰還`); }
      else if (inst.zone === 'banish') { this.move(inst, 'grave'); this.stat('comebackFail', a); this.logOn && this.L(`${this.nm(a)}：${inst.def.name} は帰還できず墓地へ`); }
      this.flush();
    }
  }
  mill(p, n) {
    const P = this.p[p], out = [];
    if (n > 0 && P.deck.length) this.infoN++;
    for (let k = 0; k < n && P.deck.length; k++) { const c = P.deck.shift(); c.zone = 'grave'; P.grave.push(c); out.push(c); this.graveEnter(c); }
    if (out.length) { this.st.mill[p] += out.length; this.fx({ t: 'mill', p, n: out.length }); this.logOn && this.L(`${this.nm(p)}：山札の上から${out.length}枚が墓地へ送られた (残り${P.deck.length})`); }
    return out;
  }
  discardRandom(p, n) {
    for (let k = 0; k < n; k++) {
      const h = this.p[p].hand; if (!h.length) return;
      this.infoN++; const inst = h[Math.floor(this.rng() * h.length)]; this.move(inst, 'grave'); this.logOn && this.L(`${this.nm(p)}：手札の${inst.def.name}が捨てられた`);
    }
  }
  graveLimited(p) { return this.ownStatic(1 - p, 'graveLimit') > 0 && this.limitUsed(p, 'grave') >= 1; }
  discard(p, n) {
    for (let k = 0; k < n; k++) {
      const h = this.p[p].hand; if (!h.length) return;
      const pk = this.pick(p, 'discard', '捨てるカード', uniqById(h));
      const inst = h.find((i) => i.id === pk.id); this.move(inst, 'grave'); this.logOn && this.L(`${this.nm(p)}：${inst.def.name}を捨てた`);
    }
  }
  /* v3.10 掌中の幻術: 「自分の効果で手札を捨てる」。捨てた札が def.onDiscard を持つなら、その場で(チェーンを組まず)解決する。
   * 同名は1ターン1回。誘発の解決中の捨て札では、さらに誘発しない(無限連鎖の防止)。相手の効果・呪文や仕掛けとしての使用・召喚素材では誘発しない。 */
  discardOwn(p, n) {
    const out = [];
    for (let k = 0; k < n; k++) {
      const h = this.p[p].hand; if (!h.length) break;
      const pk = this.pick(p, 'discard', '捨てるカード', uniqById(h));
      const inst = h.find((i) => i.id === pk.id); this.move(inst, 'grave'); out.push(inst); this.stat('ilDiscard', p);
      this.logOn && this.L(`${this.nm(p)}：${inst.def.name}を捨てた(自分の効果)`);
      this.discTrig(p, inst);
    }
    return out;
  }
  discTrig(p, inst) {
    if (this._dsc) return; this._dsc = true;
    try {
      const f = inst.def.onDiscard;
      if (f && this.limitUsed(p, 'dsc:' + inst.def.id) < 1) { this.limitInc(p, 'dsc:' + inst.def.id); this.logOn && this.L(`誘発: ${inst.def.name} は手札から捨てられた`); this.stat('ilTrig', p); f(this, p, inst); }
      for (const m of this.p[p].field.slice()) { const h = m.def.onFieldDiscard; if (h && !m.ctrl && m.onField && this.limitUsed(p, 'dscf:' + m.def.id) < 1) { this.limitInc(p, 'dscf:' + m.def.id); h(this, p, m, inst); this.stat('ilField', p); } }
    } finally { this._dsc = false; }
  }
  setFromDeck(p, f) {
    const c = this.deckCands(p, f); if (!c.length) return null;
    const pk = this.pick(p, 'card', '罠としてセットするカード', c);
    const inst = this.p[p].deck.find((i) => i.id === pk.id);
    this.detach(inst); inst.zone = 'trap'; this.p[p].traps.push({ inst, setTurn: this.turn }); this.shuffle(this.p[p].deck); this.use(inst.id, 2); this.stat('trapSet', p); this.stageAdd(p, 'T'); this.fx({ t: 'trapset', p });
    this.logOn && this.L(`${this.nm(p)}：デッキから罠を1枚セット`); return inst;
  }
  copyMagic(p, srcInst) {
    const e = srcInst.def.magic; const ctx = { player: p, src: srcInst, def: srcInst.def, copy: true };
    if (e.target) { const l = e.target(this, ctx); if (!l.length) return false; ctx.target = this.pick(p, e.hint, '対象を選択', l, { def: srcInst.def, k: 'S' }); }
    if (e.can && !e.can(this, ctx)) return false;
    const ps = this.effSrc; this.effSrc = srcInst.def.id; try { e.resolve(this, ctx); } finally { this.effSrc = ps; } return true;
  }
  /* 使えない理由(画面に出す): 召喚・呪文・仕掛けの「なぜ押せないか」を短い文で返す。使える/理由不明なら '' */
  useWhy(p, inst, c) {
    const d = inst.def, P = this.p[p];
    if (d.god) return c === 'M' ? '神竜は「神降臨」でだけ場に出せます(場の使徒3体を捧げる)' : '神竜は呪文・仕掛けには使えません(神降臨専用)';
    if (c === 'M' && d.post && inst.retTurn === this.turn) return '【再生成】で戻したカードは、このターンはもう一度召喚できません(次の自分のターンから)';   // v3.21 漂流郵便局: 戻したカードの出し直しは次のターンから
    if (c === 'M' && d.sumCond && d.sumWhy && d.sumCond(this, p)) return typeof d.sumWhy === 'function' ? d.sumWhy(this, p) : d.sumWhy;   // v3.36 世界の監査役: 場に出せるのは3体まで
    if (c === 'M') { if (P.field.length >= CFG.MAXMON) return `場がいっぱいです(${CFG.MAXMON}体まで)`; if (P.summons >= this.summonCap(p)) return '今ターンはこれ以上召喚できません(相手の効果)'; if (P.noSum === this.turn) return '今ターンはこれ以上召喚できません(終戦協定)'; return ''; }
    if (c === 'T' && d.trap.kind === 'none') return 'このカードは仕掛けとしては使えません';
    if (c === 'T' && this.phase === 'set' && d.setCond && d.setCond(this, p)) return d.setWhy || '今は伏せられません';
    if (c === 'T') return this.phase === 'set' ? '' : '仕掛けは「仕掛けの配置」フェイズに伏せます';
    return this.magicWhy(p, inst);
  }
  magicWhy(p, inst) {
    const e = inst.def.magic, P = this.p[p], ctx = { player: p, src: inst, def: inst.def };
    if (!e) return '';
    if (e.kind === 'none') return 'このカードは呪文としては使えません';
    if (this.ownStatic(p, 'selfLock')) return '自分の場の「' + (this.p[p].field.find((m) => !m.ctrl && m.def.monster.static && m.def.monster.static.selfLock) || { def: { name: '' } }).def.name + '」がいる間、呪文は発動できません';
    try { if (e.target && !e.target(this, ctx).length) return '対象にできるカードがありません'; } catch (er) { /* 判定できない */ }
    let ok = true; try { ok = !e.can || !!e.can(this, ctx); } catch (er) { return ''; }
    if (ok) return '';
    if (e.why) { try { const w = e.why(this, ctx); if (w) return w; } catch (er) { /* 次へ */ } }
    // 電力の条件(「電力がN以上/以下」)が原因か: その数値に変えると使えるようになるかで判定する
    if (P.power != null) { const b = P.power; try { for (const m of (e.text || '').matchAll(/電力が(\d+)以(上|下)/g)) { P.power = +m[1]; let r = false; try { r = !e.can || !!e.can(this, ctx); } catch (er) { r = false; } P.power = b; if (r) return `電力が${m[1]}以${m[2]}のときだけ使えます(今${b})`; } } finally { P.power = b; } }
    const src = String(e.can); const md = /deck\.length\s*(>=|>)\s*(\d+)/.exec(src);
    if (md) { const need = md[1] === '>' ? +md[2] + 1 : +md[2]; if (P.deck.length < need) return `山札が${need}枚以上ないと使えません(今${P.deck.length}枚)`; }
    if (/canSummon/.test(src) && P.field.length >= CFG.MAXMON) return `場がいっぱいで使えません(${CFG.MAXMON}体まで)`;
    if (/hasPower/.test(src) && P.power != null) return `電力が足りません(今${P.power})`;
    if (/hasLP/.test(src)) return `LPが足りません(払って残るLPが1以上のときだけ。今${P.hp})`;
    return '今は使えません(発動条件を満たしていません)';
  }
  magicUsable(p, inst) {
    const e = inst.def.magic; const ctx = { player: p, src: inst, def: inst.def };
    if (this.ownStatic(p, 'selfLock')) return false;   // 2026-12-28 沈黙の巨像(仮): 場にいる間、自分は呪文・仕掛けを発動できない
    if (e.target && !e.target(this, ctx).length) return false;
    return !e.can || !!e.can(this, ctx);
  }

  /* ---------- 決定 ---------- */
  choose(p, req) {
    req.player = p;
    const i = this.ctrls[p](this, req);
    if (!(i >= 0 && i < req.options.length)) throw new Error('bad choice ' + i + ' for ' + req.type);
    this.decisions.push(i);
    return i;
  }
  pick(p, hint, label, items, src) {   // src={def,k:'M'|'S'|'T'}: 何の効果の選択かをUIに伝える
    if (!items.length) return null;
    if (items.length === 1) return items[0];
    const i = this.choose(p, { type: 'pick', hint, label, src, options: items.map((it) => ({ item: it, label: it.def ? it.def.name : String(it) })) });
    return items[i];
  }

  /* ---------- チェーン ---------- */
  mkLink(kind, owner, src, eff, ctx) { return { kind, owner, src, eff, ctx, negated: false }; }
  collectTriggers(ev) {
    const out = [];
    for (const pi of [this.active, 1 - this.active]) {
      const srcs = this.p[pi].field.slice();
      if (ev.type === 'DESTROYED' && ev.mon.owner === pi && !ev.mon.onField) srcs.push(ev.mon);
      for (const m of srcs) {
        const d = m.def.monster;
        // v2.8 継承: 相手に渡した(支配されている)自分の召喚体が戦闘で破壊されたとき、持ち主(=元の所有者)側で継承の効果が働く
        const legacy = !!(m.ctrl && d.legacy && ev.type === 'DESTROYED' && ev.mon === m);
        if (m.ctrl && !legacy) continue;   // v1.8: 支配中の召喚体の効果は働かない(ATKと攻撃だけ使える)
        const ow = legacy ? m.inst.owner : m.owner;
        const fn = d.on && d.on[ev.type];
        if (!fn || !fn(this, m, ev, ow)) continue;
        const P = this.p[ow];
        if (d.opt && P.optN[m.def.id] === this.turn) { this.logOn && this.L(`${m.def.name} の召喚時効果は、同名1ターン1度のため今ターンはもう発動しない`); continue; }
        const ctx = { player: ow, src: m.inst, mon: m, def: m.def, ev, link: null };
        if (d.target) { const l = d.target(this, ctx); if (!l.length) { if (d.limKey && this.limitUsed(ow, d.limKey) >= 1) this.logOn && this.L(`${m.def.name} の召喚時効果は、このターンもう使ったため発動しない`); continue; } ctx.target = this.pick(ow, d.hint, '対象を選択', l, { def: m.def, k: 'M' }); }
        if (d.opt) P.optN[m.def.id] = this.turn;
        out.push(this.mkLink('monster', ow, m.inst, d, ctx));
        this.logOn && this.L(`チェーン: ${m.def.name} のモンスター効果が誘発`);
      }
    }
    return out;
  }
  eligibleTraps(who, ev, chain) {
    const P = this.p[who], top = chain[chain.length - 1], res = [];
    if (P.trapLock === this.turn) return res;
    if (this.ownStatic(who, 'selfLock')) return res;   // 沈黙の巨像(仮)   // v3.9 強襲支援機: このターン、仕掛けを発動できない
    const key = { SUMMON: 'summon', ATTACK: 'attack', DESTROYED: 'destroyed' }[ev.type];
    for (const t of P.traps) {
      if (t.setTurn >= this.turn) continue;            // セットした次のターン以降のみ
      const e = t.inst.def.trap;
      const ctx = { player: who, src: t.inst, def: t.inst.def, ev, link: top || null };
      let ok = false;
      if (e.trig === 'activate') ok = !!top && top.owner !== who && !top.negated && e.cond(this, ctx);
      else if (e.trig === key) ok = e.cond(this, ctx);
      if (!ok) continue;
      if (e.target && !e.target(this, ctx).length) continue;
      if (e.can && !e.can(this, ctx)) continue;
      res.push(t);
    }
    return res;
  }
  activateTrap(who, t, ev, chain) {
    const e = t.inst.def.trap, inst = t.inst; const top = chain[chain.length - 1];
    const sc = this.p[who].traps.length;   // v2.3 伏魔迷城: 発動宣言時の伏せ枚数(発動する仕掛け自身を含む)。解決中に減っても、成立した条件はこの値で判断する
    this.detach(inst); inst.zone = 'limbo'; inst.lastUse = 'trap';
    const ctx = { player: who, src: inst, def: inst.def, ev, link: top || null, sc };
    if (e.target) ctx.target = this.pick(who, e.hint, '対象を選択', e.target(this, ctx), { def: inst.def, k: 'T' });
    chain.push(this.mkLink('trap', who, inst, e, ctx));
    this.st.trapAct[inst.id] = (this.st.trapAct[inst.id] || 0) + 1; this.bumpTrap(who, 'tAct'); this.stat('trapAct', who);
    this.seen[1 - who].add(inst.def.id); this.logOn && this.L(`チェーン: ${this.nm(who)} が罠「${inst.def.name}」を発動`);
    this.fx({ t: 'trapact', p: who, id: inst.id, tn: ctx.target ? ctx.target.def.name : null });
    this.queue.push({ type: 'TRAPACT', player: who, card: inst });
    const tax = this.ownStatic(1 - who, 'trapTax'); if (tax) { this.logOn && this.L('封印の番人: 罠発動税'); this.burn(who, tax); }
  }
  window(ev, chain) {
    if (ev.noTraps) return;
    let who = 1 - ev.player, passes = 0, guard = 0;
    if ([0, 1].some((q) => this.ctrlNames[q] !== 'HUMAN' && this.p[q].traps.length)) this.infoN++;   // 相手(CPU)の伏せ札がある間は、行動への反応(の有無)から情報が漏れるため取り消し不可にする
    while (passes < 2 && guard++ < 60 && chain.length < CFG.CHAIN_MAX) {
      const opts = this.eligibleTraps(who, ev, chain);
      if (!opts.length) { passes++; who = 1 - who; continue; }
      const options = opts.map((t) => ({ trap: t, label: t.inst.def.name })).concat([{ pass: true, label: '発動しない' }]);
      this.infoN++;   // 伏せ札に反応できる(=持っている)ことが判明するため、取り消せなくする
      const i = this.choose(who, { type: 'trap', options, ev, chain });
      if (i === opts.length) { passes++; who = 1 - who; continue; }
      this.activateTrap(who, opts[i], ev, chain);
      passes = 0; who = 1 - who;
    }
  }
  resolveChain(chain, ev) {
    if (chain.length > this.st.maxChain) this.st.maxChain = chain.length;
    if (chain.length > this.turnChainMax) this.turnChainMax = chain.length;
    if (chain.length > 1) this.logOn && this.L(`チェーン解決開始 (${chain.length}リンク, 後発から解決)`);
    for (let i = chain.length - 1; i >= 0; i--) {
      const l = chain[i];
      this.effCount++; if (this.effCount > CFG.EFFECT_LIMIT) { this.st.loop = true; this.end(-1, 'loop'); }
      if (l.negated) { this.fx({ t: 'negate', p: l.owner, id: l.src.id }); this.st.negated++; this.logOn && this.L(`  ${l.src.def.name} の効果は無効になった`); }
      else if (l.ctx.target && !this.targetValid(l.ctx.target)) { this.fx({ t: 'fizzle', p: l.owner, id: l.src.id }); this.st.fizzle++; this.logOn && this.L(`  ${l.src.def.name} の対象が消失し不発`); }
      else { const snap = l.kind === 'trap' ? this.p[l.owner].field.slice() : null; if (l.kind === 'monster') this.fx({ t: 'effect', p: l.owner, id: l.src.id, tn: l.ctx.target ? l.ctx.target.def.name : null }); this.logOn && this.L(`  解決: ${l.src.def.name} (${l.kind === 'monster' ? 'モンスター' : l.kind === 'magic' ? '魔法' : '罠'}効果)`); { const pt = this.trapCtx; if (l.kind === 'trap') this.trapCtx = l.owner; const ps = this.effSrc; this.effSrc = l.src && l.src.def ? l.src.def.id : null; try { l.eff.resolve(this, l.ctx); } finally { this.trapCtx = pt; this.effSrc = ps; } } if (snap) this.afterTrap(l.owner, snap); }
      if ((l.kind === 'magic' || l.kind === 'trap') && l.src.zone === 'limbo') this.move(l.src, 'grave');
    }
  }
  targetValid(t) { return t.inst ? t.onField : (t.zone === 'grave' || t.zone === 'deck'); }   // 山札のカードを対象にしたサーチ・リクルートも、解決時に山札にあれば有効
  runChain(ev, links) {
    const chain = links.slice();
    this.window(ev, chain);
    this.resolveChain(chain, ev);
  }
  /* v3.26 三幕劇場(作り直し): 役のカウンター。S=通常召喚(金) M=呪文(青) T=仕掛けとして伏せた(紫)。使うたびに1つたまり、上限なし・ターンをまたいで残る。
   * 金・青・紫を1つずつ(1セット)払うと、場の劇団員の【上演】を1回使える(stagePay)。灯数(stageLit)=カウンターが1つ以上ある色の数(0〜3)。 */
  stageAdd(p, k, n = 1) { const P = this.p[p]; const c = P.stg || (P.stg = { S: 0, M: 0, T: 0 }); c[k] += n; }
  stageMark(ev) {
    if (ev.type === 'SUMMON' && ev.how === 'normal') this.stageAdd(ev.player, 'S'); else if (ev.type === 'MAGIC') this.stageAdd(ev.player, 'M');
    return null;
  }
  stageCnt(p) { return this.p[p].stg || { S: 0, M: 0, T: 0 }; }
  stageSets(p) { const c = this.stageCnt(p); return Math.min(c.S, c.M, c.T); }
  stageLit(p) { const c = this.stageCnt(p); return (c.S > 0) + (c.M > 0) + (c.T > 0); }
  roleCount(p) { return this.stageLit(p); }
  stagePay(p) {
    if (this.stageSets(p) < 1) return false; const c = this.p[p].stg; c.S--; c.M--; c.T--;
    this.stat('finale', p); this.fx({ t: 'finale', p }); return true;
  }
  stageRelight(p) {   // 照明替え: いちばん多い色が3つ以上あれば、それを2つ消して、いちばん少ない色を1つ増やす
    const c = this.stageCnt(p), ks = ['S', 'M', 'T']; let hi = ks[0], lo = ks[0];
    for (const k of ks) { if (c[k] > c[hi]) hi = k; if (c[k] < c[lo]) lo = k; }
    if (c[hi] < 3 || hi === lo) return false; this.stageAdd(p, hi, -2); this.stageAdd(p, lo, 1);
    const nm = { S: '金', M: '青', T: '紫' }; this.logOn && this.L(`${this.nm(p)}：照明替え(${nm[hi]}2つ → ${nm[lo]}1つ)`); return true;
  }
  flush() {
    if (this.flushing) return;
    this.flushing = true;
    try {
      let n = 0;
      while (this.queue.length) {
        if (++n > CFG.QUEUE_MAX) { this.st.loop = true; this.end(-1, 'loop'); }
        const ev = this.queue.shift();
        this.stageMark(ev);   // 三幕劇場: 召喚(金)・呪文(青)のカウンター。仕掛け(紫)は伏せたときに setTrap / setFromDeck で数える
        this.runChain(ev, this.collectTriggers(ev));
      }
    } finally { this.flushing = false; }
  }

  /* ---------- ターン進行 ---------- */
  mainOptions(a) {
    const P = this.p[a], opts = [];
    for (const inst of uniqById(P.hand)) {
      if (inst.def.god) continue;   // 神竜は通常の召喚・呪文・仕掛けでは使えない(神降臨のみ)
      if (this.canSummon(a) && !(inst.def.post && inst.retTurn === this.turn) && (!inst.def.bsum || this.bsumCands(a, inst).length) && !(inst.def.sumCond && inst.def.sumCond(this, a))) opts.push({ act: 'summon', inst, label: inst.def.bsum ? `${inst.def.name}を召喚(${this.bsumName(inst)}を除外)` : `${inst.def.name}を召喚` });   // v3.21 漂流郵便局: 帰便したカードは同じターンに召喚し直せない
      if (this.magicUsable(a, inst) && (this.castN[a][inst.def.id] || 0) < 4) opts.push({ act: 'magic', inst, label: `${inst.def.name}を魔法として発動` });
    }
    for (const inst of P.extra.concat(P.hand.filter((i) => i.def.god))) { const k = this.fusionCheck(a, inst); const xx = inst.def.extra || inst.def.god; if (k.ok) opts.push({ act: 'fusion', inst, cands: k.cands, need: xx.n, label: xx.costLabel ? `${inst.def.name}を合成召喚(${xx.costLabel})` : xx.bsum ? `${inst.def.name}を召喚(${this.bsumName(inst)}を除外)` : `${inst.def.name}を${inst.def.god ? '神降臨' : '合成召喚'}(素材${xx.n}体${(xx.need || []).length ? '・' + xx.need.map((id) => this.defs[id].name).join('・') + '必須' : ''})` }); }
    for (const m of P.field) {   // v2.5 起動能力: 場にいる自分のモンスターの、自分ターンに1回の能力(養分を払うものがある)
      const ab = !m.ctrl && m.def.monster.ability; if (!ab || (m.abTurn === this.turn && !ab.multi)) continue; if (ab.cost && !this.hasNut(a, ab.cost)) continue; if (ab.can && !ab.can(this, m)) continue;
      opts.push({ act: 'ability', mon: m, cost: ab.cost || 0, label: `${m.def.name}の能力${ab.cost ? '(養分' + ab.cost + ')' : ''}: ${ab.label}` });
    }
    /* v3.19 墓地召喚(monster.graveSummon): 自分の墓地のこの札を、墓地の「ほかの札」n枚を除外して場に召喚する。準備フェイズだけ・チェーンに乗らない・1枚につき1ターン1回。除外する札は、墓地の古い順に自動で選ぶ */
    if (P.grave.length > 1 && this.canSummon(a) && !this.graveDenied(a)) for (const inst of uniqById(P.grave)) {
      const gs = inst.def.monster && inst.def.monster.graveSummon; if (!gs || this.limitUsed(a, 'gsum_' + inst.def.id) >= 1) continue;
      if (P.grave.length - 1 < gs.n) continue;
      opts.push({ act: 'gsummon', inst, n: gs.n, label: `${inst.def.name}を墓地から召喚(墓地${gs.n}枚を除外)` });
    }
    /* v3.39 墓地からの起動(monster.graveAct): 自分のターンに、墓地のこの札の効果を使う。同じ名前の札で1ターン1回 */
    if (!this.graveDenied(a)) for (const inst of uniqById(P.grave)) { const ga = inst.def.monster && inst.def.monster.graveAct; if (!ga || this.limitUsed(a, 'gact_' + inst.def.id) >= 1 || !ga.can(this, a, inst)) continue; opts.push({ act: 'gact', inst, label: ga.label }); }
    opts.push({ act: 'end', label: '準備フェイズ終了' }); return opts;
  }
  /* ---- エクストラデッキ: 合成召喚 ---- */
  fusionCands(p, inst) {
    const x = inst.def.extra || inst.def.god; if (!x || inst.zone !== (inst.def.god ? 'hand' : 'extra')) return [];   // 神竜(def.god)は手札から降臨する(三神竜)
    const el = this.p[p].field.filter((m) => (!x.theme || m.def.theme === x.theme || (x.eatMat && m.def.id === 'metoken')) && (x.maxAtk == null || m.def.atk <= x.maxAtk) && (!x.matFlag || !!m.def[x.matFlag]) && (x.minAtk == null || m.def.atk >= x.minAtk) && (!x.zeroMat || this.atk(m) === 0) && (!x.matFn || x.matFn(this, m)) && !(x.noReuse && m.def.extra) && (!m.ctrl || x.ctrlOk) && !(x.hs && m.def.id === 'hsandroid') && (!m.def.token || x.tokOk || (x.eatMat && m.def.id === 'metoken') || (x.nct && m.def.id === 'nctoken') || (x.zgt && m.def.id === 'zgtoken')) && (!x.tokOnly || m.def.token));   // eatMat: 星喰らいのエクストラは、生成体(記憶の残像)も素材にできる   // noReuse: 合成体は合成素材にできない(機竜)
    if (x.fh) { const c2 = {}; for (const m of el) c2[m.def.id] = (c2[m.def.id] || 0) + 1; return this.fhOk(c2) ? el.filter((m) => c2[m.def.id] >= 2) : []; }   // v3.21 フルハウス: 同名3体+別の同名2体
    if (!x.same) return el;   // 同名合成(x.same): 同じ名前が n 体以上いる名前の召喚だけが素材の候補
    const cnt = {}; for (const m of el) cnt[m.def.id] = (cnt[m.def.id] || 0) + 1; return el.filter((m) => cnt[m.def.id] >= x.n);
  }
  fhOk(cnt) { const ids = Object.keys(cnt); return ids.some((a) => cnt[a] >= 3 && ids.some((b) => b !== a && cnt[b] >= 2)); }
  /* v1.7: 合成できるか(素材の数・必須パーツ・1ターン1回)。理由つきで返す */
  fusionCheck(p, inst) {
    const x = inst.def.extra || inst.def.god; if (!x) return { ok: false, why: 'エクストラ札ではない' };
    if (x.promo) return { ok: false, why: 'ポーンが相手に直接攻撃してダメージを与えると、昇格して出る' };   // v2.4 クイーン
    if (this.p[p].summons >= this.summonCap(p)) return { ok: false, why: '今ターンはこれ以上召喚できない(相手の効果による召喚回数の上限)' };
    if (this.p[p].noSum === this.turn) return { ok: false, why: '今ターンは、これ以上召喚できない(終戦協定)' };
    if (this.p[p].exLock === this.turn) return { ok: false, why: '今ターンは、エクストラから召喚できない(終戦の大掃討)' };   // v3.9g 終わらぬ戦線: 大掃討を召喚したターン   // 素材を送ったあとに召喚できず、素材だけ失うのを防ぐ
    if (x.kg && x.perTurn) { const K = this.p[p].kgEvo; if (K && K.t === this.turn && K.n >= x.perTurn) return { ok: false, why: `今ターンの進化は${x.perTurn}回まで(機骸昇神)` }; }   // v3.9 機骸昇神: 1ターンの進化の回数に上限(素材の連鎖で1ターンにⅩまで駆け上がらない)
    if (x.condFn) { const why = x.condFn(this, p); if (why) return { ok: false, why }; }   // v3.12 月輪の輪廻: 月相と墓地の種類数の召喚条件
    if (x.bsum) { const cc = x.n ? this.fusionCands(p, inst) : []; if (cc.length < x.n) return { ok: false, why: `素材が足りない(${cc.length}/${x.n}体)` }; if (this.p[p].field.length - x.n + 1 > CFG.MAXMON) return { ok: false, why: '場がいっぱい' }; if (!this.bsumCands(p, inst).length) return { ok: false, why: `${this.bsumName(inst)}がない` }; return { ok: true, cands: cc }; }   // v3.28 贋作のエクストラ: 山札の同一人物カードを除外して召喚(素材なし)
    if (x.hsLast) {   // 五英の遺志 最後の継承者: 場の継承機1体＋墓地の五英雄5種(すべて除外して召喚)
      const dr = this.p[p].field.find((m) => m.def.id === 'hsandroid' && !m.ctrl); if (!dr) return { ok: false, why: '場に「無垢なる継承機」が必要' };
      const ids = new Set(this.p[p].grave.filter((i) => i.def.hs && i.def.extra).map((i) => i.def.id)), miss = (globalThis.W3.HS_HEROES || []).filter((h) => !ids.has(h));
      if (miss.length) return { ok: false, why: `墓地の五英の英雄が5種類必要(${5 - miss.length}/5種)` };
      return { ok: true, cands: [dr] };
    }
    const c = this.fusionCands(p, inst);
    if (x.maxHp != null && this.p[p].hp > x.maxHp) return { ok: false, why: `自分のHPが${x.maxHp}以下のときだけ召喚できる(いまは${this.p[p].hp})` };   // v3.21 終戦の大掃討: 追い込まれたときの切り札
    if (c.length < x.n) return { ok: false, why: x.fh ? '素材が足りない(同名3体＋別の同名2体が必要)' : `素材が足りない(${c.length}/${x.n}体)` };
    if (this.p[p].field.length - Math.min(x.n, c.length) + 1 > CFG.MAXMON) return { ok: false, why: '場がいっぱい' };
    if (x.payLP && !this.hasLP(p, x.payLP)) return { ok: false, why: `LPが足りない(払うLP${x.payLP}・今${this.p[p].hp})` };   // v2.2 AI: 電力を払う合成召喚
    if (x.grave && this.p[p].grave.length < x.grave) return { ok: false, why: `墓地が足りない(${this.p[p].grave.length}/${x.grave}枚)` };   // v2.2: 墓地枚数の召喚条件(素材を送る前の枚数)
    if (x.diffTheme && new Set(c.map((m) => m.def.theme || '-')).size < x.n) return { ok: false, why: `素材は、カテゴリ(テーマ)が異なるモンスターが${x.n}体必要(${new Set(c.map((m) => m.def.theme || '-')).size}/${x.n}種類)` };   // 継ぎ接ぎ: 異なるカテゴリ
    if (x.distinct && new Set(c.map((m) => m.def.id)).size < x.n) return { ok: false, why: `素材は、異なるカード名が${x.n}種類必要(${new Set(c.map((m) => m.def.id)).size}/${x.n}種類)` };   // v3.9 殲滅機竜
    if (x.deckZero && this.p[p].deck.length > 0) return { ok: false, why: `山札が0枚のときだけ召喚できる(今は${this.p[p].deck.length}枚)` };   // v3.9 殲滅機竜零
    if (x.handLow && !this.p[p].hand.some((i) => i.def.ann && !i.def.extra)) return { ok: false, why: '素材にする殲滅戦争の下級が手札にない' };
    if (x.needTok && !c.some((m) => m.def.token)) return { ok: false, why: '素材に、トークンが1体必要' };   // v3.9 ネクロマンシー: 冥府の葬送王(下級1体+トークン1体)
    if (x.needLow && !c.some((m) => !m.def.token)) return { ok: false, why: '素材に、死者の徴兵の下級が1体必要' };
    const pool = c.slice(), miss = []; for (const id of x.need || []) { const k = pool.findIndex((m) => m.def.id === id); if (k < 0) miss.push(id); else pool.splice(k, 1); }   // v3.16 同じ名前を複数必須にできる(Ｓ・Ｕ×3 など)
    if (miss.length) return { ok: false, why: `必須の素材がない: ${miss.map((id) => this.defs[id] ? this.defs[id].name : id).join('・')}` };
    return { ok: true, cands: c };
  }
  sendCost(m) {   // コストとして墓地へ送る(破壊ではないので破壊時の効果は発動しない)
    if (!m || !m.onField) return false;
    this.fx({ t: 'destroy', p: m.owner, slot: m.slot, id: m.def.id, reason: 'cost', atk: this.atk(m) });
    const inst = m.inst; this.detach(inst); if (inst.def.token) inst.zone = 'gone'; else { inst.zone = 'grave'; this.p[inst.owner].grave.push(inst); this.graveEnter(inst); }
    this.logOn && this.L(`${m.def.name} を素材として墓地へ`); return true;
  }
  matBonusText(def) { const b = def.monster && def.monster.matBonus; if (!b) return ''; return [b.atk ? `合成先ATK+${b.atk}` : '', b.guard ? `効果破壊耐性${b.guard}回` : '', b.salvage ? '合成後に機竜1枚を回収' : ''].filter(Boolean).join('・'); }
  fusionSummon(a, inst) {
    const chk = this.fusionCheck(a, inst); if (!chk.ok) return null; const x = inst.def.extra || inst.def.god, need = x.allMat ? chk.cands.length : x.n; let c = chk.cands;
    const mats = [];
    if (x.bsum && !this.bsumPay(a, inst)) return null;
    for (const id of x.need || []) { const m = c.find((y) => y.def.id === id); mats.push(m); c = c.filter((y) => y !== m); }   // 必須パーツは自動で素材に入れる
    if (x.needLow || x.needTok) for (const wantTok of [false, true]) {   // v3.9 ネクロマンシー: 下級1体とトークン1体を、それぞれ選ぶ(1体しかいなければ自動)
      if (wantTok ? !x.needTok : !x.needLow) continue; const pool = c.filter((y) => !!y.def.token === wantTok && !mats.includes(y)); if (!pool.length) continue;
      const m = pool.length === 1 ? pool[0] : pool[this.choose(a, { type: 'pick', hint: 'material', label: wantTok ? '素材にするトークンを選択' : '素材にする下級を選択', options: pool.map((y) => ({ item: y, label: y.def.name })) })]; mats.push(m); c = c.filter((y) => y !== m);
    }
    const rest = need - mats.length;
    if (x.fh) {   // v3.21 フルハウス: 3体の名前Aと2体の名前Bを選ぶ(1通りなら自動)
      const cn = {}; for (const y of c) cn[y.def.id] = (cn[y.def.id] || 0) + 1; const combos = [];
      for (const A of Object.keys(cn)) if (cn[A] >= 3) for (const B of Object.keys(cn)) if (B !== A && cn[B] >= 2) combos.push([A, B]);
      const k = combos.length === 1 ? 0 : this.choose(a, { type: 'pick', hint: 'pokerFH', label: 'フルハウスの素材を選択(3体＋2体)', options: combos.map(([A, B]) => ({ item: { A, B, def: { name: this.defs[A].name + '×3＋' + this.defs[B].name + '×2' } }, label: this.defs[A].name + '×3＋' + this.defs[B].name + '×2' })) });
      const [A, B] = combos[k]; mats.push(...c.filter((y) => y.def.id === A).slice(0, 3), ...c.filter((y) => y.def.id === B).slice(0, 2));
    } else if (x.same) { const ids = [...new Set(c.map((y) => y.def.id))]; let gid = ids[0]; if (ids.length > 1) { const u = ids.map((id) => c.find((y) => y.def.id === id)); const i = this.choose(a, { type: 'pick', hint: 'material', label: '素材にする同名の召喚体を選択', options: u.map((m) => ({ item: m, label: m.def.name })) }); gid = u[i].def.id; } mats.push(...c.filter((y) => y.def.id === gid).slice(0, rest)); }
    else if (x.diffTheme) { const th = (y) => y.def.theme || '-'; for (let k = 0; k < rest; k++) { c = c.filter((y) => !mats.some((q) => th(q) === th(y))); const names = new Set(c.map(th)); let m; if (names.size === 1 || c.length === 1) m = c[0]; else { const u = c.filter((y, i) => c.findIndex((z) => th(z) === th(y)) === i); const i = this.choose(a, { type: 'pick', hint: 'material', label: `素材を選択(${mats.length + 1}/${need})・異なるカテゴリ`, options: u.map((y) => ({ item: y, label: y.def.name })) }); m = u[i]; } mats.push(m); } }
    else if (x.distinct) { for (let k = 0; k < rest; k++) { c = c.filter((y) => !mats.some((q) => q.def.id === y.def.id)); const names = new Set(c.map((y) => y.def.id)); let m; if (names.size === 1 || c.length === 1) m = c[0]; else { const u = c.filter((y, i) => c.findIndex((z) => z.def.id === y.def.id) === i); const i = this.choose(a, { type: 'pick', hint: 'material', label: `素材を選択(${mats.length + 1}/${need})・異なるカード名`, options: u.map((y) => ({ item: y, label: y.def.name })) }); m = u[i]; } mats.push(m); } }
    else if (x.pair) { for (let k = 0; k < x.pair.length; k++) { const pool = c.filter((y) => x.pair[k].fn(this, y) && !mats.includes(y)); if (!pool.length) return null; const u = pool.filter((y, i) => pool.findIndex((z) => z.def.id === y.def.id) === i); const m = u.length === 1 ? u[0] : u[this.choose(a, { type: 'pick', hint: 'material', label: `素材を選択(${x.pair[k].label})`, options: u.map((y) => ({ item: y, label: y.def.name })) })]; mats.push(m); } }   // 2026-12-27 合作 ― 幕と稿: 組ごとに1体ずつ(三幕劇場のエクストラ1体＋書斎のエクストラ1体)
    else if (c.length === rest) mats.push(...c);   // 残りの候補が必要数ちょうどなら選択不要
    else for (let k = 0; k < rest; k++) { const i = this.choose(a, { type: 'pick', hint: 'material', label: `素材を選択(${mats.length + 1}/${need})`, options: c.map((m) => ({ item: m, label: m.def.name + (this.matBonusText(m.def) ? `〔${this.matBonusText(m.def)}〕` : '') })) }); const m = c[i]; mats.push(m); c = c.filter((y) => y !== m); }
    const matDefs = mats.map((m) => m.def), matInsts = mats.map((m) => m.inst);
    if (x.handLow) { const hl = this.p[a].hand.filter((i) => i.def.ann && !i.def.extra); const hi = hl.length === 1 ? 0 : this.choose(a, { type: 'pick', hint: 'discard', label: '素材にする手札の殲滅下級を選択', options: hl.map((i) => ({ item: i, label: i.def.name })) }); const hx = hl[hi]; if (hx) { this.move(hx, 'grave'); this.logOn && this.L(`${hx.def.name} を手札から素材として墓地へ`); } }   // v3.9 殲滅機竜零: 手札の下級1枚も素材
    if (x.hsLast) { for (const m of mats) this.banishMon(m); for (const h of globalThis.W3.HS_HEROES) { const hi = this.p[a].grave.find((i) => i.def.id === h); if (hi) this.banishInst(hi); } }   // 継承機も墓地の英雄5種も「除外」(墓地へは行かない)
    else for (const m of mats) this.sendCost(m);
    if (x.payFn) x.payFn(this, a);   // 2026-12-29 場以外で払う素材(頁を重ねる者: 墓地のAI下級2体を除外)
    if (x.payLP) this.payLP(a, x.payLP);
    this.use(inst.id, 0, a); inst.lastUse = 'monster'; this.st.fusion[a]++; (this.st.firstFus || (this.st.firstFus = [0, 0]))[a] = this.st.firstFus[a] || this.turn; if (x.once) this.p[a].fusedOnce = { t: this.turn };
    this.logOn && this.L(`${this.nm(a)}：${inst.def.name}を合成召喚(素材: ${mats.length ? mats.map((m) => m.def.name).join('・') : (x.costLabel || 'なし')})`);
    this.fx({ t: 'fusion', p: a, mats: mats.map((m) => ({ slot: m.slot, id: m.def.id })), id: inst.id, once: !!x.once, to: (() => { const u = new Set(this.p[a].field.map((y) => y.slot)); let k = 0; while (u.has(k)) k++; return k; })() });   // to: 召喚される枠(summonと同じ決め方)
    if (x.zeroMat) inst.zN = mats.length;   // v3.39 飛来するAI: 素材にしたATK0の数(ATK=数×100)
    const nm = this.summon(a, inst, 'special');
    if (nm) this.fx({ t: 'fusionAnn', p: a, id: inst.id, mats: matDefs.map((d) => d.id), god: !!inst.def.god });   // 合成召喚・神降臨の発表: 素材を送り、場に召喚された後に、画面の中央に出してタップで進める(そのあとに召喚時効果の表示)
    if (nm) this.applyMatBonus(a, nm, matDefs, matInsts);
    if (nm) nm.mats = matInsts;   // 2026-12-29 素材にした札の控え(瓶の中の小さな者たち: 【分解】で素材を戻す)
    if (nm && inst.def.rs) this.stat('rsx_' + inst.def.id, a);   // v3.9 終戦の抵抗軍: エクストラの合成召喚の測定
    if (nm) this.stat('fx_' + inst.def.id, a);   // 測定: エクストラの合成召喚の回数(全カード共通)
    if (nm && inst.def.nc) this.stat('ncx_' + inst.def.id, a);   // v3.9 ネクロマンシー: エクストラの合成召喚の測定
    if (nm && inst.def.me) this.stat('mex_' + inst.def.id, a);   // v3.9 星喰らい: エクストラの合成召喚の測定
    if (nm && inst.def.fd) this.stat('fdx_' + inst.def.id, a);   // v3.9 未来の前借り: エクストラの合成召喚の測定
    if (nm && x.lock) this.p[a].exLock = this.turn;
    if (nm && x.kg) { this.stat('kg' + x.lv, a); this.stat('kgEvo', a); const K = this.p[a].kgEvo; this.p[a].kgEvo = K && K.t === this.turn ? { t: K.t, n: K.n + 1 } : { t: this.turn, n: 1 }; }   // v3.9 測定: 各レベルへの進化回数
    return nm;
  }
  applyMatBonus(p, m, matDefs, matInsts) {   // v1.7 合成素材ボーナス: 各素材につき1回だけ(連鎖や誘発は起こさない直接処理なのでループしない)
    let atk = 0, guard = 0, salv = 0; for (const d of matDefs) { const b = d.monster.matBonus; if (!b) continue; atk += b.atk || 0; guard += b.guard || 0; salv += b.salvage ? 1 : 0; }
    if (atk) { this.addMod(m, atk, true); this.stat('matAtk', p, atk); }
    if (guard && m.onField) { const mx = m.def.extra.guardMax != null ? m.def.extra.guardMax : 2; const b = m.guard || 0; m.guard = Math.min(mx, b + guard); if (m.guard > b) { this.stat('matGuard', p); this.logOn && this.L(`${m.def.name} に効果破壊耐性(${m.guard}回)`); } }
    for (let k = 0; k < salv; k++) { const f = (i) => i.def.theme === m.def.theme && !i.def.extra && !matInsts.includes(i); const c = this.deckLikeGrave(p, f); if (!c.length) break; const t = this.pick(p, 'card', '回収する機竜を選択', c); if (this.salvageInst(p, t)) this.stat('matSalvage', p); }
  }
  deckLikeGrave(p, f) { return this.graveDenied(p) ? [] : uniqById(this.p[p].grave.filter(f)); }
  normalSummon(a, inst) { if (inst.def.bsum && !this.bsumPay(a, inst)) return null; this.use(inst.id, 0, a); inst.lastUse = 'monster'; return this.summon(a, inst, 'normal'); }
  activateMagic(p, inst) {
    const e = inst.def.magic, P = this.p[p];
    const ctx = { player: p, src: inst, def: inst.def, link: null };
    if (e.target) ctx.target = this.pick(p, e.hint, '対象を選択', e.target(this, ctx), { def: inst.def, k: 'S' });
    this.detach(inst); this.seen[1 - p].add(inst.def.id); inst.zone = 'limbo'; inst.lastUse = 'magic'; P.magics++; P.tl.magic++; this.use(inst.id, 1, p); if (P.magics === 2) this.stat('spell2', p); else if (P.magics === 3) this.stat('spell3', p);   // 測定用: 2枚目・3枚目の呪文に届いた回数
    this.fx({ t: 'magic', p, id: inst.id, tn: ctx.target ? ctx.target.def.name : null });
    this.logOn && this.L(`${this.nm(p)}：${inst.def.name}を魔法として発動`);
    const link = this.mkLink('magic', p, inst, e, ctx);
    this.queue.push({ type: 'MAGIC', player: p, card: inst, n: P.magics, field: P.field.map((m) => m.uid) });   // v1.5: 発動した時点の呪文回数と場の個体(解決で出てきた個体は含めない)
    { const gd = this.guardOf(1 - p, 'guardSpell'); if (gd && gd.f(this, gd.m, link, P.magics)) link.negated = true; }   // v2.7: 呪文解析の専門家
    this.runChain({ type: 'ACTIVATE', player: p, link }, [link]);
  }
  mainPhase(a) {
    this.castN = this.castN || [{}, {}]; this.castN[a] = {};
    const eff0 = this.effCount;
    for (let k = 0; k < 100; k++) {
      if (this.effCount - eff0 > CFG.TURN_EFFECT_LIMIT) { this.st.turnCut = (this.st.turnCut || 0) + 1; this.logOn && this.L('※ 1ターンの処理が多すぎるため、準備フェイズを強制終了した(ループ防止)'); break; }   // どんなループでも1ターンで止める安全弁
      const opts = this.mainOptions(a); if (opts.length === 1 && !this.confirmEnd[a]) break;
      const o = opts[this.choose(a, { type: 'prepare', options: opts })];
      if (o.act === 'end') break;
      if (o.act === 'summon') this.normalSummon(a, o.inst); else if (o.act === 'fusion') this.fusionSummon(a, o.inst); else if (o.act === 'ability') this.useAbility(a, o.mon); else if (o.act === 'gsummon') this.graveSummon(a, o.inst, o.n); else if (o.act === 'gact') { if (o.inst.zone === 'grave') { this.limitInc(a, 'gact_' + o.inst.def.id); o.inst.def.monster.graveAct.run(this, a, o.inst); } } else { this.castN[a][o.inst.def.id] = (this.castN[a][o.inst.def.id] || 0) + 1; this.activateMagic(a, o.inst); }   // 同じ札の呪文発動は1ターン4回まで(ループ停止)
      this.flush();
    }
  }
  /* v3.2 超越模倣: 模倣持ち(def.monster.mimic)が戦闘するとき、戦闘相手の現在ATK+10として計算する。条件: min=相手のATKがその値以上 / solo=相手の場の召喚体が1体だけ。支配中の召喚体は模倣できない。 */
  mimicAtk(m, other, isDef) { const d = m.def.monster.mimic; if (!d || m.ctrl) return null; const oa = this.atk(other); if (d.def === 'snap') return null; if (isDef && d.def === 'none') return null; if (isDef && d.def === 'tie') return oa; if (d.min != null && oa < d.min) return null; if (d.solo && this.p[other.owner].field.length !== 1) return null; return oa + 10; }
  /* 戦闘の計算に使うATKの予測 [攻撃側, 守備側](模倣を反映)。COMの判断が、実際の戦闘と同じ数字で行えるようにする */
  battleAtks(atk, tgt) { let a1 = this.atk(atk), a2 = this.atk(tgt); const m1 = this.mimicAtk(atk, tgt), m2 = this.mimicAtk(tgt, atk, true); if (m1 != null && m2 == null) a1 = m1; else if (m2 != null && m1 == null) a2 = m2; return [a1, a2]; }
  /* v3.10 死者の徴兵: 屍の使役者(def.ncGuard)は、同じ持ち主の場に死者の兵(nctoken)が1体でもいる間、攻撃の対象にならない(攻撃先の縛り)。
   * ダイレクトアタックは元から、相手の場が空のときだけなので、使役者本人への攻撃もトークンを倒すまでできない。効果の対象指定には働かない。 */
  ncShield(t) { return !!(t && t.def.ncGuard && !t.ctrl && this.p[t.owner].field.some((x) => x.def.id === 'nctoken' && !x.ctrl)); }
  annTargets(m) {   // 殲滅機竜: そのターンの攻撃対象を、最初の確認時に確定する
    const O = this.p[1 - m.owner]; if (!m.annT || m.annT.turn !== this.turn) m.annT = { turn: this.turn, ids: new Set(O.field.map((t) => t.uid)), hit: new Set(), direct: O.field.length === 0, hitDirect: false };
    return m.annT;
  }
  /* v3.14 下界の王: 自分(の墓地)に塔のカードがないと攻撃できない。AIの打点見積もりとも共有する(v3.15レビュー) */
  graveThemeOk(a, m) { const ok = m.def.monster.atkOk; if (ok && !m.ctrl && !ok(this, m)) return false; const th = m.def.monster.needGraveTheme; return !th || !!m.ctrl || this.p[a].grave.some((i) => i.def.theme === th); }
  /* v3.32 バーサーカー・ソウル【狂乱】: 手札に狂乱の召喚体があれば、自分の準備フェイズの始めに(1ターン1体)自動で場に出る。ATKの高いものを優先。場が埋まっていれば手札に残る */
  rageSummon(a) {
    const P = this.p[a]; if (P.rageSumT === this.turn) return;
    const c = P.hand.filter((i) => i.def.monster && i.def.monster.rage && !i.def.extra); if (!c.length || !this.canSummon(a)) return;
    c.sort((x, y) => (y.def.atk || 0) - (x.def.atk || 0)); P.rageSumT = this.turn;
    const m = this.summon(a, c[0], 'normal'); if (!m) return; this.stat('rageSum', a); this.logOn && this.L(`  【狂乱】${m.def.name} が手札から勝手に飛び出した`); this.flush();
  }
  attackOptions(a) {
    const P = this.p[a], O = this.p[1 - a], opts = [];
    const solo = P.field.some((x) => !x.ctrl && x.def.monster.soloOath);   // v2.9 水銀の覇竜: 単騎の誓約(エースがいる間、他の召喚体は攻撃できない。エースの攻撃は1ターンに1体まで)
    const maxO = O.field.reduce((q, t) => Math.max(q, this.atk(t)), 0), minO = O.field.reduce((q, t) => Math.min(q, this.atk(t)), 1e9);   // v3.0 黄金の覇竜: 弱者への執着(huntLow)
    const taunt = O.field.filter((t) => t.def.monster.taunt && !t.ctrl);   // v3.32 防疫の大盾: いる間、相手の攻撃対象は盾にしぼられる
    for (const m of P.field) {
      if (m.attacked || m.frozenUntil === this.turn) continue;
      if (m.def.monster.unsteady && !m.ctrl && m.summonTurn === this.turn) continue;   // v3.26 贋作の「定まらぬ形」: 召喚したターンは攻撃できない
      if (!this.graveThemeOk(a, m)) continue;   // v3.14 下界の王: 自分の墓地に塔のカードがないと攻撃できない
      if (m.def.monster.atkSac && !m.ctrl && !this.atkSacList(a, m).length) continue;   // v3.16 星喰らいの縺ｮ縺: 攻撃のたびに、ほかの自分の召喚体1体を破壊する(壊せる体がいないと攻撃できない)
      if (m.def.monster.annAll && !m.ctrl) {   // v3.9 殲滅命令: 攻撃フェイズ最初に確定した敵の全てに、1回ずつ攻撃する(まだ攻撃していない敵だけ)。相手の場に敵がいなければ直接攻撃1回
        const T = this.annTargets(m); const O2 = O.field;
        if (m.def.monster.annDirect) { const pend = O2.filter((t) => T.ids.has(t.uid) && !T.hit.has(t.uid)); if (pend.length) for (const t of pend) opts.push({ act: 'attack', attacker: m, target: t, label: `${m.def.name}で${t.def.name}を攻撃(殲滅命令)` }); else if (!T.hitDirect) opts.push({ act: 'attack', attacker: m, target: null, label: `${m.def.name}でダイレクトアタック(殲滅命令の締め)` }); continue; }   // v3.9 殲滅機竜零: 全員に攻撃したあと、直接攻撃もできる
        if (!T.direct && !O2.length) continue; if (T.direct) { if (!T.hitDirect && !O2.length) opts.push({ act: 'attack', attacker: m, target: null, label: `${m.def.name}でダイレクトアタック` }); continue; }
        for (const t of O2) if (T.ids.has(t.uid) && !T.hit.has(t.uid) && !this.ncShield(t)) opts.push({ act: 'attack', attacker: m, target: t, label: `${m.def.name}で${t.def.name}を攻撃(殲滅命令)` }); continue; }
      if (solo && (m.ctrl || !m.def.monster.soloOath || (P.aceT === this.turn && m.exOnly !== this.turn))) continue;
      if (m.def.monster.directAtk && !m.ctrl) { opts.push({ act: 'attack', attacker: m, target: null, label: `${m.def.name}でダイレクトアタック` }); continue; }   // 水銀の巡礼者: 相手の場に召喚体がいても、必ず直接攻撃になる(攻撃宣言時の仕掛けは通常どおり受ける)
      if (!O.field.length && m.exOnly !== this.turn) opts.push({ act: 'attack', attacker: m, target: null, label: `${m.def.name}でダイレクトアタック` });
      else for (const t of O.field) if (!this.ncShield(t) && (!taunt.length || m.ctrl || t.def.monster.taunt) && (!m.def.monster.hunt || m.ctrl || this.atk(t) === maxO) && (!m.def.monster.huntLow || m.ctrl || this.atk(t) === minO) && (!m.ctrl || m.ctrl.perm || this.atk(m) > this.atk(t))) opts.push(   // 支配中の召喚体は、確実に倒せる相手にしか攻撃できない(殴らせて持ち主の墓地へ送る使い方を防ぐ)
        { act: 'attack', attacker: m, target: t, label: `${m.def.name}で${t.def.name}を攻撃` });
      if (O.field.length && m.exOnly !== this.turn && this.lowDirect(m)) opts.push({ act: 'attack', attacker: m, target: null, label: `${m.def.name}でダイレクトアタック(抜け道)` });   // 2026-12-28 抜け道の案内人(仮): 元々のATK100以下は、相手に召喚体がいても直接攻撃を選べる
    }
    if (this.p[a].rageFree !== this.turn && opts.some((o) => o.attacker && o.attacker.def.monster.rage && !o.attacker.ctrl)) return opts;   // v3.32 【狂乱】: 攻撃できる狂乱の召喚体が残っているあいだは、攻撃フェイズを終えられない(強制)
    if (opts.some((o) => o.attacker && o.attacker.def.monster.annAll && !o.attacker.ctrl)) return opts;   // 殲滅命令: 攻撃できる敵が残っているあいだは、攻撃フェイズを終えられない(強制)
    opts.push({ act: 'end', label: '攻撃フェイズ終了' }); return opts;
  }
  battlePhase(a) {
    for (let k = 0; k < 40; k++) {
      const opts = this.attackOptions(a); if (opts.length === 1 && opts[0].act === 'end' && !this.confirmEnd[a]) break;   // 「終了」だけのときは自動で終える。殲滅命令の強制攻撃が1つ残っているときは、攻撃する
      const o = opts[this.choose(a, { type: 'attack', options: opts })];
      if (o.act === 'end') break;
      this.attack(a, o.attacker, o.target);
    }
  }
  /* ---------- v3.24 巨星の最期: 爆装(相手の召喚体に付く目印。場を離れれば、その召喚体のオブジェクトごと消える) ---------- */
  /* ---- v3.25 免疫の記憶(イミューン・メモリー): 抗体=プレイヤーごとに1つ。自分の免疫下級が相手の召喚体との戦闘で破壊されたとき、戦闘相手のテーマ(カテゴリ)を覚える。 ---- */
  imCat(m) { const t = m && m.def && m.def.theme; return t && !IM_NOCAT.has(t) ? t : null; }   // 汎用・基本・無テーマは、カテゴリとして扱わない(解析できない)
  imAb(p) { return this.p[p].ab || null; }
  imMatch(m, other) { if (!m || !other || m.ctrl) return false; const ab = this.p[m.owner].ab; return !!ab && this.imCat(other) === ab; }   // 抗体が、戦闘相手のカテゴリと一致しているか(支配されている札は働かない)
  imBonus(m, other) { const d = m.def.monster; return d.imAtk && this.imMatch(m, other) ? d.imAtk : 0; }
  imLearn(victim, killer) {   // 戦闘で破壊された免疫下級が、戦闘相手のカテゴリを抗体として記憶する(効果破壊・自壊・除外では呼ばれない)
    if (!victim || !killer || victim.ctrl || !victim.def.im || victim.def.extra || victim.owner === killer.owner) return false;
    const c = this.imCat(killer); const P = this.p[victim.owner]; if (!c) { this.stat('imNoCat', victim.owner); return false; }
    const old = P.ab; P.ab = c; this.stat('imLearn', victim.owner); if (old && old !== c) this.stat('imSwap', victim.owner);
    this.fx({ t: 'ab', p: victim.owner, ab: c }); this.logOn && this.L(`  ${this.nm(victim.owner)}：${victim.def.name} の犠牲から「${c}」を解析 → 抗体を記憶${old && old !== c ? `(以前の「${old}」は上書き)` : ''}`); return true;
  }
  imAfter(a, b) {   // 戦闘のあと、場に残っている免疫の札が抗体一致の相手と戦っていれば働く効果(再生する残滓)
    for (const [m, o] of [[a, b], [b, a]]) { const f = m && m.onField && !m.ctrl && m.def.monster.imAfter; if (!f || !this.imMatch(m, o)) continue; const key = 'imA_' + m.def.id; if (this.limitUsed(m.owner, key) >= 1) continue; this.limitInc(m.owner, key); f(this, m, o); }
  }
  bombMark(p, m) { if (!m || !m.onField || m.owner === p || m.bomb || this.immune(m)) return false; m.bomb = true; this.stat('sbMark', p); this.fx({ t: 'bomb', p: m.owner, slot: m.slot, id: m.def.id }); this.logOn && this.L(`  ${m.def.name} に爆装を施した`); return true; }
  bombStrike(a, atk, tgt) { this.stat('sbStrike', a); this.logOn && this.L(`  一撃目: ${atk.def.name} は ${tgt.def.name} に爆弾を刻んで自壊する`); this.bombMark(a, tgt); this.destroy(atk, 'self'); }
  bombBlast(p, m) {   // 二撃目: 効果破壊に成功したときだけ、その召喚体の「元々のATK」の効果ダメージ(破壊に失敗/耐性で防がれたら、ダメージなし・爆装も残る)
    if (!m || !m.onField || !m.bomb) return 0; const own = m.owner, base = m.def.atk || 0; let bonus = 0; for (const x of this.p[p].field) if (!x.ctrl && x.def.monster.blastBonus) bonus += x.def.monster.blastBonus;
    if (!this.destroy(m, 'effect')) return 0; this.stat('sbBlast', p); const dmg = this.burn(own, base + bonus); this.stat('sbDmg', p, dmg); this.logOn && this.L(`  二撃目: 起爆(元々のATK${base}${bonus ? '+' + bonus : ''})`); return dmg;
  }
  atkSacList(a, m) { return this.p[a].field.filter((x) => x !== m && !x.ctrl && !this.immune(x)); }
  attack(a, atk, tgt) {
    if (atk.def.monster.atkSac && !atk.ctrl) { const l = this.atkSacList(a, atk); if (!l.length) return; const t = l.length === 1 ? l[0] : this.pick(a, 'sacrifice', '攻撃の代償に破壊する自分の召喚体を選択', l, null); if (!t || !this.destroy(t, 'effect')) return; this.stat('atkSac', a); if (atk.def.monster.onSac) atk.def.monster.onSac(this, atk, t); this.logOn && this.L(`${this.nm(a)}：${atk.def.name}の攻撃の代償に ${t.def.name} を破壊`); }
    const hp0 = this.p[1 - a].hp;
    try { this._attack(a, atk, tgt); }
    finally { if (atk.inFirst && atk.def.theme === '閃') this.stat('ikDmg', a, Math.max(0, hp0 - this.p[1 - a].hp)); atk.inFirst = false; for (const P of this.p) for (const m of P.field) if (m.bmod) m.bmod = 0; atk.bmod = 0; if (tgt) tgt.bmod = 0; }   // v1.8: 「その戦闘中のみ」の増減を戻す
  }
  _attack(a, atk, tgt) {
    const O = this.p[1 - a]; let friendly = false;
    if (atk.def.monster.soloOath && !atk.ctrl) this.p[a].aceT = this.turn;
    const PA = this.p[a], firstAtk = !atk.ctrl && !(PA.atkDecl > 0); PA.atkDecl = (PA.atkDecl || 0) + 1;   // v3.9 そのターンの1回目の攻撃宣言か(止められた攻撃も1回目に数える)
    if (firstAtk) { atk.inFirst = true; this.stat('firstAtk', a); if (atk.def.theme === '閃') this.stat('ikAtk', a); }
    atk.attackN = (atk.attackN || 0) + 1; const dbl = !!atk.def.monster.double && !atk.ctrl;   // 支配中の召喚体は、2回攻撃などの効果が働かない
    atk.attacked = !dbl || atk.attackN >= 2;
    if (atk.def.monster.annAll && !atk.ctrl) { const T = this.annTargets(atk); if (tgt) T.hit.add(tgt.uid); else T.hitDirect = true; this.stat('annAtk', a); atk.attacked = atk.def.monster.annDirect ? (T.hitDirect && this.p[1 - a].field.every((t) => !T.ids.has(t.uid) || T.hit.has(t.uid))) : T.direct ? T.hitDirect : this.p[1 - a].field.every((t) => !T.ids.has(t.uid) || T.hit.has(t.uid)); }   // 無効にされた攻撃も、その敵への攻撃権は使用済み   // v1.7: 2回攻撃できる札は、2回目の攻撃で初めて攻撃済みになる
    const halve = (x) => (dbl && atk.attackN === 2 ? Math.floor(x / 2) : x);   // 2回目の戦闘で与えるダメージは半分
    this.lastAct[a] = atk.def.id;
    this.fx({ t: 'attack', p: a, aid: atk.def.id, as: atk.slot, au: atk.uid, tu: tgt ? tgt.uid : null, ts: tgt ? tgt.slot : null, tp: 1 - a });
    const ev = { type: 'ATTACK', player: a, attacker: atk, target: tgt, negated: false, noTraps: !!(!atk.ctrl && atk.def.monster.static && (atk.def.monster.static.noTrapOnAttack || (atk.def.monster.static.noTrapFirst && firstAtk))) };
    this.logOn && this.L(`${this.nm(a)}：${atk.def.name}(ATK${this.atk(atk)}) が${tgt ? tgt.def.name + 'を' : 'ダイレクト'}攻撃`);
    this.runChain(ev, this.collectTriggers(ev));
    this.flush();
    if (atk.def.monster.trapImmune && !atk.ctrl) { ev.negated = false; ev.redirect = null; }   // 殲滅機竜: 相手の仕掛けで、攻撃を無効にされたり、対象を変えられたりしない
    if (ev.negated || !atk.onField || atk.owner !== a) { if (ev.negated && firstAtk && atk.def.theme === '閃') this.stat('ikNeg', a); this.logOn && this.L('  攻撃は無効/中断された'); return; }
    if (ev.redirect && ev.redirect.onField && ev.redirect.owner === atk.owner && ev.redirect !== atk) { tgt = ev.redirect; friendly = true; this.logOn && this.L(`  攻撃対象が ${tgt.def.name} に変えられた(同士討ち・プレイヤーへのダメージなし)`); }
    if (tgt && !tgt.onField) { this.logOn && this.L('  攻撃対象が消失し攻撃は中断'); return; }
    if (!tgt && O.field.length && !((atk.def.monster.annDirect || atk.def.monster.directAtk) && !atk.ctrl) && !this.lowDirect(atk)) { this.logOn && this.L('  相手の場が変化し攻撃は中断'); return; }   // 殲滅機竜零: 全員に攻撃したあとの直接攻撃は、敵が残っていても成立する
    if (tgt && atk.def.monster.bombStrike && !atk.ctrl && !tgt.bomb && !this.immune(tgt)) { this.bombStrike(a, atk, tgt); this.flush(); return; }   // v3.24 巨星の最期: 一撃目=戦闘の代わりに爆装を施して自壊する(戦闘ダメージ・戦闘破壊なし)
    if (firstAtk && atk.def.monster.onFirst) atk.def.monster.onFirst(this, atk, tgt);   // v3.9 最初の攻撃の戦闘の直前の効果(心眼の剣士)
    const sk = atk.def.monster.statKey; if (sk && atk.def.monster.selfBonus && atk.def.monster.selfBonus(this, atk) > 0) this.stat(sk, a);   // 測定用: 動的ATKが上がった状態での攻撃(ダイレクト含む)
    if (!tgt) { if (atk.ctrl) this.stat('ctlDmg', a, halve(this.atk(atk))); const dealt = this.damage(1 - a, this.directCut(1 - a, halve(this.atk(atk)))); if (dealt > 0 && atk.def.pawn) this.promote(a, atk); return; }
    let a1 = this.atk(atk), a2 = this.atk(tgt);
    { const m1 = this.mimicAtk(atk, tgt), m2 = this.mimicAtk(tgt, atk, true);   // v3.2 神を超える写身: 戦闘の計算だけ、相手の現在ATK+10になる(永続の強化ではない。戦闘が終われば元のATK)
      if (m1 != null && m2 == null) { a1 = m1; this.fx({ t: 'mimic', uid: atk.uid, v: a1, p: atk.owner, slot: atk.slot }); this.stat('mimic', a); this.stat('mimicTgt', a, a2); this.logOn && this.L(`  超越模倣: ${atk.def.name} のATKが ${a1} になる`); }
      else if (m2 != null && m1 == null) { a2 = m2; this.fx({ t: 'mimic', uid: tgt.uid, v: a2, p: tgt.owner, slot: tgt.slot }); this.stat('mimic', 1 - a); this.stat('mimicTgt', 1 - a, a1); this.logOn && this.L(`  超越模倣: ${tgt.def.name} のATKが ${a2} になる`); } }
    { const i1 = this.imBonus(atk, tgt), i2 = this.imBonus(tgt, atk); if (i1) { a1 += i1; this.stat('imBonus', a); this.logOn && this.L(`  抗体一致: ${atk.def.name} のATK+${i1}`); } if (i2) { a2 += i2; this.stat('imBonus', 1 - a); this.logOn && this.L(`  抗体一致: ${tgt.def.name} のATK+${i2}`); } }   // v3.25 免疫の記憶: 抗体一致の相手との戦闘だけ、ATKが上がる
    this.logOn && this.L(`  戦闘: ${a1} vs ${a2}`);
    this._bTgt = friendly ? null : tgt;   // 監査役の解析: 戦闘で破壊された側の仕掛けが「戦った相手」を知るため(DESTROYED の vs。攻守どちらで倒されても入る)
    this._bAtk = friendly ? null : atk;   // 水銀の返し波: 戦闘で破壊された側の仕掛けが「攻撃してきた召喚体」を知るため(DESTROYED の by)
    const imQ = [];   // v3.25 免疫の記憶: 解析は、その戦闘のダメージ計算が終わってから(同じ戦闘のダメージには抗体の効果を使わない)
    if (a1 > a2) { const killed = this.destroy(tgt, 'battle'); if (killed && !friendly) { this.battleKill(atk, tgt); imQ.push([tgt, atk]); } if (killed) this.battleGrow(atk); if (killed && !friendly && !atk.ctrl && atk.onField && atk.def.monster.sweep) atk.def.monster.sweep(this, atk); if (killed && !friendly && !atk.ctrl && atk.onField && atk.def.monster.afterKill) atk.def.monster.afterKill(this, atk); if (!friendly) { if (atk.ctrl) { this.stat('ctlDmg', a, halve(a1 - a2)); if (killed) this.stat('ctlKill', a); } this.bdamage(1 - a, this.directCut(1 - a, (!atk.ctrl && atk.def.bHalfDmg ? Math.floor(halve(a1 - a2) / 2) : halve(a1 - a2))), atk, tgt); } }   // v3.9k 水銀竜: 召喚体との戦闘で相手に与えるダメージは半分(ダイレクトアタックは満額)
    else if (a1 < a2) { if (this.destroy(atk, 'battle')) { if (!friendly) { this.battleKill(tgt, atk); imQ.push([atk, tgt]); } this.battleGrow(tgt); } if (!friendly) this.bdamage(a, a2 - a1, atk, tgt); }
    else { const k1 = this.destroy(tgt, 'battle'); const k2 = this.destroy(atk, 'battle'); if (!friendly) { if (k1) { this.battleKill(atk, tgt); imQ.push([tgt, atk]); } if (k2) { this.battleKill(tgt, atk); imQ.push([atk, tgt]); } } }
    for (const [v, k] of imQ) this.imLearn(v, k);
    if (!friendly && tgt) this.imAfter(atk, tgt);   // v3.25 戦闘のあと、場に残った免疫の札の効果
    this.flush();
  }
  /* ---------- v2.0 電力(AIデッキ専用の資源) ---------- */
  shieldCut(p, amt) {   // 防壁: 電力1を払って、受けるダメージを半分(切り上げ)にする。防壁持ちの合計回数/ターンまで
    const P = this.p[p]; if (!P.aiDeck || !this.hasLP(p, 50) || amt < 300) return amt;
    let cap = CFG.SHIELD_BASE || 0; for (const m of P.field) { const s = m.def.monster.shield; if (s && !m.ctrl) cap += s.cap; } if (!cap) return amt;   // 電力デッキの基本防壁(SHIELD_BASE回/ターン) + 防壁持ちの札
    const sh = (P.shd && P.shd.t === this.turn) ? P.shd : (P.shd = { t: this.turn, n: 0 }); if (sh.n >= cap) return amt;
    sh.n++; this.payLP(p, 50); const r = Math.ceil(amt / 2); this.stat('shield', p); this.stat('shieldCut', p, amt - r); this.logOn && this.L(`${this.nm(p)}：防壁(ダメージ ${amt}→${r})`); return r;
  }
  hasLP(p, n) { return this.p[p].hp > n; }   // v3.23 AI: 電力の代わりにLPを払う(払って残るLPが1以上のときだけ)
  payLP(p, n) { if (!this.hasLP(p, n)) return false; this.loseHp(p, n); this.stat('lpPay', p, n); return true; }
  hasPower(p, n) { const v = this.p[p].power; return v != null && v >= n; }
  payPower(p, n) { const P = this.p[p]; if (P.power == null || P.power < n) return false; P.power -= n; this.fx({ t: 'power', p, amt: -n, now: P.power }); this.stat('powUse', p, n); this.logOn && this.L(`${this.nm(p)}：電力-${n}(残り${P.power})`); return true; }
  gainPower(p, n) { const P = this.p[p]; if (P.power == null || n <= 0) return 0; const b = P.power; P.power = Math.min(CFG.POWER, P.power + n); const d = P.power - b; if (d) { this.fx({ t: 'power', p, amt: d, now: P.power, turn: this.active === p && this.phase === 'draw' }); this.stat('powGain', p, d); this.logOn && this.L(`${this.nm(p)}：電力+${d}(残り${P.power})`); } return d; }
  milled(p, n) { let k = 0; for (let i = 0; i < n; i++) { const c = this.p[p].deck[0]; if (!c) break; this.move(c, 'grave'); k++; } if (k) { this.infoN++; this.stat('selfMill', p, k); this.logOn && this.L(`${this.nm(p)}：山札の上から${k}枚を墓地へ送った`); } return k; }   // 自分の山札を削る(AIデッキの代償)
  /* ---------- v1.8 傀儡支配: 一時支配 / 同士討ち ---------- */
  ctrlMon(p) { return this.p[p].field.find((m) => m.ctrl) || null; }   // p が今支配している相手の召喚(同時に1体まで)
  canControl(p, m, minAtk) {
    if (!m || !m.onField || m.owner !== 1 - p || m.ctrl || m.def.token || m.def.noCtrl) return false;
    if (this.ctrlMon(p) || this.p[p].field.length >= CFG.MAXMON) return false;
    if (this.atk(m) < minAtk || this.immune(m)) return false;
    return true;
  }
  /* 相手の召喚体を、今ターンの終わりまで自分の場で使う。持ち主は変わらない(破壊されたら持ち主の墓地へ)。耐性(guard)があれば1回分が消えて失敗 */
  control(p, m, o) {
    o = o || {};
    if (!this.canControl(p, m, o.minAtk || 0)) return false;
    if (m.guard > 0) { m.guard--; this.stat('guardUsed', m.owner); this.fx({ t: 'guard', p: m.owner, slot: m.slot, id: m.def.id }); this.stat('ctrlResist', p); this.logOn && this.L(`${m.def.name} は耐性で支配を免れた(残り${m.guard}回)`); return false; }
    const from = m.owner, O = this.p[from], P = this.p[p];
    this.fx({ t: 'control', p, from, slot: m.slot, id: m.def.id });
    O.field.splice(O.field.indexOf(m), 1); const used = new Set(P.field.map((x) => x.slot)); let slot = 0; while (used.has(slot)) slot++;
    m.slot = slot; m.owner = p; m.ctrl = { from, noAtk: !!o.noAtk, turn: this.turn, perm: !!o.perm }; m.attackN = 0; m.attacked = !!o.noAtk; P.field.push(m);
    this.stat('ctrl', p); this.stat('ctrlAtk', p, this.atk(m)); this.logOn && this.L(`${this.nm(p)}：${m.def.name}(ATK${this.atk(m)})を支配${o.noAtk ? '(攻撃不可)' : ''}`);
    return true;
  }
  /* v2.8 呪契の継承商団: 強制交換。自分(p)の召喚 mine と相手の召喚 theirs の操作権を入れ替える(永続・所有権は変わらない)。
   * 交換した2体は合成・神降臨の素材にならず(ctrl)、持ち主の墓地へ行く。場の枚数は変わらないので5体上限には影響されない。
   * 相手の召喚体が効果耐性(immune)・効果破壊耐性(guard)を持つときは失敗(guardは1回消える)。交換直後の攻撃は env EXATK=0 で禁止できる(既定: 攻撃できる) */
  exchange(p, mine, theirs) {
    if (!mine || !theirs || !mine.onField || !theirs.onField || mine.owner !== p || theirs.owner !== 1 - p || mine.ctrl || theirs.ctrl || mine.def.token || theirs.def.token || mine.def.noCtrl || theirs.def.noCtrl) return false;
    if (this.immune(theirs)) return false;
    if (theirs.guard > 0) { theirs.guard--; this.stat('guardUsed', theirs.owner); this.fx({ t: 'guard', p: theirs.owner, slot: theirs.slot, id: theirs.def.id }); this.stat('exResist', p); this.logOn && this.L(`${theirs.def.name} は耐性で交換を免れた(残り${theirs.guard}回)`); return false; }
    const P = this.p[p], O = this.p[1 - p];
    const sm = mine.slot, st = theirs.slot;
    P.field.splice(P.field.indexOf(mine), 1); O.field.splice(O.field.indexOf(theirs), 1);
    mine.slot = st; theirs.slot = sm; mine.owner = 1 - p; theirs.owner = p;
    mine.ctrl = { from: p, noAtk: false, turn: this.turn, perm: true, swap: true }; theirs.ctrl = { from: 1 - p, noAtk: false, turn: this.turn, perm: true, swap: true };
    const atkOk = !(typeof process !== 'undefined' && process.env && process.env.EXATK === '0');
    mine.attackN = 0; theirs.attackN = 0; mine.attacked = true; theirs.attacked = !atkOk;
    O.field.push(mine); P.field.push(theirs);
    this.fx({ t: 'control', p, from: 1 - p, slot: theirs.slot, id: theirs.def.id });
    this.stat('exchange', p); this.stat('exchangeAtk', p, this.atk(theirs)); this.stat('exchangeGive', p, this.atk(mine));
    this.logOn && this.L(`${this.nm(p)}：強制交換 ${mine.def.name}(ATK${this.atk(mine)}) ⇄ ${theirs.def.name}(ATK${this.atk(theirs)})`);
    return true;
  }
  releaseCtrl(p) {   // 自分のターンの終わり: 支配していた召喚体を持ち主へ返す。持ち主の場が満杯なら持ち主の手札へ戻る(永久除去にはしない)
    const P = this.p[p];
    for (const m of P.field.slice()) {
      if (!m.ctrl || m.ctrl.perm) continue; const from = m.ctrl.from, O = this.p[from]; delete m.ctrl;   // perm(永続奪取)は返さない
      P.field.splice(P.field.indexOf(m), 1);
      if (O.field.length < CFG.MAXMON) { const used = new Set(O.field.map((x) => x.slot)); let slot = 0; while (used.has(slot)) slot++; m.slot = slot; m.owner = from; m.attacked = true; O.field.push(m); this.stat('ctrlBack', p); this.fx({ t: 'release', p: from, slot, id: m.def.id }); this.logOn && this.L(`${m.def.name} は持ち主(${this.nm(from)})の場に戻った`); }
      else { m.onField = false; m.inst.zone = 'hand'; m.owner = from; O.hand.push(m.inst); this.stat('ctrlBounce', p); this.logOn && this.L(`${m.def.name} は持ち主の場が満杯のため手札に戻った`); }
    }
  }
  /* ---------- v2.5 捕食庭園(養分) ---------- */
  hasNut(p, n) { const v = this.p[p].nut; return v != null && v >= n; }
  gainNut(p, n) {   // 養分を得る(上限6。あふれた分は捨てる)
    const P = this.p[p]; if (P.nut == null || n <= 0) return 0;
    const cap = CFG.NUT_TURN_CAP; if (cap && this.limitUsed(p, 'nutg') >= cap) { this.stat('nutCapped', p, n); return 0; }
    const b = P.nut; P.nut = Math.min(CFG.NUT_MAX, P.nut + n); const d = P.nut - b; for (let k = 0; k < d; k++) this.limitInc(p, 'nutg');
    this.stat('nutGain', p, d); if (n > d) this.stat('nutOver', p, n - d); if (P.nut >= CFG.NUT_MAX) this.stat('nutFull', p);
    if (d) { this.fx({ t: 'nut', p, amt: d, now: P.nut }); this.logOn && this.L(`${this.nm(p)}：養分+${d} (${P.nut}/${CFG.NUT_MAX})`); } return d;
  }
  payNut(p, n) { if (!this.hasNut(p, n)) return false; const P = this.p[p]; P.nut -= n; this.stat('nutSpend', p, n); this.fx({ t: 'nut', p, amt: -n, now: P.nut }); this.logOn && this.L(`${this.nm(p)}：養分${n}を消費 (${P.nut}/${CFG.NUT_MAX})`); return true; }
  /* 相手の召喚体のATKを下げる。実際に下がった量(ATK0未満には下がらない)だけを参照する。nutrient が真(=「吸収」)のときだけ、実際の低下量100につき養分1(端数切り捨て)。耐性で弱体化できないときは何も起きない */
  drain(a, m, amt, nutrient) {
    if (!m || !m.onField || m.owner === a || m.owner === undefined) return 0;
    if (this.immune(m)) { this.logOn && this.L(`${m.def.name} は耐性でATKを下げられない`); this.stat('drainResist', a); return 0; }
    const real = Math.min(amt, this.atk(m)); if (real <= 0) { this.stat('drainZero', a); return 0; }
    { const gd = this.guardOf(m.owner, 'guardMod'); if (gd && gd.f(this, gd.m, m, -real)) return 0; }   // v2.7: 生態解析の専門家
    this.addMod(m, -real, true); m.drained = true; this.stat('drainAtk', a, real);
    if (nutrient) { this.stat('absorbs', a); this.stat('absorbAtk', a, real); const n = Math.floor(real / 100) * CFG.NUT_PER; if (n) this.gainNut(a, n); for (const f of this.p[a].field.slice()) { const h = !f.ctrl && f.def.monster.onAbsorb; if (h) h(this, f, real); } }
    return real;
  }
  absorb(a, m, amt) { return this.drain(a, m, amt == null ? 100 : amt, true); }
  graveSummon(a, inst, n) {   // v3.19 墓地召喚: 墓地のほかの札をn枚(古い順)除外して、この札を場に召喚する(特殊召喚)
    const P = this.p[a]; if (inst.zone !== 'grave' || !this.canSummon(a) || this.graveDenied(a)) return false;
    const cost = P.grave.filter((i) => i !== inst).slice(0, n); if (cost.length < n) return false;
    this.limitInc(a, 'gsum_' + inst.def.id); this.stat('graveSummon', a); this.logOn && this.L(`${this.nm(a)}：${inst.def.name}を墓地から召喚(墓地の${n}枚を除外)`);
    for (const c of cost) this.banishInst(c);
    if (inst.zone !== 'grave') return false;   // 除外の効果で動いてしまったとき(帰還などで)は召喚しない
    return !!this.summon(a, inst, 'special');
  }
  useAbility(a, m) {   // 起動能力: 自分ターンに1回。養分を払い、効果を解決する
    const ab = m.def.monster.ability; if (!ab || !m.onField) return false; m.abTurn = this.turn;
    if (ab.cost && !this.payNut(a, ab.cost)) return false; this.stat('ability', a); this.effCount++;
    this.fx({ t: 'effect', p: a, id: m.def.id, tn: null }); this.logOn && this.L(`${this.nm(a)}：${m.def.name}の能力 ${ab.label}`);
    const ps = this.effSrc; this.effSrc = m.def.id; try { ab.resolve(this, m); } finally { this.effSrc = ps; } return true;
  }
  /* ---------- v2.4 昇格の王国(チェス) ---------- */
  graveEnter(inst) {   // 墓地へ送られた札の共通処理: キングは、墓地へ送られるたびに自分に200ダメージ(1ターンに1回まで。墓地の中で動いても重複しない)
    const d = inst.def; if (d.hs && d.extra && inst.zone === 'grave' && globalThis.W3 && globalThis.W3.hsGraveBonus) globalThis.W3.hsGraveBonus(this, inst);   // 五英の遺志: 墓地に英雄5種が揃ったときのLP回復ボーナス
    if (!d.king || inst.zone !== 'grave') return;
    const p = inst.owner; if (this.limitUsed(p, 'kingfall') >= 1) return; this.limitInc(p, 'kingfall');
    this.stat('kingGrave', p); this.stat('kingPenalty', p, d.n.pen); this.logOn && this.L(`${d.name} が墓地へ送られた: ${this.nm(p)} は${d.n.pen}ダメージ`); this.damage(p, d.n.pen);
  }
  turnStartAbilities(a) {   // 自分のターンの開始時に働く固有能力(クイーン): 場にいて、支配されておらず、そのターンまだ使っていないもの
    for (const m of this.p[a].field.slice()) { const f = !m.ctrl && m.onField && m.def.monster.turnStart; if (f) f(this, m); }
    for (const i of this.p[a].grave.slice()) { const f = i.def.monster && i.def.monster.graveStart; if (f && i.zone === 'grave') { f(this, i); this.flush(); } }   // v3.39 飛来するAI: 準備フェイズに墓地から働く(取り込む者)
    this.flush();
  }
  kingInDeck(p) { return this.decks[p].some((id) => this.defs[id] && this.defs[id].king); }   // v3.11 そのデッキにキングが入っているか(開始時の構成で判定。引いた・場に出た・墓地でも変わらない)
  kingInGrave(p) { return this.p[p].grave.some((i) => i.def.king); }   // キングが自分の墓地にあるか(固有能力の停止の判定)
  promote(a, pawn) {   // ポーンが相手プレイヤーにHPダメージを与えたら、墓地へ送ってエクストラからクイーンを出す。クイーンはそのターンに攻撃できる(v3.11〜)。エクストラにクイーンがいない・場に出せないときは何も起きない
    if (!pawn || !pawn.onField || pawn.owner !== a || pawn.ctrl || !pawn.def.pawn) return false;
    const P = this.p[a], q = P.extra.find((i) => i.def.queen); if (!q || this.p[a].summons >= this.summonCap(a)) return false;
    this.stat('promoTry', a); const slot = pawn.slot; this.sendCost(pawn);
    this.fx({ t: 'fusion', p: a, mats: [{ slot, id: pawn.def.id }], id: q.id, once: false, to: slot });
    const m = this.summon(a, q, 'special'); if (!m) { this.move(pawn.inst, 'grave'); return false; }
    this.stat('promo', a);   // v3.11 昇格したクイーンは攻撃済みにしない(同じ攻撃フェイズにもう一度攻撃できる)
     (this.st.firstPromo || (this.st.firstPromo = [0, 0]))[a] = this.st.firstPromo[a] || this.turn;
    this.fx({ t: 'fusionAnn', p: a, id: q.id, mats: [pawn.def.id], promo: true }); this.logOn && this.L(`${this.nm(a)}：${pawn.def.name}が昇格(プロモーション) → ${q.def.name}`);
    return m;
  }
  returnToExtra(p, inst) {   // 墓地のクイーンをエクストラデッキに戻す(同時に複数のクイーンが存在しないよう、すでにエクストラ・場にあるときは戻さない)
    if (!inst || inst.zone !== 'grave' || !inst.def.queen) return false;
    const P = this.p[p]; if (P.extra.some((i) => i.def.queen) || P.field.some((m) => m.def.queen)) return false;
    this.move(inst, 'extra'); this.stat('queenBack', p); this.logOn && this.L(`${this.nm(p)}：${inst.def.name}がエクストラデッキに戻った`); return true;
  }
  /* ---------- v2.3 伏魔迷城 ---------- */
  lowDirect(m) { return !m.ctrl && m.def.atk <= 100 && (m.lowDirT === this.turn || this.ownStatic(m.owner, 'lowDirect')); }   // 2026-12-28 元々のATK100以下に直接攻撃を与える効果(場の案内人 / 呪文でこのターンだけ)
  directCut(p, amt) {   // 相手の攻撃で受けるダメージ(直接攻撃・戦闘ダメージ)を軽減する札(相手ターンに1回)。軽減は札ごとの directCut(g, m) の値。直接攻撃は場にモンスターがいないときだけなので、場にいる札のための効果としては戦闘ダメージにも働かせる
    for (const m of this.p[p].field) {
      const f = !m.ctrl && m.def.monster.directCut; if (!f || this.limitUsed(p, 'dcut') >= 1) continue;
      const r = f(this, m); if (!(r > 0)) continue;
      this.limitInc(p, 'dcut'); const left = Math.max(0, amt - r); this.stat('directCut', p, amt - left); this.logOn && this.L(`${m.def.name}：直接攻撃のダメージを${amt - left}軽減(${amt}→${left})`); return left;
    }
    return amt;
  }
  /* 墓地の札を仕掛けとして伏せ直す。1枚のカードは1試合に1回だけ(再設置した札が再び墓地へ行っても、もう再設置できない)。通常の伏せと同じで、次のターンから発動できる */
  resetFromGrave(p, n, f) {
    let done = 0;
    for (let k = 0; k < n; k++) {
      const c = this.deckLikeGrave(p, (i) => !i.rset && !i.def.extra && !i.def.token && (!f || f(i))); if (!c.length) break;
      const t = this.pick(p, 'card', '仕掛けとして伏せ直すカードを選択', c); if (!t) break;
      const inst = this.p[p].grave.find((i) => i.id === t.id && !i.rset); if (!inst) break;
      this.detach(inst); inst.rset = true; inst.zone = 'trap'; this.p[p].traps.push({ inst, setTurn: this.turn }); this.stat('trapSet', p); this.stat('reset', p); this.fx({ t: 'trapset', p });
      this.logOn && this.L(`${this.nm(p)}：墓地の「${inst.def.name}」を仕掛けとして伏せ直した`); done++;
    }
    return done;
  }
  applyPending(a) {   // 仕掛けで予約した支配(攻撃を止めたあと、次の自分のターンの頭で支配する)
    const P = this.p[a]; const q = P.pend || []; P.pend = [];
    for (const e of q) if (e.mon.onField && e.mon.owner === 1 - a) this.control(a, e.mon, { minAtk: 0, noAtk: false });
  }
  forcedBattle(p, A, B) {   // 同士討ち: 相手の召喚 A が B を攻撃した扱いで戦う。プレイヤーにダメージはなく、攻撃済みにもならない。1ターンに1回(同名共有ではなくプレイヤー共通)
    if (!A || !B || A === B || !A.onField || !B.onField || A.owner !== B.owner) return false;
    this.limitInc(p, 'forced'); const a1 = this.atk(A), a2 = this.atk(B);
    this.fx({ t: 'forced', p, aid: A.def.id, au: A.uid, tu: B.uid }); this.logOn && this.L(`同士討ち: ${A.def.name}(ATK${a1}) vs ${B.def.name}(ATK${a2})`);
    this.stat('forced', p);
    let k = 0; if (a1 > a2) k += this.destroy(B, 'battle') ? 1 : 0; else if (a1 < a2) k += this.destroy(A, 'battle') ? 1 : 0; else { k += this.destroy(A, 'battle') ? 1 : 0; k += this.destroy(B, 'battle') ? 1 : 0; }
    this.stat('forcedKill', p, k); this.stat('forcedKillAtk', p, k ? Math.max(a1, a2) : 0);
    return true;
  }
  setTrap(a, inst) { this.stat('trapSet', a); this.stageAdd(a, 'T'); this.fx({ t: 'trapset', p: a }); this.detach(inst); inst.zone = 'trap'; this.p[a].traps.push({ inst, setTurn: this.turn }); this.use(inst.id, 2, a); this.logOn && this.L(`${this.nm(a)}：カードを罠としてセット`); }
  setPhase(a) {
    for (let k = 0; k < 60; k++) {
      const opts = uniqById(this.p[a].hand.filter((i) => !i.def.god && i.def.trap.kind !== 'none' && !(i.def.setCond && i.def.setCond(this, a)))).map((inst) => ({ act: 'setTrap', inst, label: `${inst.def.name}を罠としてセット` }));
      if (!opts.length && !this.confirmEnd[a]) break;
      opts.push({ act: 'end', label: '罠配置フェイズ終了' });
      const o = opts[this.choose(a, { type: 'set', options: opts })];
      if (o.act === 'end') break;
      this.setTrap(a, o.inst);
    }
  }
  finalizeTurn(a) {
    const P = this.p[a], c = this.st.combos[a];
    if (P.hasPd === undefined) P.hasPd = P.deck.concat(P.hand, P.grave, P.field.map((m) => m.inst)).some((i) => i.def.theme === '逆');   // v3.9 測定(矛盾する世界のデッキだけ)
    if (P.hasPd) { const O = this.p[1 - a]; this.stat('pdTurn', a); if (P.field.length < O.field.length || P.hand.length < O.hand.length || P.hp < O.hp) this.stat('pdBehind', a); }
    if (P.summons >= 3) c.expand3 = 1;
    if (P.tl.search >= 2) c.doubleSearch = 1;
    if (P.tl.revive + P.tl.salvage >= 2) c.graveLoop = 1;
    if (P.tl.magic >= 3) c.spellChain = 1;
    if (this.turnDmg[1 - a] >= 600) c.burst600 = 1;
    if (this.turnChainMax >= 3) c.chain3 = 1;
  }
  takeTurn() {
    this.turn++; const a = this.turn % 2 === 1 ? this.first : 1 - this.first; this.active = a; const P = this.p[a];
    P.summons = 0; P.sp = 0; P.atkDecl = 0; P.magics = 0; P.tl = { search: 0, revive: 0, salvage: 0, magic: 0 }; this.turnDmg = [0, 0]; this.turnChainMax = 0;
    for (const m of P.field) { m.attacked = false; m.attackN = 0; }
    this.fx({ t: 'turn', p: a, turn: this.turn });
    this.logOn && this.L(`── ターン${this.turn} ${this.nm(a)} ${this.turn === 1 ? '(先攻)' : ''}──`);
    this.phase = 'draw';
    const kxNo = P.field.some((m) => !m.ctrl && m.def.kxSelf);   // v3.37 自らを喰らう者: 場にいる間はドローせず、デッキ切れでも負けない
    if (!P.deck.length && !kxNo) this.end(1 - a, 'deckout');
    if (!kxNo) this.draw(a, 1); this.applyPending(a); if (CFG.POWER_REGEN && P.power != null) this.gainPower(a, CFG.POWER_REGEN);   // ターン開始時+1(UIでは「ターン開始 +1」と表示)   // 電力は自分のターン開始時に少し回復する
    this.queue.push({ type: 'TURNSTART', player: a }); this.flush(); this.turnStartAbilities(a); this.comebacks(a);
    this.phase = 'main'; this.rageSummon(a); this.mainPhase(a);
    this.phase = 'battle'; if (this.turn > 1) this.battlePhase(a);
    this.phase = 'set'; this.setPhase(a);
    this.phase = 'end'; for (const m of this.p[a].field.slice()) { const f = m.def.monster.endDrain; if (f && m.onField && !m.ctrl && m.summonTurn < this.turn) f(this, m); const h = m.def.monster.endHarm; if (h && m.onField && !m.ctrl) h(this, m); }   // v3.9 殲滅機竜: 召喚したターンより後の自分のターン終了時に、代償を払い続ける
    this.finalizeTurn(a); if (this.p[a].endMill) { this.milled(a, this.p[a].endMill); this.p[a].endMill = 0; } if (this.p[a].power === 0) this.end(1 - a, 'power'); this.releaseCtrl(a); this.ambush(1 - a); this.selfDestruct(a);
    if (this.turnCap && this.turn >= this.turnCap) { const h0 = this.p[0].hp, h1 = this.p[1].hp; this.end(h0 === h1 ? -1 : (h0 > h1 ? 0 : 1), 'turncap'); }   // ストーリー用: ターン上限でHPの多い側の判定勝ち
    if (this.turn >= CFG.MAXTURN) this.end(-1, 'maxturn');
  }
  run() {
    try { while (!this.over) this.takeTurn(); }
    catch (e) { if (!(e instanceof GameEnd)) throw e; this.finalizeTurn(this.active); }
    return this;
  }
  exportReplay() {
    return { version: W3.VERSION, cards: this.cardsLabel, seed: this.seed, first: this.first, decks: this.decks, extras: this.extraIds, confirmEnd: this.confirmEnd, ctrl: this.ctrlNames, decisions: this.decisions, stack: this.optStack, hand: this.optHand, hp: this.optHp,
      result: { winner: this.winner, reason: this.endReason, turn: this.endTurn }, log: this.log.map((x) => `[T${x.t}] ${x.m}`) };
  }
}
W3.Game = Game;

/* リプレイ再生: exportReplay() の結果から同一ゲームを再現する */
/* v1.7 リプレイ: 決定列を最初の n 手だけ使って、その途中の局面まで進める(画面の「リプレイ」の早送り・巻き戻し・停止用)。n が決定列より大きければ最後まで進む */
class ReplayStop extends Error {}
W3.ReplayStop = ReplayStop;
W3.replayTo = function (rep, cards, n) {
  let k = 0; const ctrl = () => { if (k >= n) throw new ReplayStop('stop'); return rep.decisions[k++]; };
  const g = new Game({ cards, cardsLabel: rep.cards, seed: rep.seed, first: rep.first, decks: rep.decks, extras: rep.extras, stack: rep.stack, hand: rep.hand, hp: rep.hp, confirmEnd: rep.confirmEnd, ctrls: [ctrl, ctrl], ctrlNames: rep.ctrl, fx: true });
  try { g.run(); } catch (e) { if (!(e instanceof ReplayStop)) throw e; }
  g.replayPos = k; return g;
};
W3.replay = function (rep, cards) {
  let k = 0; const ctrl = () => rep.decisions[k++];
  const g = new Game({ cards, cardsLabel: rep.cards, seed: rep.seed, first: rep.first, decks: rep.decks, extras: rep.extras, stack: rep.stack, hand: rep.hand, hp: rep.hp, confirmEnd: rep.confirmEnd, ctrls: [ctrl, ctrl], ctrlNames: rep.ctrl });
  return g.run();
};
})();
