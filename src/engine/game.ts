import { PERKS } from './perks';
import { landBoard, newInst, resolveBoard, SIZE } from './resolve';
import { pickOne, rand, shuffle } from './rng';
import { START_DECK, SYMBOLS, sym } from './symbols';
import type { Rarity, Run, SpinResult, Style } from './types';

export const SAVE_VERSION = 1;
export const DEBTS = [25, 50, 110, 200, 350, 550, 850, 1200, 1550, 1900, 2250, 2600];
export const SPINS = [5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10];
export const GOAL = DEBTS.length;
export const MOODS = [
  { name: 'Chill', text: 'Rudy is in a good mood. This is as good as it gets.' },
  { name: 'Grumpy', text: 'Debts are 15% higher.' },
  { name: 'Impatient', text: 'And from the third debt on you get 1 spin less.' },
  { name: 'Hungover', text: 'And you start with 2 {blood_stain} in your deck.' },
  { name: 'Homicidal', text: 'And good symbols are rarer and debts give no removals.' },
];
/** Chance that one offered symbol comes from a style already in the deck. */
export const STYLE_NUDGE = 0.4;

const ODDS: [common: number, uncommon: number, rare: number, epic: number][] = [
  [90, 10, 0, 0], [79, 19, 2, 0], [72, 24, 3.5, 0.5], [67, 27, 5, 1], [61, 30, 7, 2], [55, 33, 9, 3], [50, 35, 11, 4],
];
const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'epic'];

export function newRun(seed: number, mood = 0): Run {
  const run: Run = {
    v: SAVE_VERSION, seed, rng: seed >>> 0, mood, phase: 'spin', coins: 1, paid: 0, spinsLeft: 0, debtExtra: 0,
    deck: [], nextUid: 1, perks: [], usedPerks: [], rerolls: 0, removals: 0,
    offer: [], offerKind: 'spin', perkOffer: [], endless: false,
    board: Array(SIZE).fill(null),
    stats: { spins: 0, bestSpin: 0, earned: {}, victims: 0 },
  };
  for (const id of [...START_DECK, ...(mood >= 3 ? ['blood_stain', 'blood_stain'] : [])]) run.deck.push(newInst(run, id));
  run.spinsLeft = spinsFor(run);
  run.board = landBoard(run).map((c) => c?.id ?? null);
  return run;
}

export function spinsFor(run: Run): number {
  return (SPINS[run.paid] ?? 10) - (run.mood >= 2 && run.paid >= 2 ? 1 : 0);
}

export function debtOf(run: Run): number {
  const base = DEBTS[run.paid] ?? DEBTS[GOAL - 1]! * 1.25 ** (run.paid - GOAL + 1);
  const mood = run.mood >= 1 ? 1.15 : 1;
  return Math.round(base * mood * (run.perks.includes('crooked_accountant') ? 0.95 : 1)) + run.debtExtra;
}

export function canPay(run: Run): boolean {
  const fund = run.perks.includes('emergency_fund') && !run.usedPerks.includes('emergency_fund') ? 30 : 0;
  return run.coins + fund >= debtOf(run);
}

/** Every action works on a copy and returns null when it is not allowed right now. */
function act(run: Run, allowed: boolean, change: (r: Run) => boolean | void): Run | null {
  if (!allowed) return null;
  const copy = structuredClone(run);
  return change(copy) === false ? null : copy;
}

export function spin(run: Run): { run: Run; result: SpinResult } | null {
  let result: SpinResult | undefined;
  const next = act(run, run.phase === 'spin' && run.spinsLeft > 0, (r) => {
    result = resolveBoard(r, landBoard(r));
    r.coins += result.total;
    r.spinsLeft--;
    r.stats.spins++;
    r.stats.bestSpin = Math.max(r.stats.bestSpin, result.total);
    r.board = result.end;
    if (r.spinsLeft > 0) {
      r.phase = 'offer';
      r.offerKind = 'spin';
      r.offer = rollOffer(r);
    } else {
      r.phase = canPay(r) ? 'debt' : 'lost';
    }
  });
  return next && result ? { run: next, result } : null;
}

