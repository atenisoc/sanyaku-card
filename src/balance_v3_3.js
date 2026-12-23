/* v3.3 = v3.2 + 永劫輪廻(cards_uroboros.js: 墓地の輪廻をデッキの下へ戻して強い効果 下級8+エクストラ3)。新カードの数値調整は、cards_uroboros.js の n と、ここの NEW に書く(元定義は不変)。
 * 環境変数 V33 (JSON)で追加の上書きを試せる(検証用): {"id":{"atk":100,"n":{...}}} */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v3_2.js') : W3.PATCH_V32;
const patch = {}; for (const k in base) patch[k] = Object.assign({}, base[k], { n: Object.assign({}, base[k].n) });
const NEW = {"xccmimic": {"monster": {"text": "【合成: 写身の下級2体】合成召喚時：相手のATKが最も高いモンスター1体のATKを永続で半分にする。"}}, "heir": {"n": {"mBurn": 100}, "monster": {"text": "このカードが破壊された時、相手に100ダメージ。"}, "magic": {"text": "相手に100ダメージ。自分の墓地の火カードが2枚以上あれば、さらに+50。"}}, "commander": {"n": {"aura": 100}, "monster": {"text": "場にいる限り、自分の他の火モンスターのATKを+100する。"}}, "assassin": {"atk": 100}, "thunder": {"n": {"down": 100}}, "hunter": {"atk": 10}, "ice": {"atk": 50}, "spark": {"atk": 10}, "golem": {"atk": 200}, "dragon": {"n": {"mMax": 150}}, "urseed": {"atk": 50}, "urflow": {"atk": 100}, "urbud": {"atk": 50}, "urreflux": {"atk": 150}, "urlib": {"atk": 50}, "urguard": {"atk": 150}, "ursoul": {"atk": 100}, "urlife": {"atk": 50}, "xurspirit": {"atk": 200}, "xursaint": {"atk": 250}, "xuruboros": {"atk": 400}};   // 永劫輪廻(試作): 初期案(下級0〜100/エクストラ100〜300)では勝率約4%だったため、下級ATK+50・エクストラ+100に調整(docs/UROBOROS_v3.3.md)
/* 関数で書く調整(JSONでは書けない) */
const FN = {
  xccmimic: { monster: { resolve: (g, c) => { const a = g.atk(c.target); g.addMod(c.target, -(a - Math.floor(a / 2)), true); } } },   // 相手の最高ATKを永続で半分にする(端数は切り捨て)
  heir: { magic: { resolve: (g, c) => { const k = g.p[c.player].grave.filter((i) => i.def.theme === '火').length; g.burn(1 - c.player, c.def.n.sBase + (k >= 2 ? c.def.n.sPer : 0)); } } },   // 墓地の火が2枚以上あれば+50
};
const extra = isNode && process.env.V33 ? JSON.parse(process.env.V33) : {};
for (const src of [NEW, extra]) for (const id in src) { const o = src[id]; patch[id] = Object.assign({}, patch[id] || { n: {} }); if (o.atk != null) patch[id].atk = o.atk; patch[id].n = Object.assign({}, patch[id].n, o.n || {}); for (const k of ['monster', 'magic', 'trap']) if (o[k]) patch[id][k] = Object.assign({}, patch[id][k], o[k]); }
/* 捕食庭園の強化(v3.3): 吸収量200→400(養分1つあたりの吸収は100のまま)、花葬の司祭に起動能力「養分3:ATKを吸収された相手1体を破壊」を追加。
 *  測定(docs/BALANCE_LOG.md): 吸収量2倍で勝率30.4→37.8%。養分の得やすさを2倍にしても上がらなかった。 */
if (W3.GARDEN_DEFS) for (const d of W3.GARDEN_DEFS) {
  if (d.extra) continue;
  if (d.n && d.n.abs != null) { patch[d.id] = Object.assign({}, patch[d.id] || { n: {} }); patch[d.id].n = Object.assign({}, patch[d.id].n, { abs: 400 });
    for (const k of ['monster', 'magic', 'trap']) { const t = d[k] && d[k].text; if (t && /200吸収/.test(t)) patch[d.id][k] = Object.assign({}, patch[d.id][k], { text: t.replace(/200吸収/g, '400吸収') }); } }
}
{
  const pr = W3.GARDEN_DEFS && W3.GARDEN_DEFS.find((d) => d.id === 'pspriest');
  if (pr) {
    patch.pspriest = Object.assign({}, patch.pspriest || { n: {} });
    patch.pspriest.monster = Object.assign({}, patch.pspriest.monster, {
      text: pr.monster.text + '\n【能力】養分3：ATKを吸収された(下げられた)相手のモンスター1体を破壊する。(自分のターンに1回)',
      ability: { cost: 3, label: 'ATKを吸収された相手1体を破壊', can: (g, m) => g.p[1 - m.owner].field.some((x) => x.drained), resolve: (g, m) => { const l = g.p[1 - m.owner].field.filter((x) => x.drained); const t = g.pick(m.owner, 'debuff', '破壊する対象を選択', l, { def: m.def, k: 'M' }); if (t) { g.stat('priestKill', m.owner); g.destroy(t, 'effect'); } } } });
  }
  const me = W3.GARDEN_DEFS && W3.GARDEN_DEFS.find((d) => d.id === 'xpsmeria');
  if (me) {   // 寄生女王メリア: 養分4で、ATKを吸収された相手1体を永続で奪う(ATKが下がったまま。持ち主の墓地へ行く)
    patch.xpsmeria = Object.assign({}, patch.xpsmeria || { n: {} });
    patch.xpsmeria.monster = Object.assign({}, patch.xpsmeria.monster, {
      text: me.monster.text + '\n【能力】自分ターンに1回、養分4を消費して、ATKを吸収された(下げられた)相手のモンスター1体を、自分のものにする。(永続)',
      ability: { cost: 4, label: 'ATKを吸収された相手1体を奪う(永続)', can: (g, m) => g.p[1 - m.owner].field.some((x) => x.drained && g.canControl(m.owner, x, 0)), resolve: (g, m) => { const l = g.p[1 - m.owner].field.filter((x) => x.drained && g.canControl(m.owner, x, 0)); const t = g.pick(m.owner, 'control', '奪う対象を選択', l, { def: m.def, k: 'M' }); if (t && g.control(m.owner, t, { perm: true })) g.stat('meriaSteal', m.owner); } } });
  }
}
for (const id in FN) for (const k of ['monster', 'magic', 'trap']) if (FN[id][k]) patch[id][k] = Object.assign({}, patch[id][k], FN[id][k]);
if (isNode) module.exports = patch; else W3.PATCH_V33 = patch;
})();
