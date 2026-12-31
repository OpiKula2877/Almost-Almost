import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { PALETTE } from '../src/art/palette';
import { SPRITES } from '../src/art/sprites';
import { outline } from '../src/art/outline';

// npx vite-node scripts/sheet.ts <out.png> [from] [to] [scale] : contact sheet for checking the art by eye
const [out = 'sheet.png', from = '0', to = '999', zoom = '4'] = process.argv.slice(2);
const ids = Object.keys(SPRITES).slice(Number(from), Number(to));
const Z = Number(zoom), PER = 12, CELL = 18 * Z;
const W = PER * CELL, H = Math.ceil(ids.length / PER) * CELL;
const px = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) px.set([216, 204, 232], i * 3);
ids.forEach((id, n) => {
  const grid = outline(SPRITES[id]!);
  grid.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    const c = parseInt(PALETTE[ch]!.slice(1), 16);
    for (let a = 0; a < Z; a++) for (let b = 0; b < Z; b++) {
      const X = (n % PER) * CELL + (x + 1) * Z + b, Y = Math.floor(n / PER) * CELL + (y + 1) * Z + a;
      px.set([c >> 16, (c >> 8) & 255, c & 255], (Y * W + X) * 3);
    }
  }));
});
const raw = Buffer.alloc(H * (W * 3 + 1));
for (let y = 0; y < H; y++) px.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type: string, data: Buffer) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const len = Buffer.alloc(4), sum = Buffer.alloc(4);
  len.writeUInt32BE(data.length); sum.writeUInt32BE(crc(body));
  return Buffer.concat([len, body, sum]);
};
const head = Buffer.alloc(13);
head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 2;
writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
console.log(ids.map((id, i) => (i % PER ? '' : `\n${Math.floor(i / PER) + 1}: `) + id).join(' '));
