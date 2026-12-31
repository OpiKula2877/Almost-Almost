import type { Rarity, Style, SymbolDef, Tag } from './types';

export const SYMBOLS: Record<string, SymbolDef> = {};

export function idOf(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
}

function add(rarity: Rarity, rows: [name: string, value: number, tags: string, text: string, styles?: string][]) {
  for (const [name, value, tagText, text, styles] of rows) {
    const id = idOf(name);
    const lasts = /T(\d+)/.exec(tagText);
    SYMBOLS[id] = {
      id, name, rarity, value, text,
      tags: [...tagText.replace(/T\d+/, '').replace(/\s/g, '')] as Tag[],
      styles: (styles ? styles.split(' ') : []) as Style[],
      ...(lasts ? { lasts: Number(lasts[1]) } : {}),
    };
  }
}

add('common', [
  ['Pocket Change', 1, '', 'Lint included.'],
  ['Weed Nug', 1, 'D', 'Raw material. Handle with a {grinder}.', 'coffee'],
  ['Grinder', 1, '', 'Turns 1 adjacent {weed_nug} into {ground_flower} for good.', 'coffee'],
  ['Rolling Papers', 1, '', 'Rolls 1 adjacent {ground_flower} into {joint} for this spin.', 'coffee'],
  ['Lighter', 1, '', 'Adjacent {joint} pays 2x.', 'coffee'],
  ['Pizza Slice', 1, '', 'Found behind the couch. {stoner} would still eat it.', 'coffee'],
  ['Stoner', 1, 'L', 'Eats adjacent {pizza_slice} for 5 each. +1 for each adjacent {weed_nug} {ground_flower} {joint}.', 'coffee'],
  ['Civilian', 1, 'L', 'Did nothing wrong. Yet.', 'slaughter sect clinic haunted'],
  ['Junkie', 0, 'L', 'Destroys the priciest adjacent drug and pays 6x its base value.', 'cartel'],
  ['Party Pill', 1, 'D', '25% chance to pay 4 more.', 'party cartel'],
  ['Rat', 1, 'L', '10% chance to add another {rat}.', 'slaughter sect'],
  ['Cultist', 1, 'LO', '+1 for each other {cultist} on the board.', 'sect'],
  ['Rusty Knife', 1, 'W', 'Points in 1 of 8 directions. The symbol it points at pays 3x. A living target has a 25% chance to add {blood_stain}.', 'sniper'],
  ['Energy Drink', 1, 'T3', 'Adjacent living symbols pay 2 more.', 'party'],
  ['Black Candle', 1, 'O T5', 'Adjacent {altar} {cultist} {cursed_doll} pay 2x.', 'sect'],
  ['Brick Wall', 1, 'I', "Adjacent symbols can't be destroyed."],
  ['Scratch Card', 0, '', 'Destroys itself and pays 0 to 12.'],
  ['Gambler', 0, 'L', 'Puts 3 coins aside every time it lands. Pays them all when destroyed.', 'slaughter'],
  ['Cake Mix', 1, '', 'Bakes with 1 adjacent {ground_flower}. Both are used up and become {space_cake}.', 'coffee'],
  ['Fake Cash', 3, '', '10% chance to destroy itself. {cop} confiscates it.', 'heist'],
  ['Snitch', 2, 'L', 'Adjacent {dealer} {kingpin} pay nothing. Pays 12 when destroyed.', 'slaughter'],
  ['Black Cat', 1, 'LO', '13% chance to pay 13 more.', 'sect haunted'],
  ['Tombstone', 1, 'OI', 'Buries 1 adjacent {corpse} and pays 2 more for good.', 'haunted slaughter'],
  ['Raccoon', 1, 'L', 'Eats adjacent {broken_junk} {pizza_slice} for 4 each.', 'haunted'],
  ['Raver', 1, 'L', '+3 with {boombox} or {disco_ball} in the same row. +2 for each adjacent {party_pill}.', 'party'],
  ['Pigeon', 1, 'L', '+3 in the top row.'],
  ['Basement Dweller', 1, 'L', '+3 in the bottom row.'],
  ['Creepy Twins', 1, 'L', '+5 when next to other {creepy_twins}.', 'haunted'],
  ['Gym Bro', 1, 'L', 'Pays 1 more for good each time it lands next to {energy_drink}.', 'party'],
]);

