// dist/index.html を生成(エンジン+カード+調整案+AI+UIを1ファイルに結合)
const fs = require('fs'), path = require('path');
const R = (p) => fs.readFileSync(path.join(__dirname, p), 'utf8').replace(/<\/script/gi, '<\\/script');
// 埋め込みフォント(しっぽり明朝: 使う文字だけに絞った woff2)を dist/fonts にコピー。CSSから fonts/xxx.woff2 で読み込む
{ const fo = path.join(__dirname, '..', 'dist', 'fonts'); fs.rmSync(fo, { recursive: true, force: true }); fs.mkdirSync(fo, { recursive: true }); const fd = path.join(__dirname, 'fonts'); for (const f of fs.existsSync(fd) ? fs.readdirSync(fd) : []) fs.copyFileSync(path.join(fd, f), path.join(fo, f)); }
const artDir = path.join(__dirname, 'art'); const art = {}; const packIds = [];
// 初回表示に必要な札(入門デッキ)だけHTMLに埋め込み、残りは別ファイル(dist/art/<id>.webp)にして必要になった時に読み込む
const CRITICAL = ['stdgear', 'stdporter', 'stdwhelp', 'stdshrink', 'stdrush', 'stdarmor', 'stdgate', 'stdpit', 'stdbrute', 'stdgiant'];   // 初回起動のデッキ(原種の兵団)の絵は埋め込み
const outArt = path.join(__dirname, '..', 'dist', 'art'); fs.rmSync(outArt, { recursive: true, force: true }); fs.mkdirSync(outArt, { recursive: true });
for (const f of fs.existsSync(artDir) ? fs.readdirSync(artDir) : []) if (f.endsWith('.webp')) {
  const id = f.replace('.webp', '');
  if (process.env.EMBED_ALL || (CRITICAL.includes(id) && !process.env.PACK_ART) || (process.env.EMBED_IDS || '').split(',').includes(id)) art[id] = 'data:image/webp;base64,' + fs.readFileSync(path.join(artDir, f)).toString('base64');
  else if (process.env.PACK_ART) packIds.push(id);   // PACK_ART=1: 別ファイルの札絵を、24枚ずつ1つのまとめファイル(dist/pk/pNN.webp)にする(プレビュー公開のファイル数上限512対策。ローカルのfile://ではfetchできないので、既定は従来の個別ファイル)
  else { fs.copyFileSync(path.join(artDir, f), path.join(outArt, f)); art[id] = 'art/' + f + '?h=' + require('crypto').createHash('sha1').update(fs.readFileSync(path.join(artDir, f))).digest('hex').slice(0, 8); }   // 差し替えた絵が確実に届くよう、内容のハッシュを付ける
}
if (process.env.PACK_ART) { for (const d of (/BINDER_UI = false/.test(fs.readFileSync(path.join(__dirname, 'ui.js'), 'utf8')) ? ['art_md'] : ['art_md', 'art_th'])) { const dd = path.join(__dirname, d); const stale = fs.readdirSync(artDir).filter((f) => f.endsWith('.webp') && (!fs.existsSync(path.join(dd, f)) || fs.statSync(path.join(dd, f)).mtimeMs < fs.statSync(path.join(artDir, f)).mtimeMs)); if (stale.length) { console.error(`ui/${d} が古い/不足(${stale.length}枚)。python3 tools/make_derivs.py を実行してください: ` + stale.slice(0, 5).join(',')); process.exit(1); } } }   // 派生画像の作り忘れ防止
fs.rmSync(path.join(__dirname, '..', 'dist', 'pk'), { recursive: true, force: true });   // 通常ビルドでも古いまとめファイルを残さない
const FULL_PER = Math.max(8, Math.ceil(packIds.length / 200));   // 2026-12-26 軽量化: 512pxは拡大表示・演出のときだけ取得するので、まとめを小さく(24枚=約1.7MB → 8枚=約0.6MB)。札が増えてもファイル数が200を超えないよう、枚数に応じて大きくする(公開先のファイル数上限512)
const artPack = {};
if (packIds.length) {
  const pk = path.join(__dirname, '..', 'dist', 'pk'); fs.rmSync(pk, { recursive: true, force: true }); fs.mkdirSync(pk, { recursive: true }); { require('../src/card_numbers.js'); const nm = (globalThis.W3 && globalThis.W3.CARD_NO) || {}; packIds.sort((x, y) => (nm[x] != null ? nm[x] : 99999) - (nm[y] != null ? nm[y] : 99999) || (x < y ? -1 : 1)); globalThis.__NOMAP = nm; }
  for (let i = 0; i < packIds.length; i += FULL_PER) { const bufs = []; const ids24 = packIds.slice(i, i + FULL_PER); for (const id of ids24) bufs.push(fs.readFileSync(path.join(artDir, id + '.webp'))); const all = Buffer.concat(bufs); const name = 'pk/p' + String(i / FULL_PER).padStart(3, '0') + '-' + require('crypto').createHash('sha1').update(all).digest('hex').slice(0, 8) + '.webp'; let off = 0; ids24.forEach((id, k) => { artPack[id] = [name, off, bufs[k].length]; off += bufs[k].length; }); fs.writeFileSync(path.join(__dirname, '..', 'dist', name), all); }   // 札絵が変わるとファイル名も変わる(同名のまま中身だけ変わると、ブラウザの古い保存分と新しいindex.htmlの位置がずれて、絵が出なくなるため)
  fs.rmSync(outArt, { recursive: true, force: true });
}
const FACE_IDS = (() => { const o = { lastknight: 1, luckyrat: 1 }; try { const m = fs.readFileSync(path.join(__dirname, 'ui.js'), 'utf8').match(/const DECK_FACE = (\{[^\n]*?\});/); if (m) for (const v of Object.values(new Function('return ' + m[1])())) o[v] = 1; } catch (e) { console.error('DECK_FACE を読めない(顔絵の集約なし): ' + e.message); } return o; })();
const mkPack = (dir, pre, per) => { const o = {}; if (!packIds.length) return o; const d = path.join(__dirname, dir); const ids = packIds.filter((id) => fs.existsSync(path.join(d, id + '.webp'))); ids.sort((x, y) => (dir === 'art_md' ? (FACE_IDS[x] ? 0 : 1) - (FACE_IDS[y] ? 0 : 1) : 0) || packIds.indexOf(x) - packIds.indexOf(y));   /* 2026-12-26 軽量化: デッキの顔絵は320pxの先頭のまとめに集める(デッキ選択を開いたとき、70以上のデッキの顔のために全まとめを取っていた=約20MB) */
  for (let i = 0; i < ids.length; i += per) { const bufs = [], part = ids.slice(i, i + per); for (const id of part) bufs.push(fs.readFileSync(path.join(d, id + '.webp'))); const all = Buffer.concat(bufs); const name = 'pk/' + pre + String(i / per).padStart(2, '0') + '-' + require('crypto').createHash('sha1').update(all).digest('hex').slice(0, 8) + '.webp'; let off = 0; part.forEach((id, k) => { o[id] = [name, off, bufs[k].length]; off += bufs[k].length; }); fs.writeFileSync(path.join(__dirname, '..', 'dist', name), all); }
  return o; };   // 小さい絵(バインダー用192px)・中くらいの絵(対戦用320px)のまとめファイル
