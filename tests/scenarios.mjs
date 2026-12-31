// Physics test scenarios. Each one starts from an example rocket and changes a few settings.
// Used by physics.test.mjs and by tests/update-golden.mjs (which writes the expected results).
import { getNoseCone, getRecovery } from '../src/core/components.js';

export const PRESET_IDS = ['coca_vinegar', 'coca_water', 'pet_600', 'single', 'single15', 'photo', 'mobfog', 'intermediario', 'potencia'];

export const SCENARIOS = [];
for (const id of PRESET_IDS) {
  SCENARIOS.push({ name: `${id} default`, preset: id, change: () => {} });
  SCENARIOS.push({ name: `${id} 45 deg vacuum`, preset: id, change: (cfg) => Object.assign(cfg.env, { elevationAngle: 45, vacuum: true }) });
  SCENARIOS.push({
    name: `${id} wind 6 m/s no parachute`, preset: id,
    change: (cfg) => { cfg.env.windSpeed = 6; const chute = getRecovery(cfg); if (chute) chute.enabled = false; },
  });
  SCENARIOS.push({ name: `${id} nose weight 60 g`, preset: id, change: (cfg) => { getNoseCone(cfg).ballast = 60; } });
}

/** Reduces a result to something small and stable to store as the expected value. */
export function digest(aero, sim) {
  const round = (x) => (typeof x === 'number' ? Number(x.toPrecision(10)) : x);
  const pick = (o, keys) => Object.fromEntries(keys.map(k => [k, round(o[k])]));
  const aeroKeys = Object.keys(aero).filter(k => typeof aero[k] === 'number').sort();
  const step = Math.max(1, Math.floor(sim.simData.length / 40));
  return {
    aero: pick(aero, aeroKeys),
    summary: Object.fromEntries(Object.entries(sim.simSummary).map(([k, v]) => [k, round(v)])),
    events: Object.fromEntries(Object.entries(sim.simEvents).map(([k, v]) => [k, round(v)])),
    samples: sim.simData.length,
    track: sim.simData.filter((_, i) => i % step === 0).map(d => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, round(v)]))),
  };
}
