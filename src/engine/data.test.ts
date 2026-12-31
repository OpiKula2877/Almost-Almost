import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PERKS } from './perks';
import { START_DECK, SYMBOLS, idOf } from './symbols';

const spec = readFileSync('docs/superpowers/specs/2026-12-31-almost-almost-design.md', 'utf8');
const rows = (from: string, to: string) =>
  spec.split(from)[1]!.split(to)[0]!.split('\n').filter((l) => /^\| [^-]/.test(l)).slice(1)
    .map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));

const sections = [
  ['### Common', 'common', 29], ['### Uncommon', 'uncommon', 29], ['### Rare', 'rare', 20],
  ['### Epic', 'epic', 9], ['### Vznikají jen ve hře', 'special', 11],
] as const;

describe('symbol data matches the spec', () => {
  for (const [head, rarity, count] of sections) {
    it(`${rarity}: ${count} symbols with the right values and tags`, () => {
      const wanted = rows(head, '\n#');
      expect(wanted).toHaveLength(count);
      expect(Object.values(SYMBOLS).filter((s) => s.rarity === rarity)).toHaveLength(count);
      for (const [name, value, tags] of wanted) {
        const s = SYMBOLS[idOf(name!)];
        expect(s, name).toBeDefined();
        const lasts = s!.lasts ? [`T(${s!.lasts})`] : [];
        expect([s!.rarity, s!.value, [...s!.tags, ...lasts].join(', ')], name).toEqual([rarity, Number(value), tags]);
      }
    });
  }

  it('has 36 perks with the right names', () => {
    const names = rows('## 6. Perky', '\n## ').map((r) => idOf(r[0]!));
    expect(names).toHaveLength(36);
    expect(Object.keys(PERKS).sort()).toEqual(names.sort());
  });

  it('only refers to symbols that exist', () => {
    for (const d of [...Object.values(SYMBOLS), ...Object.values(PERKS)])
      for (const m of d.text.matchAll(/\{(\w+)\}/g)) expect(SYMBOLS[m[1]!], `${d.name}: ${m[1]}`).toBeDefined();
    for (const id of START_DECK) expect(SYMBOLS[id]).toBeDefined();
  });
});
