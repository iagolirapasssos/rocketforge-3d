// Prepares desktop/app/: the single-file app with every library and font stored locally,
// so the desktop app (Electron) works without internet. Run by `npm run dist` in desktop/.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const out = resolve(root, 'desktop/app');
const CHROME_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

async function download(url, asText = false) {
  const res = await fetch(url, { headers: { 'user-agent': CHROME_UA } });
  if (!res.ok) throw new Error(`Download failed (${res.status}): ${url}`);
  return asText ? res.text() : Buffer.from(await res.arrayBuffer());
}

execFileSync(process.execPath, [resolve(root, 'scripts/build-single.mjs')], { stdio: 'inherit' });
let html = readFileSync(resolve(root, 'dist/rocketforge-3d.html'), 'utf8');

rmSync(out, { recursive: true, force: true });
mkdirSync(resolve(out, 'vendor/fonts'), { recursive: true });

// Scripts from CDNs
for (const m of [...html.matchAll(/<script src="(https:\/\/[^"]+)"><\/script>/g)]) {
  const url = m[1];
  const name = url.includes('cdn.tailwindcss.com') ? 'tailwindcss.js' : basename(new URL(url).pathname);
  try { writeFileSync(resolve(out, 'vendor', name), await download(url)); }
  catch (err) { if (process.env.RF_ALLOW_MISSING) { console.warn(err.message); continue; } throw err; }
  html = html.replace(m[0], `<script src="vendor/${name}"></script>`);
}

// Google Fonts: the CSS and every font file it points to
html = html.replace(/\s*<link rel="preconnect"[^>]*>/g, '');
for (const m of [...html.matchAll(/<link href="(https:\/\/fonts\.googleapis\.com\/[^"]+)" rel="stylesheet">/g)]) {
  let css = await download(m[1].replace(/&amp;/g, '&'), true);
  let i = 0;
  for (const f of [...new Set(css.match(/https:\/\/fonts\.gstatic\.com\/[^)]+/g) || [])]) {
    const name = `font-${i++}${f.match(/\.\w+$/)?.[0] || '.woff2'}`;
    writeFileSync(resolve(out, 'vendor/fonts', name), await download(f));
    css = css.split(f).join(`fonts/${name}`);
  }
  writeFileSync(resolve(out, 'vendor/fonts.css'), css);
  html = html.replace(m[0], '<link href="vendor/fonts.css" rel="stylesheet">');
}

if (!process.env.RF_ALLOW_MISSING && /(src|href)="https:\/\/(cdn|fonts)/.test(html)) throw new Error('A CDN link is still in the desktop page.');
html = html.replace('window.ROCKETFORGE_SINGLE_FILE = true;', 'window.ROCKETFORGE_SINGLE_FILE = true;\nwindow.ROCKETFORGE_DESKTOP = true;');
writeFileSync(resolve(out, 'index.html'), html);
cpSync(resolve(root, 'icons'), resolve(out, 'icons'), { recursive: true });
console.log('desktop/app ready.');
