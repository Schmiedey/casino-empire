// Runs the balance bot on many seeds in parallel and summarizes: node tools/sweep.mjs [seeds=12] [days=120] [difficulty]
// Same seeds on two builds give a like-for-like comparison. Per-seed results are saved to tools/out-sweep.json.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const [seedsArg = '12', daysArg = '120', difficulty = ''] = process.argv.slice(2);
const script = fileURLToPath(new URL('./balance.mjs', import.meta.url));

const run = seed => new Promise(resolve => {
  let out = '';
  const p = spawn('node', [script, 'bot', daysArg, String(seed), difficulty]);
  p.stdout.on('data', d => { out += d; });
  p.on('close', () => {
    const line = out.split('\n').find(l => l.startsWith('RESULT '));
    resolve(line ? JSON.parse(line.slice(7)) : { seed, error: out.slice(-200) });
  });
});

const results = await Promise.all(Array.from({ length: Number(seedsArg) }, (_, i) => run(i + 1)));
const ok = results.filter(r => !r.error);
const won = ok.filter(r => r.won), broke = ok.filter(r => r.bankrupt);
const median = a => a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : null;
console.log({
  runs: ok.length, errors: results.length - ok.length,
  won: won.length, bankrupt: broke.length,
  medianWinDay: median(won.map(r => r.won)),
  winDayRange: won.length ? [Math.min(...won.map(r => r.won)), Math.max(...won.map(r => r.won))] : null,
  avgStars: +(ok.reduce((n, r) => n + r.stars, 0) / (ok.length || 1)).toFixed(2),
  bankruptSeeds: broke.map(r => r.seed),
  // median net worth in $k at the start of each tenth day, over the seeds still playing then
  medianWorthK: Object.fromEntries([10, 20, 30, 40, 50].map(d => [d, median(ok.filter(r => r.curve?.[d]).map(r => r.curve[d]))]).filter(e => e[1] !== null)),
});
writeFileSync(new URL('./out-sweep.json', import.meta.url), JSON.stringify(results, null, 1));
