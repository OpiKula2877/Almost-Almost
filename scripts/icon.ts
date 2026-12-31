import { writeFileSync } from 'node:fs';
import { outline } from '../src/art/outline';
import { PALETTE } from '../src/art/palette';
import { SPRITES } from '../src/art/sprites';

// npx vite-node scripts/icon.ts : browser tab icon from a game sprite
const rects = outline(SPRITES.tiny_slot_machine!).flatMap((row, y) =>
  [...row].map((c, x) => (c === '.' ? '' : `<path fill="${PALETTE[c]}" d="M${x} ${y}h1v1h-1z"/>`)));
writeFileSync('public/icon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${rects.join('')}</svg>\n`);
