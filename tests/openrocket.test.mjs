// OpenRocket (.ork) export and import round trip.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { PRESETS } from '../src/data/presets.js';
import { buildOrkXml, parseOrkXml } from '../src/io/openrocket.js';
import { layoutRocket, walkComponents } from '../src/core/components.js';

globalThis.DOMParser = new JSDOM('').window.DOMParser;

// A disabled parachute is left out of the export (OpenRocket has no on/off switch for it).
const types = (cfg) => { const t = []; walkComponents(cfg, c => { if (c.enabled !== false) t.push(c.type); }); return t.sort().join(','); };

for (const id of ['intermediario', 'potencia', 'mobfog']) {
  test(`${id} survives an OpenRocket export and import`, () => {
    const cfg = JSON.parse(JSON.stringify(PRESETS[id]));
    const back = parseOrkXml(buildOrkXml(cfg), cfg);
    assert.equal(back.components.filter(c => c.type !== 'nosecone').length, cfg.components.filter(c => c.type !== 'nosecone').length);
    assert.equal(types(back), types(cfg));
    const a = layoutRocket(cfg), b = layoutRocket(back);
    assert.ok(Math.abs(a.totalLength - b.totalLength) < 0.05, `${a.totalLength} vs ${b.totalLength}`);
    assert.ok(Math.abs(a.maxDiameter - b.maxDiameter) < 0.05);
    if (cfg.propulsionMode === 'solid') assert.equal(back.motor.id, cfg.motor.id);
  });
}

test('a file that is not OpenRocket is rejected', () => {
  assert.throws(() => parseOrkXml('<html></html>', PRESETS.intermediario));
});
