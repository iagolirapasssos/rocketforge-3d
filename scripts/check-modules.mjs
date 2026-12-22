// Verifica se todos os módulos de src/ carregam e se cada import aponta para um export que existe.
// (O Node acusa SyntaxError quando um import nomeado não existe no arquivo de origem.)
// Rode com: npm run check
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

// main.js e tailwind.config.js só rodam no navegador.
const skip = ['main.js', 'tailwind.config.js'];
let failed = 0;
for (const f of files) {
  if (skip.includes(relative(root, f))) continue;
  try { await import(pathToFileURL(f).href); }
  catch (e) { failed++; console.error(`ERRO ${relative(root, f)}: ${e.message}`); }
}
console.log(`${files.length - skip.length} módulos verificados, ${failed} com erro.`);
process.exit(failed ? 1 : 0);
