import { play } from '../audio';
import { spriteCanvas } from '../art/draw';
import { COLS, ROWS, SIZE } from '../engine/resolve';
import type { Dir, FxEvent, SpinResult } from '../engine/types';

const CELL = 20;
const GAP = 2;
const W = COLS * CELL + (COLS + 1) * GAP;
const H = ROWS * CELL + 2 * GAP;
const FONT = '"Jersey 10", monospace';
const INK = '#140d1c';

interface Tile { id: string | null; dx: number; dy: number; scale: number; alpha: number; flash: number; shake: number; mult: number | null; aim: Dir | 'row' | 'col' | null }
interface Fx { t0: number; dur: number; draw: (p: number, c: CanvasRenderingContext2D) => void; done?: () => void }
interface Bit { x: number; y: number; vx: number; vy: number; g: number; life: number; age: number; color: string; size: number }
interface Reel { t0: number; dur: number; strip: (string | null)[]; stopped: boolean }

export interface BoardHooks {
  /** Coins earned at a cell; the app counts them up and lets them fly. */
  coins: (amount: number, cell: number) => void;
  perk: (id: string, amount: number) => void;
  added: (id: string, cell: number) => void;
}

const mid = (i: number): [number, number] => [
  GAP + (i % COLS) * (CELL + GAP) + CELL / 2, GAP + Math.floor(i / COLS) * CELL + CELL / 2,
];
const ease = (p: number) => 1 - (1 - p) ** 3;
export const short = (n: number) => (n >= 100000 ? `${Math.floor(n / 1000)}k` : n.toLocaleString('en-US'));

export class Board {
  readonly canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d')!;
  private tiles: Tile[] = Array.from({ length: SIZE }, () => blank(null));
  private fx: Fx[] = [];
  private bits: Bit[] = [];
  private reels: (Reel | null)[] = Array(COLS).fill(null);
  private px = 4;
  private quake = 0;
  private last = 0;
  private frame = 0;
  private hurry = false;
  private boom: number | null = null;
  busy = false;
  /** 1, 2, or 0 for no animations. */
  speed = 1;
  shake = true;

  constructor(private hooks: BoardHooks) {
    this.canvas.className = 'board';
    this.canvas.setAttribute('role', 'img');
  }

  resize(width: number, height: number) {
    const dpr = window.devicePixelRatio || 1;
    this.px = Math.max(1, Math.floor(Math.min((width * dpr) / W, (height * dpr) / H)));
    this.canvas.width = W * this.px;
    this.canvas.height = H * this.px;
    this.canvas.style.width = `${(W * this.px) / dpr}px`;
    this.canvas.style.height = `${(H * this.px) / dpr}px`;
    this.wake();
  }

  set(ids: (string | null)[]) {
    this.tiles = ids.map(blank);
    this.wake();
  }

  cellAt(clientX: number, clientY: number): number | null {
    const r = this.canvas.getBoundingClientRect();
    const col = Math.floor((((clientX - r.left) / r.width) * W - GAP / 2) / (CELL + GAP));
    const row = Math.floor((((clientY - r.top) / r.height) * H - GAP) / CELL);
    return col >= 0 && col < COLS && row >= 0 && row < ROWS ? row * COLS + col : null;
  }

  /** Middle of a cell in window coordinates. */
  point(cell: number): [number, number] {
    const r = this.canvas.getBoundingClientRect();
    const [x, y] = mid(cell);
    return [r.left + (x / W) * r.width, r.top + (y / H) * r.height];
  }

  /** Lets the player cut the rest of the current animation short. */
  rush() { this.hurry = true; }

