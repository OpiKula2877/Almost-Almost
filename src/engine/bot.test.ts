import { expect, it } from 'vitest';
import { playRun } from './bot';

it('a random player almost never wins', () => {
  const wins = Array.from({ length: 60 }, (_, i) => playRun(i + 1, 'random')).filter((r) => r.phase === 'won').length;
  expect(wins).toBeLessThanOrEqual(2);
});

it('a player who looks for combos gets much further', () => {
  const paid = (s: 'random' | 'smart') => Array.from({ length: 8 }, (_, i) => playRun(i + 1, s).paid).reduce((a, b) => a + b, 0) / 8;
  expect(paid('smart')).toBeGreaterThan(paid('random') + 1.5);
}, 30000);
