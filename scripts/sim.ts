import { fork } from 'node:child_process';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { STYLES, playRun, type Strategy } from '../src/engine/bot';
import { SYMBOLS } from '../src/engine/symbols';

// npm run sim -- [runs per strategy] [mood] [strategy,strategy] [income]
// `income` ignores debts and prints what each strategy earns before each debt.
interface Job { strategy: Strategy; from: number; count: number; mood: number; free: boolean }
interface Row { strategy: Strategy; paid: number; won: boolean; deck: string[]; earned: Record<string, number>; income: number[] }

if (process.send) {
  process.on('message', (job: Job) => {
    for (let i = 0; i < job.count; i++) {
      const income: number[] = [];
      const r = playRun(job.from + i, job.strategy, job.mood, job.free ? income : undefined);
      process.send!({ strategy: job.strategy, paid: r.paid, won: r.phase === 'won', deck: r.deck.map((d) => d.id), earned: r.stats.earned, income } satisfies Row);
    }
    process.exit(0);
  });
} else {
  const runs = Number(process.argv[2] ?? 60);
  const mood = Number(process.argv[3] ?? 0);
  const list = (process.argv[4]?.split(',') ?? ['random', 'smart', ...STYLES]) as Strategy[];
  const free = process.argv[5] === 'income';
  const size = Math.max(1, Math.ceil(runs / 6));
  const jobs: Job[] = list.flatMap((strategy) =>
    Array.from({ length: Math.ceil(runs / size) }, (_, k) => ({ strategy, from: 1000 + k * size, count: Math.min(size, runs - k * size), mood, free })));
  const rows: Row[] = [];
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const child = fork(fileURLToPath(new URL('../node_modules/vite-node/vite-node.mjs', import.meta.url)), [fileURLToPath(import.meta.url)]);
      child.on('message', (row: Row) => rows.push(row));
      child.send(job);
      await new Promise((done) => child.on('exit', done));
    }
  };
  // Half of the cores, so the computer stays usable.
  await Promise.all(Array.from({ length: Math.max(1, Math.floor(cpus().length / 2)) }, worker));
  for (const s of list) {
    const mine = rows.filter((r) => r.strategy === s);
    const reach = Array.from({ length: 13 }, (_, d) => mine.filter((r) => r.paid >= d).length);
    console.log(s.padEnd(10), `wins ${((mine.filter((r) => r.won).length / mine.length) * 100).toFixed(1)}%`.padEnd(12), 'reached debt:', reach.slice(1).join(' '));
    if (free) for (const p of [0.1, 0.25, 0.5, 0.75, 0.9, 0.98])
      console.log(`  ${p * 100}%`.padEnd(8), Array.from({ length: 12 }, (_, d) => mine.map((r) => r.income[d]!).sort((a, b) => a - b)[Math.floor(p * mine.length)]).join(' '));
  }
  const smart = rows.filter((r) => r.strategy === 'smart' && r.won);
  const kept: Record<string, number> = {};
  for (const r of smart) for (const id of new Set(r.deck)) kept[id] = (kept[id] ?? 0) + 1;
  console.log('\nin winning smart decks:', Object.entries(kept).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${k} ${v}`).join(', '));
  const seen = new Set(rows.flatMap((r) => r.deck));
  console.log('never in any final deck:', Object.keys(SYMBOLS).filter((id) => !seen.has(id)).join(', '));
}
