/**
 * Chemistry of the vinegar + baking soda propellant (CO2 rockets):
 * ideal gas law plus CO2 dissolved in the liquid (Henry's law).
 */
import { state } from '../core/state.js';

/** Pressure (PSI) produced by the vinegar + baking soda reaction in the PET bottle. */
export function computeVinegarChemistry() {
  const pet = state.config.pet;
  const Vtot = pet.volumeL;
  const Vliq = Math.min(Vtot * 0.85, Math.max(0.1, pet.vinegarML / 1000));
  const Vgas = Math.max(0.12, Vtot - Vliq);
  const nAcid = (Vliq * 1000 * (pet.vinegarAcidity / 100)) / 60.052;
  const nBicarb = pet.bakingSodaG / 84.007;
  const nCO2 = Math.min(nAcid, nBicarb);
  // Ideal gas law + Henry's law (CO2 dissolved in water at 25 °C, kH ~ 0.034 mol/(L·atm))
  const R = 0.082057, T = 298.15;
  const P_atm = (nCO2 + (1.0 * Vgas) / (R * T)) / (Vgas / (R * T) + 0.034 * Vliq);
  const psi = Math.min(250, Math.max(0, (P_atm - 1.0) * 14.696));
  return { psi, waterPct: (Vliq / Vtot) * 100, nCO2, Vliq };
}

/** Baking soda (g) that uses up all the acid of the vinegar in the bottle; more than this does nothing. */
export function bakingSodaForVinegar(pet) {
  const Vliq = Math.min(pet.volumeL * 0.85, Math.max(0.1, pet.vinegarML / 1000));
  return (Vliq * 1000 * (pet.vinegarAcidity / 100)) / 60.052 * 84.007;
}

/** Baking soda (g) that gives this pressure with the vinegar in the bottle, if there is acid for it. */
export function bakingSodaForPressure(pet, psi) {
  const Vliq = Math.min(pet.volumeL * 0.85, Math.max(0.1, pet.vinegarML / 1000));
  const Vgas = Math.max(0.12, pet.volumeL - Vliq);
  const RT = 0.082057 * 298.15, atm = 1 + psi / 14.696;
  return Math.max(0, atm * (Vgas / RT + 0.034 * Vliq) - Vgas / RT) * 84.007;
}

/**
 * Sets the vinegar volume and baking soda mass that give about 200 PSI in the bottle.
 * Returns the new amounts.
 */
export function calculateIdealVinegarFor200PSI() {
  const pet = state.config.pet;
  const Vtot = pet.volumeL;
  const acid = pet.vinegarAcidity;
  const targetAtm = 1.0 + 200.0 / 14.696;
  const R = 0.082057, T = 298.15;
  const cAcidMolPerL = (acid * 10.0) / 60.052;
  const denom = R * T * (cAcidMolPerL - 0.034 * targetAtm) + (targetAtm - 1.0);
  const bestVliq = Math.min(Vtot * 0.72, Math.max(Vtot * 0.25, ((targetAtm - 1.0) * Vtot) / Math.max(0.1, denom)));
  const Vgas = Math.max(0.15, Vtot - bestVliq);
  const nReq = targetAtm * (Vgas / (R * T) + 0.034 * bestVliq) - (Vgas / (R * T));

  pet.vinegarML = Math.round(bestVliq * 1000);
  pet.bakingSodaG = Math.round(nReq * 84.007);
  const chem = computeVinegarChemistry();
  pet.pressurePSI = Math.round(chem.psi);
  pet.waterPct = Math.round(chem.waterPct);
  return { vinegarML: pet.vinegarML, bakingSodaG: pet.bakingSodaG, acidity: acid };
}
