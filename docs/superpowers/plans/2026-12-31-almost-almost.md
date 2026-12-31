# Almost Almost Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A finished browser slot-roguelike with 98 symbols and 36 perks, live at game.opikula.dev.

**Architecture:** A pure, seeded rules engine turns a run state plus a player action into a new state and a list of events. The UI replays those events on a canvas board; menus are plain HTML. The same engine runs headless in tests and in the balance simulator.

**Tech Stack:** TypeScript 5.9, Vite 6, Vitest 3, no framework, `@fontsource/jersey-10` (text; Pixelify Sans draws 5 like S), `@fontsource/pixelify-sans` (logo only), GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-12-31-almost-almost-design.md`

## Global Constraints

- All in-game text is English.
- Board is 5 columns × 4 rows, index `row * 5 + col`; neighbours are the 8 surrounding cells, no wrap-around.
- Resolution order is Aim, Craft, Destroy, Bonus, Multiply, Payout, Aftermath, exactly as in spec chapter 4.
- Symbol and perk names, tags and effects come from spec chapters 5 and 6. The simulator may change numbers, never effects.
- Sprites are original, 16×16 including a black outline. No real brands.
- All randomness inside a run goes through the seeded generator stored in the run state.
- `public/CNAME` contains `game.opikula.dev`; the repository is public, branch `main`.

## Review Focus

1. Page reloaded mid-animation: the result is the same, nothing is paid twice (Task 3).
2. Double click or held Space on SPIN: exactly one spin happens (Task 3, engine rejects actions in the wrong phase).
3. Deck emptied by removals or destruction: a spin still works and pays 0 (Task 2).
4. Save that is broken or from another version: it is dropped, the menu still opens (Task 3).
5. Every perk already owned, or a rarity pool too small for the offer: the offer shrinks, no duplicates, no endless loop (Task 3).

---

### Task 1: Project and data

**Files:** Create `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, `index.html`, `src/engine/{types,rng,symbols,perks}.ts`; test `src/engine/data.test.ts`.

**Produces:** `SYMBOLS: Record<string, SymbolDef>`, `PERKS: Record<string, PerkDef>`, `rngNext(s: {rng: number}): number`, `Inst {uid, id, perm, n, store}`.

- [ ] Test: 29 Common, 29 Uncommon, 20 Rare, 9 Epic, 11 Special, 36 perks; names and base values equal the tables parsed from the spec file.
- [ ] Implement, run `npm test`, commit.

### Task 2: Spin resolution

**Files:** Create `src/engine/resolve.ts`; test `src/engine/resolve.test.ts`.

**Produces:** `resolveBoard(run: Run, board: (Inst | null)[]): SpinResult` and `landBoard(run: Run): (Inst | null)[]`. `SpinResult {start, events, cells, total}`; each entry in `cells` lists its base, bonuses and multipliers for the payout explanation.

- [ ] Tests: at least one per symbol with a non-empty effect, one per perk that touches a spin, plus order tests (fresh Ground Flower is not rolled in the same spin; Shotgun kills before Altar; Knife × Gas = ×6; Voodoo Doll reads final payouts; walls, vests and lawyers protect) and the empty deck.
- [ ] Implement, run, commit.

### Task 3: Run state machine

**Files:** Create `src/engine/game.ts`, `src/storage.ts`; tests `src/engine/game.test.ts`, `src/storage.test.ts`.

**Produces:** `newRun(seed, mood)`, `spin(run)`, `pick(run, i)`, `skip(run)`, `reroll(run)`, `removeSymbol(run, uid)`, `payDebt(run)`, `pickPerk(run, i)`, `goEndless(run)`, `debtOf(run)`. Every action in a wrong phase returns `null` and changes nothing.

- [ ] Tests: debt table and spin counts, loss, win at 12, endless +25 %, tokens, offers without duplicates, moods, determinism from a JSON round trip, corrupt save.
- [ ] Implement, run, commit.

### Task 4: Simulator and balance

**Files:** Create `src/engine/bot.ts`, `scripts/sim.ts`; test `src/engine/bot.test.ts`.

**Produces:** `playRun(seed, strategy)` with `random`, `smart` and one strategy per style.

- [ ] Targets: smart 15–35 % wins, random below 3 %, each of the nine styles wins at least once. Tune numbers in data only, copy changed numbers back to the spec.

### Task 5: Pixel art

**Files:** Create `src/art/{palette,draw}.ts`, `src/art/sprites/*.ts`; test `src/art/art.test.ts`.

**Produces:** `spriteCanvas(id: string): HTMLCanvasElement`, `SPRITES: Record<string, string[]>`.

- [ ] Test: every symbol and perk has its own sprite, all grids are 14×14 before the outline, no unknown palette key, no two sprites equal.
- [ ] Check a contact sheet by eye at 4× and at phone size.

### Task 6: Board, screens, sound

**Files:** Create `src/ui/{board,effects,screens,app}.ts`, `src/audio.ts`, `src/texts.ts`, `src/styles.css`, `src/main.ts`.

- [ ] Reels, aiming, event animations, coin flight, speeds 1×/2×/off, payout explanation on tap.
- [ ] 18+ gate, menu, offers, perks, debt messages, inventory, Almanac, options, moods, end screen.
- [ ] Synthesised effects per event type, two music loops, separate switches.
- [ ] Keyboard: Space spins, 1–4 choose, S skips. Works in portrait at 375 px.

### Task 7: Verify and ship

**Files:** Create `.github/workflows/deploy.yml`, `public/CNAME`, `public/icon.svg`, `README.md`.

- [ ] Play in a browser at desktop and phone size, console without errors.
- [ ] Workflow runs tests and build before deploying. Create the public repository, enable Pages, push, check the live page.
