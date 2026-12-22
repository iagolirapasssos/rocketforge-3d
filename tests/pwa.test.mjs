// Installable app (PWA) and version tag: everything must carry the same version,
// and sw.js must be up to date with the files in the repository.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { APP_VERSION } from '../src/version.js';
import { renderServiceWorker, localAssets } from '../scripts/build-sw.mjs';

const root = new URL('..', import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), 'utf8');
const pkg = JSON.parse(read('package.json'));
const manifest = JSON.parse(read('manifest.webmanifest'));

test('package.json, src/version.js, manifest and index.html carry the same version', () => {
  assert.equal(APP_VERSION, pkg.version);
  assert.equal(manifest.version, pkg.version);
  const tags = [...read('index.html').matchAll(/\?v=([\w.-]+)/g)].map(m => m[1]);
  assert.ok(tags.length >= 5);
  assert.ok(tags.every(v => v === pkg.version), tags.join(' '));
});

test('a release tag matches the version (GITHUB_REF_NAME=vX.Y.Z)', () => {
  const ref = process.env.GITHUB_REF_TYPE === 'tag' ? process.env.GITHUB_REF_NAME : null;
  if (ref) assert.equal(ref, `v${pkg.version}`);
});

test('sw.js is up to date (run npm run version:stamp after adding or removing files)', () => {
  assert.equal(read('sw.js'), renderServiceWorker(pkg.version));
});

test('every file the service worker caches exists', () => {
  for (const f of localAssets()) if (f !== './') assert.ok(existsSync(join(root, f)), f);
});

test('the manifest makes the app installable', () => {
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.start_url && manifest.name && manifest.short_name);
  const sizes = manifest.icons.map(i => i.sizes);
  assert.ok(sizes.includes('192x192') && sizes.includes('512x512'));
  assert.ok(manifest.icons.some(i => i.purpose === 'maskable'));
  for (const icon of manifest.icons) assert.ok(existsSync(join(root, icon.src)), icon.src);
  assert.match(read('index.html'), /<link rel="manifest"/);
});

test('the desktop app has the same version and builds the files the download window links to', async () => {
  const desktop = JSON.parse(read('desktop/package.json'));
  assert.equal(desktop.version, pkg.version);
  const { DESKTOP_DOWNLOADS } = await import('../src/ui/downloads.js');
  const names = DESKTOP_DOWNLOADS.flatMap(d => d.files.map(f => f.file)).sort();
  const b = desktop.build;
  const built = [
    b.nsis.artifactName, b.portable.artifactName, b.mac.artifactName,
    b.linux.artifactName.replace('${ext}', 'AppImage'), b.linux.artifactName.replace('${ext}', 'deb'),
  ].map(n => n.replace('${ext}', n.includes('macOS') ? 'dmg' : 'exe')).sort();
  assert.deepEqual(names, built);
});
