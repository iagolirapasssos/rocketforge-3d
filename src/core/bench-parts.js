/**
 * Parts that came from the workbench (the ones with a kit field). They were weighed on the bench, so they keep a
 * measured mass (g) and center (cm from the front of the part) together with the settings they
 * were built with. Changing a setting in the editor scales the
 * measured mass (see rocket-physics.js) and makes the 3D view draw the part from its settings.
 */
const BUILT_KEYS = {
  nosecone: ['length', 'diameter', 'autoDiameter', 'profile', 'shapeParameter', 'flipped', 'filled', 'wallThickness', 'material', 'color', 'texture', 'shoulderLength', 'shoulderDiameter', 'shoulderThickness', 'shoulderCapped'],
  transition: ['length', 'foreDiameter', 'aftDiameter', 'autoForeDiameter', 'autoAftDiameter', 'shape', 'shapeParameter', 'filled', 'wallThickness', 'material', 'color', 'texture'],
  bodytube: ['length', 'diameter', 'autoDiameter', 'filled', 'wallThickness', 'material', 'color', 'texture', 'style'],
  finset: ['material', 'texture', 'thickness'],
  mass: ['color'],
  launchlug: ['length', 'diameter', 'wallThickness', 'count', 'color'],
};

/** Remembers the settings a workbench part was built with. */
export function markBuilt(comp) {
  comp.kit.built = Object.fromEntries((BUILT_KEYS[comp.type] || []).filter(k => comp[k] != null).map(k => [k, comp[k]]));
  return comp;
}

/** True while every setting that shows (or weighs) is the one the part was built with. */
export function isAsBuilt(comp) {
  const { built } = comp.kit;
  if (!built) return true;
  return (BUILT_KEYS[comp.type] || []).every(k => (built[k] ?? null) === (comp[k] ?? null) || (!built[k] && !comp[k]));
}

/** The part as it left the workbench. */
export const asBuilt = (comp) => ({ ...comp, ...Object.fromEntries((BUILT_KEYS[comp.type] || []).map(k => [k, comp.kit.built[k]])) });

/**
 * Projects saved with version 2.3.0 kept the bench mass as an override, which froze it: turns that
 * override into the measured mass.
 */
export function upgradeBenchPart(comp, pet) {
  const { kit } = comp;
  if (!kit || kit.built) return false;
  if (kit.pid && comp.overrideMass != null) {
    if (comp.style === 'petbottle') kit.vessel = true;
    kit.mass = comp.overrideMass; kit.cg = comp.overrideCG ?? comp.length / 2;
    // The bottle's cap, tape and paint are not part of the bottle mass the user sets.
    if (kit.vessel && kit.mass > 0 && pet?.dryMassG) { kit.extra = Math.max(0, +(kit.mass - pet.dryMassG).toFixed(2)); kit.extraCg = kit.cg; kit.mass -= kit.extra; }
    delete comp.overrideMass; delete comp.overrideCG;
  } else if (!kit.sheet && !kit.weight && !kit.guide) return false;
  markBuilt(comp);
  return true;
}
