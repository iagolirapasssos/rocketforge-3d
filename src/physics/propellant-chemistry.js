/**
 * Chemistry of the vinegar + baking soda propellant (CO2 rockets):
 * ideal gas law minus the CO2 that stays in the liquid.
 */
import { state } from '../core/state.js';
import { liquidTempC, steamPressure } from './bottle-gas.js';

/**
 * CO2 that stays in the liquid at 25 °C, mol/(L·atm). A rocket is launched seconds after the reaction, long
 * before the liquid holds all the CO2 it could (Henry's law: 0.034), so this comes from pressures measured in PET
 * bottles with 4 % vinegar: Rev. Bras. Ens. Fis. 40, e3504 (2018), P = 235.5 V / (2.3 - V) for 80-140 PSI.
 * Warm liquid holds less, by the same factor as Henry's law (van 't Hoff, 2400 K).
 */
const HELD_CO2 = 0.0103;
/** The mixture never shows more than this; bottles burst well before. */
const MAX_PSI = 400;
const R = 0.082057, NaHCO3 = 84.007, ACID = 60.052, PSI = 14.696;

/** What the mixture depends on: liquid and gas volumes (L), CO2 held by the liquid, air and steam. */
function mixture(pet, Vliq) {
  const Vtot = pet.volumeL;
  const T = 273.15 + liquidTempC(pet);
  const Vgas = Math.max(0.12, Vtot - Vliq);
  const held = HELD_CO2 * Math.exp(2400 * (1 / T - 1 / 298.15));
  const steam = (steamPressure(T) - steamPressure(298.15)) / 101325;
  return { T, Vgas, held, perAtm: Vgas / (R * T) + held * Vliq, air: Vgas / (R * T), steam };
}
const liquidOf = (pet) => Math.min(pet.volumeL * 0.85, Math.max(0.1, pet.vinegarML / 1000));

/** Pressure (PSI) produced by the vinegar + baking soda reaction in the PET bottle. */
export function computeVinegarChemistry() {
  const pet = state.config.pet;
  const Vliq = liquidOf(pet), m = mixture(pet, Vliq);
  const nAcid = (Vliq * 1000 * (pet.vinegarAcidity / 100)) / ACID;
  const nCO2 = Math.min(nAcid, pet.bakingSodaG / NaHCO3);
  const atm = (nCO2 + m.air) / m.perAtm + m.steam;
  const psi = Math.min(MAX_PSI, Math.max(0, (atm - 1) * PSI));
  return { psi, waterPct: (Vliq / pet.volumeL) * 100, nCO2, Vliq };
}

/** Baking soda (g) that uses up all the acid of the vinegar in the bottle; more than this does nothing. */
export function bakingSodaForVinegar(pet) {
  return (liquidOf(pet) * 1000 * (pet.vinegarAcidity / 100)) / ACID * NaHCO3;
}

/** Baking soda (g) that gives this pressure with the vinegar in the bottle, if there is acid for it. */
export function bakingSodaForPressure(pet, psi) {
  const m = mixture(pet, liquidOf(pet));
  return Math.max(0, (1 + psi / PSI - m.steam) * m.perAtm - m.air) * NaHCO3;
}

/**
 * Sets the vinegar volume and baking soda mass that bring the bottle to `limit` PSI with the least
 * vinegar that has acid enough for it. Returns the new amounts.
 */
export function calculateMixture(limit) {
  const pet = state.config.pet;
  for (let pct = 25; pct <= 72; pct++) {
    pet.vinegarML = Math.round(pet.volumeL * 10 * pct);
    if (bakingSodaForPressure(pet, limit) <= bakingSodaForVinegar(pet)) break;
  }
  pet.bakingSodaG = Math.floor(2 * Math.min(bakingSodaForPressure(pet, limit), bakingSodaForVinegar(pet))) / 2;
  const chem = computeVinegarChemistry();
  pet.pressurePSI = Math.round(chem.psi);
  pet.waterPct = Math.round(chem.waterPct);
  return { vinegarML: pet.vinegarML, bakingSodaG: pet.bakingSodaG, acidity: pet.vinegarAcidity, psi: pet.pressurePSI };
}
