/* 登録もれチェック: カードやデッキを足したあと、必要な場所すべてに登録されているかを調べる。
 *   node tools/check_registry.js            全カード・全デッキを調べる(問題があれば終了コード1)
 *   node tools/check_registry.js <id> ...   指定したカードID・デッキIDだけを、くわしく表示する
 * 生成AIに拡張を頼むときは「このチェックと node test/run_tests.js が通ること」を完成の条件にするとよい。
 * Registry check: after adding a card or a deck, verify it is registered everywhere it must be. */
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const build = read('ui/build.js'), ui = read('ui/ui.js');
const files = [...build.matchAll(/R\('\.\.\/src\/([a-z0-9_]+\.js)'\)/g)].map((m) => m[1]);
const ctx = vm.createContext({ console, Math, Date, JSON, Array, Object, Map, Set, Number, String, Symbol, Promise, RegExp, Error, Infinity, NaN, parseInt, parseFloat, isNaN, Uint8Array, Int32Array, Float64Array, Uint32Array, process, setTimeout, clearTimeout });
ctx.globalThis = ctx; ctx.global = ctx; ctx.window = undefined; ctx.SHOW_BOARD = false;
for (const f of files) vm.runInContext(read('src/' + f), ctx, { filename: f });
const W3 = ctx.W3;
// 最新版のカード一覧は、画面(ui.js)が使っているのと同じ式で作る
const vers = [...ui.matchAll(/'(v[0-9.]+)': (W3\.buildCards\((?:null|W3\.PATCH_[A-Z0-9]+), '[^']+'(?:, \{[^}]*\})?\))/g)];
if (!vers.length) { console.error('ui/ui.js から buildCards の式を読めませんでした'); process.exit(2); }
const latest = vers[vers.length - 1]; const C = vm.runInContext(latest[2], ctx);
const decks = W3.deckPresets(...Array(40).fill(true));
const NO = W3.CARD_NO || {}, RUBY = W3.DECK_RUBY || {}, BLURB = W3.DECK_BLURB || {};
const line = (re) => { const m = ui.match(re); return m ? m[0] : ''; };
const deckNoLine = line(/const DECK_NO = \{[^\n]*/), groupLine = line(/const DECK_GROUPS = \[[^\n]*/);
const infoHas = (k) => new RegExp('\\n  ' + k + ': \\[').test(ui);
const artDir = path.join(root, 'ui', 'art'); const art = fs.existsSync(artDir) ? new Set(fs.readdirSync(artDir)) : new Set();
const HIDDEN = new Set(['tutorial', 'custom', 'random', 'optima', 'board']);   // 一覧に出さない特別なデッキ
const NO_RUBY = new Set(['berserk', 'shield', 'proto', 'kodoku', 'reboot']);   // 読みを付けない決まりのデッキ(test/run_tests.js の読みのテストと同じ)
const ODD_SIZE = new Set(['overcopy']);   // 30枚ではない特別なデッキ
const inDeck = new Set(); for (const k of Object.keys(decks)) for (const id of decks[k].ids || []) inDeck.add(id);
const FULL_ART = art.size > 300;   // 絵が全部そろったツリーのときだけ、絵の不足を知らせる(公開リポジトリは入門デッキの絵だけ)

function checkCard(id) {
  const d = C.map[id]; const err = [], warn = [];
  if (!d) return { err: ['カードが見つかりません(src/cards_*.js に定義があるか、ui/build.js がそのファイルを読んでいるか)'], warn };
  if (typeof NO[id] !== 'number' && (inDeck.has(id) || d.extra || (d.magic && d.trap && !d.token))) err.push('カード番号がありません → src/card_numbers.js に "' + id + '": <番号> を足す(または node tools/assign_numbers.js)');
  if (!d.name) err.push('name がありません');
  if (typeof d.atk !== 'number') err.push('atk が数値ではありません');
  if (!d.monster || !d.monster.text) err.push('monster.text(召喚の効果文)がありません');
  if (!d.extra && !d.token) { if (!d.magic || !d.magic.text) err.push('magic.text(呪文の効果文)がありません'); if (!d.trap || !d.trap.text) err.push('trap.text(仕掛けの効果文)がありません'); if (d.trap && !d.trap.trig) err.push('trap.trig(仕掛けのきっかけ)がありません'); }
  if (FULL_ART && !art.has((d.artId || id) + '.webp')) warn.push('絵がありません(ui/art/' + (d.artId || id) + '.webp)。無くても動きます(テーマの文字で表示)');
  return { err, warn, d };
}
function checkDeck(k) {
  const P = decks[k]; const err = [], warn = [];
  if (!P) return { err: ['デッキが見つかりません(src/ai.js のデッキ一覧に ' + k + ': { name, ids } があるか)'], warn };
  if (!P.name) err.push('name がありません');
  if (k === 'board' && !C.map[(P.ids || [])[0]]) return { err, warn, P, ex: [] };   // ボードゲームのデッキは、いまは無効(カードを読み込んでいない)
  if (!ODD_SIZE.has(k) && (!Array.isArray(P.ids) || P.ids.length !== 30)) err.push('30枚ではありません(' + (P.ids ? P.ids.length : 0) + '枚)');
  const cnt = {}; for (const id of P.ids || []) cnt[id] = (cnt[id] || 0) + 1;
  for (const [id, n] of Object.entries(cnt)) { if (!C.map[id]) err.push('存在しないカード: ' + id); else if (C.map[id].extra) err.push('エクストラの札がメインに入っています: ' + id); if (n > 3) err.push('同名4枚以上: ' + id + '×' + n); }
  if (!HIDDEN.has(k)) {
    if (!new RegExp('[{ ,]' + k + ': \\d+').test(deckNoLine)) err.push('デッキ番号がありません → ui/ui.js の DECK_NO に ' + k + ': <番号>');
    if (!groupLine.includes("'" + k + "'")) err.push('一覧の分類に入っていません → ui/ui.js の DECK_GROUPS に \'' + k + '\'');
    if (!infoHas(k)) warn.push('説明文がありません → ui/ui.js の DECK_INFO に ' + k + ': [\'一言\', \'動かし方\', ...]');
    if (!RUBY[k] && !NO_RUBY.has(k)) err.push('デッキ名の読みがありません → src/deck_ruby.js に ' + k + ': \'カタカナ\'');
    if (!BLURB[k]) warn.push('短い紹介文がありません → src/ai.js の W3.DECK_BLURB.' + k);
  }
  let ex = []; try { ex = W3.pickExtrasFor(k, P.ids, C.map, W3.mulberry32(1), 10); } catch (e) { err.push('エクストラの選択で例外: ' + e.message); }
  return { err, warn, P, ex };
}

const args = process.argv.slice(2); let bad = 0, warns = 0;
if (args.length) {
  for (const a of args) {
    if (decks[a]) { const r = checkDeck(a); console.log(`[デッキ] ${a} ${r.P ? r.P.name : ''}`); if (r.P) { const cnt = {}; for (const id of r.P.ids) cnt[id] = (cnt[id] || 0) + 1; console.log('  メイン: ' + Object.entries(cnt).map(([id, n]) => (C.map[id] ? C.map[id].name : id) + '×' + n).join('、')); console.log('  エクストラ: ' + (r.ex.map((id) => C.map[id].name).join('、') || 'なし')); } for (const e of r.err) { console.log('  × ' + e); bad++; } for (const w of r.warn) console.log('  △ ' + w); if (!r.err.length) console.log('  ○ 登録OK'); }
    else { const r = checkCard(a); console.log(`[カード] ${a} ${r.d ? r.d.name + ' (No.' + (NO[a] == null ? 'なし' : NO[a]) + '・ATK' + r.d.atk + ')' : ''}`); if (r.d) for (const role of ['monster', 'magic', 'trap']) if (r.d[role] && r.d[role].text) console.log('  ' + ({ monster: '召喚', magic: '呪文', trap: '仕掛け' })[role] + ': ' + String(r.d[role].text).replace(/\n/g, ' / ')); for (const e of r.err) { console.log('  × ' + e); bad++; } for (const w of r.warn) console.log('  △ ' + w); if (!r.err.length) console.log('  ○ 登録OK'); }
  }
} else {
  for (const id of Object.keys(C.map)) { const r = checkCard(id); for (const e of r.err) { console.log(`× カード ${id}: ${e}`); bad++; } warns += r.warn.length; }
  for (const k of Object.keys(decks)) { const r = checkDeck(k); for (const e of r.err) { console.log(`× デッキ ${k}: ${e}`); bad++; } for (const w of r.warn) { if (!/絵/.test(w)) console.log(`△ デッキ ${k}: ${w}`); warns++; } }
  console.log(`カード ${Object.keys(C.map).length}枚・デッキ ${Object.keys(decks).length}個を調べました(カード表の版 ${latest[1]}。ゲームの版表示とは別の番号です)。問題 ${bad}件、注意 ${warns}件。`);
}
process.exit(bad ? 1 : 0);
