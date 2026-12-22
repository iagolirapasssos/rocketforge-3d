// Checks that every module in src/ loads and that every import points to an export that exists.
// (Node throws a SyntaxError when a named import does not exist in the source file.)
// Run with: npm run check
import { readdirSync, statSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..', 'src');
const files = [];
(function walk(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (p.endsWith('.js')) files.push(p);
  }
})(root);

// main.js and tailwind.config.js only run in the browser.
const skip = ['main.js', 'tailwind.config.js'];
let failed = 0;
for (const f of files) {
  if (skip.includes(relative(root, f))) continue;
  try { await import(pathToFileURL(f).href); }
  catch (e) { failed++; console.error(`ERROR ${relative(root, f)}: ${e.message}`); }
}
console.log(`${files.length - skip.length} modules checked, ${failed} with errors.`);
process.exit(failed ? 1 : 0);
