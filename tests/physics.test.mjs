// Physics regression tests.
// 1. Every scenario must match tests/fixtures/physics-golden.json (rebuild it with
//    `node tests/update-golden.mjs` only after a deliberate physics change).
// 2. Water and vinegar rockets must weigh and balance as in the original single-file app
//    (tests/fixtures/original-app.json). Their flights are not compared since version 2.4.1: the
//    original gave every bottle the same 65 ms gas pulse, whatever its volume. Since version 2.1 the drag follows OpenRocket's model
//    part by part (validated against OpenRocket's own examples in openrocket.test.mjs), which moves
//    these flights by a few percent. Since version 2.2 the water and vinegar examples use realistic
//    parts (thin PET, light fins, a skirt over the bottle neck), so this check flies the original
//    designs, kept in tests/fixtures/original-app-designs.json. Solid motor rockets use real ThrustCurve.org thrust curves,
//    so they are only checked for sane results.
// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { state, loadConfig } from '../src/core/state.js';
import { PRESETS } from '../src/data/presets.js';
import { runFlightSimulation } from '../src/physics/flight-simulation.js';
import { computePETThermodynamics } from '../src/physics/water-rocket.js';
import { computeVinegarChemistry, calculateMixture } from '../src/physics/propellant-chemistry.js';
import { gasExpansion, steamPressure } from '../src/physics/bottle-gas.js';
import { keepWithinLimit, overLimit } from '../src/physics/bottle-limits.js';
import { optimizeRange } from '../src/physics/flight-optimizer.js';
import { computeRocketPhysics } from '../src/physics/rocket-physics.js';
import { SCENARIOS } from './scenarios.mjs';
import { runScenario } from './run-scenario.mjs';

const read = (f) => JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url), 'utf8'));
const golden = read('physics-golden.json');
const original = read('original-app.json');
const originalDesigns = read('original-app-designs.json');

for (const s of SCENARIOS) {
  test(`physics matches the golden results: ${s.name}`, () => {
    assert.deepEqual(runScenario(s), golden[s.name]);
  });
}

const near = (a, b, tol) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

for (const id of ['coca_vinegar', 'coca_water', 'pet_600', 'mobfog']) {
  test(`${id} weighs and balances like the original app`, () => {
    const now = runScenario(SCENARIOS.find(s => s.name === `${id} default`), originalDesigns);
    const before = original[`${id} default`];
    assert.ok(near(now.aero.totalMassWet, before.aero.totalMassWet, 0.02));
    assert.ok(Math.abs(now.aero.stabilityWet - before.aero.stabilityWet) < 0.15, `stability ${now.aero.stabilityWet} vs ${before.aero.stabilityWet}`);
  });
}

test('the gas left in the bottle pushes as much as its own mass and energy allow', () => {
  const blow = (mode, volumeL, nozzleMm) => {
    loadConfig(PRESETS.coca_water);
    state.config.propulsionMode = mode;
    Object.assign(state.config.pet, { volumeL, nozzleMm, waterPct: 30, pressurePSI: 150 });
    const tb = computePETThermodynamics().table.filter(p => p.waterMassKg === 0);
    const time = tb.at(-1).t - tb[0].t, mass = tb[0].gasMassKg - tb.at(-2).gasMassKg;
    const impulse = tb.slice(1).reduce((s, p, i) => s + (p.thrust + tb[i].thrust) / 2 * (p.t - tb[i].t), 0);
    return { time, mass, impulse };
  };
  for (const [mode, gamma, R] of [['pet', 1.4, 287.05], ['vinegar', 1.29, 188.9]]) {
    const small = blow(mode, 2, 21.5), big = blow(mode, 8, 21.5), wide = blow(mode, 2, 40);
    assert.ok(near(big.impulse, 4 * small.impulse, 0.05), 'four times the gas, four times the impulse');
    assert.ok(near(wide.impulse, small.impulse, 0.08), 'a wider neck empties the bottle sooner, not harder');
    assert.ok(near(small.time / wide.time, (40 / 21.5) ** 2, 0.1));
    const limit = Math.sqrt(2 * gamma * R / (gamma - 1) * 298.15);
    for (const b of [small, big]) assert.ok(b.impulse < b.mass * limit && b.impulse > b.mass * limit * 0.35, `${mode}: ${b.impulse / b.mass} m/s, limit ${limit}`);
  }
});

