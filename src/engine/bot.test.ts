import { expect, it } from 'vitest';
import { playRun } from './bot';

it('a random player almost never wins', () => {
  const wins = Array.from({ length: 60 }, (_, i) => playRun(i + 1, 'random')).filter((r) => r.phase === 'won').length;
  expect(wins).toBeLessThanOrEqual(2);
});

it('a player who looks for combos gets much further', () => {
  const paid = (s: 'random' | 'smart', runs: number) =>
    Array.from({ length: runs }, (_, i) => playRun(i + 1, s).paid).reduce((a, b) => a + b, 0) / runs;
  expect(paid('smart', 4)).toBeGreaterThan(paid('random', 40) + 1.5);
}, 60000);