const MID_PER = Math.max(10, Math.ceil(packIds.length / 150));   // 2026-12-26 軽量化: 320pxのまとめは 40枚→10枚(1対戦で取る量が実測で平均4.4MB→2.0MB)。札が増えたらファイル数150以内になるよう大きくする
const BINDER_ON = !/BINDER_UI = false/.test(fs.readFileSync(path.join(__dirname, 'ui.js'), 'utf8'));   // 2026-12-26 軽量化: バインダー非表示の間は 192px のまとめを配らない(起動後に全部先読みしていた)
const thPack = BINDER_ON ? mkPack('art_th', 't', 100) : {}, mdPack = mkPack('art_md', 'm', MID_PER);
const CAP_IMG = { CARD_ART: 96, CARD_MID: 480, CARD_THUMB: 400 }, PER_OF = { CARD_ART: FULL_PER, CARD_MID: MID_PER, CARD_THUMB: 100 };   // 2026-12-26 軽量化: 手元に残す絵の枚数の目安(512px: 96枚≈7MB / 320px: 480枚≈10MB)。1対戦で使う絵は2デッキで平均30枚・最大49枚(実測)なので、それより十分大きく取る。超えたら、使っていない古いまとめから解放する
const ART_CAP = {}; for (const k of Object.keys(CAP_IMG)) ART_CAP[k] = Math.max(4, Math.ceil(CAP_IMG[k] / PER_OF[k]));
const loaderSrc = (PKJ, G) => `(function () { const PK = ${PKJ}, base = globalThis.${G}, ld = {}, ids = Object.keys(base).concat(Object.keys(PK)); let act = 0; const want = {}; const CAP = ${ART_CAP[G] || 8}, useT = {}, done = {}; { const NS = (globalThis.__ARTPKN = globalThis.__ARTPKN || { s: {}, t: 0 }); for (const k in PK) NS.s[PK[k][0]] = 1; if (!NS.t) NS.t = setTimeout(() => { try { if (globalThis.caches) caches.open('w3art-v1').then((c) => c.keys().then((ks) => { ks.forEach((q) => { const m = q.url.match(/pk\\/[^/?]+$/); if (!m || !NS.s[m[0]]) c.delete(q); }); })).catch(() => {}); } catch (e) {} }, 15000); } const TK = (globalThis.__ARTTICK = globalThis.__ARTTICK || { n: 0 }); /* 解放: 読み込み済みのまとめが上限を超えたら、最後に使ったのが古い順に手放す。画面に出ている絵(style や img に blob: のURLが入っているもの)を含むまとめは残す。手放した絵は、次に必要になったとき取り直す(ブラウザの保存分から戻るので通信は増えない) */ const evict = (keep) => { const fl = Object.keys(done).filter((f) => done[f]); if (fl.length <= CAP) return; let live = null; const inUse = (f) => { if (live == null) { live = ''; document.querySelectorAll('[style*="blob:"]').forEach((e) => { live += e.getAttribute('style') + ' '; }); document.querySelectorAll('img').forEach((e) => { if (e.src.indexOf('blob:') === 0) live += e.src + ' '; }); } for (const id in PK) { const u = PK[id][0] === f ? base[id] : null; if (u && u.indexOf('blob:') === 0 && live.indexOf(u) >= 0) return true; } return false; }; fl.sort((a, b) => (useT[a] || 0) - (useT[b] || 0)); let n = fl.length; for (const f of fl) { if (n <= CAP) break; if (f === keep || hiF[f] || inUse(f)) continue; for (const id in PK) { if (PK[id][0] !== f) continue; const u = base[id]; if (u && u.indexOf('blob:') === 0) URL.revokeObjectURL(u); delete base[id]; } done[f] = 0; ld[f] = 0; n--; const dg = (globalThis.__ARTDIAG = globalThis.__ARTDIAG || { pk: {} }); dg.evict = (dg.evict || 0) + 1; } }; const rr = () => { if (!rr.f) rr.f = Date.now(); clearTimeout(rr.t); const go = () => { const U = globalThis.__W3UI; if (U && U.artRefresh) U.artRefresh(); /* 絵だけは、演出中でもその場で差し替える */ if (U && U.App && U.App.busy) { rr.t = setTimeout(go, 300); return; } if ((act || Q.length) && Date.now() - rr.f < 2500) { rr.t = setTimeout(go, 300); return; } rr.f = 0; if (U && U.App && U.App.modal && (U.App.modal.type === 'binder' || U.App.modal.type === 'deck') && U.artRefresh) { U.artRefresh(); return; } if (U && U.render) { const dm = U.App && U.App.modal && U.App.modal.type === 'deckpick' ? document.querySelector('.modal .mb') : null; if (dm) U.App.pickScroll = Math.max(1, dm.scrollTop); U.render(); if (dm) setTimeout(() => { U.App.pickScroll = 0; }, 800); } }; rr.t = setTimeout(go, Math.max(0, Math.min(500, 2500 - (Date.now() - rr.f)))); }; /* 絵の読込完了での再描画は、(1)演出中は待つ(演出中に描くと盤面が一瞬、演出後の状態に飛んで点滅する) (2)読込が続く間は0.5秒ずつまとめて1回にする(札絵ごとに描き直すと、デッキ一覧を開いた直後に何度も点滅する) (3)画像をデコードしてから描く(描いた瞬間に白く抜けない) */ const H = (globalThis.__ARTH = globalThis.__ARTH || { n: 0, k: [] }), hiF = {}, Q = [], pump = () => { while (act < 3 && Q.length) { if (!hiF[Q[0]] && (H.n > 0 || !H.go)) break; act++; run(Q.shift()); } }; H.k.push(pump); if (!H.t) H.t = setTimeout(() => { H.go = 1; H.k.forEach((k) => k()); }, 6000);   /* 最初の画面の絵が揃うまで(最長6秒)、先読みは始めない */ /* 画面に必要な読み込み(hi)が残っている間は、先読み(低優先)を始めない。3種類の絵の間でも共通 */ const load = (f, hi) => { if (ld[f]) { if (hi) { if (!hiF[f]) { hiF[f] = 1; H.n++; } const i = Q.indexOf(f); if (i > 0) { Q.splice(i, 1); Q.unshift(f); } pump(); } return; } ld[f] = 1; if (hi) { hiF[f] = 1; H.n++; Q.unshift(f); } else Q.push(f); pump(); }, run = (f) => { const dg = (globalThis.__ARTDIAG = globalThis.__ARTDIAG || { pk: {} }), d = (dg.pk[f] = dg.pk[f] || { tries: 0 }); d.tries++; const ids2 = Object.keys(PK).filter((id) => PK[id][0] === f), exp = Math.max.apply(null, ids2.map((id) => PK[id][1] + PK[id][2]));
  /* 取得 → 長さ確認 → 先頭と末尾の札をデコードして確認(blob) → だめなら全札をdata URLにして再確認。失敗は理由を __ARTDIAG に残す(メニューの版表示をタップで見られる) */
  const ctl = new AbortController(); setTimeout(() => ctl.abort(), 60000); /* 2026-12-26 軽量化: 取得したまとめは Cache Storage(端末の保存領域)にも置く。解放したあとの取り直しや次回の起動は、通信せずにここから戻す。使えない環境(例外・未対応)では従来どおり通信する。ファイル名に中身のハッシュが入っているので、古い内容が出ることはない */ const net = () => fetch(d.tries > 1 ? f + '?r=' + Date.now() : f, { signal: ctl.signal }); const viaCS = () => { try { if (!globalThis.caches || d.tries > 1) return net(); return caches.open('w3art-v1').then((c) => c.match(f).then((hit) => { if (hit) { d.src = 'cs'; return hit; } return net().then((r2) => { d.src = 'net'; if (r2.ok) { try { c.put(f, r2.clone()).catch(() => {}); } catch (e) {} } return r2; }); })).catch(() => net()); } catch (e) { return net(); } }; viaCS().then((r) => { d.status = r.status; d.type = r.headers.get('content-type'); if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then((buf) => { d.len = buf.byteLength; d.exp = exp; const u8 = new Uint8Array(buf), isW = (k) => u8[k] === 82 && u8[k + 1] === 73 && u8[k + 2] === 70 && u8[k + 3] === 70 && u8[k + 8] === 87 && u8[k + 9] === 69 && u8[k + 10] === 66 && u8[k + 11] === 80;
    /* 配信側が先頭のWebPを書き換えて、5768バイト大きくして届けることがある(スマホのClaudeアプリで確認。2枚目以降の位置がずれて、絵が壊れた)。WebPは先頭(RIFF)に自分の長さを持つので、位置表を使わずに、先頭から順に切り出す。枚数が合わなければ、従来の位置表を使う */
    const ord = ids2.slice().sort((a, b) => PK[a][1] - PK[b][1]); let seg = null; { const sg = []; let q = 0; while (q + 12 <= u8.length && isW(q)) { const n = (u8[q + 4] | (u8[q + 5] << 8) | (u8[q + 6] << 16) | (u8[q + 7] << 24)) >>> 0; sg.push([q, n + 8]); q += n + 8 + (n & 1); } d.segs = sg.length; if (sg.length === ord.length && q === u8.length) seg = sg; }
    if (!seg) { d.head = Array.from(u8.slice(0, 16)).map((x) => x.toString(16).padStart(2, '0')).join(''); d.tail = Array.from(u8.slice(-16)).map((x) => x.toString(16).padStart(2, '0')).join(''); if (buf.byteLength !== exp) throw new Error('長さ不一致 ' + buf.byteLength + '/' + exp); seg = ord.map((id) => [PK[id][1], PK[id][2]]); d.bySeg = 0; } else d.bySeg = 1; const sm = {}; ord.forEach((id, k) => { sm[id] = seg[k]; });
    const mk = (id) => new Blob([buf.slice(sm[id][0], sm[id][0] + sm[id][1])], { type: 'image/webp' }), dec = (u) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im.naturalWidth > 0); im.onerror = () => ok(false); im.src = u; }), toData = (id) => new Promise((ok, ng) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => ng(fr.error || new Error('FileReader')); fr.readAsDataURL(mk(id)); }), probe = [ord[0], ord[ord.length - 1]];
    const asData = () => Promise.all(ids2.map((id) => toData(id).then((u) => [id, u]))).then((a) => { const o = {}; a.forEach((x) => { o[x[0]] = x[1]; }); d.mode = 'data'; return Promise.all(probe.map((id) => dec(o[id]))).then((g) => { if (!g.every(Boolean)) throw new Error('画像として開けない(data)'); return o; }); });
    let urls = null; try { urls = {}; ids2.forEach((id) => { urls[id] = URL.createObjectURL(mk(id)); }); } catch (e) { d.blobErr = String(e && e.message || e); Object.keys(urls || {}).forEach((k) => URL.revokeObjectURL(urls[k])); urls = null; }
    return (urls ? Promise.all(probe.map((id) => dec(urls[id]))).then((g) => (g.every(Boolean) ? (d.mode = 'blob', urls) : (d.fallback = 1, Object.keys(urls).forEach((k) => URL.revokeObjectURL(urls[k])), asData()))) : asData()).then((o) => { ids2.forEach((id) => { base[id] = o[id]; }); done[f] = 1; if (!useT[f]) useT[f] = ++TK.n; evict(f); const hit = ids2.filter((id) => want[id]); if (hit.length) Promise.all(hit.map((id) => { const i2 = new Image(); i2.src = base[id]; return i2.decode ? i2.decode().catch(() => {}) : 0; })).then(() => { hit.forEach((id) => { delete want[id]; }); rr(); }); }); }).catch((e) => { ld[f] = 0; ld[f + '#err'] = (ld[f + '#err'] || 0) + 1; try { if (globalThis.caches) caches.open('w3art-v1').then((c) => c.delete(f)).catch(() => {}); } catch (e2) {} globalThis.__ARTERR = f + ': ' + (e && e.message || e); if (ld[f + '#err'] <= 3) setTimeout(() => load(f, true), 1500 * ld[f + '#err']); else { let d = document.getElementById('arterr'); if (!d) { d = document.createElement('div'); d.id = 'arterr'; d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99999;font:11px monospace;background:#400;color:#fff;padding:2px 6px;opacity:.85'; document.body.appendChild(d); } d.textContent = '札絵の読込失敗 ' + globalThis.__ARTERR + ' (メニューの版表示をタップで詳細)'; } }).finally(() => { act--; if (hiF[f]) { hiF[f] = 0; H.n--; if (H.n <= 0) { H.go = 1; H.k.forEach((k) => k()); } } pump(); }); }; /* 2026-12-26 軽量化: 192pxの全まとめの先読みは廃止(起動のたびに約8MB・900枚分のBlobを作っていた) */ globalThis.${G} = new Proxy(base, { get(t, k) { if (typeof k !== 'string') return t[k]; if (PK[k]) useT[PK[k][0]] = ++TK.n; if (k in t) return t[k]; if (PK[k]) { if (!globalThis.__ARTPRE) want[k] = 1; load(PK[k][0], !(globalThis.__ARTLOW || globalThis.__ARTPRE)); }   /* __ARTPRE: 先読みだけ(再描画を起こさず、後回し) */ return undefined; }, has(t, k) { return k in t || k in PK; }, ownKeys() { return ids; }, getOwnPropertyDescriptor(t, k) { return (k in t || k in PK) ? { enumerable: true, configurable: true, value: t[k] } : undefined; } }); })();`;
