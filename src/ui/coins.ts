import { spriteCanvas } from '../art/draw';

interface Coin { x: number; y: number; cx: number; cy: number; tx: number; ty: number; t: number; dur: number; size: number }

/** Coins that fly from the board to the counter, drawn over the whole window. */
export class CoinRain {
  readonly canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d')!;
  private coins: Coin[] = [];
  private frame = 0;
  private last = 0;

  constructor(private landed: () => void) {
    this.canvas.className = 'rain';
    this.canvas.setAttribute('aria-hidden', 'true');
  }

  fly([x, y]: [number, number], [tx, ty]: [number, number], amount: number, speed: number) {
    if (this.coins.length > 90) return;
    const n = Math.min(9, 1 + Math.floor(Math.log2(1 + amount)));
    for (let i = 0; i < n; i++) {
      this.coins.push({
        x, y, tx, ty, t: -i * 0.035, dur: (0.5 + Math.random() * 0.2) / speed, size: 16 + Math.random() * 8,
        cx: x + (Math.random() - 0.5) * 220, cy: Math.min(y, ty) + Math.random() * 120,
      });
    }
    if (!this.frame) { this.last = performance.now(); this.frame = requestAnimationFrame(this.draw); }
  }

  private draw = (now: number) => {
    const { canvas, ctx } = this;
    if (canvas.width !== innerWidth || canvas.height !== innerHeight) { canvas.width = innerWidth; canvas.height = innerHeight; }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    for (const c of this.coins) {
      c.t += dt / c.dur;
      const p = Math.max(0, Math.min(1, c.t)) ** 1.4, q = 1 - p;
      const x = q * q * c.x + 2 * q * p * c.cx + p * p * c.tx, y = q * q * c.y + 2 * q * p * c.cy + p * p * c.ty;
      const squash = Math.abs(Math.cos(c.t * 9));
      if (c.t >= 0) ctx.drawImage(spriteCanvas('coin'), x - (c.size * squash) / 2, y - c.size / 2, c.size * squash, c.size);
    }
    const before = this.coins.length;
    this.coins = this.coins.filter((c) => c.t < 1);
    if (this.coins.length < before) this.landed();
    if (this.coins.length) this.frame = requestAnimationFrame(this.draw);
    else { this.frame = 0; ctx.clearRect(0, 0, canvas.width, canvas.height); }
  };
}
