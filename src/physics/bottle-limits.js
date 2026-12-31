/**
 * How much pressure a PET bottle may take. A returnable bottle has a thick wall (0.6 mm; a 1.5 L one
 * weighs about 107 g) and takes 200 PSI; an ordinary soda bottle (0.3 mm, about 43 g) only 100 PSI. These are the
 * most the simulator allows, not a promise: a patent for refillable bottles only claims a burst above 180 PSI (US 4725464).
 */
import { bakingSodaForPressure, bakingSodaForVinegar } from './propellant-chemistry.js';

export const LIMIT_PSI = { common: 100, returnable: 200 };
/** Warmest water or vinegar offered, °C: PET gets soft from about 65 °C. */
export const MAX_LIQUID_C = 60;

export const bottleLimitPSI = (pet) => (pet.returnable ? LIMIT_PSI.returnable : LIMIT_PSI.common);

export const overLimit = (pet) => Math.round(pet.pressurePSI) > bottleLimitPSI(pet);

/** Rounds down to half a gram, what a kitchen scale shows. */
const halfGram = (g) => Math.floor(g * 2) / 2;

/** Baking soda (g) for the pressure the bottle may take, or less when the vinegar has no acid for it. */
export const bakingSodaForLimit = (pet, psi = bottleLimitPSI(pet)) => halfGram(Math.min(bakingSodaForVinegar(pet), bakingSodaForPressure(pet, psi)));

/** Brings the pressure (or the baking soda that makes it) back to what the bottle may take. Returns true when it had to. */
export function keepWithinLimit(pet, mode) {
  const limit = bottleLimitPSI(pet);
  if (mode === 'vinegar') {
    const most = halfGram(bakingSodaForPressure(pet, limit));
    // Baking soda beyond the acid of the vinegar makes no gas.
    if (Math.min(pet.bakingSodaG, bakingSodaForVinegar(pet)) <= most) return false;
    pet.bakingSodaG = most;
    return true;
  }
  if (pet.pressurePSI <= limit) return false;
  pet.pressurePSI = limit;
  return true;
}
