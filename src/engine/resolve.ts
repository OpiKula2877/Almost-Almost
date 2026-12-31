import { pickOne, rand, randInt, shuffle } from './rng';
import { SYMBOLS, WEED, drugRarity, sym } from './symbols';
import type { CellReport, Dir, FxEvent, How, Inst, Part, Run, SpinResult, Tag } from './types';

export const COLS = 5;
export const ROWS = 4;
export const SIZE = COLS * ROWS;
export const TRASH = ['broken_junk', 'blood_stain'];

const DIR8: Dir[] = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
const DIR4 = DIR8.filter(([x, y]) => x === 0 || y === 0);
const DIAG = DIR8.filter(([x, y]) => x !== 0 && y !== 0);
const SIDES = DIR8.filter(([, y]) => y === 0);
const AIMS: Record<string, Dir[]> = {
  rusty_knife: DIR8, scalpel: DIR4, crossbow: DIAG, sniper_rifle: DIR8, shotgun: SIDES,
};
const DRUG_BONUS = { common: 1, uncommon: 2, rare: 4, epic: 8, special: 1 };

/** Who acts first in the Destroy step. */
export const DESTROY_ORDER = [
  'shotgun', 'revolver', 'golden_revolver', 'chainsaw',
  'hitman', 'street_surgeon', 'altar', 'werewolf',
  'junkie', 'cop', 'stoner', 'raccoon', 'cocaine_hippo', 'kebab', 'burglar', 'priest', 'pawnbroker',
  'molotov', 'devil', 'cursed_doll', 'fake_cash', 'scratch_card', 'adrenaline_shot',
  'organ_cooler', 'defibrillator', 'necromancer', 'tombstone', 'gravedigger',
];

interface Cell {
  inst: Inst;
  /** What the symbol is right now; differs from `inst.id` for joints and mirrors. */
  id: string;
  /** A mirror copy never changes the real symbol. */
  copy: boolean;
  n: number;
  perm: number;
  dir: Dir | 'row' | 'col' | null;
  crafted: boolean;
  adds: Part[];
  mults: Part[];
}

export function newInst(run: Run, id: string): Inst {
  return { uid: run.nextUid++, id, perm: 0, n: 0, store: 0 };
}

export function landBoard(run: Run): (Inst | null)[] {
  const landed = shuffle(run, run.deck).slice(0, SIZE);
  const board: (Inst | null)[] = [...landed, ...Array<null>(SIZE - landed.length).fill(null)];
  return shuffle(run, board);
}

const xy = (i: number): [number, number] => [i % COLS, Math.floor(i / COLS)];
const inside = (x: number, y: number) => x >= 0 && x < COLS && y >= 0 && y < ROWS;

export function neighbours(i: number): number[] {
  const [x, y] = xy(i);
  return DIR8.filter(([dx, dy]) => inside(x + dx, y + dy)).map(([dx, dy]) => (y + dy) * COLS + x + dx)
    .sort((a, b) => a - b);
}

function path(i: number, [dx, dy]: Dir): number[] {
  const out: number[] = [];
  let [x, y] = xy(i);
  for (x += dx, y += dy; inside(x, y); x += dx, y += dy) out.push(y * COLS + x);
  return out;
}

function line(i: number, kind: 'row' | 'col'): number[] {
  const [x, y] = xy(i);
  return kind === 'row'
    ? Array.from({ length: COLS }, (_, c) => y * COLS + c)
    : Array.from({ length: ROWS }, (_, r) => r * COLS + x);
}