  // Animation of one spin ------------------------------------------------------
  async playSpin(result: SpinResult, pool: string[]) {
    this.busy = true;
    this.boom = null;
    this.hurry = this.speed === 0;
    this.canvas.setAttribute('aria-label', 'Slot machine, spinning');
    if (this.hurry) this.set(result.start);
    else await this.spinReels(result.start, pool);
    const steps = group(result.events);
    // Long chains speed up on their own so a big board never drags.
    const pace = Math.max(0.3, Math.min(1, 14 / Math.max(1, steps.length)));
    for (const step of steps) await this.step(step, pace);
    if (this.hurry && result.total > 0) play.coin(result.total);
    await this.wait(this.speed === 0 ? 0 : 420);
    result.end.forEach((id, i) => { const t = this.tiles[i]!; if (t.id !== id) this.tiles[i] = { ...blank(id), aim: t.aim }; });
    this.canvas.setAttribute('aria-label', `Slot machine. The last spin paid ${result.total} coins.`);
    this.busy = false;
    this.wake();
  }

  private async spinReels(target: (string | null)[], pool: string[]) {
    const now = performance.now();
    const any = () => (pool.length && Math.random() < Math.min(1, pool.length / SIZE) ? pool[Math.floor(Math.random() * pool.length)]! : null);
    const old = this.tiles.map((t) => t.id);
    this.tiles = target.map(blank);
    play.spin();
    let end = 0;
    for (let c = 0; c < COLS; c++) {
      const dur = (430 + c * 130) / this.speed;
      end = dur;
      const own = (from: (string | null)[]) => Array.from({ length: ROWS }, (_, r) => from[r * COLS + c] ?? null);
      this.reels[c] = { t0: now, dur, stopped: false, strip: [...own(target), ...Array.from({ length: 8 + c * 3 }, any), ...own(old)] };
    }
    this.wake();
    await this.wait(end * this.speed + 90);
    this.reels.fill(null);
  }

  private async step(events: FxEvent[], pace: number) {
    const e = events[0]!;
    const go = (ms: number) => this.wait(ms * pace);
    switch (e.t) {
      case 'aim': {
        play.aim();
        for (const a of events) if (a.t === 'aim') this.aim(a.cell, a.dir);
        return go(420);
      }
      case 'turn': {
        play.turn();
        for (const a of events) if (a.t === 'turn') this.turn(a.cell, a.to, a.by);
        return go(300);
      }
      case 'destroy': return this.destroy(e, go);
      case 'blocked': {
        play.blocked();
        const [x, y] = mid(e.cell);
        this.add(420, (p, c) => { c.globalAlpha = 1 - p; this.sprite(c, 'shield', x, y - 2 * p, 1 + p * 0.3); c.globalAlpha = 1; });
        return go(260);
      }
      case 'coins': {
        play.coin(e.amount);
        this.pop(e.cell, `+${short(e.amount)}`, '#ffd23e', e.amount >= 25 ? 9 : 7);
        this.burst(e.cell, ['#ffd23e', '#fff0c2'], 6, 26);
        this.hooks.coins(e.amount, e.cell);
        return go(210);
      }
      case 'grow': {
        play.add();
        this.pop(e.cell, `+${e.amount} UP`, '#a6ee4a', 7);
        this.bounce(e.cell);
        return go(200);
      }
      case 'roll': {
        play.roll();
        for (const a of events) if (a.t === 'roll') { this.pop(a.cell, String(a.value), '#6fe3f0', 9); this.bounce(a.cell); }
        return go(330);
      }
      case 'mult': {
        play.mult();
        for (const a of events) if (a.t === 'mult') {
          const tile = this.tiles[a.cell]!;
          tile.mult = (tile.mult ?? 1) * a.m;
          this.bounce(a.cell);
          this.link(a.by, a.cell, a.m === 0 ? '#544a66' : '#e0409a');
        }
        return go(430);
      }
      case 'use': {
        // A see-through copy flies over and the real symbol stays where it is.
        play.use();
        for (const a of events) if (a.t === 'use') {
          const [tx, ty] = mid(a.cell);
          for (const cell of a.from) {
            const id = this.tiles[cell]!.id;
            const [x, y] = mid(cell);
            if (!id) continue;
            this.bounce(cell);
            this.add(400, (p, c) => {
              c.globalAlpha = 0.75 * (1 - p * 0.8);
              this.sprite(c, id, x + (tx - x) * ease(p), y + (ty - y) * ease(p) - Math.sin(p * Math.PI) * 4, 0.8 - p * 0.4);
              c.globalAlpha = 1;
            });
          }
        }
        await go(300);
        for (const a of events) if (a.t === 'use') this.bounce(a.cell);
        return go(200);
      }
      case 'pay': {
        const list = events.flatMap((a) => (a.t === 'pay' ? [a] : []));
        const gap = Math.min(70, 520 / list.length);
        let top = 0;
        for (const a of list) {
          this.pop(a.cell, short(a.amount), '#ffd23e', a.amount >= 100 ? 10 : a.amount >= 20 ? 8 : 7, 760);
          this.bounce(a.cell);
          this.hooks.coins(a.amount, a.cell);
          if (!this.hurry) play.coin(a.amount);
          top = Math.max(top, a.amount);
          await go(gap);
        }
        const sum = list.reduce((s, a) => s + a.amount, 0);
        if (sum >= 100 && !this.hurry) { play.jackpot(); this.jolt(Math.min(4, 1 + sum / 250)); }
        return go(380);
      }
      case 'perk': {
        play.coin(e.amount);
        this.hooks.perk(e.id, e.amount);
        return go(260);
      }
      case 'add': {
        play.add();
        const [x, y] = mid(e.cell);
        this.add(620, (p, c) => {
          c.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1;
          this.sprite(c, e.id, x, y - ease(p) * 13, 0.4 + ease(p) * 0.6);
          c.globalAlpha = 1;
        });
        this.burst(e.cell, ['#a6ee4a', '#ffffff'], 8, 24);
        this.hooks.added(e.id, e.cell);
        return go(420);
      }
      case 'expire': {
        play.fade();
        this.vanish(e.cell, 300);
        this.burst(e.cell, ['#cfc6dc', '#968da8'], 8, 14);
        return go(180);
      }
    }
  }

