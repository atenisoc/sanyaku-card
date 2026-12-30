# 一枚三役カードバトル

**召喚・呪文・仕掛け、どれで使う?** — すべてのカードが3通りの使い方を持つ、2人対戦のブラウザカードゲームです(対CPU・登録不要・無料)。

▶ **遊ぶ: https://kayaigoing.org/sanyaku-card/**

<img src="docs/screenshot.webp" width="320" alt="対戦画面。1枚のカードに、呪文・召喚・仕掛けの3つの効果が並ぶ">

## どんなゲーム?

- 1枚のカードを、**召喚**(場に出して戦う)・**呪文**(その場で効果を使う)・**仕掛け**(伏せて相手の行動に反応する)のどれで使うかを選びます。
- HPは1000、デッキは30枚。相手のHPを0にするか、相手の山札を切らせたら勝ちです。
- 召喚や呪文にコストはありません。手札をどの役に回すかが駆け引きになります。
- 70以上のテーマデッキ、エクストラデッキからの合成召喚、自作デッキがあります。

## このリポジトリに入っているもの

ゲームの**基礎システム**(ルール・カード定義・CPU・画面)と、**入り口の絵**(入門デッキ「始まりの国」とチュートリアルの札絵、カード枠、ボタンなど)です。

| 場所 | 内容 |
|---|---|
| `src/engine.js` | ルールエンジン。カードに依存せず、乱数の種を固定すると同じ対戦を再現できます(リプレイ) |
| `src/cards*.js` | カード定義。テーマごとに1ファイル |
| `src/balance_*.js` | バランス調整の差分。元の版を残したまま、版ごとに重ねます |
| `src/ai.js` | CPUの思考と、デッキの一覧 |
| `ui/` | 画面(`ui.js`・`style.css`)と、1ファイルにまとめるビルド(`build.js`) |
| `ui/art/` | 絵(入門デッキ・チュートリアル・枠・ボタン・背景) |
| `test/run_tests.js` | 自動テスト(1,051件。結果は `out/test_results.json`) |
| `sim/stress.js` | 全デッキ総当たりの安全性テスト(例外・終わらない対戦・リプレイのずれを検出) |
| `tools/` | 登録もれの検査(`check_registry.js`)、カード番号の採番(`assign_numbers.js`)、絵の変換(`make_art.py`・`make_derivs.py`) |
| `AGENTS.md`・`docs/EXTENDING.ja.md` | 生成AIと一緒に拡張するための決まりごとと手順 |

**ほかのデッキの札絵は入っていません。** このリポジトリからビルドした場合、絵のない札はテーマの文字で表示されます。全部の絵がそろった版は、上の公開ページで遊べます。

## 動かし方

Node.js があれば動きます(追加のパッケージは不要です)。

```
node ui/build.js          # dist/index.html を生成。ブラウザで開くと遊べます
node test/run_tests.js    # 自動テスト
node sim/stress.js 1      # 総当たりの安全性テスト(各組1戦)
node tools/check_registry.js   # カード・デッキの登録もれ検査
```

## カードの書き方(例)

カードは、3つの役それぞれの効果を持つ1つの定義です。入門デッキの「歯車の見習い」(`src/cards_std.js`)はこう書かれています。

```js
def({ id: 'stdgear', name: '歯車の見習い', atk: 50,
  monster: mkM({ kind: 'search', ok: (g, p) => fillOk(g, p) && g.deckHas(p, SD(100)),
    text: '召喚時：デッキから始まりの国のATK100以下のカードを1枚手札に加える。(召喚時の補充は1ターンに1度)',
    act: (g, c) => { if (searchLow(g, c.player)) fillUse(g, c.player); } }),
  magic: mkS({ kind: 'search', ok: (g, p) => g.deckHas(p, SD(100)),
    text: 'デッキから始まりの国のATK100以下のカードを1枚手札に加える。',
    act: (g, c) => { searchLow(g, c.player); } }),
  trap: mkT({ kind: 'draw', trig: 'summon', when: whenSum,
    text: '相手の召喚時：カードを1枚ドローする。',
    act: (g, c) => { g.draw(c.player, 1); } }) });
```

## 自分用に拡張する(生成AIと一緒に)

このリポジトリは、**生成AI(Claude Code・Codex・Cursor など)に頼んで、自分のカードやデッキを足せる**ように整えてあります。プログラムを自分で書けなくても、「こういうカードが欲しい」と頼めば進められます。

- 手順と、そのまま貼れる頼み方の例: [docs/EXTENDING.ja.md](docs/EXTENDING.ja.md)
- AIが最初に読む決まりごと: [AGENTS.md](AGENTS.md)
- 足したあとの確認: `node tools/check_registry.js`

最初の一言はこれで十分です。

```
AGENTS.md と docs/EXTENDING.ja.md を読んで、ビルドとテストが通ることを確かめてください。
```

## ライセンス

- **コード**: MIT([LICENSE](LICENSE))
- **画像**: CC BY-NC 4.0 — 転載・加工は自由、クレジット表示、**商用利用は不可**([LICENSE-ART.md](LICENSE-ART.md))
- **フォント**: しっぽり明朝(SIL Open Font License。`ui/fonts/LICENSE-ShipporiMincho.txt`)

---

## English

**Ichimai Sanyaku Card Battle** ("one card, three roles") is a two-player browser card game versus CPU. Every card can be played as a **summon**, a **spell**, or a **trap** — you choose each time.

- Play: https://kayaigoing.org/sanyaku-card/ (Japanese UI, free, no sign-up)
- This repository contains the core system (rules engine, card definitions, AI, UI) and the artwork of the starter deck. Artwork for the other decks is not included; those cards render with a text placeholder.
- Build with `node ui/build.js`, test with `node test/run_tests.js`. No dependencies.
- Code: MIT. Images: CC BY-NC 4.0 (no commercial use).

### Extend it yourself with an AI assistant

The repository is prepared so that an AI coding assistant (Claude Code, Codex, Cursor, …) can add your own cards and decks for you.

- Step-by-step guide with copy-paste requests: [docs/EXTENDING.md](docs/EXTENDING.md)
- House rules for AI assistants: [AGENTS.md](AGENTS.md)
- Registry check after any addition: `node tools/check_registry.js`

In-game text (card names, effect text, UI) is Japanese. The guide and the AI instructions are in English, so you can extend the game without reading Japanese; your own cards can be written in any language.
