export const SPRITE = 16;

/** Centres a sprite in 16x16 and draws a black outline around it. */
export function outline(rows: string[]): string[] {
  const w = rows[0]!.length;
  const left = Math.floor((SPRITE - w) / 2);
  const top = Math.floor((SPRITE - rows.length) / 2);
  const at = (x: number, y: number) => rows[y - top]?.[x - left] ?? '.';
  return Array.from({ length: SPRITE }, (_, y) => Array.from({ length: SPRITE }, (_, x) => {
    if (at(x, y) !== '.') return at(x, y);
    return [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some((c) => c !== '.') ? 'k' : '.';
  }).join(''));
}
