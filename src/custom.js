/* カード工房: プレイヤーが「用意された部品」から作るカード。任意のコードは入らず、データ(JSON)からエンジン用の定義を組み立てる。
 * 強さの合計に上限(予算ポイント)を設け、範囲内でだけ作れる。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const U = (a) => W3.uniqById(a);
const THEMES = ['火', '森', '墓', '魔', '罠', '汎'];
const THEME_ALL = '*';
const thLabel = (t) => (t === THEME_ALL ? 'すべて' : { '火': '火', '森': '森', '墓': '墓地', '魔': '呪文連鎖', '罠': '仕掛け', '汎': '共通' }[t]);
const candF = (th, max) => (i) => (th === THEME_ALL || i.def.theme === th) && i.def.atk <= max;
const enemy = (g, c) => g.p[1 - c.player].field;
const own = (g, c) => g.p[c.player].field;
const graveOf = (g, p, f) => (g.graveDenied(p) ? [] : U(g.p[p].grave.filter(f || (() => true))));
const maxLabel = (m) => (m >= 900 ? 'ATK制限なし' : `ATK${m}以下`);
const thWord = (th) => (th === THEME_ALL ? '' : `${thLabel(th)}テーマの`);
const THEME_VALUES = THEMES.concat([THEME_ALL]);

/* ---------- 即時効果の部品(召喚時/呪文で共通) ---------- */
const IMM = {
  draw: { label: 'カードをドロー', kind: 'draw', params: [{ k: 'n', label: '枚数', v: [1, 2] }], cost: (p) => 3.5 * p.n,
    text: (p) => `カードを${p.n}枚ドローする`, mk: (p) => ({ resolve: (g, c) => { g.draw(c.player, p.n); } }) },
  search: { label: 'デッキからサーチ', kind: 'search', params: [{ k: 'th', label: 'テーマ', v: THEME_VALUES, fmt: thLabel }, { k: 'max', label: 'ATK上限', v: [150, 250, 350, 999], fmt: maxLabel }],
    cost: (p) => 3 + 0.7 * [150, 250, 350, 999].indexOf(p.max) + (p.th === THEME_ALL ? 0.8 : 0),
    text: (p) => `デッキから${thWord(p.th)}${maxLabel(p.max)}のカード1枚を手札に加える`,
    mk: (p) => ({ can: (g, c) => g.deckHas(c.player, candF(p.th, p.max)), resolve: (g, c) => { g.search(c.player, candF(p.th, p.max)); } }) },
  recruit: { label: 'デッキから特殊召喚', kind: 'recruit', params: [{ k: 'th', label: 'テーマ', v: THEME_VALUES, fmt: thLabel }, { k: 'max', label: 'ATK上限', v: [150, 250, 300], fmt: maxLabel }],
    cost: (p) => 4 + 0.8 * [150, 250, 300].indexOf(p.max) + (p.th === THEME_ALL ? 1 : 0),
    text: (p) => `デッキから${thWord(p.th)}${maxLabel(p.max)}のカード1枚を場に出す`,
    mk: (p) => ({ can: (g, c) => g.canSummon(c.player) && g.deckHas(c.player, candF(p.th, p.max)), resolve: (g, c) => { g.recruit(c.player, candF(p.th, p.max)); } }) },
  revive: { label: '墓地から蘇生', kind: 'revive', params: [{ k: 'max', label: 'ATK上限', v: [150, 250, 350], fmt: maxLabel }], cost: (p) => 4 + 0.8 * [150, 250, 350].indexOf(p.max),
    text: (p) => `自分の墓地の${maxLabel(p.max)}のカード1枚を場に出す`,
    mk: (p) => ({ can: (g, c) => g.canSummon(c.player) && graveOf(g, c.player, (i) => i.def.atk <= p.max).length > 0, resolve: (g, c) => { g.revive(c.player, (i) => i.def.atk <= p.max); } }) },
  salvage: { label: '墓地から回収', kind: 'revive', params: [{ k: 'th', label: 'テーマ', v: THEME_VALUES, fmt: thLabel }], cost: (p) => 3 + (p.th === THEME_ALL ? 1 : 0),
    text: (p) => `自分の墓地の${thWord(p.th)}カード1枚を手札に加える`,
    mk: (p) => ({ can: (g, c) => graveOf(g, c.player, candF(p.th, 9999)).length > 0, resolve: (g, c) => { const l = graveOf(g, c.player, candF(p.th, 9999)); if (l.length) g.salvageInst(c.player, g.pick(c.player, 'card', '回収するカード', l)); } }) },
  destroy: { label: '相手モンスターを破壊', kind: 'removal', params: [{ k: 'max', label: 'ATK上限', v: [150, 250, 350, 999], fmt: maxLabel }], cost: (p) => 3 + 1.2 * [150, 250, 350, 999].indexOf(p.max),
    text: (p) => `相手の${maxLabel(p.max)}のモンスター1体を破壊する`,
    mk: (p) => ({ hint: 'kill', target: (g, c) => enemy(g, c).filter((m) => g.atk(m) <= p.max), resolve: (g, c) => { g.destroy(c.target, 'effect'); } }) },
  debuff: { label: '相手モンスターのATKを下げる(永続)', kind: 'debuff', params: [{ k: 'n', label: '下げる量', v: [100, 200, 300] }], cost: (p) => 1.5 + p.n / 100,
    text: (p) => `相手のモンスター1体のATKを永続-${p.n}する`, mk: (p) => ({ hint: 'kill', target: (g, c) => enemy(g, c).slice(), resolve: (g, c) => { g.addMod(c.target, -p.n, true); } }) },
  buff: { label: '自分モンスターのATKを上げる(永続)', kind: 'buff', params: [{ k: 'n', label: '上げる量', v: [100, 200, 300] }], cost: (p) => 2 + p.n / 30,
    text: (p) => `自分のモンスター1体のATKを永続+${p.n}する`, mk: (p) => ({ hint: 'buff', target: (g, c) => own(g, c).slice(), resolve: (g, c) => { g.addMod(c.target, p.n, true); } }) },
  burn: { label: '相手にダメージ', kind: 'burn', params: [{ k: 'n', label: 'ダメージ', v: [100, 200, 300] }], cost: (p) => 1 + p.n / 100,
    text: (p) => `相手に${p.n}ダメージ`, mk: (p) => ({ resolve: (g, c) => { g.burn(1 - c.player, p.n); } }) },
  heal: { label: 'HPを回復', kind: 'heal', params: [{ k: 'n', label: '回復量', v: [200, 300] }], cost: (p) => 1 + p.n / 200,
    text: (p) => `自分のHPを${p.n}回復する`, mk: (p) => ({ can: (g, c) => g.p[c.player].hp < 1000, resolve: (g, c) => { g.heal(c.player, p.n); } }) },
  freeze: { label: '相手モンスターを凍結', kind: 'freeze', params: [], cost: () => 3,
    text: () => '相手のモンスター1体を凍結する(次の相手ターン攻撃不可)', mk: () => ({ hint: 'kill', target: (g, c) => enemy(g, c).slice(), resolve: (g, c) => { g.freeze(c.target); } }) },
  mill: { label: '相手の山札を墓地へ', kind: 'mill', params: [{ k: 'n', label: '枚数', v: [2, 4, 6] }], cost: (p) => 1.5 + p.n / 2,
    text: (p) => `相手の山札の上から${p.n}枚を墓地へ送る`, mk: (p) => ({ can: (g, c) => g.p[1 - c.player].deck.length > 0, resolve: (g, c) => { g.mill(1 - c.player, p.n); } }) },
  discard: { label: '相手の手札を捨てさせる', kind: 'mill', params: [{ k: 'n', label: '枚数', v: [1, 2] }], cost: (p) => 3 * p.n,
    text: (p) => `相手の手札をランダムに${p.n}枚捨てさせる`, mk: (p) => ({ can: (g, c) => g.p[1 - c.player].hand.length > 0, resolve: (g, c) => { g.discardRandom(1 - c.player, p.n); } }) },
};
/* 召喚時効果は「同名1ターン1度」、呪文は手札を消費するため、点数に係数を掛ける */
const USE_MULT = { m: 0.9, s: 0.85 };