const uiDir = path.join(artDir, 'ui'); const uiArt = {};
/* UI素材(UI_ART)の出し方(2026-12-27 初回読み込みの軽量化・案4):
 *   logo            … どの画面からも使っていないので、本体に入れない(ファイルは ui/art/ui/logo.webp に残す)
 *   menu_bg_p / _l  … メニューの背景(縦・横)。既定(本番)では dist/ui/<名前>.webp に出し、index.html には 'ui/<名前>.webp?h=<内容のハッシュ8桁>' だけを書く。
 *                     メニューを開いたとき(html.onmenu)に、画面の向きに合う1枚だけをブラウザが取りに行く。取れなければ、背景は地の色のまま。
 *   PACK_ART=1(プレビュー)・EMBED_ALL=1・EMBED_UI=1 のときは、これまでどおり index.html に埋め込む。
 *   そのほか(ボタン・アイコン・ドット絵・演出など)は、これまでどおり埋め込み。 */
const UI_UNUSED = new Set(['logo']); const UI_LAZY = new Set(['menu_bg_p', 'menu_bg_l']);
const UI_EMBED = !!(process.env.EMBED_ALL || process.env.EMBED_UI || process.env.PACK_ART);
const outUi = path.join(__dirname, '..', 'dist', 'ui'); fs.rmSync(outUi, { recursive: true, force: true });
for (const f of fs.existsSync(uiDir) ? fs.readdirSync(uiDir).sort() : []) if (f.endsWith('.webp')) {
  const k = f.replace('.webp', ''); if (UI_UNUSED.has(k)) continue; const buf = fs.readFileSync(path.join(uiDir, f));
  if (UI_LAZY.has(k) && !UI_EMBED) { fs.mkdirSync(outUi, { recursive: true }); fs.copyFileSync(path.join(uiDir, f), path.join(outUi, f)); uiArt[k] = 'ui/' + f + '?h=' + require('crypto').createHash('sha1').update(buf).digest('hex').slice(0, 8); }
  else uiArt[k] = 'data:image/webp;base64,' + buf.toString('base64');
}
const bgDir = path.join(artDir, 'bg'); const bgArt = {};
/* 背景(BG_ART)の出し方(2026-12-27 初回読み込みの軽量化・案1):
 *   既定(本番)        … dist/bg/<名前>.webp に出し、index.html には 'bg/<名前>.webp?h=<内容のハッシュ8桁>' だけを書く(版付きURL。絵を差し替えるとURLが変わる)
 *   PACK_ART=1(プレビュー) … dist/bg/<名前>.webp に出し、'bg/<名前>.webp'(これまでと同じ。公開先のファイル名を変えない)
 *   EMBED_ALL=1 / EMBED_BG=1 … index.html に埋め込む(1ファイルで動く版。EMBED_BG は背景だけを元の埋め込みに戻すときに使う) */
