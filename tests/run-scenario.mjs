// Runs one physics scenario and returns its digest.
import { state, loadConfig } from '../src/core/state.js';
import { PRESETS } from '../src/data/presets.js';
import { runFlightSimulation } from '../src/physics/flight-simulation.js';
import { digest } from './scenarios.mjs';

export function runScenario(s) {
  const cfg = JSON.parse(JSON.stringify(PRESETS[s.preset]));
  s.change(cfg);
  loadConfig(cfg);
  const sim = runFlightSimulation();
  return JSON.parse(JSON.stringify(digest(state.aeroMetrics, sim)));
}