/* ---------- 仕掛け(罠)の部品: きっかけ × 反応 ---------- */
const TRIG = {
  summon: { label: '相手が召喚したとき', key: 'summon', cond: (g, c) => c.ev.player !== c.player && c.ev.mon.onField, reacts: ['debuff', 'destroy', 'bounce', 'draw', 'burn', 'recruit', 'mill'] },
  attack: { label: '相手が攻撃宣言したとき', key: 'attack', cond: (g, c) => c.ev.player !== c.player, reacts: ['negate', 'debuff', 'destroy', 'bounce', 'draw', 'burn', 'recruit', 'mill'] },
  magic: { label: '相手が呪文を発動したとき', key: 'activate', cond: (g, c) => c.link.kind === 'magic', reacts: ['negate', 'draw', 'burn', 'recruit', 'mill'] },
  destroyed: { label: '自分のモンスターが破壊されたとき', key: 'destroyed', cond: (g, c) => c.ev.player === c.player, reacts: ['revive', 'draw', 'burn', 'recruit', 'mill'] },
};
const REACT = {
  negate: { label: '無効にする', params: [], cost: () => 5, kind: 'negateAttack', text: (t) => (t === 'magic' ? 'その呪文を無効にする' : 'その攻撃を無効にする') },
  debuff: { label: 'ATKを下げる', params: [{ k: 'n', label: '下げる量', v: [200, 300, 400] }], cost: (p) => 2 + p.n / 200, kind: 'debuff', text: (t, p) => (t === 'summon' ? `そのモンスターのATKを永続-${p.n}する` : `攻撃モンスターのATKをこのターン-${p.n}する`) },
  destroy: { label: '破壊する', params: [{ k: 'max', label: 'ATK上限', v: [250, 350, 999], fmt: maxLabel }], cost: (p) => 4 + [250, 350, 999].indexOf(p.max), kind: 'destroy', text: (t, p) => (t === 'summon' ? `そのモンスターが${maxLabel(p.max)}なら破壊する` : `攻撃モンスターが${maxLabel(p.max)}なら攻撃を無効にし破壊する`) },
  bounce: { label: '手札に戻す', params: [], cost: () => 5, kind: 'bounce', text: (t) => (t === 'summon' ? 'そのモンスターを持ち主の手札に戻す' : '攻撃を無効にし、攻撃モンスターを持ち主の手札に戻す') },
  draw: { label: 'ドロー', params: [{ k: 'n', label: '枚数', v: [1, 2] }], cost: (p) => 3 * p.n - 0.5, kind: 'draw', text: (t, p) => `カードを${p.n}枚ドローする` },
  burn: { label: '相手にダメージ', params: [{ k: 'n', label: 'ダメージ', v: [200, 300, 400] }], cost: (p) => 1 + p.n / 110, kind: 'burn', text: (t, p) => `相手に${p.n}ダメージ` },
  recruit: { label: 'デッキから特殊召喚', params: [{ k: 'max', label: 'ATK上限', v: [150, 250, 300], fmt: maxLabel }], cost: (p) => 4 + 0.8 * [150, 250, 300].indexOf(p.max), kind: 'recruit', text: (t, p) => `デッキから${maxLabel(p.max)}のカード1枚を場に出す` },
  revive: { label: '破壊されたカードを手札に戻す', params: [], cost: () => 4, kind: 'revive', text: () => 'そのカードを墓地から手札に戻す' },
  mill: { label: '相手の山札を墓地へ', params: [{ k: 'n', label: '枚数', v: [3, 5] }], cost: (p) => 1.5 + p.n / 2, kind: 'mill', text: (t, p) => `相手の山札の上から${p.n}枚を墓地へ送る` },
};
function reactResolve(trig, r, p) {
  switch (r) {
    case 'negate': return (g, c) => { if (trig === 'magic') c.link.negated = true; else c.ev.negated = true; };
    case 'debuff': return (g, c) => { if (trig === 'summon') g.addMod(c.ev.mon, -p.n, true); else g.addMod(c.ev.attacker, -p.n, false); };
    case 'destroy': return (g, c) => { if (trig === 'summon') { if (g.atk(c.ev.mon) <= p.max) g.destroy(c.ev.mon, 'effect'); } else { c.ev.negated = true; if (g.atk(c.ev.attacker) <= p.max) g.destroy(c.ev.attacker, 'effect'); } };
    case 'bounce': return (g, c) => { if (trig === 'summon') g.bounce(c.ev.mon); else { c.ev.negated = true; g.bounce(c.ev.attacker); } };
    case 'draw': return (g, c) => { g.draw(c.player, p.n); };
    case 'burn': return (g, c) => { g.burn(1 - c.player, p.n); };
    case 'recruit': return (g, c) => { g.recruit(c.player, (i) => i.def.atk <= p.max); };
    case 'revive': return (g, c) => { g.salvageInst(c.player, c.ev.mon.inst); };
    case 'mill': return (g, c) => { g.mill(1 - c.player, p.n); };
  }
}

