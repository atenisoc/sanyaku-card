/* エクストラデッキのカード7種(v1.4)。エクストラデッキ(最大5枚・同名1枚)に入れ、準備フェイズに「合成召喚」で出す。
 *  - 素材: 自分の場の指定テーマのモンスターn体(任意でATK上限つき)を墓地へ送る(コスト。破壊ではない)。
 *  - 召喚専用(呪文・仕掛けとしては使えない)。手札/山札には入らず、手札に戻る効果ではエクストラデッキへ戻る。
 *  - 破壊されたら通常どおり墓地へ行く(墓地を使う札で蘇生できる)。
 * 数値は v1.3 のスケール。元の30種+拡張9種の定義には一切手を入れない。 */
(function () {
'use strict';
const W3 = (globalThis.W3 = globalThis.W3 || {});
const selfSummon = (g, m, ev) => ev.mon === m;
const NO_MAGIC = { kind: 'none', text: '(エクストラの札は召喚専用)', can: () => false, resolve: () => {} };
const NO_TRAP = { kind: 'none', trig: 'summon', text: '(エクストラの札は召喚専用)', cond: () => false, resolve: () => {} };
const raw = [];
const def = (o) => raw.push(Object.assign({ n: {}, magic: NO_MAGIC, trap: NO_TRAP }, o));
const onSummon = (kind, text, fn) => ({ kind, text, on: { SUMMON: selfSummon }, resolve: fn });

def({ id: 'flamelord', name: '紅蓮の炎帝', theme: '火', atk: 400, extra: { theme: '火', n: 2 }, n: { burn: 150 },
  monster: onSummon('burn', '【合成: 火のモンスター2体】召喚時：相手に150ダメージ。', (g, c) => g.burn(1 - c.player, c.def.n.burn)) });
def({ id: 'treelord', name: '古樹の大王', theme: '森', atk: 350, extra: { theme: '森', n: 2 }, n: { buff: 100 },
  monster: onSummon('buff', '【合成: 森のモンスター2体】召喚時：自分の場の他のモンスター全てのATKをこのターン+100。', (g, c) => { for (const m of g.p[c.player].field) if (m !== c.mon) g.addMod(m, c.def.n.buff, false); }) });
def({ id: 'netherking', name: '冥界の覇王', theme: '墓', atk: 550, extra: { theme: '墓', n: 3 }, n: { disc: 1 },
  monster: onSummon('removal', '【合成: 墓のモンスター3体】召喚時：相手の手札をランダムに1枚捨てさせる。', (g, c) => g.discardRandom(1 - c.player, c.def.n.disc)) });
def({ id: 'archsage', name: '大賢者', theme: '魔', atk: 350, extra: { theme: '魔', n: 2 }, n: { draw: 1 },
  monster: onSummon('draw', '【合成: 魔のモンスター2体】召喚時：カードを1枚ドローする。', (g, c) => g.draw(c.player, c.def.n.draw)) });
def({ id: 'trapmaster', name: '罠の王', theme: '罠', atk: 350, extra: { theme: '罠', n: 2 }, n: { down: 200 },
  monster: onSummon('debuff', '【合成: 罠のモンスター2体】召喚時：相手の場のATK最大のモンスター1体のATKをこのターン-200。', (g, c) => { const e = g.p[1 - c.player].field.slice().sort((a, b) => g.atk(b) - g.atk(a))[0]; if (e) g.addMod(e, -c.def.n.down, false); }) });
def({ id: 'paladin', name: '万象の聖騎士', theme: '汎', atk: 500, extra: { theme: null, n: 3, maxAtk: 200 }, n: {},
  monster: { kind: 'static', text: '【合成: ATK200以下のモンスター3体】効果なし。', on: {}, resolve: () => {} } });
def({ id: 'nullknight', name: '虚無の聖騎士', theme: '汎', atk: 250, extra: { theme: null, n: 3, maxAtk: 0, aiOnly: true }, n: {},
  monster: { kind: 'static', text: '【合成: ATK0のモンスター3体】効果なし。', on: {}, resolve: () => {} } });
def({ id: 'horde', name: '寄せ集めの兵団', theme: '汎', atk: 300, extra: { theme: null, n: 2, maxAtk: 150 }, n: { max: 100 },
  monster: onSummon('search', '【合成: ATK150以下のモンスター2体】召喚時：デッキからATK100以下のカード1枚を手札に加える。', (g, c) => g.search(c.player, (i) => i.def.atk <= c.def.n.max)) });

/* v3.9e 汎用エクストラ(同名合成): 場の同じ名前の召喚体2体/3体を素材に、効果なしのATK200/300 */
def({ id: 'twinunion', name: '双生の連合体', theme: '汎', atk: 200, extra: { theme: null, n: 2, same: true }, n: {},
  monster: { kind: 'static', text: '【合成: 同名のモンスター2体】効果なし。', on: {}, resolve: () => {} } });
def({ id: 'triunion', name: '三位の連合体', theme: '汎', atk: 300, extra: { theme: null, n: 3, same: true }, n: {},
  monster: { kind: 'static', text: '【合成: 同名のモンスター3体】効果なし。', on: {}, resolve: () => {} } });

/* v3.13 汎用エクストラ: 基本ATK300以上の召喚体2体。このモンスターが破壊されたとき、お互いの山札の上から5枚ずつを墓地へ送る */
def({ id: 'colossus', name: '葬送鴉', theme: '汎', atk: 300, extra: { theme: null, n: 2, minAtk: 300 }, n: { mill: 5 },
  monster: { kind: 'mill', text: '【合成: 基本ATK300以上のモンスター2体】\nこのモンスターが破壊されたとき、お互いの山札の上から5枚ずつを墓地へ送る。', on: { DESTROYED: (g, m, ev) => ev.mon === m }, resolve: (g, c) => { g.mill(c.player, c.def.n.mill); g.mill(1 - c.player, c.def.n.mill); } } });

W3.UNION_DEFS = raw.splice(raw.length - 3);   // 最新(tri)のカードセットにだけ入れる(古い版の収録は変えない)
W3.EXTRA_DEFS = raw;
W3.EXTRA_IDS = raw.map((d) => d.id);
})();
