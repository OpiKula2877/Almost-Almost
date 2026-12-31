import { describe, expect, it } from 'vitest';
import { DEBTS, SPINS, canPay, debtOf, goEndless, newRun, payDebt, pick, pickPerk, removeSymbol, reroll, rollOffer, skip, spin } from './game';
import { PERKS } from './perks';
import { SYMBOLS } from './symbols';
import type { Run } from './types';

const rich = (r: Run): Run => ({ ...r, coins: 1e6 });
function toDebt(run: Run): Run {
  let r = rich(run);
  while (r.phase !== 'debt') r = r.phase === 'spin' ? spin(r)!.run : skip(r)!;
  return r;
}

describe('run', () => {
  it('starts like the spec says', () => {
    const r = newRun(1);
    expect(r.deck.map((d) => d.id)).toEqual(['pocket_change', 'weed_nug', 'grinder', 'civilian', 'pizza_slice']);
    expect([r.coins, r.spinsLeft, debtOf(r), r.phase]).toEqual([1, 5, 25, 'spin']);
  });

  it('goes through all 12 debts, wins, then endless grows by 25%', () => {
    let r = newRun(3);
    for (let i = 0; i < 12; i++) {
      expect([r.paid, r.spinsLeft]).toEqual([i, SPINS[i]]);
      r.debtExtra = 0;
      expect(debtOf(r)).toBe(DEBTS[i]);
      r = toDebt(r);
      const debt = debtOf(r);
      const coins = r.coins;
      r = payDebt(r)!;
      expect(r.coins).toBe(coins - debt);
      if (i < 11) {
        expect(r.offerKind).toBe('debt');
        expect(r.offer.every((id) => SYMBOLS[id]!.rarity !== 'common')).toBe(true);
        r = skip(r)!;
        expect(r.phase).toBe('perk');
        r = skip(r)!;
      }
    }
    expect(r.phase).toBe('won');
    expect(spin(r)).toBeNull();
    r = goEndless(r)!;
    expect([r.phase, debtOf(r), r.spinsLeft]).toEqual(['offer', 3375, 10]);
  });

  it('is lost when the debt cannot be paid', () => {
    let r = newRun(1);
    r.deck = [];
    for (let i = 0; i < 5; i++) { r = spin(r)!.run; if (r.phase === 'offer') r = skip(r)!; }
    expect(r.phase).toBe('lost');
    for (const a of [spin(r), payDebt(r), skip(r), pick(r, 0), reroll(r)]) expect(a).toBeNull();
  });

  it('refuses a second spin before the offer is answered', () => {
    const r = spin(newRun(1))!.run;
    expect(r.phase).toBe('offer');
    expect(spin(r)).toBeNull();
  });

  it('gives the same result after a reload', () => {
    let a = newRun(77);
    for (let i = 0; i < 4; i++) {
      const b = JSON.parse(JSON.stringify(a)) as Run;
      expect(spin(b)).toEqual(spin(a));
      a = pick(spin(a)!.run, 0)!;
    }
  });

  it('never changes the run it was given', () => {
    const r = newRun(5);
    const before = JSON.stringify(r);
    spin(r); 
    expect(JSON.stringify(r)).toBe(before);
  });
});

describe('offers and tokens', () => {
  it('never repeats a symbol and follows the odds', () => {
    const r = newRun(9);
    let uncommon = 0;
    for (let i = 0; i < 3000; i++) {
      const o = rollOffer(r);
      expect(new Set(o).size).toBe(3);
      uncommon += o.filter((id) => SYMBOLS[id]!.rarity !== 'common').length;
      expect(o.every((id) => ['common', 'uncommon'].includes(SYMBOLS[id]!.rarity))).toBe(true);
    }
    expect(uncommon / 9000).toBeCloseTo(0.1, 1);
  });
  it('Second Opinion shows 4, Lucky Rolling Tray helps, Homicidal hurts', () => {
    expect(rollOffer({ ...newRun(1), perks: ['second_opinion'] })).toHaveLength(4);
    const good = (r: Run) => Array.from({ length: 3000 }, () => rollOffer(r)).flat().filter((id) => SYMBOLS[id]!.rarity !== 'common').length / 9000;
    const base = good({ ...newRun(1), paid: 6 });
    expect(base).toBeCloseTo(0.5, 1);
    expect(good({ ...newRun(1), paid: 6, perks: ['lucky_rolling_tray'] })).toBeGreaterThan(base + 0.1);
    expect(good({ ...newRun(1), paid: 6, mood: 4 })).toBeLessThan(base - 0.08);
  });
  it('shrinks the perk offer when few are left', () => {
    const all = Object.keys(PERKS);
    const r = payDebt(toDebt({ ...newRun(1), perks: all.slice(1) }))!;
    expect(skip(r)!.perkOffer).toEqual([all[0]]);
    const none = payDebt(toDebt({ ...newRun(1), perks: all }))!;
    expect(skip(none)!.phase).toBe('spin');
  });
  it('uses rerolls and removals', () => {
    let r = payDebt(toDebt(newRun(4)))!;
    expect([r.rerolls, r.removals]).toEqual([1, 1]);
    r = reroll(r)!;
    expect([r.rerolls, reroll(r)]).toEqual([0, null]);
    const size = r.deck.length;
    r = removeSymbol(r, r.deck[0]!.uid)!;
    expect([r.deck.length, r.removals]).toEqual([size - 1, 0]);
    expect(removeSymbol(r, r.deck[0]!.uid)).toBeNull();
  });
  it('run perks work', () => {
    const owe = { ...newRun(1), phase: 'debt' as const };
    expect(canPay({ ...owe, coins: 24 })).toBe(false);
    const fund = payDebt({ ...owe, coins: 0, perks: ['emergency_fund'] })!;
    expect([fund.coins, fund.usedPerks]).toEqual([0, ['emergency_fund']]);
    expect(canPay({ ...fund, coins: 40 })).toBe(false);
    expect(payDebt({ ...owe, coins: 25, perks: ['emergency_fund'] })!.usedPerks).toEqual([]);
    expect(debtOf({ ...newRun(1), paid: 11, perks: ['crooked_accountant'] })).toBe(2565);
    expect(payDebt({ ...owe, coins: 99, perks: ['fake_id'] })!.rerolls).toBe(3);
    const offer = spin({ ...newRun(1), perks: ['loyalty_card'] })!.run;
    expect(skip(offer)!.coins).toBe(offer.coins + 3);
    const slate = pickPerk({ ...newRun(1), phase: 'perk', perkOffer: ['clean_slate'] }, 0)!;
    expect(slate.removals).toBe(3);
    expect(removeSymbol({ ...slate, perks: ['recycling'] }, 1)!.coins).toBe(9);
  });
  it('moods stack', () => {
    expect(debtOf(newRun(1, 1))).toBe(29);
    expect(payDebt({ ...newRun(1, 2), paid: 1, phase: 'debt', coins: 999 })!.spinsLeft).toBe(5);
    expect(newRun(1, 3).deck.filter((d) => d.id === 'blood_stain')).toHaveLength(2);
    expect(payDebt({ ...newRun(1, 4), phase: 'debt', coins: 999 })!.removals).toBe(0);
  });
});
