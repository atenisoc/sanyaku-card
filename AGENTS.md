# AGENTS.md — instructions for AI coding assistants

You are working on **Ichimai Sanyaku Card Battle** (一枚三役カードバトル), a two-player browser card game versus CPU.
Every card has three roles — **summon** (monster), **spell** (magic), **trap** — and the player chooses the role each time it is played.
The game text (card names, effect text, UI, logs) is **Japanese**. Keep new game text in Japanese unless the user asks otherwise.

Human-oriented guide with worked examples: [docs/EXTENDING.md](docs/EXTENDING.md) (English) / [docs/EXTENDING.ja.md](docs/EXTENDING.ja.md) (日本語).

## Commands

No dependencies beyond Node.js (developed on Node 22). Python 3 + Pillow is needed only for the image tools.

```
node ui/build.js               # build dist/index.html (open it in a browser to play)
node test/run_tests.js         # unit tests. READ out/test_results.json: {"pass": N, "fail": 0}
node tools/check_registry.js   # every card/deck is registered everywhere it must be (exit 1 on problems)
node tools/check_registry.js <cardId|deckId> ...   # print one card or deck in detail
node sim/stress.js 1           # all decks vs all decks, 1 game each: exceptions / endless games / replay drift
```

**Definition of done for any change:** `test_results.json` has `"fail": 0`, `check_registry.js` exits 0, and `sim/stress.js 1` reports `"bad":0`.
The test runner's console summary can be stale — always read `out/test_results.json`.

## Map

| Path | What it is |
|---|---|
| `src/engine.js` | Rules engine (`W3.Game`). Deterministic: same seed + same decisions = same game (replay). No card-specific code should be added here unless a new *mechanic* needs it. |
| `src/cards.js` | Base card set and `W3.buildCards()` (assembles all card files into one card map). |
| `src/cards_<theme>.js` | One file per theme (deck family). Each pushes definitions into a `W3.<THEME>_DEFS` array. |
| `src/balance_v*.js` | Balance patches layered per version. Do not edit old ones; number tweaks to existing cards normally go in the card file itself for the current version. |
| `src/card_numbers.js` | Permanent card number per card id. **Never renumber.** New cards get the next free number. |
| `src/ai.js` | CPU player (`W3.makeAI`), deck lists (`W3.DECK_PRESETS_*`), short deck blurbs (`W3.DECK_BLURB`), extra-deck selection (`W3.pickExtrasFor`). |
| `src/deck_ruby.js` | Katakana reading for each deck name (enforced by a test). |
| `ui/ui.js`, `ui/style.css` | The whole UI. Deck registry lives here: `DECK_NO`, `DECK_GROUPS`, `DECK_FACE`, `DECK_INFO`, `THEME_NAME`, `THEME_CLS`. |
| `ui/build.js` | Bundles everything into one HTML file. Lists the `src/*.js` files to include — a new card file must be added here. |
| `ui/art/<cardId>.webp` | Card art, 512×512. Optional: a card without art renders with its theme glyph. |
| `test/run_tests.js` | All tests. Helpers: `T15(name, fn)`, `G9()` (a fresh game with the latest card set), `put(g, player, cardId, zone)`, `eq(a, b, msg)`, `ok(cond, msg)`. |
| `tools/` | `check_registry.js`, `assign_numbers.js`, `make_art.py` (any square image → 512px webp), `make_derivs.py` (smaller copies). |

## Card definition (the shape you will write most)

```js
def({ id: 'dmferry', name: '彼方への渡し守', atk: 100,
  monster: { kind: 'draw', text: '召喚時：…(同名1ターン1度)',
    on: { SUMMON: (g, m, ev) => ev.mon === m && /* condition */ true }, opt: true,
    resolve: (g, c) => { g.draw(c.player, 1); } },
  magic: { kind: 'bounce', text: '…',
    can: (g, c) => /* playable now? */ true,
    target: (g, c) => g.p[1 - c.player].field,          // optional: list of legal targets
    resolve: (g, c) => { if (c.target && c.target.onField) g.bounce(c.target); } },
  trap: { kind: 'negateAttack', trig: 'attack', text: '相手の攻撃宣言時：…',
    cond: (g, c) => c.ev.player !== c.player,            // only on the opponent's attack
    resolve: (g, c) => { c.ev.negated = true; } } });
```