test('4 % vinegar gives the pressures measured in PET bottles', () => {
  loadConfig(PRESETS.coca_vinegar);
  const { pet } = state.config;
  for (const V of [0.75, 0.8, 0.85]) {
    Object.assign(pet, { volumeL: 2.105, vinegarAcidity: 4, vinegarML: V * 1000, bakingSodaG: 500 });
    const measured = 235.5 * V / (2.3 - V);
    assert.ok(near(computeVinegarChemistry().psi, measured, 0.03), `${V} L: ${computeVinegarChemistry().psi} PSI, measured ${measured}`);
  }
});

test('the drag of the whole rocket can be set, as an OpenRocket stage override', () => {
  loadConfig(PRESETS.coca_water);
  const own = runFlightSimulation().simSummary.range;
  state.config.stages = [{ name: '', separationEvent: 'ejection', separationDelay: 0, overrideCd: 0.12, overrideSubcomponentsCd: true }];
  const slick = runFlightSimulation().simSummary.range;
  assert.ok(Math.abs(state.aeroMetrics.cdBase - 0.12) < 1e-9, `${state.aeroMetrics.cdBase}`);
  assert.ok(slick > own * 1.1, `${slick} against ${own}`);
  // Without "parts inside", the value adds to the drag of the parts, as OpenRocket does.
  state.config.stages[0].overrideSubcomponentsCd = false;
  assert.ok(runFlightSimulation().simSummary.range < own);
});

test('one returnable 2 L bottle passes 500 m within the rules: 4 % vinegar, 200 PSI and a tail wind', () => {
  const fly = (edit) => { loadConfig(PRESETS.single); edit(state.config); return runFlightSimulation().simSummary.range; };
  const full = fly(() => {});
  assert.ok(full > 500 && full < 510, `${full}`);
  const { pet } = state.config;
  assert.ok(pet.pressurePSI <= 200 && pet.vinegarAcidity === 4 && pet.returnable, JSON.stringify(pet));
  assert.ok(fly(c => { c.env.windSpeed = 0; }) < 440);
  assert.ok(fly(c => { c.finish = 'regular'; }) < 460);
  assert.ok(fly(c => { c.pet.liquidTempC = 25; }) < 480);
  // An ordinary bottle stops at 100 PSI.
  assert.ok(fly(c => { c.pet.returnable = false; keepWithinLimit(c.pet, 'vinegar'); }) < 330);
  assert.ok(state.config.pet.pressurePSI <= 100, `${state.config.pet.pressurePSI}`);
});

test('the 1.5 L returnable bottle: real size and weight, about 450 m at its best', () => {
  loadConfig(PRESETS.single15);
  const { range } = runFlightSimulation().simSummary, { pet } = state.config;
  assert.ok(range > 440 && range < 460, `${range}`);
  assert.ok(pet.volumeL === 1.5 && pet.dryMassG === 107 && pet.pressurePSI <= 200 && pet.vinegarAcidity === 4, JSON.stringify(pet));
});

test('the rocket measured on the record video flies as far as its first launch did (307 m)', () => {
  loadConfig(PRESETS.photo);
  const { range, flightTime } = runFlightSimulation().simSummary;
  assert.ok(Math.abs(range - 307) < 20, `${range}`);
  assert.ok(flightTime > 8 && flightTime < 11, `${flightTime}`);
});

