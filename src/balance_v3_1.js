/* v3.1 = v3.0 + 知識の飽食(cards_overload.js: 相手にドローさせ、手札枚数を条件に戦う 下級8+エクストラ5)。新カードの数値調整は、cards_overload.js の n と、ここの NEW に書く(元定義は不変)。
 * 環境変数 V31 (JSON)で追加の上書きを試せる(検証用): {"id":{"atk":100,"n":{...}}} */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v3_0.js') : W3.PATCH_V30;
const patch = {}; for (const k in base) patch[k] = Object.assign({}, base[k], { n: Object.assign({}, base[k].n) });
const NEW = {"ovgift": {"atk": 100}, "ovcourier": {"atk": 100}, "ovwitch": {"atk": 100}, "ovcollector": {"atk": 100}, "oveditor": {"atk": 100}, "ovscribe": {"atk": 100}, "ovbinder": {"atk": 150}, "ovlast": {"atk": 100}, "xovliber": {"atk": 250}, "xovakasha": {"atk": 350}, "xovgrimoire": {"atk": 350}, "xovobserver": {"atk": 250}, "xovangel": {"atk": 400}};   // 知識の飽食: 初期案(下級0〜100/エクストラ100〜250)では勝率が約3%だったため、下級ATK100(装丁師150)・エクストラ250〜400に調整(docs/OVERLOAD_v3.1.md)
const extra = isNode && process.env.V31 ? JSON.parse(process.env.V31) : {};
for (const src of [NEW, extra]) for (const id in src) { const o = src[id]; patch[id] = Object.assign({}, patch[id] || { n: {} }); if (o.atk != null) patch[id].atk = o.atk; patch[id].n = Object.assign({}, patch[id].n, o.n || {}); for (const k of ['monster', 'magic', 'trap']) if (o[k]) patch[id][k] = Object.assign({}, patch[id][k], o[k]); }
if (isNode) module.exports = patch; else W3.PATCH_V31 = patch;
})();
