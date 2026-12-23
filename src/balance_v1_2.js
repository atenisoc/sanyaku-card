/* v1.2 = v1.1 調整案 + 拡張カード9種の数値調整(主にデッキ破壊)。元定義は不変の差分パッチ。 */
(function () {
if (typeof require !== 'undefined') { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = (typeof require !== 'undefined') ? require('./balance_v1_1.js') : W3.PATCH_V11;
const patch = {}; for (const k in base) patch[k] = { atk: base[k].atk, n: Object.assign({}, base[k].n), text: base[k].text };
const OV = {
  voidlibrarian: { atk: 250, n: { mMill: 3, sMill: 6, tMill: 3 } },
  hourglass: { atk: 250, n: { thr: 16, mMill: 2, sMill: 8, tMill: 4 } },
  oblivion: { atk: 250, n: { sMill: 4, tMax: 18, tMill: 4 } },
  undertaker: { atk: 200 },
  tombstone: { atk: 300 },
  returnghost: { n: { cap: 150 } },
  };
for (const id in OV) { patch[id] = patch[id] || { n: {} }; if (OV[id].atk != null) patch[id].atk = OV[id].atk; patch[id].n = Object.assign(patch[id].n || {}, OV[id].n || {}); }
if (typeof module !== 'undefined' && module.exports) module.exports = patch; else W3.PATCH_V12 = patch;
})();
