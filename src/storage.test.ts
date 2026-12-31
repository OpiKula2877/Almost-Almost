import { expect, it } from 'vitest';
import { newRun, spin } from './engine/game';
import { DEFAULT_META, loadMeta, loadRun, saveMeta, saveRun } from './storage';

function fake() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

it('keeps a run', () => {
  const s = fake();
  const run = spin(newRun(8))!.run;
  saveRun(s, run);
  expect(loadRun(s)).toEqual(run);
});

it('drops a broken, old or edited run', () => {
  for (const bad of ['{', '[]', '7', JSON.stringify({ ...newRun(1), v: 0 }),
    JSON.stringify({ ...newRun(1), deck: [{ id: 'nope' }] }), JSON.stringify({ ...newRun(1), coins: null })]) {
    const s = fake();
    s.setItem('almost-almost.run', bad);
    expect(loadRun(s), bad).toBeNull();
  }
});

it('repairs settings and survives blocked storage', () => {
  const s = fake();
  s.setItem('almost-almost.meta', JSON.stringify({ speed: 9, mood: 99, seen: { rat: 2, nope: 1 }, sound: 'x', adult: true }));
  expect(loadMeta(s)).toEqual({ ...DEFAULT_META, mood: 4, seen: { rat: 2 }, adult: true });
  const blocked = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } };
  expect(loadMeta(blocked)).toEqual(DEFAULT_META);
  expect(loadRun(blocked)).toBeNull();
  saveMeta(blocked, DEFAULT_META);
});