  private async destroy(e: Extract<FxEvent, { t: 'destroy' }>, go: (ms: number) => Promise<void>) {
    const { cell, by, how, leave } = e;
    const [x, y] = mid(cell);
    const from = by !== null && by !== cell ? mid(by) : null;
    const alive = leave === 'corpse' || leave === 'blood_stain';
    const gore = ['#e8364a', '#96163a', '#e8364a', '#ff8fb0'];
    const put = () => { const t = this.tiles[cell]!; this.tiles[cell] = { ...blank(leave), aim: null, flash: leave ? 0.6 : 0 }; if (!leave) t.id = null; };
    play[how]();
    switch (how) {
      case 'shot':
        if (from) {
          this.add(170, (p, c) => {
            c.strokeStyle = p < 0.4 ? '#ffffff' : '#ffd23e';
            c.lineWidth = 1.6 * (1 - p);
            c.beginPath(); c.moveTo(from[0] + (x - from[0]) * p, from[1] + (y - from[1]) * p); c.lineTo(x, y); c.stroke();
          });
          this.bounce(by!);
        }
        this.jolt(2.5);
        this.burst(cell, alive ? gore : ['#cfc6dc', '#544a66'], 18, 48);
        put();
        return go(330);
      case 'saw':
        if (from) this.add(240, (p, c) => this.sprite(c, 'chainsaw', from[0] + (x - from[0]) * ease(p), from[1] + (y - from[1]) * ease(p), 1.15, Math.sin(p * 40) * 0.2));
        this.tiles[cell]!.shake = 1;
        await go(150);
        this.jolt(2);
        this.burst(cell, gore, 24, 52);
        put();
        return go(200);
      case 'blade':
        this.add(200, (p, c) => {
          c.strokeStyle = '#ffffff'; c.lineWidth = 2 * (1 - p);
          c.beginPath(); c.moveTo(x - 9, y + 9); c.lineTo(x - 9 + 18 * ease(p), y + 9 - 18 * ease(p)); c.stroke();
        });
        this.burst(cell, gore, 14, 36);
        await go(140);
        put();
        return go(180);
      case 'altar': {
        const id = this.tiles[cell]!.id;
        this.tiles[cell] = blank(null);
        this.add(420, (p, c) => {
          c.globalAlpha = 0.5 * (1 - p); c.fillStyle = '#e8364a'; c.fillRect(x - 10, y - 10, 20, 20); c.globalAlpha = 1;
          if (id) this.sprite(c, id, x + ((from?.[0] ?? x) - x) * ease(p), y + ((from?.[1] ?? y) - y) * ease(p) - Math.sin(p * Math.PI) * 6, 1 - p * 0.8, p * 5);
        });
        this.burst(cell, gore, 12, 30);
        return go(330);
      }
      case 'blast':
        // One explosion around the Molotov, then everything next to it goes.
        if (by !== null && this.boom !== by) {
          const [bx, bY] = mid(by);
          this.boom = by;
          this.add(420, (p, c) => {
            c.globalAlpha = 1 - p;
            for (const [r, color] of [[34, '#e8364a'], [25, '#ff8a2b'], [15, '#fff0c2']] as const) {
              c.fillStyle = color; c.beginPath(); c.arc(bx, bY, r * ease(p), 0, 7); c.fill();
            }
            c.globalAlpha = 1;
          });
          this.jolt(5);
        }
        this.burst(cell, ['#ff8a2b', '#ffd23e', '#544a66'], 16, 60);
        put();
        return go(110);
      case 'curse':
        this.add(380, (p, c) => {
          c.strokeStyle = '#9150e0'; c.lineWidth = 1.2; c.globalAlpha = 1 - p;
          c.beginPath();
          for (let a = 0; a < 14; a += 0.3) { const r = (1 - p) * a * 0.9; c.lineTo(x + Math.cos(a + p * 9) * r, y + Math.sin(a + p * 9) * r); }
          c.stroke(); c.globalAlpha = 1;
        });
        this.vanish(cell, 240);
        await go(240);
        put();
        return go(130);
      case 'clean':
        this.burst(cell, ['#6fe3f0', '#ffffff'], 10, 22);
        this.vanish(cell, 200);
        if (by !== null) this.bounce(by);
        return go(190);
    }
  }

