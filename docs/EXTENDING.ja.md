# 自分用に拡張する(生成AIと一緒に)

このゲームは、**生成AI(Claude Code・Codex・Cursor など)に頼んで、自分のカードやデッキを足せる**ように作ってあります。
プログラムを自分で書けなくても、「こういうカードが欲しい」と日本語で頼めば、AIがこの文書と `AGENTS.md` を読んで作業します。

- AI向けの決まりごと: [`AGENTS.md`](../AGENTS.md)(AIが最初に読むファイル。英語)
- English version of this guide: [`EXTENDING.md`](EXTENDING.md)

## 0. はじめに

1. このリポジトリを手元に取ってきます(`git clone` か、GitHub の「Download ZIP」)。
2. [Node.js](https://nodejs.org/) を入れます。ほかに入れるものはありません(絵を変換するときだけ Python と Pillow を使います)。
3. フォルダをAIの道具で開き、次のように頼みます。

```
AGENTS.md と docs/EXTENDING.ja.md を読んでください。
そのうえで node ui/build.js、node test/run_tests.js、node tools/check_registry.js を実行して、
いまの状態で全部通ることを確かめてください。
```

通ったら準備完了です。`dist/index.html` をブラウザで開くと遊べます。

### 完成の条件(AIへの頼みごとには、毎回これを付ける)

```
完成の条件:
- node test/run_tests.js のあと out/test_results.json が "fail": 0
- node tools/check_registry.js が問題0件
- node sim/stress.js 1 が "bad":0
- 足したカードの効果文と、実際の動きが一致していること
終わったら、何を実行して何を実行していないかを報告してください。
```

---

## 1. カードを1枚足す(いまあるテーマに)

触るファイルは2つと、テストです。

| ファイル | すること |
|---|---|
| `src/cards_<テーマ>.js` | カードの定義を1つ足す |
| `src/card_numbers.js` | 新しいカードIDに、次の空き番号を振る(`node tools/assign_numbers.js` でも可) |
| `test/run_tests.js` | そのカードのテストを足す |

### カードの形

1枚のカードは、3つの役(召喚・呪文・仕掛け)の効果を持ちます。実物の例(`src/cards_dimension.js` の「彼方への渡し守」):

```js
def({ id: 'dmferry', name: '彼方への渡し守', atk: 100,
  // 召喚: on.SUMMON が true を返したら resolve が動く。opt: true は「同名1ターン1度」
  monster: { kind: 'draw', hint: 'draw',
    text: '召喚時：このカード以外の自分の召喚体1体を除外し、カードを1枚引く。(同名1ターン1度)',
    on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && ferryList(g, m.owner, m).length > 0 && g.p[m.owner].deck.length > 0 }, opt: true,
    resolve: (g, c) => { if (ferryPay(g, c.player, c.mon, { def: c.def, k: 'M' })) fx.draw(g, c.player); } },
  // 呪文: can が true のときだけ使える。target があれば、対象を1つ選ぶ
  magic: { kind: 'bounce', hint: 'bounce',
    text: '自分の召喚体1体を除外し、相手のモンスター1体を手札に戻す。',
    can: (g, c) => ferryList(g, c.player, null).length > 0 && targ(g, c).length > 0,
    target: (g, c) => targ(g, c),
    resolve: (g, c) => { if (ferryPay(g, c.player, null, { def: c.def, k: 'S' }) && c.target && c.target.onField) g.bounce(c.target); } },
  // 仕掛け: trig の出来事が起き、cond が true なら発動できる
  trap: { kind: 'negateAttack', trig: 'attack',
    text: '相手の攻撃宣言時：自分の召喚体1体を除外し、その攻撃を無効にする。',
    cond: (g, c) => oppAtk(c) && c.ev.attacker.onField && ferryList(g, c.player, null).length > 0,
    resolve: (g, c) => { if (ferryPay(g, c.player, null, { def: c.def, k: 'T' })) c.ev.negated = true; } } });
```

- `g` はゲーム全体、`c.player` は使った側(0か1)、`g.p[c.player]` に手札(`hand`)・山札(`deck`)・墓地(`grave`)・除外(`banish`)・場(`field`)・HP(`hp`)があります。
- `text` は、遊ぶ人が読む効果文です。**効果文と動きは必ず一致させます。**
- `kind` は、CPUが「これは何をする札か」を知るための目印です(引く=`draw`、探す=`search`、強化=`buff`、弱体=`debuff`、除去=`removal`、ダメージ=`burn`、回復=`heal`、蘇生=`revive`、手札に戻す=`bounce`、攻撃無効=`negateAttack` など)。いちばん近いものを選びます。
- 仕掛けのきっかけ(`trig`)は、`attack`(攻撃宣言)・`summon`(召喚)・`destroyed`(破壊)・`activate`(発動)・`magic`(呪文)です。
- ファイルの上のほうに、そのテーマ用の小さな部品(`summoned`、`targ`、`fx.draw` など)がまとめてあります。**新しい効果は、似た効果を持つ既存のカードを探して、書き方をまねる**のが確実です。

### AIへの頼み方(例)

```
src/cards_std.js(始まりの国)に、カードを1枚足してください。

名前: 見張り台の少年  ATK: 100
召喚: 召喚時、相手の伏せ札の枚数だけ、このカードのATKを永続で50上げる。
呪文: カードを1枚引く。
仕掛け: 相手の攻撃宣言時、攻撃してきた召喚体のATKをこのターン100下げる。

似た効果の既存カードを探して、同じ書き方で実装してください。
カード番号を振り、テストを足し、始まりの国デッキ(std)の「〇〇」3枚と入れ替えてください。
(ここに「完成の条件」を貼る)
```

### 1枚だけ確かめる

```
node tools/check_registry.js <カードID>
```

名前・番号・3つの効果文が表示され、登録もれがあれば教えてくれます。

---

## 2. デッキを足す(いまあるカードで)

デッキは「カードID30枚の一覧」です。同じ名前は3枚までです。

| ファイル | すること |
|---|---|
| `src/ai.js` | デッキ一覧(`W3.DECK_PRESETS_V39` の中)に `<デッキID>: { name: 'デッキ名', ids: [...] }` を足す |
| `src/ai.js` | `W3.DECK_BLURB.<デッキID> = '一言の紹介'` |
| `src/deck_ruby.js` | デッキ名の読み(カタカナ)。テストで必須です |
| `ui/ui.js` の `DECK_NO` | デッキ番号(いちばん大きい番号の次) |
| `ui/ui.js` の `DECK_GROUPS` | 一覧のどの分類に出すか |
| `ui/ui.js` の `DECK_INFO` | 説明文(1行目=一言、2行目以降=動かし方) |
| `ui/ui.js` の `DECK_FACE` | 一覧に出す顔のカード(省くと自動で選ばれます) |

エクストラデッキは、デッキの中身から自動で選ばれます。決め打ちにしたいときは `src/ai.js` の `W3.EXTRA_COPIES` と `W3.pickExtrasFor` を見てください。

```
node tools/check_registry.js <デッキID>
```

で、30枚の中身・エクストラ・登録もれを確かめられます。

### AIへの頼み方(例)

```
いまあるカードだけで、「相手の攻撃を受け流して、仕掛けで勝つ」デッキを1つ作ってください。
node tools/check_registry.js で候補のカードの効果文を確かめながら30枚を選び、
デッキとして登録し、CPU同士で既存の全デッキと10局ずつ対戦させて勝率を教えてください。
勝率が30%未満か70%超なら、入れ替えを2回まで試してください。
(ここに「完成の条件」を貼る)
```

---

## 3. 新しいテーマを足す(自分のカード10種+デッキ)

カードのファイルを新しく作ります。配線が少し多いので、AIに任せるのが向いています。

| ファイル | すること |
|---|---|
| `src/cards_<名前>.js` | 新しく作る。既存の小さいテーマ(`src/cards_dimension.js` など)を丸ごと手本にする。最後に `W3.<名前>_DEFS = raw;` |
| `src/cards.js` | `W3.buildCards` の中の連結に `W3.<名前>_DEFS` を足す。`W3.THEME_ORDER` にテーマの記号(漢字1文字)を足す |
| `ui/build.js` | 読み込むファイルの一覧に `cards_<名前>.js` を足す |
| `test/run_tests.js`・`sim/stress.js` | 冒頭の読み込み一覧に同じファイルを足す |
| `ui/ui.js` | `THEME_NAME`(表示名)と `THEME_CLS`(色の種類)にテーマの記号を足す |
| `src/card_numbers.js` | `node tools/assign_numbers.js` で番号を振る |
| あとは §2 と同じ | デッキとして登録する |

### AIへの頼み方(例)

```
新しいテーマ「〇〇」を作ってください。下級10種(各3枚)とエクストラ2種です。
テーマの考え方: (どう動かして、どう勝つデッキか。2〜3行で)
強さの目安: CPU同士で既存の全デッキと対戦して、勝率45〜55%。

進め方:
1. まず10種+2種の効果の一覧を表で見せてください(まだ実装しない)。
2. 私がOKを出したら実装し、テストを足し、勝率を測ってください。
3. 勝率が目安から外れたら、数値の調整案を出してください。
(ここに「完成の条件」を貼る)
```

---

## 4. 絵を入れる

- 絵は `ui/art/<カードID>.webp`(512×512)です。無くても動きます(テーマの文字で表示されます)。
- 正方形の画像(PNG/JPG/WEBP)を、ファイル名をカードIDにしてフォルダに入れ、次を実行します。

```
python3 tools/make_art.py <画像を入れたフォルダ>    # 512pxのwebpにして ui/art へ
python3 tools/make_derivs.py                        # 小さい版を作る
node ui/build.js
```

### 画像生成AIへの頼み方(ひな型)

```
正方形(1:1)のファンタジーカードイラスト。緻密な厚塗り、劇的な光。
舞台: (このテーマの世界。場所・色・光を1〜2行で)
主役: (このカードに描くもの。姿・持ち物・動き・表情を2〜3行で)
画面に文字・数字・ロゴ・枠・署名は入れない。
```

同じテーマの札は「舞台」の行を共通にすると、絵柄がそろいます。
**ほかの作品のキャラクターや、実在の商品名・ロゴは使わないでください。**

---

## 5. 強さを確かめる

```
node sim/stress.js 1      # 全デッキ総当たり。例外・終わらない対戦が無いこと("bad":0)
```

勝率を知りたいときは、AIに「このデッキをCPU同士で既存の全デッキと10局ずつ対戦させて、勝率と、負け越す相手を教えて」と頼みます(`sim/stress.js` が対戦の回し方の手本になります)。
10局ずつだと誤差が大きいので、気になる相手は30局以上で測り直します。

---

## 6. 知っておくとよいこと

- **対戦は再現できます。** 乱数の種と選択の列が同じなら、同じ対戦になります。画面の「ログ」を保存すれば、あとから同じ展開を再生できます。おかしな動きを見つけたら、ログをAIに渡して「この対戦の T5 の動きは正しい?」と聞けます。
- **カード番号とカードIDは変えません。** 保存したデッキやログが、IDで札を指しているからです。
- **終わらない連鎖に注意。** 何度でも使える効果には、1ターンの回数制限を付けます(`g.limitUsed` / `g.limitInc`)。総当たりテストが見つけてくれます。
- **スマホの縦画面1枚に収める。** 対戦画面は、スクロールなしで遊べるように作ってあります。

## 7. 公開するとき

- プログラムは MIT ライセンスです。改造して、自分のサイトで公開できます(著作権表示は残してください)。
- このリポジトリの**絵は CC BY-NC 4.0**(クレジット表示・**商用利用は不可**)です。自分で作った絵に差し替えれば、その絵の扱いは自分で決められます。
- `dist/index.html` と `dist/` の中身を、そのままウェブサーバーに置けば動きます。