const BG_EMBED = !!(process.env.EMBED_ALL || process.env.EMBED_BG);
const outBg = path.join(__dirname, '..', 'dist', 'bg'); fs.rmSync(outBg, { recursive: true, force: true }); if (!BG_EMBED) fs.mkdirSync(outBg, { recursive: true });
for (const f of fs.existsSync(bgDir) ? fs.readdirSync(bgDir).sort() : []) if (f.endsWith('.webp')) {
  const k = f.replace('.webp', ''), buf = fs.readFileSync(path.join(bgDir, f));
  if (BG_EMBED) bgArt[k] = 'data:image/webp;base64,' + buf.toString('base64');
  else { fs.copyFileSync(path.join(bgDir, f), path.join(outBg, f)); bgArt[k] = 'bg/' + f + (process.env.PACK_ART ? '' : '?h=' + require('crypto').createHash('sha1').update(buf).digest('hex').slice(0, 8)); }
}
const frDir = path.join(artDir, 'frames'); const frames = {}; const frameImgs = {};
if (fs.existsSync(path.join(frDir, 'frames.json'))) { const meta = JSON.parse(fs.readFileSync(path.join(frDir, 'frames.json'), 'utf8')); for (const th in meta) { const id = meta[th].id; if (!frameImgs[id]) frameImgs[id] = 'data:image/webp;base64,' + fs.readFileSync(path.join(frDir, id + '.webp')).toString('base64'); frames[th] = { id, win: meta[th].win, filter: meta[th].filter || '' }; } }
const html = `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>一枚三役カードバトル｜無料ブラウザ対戦カードゲーム(登録不要・一人でCPU戦)</title><style>${R('style.css')}</style></head>
<body><div id="app"></div>
<script>${R('../src/engine.js')}</script>
<script>${R('../src/cards.js')}</script>
<script>${R('../src/cards_ext.js')}</script>
<script>${R('../src/cards_weak.js')}</script>
<script>${R('../src/cards_late.js')}</script>
<script>${R('../src/cards_wipe.js')}</script>
<script>${R('../src/cards_extra.js')}</script>
<script>${R('../src/cards_six.js')}</script>
<script>${R('../src/cards_counter.js')}</script>
<script>${R('../src/cards_mecha.js')}</script>
<script>${R('../src/cards_puppet.js')}</script>
<script>${R('../src/cards_witch.js')}</script>
<script>${R('../src/cards_ai.js')}</script>
<script>${R('../src/custom.js')}</script>
<script>${R('../src/cards_board.js')}</script>
<script>${R('../src/cards_wheel.js')}</script>
<script>${R('../src/cards_gods.js')}</script>
<script>${R('../src/cards_maze.js')}</script>
<script>${R('../src/cards_chess.js')}</script>
<script>${R('../src/cards_garden.js')}</script>
<script>${R('../src/cards_dolls.js')}</script>
<script>${R('../src/cards_answer.js')}</script>
<script>${R('../src/cards_legacy.js')}</script>
<script>${R('../src/cards_silver.js')}</script>
<script>${R('../src/cards_black.js')}</script>
<script>${R('../src/cards_overload.js')}</script>
<script>${R('../src/cards_copycat.js')}</script>
<script>${R('../src/cards_uroboros.js')}</script>
<script>${R('../src/cards_zerograve.js')}</script>
<script>${R('../src/cards_hunter.js')}</script>
<script>${R('../src/cards_clock.js')}</script>
<script>${R('../src/cards_sand.js')}</script>
<script>${R('../src/cards_curse.js')}</script>
<script>${R('../src/cards_tri.js')}</script>
<script>${R('../src/cards_kg.js')}</script>
<script>${R('../src/cards_fd.js')}</script>
<script>${R('../src/cards_ann.js')}</script>
<script>${R('../src/cards_rs.js')}</script>
<script>${R('../src/cards_ew.js')}</script>
<script>${R('../src/cards_tt.js')}</script>
<script>${R('../src/cards_tea.js')}</script>
<script>${R('../src/cards_stage.js')}</script>
<script>${R('../src/cards_trump.js')}</script>
<script>${R('../src/cards_post.js')}</script>
<script>${R('../src/cards_hs.js')}</script>
<script>${R('../src/cards_val.js')}</script>
<script>${R('../src/cards_me.js')}</script>
<script>${R('../src/cards_illusion.js')}</script>
<script>${R('../src/cards_nc.js')}</script>
<script>${R('../src/cards_res.js')}</script>
<script>${R('../src/cards_babel.js')}</script>
<script>${R('../src/cards_std.js')}</script>
<script>${R('../src/cards_echo.js')}</script>
<script>${R('../src/cards_luna.js')}</script>
<script>${R('../src/cards_arena.js')}</script>
<script>${R('../src/cards_eater.js')}</script>
<script>${R('../src/cards_dimension.js')}</script>
<script>${R('../src/cards_sb.js')}</script>
<script>${R('../src/cards_im.js')}</script>
<script>${R('../src/cards_oc.js')}</script>
<script>${R('../src/cards_ct.js')}</script>
<script>${R('../src/cards_lq.js')}</script>
<script>${R('../src/cards_bs.js')}</script>
<script>${R('../src/cards_sh.js')}</script>
<script>${R('../src/cards_pt.js')}</script>
<script>${R('../src/cards_kd.js')}</script>
<script>${R('../src/cards_rb.js')}</script>
<script>${R('../src/cards_ag.js')}</script>
<script>${R('../src/cards_kx.js')}</script>
<script>${R('../src/cards_wb.js')}</script>
<script>${R('../src/cards_fa.js')}</script>
<script>${R('../src/cards_rw.js')}</script>
<script>${R('../src/cards_rn.js')}</script>
<script>${R('../src/cards_tk.js')}</script>
<script>${R('../src/collection.js')}</script>
<script>${R('../src/text_short.js')}</script>
<script>${R('../src/deck_ruby.js')}</script>
<script>${R('../src/deck_eval.js')}</script>
<script>${R('../src/card_numbers.js')}</script>
<script>${R('../src/balance_v1_1.js')}</script>
<script>${R('../src/balance_v1_2.js')}</script>
<script>${R('../src/balance_v1_3.js')}</script>
<script>${R('../src/balance_v1_4.js')}</script>
<script>${R('../src/balance_v1_5.js')}</script>
<script>${R('../src/balance_v1_6.js')}</script>
<script>${R('../src/balance_v1_7.js')}</script>
<script>${R('../src/balance_v1_8.js')}</script>
<script>${R('../src/balance_v1_9.js')}</script>
<script>${R('../src/balance_v2_0.js')}</script>
<script>${R('../src/balance_v2_1.js')}</script>
<script>${R('../src/balance_v2_2.js')}</script>
<script>${R('../src/balance_v2_3.js')}</script>
<script>${R('../src/balance_v2_4.js')}</script>
<script>${R('../src/balance_v2_5.js')}</script>
<script>${R('../src/balance_v2_6.js')}</script>
<script>${R('../src/balance_v2_7.js')}</script>
<script>${R('../src/balance_v2_8.js')}</script>
<script>${R('../src/balance_v2_9.js')}</script>
<script>${R('../src/balance_v3_0.js')}</script>
<script>${R('../src/balance_v3_1.js')}</script>
<script>${R('../src/balance_v3_2.js')}</script>
<script>${R('../src/balance_v3_3.js')}</script>
<script>${R('../src/balance_v3_4.js')}</script>
<script>${R('../src/balance_v3_5.js')}</script>
<script>${R('../src/balance_v3_6.js')}</script>
<script>${R('../src/balance_v3_7.js')}</script>
<script>${R('../src/balance_v3_8.js')}</script>
<script>${R('../src/balance_v3_9.js')}</script>
<script>${R('../src/ai.js')}</script>
<script>globalThis.CARD_ART = ${JSON.stringify(art)}; ${Object.keys(artPack).length ? 'globalThis.CARD_THUMB = {}; globalThis.CARD_MID = {};' + loaderSrc(JSON.stringify(artPack), 'CARD_ART') + (Object.keys(thPack).length ? loaderSrc(JSON.stringify(thPack), 'CARD_THUMB') : '') + (Object.keys(mdPack).length ? loaderSrc(JSON.stringify(mdPack), 'CARD_MID') : '') : ''} globalThis.UI_ART = ${JSON.stringify(uiArt)}; globalThis.BG_ART = ${JSON.stringify(bgArt)}; globalThis.FRAMES = ${JSON.stringify(frames)}; globalThis.FRAME_IMGS = ${JSON.stringify(frameImgs)};</script>
<script>${R('ui.js')}</script>
</body></html>`;
fs.mkdirSync(path.join(__dirname, '../dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '../dist/index.html'), html);
console.log('dist/index.html', html.length, 'bytes');
