/**
 * Thermodynamics of PET bottle rockets (water + compressed air, or CO2 from vinegar).
 */
import { state } from '../core/state.js';

/** Outside diameter of the launch tube, mm: the 20 mm PVC pipe of the usual launch bases. */
const TUBE_MM = 20;

export function computePETThermodynamics() {
  const pet = state.config.pet;
  const isCO2 = state.config.propulsionMode === 'vinegar';
  const V_total = pet.volumeL / 1000;
  const V_water0 = V_total * (pet.waterPct / 100);
  // A launch tube fills the neck and part of the bottle until the rocket has slid off it.
  const tubeMm = Math.min(TUBE_MM, pet.nozzleMm - 0.5);
  const tubeLen = tubeMm > 3 ? Math.max(0, pet.launchTubeCm || 0) / 100 : 0;
  const A_tube = Math.PI * Math.pow((tubeMm / 1000) / 2, 2);
  const V_air0 = Math.max(1e-5, V_total - V_water0 - A_tube * tubeLen);
  const P_atm = 101325;
  const P0 = P_atm + pet.pressurePSI * 6894.757;
  const gamma = isCO2 ? 1.29 : 1.40;
  const rho_w = isCO2 ? 1020 : 1000;
  const Cd_nozzle = 0.94;
  const A_nozzle = Math.PI * Math.pow((pet.nozzleMm / 1000) / 2, 2);

  const dt = 0.001;
  let t = 0, V_w = V_water0;
  const table = [];

  // Phase 0: launch tube. The gas pushes the rocket off the tube and only the gap around it leaks liquid.
  if (tubeLen > 0) {
    const gap = Cd_nozzle * (A_nozzle - A_tube), dry = (state.aeroMetrics?.totalMassDry || 200) / 1000;
    const slope = 9.80665 * Math.sin(((state.config.env?.elevationAngle ?? 45) * Math.PI) / 180), step = 1e-4;
    let s = 0, v = 0;
    for (let i = 0; s < tubeLen && t < 1; i++) {
      const P = P0 * Math.pow(V_air0 / (V_total - V_w - A_tube * (tubeLen - s)), gamma), dP = P - P_atm;
      if (dP <= 10) break;
      const thrust = dP * (A_tube + (V_w > 0 ? 2 * gap : 0));
      if (i % 10 === 0) table.push({ t, thrust, waterFrac: V_w / Math.max(1e-6, V_water0), waterMassKg: V_w * rho_w });
      v += (thrust / (dry + V_w * rho_w) - slope) * step;
      if (v <= 0) break;
      s += v * step; t += step;
      V_w = Math.max(0, V_w - gap * Math.sqrt((2 * dP) / rho_w) * step);
    }
  }

  // Phase 1: liquid jet (adiabatic expansion + Bernoulli)
  while (V_w > 1e-7 && t < 3.0) {
    const V_air = V_total - V_w;
    const P = P0 * Math.pow(V_air0 / V_air, gamma);
    const dP = Math.max(0, P - P_atm);
    if (dP <= 10) break;

    const v_exit = Cd_nozzle * Math.sqrt((2 * dP) / rho_w);
    const mdot = rho_w * A_nozzle * v_exit;
    const thrust = 2 * Cd_nozzle * A_nozzle * dP;
    table.push({ t, thrust, waterFrac: V_w / Math.max(1e-6, V_water0), waterMassKg: V_w * rho_w });
    V_w = Math.max(0, V_w - (mdot / rho_w) * dt);
    t += dt;
  }

  // Phase 2: the compressed gas left in the bottle blows out through the neck. Isentropic blowdown,
  // choked while the pressure is high and subsonic after that, so it depends on the volume and the neck.
  const Rgas = isCO2 ? 188.9 : 287.05, T0 = 298.15;
  const gasMass = P0 * V_air0 / (Rgas * T0);
  for (const p of table) p.gasMassKg = gasMass;
  const P_rem = Math.max(P_atm, P0 * Math.pow(V_air0 / Math.max(V_air0, V_total - V_w), gamma));
  let pulseDur = 0;
  if (V_w <= 1e-6 && P_rem - P_atm > 5000) {
    const T_rem = T0 * Math.pow(P_rem / P0, (gamma - 1) / gamma), choked = Math.pow(2 / (gamma + 1), gamma / (gamma - 1));
    const step = 1e-4;
    let mass = gasMass;
    for (let i = 0; i < 20000; i++) {
      const P = P_rem * Math.pow(mass / gasMass, gamma), T = T_rem * Math.pow(mass / gasMass, gamma - 1);
      if (P <= P_atm * 1.01) break;
      const Pe = Math.max(P_atm, P * choked), Te = T * Math.pow(Pe / P, (gamma - 1) / gamma);
      const ve = Math.sqrt(2 * gamma * Rgas / (gamma - 1) * (T - Te));
      const mdot = Cd_nozzle * A_nozzle * Pe / (Rgas * Te) * ve;
      const thrust = mdot * ve + Cd_nozzle * (Pe - P_atm) * A_nozzle;
      if (i % 10 === 0) table.push({ t: t + i * step, thrust, waterFrac: 0, waterMassKg: 0, gasMassKg: mass });
      mass -= mdot * step;
      pulseDur = (i + 1) * step;
    }
  }
  const burnTime = t + pulseDur;
  table.push({ t: burnTime, thrust: 0, waterFrac: 0, waterMassKg: 0, gasMassKg: 0 });
  return { table, burnTime, peakThrust: Math.max(0, ...table.map(p => p.thrust)) };
}

export function samplePETAt(petThermo, t) {
  const tbl = petThermo.table;
  if (!tbl.length || t <= 0) return tbl[0] || { thrust: 0, waterFrac: 1, waterMassKg: 0 };
  if (t >= petThermo.burnTime) return { thrust: 0, waterFrac: 0, waterMassKg: 0, gasMassKg: 0 };
  let lo = 0, hi = tbl.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (tbl[mid].t <= t) lo = mid; else hi = mid;
  }
  const a = tbl[lo], b = tbl[hi];
  const f = (t - a.t) / Math.max(1e-6, b.t - a.t);
  return {
    thrust: a.thrust + f * (b.thrust - a.thrust),
    waterFrac: a.waterFrac + f * (b.waterFrac - a.waterFrac),
    waterMassKg: a.waterMassKg + f * (b.waterMassKg - a.waterMassKg),
    gasMassKg: (a.gasMassKg || 0) + f * ((b.gasMassKg || 0) - (a.gasMassKg || 0))
  };
}
