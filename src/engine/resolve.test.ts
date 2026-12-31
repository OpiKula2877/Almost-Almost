import { describe, expect, it } from 'vitest';
import { newRun, spin } from './game';
import { SIZE, landBoard, neighbours, newInst, resolveBoard } from './resolve';
import { SYMBOLS } from './symbols';
import type { Dir, FxEvent, Inst, Run, SpinResult } from './types';

interface Opt { perks?: string[]; seed?: number; n?: Record<number, number>; spins?: number; extraDeck?: string[] }
interface Out { run: Run; r: SpinResult; deck: string[]; pay: (i: number) => number; extra: (i: number) => number; inst: (uid: number) => Inst | undefined }

/** Cell numbers: 0-4 top row, 5-9, 10-14, 15-19 bottom row. uid of a symbol is its cell + 1. */
function play(layout: Record<number, string>, opt: Opt = {}): Out {
  const run = newRun(opt.seed ?? 1);
  run.deck = [];
  run.perks = opt.perks ?? [];
  run.stats.spins = opt.spins ?? 0;
  const board: (Inst | null)[] = Array(SIZE).fill(null);
  for (const [cell, id] of Object.entries(layout)) {
    const inst = { ...newInst(run, id), uid: Number(cell) + 1, n: opt.n?.[Number(cell)] ?? 0 };
    board[Number(cell)] = inst;
    run.deck.push(inst);
  }
  run.nextUid = 100;
  for (const id of opt.extraDeck ?? []) run.deck.push(newInst(run, id));
  const r = resolveBoard(run, board);
  return {
    run, r, deck: run.deck.map((d) => d.id).sort(),
    pay: (i) => r.cells[i]?.pay ?? 0,
    extra: (i) => (r.cells[i]?.extras ?? []).reduce((s, p) => s + p.amount, 0),
    inst: (uid) => run.deck.find((d) => d.uid === uid),
  };
}
/** Tries seeds until `want` holds, so tests can ask for one outcome of a random symbol. */
function until(layout: Record<number, string>, want: (o: Out) => boolean, opt: Opt = {}): Out {
  for (let seed = 1; seed < 3000; seed++) {
    const o = play(layout, { ...opt, seed });
    if (want(o)) return o;
  }
  throw new Error('outcome never happened');
}
const aimed = (cell: number, dir: Dir | 'row' | 'col') => (o: Out) =>
  o.r.events.some((e) => e.t === 'aim' && e.cell === cell && String(e.dir) === String(dir));
const count = (o: Out, t: FxEvent['t']) => o.r.events.filter((e) => e.t === t).length;
const rate = (layout: Record<number, string>, hit: (o: Out) => boolean, opt: Opt = {}) => {
  let n = 0;
  for (let seed = 1; seed <= 2000; seed++) if (hit(play(layout, { ...opt, seed: seed * 7919 }))) n++;
  return n / 2000;
};
const UP: Dir = [0, -1], DOWN: Dir = [0, 1], LEFT: Dir = [-1, 0], RIGHT: Dir = [1, 0];

describe('board', () => {
  it('has 8 neighbours inside, 3 in a corner, none across the edge', () => {
    expect(neighbours(6)).toEqual([0, 1, 2, 5, 7, 10, 11, 12]);
    expect(neighbours(0)).toEqual([1, 5, 6]);
    expect(neighbours(9)).toEqual([3, 4, 8, 13, 14]);
  });
  it('lands every symbol once and at most 20', () => {
    const run = newRun(5);
    expect(landBoard(run).filter(Boolean)).toHaveLength(5);
    for (let i = 0; i < 30; i++) run.deck.push(newInst(run, 'rat'));
    const board = landBoard(run);
    expect(board).toHaveLength(20);
    expect(new Set(board.map((b) => b!.uid)).size).toBe(20);
  });
  it('an empty deck spins and pays nothing', () => {
    expect(play({}).r.total).toBe(0);
    expect(spin({ ...newRun(1), deck: [] })!.result.total).toBe(0);
  });
  it('the total equals everything that was reported', () => {
    for (let seed = 1; seed < 400; seed++) {
      const run = newRun(seed);
      const ids = Object.keys(SYMBOLS);
      run.deck = Array.from({ length: 24 }, (_, k) => newInst(run, ids[(seed * 31 + k * 17) % ids.length]!));
      const r = resolveBoard(run, landBoard(run));
      const events = r.events.reduce((s, e) => s + (e.t === 'pay' || e.t === 'coins' || e.t === 'perk' ? e.amount : 0), 0);
      expect(events).toBe(r.total);
      expect(new Set(run.deck.map((d) => d.uid)).size).toBe(run.deck.length);
    }
  });
});

