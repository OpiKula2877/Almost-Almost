import { debtOf, newRun, payDebt, pick, pickPerk, removeSymbol, reroll, skip, spin } from './game';
import { landBoard, newInst, resolveBoard } from './resolve';
import { pickOne, type HasRng } from './rng';
import { sym } from './symbols';
import type { Run, Style } from './types';

export type Strategy = 'random' | 'smart' | Style;
export const STYLES: Style[] = ['coffee', 'cartel', 'slaughter', 'sect', 'sniper', 'clinic', 'haunted', 'heist', 'party'];

const FREE = 1e9;

/** Average coins per spin over a few short futures of this deck. */
export function forecast(run: Run, seed: number, change: (r: Run) => void, futures = 4, spins = 6): number {
  let sum = 0;
  for (let f = 0; f < futures; f++) {
    const r: Run = {
      ...run, rng: (seed + f * 7919) >>> 0, deck: run.deck.map((d) => ({ ...d })), perks: [...run.perks], debtExtra: 0,
      stats: { ...run.stats, earned: {} },
    };
    change(r);
    for (let s = 0; s < spins; s++) { sum += resolveBoard(r, landBoard(r)).total; r.stats.spins++; }
    sum -= r.debtExtra;
  }
  return sum / futures / spins;
}

function best<T>(options: T[], score: (o: T) => number): { option: T; score: number } {
  return options.map((option) => ({ option, score: score(option) })).reduce((a, b) => (b.score > a.score ? b : a));
}

/** `income`, when given, turns off losing and collects all coins earned before each debt. */
export function playRun(seed: number, strategy: Strategy, mood = 0, income?: number[]): Run {
  const luck: HasRng = { rng: (seed * 2654435761) >>> 0 };
  let run = newRun(seed, mood);
  let spent = 0;
  if (income) { run.coins += FREE; spent = -FREE; }
  const style = STYLES.includes(strategy as Style) ? (strategy as Style) : null;
  for (;;) {
    if (run.phase === 'won' || run.phase === 'lost') return run;
    if (run.phase === 'spin') run = spin(run)!.run;
    else if (run.phase === 'debt') {
      income?.push(run.coins + spent);
      spent += debtOf(run);
      run = payDebt(run)!;
    }
    else if (strategy === 'random') {
      const i = Math.floor(pickOne(luck, [0, 1, 2]));
      run = (run.phase === 'perk' ? pickPerk(run, i) : pick(run, i)) ?? skip(run)!;
    } else if (run.phase === 'perk') {
      const s = Math.floor(luck.rng = (luck.rng + 101) >>> 0);
      const choice = best(run.perkOffer, (id) => forecast(run, s, (r) => r.perks.push(id)));
      run = pickPerk(run, run.perkOffer.indexOf(choice.option))!;
    } else {
      const s = (luck.rng = (luck.rng + 101) >>> 0);
      const now = forecast(run, s, () => {});
      const value = (id: string) => {
        const gain = forecast(run, s, (r) => r.deck.push(newInst(r, id))) - now;
        return style && sym(id).styles.includes(style) ? gain + Math.max(1.5, Math.abs(gain) * 0.5) : gain;
      };
      const choice = best(run.offer, value);
      if (choice.score < 0.6 && run.rerolls > 0) { run = reroll(run)!; continue; }
      if (run.removals > 0 && run.deck.length > 14) {
        const junk = [...new Map(run.deck.map((d) => [d.id, d])).values()];
        const out = best(junk, (d) => forecast(run, s, (r) => { r.deck = r.deck.filter((x) => x.uid !== d.uid); }));
        if (out.score > now + 0.5) { run = removeSymbol(run, out.option.uid)!; continue; }
      }
      run = choice.score < -0.2 ? skip(run)! : pick(run, run.offer.indexOf(choice.option))!;
    }
  }
}
