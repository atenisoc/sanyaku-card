/* 虚偽の贈り物 (バレンタイン) v3.22: GPT考案デッキ。相手の召喚体のATKを「いちばん高い値」にそろえ(虚偽の贈り主)、
 * そろって「いちばん低い」状態になった全員を、まとめて破壊(甘美な処刑人)・手札へ返す(別れの配達人)。
 * 【判定】ATKの高低は効果の解決時に確定する。②③は解決時に対象の集合を固定し、途中で再計算しない(同値の最低は全員)。ATK0も最低に数える。
 * 【①の歯止め】同名1ターン1度(召喚時効果と呪文は別々に数える)。そろえる効果はそのターンの終わりに消える(addMod の一時修整)。
 * 【④】自分のターン中、ATK=相手の場の最低ATK(selfBonus: 読み合いの再帰はエンジンのガードで止まる)。
 * 【⑤】戦闘では破壊されない(破壊の理由が戦闘のときだけ。ダメージの無効・効果破壊耐性とは別)。engine.destroy が bimm / bImmOwn を見る。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const raw = []; const def = (o) => raw.push(Object.assign({ theme: '贈', val: true, n: {} }, o));
const foeAll = (g, p) => g.p[1 - p].field;
const hiAtk = (g, p) => foeAll(g, p).reduce((a, m) => Math.max(a, g.atk(m)), 0);
const loAtk = (g, p) => { const f = foeAll(g, p); return f.length ? Math.min(...f.map((m) => g.atk(m))) : null; };
const lowSet = (g, p) => { const lo = loAtk(g, p); return lo == null ? [] : foeAll(g, p).filter((m) => g.atk(m) === lo); };
const key = (id, k) => 'val_' + id + k;   // 召喚時効果と呪文は別々に「同名1ターン1度」(k = 'M' 召喚 / 'S' 呪文)
const free = (g, p, id, k) => g.limitUsed(p, key(id, k)) < 1;
const hasFoe = (g, p) => foeAll(g, p).length > 0;

/* ① 相手の召喚体のATKを、解決時点の最高ATKにそろえる(最高の召喚体は変わらない。効果で影響を受けないものは対象外) */
function unify(g, p) {
  const F = foeAll(g, p).slice(); if (!F.length) return false;
  const hi = hiAtk(g, p); let n = 0;
  for (const m of F) { if (!m.onField || g.immune(m)) continue; const d = hi - g.atk(m); if (d > 0) { g.addMod(m, d, false); n++; } }
  g.stat('valUnify', p); g.p[p].valUT = g.turn; if (n) g.stat('valUnifyHit', p, n); return true;
}
/* ② 最低ATKの相手の召喚体を全員破壊(集合は解決時に固定) */
function wipeLow(g, p) {
  const S = lowSet(g, p); if (!S.length) return false; if (g.p[p].valUT === g.turn) g.stat('valCombo', p);
  let k = 0; for (const m of S) if (m.onField && g.destroy(m, 'effect')) k++;
  g.stat('valWipe', p); if (S.length >= 2) g.stat('valWipeMulti', p); return true;
}
/* ③ 最低ATKの相手の召喚体を全員、持ち主の手札へ(エクストラ札は engine.bounce の既存の扱い、トークンは消える) */
function bounceLow(g, p) {
  const S = lowSet(g, p); if (!S.length) return false; if (g.p[p].valUT === g.turn) g.stat('valCombo', p);
  for (const m of S) if (m.onField && !g.immune(m)) g.bounce(m);
  g.stat('valBounce', p); if (S.length >= 2) g.stat('valBounceMulti', p); return true;
}
const mineF = (g, p) => g.p[p].field.filter((m) => !m.ctrl);
const pickMine = (g, p, hint, label, src, l) => (l.length === 1 ? l[0] : g.pick(p, hint, label, l || mineF(g, p), src));

/* 同名1ターン1度の召喚時/呪文を作る(ok: 発動できる条件、act: 効果) */
const mkM = (id, kind, text, ok, act) => ({ kind, hint: kind, text, opt: true,
  on: { SUMMON: (g, m, ev) => ev.mon === m && free(g, m.owner, id, 'M') && ok(g, m.owner, m) },
  resolve: (g, c) => { if (!free(g, c.player, id, 'M') || !ok(g, c.player, c.self)) return; g.limitInc(c.player, key(id, 'M')); { const x = c.src && (c.src.inst || c.src); if (x && id === 'valgiver') { if (x._vu) g.stat('valReuse', c.player); x._vu = true; } } act(g, c.player, c); } });
const mkS = (id, kind, text, ok, act) => ({ kind, hint: kind, text, can: (g, c) => free(g, c.player, id, 'S') && ok(g, c.player),
  resolve: (g, c) => { if (!free(g, c.player, id, 'S') || !ok(g, c.player)) return; g.limitInc(c.player, key(id, 'S')); { const x = c.src && (c.src.inst || c.src); if (x && id === 'valgiver') { if (x._vu) g.stat('valReuse', c.player); x._vu = true; } } act(g, c.player, c); } });