describe('coffee shop', () => {
  it('Grinder makes one Ground Flower for good', () => {
    const o = play({ 6: 'grinder', 7: 'weed_nug', 5: 'weed_nug' });
    expect(o.deck).toEqual(['grinder', 'ground_flower', 'weed_nug']);
    expect(o.r.total).toBe(1 + 2 + 1);
  });
  it('Rolling Papers make a Joint only for this spin', () => {
    const o = play({ 6: 'rolling_papers', 7: 'ground_flower' });
    expect(o.pay(7)).toBe(5);
    expect(o.r.end[7]).toBe('joint');
    expect(o.deck).toEqual(['ground_flower', 'rolling_papers']);
  });
  it('a freshly ground flower is not rolled in the same spin', () => {
    const o = play({ 6: 'grinder', 7: 'weed_nug', 8: 'rolling_papers' });
    expect(o.r.end[7]).toBe('ground_flower');
  });
  it('Lighter doubles a Joint', () => {
    expect(play({ 6: 'rolling_papers', 7: 'ground_flower', 8: 'lighter' }).pay(7)).toBe(10);
  });
  it('Cake Mix becomes Space Cake and keeps the flower, Stoner likes it', () => {
    const o = play({ 6: 'cake_mix', 7: 'ground_flower' });
    expect(o.deck).toEqual(['ground_flower', 'space_cake']);
    expect(o.pay(6)).toBe(6);
    const s = play({ 6: 'stoner', 7: 'space_cake', 1: 'pizza_slice' });
    expect(s.pay(6)).toBe(1 + 6 + 3);
    expect(s.deck).toHaveLength(3);
  });
  it('Stoner, Glass Bong and Hydra Bong count weed', () => {
    const o = play({ 6: 'stoner', 7: 'weed_nug', 2: 'glass_bong', 19: 'hydra_bong', 12: 'ground_flower' });
    expect([o.pay(6), o.pay(2), o.pay(19)]).toEqual([1 + 2, 2 + 3, 5 + 4]);
  });
  it('Four-Leaf Nug doubles chances', () => {
    const lucky = (o: Out) => o.pay(0) === 5;
    expect(rate({ 0: 'party_pill' }, lucky)).toBeCloseTo(0.25, 1);
    expect(rate({ 0: 'party_pill', 19: 'four_leaf_nug' }, lucky)).toBeCloseTo(0.5, 1);
  });
});