add('uncommon', [
  ['Dealer', 1, 'L', 'Bonus for each adjacent drug: common 1, uncommon 2, rare 4, epic 8. {ground_flower} counts as uncommon, {joint} {space_cake} as rare.', 'cartel'],
  ['Cop', 2, 'L', 'Confiscates adjacent drugs for 4 each. Next to {dealer} he takes an 8 coin bribe instead.', 'heist'],
  ['Magic Mushrooms', 0, 'D', 'Pays 0 to 6. Depends who you ask.', 'cartel party'],
  ['Laughing Gas', 0, 'T3', 'All adjacent symbols pay 2x.', 'sniper party'],
  ['Boombox', 1, 'T4', 'All other symbols in its row pay 1 more.', 'party'],
  ['Molotov', 0, 'T2', 'Second time it lands it destroys all adjacent symbols and itself. Pays 5 for each.', 'slaughter heist'],
  ['Altar', 1, 'O', 'Sacrifices all adjacent living symbols except {cultist}. Pays 3 more for good for each.', 'sect'],
  ['Gravedigger', 1, 'L', 'Clears every {blood_stain} for 3 and every {corpse} for 5 from the board.', 'slaughter'],
  ['Pawnbroker', 1, 'L', 'Buys adjacent {broken_junk} for 6 each.', 'heist'],
  ['Safe', 0, 'I', 'Pays 18 every fourth time it lands.', 'heist'],
  ['Revolver', 1, 'W', '1 in 6 chance to destroy a random living symbol on the board and pay 20.', 'slaughter'],
  ['Granny', 1, 'L', 'Next to any drug she becomes {party_granny} for good.', 'party'],
  ['Therapist', 1, 'L', '+2 for each adjacent living symbol.', 'clinic'],
  ['Loaded Dice', 0, '', 'Rolls 1 to 6 and pays it. +5 for each other {loaded_dice} on the board with the same number.', 'heist'],
  ['Kebab', 1, '', 'A random adjacent living symbol eats it and pays 2 more for good.', 'party'],
  ['Burglar', 1, 'L', 'Cracks 1 adjacent {safe} for 40. The safe is gone.', 'heist'],
  ['Washing Machine', 1, '', 'Launders 1 adjacent {fake_cash} into {cash_stack} for good.', 'heist'],
  ['Mule', 1, 'L', 'Every fourth time it lands it adds a random common or uncommon drug.', 'cartel'],
  ['Adrenaline Shot', 0, '', 'Destroys itself. A random adjacent living symbol pays 8x this spin.', 'clinic sniper'],
  ['Ouija Board', 1, 'O', '+3 for each {corpse} {zombie} {ghost} on the board. 10% chance to add {ghost}.', 'haunted'],
  ['Priest', 2, 'L', 'Banishes adjacent {cursed_doll} {zombie} {ghost} {werewolf} {devil} for 20 each.', 'haunted'],
  ['Full Moon', 0, 'O T3', 'Turns a random {civilian} on the board into {werewolf} for good.', 'haunted'],
  ['Crossbow', 1, 'W', 'Points in 1 of 4 diagonals. Every symbol in its path pays 2x.', 'sniper'],
  ['Bulletproof Vest', 1, '', "Adjacent living symbols can't be destroyed. Pays 4 for each one it saves.", 'clinic'],
  ['Dumpster', 0, 'I', '+2 for each symbol destroyed this spin.', 'slaughter'],
  ['Corner Boy', 2, 'L', '+8 in a corner. Obviously.', 'cartel'],
  ['Introvert', 1, 'L', '+1 for each empty adjacent space.'],
  ['Suspicious Package', 1, 'T4', 'Adds a random rare symbol when it is gone.'],
  ['Nosy Neighbour', 1, 'L', '+3 for each adjacent drug. 10% chance to add {cop}.', 'cartel'],
]);

