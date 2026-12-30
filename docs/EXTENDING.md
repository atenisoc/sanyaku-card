# Extend it yourself (with an AI coding assistant)

This game is set up so that you can **ask an AI coding assistant (Claude Code, Codex, Cursor, …) to add your own cards and decks**.
You do not need to write the code yourself: describe the card you want, and the assistant follows this guide and [`AGENTS.md`](../AGENTS.md).

- 日本語版: [`EXTENDING.ja.md`](EXTENDING.ja.md)
- Note: all in-game text (card names, effect text, UI, logs) is Japanese. You can write your own cards in any language; the UI around them stays Japanese for now.

## 0. Setup

1. Get the repository (`git clone`, or "Download ZIP" on GitHub).
2. Install [Node.js](https://nodejs.org/). Nothing else is required (Python + Pillow only for converting images).
3. Open the folder in your AI tool and say:

```
Read AGENTS.md and docs/EXTENDING.md.
Then run node ui/build.js, node test/run_tests.js and node tools/check_registry.js
and confirm everything passes as-is.
```

Open `dist/index.html` in a browser to play.

### Definition of done (paste this into every request)

```
Definition of done:
- after node test/run_tests.js, out/test_results.json shows "fail": 0
- node tools/check_registry.js reports 0 problems
- node sim/stress.js 1 reports "bad":0
- the effect text of every new card matches what the code does
If a test fails, read "fails" in out/test_results.json next to the assertion in that test.
Do not delete or weaken an existing check; report the cause instead.
When finished, report what you ran and what you did not run.
```

---

## 1. Add one card (to an existing theme)

| File | What to do |
|---|---|
| `src/cards_<theme>.js` | add one card definition |
| `src/card_numbers.js` | give the new card id the next free number (or run `node tools/assign_numbers.js`) |
| `test/run_tests.js` | add a test for it |

### Putting the card into an existing deck

If the new card goes into (or replaces a card in) an existing deck, also change:

| File | What to do |
|---|---|
| `src/ai.js` | edit that deck's `ids` (the list of 30). The starter deck is `std: { name: '始まりの国', ids: [...] }` |
| `test/run_tests.js` | update any test that hard-codes that deck's contents (for the starter deck: `const SDK = [...]`) |

- Use **the number after the current highest** (1000 is reserved; never use it). `node tools/assign_numbers.js` does this for you.
- **Run `node ui/build.js` again** before reopening `dist/index.html`. Otherwise you are looking at the old build.
- When checking on screen: **a trap is set face-down in your own "set traps" phase and fires on the opponent's turn**. It does nothing at the moment you play it.

### Shape of a card

Each card has an effect for each of its three roles. A real example (`src/cards_dimension.js`):

```js
def({ id: 'dmferry', name: '彼方への渡し守', atk: 100,
  // summon: when on.SUMMON returns true, resolve runs. opt: true = once per turn per card name
  monster: { kind: 'draw', hint: 'draw',
    text: '召喚時：このカード以外の自分の召喚体1体を除外し、カードを1枚引く。(同名1ターン1度)',
    on: { SUMMON: (g, m, ev) => summoned(g, m, ev) && ferryList(g, m.owner, m).length > 0 && g.p[m.owner].deck.length > 0 }, opt: true,
    resolve: (g, c) => { if (ferryPay(g, c.player, c.mon, { def: c.def, k: 'M' })) fx.draw(g, c.player); } },
  // spell: playable only while can() is true; target() lists legal targets
  magic: { kind: 'bounce', hint: 'bounce',
    text: '自分の召喚体1体を除外し、相手のモンスター1体を手札に戻す。',
    can: (g, c) => ferryList(g, c.player, null).length > 0 && targ(g, c).length > 0,
    target: (g, c) => targ(g, c),
    resolve: (g, c) => { if (ferryPay(g, c.player, null, { def: c.def, k: 'S' }) && c.target && c.target.onField) g.bounce(c.target); } },
  // trap: can be activated when the trig event happens and cond() is true
  trap: { kind: 'negateAttack', trig: 'attack',
    text: '相手の攻撃宣言時：自分の召喚体1体を除外し、その攻撃を無効にする。',
    cond: (g, c) => oppAtk(c) && c.ev.attacker.onField && ferryList(g, c.player, null).length > 0,
    resolve: (g, c) => { if (ferryPay(g, c.player, null, { def: c.def, k: 'T' })) c.ev.negated = true; } } });
```

(The text reads: *Summon — banish one of your other summons, draw a card. Spell — banish one of your summons, return an enemy monster to hand. Trap — when the opponent declares an attack, banish one of your summons and negate that attack.*)

- `g` is the game; `c.player` is the acting player (0 or 1); `g.p[c.player]` holds `hand`, `deck`, `grave`, `banish`, `field`, `hp`.
- `text` is what players read. **Text and behavior must always agree.**
- `kind` tells the CPU what the card does (`draw`, `search`, `buff`, `debuff`, `removal`, `burn`, `heal`, `revive`, `bounce`, `negateAttack`, …). Choose the closest.
- Trap triggers (`trig`): `attack`, `summon`, `destroyed`, `activate`, `magic`.
- Each theme file starts with small helpers for that theme (`summoned`, `targ`, `fx.draw`, …). **For a new effect, find an existing card with a similar effect and copy how it is written.**

### Example request

```
Add one card to src/cards_std.js (theme "始まりの国").

Name: 見張り台の少年   ATK: 100
Summon: on summon, this card permanently gains 50 ATK for each face-down trap the opponent has.
Spell: draw a card.
Trap: when the opponent declares an attack, the attacker loses 100 ATK this turn.

Find existing cards with similar effects and implement it the same way. Write the card text in Japanese.
Assign a card number, add a test, and swap it into the "std" deck in place of 3 copies of "<card>".
(paste the definition of done here)
```

### Inspect one card

```
node tools/check_registry.js <cardId>
```

prints its name, number and three effect texts, and tells you what is not registered yet.

---

## 2. Add a deck (from existing cards)

A deck is a list of 30 card ids, at most 3 copies of a name.

| File | What to do |
|---|---|
| `src/ai.js` | add `<deckId>: { name: '…', ids: [...] }` inside `W3.DECK_PRESETS_V39` |
| `src/ai.js` | `W3.DECK_BLURB.<deckId> = 'one-line pitch'` |
| `src/deck_ruby.js` | katakana reading of the deck name (required by a test) |
| `ui/ui.js` → `DECK_NO` | deck number (highest existing + 1) |
| `ui/ui.js` → `DECK_GROUPS` | which group it appears under in the deck list |
| `ui/ui.js` → `DECK_INFO` | description (line 1 = pitch, following lines = how to play it) |
| `ui/ui.js` → `DECK_FACE` | card shown as the deck's face (optional; chosen automatically if omitted) |

The extra deck is chosen automatically from the deck's contents. To pin it, see `W3.EXTRA_COPIES` and `W3.pickExtrasFor` in `src/ai.js`.

```
node tools/check_registry.js <deckId>
```

shows the 30 cards, the extra deck, and anything missing.

### Example request

```
Using existing cards only, build a deck that "absorbs attacks and wins with traps".
Use node tools/check_registry.js to read candidate cards, choose 30, register the deck,
then play it CPU vs CPU against every existing deck, 10 games each, and tell me the win rate.
If it is below 30% or above 70%, try up to two rounds of swaps.
(paste the definition of done here)
```

---

## 3. Add a new theme (10 cards of your own + a deck)

This creates a new card file. There is more wiring, which is exactly what an assistant is good at.

| File | What to do |
|---|---|
| `src/cards_<name>.js` | new file; use a small existing theme (e.g. `src/cards_dimension.js`) as the template; end with `W3.<NAME>_DEFS = raw;` |
| `src/cards.js` | add `W3.<NAME>_DEFS` to the concatenation in `W3.buildCards`; add the theme key (one kanji) to `W3.THEME_ORDER` |
| `ui/build.js` | add `cards_<name>.js` to the list of included files |
| `test/run_tests.js`, `sim/stress.js` | add the same file to the load list at the top |
| `ui/ui.js` | add the theme key to `THEME_NAME` (display name) and `THEME_CLS` (color class) |
| `src/card_numbers.js` | run `node tools/assign_numbers.js` |
| then §2 | register the deck |

### Example request

```
Create a new theme "<name>": 10 main-deck cards (3 copies each) and 2 extra-deck cards.
Idea: (how the deck plays and how it wins, 2–3 lines)
Target strength: 45–55% win rate CPU vs CPU against all existing decks.

Process:
1. First show me a table of the 12 cards and their effects (do not implement yet).
2. After I approve, implement, add tests, and measure the win rate.
3. If it misses the target, propose number changes.
(paste the definition of done here)
```

---

## 4. Add art

- Art lives at `ui/art/<cardId>.webp` (512×512). It is optional: a card without art shows its theme glyph.
- Put square images (PNG/JPG/WEBP) named after the card ids in a folder, then:

```
python3 tools/make_art.py <folder with images>   # → 512px webp in ui/art
python3 tools/make_derivs.py                     # smaller copies
node ui/build.js
```

### Prompt template for an image generator

```
Square (1:1) fantasy card illustration. Detailed painterly style, dramatic lighting.
Setting: (the world of this theme — place, colors, light; 1–2 lines)
Subject: (what this card shows — appearance, items, action, expression; 2–3 lines)
No text, numbers, logos, borders or signatures in the image.
```

Keep the "Setting" line identical across a theme so the cards look like a set.
**Do not use characters from existing works, or real product names and logos.**

---

## 5. Check strength

```
node sim/stress.js 1      # every deck vs every deck: no exceptions, no endless games ("bad":0)
```

For win rates, ask the assistant: "play this deck CPU vs CPU against every existing deck, 10 games each, and report the win rate and the decks it loses to" (`sim/stress.js` shows how to run games).
Ten games per matchup is noisy; re-measure interesting matchups with 30+ games.

## 6. Good to know

- **Games are reproducible.** Same seed and same decisions give the same game. Save the in-game log and you can replay it later — or hand it to the assistant and ask "is the play on turn 5 correct?".
- **Card numbers and card ids never change.** Saved decks and logs refer to them.
- **Beware of endless chains.** Repeatable effects need a per-turn limit (`g.limitUsed` / `g.limitInc`). The stress test finds offenders.
- **One phone screen.** The battle screen is designed to fit a portrait phone without scrolling.

## 7. Publishing your version

- Code is MIT: you may modify it and host your own version (keep the copyright notice).
- The **images in this repository are CC BY-NC 4.0** (attribution, **no commercial use**). If you replace them with your own art, that art is yours to license.
- Serve `dist/index.html` and the rest of `dist/` from any static web host.
