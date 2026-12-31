import { SAVE_VERSION } from './engine/game';
import { PERKS } from './engine/perks';
import { SYMBOLS } from './engine/symbols';
import type { Run } from './engine/types';

const RUN_KEY = 'almost-almost.run';
const META_KEY = 'almost-almost.meta';

export interface Meta {
  adult: boolean;
  speed: 1 | 2 | 0;
  sound: number;
  music: number;
  shake: boolean;
  /** Highest unlocked mood. */
  mood: number;
  runs: number;
  wins: number;
  bestSpin: number;
  /** Times each symbol or perk was taken; 0 means seen only. */
  seen: Record<string, number>;
}

export const DEFAULT_META: Meta = {
  adult: false, speed: 1, sound: 0.7, music: 0.4, shake: true, mood: 0, runs: 0, wins: 0, bestSpin: 0, seen: {},
};

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function read(store: Store, key: string): unknown {
  try {
    return JSON.parse(store.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function write(store: Store, key: string, value: unknown) {
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or full storage: the game still works, it just forgets.
  }
}

const isIds = (list: unknown, known: Record<string, unknown>): list is string[] =>
  Array.isArray(list) && list.every((id) => typeof id === 'string' && Object.hasOwn(known, id));
const isNumber = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

export function isRun(x: unknown): x is Run {
  if (typeof x !== 'object' || x === null) return false;
  const r = x as Run;
  return r.v === SAVE_VERSION
    && ['spin', 'offer', 'debt', 'perk', 'won', 'lost'].includes(r.phase)
    && [r.seed, r.rng, r.mood, r.coins, r.paid, r.spinsLeft, r.debtExtra, r.nextUid, r.rerolls, r.removals].every(isNumber)
    && Array.isArray(r.deck)
    && r.deck.every((d) => !!d && isIds([d.id], SYMBOLS) && [d.uid, d.perm, d.n, d.store].every(isNumber))
    && isIds(r.perks, PERKS) && isIds(r.usedPerks, PERKS) && isIds(r.perkOffer, PERKS) && isIds(r.offer, SYMBOLS)
    && Array.isArray(r.board) && r.board.length === 20 && isIds(r.board.filter((b) => b !== null), SYMBOLS)
    && !!r.stats && isNumber(r.stats.spins) && isNumber(r.stats.bestSpin) && isNumber(r.stats.victims)
    && typeof r.stats.earned === 'object' && r.stats.earned !== null;
}

export function loadRun(store: Store): Run | null {
  const run = read(store, RUN_KEY);
  if (isRun(run)) return run;
  if (run !== null) clearRun(store);
  return null;
}
export const saveRun = (store: Store, run: Run) => write(store, RUN_KEY, run);
export function clearRun(store: Store) {
  try { store.removeItem(RUN_KEY); } catch { /* nothing to clear */ }
}

export function loadMeta(store: Store): Meta {
  const raw = read(store, META_KEY);
  const meta: Meta = { ...DEFAULT_META, seen: {} };
  if (typeof raw !== 'object' || raw === null) return meta;
  const m = raw as Partial<Meta>;
  for (const key of ['adult', 'shake'] as const) if (typeof m[key] === 'boolean') meta[key] = m[key];
  for (const key of ['sound', 'music', 'mood', 'runs', 'wins', 'bestSpin'] as const) if (isNumber(m[key])) meta[key] = m[key];
  if (m.speed === 0 || m.speed === 1 || m.speed === 2) meta.speed = m.speed;
  meta.mood = Math.min(4, Math.max(0, Math.floor(meta.mood)));
  if (typeof m.seen === 'object' && m.seen !== null)
    for (const [id, n] of Object.entries(m.seen)) if ((id in SYMBOLS || id in PERKS) && isNumber(n)) meta.seen[id] = n;
  return meta;
}
export const saveMeta = (store: Store, meta: Meta) => write(store, META_KEY, meta);