export function payDebt(run: Run): Run | null {
  return act(run, run.phase === 'debt' && canPay(run), (r) => {
    const debt = debtOf(r);
    if (r.coins < debt) r.usedPerks.push('emergency_fund');
    r.coins = Math.max(0, r.coins - debt);
    r.paid++;
    r.debtExtra = 0;
    r.rerolls += r.perks.includes('fake_id') ? 3 : 1;
    if (r.mood < 4) r.removals++;
    r.spinsLeft = spinsFor(r);
    if (r.paid === GOAL) r.phase = 'won';
    else openDebtOffer(r);
  });
}

export function goEndless(run: Run): Run | null {
  return act(run, run.phase === 'won', (r) => {
    r.endless = true;
    openDebtOffer(r);
  });
}

function openDebtOffer(r: Run) {
  r.phase = 'offer';
  r.offerKind = 'debt';
  r.offer = rollOffer(r);
}

function afterOffer(r: Run) {
  r.offer = [];
  r.phase = 'spin';
  if (r.offerKind !== 'debt') return;
  r.perkOffer = shuffle(r, Object.keys(PERKS).filter((p) => !r.perks.includes(p))).slice(0, 3);
  if (r.perkOffer.length) r.phase = 'perk';
}

export function pick(run: Run, index: number): Run | null {
  return act(run, run.phase === 'offer' && index in run.offer, (r) => {
    r.deck.push(newInst(r, r.offer[index]!));
    afterOffer(r);
  });
}

export function skip(run: Run): Run | null {
  return act(run, run.phase === 'offer' || run.phase === 'perk', (r) => {
    if (r.phase === 'perk') {
      r.perkOffer = [];
      r.phase = 'spin';
      return;
    }
    if (r.perks.includes('loyalty_card')) r.coins += 3;
    afterOffer(r);
  });
}

export function reroll(run: Run): Run | null {
  return act(run, run.phase === 'offer' && run.rerolls > 0, (r) => {
    r.rerolls--;
    r.offer = rollOffer(r);
  });
}

export function pickPerk(run: Run, index: number): Run | null {
  return act(run, run.phase === 'perk' && index in run.perkOffer, (r) => {
    const id = r.perkOffer[index]!;
    r.perks.push(id);
    if (id === 'clean_slate') r.removals += 3;
    r.perkOffer = [];
    r.phase = 'spin';
  });
}

export function removeSymbol(run: Run, uid: number): Run | null {
  const allowed = run.phase === 'spin' || run.phase === 'offer' || run.phase === 'perk';
  return act(run, allowed && run.removals > 0 && run.deck.some((d) => d.uid === uid), (r) => {
    r.deck = r.deck.filter((d) => d.uid !== uid);
    r.removals--;
    if (r.perks.includes('recycling')) r.coins += 8;
  });
}

function rollRarity(r: Run): Rarity {
  const weights = [...ODDS[Math.min(r.paid, ODDS.length - 1)]!];
  if (r.offerKind === 'debt') weights[0] = 0;
  const good = (r.perks.includes('lucky_rolling_tray') ? 1.3 : 1) * (r.mood >= 4 ? 0.75 : 1);
  if (weights[0]) {
    const better = weights.slice(1).reduce((a, b) => a + b, 0) * good;
    for (let i = 1; i < 4; i++) weights[i]! *= good;
    weights[0] = Math.max(0, 100 - better);
  }
  let roll = rand(r) * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < 4; i++) {
    roll -= weights[i]!;
    if (roll < 0) return RARITIES[i]!;
  }
  return 'uncommon';
}

export function rollOffer(r: Run): string[] {
  const size = r.perks.includes('second_opinion') ? 4 : 3;
  const offer: string[] = [];
  const styled = r.deck.flatMap((d) => sym(d.id).styles);
  const nudged: Style | null = styled.length && rand(r) < STYLE_NUDGE ? pickOne(r, styled) : null;
  for (let i = 0; i < size; i++) {
    const rarity = rollRarity(r);
    const pool = Object.values(SYMBOLS).filter((s) => s.rarity === rarity && !offer.includes(s.id));
    const fitting = i === 0 && nudged ? pool.filter((s) => s.styles.includes(nudged)) : [];
    const from = fitting.length ? fitting : pool;
    if (from.length) offer.push(pickOne(r, from).id);
  }
  return shuffle(r, offer);
}
