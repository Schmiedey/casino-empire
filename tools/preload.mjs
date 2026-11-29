// Rewrites the modulepreload block in index.html from main.js's import graph, so the browser fetches every
// module at once instead of finding them one import level at a time. Run it after adding or removing a module:
//   node tools/preload.mjs          (tools/package.sh runs it too; --check only reports whether it is current)
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');

const seen = new Set();
(function walk(file) {
  if (seen.has(file)) return;
  seen.add(file);
  for (const m of read(file).matchAll(/^\s*(?:import|export)\b[^'";]*?['"]\.\/([\w.-]+\.js)['"]/gm)) walk(m[1]);
})('main.js');

const links = [...seen].filter(f => f !== 'main.js').sort().map(f => `<link rel="modulepreload" href="${f}">`).join('\n');
const html = read('index.html');
const block = /(<!-- preload:start[^>]*-->\n)[\s\S]*?(<!-- preload:end -->)/;
if (!block.test(html)) throw new Error('index.html has no preload:start / preload:end markers');
const next = html.replace(block, `$1${links}\n$2`);
if (process.argv.includes('--check')) {
  if (next !== html) { console.error('index.html preload block is out of date: run node tools/preload.mjs'); process.exit(1); }
} else if (next !== html) {
  writeFileSync(new URL('index.html', root), next);
  console.log(`index.html: ${seen.size - 1} modules preloaded`);
}