test('no control or calculation takes a bottle past its pressure', () => {
  for (const id of Object.keys(PRESETS)) {
    loadConfig(PRESETS[id]); computeRocketPhysics();
    assert.ok(!overLimit(state.config.pet), `${id}: ${state.config.pet.pressurePSI} PSI`);
  }
  for (const returnable of [false, true]) for (const liquidTempC of [10, 25, 60]) {
    const limit = returnable ? 200 : 100;
    const water = { pressurePSI: 250, returnable };
    assert.ok(keepWithinLimit(water, 'pet') && water.pressurePSI === limit);
    loadConfig(PRESETS.coca_vinegar);
    const { pet } = state.config;
    Object.assign(pet, { returnable, liquidTempC, vinegarAcidity: 8, bakingSodaG: 200 });
    assert.ok(keepWithinLimit(pet, 'vinegar'));
    assert.ok(Math.abs(computeVinegarChemistry().psi - limit) < 2.5, `${computeVinegarChemistry().psi}`);
    assert.ok(!keepWithinLimit(pet, 'vinegar'), 'a second look changes nothing');
    assert.ok(calculateMixture(limit).psi <= limit);
    optimizeRange();
    assert.ok(state.config.pet.pressurePSI <= limit, `optimizer: ${state.config.pet.pressurePSI}`);
  }
});

test('the gas in the bottle expands between a dry adiabat and an isotherm, closer to the isotherm when warm', () => {
  const fall = (T0) => {
    const V0 = 1e-3, P0 = 1.48e6, at = gasExpansion({ V0, Vmax: 2 * V0, P0, T0, gamma: 1.29 });
    const { P, T } = at(2 * V0);
    assert.ok(Math.abs(at(V0).P - P0) < 1 && T < T0);
    return Math.log(P0 / P) / Math.log(2); // the exponent of an equivalent P·V^n
  };
  const cold = fall(278), warm = fall(333);
  assert.ok(cold > 1.26 && cold < 1.29, `${cold}`);
  assert.ok(warm > 1.05 && warm < cold - 0.05, `${warm}`);
  // Saturated steam at 25 and 60 °C: 3.17 and 19.9 kPa.
  assert.ok(Math.abs(steamPressure(298.15) - 3169) < 30 && Math.abs(steamPressure(333.15) - 19930) < 250);
});

test('a launch tube saves liquid at the start and never works like free thrust', () => {
  const fly = (cm, vacuum = false) => {
    loadConfig(PRESETS.coca_water);
    state.config.pet.launchTubeCm = cm; state.config.env.vacuum = vacuum;
    const { simSummary } = runFlightSimulation();
    return { ...simSummary, table: computePETThermodynamics().table };
  };
  const none = fly(0), tube = fly(25);
  assert.ok(tube.range > none.range * 1.02 && tube.range < none.range * 1.2, `${none.range} -> ${tube.range}`);
  assert.ok(tube.table[0].thrust < none.table[0].thrust, 'pressure on the tube alone pushes less than the jet');
  const { pet } = state.config, P0 = 101325 + pet.pressurePSI * 6894.757, Vg = pet.volumeL / 1000 * (1 - pet.waterPct / 100);
  const work = P0 * Vg / 0.4 * (1 - (101325 / P0) ** (0.4 / 1.4));
  assert.ok(0.5 * state.aeroMetrics.totalMassDry / 1000 * tube.maxVel ** 2 < work, 'no more energy than the gas had');
});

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

test('water and vinegar examples have realistic masses and are stable with a small nose weight', () => {
  // MOBFOG guide: about 50 g of nose weight; 2 L bottle rockets weigh roughly 100 to 300 g empty
  for (const id of ['coca_vinegar', 'coca_water', 'mobfog']) {
    loadConfig(PRESETS[id]);
    const a = computeRocketPhysics();
    assert.ok(a.totalMassDry > 100 && a.totalMassDry < 300, `${id} empty mass ${a.totalMassDry}`);
    assert.ok(PRESETS[id].components[0].ballast <= 60, `${id} nose weight`);
    assert.ok(a.stabilityDry >= 1 && a.stabilityDry <= 2.5, `${id} stability ${a.stabilityDry}`);
  }
});