add('rare', [
  ['Glass Bong', 2, '', '+3 for each adjacent {weed_nug} {ground_flower} {joint}.', 'coffee'],
  ['Cocaine', 3, 'D', 'Adjacent living symbols pay 2x.', 'cartel party'],
  ['Heroin', 5, 'D', 'Adjacent living symbols pay nothing, except {dealer} {kingpin}.', 'cartel'],
  ['Scalpel', 2, 'W', 'Points up, down, left or right. Every symbol in its path pays 3x.', 'sniper clinic'],
  ['Shotgun', 2, 'W', 'Aims left or right. Destroys the first symbol in its path. Every symbol behind it pays 5 more.', 'slaughter heist'],
  ['Cursed Doll', 10, 'O', '20% chance to turn a random adjacent symbol into {broken_junk} or {blood_stain}.', 'sect'],
  ['Organ Cooler', 2, '', 'Collects adjacent {corpse} for 15 each. +6 for each adjacent {kidney}.', 'slaughter clinic'],
  ['Cash Stack', 5, '', 'Smells like other people.', 'sniper heist'],
  ['Tiny Slot Machine', 0, '', 'Picks 3 random symbols on the board and pays their base values. Three of a kind pays 10x.'],
  ['Four-Leaf Nug', 3, 'D', 'Every chance on the board is doubled. The bad ones too.', 'coffee'],
  ['Hitman', 3, 'L', 'Destroys a random adjacent living symbol for 12. Always leaves {corpse}.', 'slaughter clinic'],
  ['Lawyer', 3, 'L', "Adjacent living symbols can't be destroyed. +5 for each adjacent {cop} {dealer} {hitman} {kingpin}.", 'cartel'],
  ['Defibrillator', 2, '', 'Revives adjacent {corpse} into {civilian} for 10 each.', 'clinic'],
  ['Street Surgeon', 2, 'L', 'Next to {scalpel} he turns 1 adjacent living symbol into {corpse} and adds {kidney}.', 'clinic'],
  ['Voodoo Doll', 1, 'O', 'Pays the same as the best paid adjacent living symbol.', 'haunted'],
  ['Arms Dealer', 2, 'L', 'Adjacent weapons always pick the best direction.', 'sniper'],
  ['Disco Ball', 1, 'T6', 'Living symbols in its row and column pay 3 more.', 'party'],
  ['Mirror', 1, '', 'Copies a random adjacent symbol for this spin.', 'sniper'],
  ['Armored Van', 1, '', 'Pays 60 when destroyed by a weapon or {molotov}.', 'heist'],
  ['Loan Shark', 12, 'L', 'Every time he lands the next debt grows by 5.'],
]);

add('epic', [
  ['Chainsaw', 3, 'W', 'Picks its whole row or column. Destroys every living symbol in it for 25 each.', 'slaughter'],
  ['Necromancer', 2, 'LO', 'Raises adjacent {corpse} as {zombie} for good.', 'haunted'],
  ['Kingpin', 4, 'L', '+2 for each drug on the board. Every {dealer} pays 2x.', 'cartel'],
  ['Devil', 13, 'O', 'Destroys 1 random other symbol on the board every time it lands.', 'sect'],
  ['Sniper Rifle', 3, 'W', 'Points in 1 of 8 directions. The farthest symbol in its path pays 6x.', 'sniper'],
  ['Golden Revolver', 4, 'W', 'Destroys a random living symbol on the board for 15 and pays 1 more for good.', 'slaughter'],
  ['Cocaine Hippo', 6, 'L', 'Eats 1 random adjacent drug and pays 3 more for good.', 'cartel'],
  ['Hydra Bong', 5, '', '+2 for each {weed_nug} {ground_flower} {joint} on the board. Every {joint} pays 2x.', 'coffee'],
  ['Reaper', 3, 'LOI', 'For each living symbol destroyed this spin: pays 8 and pays 1 more for good.', 'slaughter sect'],
]);

add('special', [
  ['Ground Flower', 2, 'D', 'Goes well with {rolling_papers} or {cake_mix}.', 'coffee'],
  ['Joint', 5, 'D', 'Smoked by the end of the spin. Leaves {ground_flower}.', 'coffee'],
  ['Blood Stain', 0, '', '+4 for each adjacent {altar} {cultist}.', 'sect'],
  ['Corpse', 0, '', 'Takes up space. Someone will want it.', 'haunted'],
  ['Broken Junk', 0, '', 'Takes up space. {pawnbroker} pays for it.'],
  ['Zombie', 4, 'L', 'Employee of the month.', 'haunted'],
  ['Party Granny', 5, 'L', "She hasn't slept since Thursday.", 'party'],
  ['Space Cake', 6, 'D', 'Wait an hour first. {stoner} eats it for 15.', 'coffee'],
  ['Kidney', 8, '', 'Previously owned. Loves {organ_cooler}.', 'clinic'],
  ['Ghost', 4, 'OI', 'Former tenant. Still here.', 'haunted'],
  ['Werewolf', 5, 'L', 'Eats 1 random adjacent living symbol for 8.', 'haunted'],
]);

export const WEED = ['weed_nug', 'ground_flower', 'joint'];
export const START_DECK = ['pocket_change', 'weed_nug', 'grinder', 'civilian', 'pizza_slice'];

/** Rarity used for the Dealer bonus. */
export function drugRarity(id: string): Rarity {
  if (id === 'ground_flower') return 'uncommon';
  if (id === 'joint' || id === 'space_cake') return 'rare';
  return SYMBOLS[id]!.rarity;
}

export function sym(id: string): SymbolDef {
  const s = SYMBOLS[id];
  if (!s) throw new Error(`Unknown symbol ${id}`);
  return s;
}