  // Small pieces ---------------------------------------------------------------
  private aim(cell: number, dir: Dir | 'row' | 'col') {
    const t = this.tiles[cell]!;
    const [x, y] = mid(cell);
    const goal = typeof dir === 'string' ? (dir === 'row' ? 0 : Math.PI / 2) : Math.atan2(dir[1], dir[0]);
    this.add(360, (p, c) => this.arrow(c, x, y, goal - (1 - ease(p)) * 11, typeof dir === 'string'), () => { t.aim = dir; });
  }

  private turn(cell: number, to: string, by: number | null) {
    const t = this.tiles[cell]!;
    t.flash = 1;
    if (by !== null && by !== cell) this.bounce(by);
    this.burst(cell, ['#ffffff', '#d3a8ff', '#a6ee4a'], 12, 26);
    this.add(90, () => {}, () => { t.id = to; t.flash = 0.8; this.bounce(cell); });
  }

  private vanish(cell: number, dur: number) {
    const t = this.tiles[cell]!;
    this.add(dur, (p) => { t.scale = 1 - p; t.alpha = 1 - p; }, () => { if (this.tiles[cell] === t) this.tiles[cell] = blank(null); });
  }

  private bounce(cell: number) {
    const t = this.tiles[cell]!;
    this.add(260, (p) => { t.scale = 1 + Math.sin(p * Math.PI) * 0.25; }, () => { t.scale = 1; });
  }

  private link(a: number, b: number, color: string) {
    if (a === b) return;
    const [ax, ay] = mid(a), [bx, by] = mid(b);
    this.add(380, (p, c) => {
      c.globalAlpha = 1 - p; c.strokeStyle = color; c.lineWidth = 1.2; c.setLineDash([2, 2]); c.lineDashOffset = -p * 14;
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
    });
  }

