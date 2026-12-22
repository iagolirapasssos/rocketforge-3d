// Builds dist/rocketforge-3d.html: the whole app in one HTML file (CSS and JS inlined).
// Handy to open without a server (double click) or inside a WebView (App Inventor / Kodular).
// Run with: npm run build:single
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import * as esbuild from 'esbuild';

const root = resolve(import.meta.dirname, '..');
const read = (p) => readFileSync(resolve(root, p), 'utf8');
const { version } = JSON.parse(read('package.json'));

const bundle = (await esbuild.build({
  entryPoints: [resolve(root, 'src/main.js')],
  bundle: true, format: 'iife', write: false, charset: 'utf8', legalComments: 'inline',
})).outputFiles[0].text;

const safe = (s) => s.replace(/<\/(script|style)/gi, '<\\/$1');
let html = read('index.html');
const swap = (from, to) => {
  if (!html.includes(from)) throw new Error('Snippet not found in index.html: ' + from);
  html = html.replace(from, () => to);
};
// Installable-app tags only work on a web server, so the single file leaves them out.
html = html.replace(/\s*<link rel="(manifest|icon|apple-touch-icon)"[^>]*>/g, '');
swap(`<script src="src/tailwind.config.js?v=${version}"></script>`, `<script>\n${safe(read('src/tailwind.config.js'))}</script>`);
swap(`<link rel="stylesheet" href="styles/main.css?v=${version}" />`, `<style>\n${safe(read('styles/main.css'))}</style>`);
swap(`<script type="module" src="src/main.js?v=${version}"></script>`, `<script>\nwindow.ROCKETFORGE_SINGLE_FILE = true;\n${safe(bundle)}</script>`);

mkdirSync(resolve(root, 'dist'), { recursive: true });
writeFileSync(resolve(root, 'dist/rocketforge-3d.html'), html);
console.log(`dist/rocketforge-3d.html built (${(html.length / 1024).toFixed(0)} KB).`);
