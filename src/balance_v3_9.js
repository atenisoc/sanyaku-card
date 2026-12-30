/* v3.9 = v3.8 + 新デッキ3種(cards_tri.js): 矛盾する世界(逆) / 一閃の剣豪(閃) / 墨影の妖(墨)。数値調整は cards_tri.js の n と、ここの NEW に書く(元定義は不変)。
 * 環境変数 V39 (JSON)で追加の上書きを試せる(検証用): {"id":{"atk":100,"n":{...}}} */
(function () {
const isNode = typeof require !== 'undefined' && typeof module !== 'undefined';
if (isNode) { require('./engine.js'); require('./cards.js'); require('./cards_ext.js'); }
const W3 = globalThis.W3;
const base = isNode ? require('./balance_v3_8.js') : W3.PATCH_V38;
const patch = {}; for (const k in base) patch[k] = Object.assign({}, base[k], { n: Object.assign({}, base[k].n) });
const NEW = {
  /* 汎用シリーズ(効果が強いので全員ATK10)と、番号指定のATK・効果調整(2026-11-02) */
  merchant: { atk: 10, magic: { text: '手札を1枚捨て、カードを2枚ドローする。(同名1ターン1度)', can: (g, c) => g.p[c.player].hand.length >= 2 && g.p[c.player].merchM !== g.turn, resolve: (g, c) => { g.p[c.player].merchM = g.turn; if (!g.p[c.player].hand.length) return; g.discard(c.player, 1); g.draw(c.player, 2); } } },
  guide: { atk: 10, n: { search: 50 } },   // v3.14 No.014 森の案内人: ATK175→10、サーチ範囲ATK250以下→50以下(森林展開が強すぎるため)
  svace: { monster: { static: {}, text: '①自分の他のモンスターは攻撃できない。(攻撃は毎ターン1体まで)\n②相手の場でATKが最も高い召喚体にしか攻撃できない。相手の召喚体がいなければ直接攻撃できる。\n③戦闘で相手の召喚体を破壊したとき(相打ちを除く)、相手の場の残りの召喚体をすべて効果破壊する。\n④水銀竜は、召喚体との戦闘で相手に与えるダメージが半分になる。(直接攻撃は満額)' } },   // v3.14 No.239 水銀の覇竜: ナーフ。「攻撃宣言時、相手は攻撃時の仕掛けを発動できない」(仕掛け封殺)を削除
  hunter: { retired: true },   // v3.14 No.013 森の狩人: 汎用性が強いため、いったん廃止(復活は retired を外す)
  herald: { retired: true },   // No.061 戦場の伝令: 強すぎるため廃止(札の一覧・デッキから消える)
  horde: { n: { max: 10 }, extra: { same: true, zgt: true }, monster: { text: '【合成: ATK200以下の同名モンスター2体】召喚時：デッキからATK10以下のカード1枚を手札に加える。' } },
  traveler: { atk: 10 }, arbiter: { atk: 10 }, golem: { atk: 100 }, bellkeeper: { atk: 10, monster: { text: '召喚時：自分の場の他のモンスターが相手より少ないなら、相手のATK最小のモンスター1体を破壊する。', target: (g, c) => { const e = g.p[1 - c.player].field.filter((m) => !g.immune(m)); if (!e.length || g.p[c.player].field.length - 1 >= g.p[1 - c.player].field.length) return []; return [e.slice().sort((a, b) => g.atk(a) - g.atk(b))[0]]; } } , magic: { text: '手札を1枚捨てて発動できる。相手の場のモンスターが自分より多いとき、双方の場のモンスターを全て破壊する。(効果破壊・プレイヤーダメージなし)', can: (g, c) => g.p[c.player].hand.length >= 2 && g.p[1 - c.player].field.length >= 2 && g.p[1 - c.player].field.length >= g.p[c.player].field.length + c.def.n.sGap, resolve: (g, c) => { if (!g.p[c.player].hand.length) return; g.discard(c.player, 1); for (const m of [...g.p[1 - c.player].field, ...g.p[c.player].field]) g.destroy(m, 'effect'); } } }, underdog: { atk: 10 }, luckyrat: { atk: 10, n: { dMax: 2 }, magic: { text: '手札を全てランダムに捨て、捨てた枚数と同じ枚数ドローする。(上限2枚)', resolve: (g, c) => { const n = g.p[c.player].hand.length; g.discardRandom(c.player, n); g.draw(c.player, Math.min(n, c.def.n.dMax)); } } }, mirrorwall: { atk: 0, monster: { text: '召喚時：相手の場のモンスターが2体以上のとき、相手のATK最小のモンスター1体を破壊する。(同名1ターン1度)', target: (g, c) => { const F = g.p[1 - c.player].field; if (F.length < 2) return []; const e = F.filter((m) => !g.immune(m)).sort((a, b) => g.atk(a) - g.atk(b)); return e.length ? [e[0]] : []; } } }, sanctuary: { atk: 150 }, mercenary: { atk: 0, magic: { text: '自分の手札が1枚以下のとき、カードを2枚ドローする。', can: (g, c) => g.p[c.player].hand.length <= 1 } }, lastknight: { atk: 10 },
  shieldbearer: { atk: 10, n: { heal: 100 }, monster: { text: '召喚時：自分のHPを100回復する。(同名1ターン1度)' } },   // No.069 召喚時の回復 400→100
  hourglass: { atk: 10, n: { sMill: 5 }, magic: { text: '相手の山札が20枚以下のとき、相手の山札の上から5枚を墓地へ送る。' } },       // No.067 呪文のデッキ破壊 8→5
  xovangel: { atk: 200 }, xuruboros: { atk: 280 }, xvice: { atk: 150 }, gleviathanos: { atk: 400 }, netherking: { atk: 300 },   // No.269 / 294 / 082 / 160 / 033
  thunder: { atk: 100 },                         // No.006
  /* 矛盾する世界: 初期案(仕様どおりのATK)では勝率13.8%(HARD, 2160局)。不利条件は77%のターンで成立しているのに、ATKが低すぎて押し切られていた。
   * 下級のATKを+50前後・条件成立時の上昇を+200・エクストラを+50〜100にして、観測者の手札差の条件を3枚→1枚に(3枚差は自分のメインフェイズでほぼ起きず、能力が0.00回/局だった)。→ 38%台 */
  pdupside: { atk: 100, n: { up: 200 } }, pdwitness: { atk: 100 }, pdking: { atk: 100, n: { up: 200 } }, pdknight: { atk: 200 },
  /* No.087〜102(傀儡支配・魔女)は全てATK100 */
  ptmaster: { atk: 100 }, mirrorwitch: { atk: 100 }, soulpuppet: { atk: 100 }, jester: { atk: 100 }, pactdemon: { atk: 100 }, bindpriest: { atk: 100 }, cloner: { atk: 100 }, puppetqueen: { atk: 100 },
  wshion: { atk: 100 }, wguren: { atk: 100 }, wfrost: { atk: 100 }, wherb: { atk: 100 }, wmoon: { atk: 100 }, wcat: { atk: 100 }, wraven: { atk: 100 }, wgrand: { atk: 100 },
  captain: { atk: 100 }, apprentice: { atk: 50 },   /* v3.9e 伏兵の隊長 250→100、罠師の弟子 150→50 */
  sdking: { monster: { text: '召喚時：デッキから資源1体を手札に加える。(同名1ターン1度)\n【能力】自分ターン中、何度でも、自分の場の資源1体を除外して、その資源の【消費】の効果を発動する。', ability: { label: '資源1体を除外して、その【消費】を発動', multi: true, can: (g, m) => W3.sdSacrable(g, m.owner).length > 0, resolve: (g, m) => { W3.sdSac(g, m.owner, { def: m.def, k: 'M' }); } } } },   /* v3.9i 管理者MOTHER: 【能力】の1ターン1回の制限をなくす */
  nullknight: { atk: 250 },
  paladin: { atk: 250, extra: { maxAtk: 100 }, monster: { text: '【合成: ATK100以下のモンスター3体】効果なし。' } },   /* v3.9c 万象の聖騎士の素材: ATK150以下 → 100以下 */
  /* v3.9f ATK調整: No.149 アザルグ380→100、No.085 トリニティ・No.086 オメガ375→300、No.266 アカシア350→200、No.355 血呪の大釘300→250、No.040 嵐を呼ぶ者250→150、No.248 黄金の覇竜250→200 */
  xlazarg: { atk: 100 }, xtrinity: { atk: 300 }, xomega: { atk: 300 }, xovakasha: { atk: 200 }, xcrking: { atk: 250 }, stormcaller: { atk: 150 }, bkace: { atk: 200 },
  /* v3.9g 終わらぬ戦線: ATK0の下級(衛生兵・補給部隊・徴兵官・通信兵)は一律ATK50 */
  rsinf: { atk: 50 }, rsrepair: { atk: 50 }, rscomm: { atk: 50 }, rseng: { atk: 50 }, rsmsg: { atk: 50 }, rsshield: { atk: 50 }, rssniper: { atk: 50 }, rslast: { atk: 50 },
  ewinf: { atk: 100 }, ewarmor: { atk: 100 }, ewcmd: { atk: 100 }, ewcharge: { atk: 100 }, ewmedic: { atk: 100 }, ewsupply: { atk: 100 }, ewdraft: { atk: 100 }, ewradio: { atk: 100 },
  /* v3.9h(2026-11-04): 冥界の門番の呪文は「全て除外」→「2枚除外」(墓地デッキへの一撃が大きすぎる)。骸骨兵はATK200→100、蘇生(呪文・仕掛け)は手札1枚を捨てるコスト付き */
  gatekeeper: { atk: 100, magic: { text: '相手の墓地のカード2枚を除外する。', can: (g, c) => g.p[1 - c.player].grave.length > 0,
    resolve: (g, c) => { for (let k = 0; k < 2; k++) { const gr = g.p[1 - c.player].grave; if (!gr.length) break; const pk = g.pick(c.player, 'banishFoe', '除外する相手の墓地のカード', W3.uniqById(gr)); g.banishInst(gr.find((i) => i.id === pk.id)); } } } },
  skeleton: { atk: 100, n: { sMax: 250, tMax: 300 },   // 説明文(ATK250以下/300以下)と実際の上限を一致させる(v3.15レビュー)
    magic: { text: '手札1枚を捨てる。自分の墓地のATK250以下のカード1枚を場に出す。', can: (g, c) => g.canSummon(c.player) && g.p[c.player].hand.length >= 2,
      resolve: (g, c) => { if (!g.p[c.player].hand.length) return; g.discard(c.player, 1); g.reviveInst(c.player, c.target); } },
    trap: { text: '自分のモンスターが破壊された時：手札1枚を捨てて、墓地のATK300以下のカード1枚を場に出す。', cond: (g, c) => c.ev.player === c.player && g.canSummon(c.player) && g.p[c.player].hand.length >= 1,
      resolve: (g, c) => { if (!g.p[c.player].hand.length) return; g.discard(c.player, 1); g.reviveInst(c.player, c.target); } } },
  lich: { atk: 100 }, tombstone: { atk: 100 },   // No.025 死霊の王 / No.029 墓標: ATK100
  /* v3.9h No.035〜045(2026-11-04): 司書の呪文2枚目のドロー→HP100回復 / 連鎖・反響 ATK150 / 衰弱の魔剣士 召喚の永続弱体-150→-100 / 虚無の司書 呪文8→5枚・ATK50 / 忘却 ATK50 / 終焉の司祭 呪文6→4枚 / 雷渦の魔女 ATK200以下→100以下 */
  /* v3.14 魔導書の司書(強すぎ): サーチ・ドローのどれにも「手札1枚を捨てる」コストを追加 */
  librarian: {
    monster: { text: '召喚時：手札1枚を捨てて、デッキから魔テーマでATK150以下のカードを1枚手札に加える。(同名1ターン1度)',
      resolve: (g, c) => { const P = g.p[c.player]; const f = (x) => x.def.theme === '魔' && x.def.atk <= c.def.n.search; if (!P.hand.length || !g.deckHas(c.player, f)) return; g.discard(c.player, 1); g.search(c.player, f); } },
    magic: { text: '手札1枚を捨てて、カードを1枚ドローする。このターン他に魔法を発動していれば、HPを100回復する。', can: (g, c) => g.p[c.player].hand.length >= 2,
      resolve: (g, c) => { if (!g.p[c.player].hand.length) return; g.discard(c.player, 1); g.draw(c.player, 1); if (g.p[c.player].magics >= 2) g.heal(c.player, 100); } },
    trap: { text: '相手が魔法を発動した時：手札1枚を捨てて、カードを1枚ドローする。', cond: (g, c) => c.link.kind === 'magic' && g.p[c.player].hand.length >= 1,
      resolve: (g, c) => { if (!g.p[c.player].hand.length) return; g.discard(c.player, 1); g.draw(c.player, 1); } } },
  chainer: { atk: 150 }, echo: { atk: 150, retired: true },
  wither: { atk: 150, n: { mDown: 100, tDown: 200 }, monster: { text: '攻撃宣言時：攻撃対象のモンスターのATKを永続-100。' }, trap: { text: '相手の攻撃宣言時：攻撃モンスターのATKをこのターン-200。' } },   // 2026-12-30 No.039 衰弱の魔剣士: ATK200→150、仕掛け-250→-200(アルファさん: 強い)
  voidlibrarian: { atk: 50, n: { sMill: 5 }, magic: { text: '相手の山札の上から5枚を墓地へ送る。' } },
  oblivion: { atk: 50 },
  endpriest: { n: { sMill: 4 }, magic: { text: '相手の山札の上から4枚を墓地へ送る。' } },
  vortex: { n: { max: 100 }, magic: { text: '相手の場のATK100以下のモンスターを全て破壊する。' }, trap: { text: '相手の召喚後、相手の場が3体以上なら、相手の場のATK100以下のモンスターを全て破壊する。' } },
  /* v3.9h No.122 復元母機「リブート」: ATK100、電力回復2→1(墓地を浄化する回し方) */
  xairestore: { atk: 100, n: { gain: 1 }, monster: { text: '【合成: AI2体・LP100】合成召喚時：自分の墓地のカードを最大4枚、山札に戻してシャッフルする。', resolve: (g, c) => { const P = g.p[c.player]; const back = P.grave.slice(-c.def.n.back); for (const i of back) g.move(i, 'deck'); if (back.length) { g.shuffle(P.deck); g.stat('restore', c.player, back.length); g.logOn && g.L(`${g.nm(c.player)}：墓地${back.length}枚を山札に戻した`); } } } },
  /* v3.9h No.295〜299 零墓の戒律(2026-11-04): 無垢の騎士 基礎ATK50→100 / 聖域の司祭 ドロー1→2枚 / 無罪の審判者の呪文 ATK150以下の制限をなくす / 白銀の修道女 呪文・召喚時の効果とも+200 */
  zgknight: { atk: 100, monster: { text: '自分の墓地が0枚のとき、ATK+200。(墓地が1枚でもあれば、ATK100に戻る)' } },
  zgpriest: { monster: { text: '召喚時：自分の墓地が0枚なら、カードを2枚引く。(同名1ターン1度)', resolve: (g, c) => { if (g.p[c.player].grave.length === 0) g.draw(c.player, 2); } },
    magic: { text: '自分の墓地が0枚なら、カードを2枚引く。', resolve: (g, c) => { if (g.p[c.player].grave.length === 0) g.draw(c.player, 2); } },
    trap: { text: '相手の攻撃宣言時：自分の墓地が0枚なら、カードを2枚引く。', resolve: (g, c) => { if (g.p[c.player].grave.length === 0) g.draw(c.player, 2); } } },
  zgjudge: { n: { smax: 99999 }, magic: { text: '自分の墓地が0枚なら、相手のモンスター1体を破壊する。' } },
  zgnun: { n: { buff: 200, sbuff: 200 }, monster: { text: '召喚時：自分の墓地が0枚なら、自分の他のモンスター1体のATKを永続+200する。(同名1ターン1度)' }, magic: { text: '自分の墓地が0枚なら、自分のモンスター1体のATKをこのターン+200する。' }, trap: { text: '相手の攻撃宣言時：自分の墓地が0枚なら、攻撃されるモンスターのATKをこのターン+150する。' } },
  /* 説明文と数値の食い違いの修正(自動置き換え syncText が、変更していない値の数字まで書き換えていた): No.299 仕掛けは+150のまま / No.222 弱体は-100のまま(自身のボーナスだけ+250) */
  xanswarm: { monster: { text: '【合成: 答下級2体】合成召喚時：相手の場にモンスターが4体以上いるなら、相手のモンスター全てのATKを永続-100する。\n【条件成立中】相手の場にモンスターが4体以上いる間、このカードのATK+250。' } },
  xpdlord: { atk: 250, n: { up: 200 } }, xpdobserver: { atk: 250, n: { gap: 1 } }, xpdcreator: { atk: 300 },
};
const extra = isNode && process.env.V39 ? JSON.parse(process.env.V39) : {};
for (const src of [NEW, extra]) for (const id in src) { const o = src[id]; patch[id] = Object.assign({}, patch[id] || { n: {} }); if (o.atk != null) patch[id].atk = o.atk; if (o.theme) patch[id].theme = o.theme; patch[id].n = Object.assign({}, patch[id].n, o.n || {}); if (o.retired) patch[id].retired = true; if (o.extra) patch[id].extra = Object.assign({}, patch[id].extra, o.extra); for (const k of ['monster', 'magic', 'trap']) if (o[k]) patch[id][k] = Object.assign({}, patch[id][k], o[k]); }
/* v3.19 汎用 → 無所属(どのカテゴリ効果にも拾われない)。どのデッキにも入っていない札と、特定デッキの専用部品。「最後の騎士」の汎用回収の対象から外れる */
for (const id of ['paladin', 'nullknight', 'horde', 'twinunion', 'triunion', 'colossus', 'fdobserver', 'fdblank', 'gctoken', 'fdrecorder', 'fdbarrier', 'invite', 'feast', 'assist', 'ttgiant', 'tthorde', 'ttmage', 'ttrevive', 'ttlast', 'ncburial']) { patch[id] = Object.assign({ n: {} }, patch[id]); patch[id].theme = '無'; }
if (isNode) module.exports = patch; else W3.PATCH_V39 = patch;
})();
