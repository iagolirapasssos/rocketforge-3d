// Copies the version from package.json into every file that carries it, then rebuilds sw.js.
// Runs automatically from `npm version <patch|minor|major>` (see the "version" script).
// Run by hand with: npm run version:stamp
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildServiceWorker } from './build-sw.mjs';

const root = resolve(import.meta.dirname, '..');
const file = (p) => resolve(root, p);
const { version } = JSON.parse(readFileSync(file('package.json'), 'utf8'));
if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version)) throw new Error(`Invalid version in package.json: ${version}`);

function rewrite(path, pattern, replacement) {
  const before = readFileSync(file(path), 'utf8');
  if (!pattern.test(before)) throw new Error(`Version marker not found in ${path}`);
  writeFileSync(file(path), before.replace(pattern, replacement));
}

rewrite('src/version.js', /APP_VERSION = '[^']*'/, `APP_VERSION = '${version}'`);
rewrite('index.html', /\?v=[\w.-]+/g, `?v=${version}`);
rewrite('manifest.webmanifest', /"version": "[^"]*"/, `"version": "${version}"`);
const desktop = JSON.parse(readFileSync(file('desktop/package.json'), 'utf8'));
desktop.version = version;
writeFileSync(file('desktop/package.json'), JSON.stringify(desktop, null, 2) + '\n');
buildServiceWorker(version);
console.log(`Version ${version} stamped into src/version.js, index.html, manifest.webmanifest, desktop/package.json and sw.js.`);