/** Resolves one landed board. Changes `run` (deck, rng, debt); the caller owns the copy. */
export function resolveBoard(run: Run, board: (Inst | null)[]): SpinResult {
  const perk = (id: string) => run.perks.includes(id);
  const events: FxEvent[] = [];
  const cells: (Cell | null)[] = board.map((inst) => {
    if (!inst) return null;
    inst.n++;
    if (inst.id === 'gambler') inst.store += 3;
    return { inst, id: inst.id, copy: false, n: inst.n, perm: inst.perm, dir: null, crafted: false, adds: [], mults: [] };
  });
  const start = cells.map((c) => c?.id ?? null);
  const reports: (CellReport | null)[] = cells.map((c) =>
    c ? { id: c.id, base: sym(c.id).value, perm: c.perm, adds: [], mults: [], extras: [], pay: 0 } : null);
  const added: string[] = [];
  let destroyed = 0;
  let victims = 0;
  let total = 0;

  const all = Array.from({ length: SIZE }, (_, i) => i);
  const at = (i: number) => cells[i] ?? null;
  const has = (i: number, tag: Tag) => { const c = at(i); return !!c && sym(c.id).tags.includes(tag); };
  const living = (i: number) => has(i, 'L');
  const drug = (i: number) => has(i, 'D');
  const is = (i: number, ...ids: string[]) => { const c = at(i); return !!c && ids.includes(c.id); };
  const cellsOf = (...ids: string[]) => all.filter((i) => is(i, ...ids));
  const near = (i: number, test: (j: number) => boolean) => neighbours(i).filter((j) => at(j) && test(j));
  const nearIds = (i: number, ...ids: string[]) => near(i, (j) => is(j, ...ids));
  const chance = (p: number) => rand(run) < Math.min(1, cellsOf('four_leaf_nug').length ? p * 2 : p);
  const lasts = (id: string) => { const l = sym(id).lasts; return l ? l + (perk('nitrous_refill') ? 1 : 0) : 0; };
  const worth = (i: number) => { const c = at(i); return c ? sym(c.id).value + c.perm : 0; };

  function coins(i: number, amount: number, why: string) {
    if (amount <= 0) return;
    total += amount;
    reports[i]?.extras.push({ label: why, amount });
    earn(at(i)?.id ?? reports[i]?.id ?? why, amount);
    events.push({ t: 'coins', cell: i, amount, why });
  }
  function earn(id: string, amount: number) {
    run.stats.earned[id] = (run.stats.earned[id] ?? 0) + amount;
  }
  function bonus(i: number, amount: number, label: string) {
    if (amount > 0) at(i)?.adds.push({ label, amount });
  }
  function mult(i: number, m: number, by: number) {
    const c = at(i);
    if (!c) return;
    c.mults.push({ label: sym(at(by)!.id).name, amount: m });
    events.push({ t: 'mult', cell: i, by, m });
  }
  function grow(i: number, amount: number) {
    const c = at(i);
    if (!c) return;
    c.perm += amount;
    if (!c.copy) c.inst.perm += amount;
    events.push({ t: 'grow', cell: i, amount });
  }
  function turn(i: number, to: string, by: number | null, temporary = false) {
    const c = at(i)!;
    c.id = to;
    if (!temporary && !c.copy) {
      c.inst.id = to;
      c.inst.n = 0;
    }
    c.n = 0;
    events.push({ t: 'turn', cell: i, to, by });
  }
  function addSymbol(i: number, id: string) {
    added.push(id);
    events.push({ t: 'add', cell: i, id });
  }
  function drop(inst: Inst) {
    run.deck = run.deck.filter((d) => d !== inst);
  }
  function randomOf(test: (s: (typeof SYMBOLS)[string]) => boolean) {
    return pickOne(run, Object.values(SYMBOLS).filter((s) => s.rarity !== 'special' && test(s))).id;
  }

  /** Returns true when the symbol is really gone. */
  function destroy(i: number, by: number, how: How, opt: { force?: boolean; leave?: string } = {}): boolean {
    const c = at(i);
    if (!c) return false;
    const id = c.id;
    const alive = living(i);
    if (i !== by) {
      const guards = near(i, (j) => is(j, 'brick_wall') || (alive && is(j, 'bulletproof_vest', 'lawyer')));
      if ((sym(id).tags.includes('I') && !opt.force) || guards.length) {
        for (const g of guards) if (is(g, 'bulletproof_vest') && alive) coins(g, 4, 'Saved a life');
        events.push({ t: 'blocked', cell: i, by });
        return false;
      }
    }
    const weapon = how === 'shot' || how === 'saw';
    let leave = opt.leave ?? null;
    if (weapon) leave = alive && chance(0.3) ? 'corpse' : 'blood_stain';

    drop(c.inst);
    destroyed++;
    if (alive) { victims++; run.stats.victims++; }
    events.push({ t: 'destroy', cell: i, id, by, how, leave });
    if (id === 'gambler') coins(i, c.inst.store, 'Paid his debts');
    if (id === 'snitch') coins(i, 12, 'Silenced');
    if (id === 'armored_van' && (weapon || how === 'blast')) coins(i, 60, 'Cracked open');
    if (id === 'suspicious_package') addSymbol(i, randomOf((s) => s.rarity === 'rare'));
    if (alive && perk('life_insurance')) coins(i, 3, 'Life Insurance');
    cells[i] = null;
    if (leave) {
      const inst = newInst(run, leave);
      inst.n = 1;
      run.deck.push(inst);
      cells[i] = { inst, id: leave, copy: false, n: 1, perm: 0, dir: null, crafted: false, adds: [], mults: [] };
    }
    return true;
  }

  const flags = {
    empty: cells.filter((c) => !c).length,
    living: all.filter(living).length,
  };

  // 1. Aim -------------------------------------------------------------------
  for (const i of cellsOf('mirror')) {
    const from = near(i, (j) => !at(j)!.copy && !is(j, 'mirror'));
    if (!from.length) continue;
    const c = at(i)!;
    c.copy = true;
    turn(i, at(pickOne(run, from))!.id, i);
    c.n = 1;
  }
  const hits = (i: number, d: Dir): number[] => {
    const p = path(i, d).filter((j) => at(j));
    if (is(i, 'rusty_knife')) { const first = path(i, d)[0]; return first !== undefined && at(first) ? [first] : []; }
    return is(i, 'sniper_rifle') ? p.slice(-1) : p;
  };
  const best = <T>(options: T[], score: (o: T) => number): T => {
    const scores = options.map(score);
    const top = Math.max(...scores);
    return pickOne(run, options.filter((_, k) => scores[k] === top));
  };
  for (const i of all) {
    const c = at(i);
    if (!c) continue;
    const smart = nearIds(i, 'arms_dealer').length > 0;
    const dirs = AIMS[c.id];
    if (dirs) {
      c.dir = !smart ? pickOne(run, dirs)
        : best(dirs, (d) => c.id === 'shotgun'
          ? (hits(i, d).length && !has(hits(i, d)[0]!, 'I') ? hits(i, d).length : 0)
          : hits(i, d).reduce((s, j) => s + worth(j), 0));
    } else if (c.id === 'chainsaw') {
      const kinds = ['row', 'col'] as const;
      c.dir = !smart ? pickOne(run, kinds) : best([...kinds], (k) => line(i, k).filter((j) => j !== i && living(j)).length);
    }
    if (c.dir) events.push({ t: 'aim', cell: i, dir: c.dir });
  }

  // 2. Craft -----------------------------------------------------------------
  const free = (i: number, ...ids: string[]) => nearIds(i, ...ids).filter((j) => !at(j)!.crafted);
  const craft = (maker: string, from: string, to: string, temporary = false) => {
    for (const i of cellsOf(maker)) {
      const target = free(i, from)[0];
      if (target === undefined || at(i)!.crafted) continue;
      turn(target, to, i, temporary);
      at(target)!.crafted = at(i)!.crafted = true;
    }
  };
  craft('rolling_papers', 'ground_flower', 'joint', true);
  for (const i of cellsOf('cake_mix')) {
    // A mirror is no real flower and no real flour.
    const flower = free(i, 'ground_flower').find((j) => !at(j)!.copy);
    if (flower === undefined || at(i)!.copy) continue;
    drop(at(flower)!.inst);
    events.push({ t: 'destroy', cell: flower, id: 'ground_flower', by: i, how: 'eat', leave: null });
    cells[flower] = null;
    turn(i, 'space_cake', i);
    at(i)!.crafted = true;
  }
  craft('grinder', 'weed_nug', 'ground_flower');
  craft('washing_machine', 'fake_cash', 'cash_stack');
  for (const i of cellsOf('granny')) if (near(i, drug).length) turn(i, 'party_granny', i);
  for (const i of cellsOf('full_moon')) {
    for (let k = 0; k < (perk('blood_moon') ? 2 : 1); k++) {
      const people = cellsOf('civilian');
      if (people.length) turn(pickOne(run, people), 'werewolf', i);
    }
  }

  // 3. Destroy ---------------------------------------------------------------
  const oneOf = (list: number[]) => (list.length ? pickOne(run, list) : null);
  const eachNear = (i: number, how: How, pay: number, why: string, ids: string[], force = false) => {
    for (const j of nearIds(i, ...ids)) if (destroy(j, i, how, { force })) coins(i, pay, why);
  };
  const acts: Record<string, (i: number, c: Cell) => void> = {
    shotgun(i, c) {
      const [target, ...behind] = path(i, c.dir as Dir).filter((j) => at(j));
      if (target === undefined || !destroy(target, i, 'shot')) return;
      for (const j of behind) bonus(j, perk('extra_shells') ? 10 : 5, 'Shotgun');
    },
    revolver(i) {
      if (!chance(perk('hollow_points') ? 1 / 3 : 1 / 6)) return;
      const target = oneOf(all.filter(living));
      if (target !== null && destroy(target, i, 'shot')) coins(i, 20, 'Bang');
    },
    golden_revolver(i) {
      const target = oneOf(all.filter(living));
      if (target !== null && destroy(target, i, 'shot')) { coins(i, 15, 'Bang'); grow(i, 1); }
    },
    chainsaw(i, c) {
      for (const j of line(i, c.dir as 'row' | 'col'))
        if (j !== i && living(j) && destroy(j, i, 'saw')) coins(i, 25, 'Cut');
    },
    hitman(i) {
      const target = oneOf(near(i, living));
      if (target !== null && destroy(target, i, 'blade', { leave: 'corpse' })) coins(i, 12, 'Contract');
    },
    street_surgeon(i) {
      if (!nearIds(i, 'scalpel').length) return;
      const target = oneOf(near(i, living));
      if (target !== null && destroy(target, i, 'blade', { leave: 'corpse' })) addSymbol(i, 'kidney');
    },
    altar(i) {
      for (const j of near(i, (k) => living(k) && !is(k, 'cultist')))
        if (destroy(j, i, 'altar')) grow(i, perk('blood_pact') ? 4 : 3);
    },
    werewolf(i) {
      const target = oneOf(near(i, living));
      if (target !== null && destroy(target, i, 'eat')) coins(i, 8, 'Dinner');
    },
    junkie(i) {
      const drugs = near(i, drug);
      if (!drugs.length) return;
      const target = drugs.reduce((a, b) => (sym(at(b)!.id).value > sym(at(a)!.id).value ? b : a));
      const value = sym(at(target)!.id).value;
      if (destroy(target, i, 'eat')) coins(i, value * 6, 'Fix');
    },
    cop(i) {
      if (nearIds(i, 'dealer').length) return coins(i, 8, 'Bribe');
      for (const j of near(i, (k) => drug(k) || is(k, 'fake_cash')))
        if (perk('police_scanner') || destroy(j, i, 'grab')) coins(i, 4, 'Evidence');
    },
    stoner(i) {
      eachNear(i, 'eat', 5, 'Munchies', ['pizza_slice']);
      eachNear(i, 'eat', 15, 'Munchies', ['space_cake']);
    },
    raccoon(i) { eachNear(i, 'eat', 4, 'Trash dinner', ['broken_junk', 'pizza_slice']); },
    cocaine_hippo(i) {
      const target = oneOf(near(i, drug));
      if (target !== null && destroy(target, i, 'eat')) grow(i, 3);
    },
    kebab(i) {
      const eater = oneOf(near(i, living));
      if (eater !== null) { grow(eater, 2); destroy(i, i, 'eat'); }
    },
    burglar(i) {
      const target = nearIds(i, 'safe')[0];
      if (target !== undefined && destroy(target, i, 'grab', { force: true })) coins(i, perk('getaway_car') ? 55 : 40, 'Heist');
    },
    priest(i) {
      eachNear(i, 'holy', 20, 'Banished', ['cursed_doll', 'zombie', 'ghost', 'werewolf', 'devil'], true);
    },
    pawnbroker(i) { eachNear(i, 'grab', 6, 'Pawned', ['broken_junk']); },
    molotov(i, c) {
      if (c.n < lasts('molotov')) return;
      for (const j of near(i, () => true)) if (destroy(j, i, 'blast')) coins(i, 5, 'Boom');
      destroy(i, i, 'blast');
    },
    devil(i) {
      const target = oneOf(all.filter((j) => j !== i && at(j)));
      if (target !== null) destroy(target, i, 'curse');
    },
    cursed_doll(i) {
      if (!chance(0.2)) return;
      const target = oneOf(near(i, () => true));
      if (target !== null) destroy(target, i, 'curse', { leave: pickOne(run, TRASH) });
    },
    fake_cash(i) { if (chance(0.1)) destroy(i, i, 'self'); },
    scratch_card(i) {
      const win = randInt(run, 0, 12);
      events.push({ t: 'roll', cell: i, value: win });
      coins(i, win, 'Scratched');
      destroy(i, i, 'self');
    },
    adrenaline_shot(i) {
      const target = oneOf(near(i, living));
      if (target === null) return;
      mult(target, 8, i);
      destroy(i, i, 'self');
    },
    organ_cooler(i) { eachNear(i, 'grab', 15, 'Fresh stock', ['corpse']); },
    defibrillator(i) {
      for (const j of nearIds(i, 'corpse')) { turn(j, 'civilian', i); coins(i, 10, 'Clear!'); }
    },
    necromancer(i) { for (const j of nearIds(i, 'corpse')) turn(j, 'zombie', i); },
    tombstone(i) {
      const target = nearIds(i, 'corpse')[0];
      if (target === undefined || !destroy(target, i, 'clean')) return;
      grow(i, 2);
      if (perk('extra_plot')) coins(i, 4, 'Extra Plot');
    },
    gravedigger(i) {
      for (const j of cellsOf('blood_stain')) if (destroy(j, i, 'clean')) coins(i, 3, 'Cleaned');
      for (const j of cellsOf('corpse')) if (destroy(j, i, 'clean')) coins(i, perk('extra_plot') ? 9 : 5, 'Buried');
    },
  };
  for (const id of DESTROY_ORDER)
    for (const i of cellsOf(id)) {
      const c = at(i);
      if (c && c.id === id) acts[id]!(i, c);
    }

  // 4. Bonus -----------------------------------------------------------------
  const row = (i: number) => Math.floor(i / COLS);
  const count = (i: number, ...ids: string[]) => nearIds(i, ...ids).length;
  const rolls = new Map<number, number>();
  for (const i of cellsOf('loaded_dice')) {
    rolls.set(i, randInt(run, 1, 6));
    events.push({ t: 'roll', cell: i, value: rolls.get(i)! });
  }
  const flat: Record<string, (i: number, c: Cell) => void> = {
    stoner(i) { bonus(i, count(i, ...WEED), 'Weed nearby'); },
    party_pill(i) { if (chance(0.25)) bonus(i, 4, 'Good batch'); },
    rat(i) { if (chance(0.1)) addSymbol(i, 'rat'); },
    cultist(i) { bonus(i, cellsOf('cultist').length - 1, 'Other cultists'); },
    rusty_knife(i, c) {
      const target = hits(i, c.dir as Dir)[0];
      if (target !== undefined && living(target) && chance(0.25)) addSymbol(target, 'blood_stain');
    },
    energy_drink(i) { for (const j of near(i, living)) bonus(j, 2, 'Energy Drink'); },
    raver(i) {
      if (line(i, 'row').some((j) => is(j, 'boombox', 'disco_ball'))) bonus(i, 3, 'Music');
      bonus(i, 2 * count(i, 'party_pill'), 'Party Pill');
    },
    pigeon(i) { if (row(i) === 0) bonus(i, 3, 'Top row'); },
    basement_dweller(i) { if (row(i) === ROWS - 1) bonus(i, 3, 'Bottom row'); },
    creepy_twins(i) { if (count(i, 'creepy_twins')) bonus(i, 5, 'Come play with us'); },
    gym_bro(i) { if (count(i, 'energy_drink')) grow(i, 1); },
    black_cat(i) { if (chance(0.13)) bonus(i, 13, 'Bad luck'); },
    dealer(i) {
      const extra = perk('street_cred') ? 1 : 0;
      for (const j of near(i, drug)) bonus(i, DRUG_BONUS[drugRarity(at(j)!.id)] + extra, sym(at(j)!.id).name);
    },
    magic_mushrooms(i) {
      const v = randInt(run, 0, 6);
      events.push({ t: 'roll', cell: i, value: v });
      bonus(i, v, 'Trip');
    },
    boombox(i) { for (const j of line(i, 'row')) if (j !== i) bonus(j, perk('subwoofer') ? 2 : 1, 'Boombox'); },
    disco_ball(i) {
      for (const j of new Set([...line(i, 'row'), ...line(i, 'col')])) if (living(j)) bonus(j, perk('subwoofer') ? 4 : 3, 'Disco Ball');
    },
    safe(i, c) { if (c.n % 4 === 0) bonus(i, 18, 'Unlocked'); },
    therapist(i) { bonus(i, 2 * near(i, living).length, 'Patients'); },
    loaded_dice(i) {
      const v = rolls.get(i)!;
      bonus(i, v, 'Roll');
      bonus(i, 5 * [...rolls].filter(([j, w]) => j !== i && w === v).length, 'Same number');
    },
    mule(i, c) {
      if (c.n % 4 === 0) addSymbol(i, randomOf((s) => s.tags.includes('D') && (s.rarity === 'common' || s.rarity === 'uncommon')));
    },
    ouija_board(i) {
      bonus(i, 3 * cellsOf('corpse', 'zombie', 'ghost').length, 'The dead');
      if (chance(0.1)) addSymbol(i, 'ghost');
    },
    dumpster(i) { bonus(i, 2 * destroyed, 'Destroyed symbols'); },
    corner_boy(i) { if ([0, COLS - 1, SIZE - COLS, SIZE - 1].includes(i)) bonus(i, 8, 'Corner'); },
    introvert(i) { bonus(i, neighbours(i).filter((j) => !at(j)).length, 'Personal space'); },
    nosy_neighbour(i) {
      bonus(i, 3 * near(i, drug).length, 'Gossip');
      if (chance(0.1)) addSymbol(i, 'cop');
    },
    glass_bong(i) { bonus(i, 3 * count(i, ...WEED), 'Weed nearby'); },
    hydra_bong(i) { bonus(i, 2 * cellsOf(...WEED).length, 'Weed on the board'); },
    organ_cooler(i) { bonus(i, 6 * count(i, 'kidney'), 'Kidney'); },
    tiny_slot_machine(i) {
      const others = shuffle(run, all.filter((j) => j !== i && at(j))).slice(0, 3);
      const sum = others.reduce((s, j) => s + sym(at(j)!.id).value, 0);
      const jackpot = others.length === 3 && others.every((j) => at(j)!.id === at(others[0]!)!.id);
      bonus(i, sum * (jackpot ? 10 : 1), jackpot ? 'JACKPOT' : 'Reels');
    },
    lawyer(i) { bonus(i, 5 * count(i, 'cop', 'dealer', 'hitman', 'kingpin'), 'Clients'); },
    loan_shark() { run.debtExtra += 5; },
    kingpin(i) { bonus(i, 2 * all.filter(drug).length, 'Drugs on the board'); },
    reaper(i) { if (victims) { bonus(i, 8 * victims, 'Souls'); grow(i, victims); } },
    blood_stain(i) { bonus(i, 4 * count(i, 'altar', 'cultist'), 'Ritual'); },
  };
  const perkAdds: [perk: string, amount: number, test: (i: number) => boolean][] = [
    ['stash_bag', 1, (i) => is(i, 'weed_nug')],
    ['hemp_wraps', 3, (i) => is(i, 'joint')],
    ['mop_bucket', 1, (i) => is(i, 'blood_stain')],
    ['cake_tin', 4, (i) => is(i, 'space_cake')],
    ['body_bags', 3, (i) => is(i, 'corpse')],
    ['rabies', 1, (i) => is(i, 'rat', 'raccoon', 'black_cat')],
    ['union_card', 2, (i) => is(i, 'civilian')],
    ['money_counter', 2, (i) => is(i, 'cash_stack', 'fake_cash')],
    ['ritual_robes', 1, (i) => is(i, 'cultist')],
    ['hazard_pay', 2, (i) => has(i, 'W')],
  ];
  for (const i of all) {
    const c = at(i);
    if (!c) continue;
    flat[c.id]?.(i, c);
    for (const [id, amount, test] of perkAdds) if (perk(id) && test(i)) bonus(i, amount, 'Perk');
  }

  // 5. Multiply --------------------------------------------------------------
  const blade = perk('whetstone') ? 4 : 3;
  const scope = perk('scope') ? 1 : 0;
  const multiply: Record<string, (i: number, c: Cell) => void> = {
    lighter(i) { for (const j of nearIds(i, 'joint')) mult(j, 2, i); },
    rusty_knife(i, c) { for (const j of hits(i, c.dir as Dir)) mult(j, blade, i); },
    scalpel(i, c) { for (const j of hits(i, c.dir as Dir)) mult(j, blade, i); },
    crossbow(i, c) { for (const j of hits(i, c.dir as Dir)) mult(j, 2 + scope, i); },
    sniper_rifle(i, c) { for (const j of hits(i, c.dir as Dir)) mult(j, 6 + scope, i); },
    black_candle(i) { for (const j of nearIds(i, 'altar', 'cultist', 'cursed_doll')) mult(j, 2, i); },
    laughing_gas(i) { for (const j of near(i, () => true)) mult(j, 2, i); },
    cocaine(i) { for (const j of near(i, living)) mult(j, 2, i); },
    heroin(i) { for (const j of near(i, (k) => living(k) && !is(k, 'dealer', 'kingpin'))) mult(j, 0, i); },
    snitch(i) { for (const j of nearIds(i, 'dealer', 'kingpin')) mult(j, 0, i); },
    kingpin(i) { for (const j of cellsOf('dealer')) mult(j, 2, i); },
    hydra_bong(i) { for (const j of cellsOf('joint')) mult(j, 2, i); },
  };
  for (const i of all) {
    const c = at(i);
    if (c) multiply[c.id]?.(i, c);
  }

  // 6. Payout ----------------------------------------------------------------
  const pays = new Map<number, number>();
  const payCell = (i: number, base: number) => {
    const c = at(i)!;
    const sum = base + c.perm + c.adds.reduce((s, p) => s + p.amount, 0);
    const pay = c.mults.reduce((s, p) => s * p.amount, sum);
    pays.set(i, pay);
    const extras = reports[i]?.extras ?? [];
    reports[i] = { id: c.id, base, perm: c.perm, adds: c.adds, mults: c.mults, extras, pay };
    if (pay > 0) {
      total += pay;
      earn(c.id, pay);
      events.push({ t: 'pay', cell: i, amount: pay });
    }
  };
  for (const i of all) if (at(i) && !is(i, 'voodoo_doll')) payCell(i, sym(at(i)!.id).value);
  for (const i of cellsOf('voodoo_doll')) payCell(i, Math.max(0, ...near(i, living).map((j) => pays.get(j) ?? 0)));

  const perkPay: Part[] = [];
  const perkCoins = (id: string, amount: number, label: string) => {
    if (!perk(id) || amount <= 0) return;
    total += amount;
    perkPay.push({ label, amount });
    events.push({ t: 'perk', id, amount });
  };
  if (flags.empty >= 5) perkCoins('minimalist', 5, 'Minimalist');
  if (run.deck.length > 30) perkCoins('overcrowded_flat', 8, 'Overcrowded Flat');
  if (flags.empty === 0) perkCoins('full_house', 10, 'Full House');
  if (flags.living >= 10) perkCoins('group_therapy', 10, 'Group Therapy');
  if ((run.stats.spins + 1) % 10 === 0) perkCoins('night_shift', total, 'Night Shift');

  // 7. Aftermath -------------------------------------------------------------
  for (const i of all) {
    const c = at(i);
    if (!c || c.copy) continue;
    const limit = lasts(c.inst.id);
    if (limit && c.inst.n >= limit) {
      drop(c.inst);
      events.push({ t: 'expire', cell: i, id: c.inst.id });
      if (c.inst.id === 'suspicious_package') addSymbol(i, randomOf((s) => s.rarity === 'rare'));
      cells[i] = null;
    }
  }
  if (perk('mop_bucket')) {
    const stain = oneOf(cellsOf('blood_stain'));
    if (stain !== null) {
      drop(at(stain)!.inst);
      events.push({ t: 'expire', cell: stain, id: 'blood_stain' });
      cells[stain] = null;
    }
  }
  for (const id of added) run.deck.push(newInst(run, id));

  return { start, events, cells: reports, end: cells.map((c) => c?.id ?? null), perkPay, total };
}