describe('cartel', () => {
  it('Dealer pays by rarity', () => {
    const o = play({ 6: 'dealer', 0: 'weed_nug', 1: 'magic_mushrooms', 2: 'heroin', 5: 'ground_flower' });
    expect(o.pay(6)).toBe(1 + 1 + 2 + 4 + 2);
  });
  it('Junkie pays 3x the priciest drug and leaves it alone', () => {
    const o = play({ 6: 'junkie', 5: 'weed_nug', 7: 'heroin' });
    expect(o.pay(6)).toBe(15);
    expect(o.deck).toHaveLength(3);
  });
  it('Cop is paid for drugs, or takes a bribe next to Dealer', () => {
    const o = play({ 6: 'cop', 5: 'weed_nug', 7: 'fake_cash' });
    expect([o.pay(6), o.pay(7), o.deck.length]).toEqual([2 + 6, 0, 3]);
    expect(play({ 6: 'cop', 5: 'weed_nug', 7: 'dealer' }).pay(6)).toBe(2 + 8);
  });
  it('Cocaine doubles and Heroin silences living neighbours', () => {
    expect(play({ 6: 'cocaine', 7: 'civilian' }).pay(7)).toBe(2);
    const o = play({ 6: 'heroin', 7: 'civilian', 5: 'dealer', 1: 'lighter' });
    expect([o.pay(7), o.pay(5), o.pay(1)]).toEqual([0, 5, 1]);
  });
  it('Kingpin counts drugs and doubles Dealers', () => {
    const o = play({ 0: 'kingpin', 19: 'dealer', 10: 'weed_nug' });
    expect([o.pay(0), o.pay(19)]).toEqual([6, 2]);
  });
  it('Snitch silences the Dealer and pays when killed', () => {
    expect(play({ 6: 'snitch', 7: 'dealer' }).pay(7)).toBe(0);
    expect(play({ 6: 'altar', 7: 'snitch' }).extra(7)).toBe(12);
  });
  it('Cocaine Hippo grows next to a drug', () => {
    const o = play({ 6: 'cocaine_hippo', 7: 'weed_nug', 5: 'weed_nug' });
    expect([o.pay(6), o.inst(7)!.perm, o.deck.length]).toEqual([8, 2, 3]);
    expect(play({ 6: 'cocaine_hippo' }).pay(6)).toBe(6);
  });
  it('Lawyer protects and bills clients', () => {
    const o = play({ 6: 'lawyer', 7: 'dealer', 8: 'altar' });
    expect(o.deck).toContain('dealer');
    expect(o.pay(6)).toBe(3 + 5);
  });
  it('Mule adds a drug every fourth landing', () => {
    expect(play({ 0: 'mule' }, { n: { 0: 3 } }).deck).toHaveLength(2);
    expect(play({ 0: 'mule' }, { n: { 0: 2 } }).deck).toHaveLength(1);
  });
  it('Corner Boy, Nosy Neighbour and Magic Mushrooms', () => {
    expect(play({ 4: 'corner_boy' }).pay(4)).toBe(10);
    expect(play({ 3: 'corner_boy' }).pay(3)).toBe(2);
    expect(play({ 6: 'nosy_neighbour', 7: 'weed_nug' }).pay(6)).toBe(4);
    expect(rate({ 0: 'nosy_neighbour' }, (o) => o.deck.includes('cop'))).toBeCloseTo(0.1, 1);
    const seen = new Set(Array.from({ length: 200 }, (_, seed) => play({ 0: 'magic_mushrooms' }, { seed }).pay(0)));
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});

describe('weapons', () => {
  it('Rusty Knife triples exactly the symbol it points at', () => {
    const o = until({ 6: 'rusty_knife', 7: 'cash_stack', 8: 'cash_stack' }, aimed(6, RIGHT));
    expect([o.pay(7), o.pay(8)]).toEqual([15, 5]);
    expect(play({ 6: 'rusty_knife' }).r.total).toBe(1);
  });
  it('Rusty Knife may add a Blood Stain only for a living target', () => {
    until({ 6: 'rusty_knife', 7: 'civilian' }, (o) => aimed(6, RIGHT)(o) && o.deck.includes('blood_stain'));
    expect(rate({ 6: 'rusty_knife', 7: 'cash_stack' }, (o) => o.deck.includes('blood_stain'))).toBe(0);
  });
  it('Scalpel triples its whole path', () => {
    const o = until({ 5: 'scalpel', 6: 'cash_stack', 9: 'cash_stack', 0: 'cash_stack' }, aimed(5, RIGHT));
    expect([o.pay(6), o.pay(9), o.pay(0)]).toEqual([15, 15, 5]);
  });
  it('Crossbow doubles a diagonal', () => {
    const o = until({ 0: 'crossbow', 6: 'cash_stack', 12: 'cash_stack', 1: 'cash_stack' }, aimed(0, [1, 1]));
    expect([o.pay(6), o.pay(12), o.pay(1)]).toEqual([10, 10, 5]);
  });
  it('Sniper Rifle hits the farthest symbol', () => {
    const o = until({ 0: 'sniper_rifle', 1: 'cash_stack', 3: 'cash_stack' }, aimed(0, RIGHT));
    expect([o.pay(1), o.pay(3)]).toEqual([5, 30]);
  });
  it('Shotgun destroys the first symbol and boosts the rest', () => {
    const o = until({ 0: 'shotgun', 2: 'cash_stack', 3: 'cash_stack', 4: 'lighter' }, aimed(0, RIGHT));
    expect([o.pay(2), o.pay(3), o.pay(4)]).toEqual([0, 10, 6]);
    expect(o.r.end[2]).toBe('blood_stain');
  });
  it('an indestructible symbol stops the Shotgun', () => {
    const o = until({ 0: 'shotgun', 2: 'safe', 3: 'cash_stack' }, aimed(0, RIGHT));
    expect(o.pay(3)).toBe(5);
    expect(o.deck).toContain('safe');
  });
  it('Chainsaw cuts every living symbol in its line', () => {
    const o = until({ 5: 'chainsaw', 6: 'civilian', 8: 'rat', 9: 'cash_stack', 0: 'civilian' }, aimed(5, 'row'));
    expect(o.extra(5)).toBe(50);
    expect(o.deck).toContain('cash_stack');
    expect(o.r.end[0]).toBe('civilian');
    expect(['blood_stain', 'corpse']).toContain(o.r.end[6]);
  });
  it('weapon victims leave a Corpse in 30% of cases', () => {
    expect(rate({ 0: 'golden_revolver', 9: 'civilian' }, (o) => o.r.end[9] === 'corpse')).toBeCloseTo(0.3, 1);
  });
  it('Revolver fires 1 in 6, Golden Revolver always', () => {
    expect(rate({ 0: 'revolver', 9: 'civilian' }, (o) => o.extra(0) === 20)).toBeCloseTo(1 / 6, 1);
    const g = play({ 0: 'golden_revolver', 9: 'civilian' });
    expect([g.extra(0), g.pay(0), g.inst(1)!.perm]).toEqual([15, 5, 1]);
  });
  it('Arms Dealer finds the best direction', () => {
    expect(rate({ 6: 'scalpel', 11: 'arms_dealer', 9: 'cash_stack' }, (o) => o.pay(9) === 15)).toBe(1);
    expect(rate({ 6: 'chainsaw', 0: 'arms_dealer', 9: 'rat' }, (o) => o.extra(6) === 25)).toBe(1);
    expect(rate({ 7: 'shotgun', 12: 'arms_dealer', 5: 'safe', 8: 'lighter', 9: 'cash_stack' }, (o) => o.pay(9) === 10)).toBe(1);
  });
  it('multipliers multiply each other', () => {
    const o = until({ 6: 'rusty_knife', 7: 'cash_stack', 8: 'laughing_gas' }, aimed(6, RIGHT));
    expect(o.pay(7)).toBe(5 * 3 * 2);
  });
});

describe('killing', () => {
  it('Shotgun acts before Altar', () => {
    const o = until({ 0: 'shotgun', 1: 'altar', 6: 'civilian' }, aimed(0, RIGHT));
    expect(o.deck).toEqual(['blood_stain', 'civilian', 'shotgun']);
  });
  it('Altar sacrifices the living but no Cultist, and grows now and for good', () => {
    const o = play({ 6: 'altar', 5: 'civilian', 7: 'rat', 1: 'cultist' });
    expect(o.pay(6)).toBe(7);
    expect(o.inst(7)!.perm).toBe(6);
    expect(o.deck).toEqual(['altar', 'cultist']);
    expect(o.r.end[5]).toBeNull();
  });
  it('Blood Stain pays next to Altar and Cultist', () => {
    expect(play({ 6: 'blood_stain', 5: 'altar', 7: 'cultist' }).pay(6)).toBe(8);
  });
  it('Cultists count each other, Black Candle doubles them', () => {
    const o = play({ 0: 'cultist', 1: 'cultist', 19: 'cultist', 5: 'black_candle' });
    expect([o.pay(0), o.pay(19)]).toEqual([6, 3]);
  });
  it('Hitman leaves a Corpse, Gravedigger buries it in the same spin', () => {
    const o = play({ 6: 'hitman', 7: 'civilian', 19: 'gravedigger', 15: 'blood_stain' }, { seed: 3 });
    expect(o.extra(6)).toBe(12);
    expect(o.extra(19)).toBe(8);
    expect(o.deck).toEqual(['gravedigger', 'hitman']);
  });
  it('Organ Cooler and Tombstone use a Corpse, Defibrillator and Necromancer turn it', () => {
    const c = play({ 6: 'organ_cooler', 7: 'corpse', 5: 'kidney' });
    expect([c.pay(6), c.deck.length]).toEqual([2 + 6 + 6, 3]);
    const d = play({ 6: 'defibrillator', 7: 'corpse' });
    expect([d.deck, d.extra(6)]).toEqual([['civilian', 'defibrillator'], 10]);
    expect(play({ 6: 'necromancer', 7: 'corpse' }).deck).toEqual(['necromancer', 'zombie']);
    const t = play({ 6: 'tombstone', 7: 'corpse', 5: 'corpse' });
    expect([t.pay(6), t.inst(7)!.perm, t.deck.length]).toEqual([2, 1, 3]);
  });
  it('Gravedigger cleans only after the bodies were used', () => {
    const o = play({ 6: 'organ_cooler', 7: 'corpse', 19: 'gravedigger' });
    expect([o.pay(6), o.extra(19), o.deck]).toEqual([8, 5, ['gravedigger', 'organ_cooler']]);
    expect(o.r.end[7]).toBeNull();
  });
  it('Street Surgeon needs a Scalpel', () => {
    expect(play({ 6: 'street_surgeon', 7: 'civilian' }).deck).toContain('civilian');
    expect(play({ 6: 'street_surgeon', 7: 'civilian', 5: 'scalpel' }).deck).toEqual(['corpse', 'kidney', 'scalpel', 'street_surgeon']);
  });
  it('Reaper and Dumpster count this spin', () => {
    const o = play({ 6: 'altar', 5: 'civilian', 7: 'rat', 19: 'reaper', 15: 'dumpster' });
    expect(o.pay(19)).toBe(3 + 16 + 2);
    expect(o.pay(15)).toBe(4);
  });
  it('Gambler pays his savings when destroyed', () => {
    const run = newRun(1);
    const gambler = { ...newInst(run, 'gambler'), store: 9 };
    const altar = newInst(run, 'altar');
    run.deck = [gambler, altar];
    const board: (Inst | null)[] = Array(SIZE).fill(null);
    board[0] = gambler; board[1] = altar;
    expect(resolveBoard(run, board).total).toBe(12 + 4);
  });
  it('Brick Wall, Bulletproof Vest and indestructible symbols protect', () => {
    expect(play({ 6: 'altar', 7: 'civilian', 8: 'brick_wall' }).deck).toContain('civilian');
    const v = play({ 6: 'altar', 7: 'civilian', 8: 'bulletproof_vest' });
    expect(v.deck).toContain('civilian');
    expect(v.extra(8)).toBe(4);
    expect(play({ 6: 'altar', 7: 'reaper' }).deck).toContain('reaper');
  });
  it('Werewolf likes company, Full Moon makes one', () => {
    const o = play({ 6: 'werewolf', 7: 'rat', 5: 'rat' });
    expect([o.pay(6), play({ 6: 'werewolf' }).pay(6)]).toEqual([11, 5]);
    expect(play({ 0: 'full_moon', 19: 'civilian', 9: 'civilian' }).deck.filter((d) => d === 'werewolf')).toHaveLength(1);
  });
  it('Priest is paid for every unholy neighbour', () => {
    const o = play({ 6: 'priest', 7: 'ghost', 5: 'zombie' });
    expect([o.pay(6), o.deck.length]).toEqual([2 + 12, 3]);
  });
  it('Devil destroys one other symbol, Cursed Doll curses 1 in 5', () => {
    expect(play({ 0: 'devil', 9: 'lighter', 19: 'lighter' }).deck).toEqual(['devil', 'lighter']);
    expect(rate({ 6: 'cursed_doll', 7: 'lighter' }, (o) => !o.deck.includes('lighter'))).toBeCloseTo(0.2, 1);
  });
});

describe('money', () => {
  it('Safe pays every fourth landing, Burglar visits it', () => {
    expect(play({ 0: 'safe' }, { n: { 0: 3 } }).pay(0)).toBe(18);
    expect(play({ 0: 'safe' }, { n: { 0: 2 } }).pay(0)).toBe(0);
    const o = play({ 6: 'burglar', 7: 'safe' });
    expect([o.pay(6), o.deck]).toEqual([11, ['burglar', 'safe']]);
  });
  it('Washing Machine launders Fake Cash', () => {
    const o = play({ 6: 'washing_machine', 7: 'fake_cash' });
    expect([o.pay(7), o.deck]).toEqual([5, ['cash_stack', 'washing_machine']]);
  });
  it('Scratch Card wins 1 in 5 and stays', () => {
    expect(rate({ 0: 'scratch_card' }, (o) => o.pay(0) === 10)).toBeCloseTo(0.2, 1);
    expect(rate({ 0: 'scratch_card' }, (o) => o.deck.length === 1)).toBe(1);
  });
  it('Armored Van pays for weapons and Molotov only', () => {
    expect(until({ 0: 'shotgun', 1: 'armored_van' }, aimed(0, RIGHT)).extra(1)).toBe(60);
    expect(play({ 6: 'molotov', 7: 'armored_van' }, { n: { 6: 2 } }).r.total).toBe(68);
    expect(play({ 0: 'devil', 9: 'armored_van' }).r.total).toBe(13);
  });
  it('Loaded Dice match each other', () => {
    const o = until({ 0: 'loaded_dice', 19: 'loaded_dice' }, (x) => {
      const rolls = x.r.events.flatMap((e) => (e.t === 'roll' ? [e.value] : []));
      return rolls[0] === 4 && rolls[1] === 4;
    });
    expect([o.pay(0), o.pay(19)]).toEqual([9, 9]);
  });
  it('Tiny Slot Machine sums 3 symbols, three of a kind pays 10x', () => {
    expect(play({ 0: 'tiny_slot_machine', 9: 'cash_stack', 19: 'cash_stack', 15: 'cash_stack' }).pay(0)).toBe(150);
    expect(play({ 0: 'tiny_slot_machine', 9: 'cash_stack', 19: 'lighter', 15: 'lighter' }).pay(0)).toBe(7);
    expect(play({ 0: 'tiny_slot_machine' }).pay(0)).toBe(0);
  });
  it('Loan Shark raises the next debt', () => {
    const o = play({ 0: 'loan_shark', 1: 'loan_shark' });
    expect([o.run.debtExtra, o.r.total]).toEqual([10, 24]);
  });
  it('Pawnbroker and Raccoon like junk', () => {
    expect(play({ 6: 'pawnbroker', 7: 'broken_junk' }).pay(6)).toBe(6);
    expect(play({ 6: 'raccoon', 7: 'broken_junk', 5: 'pizza_slice' }).pay(6)).toBe(7);
  });
});

describe('party and the rest', () => {
  it('Energy Drink, Gym Bro and Kebab', () => {
    const o = play({ 6: 'energy_drink', 7: 'gym_bro' });
    expect(o.pay(7)).toBe(1 + 1 + 2);
    expect(o.inst(8)!.perm).toBe(1);
    const k = play({ 6: 'kebab', 7: 'rat' }, { seed: 4 });
    expect([k.pay(7), k.inst(8)!.perm]).toEqual([2, 1]);
    expect(k.deck).toContain('kebab');
  });
  it('Boombox, Disco Ball, Raver', () => {
    const o = play({ 5: 'boombox', 9: 'raver', 7: 'lighter' });
    expect([o.pay(9), o.pay(7), o.pay(5)]).toEqual([5, 2, 1]);
    const d = play({ 5: 'disco_ball', 9: 'raver', 0: 'civilian', 6: 'lighter' });
    expect([d.pay(9), d.pay(0), d.pay(6)]).toEqual([7, 4, 1]);
    expect(until({ 6: 'raver', 7: 'party_pill' }, () => true).pay(6)).toBe(3);
  });
  it('Granny next to a drug', () => {
    expect(play({ 6: 'granny', 7: 'weed_nug' }).pay(6)).toBe(5);
    expect(play({ 6: 'granny', 7: 'lighter' }).deck).toContain('granny');
  });
  it('Laughing Gas doubles neighbours and lasts 3 landings', () => {
    expect(play({ 6: 'laughing_gas', 7: 'cash_stack' }).pay(7)).toBe(10);
    expect(play({ 6: 'laughing_gas' }, { n: { 6: 1 } }).deck).toHaveLength(1);
    expect(play({ 6: 'laughing_gas' }, { n: { 6: 2 } }).deck).toHaveLength(0);
  });
  it('every temporary symbol expires on time', () => {
    for (const s of Object.values(SYMBOLS).filter((x) => x.lasts)) {
      expect(play({ 0: s.id }, { n: { 0: s.lasts! - 2 } }).deck, s.id).toContain(s.id);
      expect(play({ 0: s.id }, { n: { 0: s.lasts! - 1 } }).deck, s.id).not.toContain(s.id);
    }
  });
  it('Suspicious Package turns into a rare symbol', () => {
    expect(play({ 0: 'suspicious_package' }, { n: { 0: 2 } }).deck).toEqual(['suspicious_package']);
    const o = play({ 0: 'suspicious_package' }, { n: { 0: 3 } });
    expect(o.deck.map((d) => SYMBOLS[d]!.rarity)).toEqual(['rare']);
  });
  it('Molotov waits, then destroys its neighbours', () => {
    expect(play({ 6: 'molotov', 7: 'lighter' }).deck).toHaveLength(2);
    const o = play({ 6: 'molotov', 7: 'lighter', 5: 'cash_stack', 19: 'lighter' }, { n: { 6: 2 } });
    expect([o.deck, o.r.total]).toEqual([['lighter', 'molotov'], 17]);
  });
  it('Therapist, Introvert, Pigeon, Basement Dweller, Creepy Twins', () => {
    expect(play({ 6: 'therapist', 7: 'civilian', 5: 'lighter' }).pay(6)).toBe(3);
    expect(play({ 0: 'introvert', 1: 'lighter' }).pay(0)).toBe(3);
    expect([play({ 0: 'pigeon' }).pay(0), play({ 5: 'pigeon' }).pay(5)]).toEqual([4, 1]);
    expect([play({ 15: 'basement_dweller' }).pay(15), play({ 0: 'basement_dweller' }).pay(0)]).toEqual([4, 1]);
    expect(play({ 0: 'creepy_twins', 1: 'creepy_twins', 19: 'creepy_twins' }).r.total).toBe(13);
  });
  it('Adrenaline Shot needs a living neighbour', () => {
    const o = play({ 6: 'adrenaline_shot', 7: 'civilian' });
    expect([o.pay(7), o.deck]).toEqual([4, ['adrenaline_shot', 'civilian']]);
    expect(play({ 6: 'adrenaline_shot', 7: 'lighter' }).pay(7)).toBe(1);
  });
  it('Rat, Black Cat and Ouija Board roll chances', () => {
    expect(rate({ 0: 'rat' }, (o) => o.deck.length === 2)).toBeCloseTo(0.1, 1);
    expect(rate({ 0: 'black_cat' }, (o) => o.pay(0) === 14)).toBeCloseTo(0.13, 1);
    expect(play({ 0: 'ouija_board', 9: 'corpse', 19: 'ghost' }).pay(0)).toBe(7);
    expect(rate({ 0: 'ouija_board' }, (o) => o.deck.includes('ghost'))).toBeCloseTo(0.1, 1);
  });
  it('Voodoo Doll copies the final pay of its best living neighbour', () => {
    expect(play({ 6: 'voodoo_doll', 7: 'loan_shark', 8: 'cocaine', 5: 'rat' }).pay(6)).toBe(24);
    expect(play({ 6: 'voodoo_doll' }).pay(6)).toBe(0);
  });
  it('Mirror copies a neighbour for one spin', () => {
    const o = play({ 6: 'mirror', 7: 'cash_stack' });
    expect([o.pay(6), o.deck]).toEqual([5, ['cash_stack', 'mirror']]);
    expect(play({ 6: 'mirror', 7: 'mirror' }).r.total).toBe(2);
    const grow = play({ 6: 'mirror', 7: 'cocaine_hippo', 5: 'weed_nug' });
    expect(grow.inst(7)?.perm ?? 0).toBe(0);
  });
});

describe('perks on the board', () => {
  const diff = (perk: string, layout: Record<number, string>, opt: Opt = {}) =>
    play(layout, { ...opt, perks: [perk] }).r.total - play(layout, opt).r.total;
  it('adds flat pay', () => {
    expect(diff('stash_bag', { 0: 'weed_nug' })).toBe(1);
    expect(diff('hemp_wraps', { 0: 'rolling_papers', 1: 'ground_flower' })).toBe(3);
    expect(diff('street_cred', { 0: 'dealer', 1: 'weed_nug' })).toBe(1);
    expect(diff('cake_tin', { 0: 'space_cake' })).toBe(4);
    expect(diff('body_bags', { 0: 'corpse' })).toBe(3);
    expect(diff('rabies', { 0: 'raccoon', 1: 'pigeon' })).toBe(1);
    expect(diff('union_card', { 0: 'civilian' })).toBe(2);
    expect(diff('money_counter', { 0: 'cash_stack' })).toBe(2);
    expect(diff('ritual_robes', { 0: 'cultist' })).toBe(1);
    expect(diff('hazard_pay', { 0: 'revolver' })).toBe(2);
    expect(diff('subwoofer', { 0: 'boombox', 1: 'lighter' })).toBe(1);
    expect(diff('getaway_car', { 0: 'burglar', 1: 'safe' })).toBe(5);
    expect(diff('extra_plot', { 0: 'gravedigger', 1: 'corpse' })).toBe(4);
    expect(diff('extra_plot', { 0: 'tombstone', 1: 'corpse' })).toBe(4);
    expect(diff('blood_pact', { 0: 'altar', 1: 'civilian' })).toBe(1);
    expect(diff('life_insurance', { 0: 'altar', 1: 'civilian' })).toBe(3);
  });
  it('changes multipliers and shots', () => {
    const right = aimed(5, RIGHT);
    expect(until({ 5: 'rusty_knife', 6: 'cash_stack' }, right, { perks: ['whetstone'] }).pay(6)).toBe(20);
    expect(until({ 5: 'scalpel', 6: 'cash_stack' }, right, { perks: ['whetstone'] }).pay(6)).toBe(20);
    expect(until({ 5: 'sniper_rifle', 6: 'cash_stack' }, right, { perks: ['scope'] }).pay(6)).toBe(35);
    expect(until({ 5: 'shotgun', 6: 'rat', 7: 'lighter' }, right, { perks: ['extra_shells'] }).pay(7)).toBe(11);
    expect(rate({ 0: 'revolver', 9: 'civilian' }, (o) => o.extra(0) === 20, { perks: ['hollow_points'] })).toBeCloseTo(1 / 3, 1);
  });
  it('Mop Bucket and Police Scanner pay more', () => {
    expect(diff('mop_bucket', { 0: 'blood_stain', 9: 'blood_stain' })).toBe(4);
    expect(diff('police_scanner', { 0: 'cop', 1: 'weed_nug' })).toBe(2);
  });
  it('Nitrous Refill adds 3 landings', () => {
    expect(play({ 0: 'laughing_gas' }, { n: { 0: 4 }, perks: ['nitrous_refill'] }).deck).toHaveLength(1);
    expect(play({ 0: 'laughing_gas' }, { n: { 0: 5 }, perks: ['nitrous_refill'] }).deck).toHaveLength(0);
  });
  it('Blood Moon turns two', () => {
    const o = play({ 0: 'full_moon', 19: 'civilian', 9: 'civilian' }, { perks: ['blood_moon'] });
    expect(count(o, 'turn')).toBe(2);
  });
  it('pays for the whole board', () => {
    const full = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i, 'civilian']));
    expect(diff('minimalist', { 0: 'lighter' })).toBe(5);
    expect(diff('minimalist', full)).toBe(0);
    expect(diff('full_house', full)).toBe(10);
    expect(diff('full_house', { 0: 'lighter' })).toBe(0);
    expect(diff('group_therapy', full)).toBe(10);
    expect(diff('overcrowded_flat', full)).toBe(0);
    expect(diff('overcrowded_flat', full, { extraDeck: Array(11).fill('rat') })).toBe(8);
    expect(diff('night_shift', { 0: 'cash_stack' }, { spins: 9 })).toBe(5);
    expect(diff('night_shift', { 0: 'cash_stack' }, { spins: 8 })).toBe(0);
  });
});

