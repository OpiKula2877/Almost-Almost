export interface HasRng {
  rng: number;
}

/** mulberry32; the whole state is one number, so it survives a save. */
export function rand(s: HasRng): number {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function randInt(s: HasRng, min: number, max: number): number {
  return min + Math.floor(rand(s) * (max - min + 1));
}

export function pickOne<T>(s: HasRng, list: readonly T[]): T {
  return list[Math.floor(rand(s) * list.length)]!;
}

export function shuffle<T>(s: HasRng, list: readonly T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand(s) * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
