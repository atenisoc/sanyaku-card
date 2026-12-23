/* v2.7 = v2.6 + 万象の解答者(cards_answer.js: 後出し型ツールボックス 下級8+エクストラ10)。新カードの数値調整は、cards_answer.js の n と、ここの NEW に書く(元定義は不変)。
 * 環境変数 V27 (JSON)で追加の上書きを試せる(検証用): {"id":{"atk":100,"n":{...}}} */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v2_6.js') : W3.PATCH_V26;
const patch = {}; for (const k in base) patch[k] = Object.assign({}, base[k], { n: Object.assign({}, base[k].n) });
const NEW = { "dragon": { "atk": 100 }, "xanhunt": {"atk": 200, "n": {"bon": 250}}, "xanspell": {"atk": 175, "n": {"bon": 250}}, "xangrave": {"atk": 175, "n": {"bon": 250}}, "xantrap": {"atk": 175, "n": {"bon": 250}}, "xanswarm": {"atk": 200, "n": {"bon": 250}}, "xanbio": {"atk": 175, "n": {"bon": 250}}, "xanmech": {"atk": 175, "n": {"bon": 250}}, "xansurvey": {"atk": 200, "n": {"bon": 250}}, "xanmed": {"atk": 175, "n": {"bon": 250}}, "xanrec": {"atk": 175, "n": {"bon": 250}}};   // ラストアンサーの専門家: 基本ATKは175〜200、条件成立中のボーナス(n.bon)は+250(ATK上限400)。測定で調整した値(docs/ANSWER_v2.7.md)
const extra = isNode && process.env.V27 ? JSON.parse(process.env.V27) : {};
for (const src of [NEW, extra]) for (const id in src) { const o = src[id]; patch[id] = Object.assign({}, patch[id] || { n: {} }); if (o.atk != null) patch[id].atk = o.atk; patch[id].n = Object.assign({}, patch[id].n, o.n || {}); for (const k of ['monster', 'magic', 'trap']) if (o[k]) patch[id][k] = Object.assign({}, patch[id][k], o[k]); }
if (isNode) module.exports = patch; else W3.PATCH_V27 = patch;
})();