const atkAny = (g, c) => c.ev.player !== c.player && c.ev.attacker && c.ev.attacker.onField;
const trapAtk = (text, amt) => ({ kind: 'debuff', trig: 'attack', hint: 'debuff', text, cond: (g, c) => atkAny(g, c) && !g.immune(c.ev.attacker), resolve: (g, c) => { if (c.ev.attacker.onField) g.addMod(c.ev.attacker, -amt, false); } });

def({ id: 'valgiver', name: '虚偽の贈り主', atk: 50,
  monster: mkM('valgiver', 'debuff', '召喚時：相手の召喚体すべてのATKを、このターンの間、相手の場でいちばん高いATKにそろえる。(同名1ターン1度)', hasFoe, (g, p) => unify(g, p)),
  magic: mkS('valgiver', 'debuff', '相手の召喚体すべてのATKを、このターンの間、相手の場でいちばん高いATKにそろえる。(同名1ターン1度)', hasFoe, (g, p) => unify(g, p)),
  trap: trapAtk('相手の攻撃宣言時：攻撃してきた召喚体のATKを、このターンの間100下げる。', 100) });

def({ id: 'valexec', name: '甘美な処刑人', atk: 100,
  monster: mkM('valexec', 'sweep', '召喚時：相手の場でATKがいちばん低い召喚体を、すべて破壊する。同じ値なら全員。(同名1ターン1度)', hasFoe, (g, p) => wipeLow(g, p)),
  magic: mkS('valexec', 'sweep', '相手の場でATKがいちばん低い召喚体を、すべて破壊する。同じ値なら全員。(同名1ターン1度)', hasFoe, (g, p) => wipeLow(g, p)),
  trap: { kind: 'debuff', trig: 'summon', hint: 'debuff', text: '相手の召喚時：その召喚体のATKを、このターンの間100下げる。', cond: (g, c) => c.ev.player !== c.player && c.ev.mon && c.ev.mon.onField && !g.immune(c.ev.mon), resolve: (g, c) => { if (c.ev.mon.onField) g.addMod(c.ev.mon, -100, false); } } });

def({ id: 'valpost', name: '別れの配達人', atk: 50,
  monster: mkM('valpost', 'bounce', '召喚時：相手の場でATKがいちばん低い召喚体を、すべて持ち主の手札に戻す。同じ値なら全員。(同名1ターン1度)', hasFoe, (g, p) => bounceLow(g, p)),
  magic: mkS('valpost', 'bounce', '相手の場でATKがいちばん低い召喚体を、すべて持ち主の手札に戻す。同じ値なら全員。(同名1ターン1度)', hasFoe, (g, p) => bounceLow(g, p)),
  trap: trapAtk('相手の攻撃宣言時：攻撃してきた召喚体のATKを、このターンの間150下げる。', 150) });

/* ④ 自分のターンの間、ATK=相手の場の最低ATK(相手がいなければ元のATK)。selfBonus は atk() の再入ガード付き */
def({ id: 'valmirror', name: '鏡の恋人', atk: 100,
  monster: { kind: 'static', hint: 'buff', text: '自分のターンの間、このカードのATKは、相手の場でいちばん低いATKと同じになる。(相手の召喚体がいなければ元のATK)', on: {}, resolve: () => {},
    selfBonus: (g, m) => { if (m.ctrl || g.active !== m.owner) return 0; const lo = loAtk(g, m.owner); return lo == null ? 0 : lo - m.def.atk; } },
  magic: { kind: 'buff', hint: 'buff', text: '自分の召喚体1体のATKを、このターンの間、相手の場でいちばん低いATKと同じにする。',
    can: (g, c) => hasFoe(g, c.player) && mineF(g, c.player).length > 0,
    resolve: (g, c) => { const p = c.player, l = mineF(g, p); const lo = loAtk(g, p); if (lo == null || !l.length) return; const t = pickMine(g, p, 'valMir', 'ATKをそろえる自分の召喚体を選択', { def: c.def, k: 'M' }, l); if (!t) return; const d = lo - g.atk(t); if (d) g.addMod(t, d, false); g.stat('valMirror', p); } },
  trap: { kind: 'buff', trig: 'attack', hint: 'buff', text: '相手の攻撃宣言時：自分の召喚体1体のATKを、その戦闘の間、攻撃してきた召喚体と同じATKにする。',
    cond: (g, c) => atkAny(g, c) && mineF(g, c.player).length > 0,
    resolve: (g, c) => { const p = c.player, a = c.ev.attacker; if (!a.onField) return; const l = mineF(g, p); if (!l.length) return; const t = (c.ev.target && c.ev.target.onField && c.ev.target.owner === p && !c.ev.target.ctrl) ? c.ev.target : pickMine(g, p, 'valMir', 'ATKを合わせる自分の召喚体を選択', { def: c.def, k: 'T' }, l); if (!t) return; t.bmod = (t.bmod || 0) + (g.atk(a) - g.atk(t)); g.stat('valMirror', p); } } });

