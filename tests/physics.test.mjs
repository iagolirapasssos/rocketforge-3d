// Physics regression tests.
// 1. Every scenario must match tests/fixtures/physics-golden.json (rebuild it with
//    `node tests/update-golden.mjs` only after a deliberate physics change).
// 2. Water and vinegar rockets must stay close to the original single-file app
//    (tests/fixtures/original-app.json). Since version 2.1 the drag follows OpenRocket's model
//    part by part (validated against OpenRocket's own examples in openrocket.test.mjs), which moves
//    these flights by a few percent. Solid motor rockets use real ThrustCurve.org thrust curves,
//    so they are only checked for sane results.
// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { state, loadConfig } from '../src/core/state.js';
import { PRESETS } from '../src/data/presets.js';
import { runFlightSimulation } from '../src/physics/flight-simulation.js';
import { SCENARIOS } from './scenarios.mjs';
import { runScenario } from './run-scenario.mjs';

const read = (f) => JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url), 'utf8'));
const golden = read('physics-golden.json');
const original = read('original-app.json');

for (const s of SCENARIOS) {
  test(`physics matches the golden results: ${s.name}`, () => {
    assert.deepEqual(runScenario(s), golden[s.name]);
  });
}

const near = (a, b, tol) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

for (const id of ['coca_vinegar', 'coca_water', 'pet_600', 'mobfog']) {
  test(`${id} flies like the original app (within 6%)`, () => {
    const now = runScenario(SCENARIOS.find(s => s.name === `${id} default`));
    const before = original[`${id} default`];
    for (const k of ['apogeeAlt', 'maxVel', 'flightTime']) {
      assert.ok(near(now.summary[k], before.summary[k], 0.06), `${k}: ${now.summary[k]} vs ${before.summary[k]}`);
    }
    assert.ok(near(now.aero.totalMassWet, before.aero.totalMassWet, 0.02));
    assert.ok(Math.abs(now.aero.stabilityWet - before.aero.stabilityWet) < 0.15, `stability ${now.aero.stabilityWet} vs ${before.aero.stabilityWet}`);
  });
}

test('every example rocket flies and lands', () => {
  for (const id of Object.keys(PRESETS)) {
    loadConfig(PRESETS[id]);
    const { simSummary } = runFlightSimulation();
    assert.ok(simSummary.apogeeAlt > 5, `${id} apogee ${simSummary.apogeeAlt}`);
    assert.ok(Number.isFinite(simSummary.flightTime) && simSummary.flightTime < 180, `${id} flight time`);
    assert.ok(state.aeroMetrics.totalMassWet > state.aeroMetrics.totalMassDry, `${id} burns propellant`);
  }
});

test('a stronger motor flies higher', () => {
  const apogee = (motorId) => {
    const cfg = JSON.parse(JSON.stringify(PRESETS.intermediario));
    cfg.motor.id = motorId;
    cfg.motor.delay = 'P';
    loadConfig(cfg);
    return runFlightSimulation().simSummary.apogeeAlt;
  };
  const a = apogee('Estes A8'), b = apogee('Estes B6'), c = apogee('Estes C6');
  assert.ok(a < b && b < c, `A8 ${a}, B6 ${b}, C6 ${c}`);
});
