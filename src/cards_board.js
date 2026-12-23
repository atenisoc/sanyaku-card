/* 盤上の覇者 BOARD MASTERS (v2.1): 卓上ゲームがモチーフの12枚。強さ控えめ・遊び心優先。
 * 12枚すべて「カード工房」の部品(既存効果)だけで作る = 新しいエンジン処理は一切追加しない(既存効果だけで100%実装)。
 * 各カードは工房の仕様(spec)を compile した上で、IDとテーマだけ付け替える。強さ予算18に適合(validate済み)。
 *  - サーチ・回収・展開は「テーマを問わない」部品(工房の部品はテーマ指定が6テーマ+すべて、のため)。
 *  - バックギャモンのダイスのランダム性は、ドロー(1〜2枚)で代用(専用エンジンは作らない)。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
if (typeof require !== 'undefined' && !W3.CUSTOM) require('./custom.js');
const K = W3.CUSTOM;
const A = '*';   // 工房の「すべてのテーマ」
const S = (id, name, atk, m, s, t, feat) => ({ id, feat, spec: { name, theme: '汎', atk, m, s, t } });
const SPECS = [
  S('bshogipawn', '将棋の歩兵', 50, { t: 'salvage', p: { th: A } }, { t: 'salvage', p: { th: A } }, { trig: 'destroyed', r: 'revive', p: {} }, '持ち駒の再利用: 墓地回収。取られたら手札へ戻る'),
  S('bshogirook', '将棋の飛車', 150, { t: 'buff', p: { n: 100 } }, { t: 'burn', p: { n: 200 } }, { trig: 'attack', r: 'debuff', p: { n: 200 } }, '一直線の攻め: 強化・攻撃'),
  S('bchessknight', 'チェスの騎士', 100, { t: 'freeze', p: {} }, { t: 'debuff', p: { n: 200 } }, { trig: 'attack', r: 'debuff', p: { n: 200 } }, 'ナイトの跳躍: 凍結・妨害'),
  S('bchessqueen', 'チェスの女王', 150, { t: 'debuff', p: { n: 300 } }, { t: 'debuff', p: { n: 200 } }, { trig: 'summon', r: 'debuff', p: { n: 200 } }, '最強の駒の睨み: 相手のATK低下'),
  S('bgoblack', '囲碁の黒石', 50, { t: 'recruit', p: { th: A, max: 150 } }, { t: 'search', p: { th: A, max: 150 } }, { trig: 'destroyed', r: 'recruit', p: { max: 150 } }, '石を並べて勢力を築く: 小型の展開'),
  S('bgowhite', '囲碁の白石', 50, { t: 'debuff', p: { n: 100 } }, { t: 'freeze', p: {} }, { trig: 'attack', r: 'debuff', p: { n: 200 } }, '白の地を守る: 弱体化・防御'),
  S('bothello', 'オセロの反転石', 100, { t: 'debuff', p: { n: 200 } }, { t: 'buff', p: { n: 100 } }, { trig: 'attack', r: 'bounce', p: {} }, '表と裏がひっくり返る: ATK増減・手札戻し'),
  S('bdice', 'バックギャモンの賽', 50, { t: 'draw', p: { n: 1 } }, { t: 'draw', p: { n: 2 } }, { trig: 'magic', r: 'draw', p: { n: 1 } }, '賽の目しだい: ドロー(ランダムの代わり)'),
  S('bmahjong', '麻雀の雀士', 100, { t: 'search', p: { th: A, max: 250 } }, { t: 'search', p: { th: A, max: 150 } }, { trig: 'summon', r: 'draw', p: { n: 1 } }, '牌を集める: サーチ・補充'),
  S('bcatan', 'カタンの開拓者', 100, { t: 'recruit', p: { th: A, max: 150 } }, { t: 'draw', p: { n: 1 } }, { trig: 'summon', r: 'recruit', p: { max: 150 } }, '資源を集めて街を広げる: 展開・ドロー'),
  S('bdomino', 'ドミノの連鎖', 50, { t: 'draw', p: { n: 1 } }, { t: 'draw', p: { n: 1 } }, { trig: 'magic', r: 'draw', p: { n: 1 } }, '倒れるたびに次へ: 呪文補助・ドロー'),
  S('brummy', 'ラミーの道化', 100, { t: 'search', p: { th: A, max: 150 } }, { t: 'salvage', p: { th: A } }, { trig: 'summon', r: 'draw', p: { n: 1 } }, '手札の組み替え: サーチ・交換'),
];
const raw = SPECS.map((o) => { const d = K.compile(o.spec); const errs = K.validate(o.spec); if (errs.length) throw new Error(o.id + ': ' + errs.join('/')); 
  const def = Object.assign({}, d, { id: o.id, theme: '盤', feat: o.feat }); delete def.custom;
  // 墓地回収は、盤上の覇者全体で1ターンに1回まで(回収した呪文を墓地から拾って撃ち直す無限ループの防止)
  const lim = (e, key) => { const can0 = e.can, res0 = e.resolve; e.can = (g, c) => g.limitUsed(c.player, 'bsalv') < 1 && (!can0 || can0(g, c)); e.resolve = (g, c) => { g.limitInc(c.player, 'bsalv'); res0(g, c); }; e.text = e.text.replace(/。$/, '。(盤上の覇者の回収は1ターンに1回)'); };
  if (o.spec.s.t === 'salvage') { def.magic = Object.assign({}, def.magic); lim(def.magic); }
  if (o.spec.m.t === 'salvage') { def.monster = Object.assign({}, def.monster); const can0 = null, res0 = def.monster.resolve; def.monster.resolve = (g, c) => { if (g.limitUsed(c.player, 'bsalv') >= 1) return; g.limitInc(c.player, 'bsalv'); res0(g, c); }; def.monster.text = def.monster.text.replace(/。\(同名1ターン1度\)$/, '。(盤上の覇者の回収は1ターンに1回)(同名1ターン1度)'); }
  return def; });
W3.BOARD_DEFS = raw; W3.BOARD_IDS = raw.map((d) => d.id); W3.BOARD_SPECS = SPECS;
})();
