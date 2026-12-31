/**
 * The gas that pushes a bottle rocket: how its pressure falls while it expands over the liquid.
 *
 * The gas sits on the liquid, so it is always full of steam. As it expands and cools, part of the steam
 * turns into fog and gives its heat back (a "moist adiabat": C. J. Gommes, Am. J. Phys. 78, 236, 2010).
 * With cold water that changes little; with warm vinegar the pressure falls clearly more slowly.
 */
const R = 8.314462;           // J/(mol K)
const LATENT = 43000;         // J/mol, heat of vaporization of water between 10 and 70 °C

export const DEFAULT_LIQUID_C = 25;

/** Temperature of the water or vinegar, °C. */
export const liquidTempC = (pet) => (Number.isFinite(pet.liquidTempC) ? pet.liquidTempC : DEFAULT_LIQUID_C);

/** Pressure of saturated steam (Pa) at T kelvin: the Magnus formula, over water. */
export function steamPressure(T) {
  const c = T - 273.15;
  return 610.94 * Math.exp((17.625 * c) / (c + 243.04));
}

/**
 * Expansion from volume V0 (m³) at P0 (Pa, absolute) and T0 (K) up to Vmax.
 * `gamma` is the heat capacity ratio of the dry gas. Returns at(V) => { P, T }.
 */
export function gasExpansion({ V0, Vmax, P0, T0, gamma }) {
  const steps = 160, h = Math.max(0, Vmax - V0) / steps;
  const n = Math.max(1e-9, ((P0 - steamPressure(T0)) * V0) / (R * T0));
  const cv = R / (gamma - 1);
  const steam = (T, V) => (steamPressure(T) * V) / (R * T);
  const pressure = (T, V) => (n * R * T) / V + steamPressure(T);
  // Energy balance of one bit of expansion: n·cv·dT = -P·dV - L·d(steam).
  const slope = (V, T) => {
    const dT = 0.01, dV = V * 1e-5;
    const byT = (steam(T + dT, V) - steam(T, V)) / dT, byV = (steam(T, V + dV) - steam(T, V)) / dV;
    return -(pressure(T, V) + LATENT * byV) / (n * cv + LATENT * byT);
  };
  const T = [T0];
  for (let i = 0; i < steps; i++) {
    const V = V0 + i * h, k1 = slope(V, T[i]), k2 = slope(V + h / 2, T[i] + (k1 * h) / 2);
    T.push(T[i] + k2 * h);
  }
  return (V) => {
    const x = h > 0 ? Math.min(steps, Math.max(0, (V - V0) / h)) : 0, i = Math.min(steps - 1, Math.floor(x));
    const Tv = T[i] + (x - i) * (T[i + 1] - T[i]);
    return { P: pressure(Tv, Math.max(V, V0)), T: Tv };
  };
}