/* ---------- 検証・点数・組み立て ---------- */
const ATK_COST = { 50: 1, 100: 2, 150: 3, 200: 4.5, 250: 6.5, 300: 9 };
const C = { BUDGET: 18, ATK_VALUES: [50, 100, 150, 200, 250, 300], NAME_MAX: 10, MAX_CARDS: 30 };
const defaultP = (params) => Object.fromEntries(params.map((q) => [q.k, q.v[0]]));
function useCost(spec) {
  const m = spec.m && IMM[spec.m.t] ? IMM[spec.m.t].cost(spec.m.p || {}) * USE_MULT.m : 0;
  const s = spec.s && IMM[spec.s.t] ? IMM[spec.s.t].cost(spec.s.p || {}) * USE_MULT.s : 0;
  const t = spec.t && REACT[spec.t.r] ? REACT[spec.t.r].cost(spec.t.p || {}) : 0;
  const atk = ATK_COST[spec.atk] || 99;
  return { atk, m, s, t, total: Math.round((atk + m + s + t) * 10) / 10 };
}
function validate(spec) {
  const err = [];
  if (!spec || typeof spec !== 'object') return ['カードの形式が不正です'];
  if (typeof spec.name !== 'string' || !spec.name.trim() || spec.name.length > C.NAME_MAX) err.push(`名前は1〜${C.NAME_MAX}文字`);
  if (!THEMES.includes(spec.theme)) err.push('テーマが不正です');
  if (!C.ATK_VALUES.includes(spec.atk)) err.push('ATKが範囲外です');
  const chk = (u, label) => {
    const t = IMM[u && u.t]; if (!t) { err.push(`${label}の効果を選んでください`); return; }
    for (const q of t.params) if (!q.v.includes((u.p || {})[q.k])) err.push(`${label}: ${q.label}が範囲外です`);
  };
  chk(spec.m, '召喚時効果'); chk(spec.s, '呪文');
  const tt = spec.t;
  if (!tt || !TRIG[tt.trig]) err.push('仕掛けのきっかけを選んでください');
  else if (!REACT[tt.r] || !TRIG[tt.trig].reacts.includes(tt.r)) err.push('そのきっかけでは使えない反応です');
  else for (const q of REACT[tt.r].params) if (!q.v.includes((tt.p || {})[q.k])) err.push(`仕掛け: ${q.label}が範囲外です`);
  if (!err.length) { const c = useCost(spec); if (c.total > C.BUDGET + 1e-9) err.push(`ポイント超過(${c.total}/${C.BUDGET})`); }
  return err;
}
const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const specId = (spec) => 'cx_' + hash(JSON.stringify({ n: spec.name, th: spec.theme, a: spec.atk, m: spec.m, s: spec.s, t: spec.t }));
function compile(spec) {
  const errs = validate(spec); if (errs.length) throw new Error(errs.join(' / '));
  const mt = IMM[spec.m.t], st = IMM[spec.s.t], tt = TRIG[spec.t.trig], rr = REACT[spec.t.r];
  const me = mt.mk(spec.m.p, 'm'), se = st.mk(spec.s.p, 's');
  const tp = spec.t.p || {};
  return {
    id: specId(spec), name: spec.name.trim(), theme: spec.theme, atk: spec.atk, n: {}, custom: true, spec,
    monster: { kind: mt.kind, text: `召喚時：${mt.text(spec.m.p)}。(同名1ターン1度)`, on: { SUMMON: (g, m, ev) => ev.mon === m }, opt: true, hint: me.hint, target: me.target, resolve: me.resolve },
    magic: { kind: st.kind, text: `${st.text(spec.s.p)}。`, can: se.can, target: se.target, hint: se.hint, resolve: se.resolve },
    trap: { kind: rr.kind === 'negateAttack' && spec.t.trig === 'magic' ? 'negate' : rr.kind, trig: tt.key, text: `${tt.label}：${rr.text(spec.t.trig, tp)}。`, cond: tt.cond, resolve: reactResolve(spec.t.trig, spec.t.r, tp) },
  };
}
function encode(specs, withArt) {
  const arr = specs.map((s) => { const o = { name: s.name, theme: s.theme, atk: s.atk, m: s.m, s: s.s, t: s.t }; if (withArt && s.art) o.art = s.art; return o; });
  const json = JSON.stringify(arr);
  const b64 = typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(json))) : Buffer.from(json, 'utf8').toString('base64');
  return 'W3C1:' + b64;
}
function decode(code) {
  // W3C1:コード、または JSON(配列/1件)。```json ... ``` で囲まれていても可(GPT/Codexの出力をそのまま貼れる)
  let s = String(code || '').trim().replace(/^```[a-zA-Z]*\s*/, '').replace(/```\s*$/, '').trim(); let arr;
  if (s.startsWith('W3C1:')) { const json = typeof atob === 'function' ? decodeURIComponent(escape(atob(s.slice(5)))) : Buffer.from(s.slice(5), 'base64').toString('utf8'); arr = JSON.parse(json); }
  else if (s[0] === '[' || s[0] === '{') { try { arr = JSON.parse(s); } catch (e) { throw new Error('JSONとして読めません: ' + e.message); } if (!Array.isArray(arr)) arr = [arr]; }
  else throw new Error('コードの形式が違います(W3C1: から始まるコード、またはJSONを貼ってください)');
  if (!Array.isArray(arr)) throw new Error('コードの形式が違います');
  const out = []; for (const o of arr) { const errs = validate(o); if (errs.length) throw new Error(`「${o && o.name}」: ${errs.join(' / ')}`); const sp = { name: o.name.trim(), theme: o.theme, atk: o.atk, m: o.m, s: o.s, t: o.t }; if (typeof o.art === 'string' && o.art.startsWith('data:image/') && o.art.length < 80000) sp.art = o.art; out.push(sp); }
  return out;
}
function randomSpec(rng, maxBudget) {
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const mkP = (params) => Object.fromEntries(params.map((q) => [q.k, pick(q.v)]));
  for (let k = 0; k < 400; k++) {
    const mt = pick(Object.keys(IMM)), st = pick(Object.keys(IMM)), trig = pick(Object.keys(TRIG)), r = pick(TRIG[trig].reacts);
    const spec = { name: 'テスト' + k, theme: pick(THEMES), atk: pick(C.ATK_VALUES), m: { t: mt, p: mkP(IMM[mt].params) }, s: { t: st, p: mkP(IMM[st].params) }, t: { trig, r, p: mkP(REACT[r].params) } };
    const c = useCost(spec).total; if (c <= maxBudget && c >= maxBudget - 2.5) return spec;
  }
  return null;
}
W3.CUSTOM = { THEMES, THEME_ALL, THEME_VALUES, IMM, TRIG, REACT, BUDGET: C.BUDGET, ATK_VALUES: C.ATK_VALUES, NAME_MAX: C.NAME_MAX, MAX_CARDS: C.MAX_CARDS, thLabel, defaultP, useCost, validate, specId, compile, encode, decode, randomSpec, setBudget: (b) => { C.BUDGET = b; } };
})();