/* ⑤ 戦闘破壊耐性(破壊の理由が戦闘のときだけ。戦闘ダメージは通常どおり) */
def({ id: 'valvow', name: '不滅の誓約者', atk: 150,
  monster: { kind: 'static', hint: 'guard', text: '場にいる限り、自分のターンの間、自分の召喚体は戦闘では破壊されない。(ダメージは受ける)', on: {}, resolve: () => {}, bImmOwn: true },
  magic: { kind: 'guard', hint: 'guard', text: '自分の召喚体1体は、このターンの間、戦闘では破壊されない。(ダメージは受ける)', can: (g, c) => mineF(g, c.player).length > 0,
    resolve: (g, c) => { const p = c.player, l = mineF(g, p); if (!l.length) return; const t = pickMine(g, p, 'valVow', '戦闘で破壊されなくする自分の召喚体を選択', { def: c.def, k: 'M' }, l); if (!t) return; t.bimm = g.turn; g.stat('valVow', p); } },
  trap: trapAtk('相手の攻撃宣言時：攻撃してきた召喚体のATKを、このターンの間200下げる。', 200) });


/* v3.22b サーチ役: 虚偽の贈り主(キー札)を手札に集める。贈り物3種(贈り主・処刑人・配達人)だけをデッキから手札へ */
const GIFT = (i) => i.def.id === 'valgiver' || i.def.id === 'valexec' || i.def.id === 'valpost';
const gifts = (g, p, pr) => g.deckHas(p, (i) => (pr ? i.def.id === pr : GIFT(i)));
const fetchGift = (g, p, pr) => { g.search(p, (i) => (pr ? i.def.id === pr : GIFT(i))); g.stat('valSearch', p); };
def({ id: 'valscribe', name: '恋文の書記官', atk: 50,
  monster: mkM('valscribe', 'search', '召喚時：デッキから「虚偽の贈り主」を1枚手札に加える。(同名1ターン1度)', (g, p) => gifts(g, p, 'valgiver'), (g, p) => fetchGift(g, p, 'valgiver')),
  magic: mkS('valscribe', 'search', 'デッキから「虚偽の贈り主」「甘美な処刑人」「別れの配達人」のうち1枚を手札に加える。(同名1ターン1度)', (g, p) => gifts(g, p), (g, p) => fetchGift(g, p)),
  trap: { kind: 'search', trig: 'attack', hint: 'search', text: '相手の攻撃宣言時：デッキから「虚偽の贈り主」「甘美な処刑人」「別れの配達人」のうち1枚を手札に加える。(1ターンに1度)',
    cond: (g, c) => atkAny(g, c) && gifts(g, c.player) && g.limitUsed(c.player, 'val_scribeT') < 1,
    resolve: (g, c) => { if (g.limitUsed(c.player, 'val_scribeT') >= 1 || !gifts(g, c.player)) return; g.limitInc(c.player, 'val_scribeT'); fetchGift(g, c.player); } } });


/* v3.22b 蘇生役: 墓地の贈り物(贈り主・処刑人・配達人)を場に戻す。召喚時効果がもう一度働く(処刑人なら、もう一度全員破壊) */
const graveGift = (g, p) => !g.graveDenied(p) && !g.graveLimited(p) && g.p[p].grave.some((i) => GIFT(i) && g.revivable(i));
def({ id: 'valgrave', name: '贈り物の弔い人', atk: 50,
  monster: mkM('valgrave', 'revive', '召喚時：自分の墓地の「虚偽の贈り主」「甘美な処刑人」「別れの配達人」のうち1体を場に出す。(同名1ターン1度)', (g, p) => graveGift(g, p) && g.canSummon(p), (g, p) => { if (g.revive(p, GIFT)) g.stat('valRevive', p); }),
  magic: mkS('valgrave', 'revive', '自分の墓地の「虚偽の贈り主」「甘美な処刑人」「別れの配達人」のうち1体を場に出す。(同名1ターン1度)', (g, p) => graveGift(g, p) && g.canSummon(p), (g, p) => { if (g.revive(p, GIFT)) g.stat('valRevive', p); }),
  trap: { kind: 'revive', trig: 'attack', hint: 'card', text: '相手の攻撃宣言時：自分の墓地の「虚偽の贈り主」「甘美な処刑人」「別れの配達人」のうち1枚を手札に加える。(1ターンに1度)',
    cond: (g, c) => atkAny(g, c) && !g.graveLimited(c.player) && !g.graveDenied(c.player) && g.p[c.player].grave.some(GIFT) && g.limitUsed(c.player, 'val_graveT') < 1,
    resolve: (g, c) => { const p = c.player; if (g.limitUsed(p, 'val_graveT') >= 1) return; const l = W3.uniqById(g.p[p].grave.filter(GIFT)); if (!l.length) return; g.limitInc(p, 'val_graveT'); g.salvageInst(p, g.pick(p, 'card', '手札に加える贈り物', l)); g.stat('valRevive', p); } } });

W3.VAL_DEFS = raw; W3.VAL_MAIN = raw.filter((d) => !d.extra).map((d) => d.id);
})();
