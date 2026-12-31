import { SPRITE, outline } from './outline';
import { PALETTE } from './palette';
import { SPRITES } from './sprites';

const EXTRA: Record<string, string[]> = {
  coin: `
...yyyyyy...
..yaaaaaaY..
.yayyyyyyYY.
.yayyYYyyYY.
yayyYyyyyyYY
yayyYyyyyyYY
yayyYyyyyyYY
yayyYyyyyyYY
.yayyYYyyYY.
.yyyyyyyyYY.
..yYYYYYYY..
...YYYYYY...`.trim().split('\n'),
  uncle_rudy: `
...gGgGgG...
..gGgGgGgGG.
.GgGgGgGgGG.
.GssssssssG.
.GkksssskkG.
.sskkssskks.
.ssrwssrwss.
.ssssSSssss.
.sssSSSSsss.
.ssGkGkGGssW
.sskwywkkeeo
..sssssss...
.PPsyyyysPP.
PPwPyPPyPwPP`.trim().split('\n'),
  shield: `
.bbbbbbbbbb.
bccccwwccccB
bccccwwccccB
bccwwwwwwccB
bccwwwwwwccB
bccccwwccccB
.bcccwwcccB.
.bcccwwcccB.
..bccccccB..
...bccccB...
....BBBB....`.trim().split('\n'),
};

const cache = new Map<string, HTMLCanvasElement>();

/** 16x16 canvas; `flash` returns the same shape in plain white. */
export function spriteCanvas(id: string, flash = false): HTMLCanvasElement {
  const key = flash ? `${id}!` : id;
  const known = cache.get(key);
  if (known) return known;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SPRITE;
  const ctx = canvas.getContext('2d')!;
  outline(SPRITES[id] ?? EXTRA[id] ?? SPRITES.broken_junk!).forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    ctx.fillStyle = flash ? '#ffffff' : PALETTE[ch]!;
    ctx.fillRect(x, y, 1, 1);
  }));
  cache.set(key, canvas);
  return canvas;
}

const urls = new Map<string, string>();
export function spriteUrl(id: string): string {
  let url = urls.get(id);
  if (!url) urls.set(id, (url = spriteCanvas(id).toDataURL()));
  return url;
}
