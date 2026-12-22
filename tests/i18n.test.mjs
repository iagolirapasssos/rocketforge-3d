// Every language has the same keys and placeholders, and every key the app uses exists.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { LOCALES } from '../src/i18n/index.js';

const root = new URL('..', import.meta.url).pathname;
const en = LOCALES.en;
const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');

for (const [lang, strings] of Object.entries(LOCALES)) {
  test(`${lang} has the same keys and placeholders as English`, () => {
    assert.deepEqual(Object.keys(strings).sort(), Object.keys(en).sort());
    for (const k of Object.keys(en)) {
      assert.equal(placeholders(strings[k]), placeholders(en[k]), `${lang} ${k}`);
      assert.ok(strings[k].trim().length > 0, `${lang} ${k} is empty`);
    }
  });
}

test('every translation key used in index.html and src/ exists', () => {
  const used = new Set();
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  for (const m of html.matchAll(/data-i18n(?:-title|-placeholder|-aria-label)?="([^"]+)"/g)) used.add(m[1]);
  const namespaces = [...new Set(Object.keys(en).map(k => k.split('.')[0]))].join('|');
  const re = new RegExp(`['"\`]((?:${namespaces})\\.[A-Za-z0-9_]+)['"\`]`, 'g');
  (function walk(d) {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) { if (!p.endsWith('locales') && !p.endsWith('motors')) walk(p); }
      else if (p.endsWith('.js')) for (const m of readFileSync(p, 'utf8').matchAll(re)) used.add(m[1]);
    }
  })(join(root, 'src'));
  const missing = [...used].filter(k => !(k in en));
  assert.deepEqual(missing, []);
});
