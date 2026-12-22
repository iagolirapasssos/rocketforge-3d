/**
 * Thermodynamics of PET bottle rockets (water + compressed air, or CO2 from vinegar).
 */
import { state } from '../core/state.js';

export function computePETThermodynamics() {
  const pet = state.config.pet;
  const isCO2 = state.config.propulsionMode === 'vinegar';
  const V_total = pet.volumeL / 1000;
  const V_water0 = V_total * (pet.waterPct / 100);
  const V_air0 = Math.max(1e-5, V_total - V_water0);
  const P_atm = 101325;
  const P0 = P_atm + pet.pressurePSI * 6894.757;
  const gamma = isCO2 ? 1.29 : 1.40;
  const rho_w = isCO2 ? 1020 : 1000;
  const Cd_nozzle = 0.94;
  const A_nozzle = Math.PI * Math.pow((pet.nozzleMm / 1000) / 2, 2);

  const dt = 0.001;
  let t = 0, V_w = V_water0;
  const table = [];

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

  // Phase 2: sonic pulse of the remaining compressed gas
  const P_rem = Math.max(P_atm, P0 * Math.pow(V_air0 / V_total, gamma));
  const dP_air0 = P_rem - P_atm;
  const pulseDur = dP_air0 > 5000 ? 0.065 : 0;
  for (let ta = 0; ta < pulseDur; ta += dt) {
    const decay = Math.exp(-ta / 0.022);
    const thrust = 1.35 * A_nozzle * dP_air0 * decay;
    table.push({ t: t + ta, thrust, waterFrac: 0, waterMassKg: 0 });
  }
  const burnTime = t + pulseDur;
  table.push({ t: burnTime, thrust: 0, waterFrac: 0, waterMassKg: 0 });
  return { table, burnTime, peakThrust: Math.max(0, ...table.map(p => p.thrust)) };
}

export function samplePETAt(petThermo, t) {
  const tbl = petThermo.table;
  if (!tbl.length || t <= 0) return tbl[0] || { thrust: 0, waterFrac: 1, waterMassKg: 0 };
  if (t >= petThermo.burnTime) return { thrust: 0, waterFrac: 0, waterMassKg: 0 };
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
    waterMassKg: a.waterMassKg + f * (b.waterMassKg - a.waterMassKg)
  };
}
