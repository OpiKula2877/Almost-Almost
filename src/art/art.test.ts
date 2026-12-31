import { expect, it } from 'vitest';
import { PERKS } from '../engine/perks';
import { SYMBOLS } from '../engine/symbols';
import { PALETTE } from './palette';
import { SPRITES } from './sprites';

it('every symbol and perk has its own sprite', () => {
  expect(Object.keys(SPRITES).sort()).toEqual([...Object.keys(SYMBOLS), ...Object.keys(PERKS)].sort());
  expect(new Set(Object.values(SPRITES).map((s) => s.join('\n'))).size).toBe(134);
});

it('sprites fit into 14x14, have straight edges and known colours', () => {
  const bad: string[] = [];
  for (const [id, rows] of Object.entries(SPRITES)) {
    if (rows.length > 14 || rows.some((r) => r.length > 14)) bad.push(`${id}: too big`);
    rows.forEach((r, i) => { if (r.length !== rows[0]!.length) bad.push(`${id}: row ${i + 1} is ${r.length}, not ${rows[0]!.length}`); });
    for (const ch of new Set(rows.join(''))) if (ch !== '.' && !PALETTE[ch]) bad.push(`${id}: ${ch}`);
  }
  expect(bad).toEqual([]);
});
