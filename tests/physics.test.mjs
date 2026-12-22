// Testes de regressão da física: compara a versão modular com resultados "golden"
// gerados a partir do index.html original (antes da divisão em módulos).
// Rode com: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { state } from '../src/core/state.js';
import { PRESETS } from '../src/data/presets.js';
import { runFlightSimulation } from '../src/physics/flight-simulation.js';
import { SCENARIOS, applyPatch, digest } from './scenarios.mjs';

const golden = JSON.parse(readFileSync(new URL('./fixtures/physics-golden.json', import.meta.url), 'utf8'));

for (const s of SCENARIOS) {
  test(`física igual ao original: ${s.name}`, () => {
    state.config = applyPatch(JSON.parse(JSON.stringify(PRESETS[s.preset])), s.patch);
    const sim = runFlightSimulation();
    const got = JSON.parse(JSON.stringify(digest(state.aeroMetrics, sim)));
    assert.deepEqual(got, golden[s.name]);
  });
}

test('todos os foguetes prontos voam e pousam (apogeu > 0, tempo de voo finito)', () => {
  for (const id of Object.keys(PRESETS)) {
    state.config = JSON.parse(JSON.stringify(PRESETS[id]));
    const { simSummary } = runFlightSimulation();
    assert.ok(simSummary.apogeeAlt > 0 && Number.isFinite(simSummary.flightTime), id);
  }
});
