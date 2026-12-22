// Gera dist/rocketforge-3d.html: o app inteiro em um só arquivo HTML (CSS e JS embutidos).
// Útil para abrir sem servidor (duplo clique) ou dentro de uma WebView (App Inventor / Kodular).
// Rode com: npm run build:single
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import * as esbuild from 'esbuild';

const root = resolve(import.meta.dirname, '..');
const read = (p) => readFileSync(resolve(root, p), 'utf8');

const bundle = (await esbuild.build({
  entryPoints: [resolve(root, 'src/main.js')],
  bundle: true, format: 'iife', write: false, charset: 'utf8', legalComments: 'inline',
})).outputFiles[0].text;

const safe = (s) => s.replace(/<\/(script|style)/gi, '<\\/$1');
let html = read('index.html');
const swap = (from, to) => {
  if (!html.includes(from)) throw new Error('Trecho não encontrado em index.html: ' + from);
  html = html.replace(from, () => to);
};
swap('<script src="src/tailwind.config.js"></script>', `<script>\n${safe(read('src/tailwind.config.js'))}</script>`);
swap('<link rel="stylesheet" href="styles/main.css" />', `<style>\n${safe(read('styles/main.css'))}</style>`);
swap('<script type="module" src="src/main.js"></script>', `<script>\n${safe(bundle)}</script>`);

mkdirSync(resolve(root, 'dist'), { recursive: true });
writeFileSync(resolve(root, 'dist/rocketforge-3d.html'), html);
console.log(`dist/rocketforge-3d.html gerado (${(html.length / 1024).toFixed(0)} KB).`);