  private pop(cell: number, text: string, color: string, size: number, dur = 620) {
    const [x, y] = mid(cell);
    this.add(dur, (p, c) => {
      c.globalAlpha = p > 0.75 ? (1 - p) * 4 : 1;
      this.text(c, text, x, y + 2 - ease(p) * 7, size * (p < 0.15 ? 0.6 + p * 2.7 : 1), color);
      c.globalAlpha = 1;
    });
  }

  private burst(cell: number, colors: string[], n: number, force: number) {
    if (this.hurry) return;
    const [x, y] = mid(cell);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = force * (0.3 + Math.random() * 0.7);
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - force * 0.4, g: 90, age: 0, life: 0.35 + Math.random() * 0.35, color: colors[i % colors.length]!, size: Math.random() < 0.4 ? 2 : 1 });
    }
    this.wake();
  }

  private jolt(power: number) {
    if (this.shake && !this.hurry) this.quake = Math.max(this.quake, power);
  }

  private add(dur: number, draw: Fx['draw'], done?: () => void) {
    if (this.hurry) { done?.(); return; }
    this.fx.push({ t0: performance.now(), dur: dur / (this.speed || 1), draw, ...(done ? { done } : {}) });
    this.wake();
  }

  private wait(ms: number): Promise<void> {
    if (this.hurry || ms <= 0) return Promise.resolve();
    const end = performance.now() + ms / this.speed;
    return new Promise((ok) => {
      const check = () => {
        const left = end - performance.now();
        if (this.hurry || left <= 0) ok(); else setTimeout(check, Math.min(left, 40));
      };
      check();
    });
  }

  // Drawing --------------------------------------------------------------------
  private wake() {
    if (!this.frame) this.frame = requestAnimationFrame(this.draw);
  }

  private sprite(c: CanvasRenderingContext2D, id: string, x: number, y: number, scale = 1, turn = 0, flash = 0) {
    c.save();
    c.translate(x, y);
    if (turn) c.rotate(turn);
    c.scale(scale, scale);
    c.drawImage(spriteCanvas(id), -8, -8);
    if (flash > 0) { c.globalAlpha *= flash; c.drawImage(spriteCanvas(id, true), -8, -8); }
    c.restore();
  }

  private text(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string) {
    c.font = `${size * 1.3}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = 2.2;
    c.strokeStyle = INK;
    c.strokeText(text, x, y);
    c.fillStyle = color;
    c.fillText(text, x, y);
  }

  private arrow(c: CanvasRenderingContext2D, x: number, y: number, angle: number, both: boolean) {
    for (const a of both ? [angle, angle + Math.PI] : [angle]) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.beginPath(); c.moveTo(11.5, 0); c.lineTo(7.5, -3.2); c.lineTo(7.5, 3.2); c.closePath();
      c.lineWidth = 1.6; c.strokeStyle = INK; c.stroke();
      c.fillStyle = '#e8364a'; c.fill();
      c.restore();
    }
  }

  private draw = (now: number) => {
    this.frame = 0;
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000);
    this.last = now;
    const c = this.ctx;
    c.setTransform(this.px, 0, 0, this.px, 0, 0);
    c.imageSmoothingEnabled = false;
    c.fillStyle = INK;
    c.fillRect(0, 0, W, H);
    if (this.quake > 0.1) {
      c.translate((Math.random() - 0.5) * this.quake, (Math.random() - 0.5) * this.quake);
      this.quake *= 0.86;
    } else this.quake = 0;

    let moving = this.quake > 0;
    for (let col = 0; col < COLS; col++) {
      const x = GAP + col * (CELL + GAP);
      c.fillStyle = '#d9cee8';
      c.fillRect(x, GAP, CELL, ROWS * CELL);
      c.fillStyle = '#c7b9dc';
      for (let r = 1; r < ROWS; r++) c.fillRect(x, GAP + r * CELL, CELL, 0.5);
      const reel = this.reels[col];
      if (reel) { moving = true; this.drawReel(c, reel, x, now, col); }
      else for (let r = 0; r < ROWS; r++) this.drawTile(c, this.tiles[r * COLS + col]!, r * COLS + col);
      c.fillStyle = 'rgba(20,13,28,.18)';
      c.fillRect(x, GAP, CELL, 1.5);
    }
    this.tiles.forEach((t, i) => {
      if (this.reels[i % COLS]) return;
      const [x, y] = mid(i);
      if (t.aim) this.arrow(c, x, y, typeof t.aim === 'string' ? (t.aim === 'row' ? 0 : Math.PI / 2) : Math.atan2(t.aim[1], t.aim[0]), typeof t.aim === 'string');
      if (t.mult !== null) this.text(c, `x${t.mult}`, x + 5, y + 7, 6, t.mult === 0 ? '#968da8' : '#ff8fb0');
    });
    for (const f of this.fx) {
      const p = Math.min(1, Math.max(0, (now - f.t0) / f.dur));
      f.draw(p, c);
      if (p >= 1) f.done?.();
    }
    this.fx = this.fx.filter((f) => now - f.t0 < f.dur);
    for (const b of this.bits) {
      b.age += dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      c.fillStyle = b.color;
      c.fillRect(Math.round(b.x), Math.round(b.y), b.size, b.size);
    }
    this.bits = this.bits.filter((b) => b.age < b.life);
    if (moving || this.fx.length || this.bits.length || this.tiles.some((t) => t.flash > 0)) this.wake();
    else this.last = 0;
  };

  private hole(c: CanvasRenderingContext2D, x: number, y: number) {
    c.fillStyle = '#bbabd3';
    c.fillRect(x - 1.5, y - 1.5, 3, 3);
    c.fillStyle = '#d9cee8';
    c.fillRect(x - 0.5, y - 0.5, 1, 1);
  }

  private drawTile(c: CanvasRenderingContext2D, t: Tile, i: number) {
    const [x, y] = mid(i);
    if (!t.id) {
      this.hole(c, x, y);
    } else {
      const jig = t.shake ? (Math.random() - 0.5) * 2 : 0;
      c.globalAlpha = Math.max(0, t.alpha);
      this.sprite(c, t.id, x + t.dx + jig, y + t.dy, Math.max(0.01, t.scale), 0, t.flash);
      c.globalAlpha = 1;
    }
    if (t.flash > 0) t.flash = Math.max(0, t.flash - 0.08);
  }

  private drawReel(c: CanvasRenderingContext2D, reel: Reel, x: number, now: number, col: number) {
    const p = Math.min(1, Math.max(0, (now - reel.t0) / reel.dur));
    if (p >= 1 && !reel.stopped) { reel.stopped = true; play.stop(col); }
    // Overshoots a little at the end, like a heavy reel.
    const q = p < 0.82 ? (p / 0.82) * 1.02 : 1.02 - 0.02 * ((p - 0.82) / 0.18);
    const travel = (reel.strip.length - ROWS) * CELL;
    const offset = travel * (1 - q);
    c.save();
    c.beginPath(); c.rect(x, GAP, CELL, ROWS * CELL); c.clip();
    reel.strip.forEach((id, k) => {
      const y = GAP + k * CELL - offset + CELL / 2;
      if (y < -CELL || y > H + CELL) return;
      if (id) this.sprite(c, id, x + CELL / 2, y);
      else this.hole(c, x + CELL / 2, y);
    });
    c.restore();
  }
}

function blank(id: string | null): Tile {
  return { id, dx: 0, dy: 0, scale: 1, alpha: 1, flash: 0, shake: 0, mult: null, aim: null };
}

/** Events that happen at the same moment are shown together. */
export function group(events: FxEvent[]): FxEvent[][] {
  const together = new Set(['aim', 'mult', 'pay', 'roll', 'turn', 'use']);
  const out: FxEvent[][] = [];
  for (const e of events) {
    const last = out[out.length - 1];
    const clash = e.t === 'turn' && last?.some((o) => o.t === 'turn' && o.cell === e.cell);
    if (last && last[0]!.t === e.t && together.has(e.t) && !clash) last.push(e);
    else out.push([e]);
  }
  return out;
}
