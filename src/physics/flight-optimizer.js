/**
 * Range optimizer: tries launch angles (and, for bottle rockets, the amount of liquid) and applies
 * the longest flight. It never changes the size of the rocket and never raises the pressure of a
 * water rocket. For vinegar rockets, where the mixture makes the pressure, it stays at or below
 * SAFE_PSI (or the pressure the rocket already had, when that is higher).
 */
import { state } from '../core/state.js';
import { bakingSodaForPressure, bakingSodaForVinegar } from './propellant-chemistry.js';
import { runFlightSimulation } from './flight-simulation.js';

export const SAFE_PSI = 120;

/** Applies the best settings found. Returns { before, after, angle, liquidPct, vinegarML, bakingSodaG }. */
export function optimizeRange() {
  const { config } = state, { pet, env } = config;
  const mode = config.propulsionMode;
  const before = { ...runFlightSimulation().simSummary };
  const maxPsi = Math.max(SAFE_PSI, pet.pressurePSI);
  const current = { angle: env.elevationAngle, pct: null, ml: pet.vinegarML, soda: pet.bakingSodaG, water: pet.waterPct };
  let best = { ...current, range: before.range };

  const mix = (pct) => {
    if (mode === 'pet') { pet.waterPct = pct; return; }
    pet.vinegarML = Math.round(pet.volumeL * 10 * pct);
    pet.bakingSodaG = Math.floor(Math.min(bakingSodaForVinegar(pet), bakingSodaForPressure(pet, maxPsi)));
  };
  const attempt = (pct, angle) => {
    if (pct == null) Object.assign(pet, { vinegarML: current.ml, bakingSodaG: current.soda, waterPct: current.water });
    else mix(pct);
    const { range } = runFlightSimulation({ ...env, elevationAngle: angle }).simSummary;
    if (range > best.range + 1e-6) best = { angle, pct, ml: pet.vinegarML, soda: pet.bakingSodaG, water: pet.waterPct, range };
  };
  const steps = (from, to, by) => Array.from({ length: Math.floor((to - from) / by + 1e-9) + 1 }, (_, i) => from + i * by);

  // A coarse sweep, then a fine one around the best point.
  const pcts = mode === 'solid' ? [null] : [null, ...steps(15, 65, 5)];
  for (const p of pcts) for (const a of steps(28, 56, 4)) attempt(p, a);
  const { pct, angle } = best;
  const near = mode === 'solid' ? [null] : pct == null ? [null] : steps(Math.max(10, pct - 4), pct + 4, 1);
  for (const p of near) for (const a of steps(Math.max(15, angle - 3), Math.min(90, angle + 3), 1)) attempt(p, a);

  Object.assign(pet, { vinegarML: best.ml, bakingSodaG: best.soda, waterPct: best.water });
  env.elevationAngle = best.angle;
  const after = { ...runFlightSimulation().simSummary };
  return { before, after, angle: best.angle, liquidPct: Math.round(pet.waterPct), vinegarML: best.ml, bakingSodaG: best.soda };
}
