/**
 * Materials (density in g/cm³ and PBR look), surface finishes and textures.
 * Display names come from the i18n files: material.<key>, finish.<key>, texture.<key>.
 */
export const MATERIALS = {
  matte:      { density: 0.95, roughness: 0.82, metalness: 0.05 },
  glossy:     { density: 1.05, roughness: 0.16, metalness: 0.08 },
  aluminum:   { density: 2.70, roughness: 0.28, metalness: 0.86 },
  carbon:     { density: 1.55, roughness: 0.32, metalness: 0.28 },
  kraft:      { density: 0.72, roughness: 0.90, metalness: 0.02 },
  fiberglass: { density: 1.85, roughness: 0.38, metalness: 0.10 },
  pvc:        { density: 1.38, roughness: 0.30, metalness: 0.05 },
  pet:        { density: 1.38, roughness: 0.08, metalness: 0.04, transparent: true, opacity: 0.45 },
  balsa:      { density: 0.16, roughness: 0.85, metalness: 0.00 },
  plywood:    { density: 0.63, roughness: 0.80, metalness: 0.00 },
  pla:        { density: 1.24, roughness: 0.45, metalness: 0.02 },
  abs:        { density: 1.05, roughness: 0.45, metalness: 0.02 },
};

/** Surface finish: multiplies the drag coefficient (smoother = less drag). */
export const SURFACE_FINISH = {
  rough:    { cdMult: 1.18, rough: 0.88, clearcoat: 0.0 },
  matte:    { cdMult: 1.07, rough: 0.62, clearcoat: 0.1 },
  regular:  { cdMult: 1.00, rough: 0.32, clearcoat: 0.4 },
  polished: { cdMult: 0.88, rough: 0.12, clearcoat: 1.0 },
  mirror:   { cdMult: 0.80, rough: 0.04, clearcoat: 1.0 },
};

/**
 * Surface options in the inspector: 'auto' = realistic look of the material (kraft, balsa,
 * carbon weave, 3D print layers...), 'none' = painted in the component color, decorative paint
 * schemes, and 'custom' = image uploaded by the user.
 */
export const TEXTURE_PRESETS = ['auto', 'none', 'carbon', 'brushed', 'nasa', 'checkered', 'rivets', 'custom'];