- `g` is the game, `c.player` is the acting player (0 or 1), `g.p[p]` has `hand`, `deck`, `grave`, `banish`, `field`, `traps`, `hp`.
- `kind` is a hint for the CPU (`draw`, `search`, `buff`, `debuff`, `removal`, `burn`, `heal`, `revive`, `bounce`, `negateAttack`, `static`, `none`, …). Pick the closest existing one; grep for examples.
- Trap triggers (`trig`): `attack`, `summon`, `destroyed`, `activate`, `magic`.
- Monster triggers (`on`): `SUMMON`, `DESTROYED`, `ATTACK`, `MAGIC`, `TURNSTART`. `opt: true` = at most once per turn per card name.
- Common engine calls: `g.draw(p, n)`, `g.damage(p, n)`, `g.heal(p, n)`, `g.destroy(mon, 'effect')`, `g.bounce(mon)`, `g.banishMon(mon)`, `g.addMod(mon, …)` (ATK changes — copy an existing call), `g.search(...)`, `g.salvageInst(p, inst)`, `g.revive(...)`, `g.pick(p, hint, label, list)` (player/CPU chooses one), `g.limitUsed(p, key)` / `g.limitInc(p, key)` (per-turn counters), `g.stat(name, p)`.
- **Before using an engine call, grep an existing card that uses it and copy its exact arguments.** Signatures are not uniform.
- Some theme files have shorthand builders (`mkM`/`mkS`/`mkT` in `src/cards_std.js`). **A builder may add a rule of its own** — `mkM` always sets `opt: true` (once per turn per card name). If the requested card has no such limit, write `on`/`resolve` directly instead of using the builder.
- `g.addMod(mon, amount, permanent)`: the third argument is `true` for a permanent change and `false` for "this turn only".
- Putting a new card into an existing deck means editing that deck's `ids` in `src/ai.js` **and** any test that hard-codes the deck (e.g. `const SDK = [...]` for the starter deck). `check_registry.js` cannot see that mismatch.
- Card numbers: next after the current highest. **1000 is reserved.**
- After any change, re-run `node ui/build.js`; `dist/index.html` is not rebuilt automatically.
- Extra-deck cards add `extra: { theme, n, noReuse: true, exclusive: true }` (n = number of materials) and have only a `monster` role.
- The `text` must describe exactly what the code does. Players read only the text.

## Rules of the house

1. **Card text and code must agree.** If you change one, change the other in the same edit.
2. **Never renumber cards or reuse a card id.** Saved decks and replays refer to ids.
3. **Every new card and every changed effect gets a test** in `test/run_tests.js` (copy a nearby `T15(...)` block).
4. **Do not make existing tests pass by weakening them.** If a test fails because behavior intentionally changed, update the expectation and say so.
5. **Randomness only through the game's RNG** (`g.rng()`, `g.pick`, `g.shuffle`). `Math.random()` breaks replays.
6. Effects that could loop forever need a per-turn limit (`g.limitUsed` / `g.limitInc`). The stress test catches endless games.
7. Keep the phone layout: the battle screen must fit one portrait screen without scrolling.
8. Images in `ui/art/` are **CC BY-NC 4.0** (no commercial use). Code is MIT. Do not add third-party art, real brand names, or characters from existing works.
9. Report honestly: say what you ran and what you did not run.

## Typical tasks

- **Add one card to an existing theme** → `docs/EXTENDING.md` §1 (2 files + a test).
- **Add a deck made of existing cards** → §2 (deck list + 5 registry entries).
- **Add a new theme with its own cards** → §3 (new `src/cards_<theme>.js` + wiring).
- **Add art** → §4.
