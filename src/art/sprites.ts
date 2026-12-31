import { common } from './sprites/common';
import { epic, special } from './sprites/epic';
import { perks } from './sprites/perks';
import { rare } from './sprites/rare';
import { uncommon } from './sprites/uncommon';

const raw = { ...common, ...uncommon, ...rare, ...epic, ...special, ...perks };

/** Rows of palette letters, without the outline. */
export const SPRITES: Record<string, string[]> = Object.fromEntries(
  Object.entries(raw).map(([id, text]) => [id, text.trim().split('\n')]),
);
