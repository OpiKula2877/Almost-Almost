# Almost Almost

A slot machine roguelike about debt, bad symbols and worse decisions. For adults, just for fun.

**Play: https://game.opikula.dev**

Spin the slots, build a horrible deck out of 98 symbols and 36 perks, and pay Uncle Rudy 12 times before he sends Petey.
Symbols react to their 8 neighbours: a grinder turns weed into ground flower, a chainsaw does what chainsaws do, and the altar is always hungry.

Contains drugs, cartoon blood, weapons and dark humour (18+).

## Keys

| Key | Action |
| --- | --- |
| Space | Spin, skip the animation, confirm |
| 1 to 4 | Choose a card |
| S / R | Skip / reroll an offer |
| D | Deck |
| Esc | Options, close a window |

## Development

```
npm install
npm run dev      # local server
npm test         # rules, data, art and balance tests
npm run build    # production build into dist/
npm run sim      # bots play many runs and print win rates
```

- `src/engine` is the whole game without graphics: seeded, pure and tested.
- `src/art` holds every sprite as a text grid; the black outline is added by code.
- `src/ui` draws the board on a canvas and the menus in HTML.
- `src/audio.ts` synthesises all sound and music, there are no audio files.
- `docs/superpowers` has the design and the plan (in Czech).

Every push to `main` runs the tests and publishes the game to GitHub Pages.

## Credits

The genre was made famous by *Luck be a Landlord* by TrampolineTales. This is a separate fan-made game with its own art, code and text, and it is not affiliated with it.
Fonts: Jersey 10 and Pixelify Sans, both under the SIL Open Font License.