describe('using is not consuming', () => {
  // The only symbols that may remove others. The Gravedigger only cleans up remains.
  const VIOLENT = ['shotgun', 'revolver', 'golden_revolver', 'chainsaw', 'hitman', 'street_surgeon', 'altar', 'molotov', 'devil', 'cursed_doll'];
  const calm = Object.keys(SYMBOLS).filter((id) => ![...VIOLENT, 'laughing_gas'].includes(id));
  it('no other symbol destroys anything, itself included', () => {
    for (let seed = 1; seed < 600; seed++) {
      const run = newRun(seed);
      run.deck = Array.from({ length: 20 }, (_, k) => ({ ...newInst(run, calm[(seed * 37 + k * 13) % calm.length]!), n: seed % 7 }));
      const before = run.deck.map((d) => d.uid);
      const cleaned = run.deck.some((d) => d.id === 'gravedigger') ? run.deck.filter((d) => d.id === 'corpse' || d.id === 'blood_stain').map((d) => d.uid) : [];
      resolveBoard(run, landBoard(run));
      const after = new Set(run.deck.map((d) => d.uid));
      for (const uid of before) if (!cleaned.includes(uid)) expect(after.has(uid), `seed ${seed}`).toBe(true);
    }
  });
  it('Dealer keeps the weed next to him and is paid for it again', () => {
    const o = play({ 6: 'dealer', 7: 'weed_nug' });
    expect(o.pay(6)).toBe(2);
    expect(o.deck).toEqual(['dealer', 'weed_nug']);
    expect(o.r.end[7]).toBe('weed_nug');
    expect(o.r.events).toContainEqual({ t: 'use', cell: 6, from: [7] });
  });
});

it('directions used in tests are the engine directions', () => {
  for (const d of [UP, DOWN, LEFT, RIGHT]) expect(until({ 6: 'scalpel' }, aimed(6, d))).toBeDefined();
});
