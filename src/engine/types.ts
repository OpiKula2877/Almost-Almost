export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'special';
/** L living, D drug, W weapon, O occult, I indestructible */
export type Tag = 'L' | 'D' | 'W' | 'O' | 'I';
export type Style =
  | 'coffee' | 'cartel' | 'slaughter' | 'sect' | 'sniper' | 'clinic' | 'haunted' | 'heist' | 'party';

export interface SymbolDef {
  id: string;
  name: string;
  rarity: Rarity;
  value: number;
  tags: Tag[];
  /** Number of landings before a temporary symbol is gone. */
  lasts?: number;
  /** `{id}` is drawn as a small icon. */
  text: string;
  styles: Style[];
}

export interface PerkDef {
  id: string;
  name: string;
  text: string;
}

/** One symbol in the player's deck. */
export interface Inst {
  uid: number;
  id: string;
  /** Permanent growth added to the base value. */
  perm: number;
  /** How many times it has landed on the board. */
  n: number;
  /** Coins stored by the Gambler. */
  store: number;
}

export type Phase = 'spin' | 'offer' | 'debt' | 'perk' | 'won' | 'lost';

export interface RunStats {
  spins: number;
  bestSpin: number;
  earned: Record<string, number>;
  victims: number;
}

export interface Run {
  v: number;
  seed: number;
  rng: number;
  mood: number;
  phase: Phase;
  coins: number;
  /** Debts already paid. */
  paid: number;
  spinsLeft: number;
  /** Added to the current debt by the Loan Shark. */
  debtExtra: number;
  deck: Inst[];
  nextUid: number;
  perks: string[];
  usedPerks: string[];
  rerolls: number;
  removals: number;
  offer: string[];
  offerKind: 'spin' | 'debt';
  perkOffer: string[];
  endless: boolean;
  /** What the player sees between spins. */
  board: (string | null)[];
  stats: RunStats;
}

export type FxEvent =
  | { t: 'aim'; cell: number; dir: Dir | 'row' | 'col' }
  | { t: 'turn'; cell: number; to: string; by: number | null }
  | { t: 'destroy'; cell: number; id: string; by: number | null; how: How; leave: string | null }
  | { t: 'blocked'; cell: number; by: number | null }
  | { t: 'coins'; cell: number; amount: number; why: string }
  | { t: 'grow'; cell: number; amount: number }
  | { t: 'add'; cell: number; id: string }
  | { t: 'mult'; cell: number; by: number; m: number }
  /** `cell` gets a bonus from its neighbours. Nothing happens to them. */
  | { t: 'use'; cell: number; from: number[] }
  | { t: 'pay'; cell: number; amount: number }
  | { t: 'perk'; id: string; amount: number }
  | { t: 'roll'; cell: number; value: number }
  | { t: 'expire'; cell: number; id: string };

export type How =
  | 'shot' | 'saw' | 'blade' | 'altar' | 'blast' | 'curse' | 'clean';

export type Dir = readonly [dx: number, dy: number];

export interface Part {
  label: string;
  amount: number;
}

export interface CellReport {
  id: string;
  base: number;
  perm: number;
  adds: Part[];
  mults: Part[];
  /** Paid at once, never multiplied. */
  extras: Part[];
  pay: number;
}

export interface SpinResult {
  start: (string | null)[];
  events: FxEvent[];
  cells: (CellReport | null)[];
  end: (string | null)[];
  perkPay: Part[];
  total: number;
}
