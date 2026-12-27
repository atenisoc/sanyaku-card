/* カード通し番号の採番: node tools/assign_numbers.js
 * src/card_numbers.js(id → 番号)を読み、まだ番号のない札に、末尾から連番を振って書き戻す。
 * 一度ついた番号は変えない・詰め直さない(「No.123の効果を直して」という指示を、あとからも確実に通すため)。
 * 新しいデッキ(新しい cards_*.js)を足したら、下の OPTS にそのフラグを足してから、もう一度実行する。 */
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '..', 'src');
const build = fs.readFileSync(path.join(__dirname, '..', 'ui', 'build.js'), 'utf8');
const files = [...build.matchAll(/R\('\.\.\/src\/([a-z0-9_]+\.js)'\)/g)].map((m) => m[1]).filter((f) => !/^balance_/.test(f) && f !== 'card_numbers.js' && f !== 'test_cards.js');
for (const f of [...new Set(files)]) require(path.join(src, f));
const W3 = globalThis.W3;
const bal = fs.readdirSync(src).filter((f) => /^balance_v\d+_\d+\.js$/.test(f)).sort((a, b) => { const k = (s) => s.match(/(\d+)_(\d+)/).slice(1).map(Number); const [x, y] = [k(a), k(b)]; return x[0] - y[0] || x[1] - y[1]; }).pop();
const label = 'v' + bal.match(/v(\d+)_(\d+)/).slice(1).join('.');
const OPTS = { ext: true, weak: true, late: true, wipe: true, extra: true, six: true, counter: true, mecha: true, puppet: true, witch: true, ai: true, board: true, wheel: true, maze: true, chess: true, garden: true, dolls: true, answer: true, legacy: true, silver: true, black: true, overload: true, copycat: true, uroboros: true, zerograve: true, hunter: true, clock: true, sand: true, curse: true, tri: true };
const B = W3.buildCards(require(path.join(src, bal)), label, OPTS);
const file = path.join(src, 'card_numbers.js');
let cur = {}; if (fs.existsSync(file)) { const m = fs.readFileSync(file, 'utf8').match(/CARD_NO = (\{[\s\S]*?\});/); if (m) cur = JSON.parse(m[1]); }
let next = Math.max(0, ...Object.values(cur)) + 1, added = 0;
const order = W3.THEME_ORDER; const list = Object.values(B.map).filter((d) => !d.token && !d.custom && d.theme).sort((a, b) => (order.indexOf(a.theme) - order.indexOf(b.theme)));   // sort は安定なので、同じテーマ内は定義順
for (const d of list) if (cur[d.id] == null) { cur[d.id] = next++; added++; }
const body = '/* カード通し番号(デッキ構築画面の表示用)。tools/assign_numbers.js が追記する。一度ついた番号は変更しない。 */\n(function () { const W3 = (globalThis.W3 = globalThis.W3 || {}); W3.CARD_NO = ' + JSON.stringify(cur) + ';\n})();\n';
fs.writeFileSync(file, body);
console.log(`${label}: ${list.length}枚中 新規採番 ${added}枚 (最大No.${next - 1})`);
