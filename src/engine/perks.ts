import { idOf } from './symbols';
import type { PerkDef } from './types';

export const PERKS: Record<string, PerkDef> = {};

const rows: [string, string][] = [
  ['Stash Bag', '{weed_nug} pays 1 more.'],
  ['Hemp Wraps', '{joint} pays 3 more.'],
  ['Street Cred', '{dealer} gets 1 more for each adjacent drug.'],
  ['Whetstone', '{rusty_knife} {scalpel} multiply by 4 instead of 3.'],
  ['Extra Shells', 'Symbols behind the {shotgun} target get 10 instead of 5.'],
  ['Blood Pact', '{altar} grows by 4 instead of 3.'],
  ['Mop Bucket', '{blood_stain} pays 1 more. One is wiped off the board after each spin.'],
  ['Life Insurance', 'Pays 3 for each living symbol destroyed.'],
  ['Nitrous Refill', 'Temporary symbols last 1 landing longer. {molotov} blows up later.'],
  ['Police Scanner', '{cop} destroys nothing but is paid anyway.'],
  ['Loyalty Card', 'Skipping an offer pays 3.'],
  ['Fake ID', 'You get 2 more rerolls after each debt.'],
  ['Lucky Rolling Tray', 'Uncommon, rare and epic symbols are 1.3x more likely.'],
  ['Second Opinion', 'Choose from 4 symbols instead of 3.'],
  ['Crooked Accountant', 'Debts are 5% lower.'],
  ['Minimalist', 'Pays 5 per spin with 5 or more empty spaces.'],
  ['Overcrowded Flat', 'Pays 8 per spin with more than 30 symbols in your deck.'],
  ['Emergency Fund', 'Covers up to 30 missing coins of one debt. Works once.'],
  ['Cake Tin', '{space_cake} pays 4 more.'],
  ['Getaway Car', '{burglar} gets 15 more for a {safe}.'],
  ['Scope', '{crossbow} {sniper_rifle} multiply by 1 more.'],
  ['Hollow Points', '{revolver} fires with a 1 in 3 chance.'],
  ['Body Bags', '{corpse} pays 3.'],
  ['Extra Plot', '{gravedigger} {tombstone} get 4 more for each {corpse}.'],
  ['Full House', 'Pays 10 per spin when the board is full.'],
  ['Night Shift', 'Every tenth spin pays double.'],
  ['Rabies', '{rat} {raccoon} {black_cat} pay 1 more.'],
  ['Union Card', '{civilian} pays 2 more.'],
  ['Group Therapy', 'Pays 10 per spin with 10 or more living symbols on the board.'],
  ['Clean Slate', 'Get 3 removals right now.'],
  ['Recycling', 'Each removal you use pays 8.'],
  ['Subwoofer', '{boombox} {disco_ball} give 1 more.'],
  ['Blood Moon', '{full_moon} turns 2 {civilian} instead of 1.'],
  ['Money Counter', '{cash_stack} {fake_cash} pay 2 more.'],
  ['Ritual Robes', '{cultist} pays 1 more.'],
  ['Hazard Pay', 'Every weapon pays 2 more.'],
];
for (const [name, text] of rows) PERKS[idOf(name)] = { id: idOf(name), name, text };
