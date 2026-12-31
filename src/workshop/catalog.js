/**
 * Workbench catalogue: the everyday objects and materials a rocket can be built from.
 *
 * Bodies of revolution (bottles, tubes, cans, balls, cups) are described by their real outline:
 * `profile` is a list of [radius cm, height cm] from the bottom up, `mass` is the mass of the whole
 * object in grams. A cut piece is simply a slice of that outline, so its size, mass and shape always
 * match what was cut off the real thing.
 *
 * Sizes and masses are typical values: PET bottles follow manufacturers' data sheets (28 mm neck),
 * the nose, skirt and weight suggestions follow the MOBFOG practical guide (oba.org.br).
 * Returnable bottles are the ones with a thick wall; only they may be filled to 200 PSI (bottle-limits.js).
 * Names live in src/i18n/locales/workshop.js as kit.<id>.
 */

/* ------------------------------------------------------------------ */
/* Outlines                                                            */
/* ------------------------------------------------------------------ */

const NECK_R = 1.32, NECK_H = 2.7;

/** Volume in cm³ enclosed by an outline. */
export function outlineVolume(profile) {
  let v = 0;
  for (let i = 1; i < profile.length; i++) {
    const [r0, y0] = profile[i - 1], [r1, y1] = profile[i];
    v += (Math.PI * (y1 - y0) / 3) * (r0 * r0 + r0 * r1 + r1 * r1);
  }
  return v;
}

/**
 * Outline of a soda bottle. The straight part gets the length that makes the bottle hold
 * `vol` liters (plus the usual 3% head space), as in the real thing.
 * `solid` is what a thick wall and a deep base take from the inside (cm³).
 * `waist` narrows the grip area, `ribs` adds the grooves of water bottles.
 */
function bottleOutline({ vol, R, shoulder, solid = 0, waist = 0, ribs = 0, neckR = NECK_R, neckH = NECK_H }) {
  const base = [[0.7 * R, 0], [0.86 * R, 0.07 * R], [0.95 * R, 0.22 * R], [R, 0.5 * R]];
  const make = (body) => {
    const pts = base.map(p => [...p]);
    const y0 = 0.5 * R, n = waist || ribs ? 60 : 2;
    for (let i = 1; i <= n; i++) {
      const f = i / n;
      let r = R;
      if (waist) r -= R * waist * Math.exp(-(((f - 0.42) / 0.17) ** 2));
      if (ribs && f > 0.04 && f < 0.96) r -= 0.13 * (0.5 - 0.5 * Math.cos(f * ribs * 2 * Math.PI));
      pts.push([r, y0 + body * f]);
    }
    const ys = y0 + body;
    for (let i = 1; i <= 18; i++) {
      const u = i / 18;
      const f = 0.45 * (0.5 + 0.5 * Math.cos(Math.PI * u)) + 0.55 * (1 - u * u);
      pts.push([neckR + (R - neckR) * f, ys + shoulder * u]);
    }
    pts.push([neckR, ys + shoulder + neckH]);
    return pts;
  };
  let lo = 0.5, hi = 80;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (outlineVolume(make(mid)) < vol * 1030 + solid) lo = mid; else hi = mid;
  }
  return make(lo);
}

const cylinder = (R, H) => [[R, 0], [R, H]];
const sphere = (R) => Array.from({ length: 25 }, (_, i) => {
  const a = Math.PI * i / 24;
  return [Math.max(0, R * Math.sin(a)), R - R * Math.cos(a)];
});
const dome = (R, H, p = 0.5) => Array.from({ length: 29 }, (_, i) => {
  const u = Math.sin(Math.PI / 2 * i / 28); // 0 at the base, 1 at the tip
  return [Math.max(0, R * Math.pow(1 - u * u, p)), H * u];
});
const ogive = (R, H) => Array.from({ length: 25 }, (_, i) => {
  const x = H * (1 - i / 24), rho = (R * R + H * H) / (2 * R);
  return [Math.max(0, Math.sqrt(Math.max(0, rho * rho - (H - x) ** 2)) + R - rho), H - x];
});
/** Printed nose over the bottom of a bottle: a sleeve that grips the wall and a Haack curve in front. */
const printedNose = (R, H, sleeve) => [[R, 0], ...Array.from({ length: 25 }, (_, i) => {
  const a = Math.acos(1 - 2 * (1 - i / 24));
  return [R * Math.sqrt(Math.max(0, (a - Math.sin(2 * a) / 2) / Math.PI)), sleeve + (H * i) / 24];
})];
/** Printed tail over the shoulder and the neck of a bottle: from a sleeve of radius R down to radius r. */
const printedTail = (R, r, H, sleeve) => [...Array.from({ length: 25 }, (_, i) => {
  const u = 1 - i / 24;
  return [r + (R - r) * (1 - Math.pow(u, 1.45)), (H * i) / 24];
}), [R, H + sleeve]];
const cone = (R, H, tip = 0) => [[R, 0], [tip, H]];

/* ------------------------------------------------------------------ */
/* Bodies                                                              */
/* ------------------------------------------------------------------ */

/** Groups of the shelf, in the order of the build. */
export const GROUPS = [
  { id: 'bottles', icon: 'water_full' },
  { id: 'tubes', icon: 'view_column' },
  { id: 'noses', icon: 'change_history' },
  { id: 'fins', icon: 'polyline' },
  { id: 'weights', icon: 'scale' },
  { id: 'chutes', icon: 'paragliding' },
  { id: 'fixing', icon: 'construction' },
  { id: 'finish', icon: 'format_paint' },
  { id: 'power', icon: 'bolt' },
];

const pet = (id, o, look) => ({
  id, group: 'bottles', kind: 'body', profile: bottleOutline(o), vol: o.vol, solid: o.solid || 0, mass: o.mass, wall: o.wall || 0.3,
  density: 1.38, material: 'pet', bottle: true, returnable: !!o.returnable, soft: true, closedBottom: true, closedTop: true,
  shoulder: o.shoulder, look: { surface: 'pet', tint: '#dff1fb', cap: '#dc2626', petals: true, ...look },
});
const tube = (id, R, H, mass, look, o = {}) => ({
  id, group: 'tubes', kind: 'body', profile: cylinder(R, H), mass, wall: 1, density: 0.72, material: 'kraft', look, ...o,
});
const nose = (id, profile, mass, look, o = {}) => ({
  id, group: 'noses', kind: 'body', profile, mass, wall: 1, density: 1, material: 'matte', nose: true, closedTop: true, look, ...o,
});
/** Tail pieces are open at both ends, wide end toward the nose; `lip`: the edge on the bottle is printed down to nothing. Printed parts weigh what their wall weighs. */
const tail = (id, profile, look) => ({ id, group: 'noses', kind: 'body', profile, mass: 0, wall: 0.6, density: 1.24, material: 'pla', tail: true, lip: true, look });
const printedMass = (item) => {
  let area = 0;
  for (let i = 1; i < item.profile.length; i++) {
    const [r0, a] = item.profile[i - 1], [r1, b] = item.profile[i];
    area += Math.PI * (r0 + r1) * Math.hypot(b - a, r1 - r0);
  }
  return +(area * (item.wall / 10) * 1.24).toFixed(1);
};

const BODIES = [
  pet('pet2', { vol: 2, R: 5.25, shoulder: 9, mass: 48 }, { label: 'cola' }),
  pet('pet2green', { vol: 2, R: 5.25, shoulder: 9, mass: 48 }, { tint: '#4fae5a', cap: '#15803d', label: 'guarana' }),
  pet('pet2orange', { vol: 2, R: 5.3, shoulder: 8, mass: 47 }, { cap: '#f97316', label: 'orange' }),
  pet('pet2curvy', { vol: 2, R: 5.4, shoulder: 11, waist: 0.12, mass: 50 }, { cap: '#7f1d1d', label: 'classic' }),
  pet('pet2thick', { vol: 2, R: 5.1, shoulder: 10, waist: 0.08, mass: 97, wall: 0.6, returnable: true }, { tint: '#d7e6e2', cap: '#b91c1c', label: 'returnable' }),
  pet('pet3', { vol: 3, R: 6.1, shoulder: 9.5, mass: 62 }, { cap: '#1d4ed8', label: 'cola' }),
  pet('pet25', { vol: 2.5, R: 5.6, shoulder: 9.5, mass: 54 }, { cap: '#dc2626', label: 'cola' }),
  pet('pet15', { vol: 1.5, R: 4.72, shoulder: 9, mass: 43 }, { cap: '#0f766e', label: 'lemon' }),
  // Returnable 1.5 L Coca-Cola bottle (Ref PET, in Brazil since 2008): at most 93.5 x 344 mm to fit its crate (Pisani
  // ML 1215), about 107 g (a 77 g one is 28% lighter than the average, Sidel 2023) and a 0.6 mm wall (US 5409983).
  pet('pet15thick', { vol: 1.5, R: 4.675, shoulder: 14, waist: 0.1, solid: 125, mass: 107, wall: 0.6, returnable: true }, { tint: '#d7e6e2', cap: '#b91c1c', label: 'returnable' }),
  pet('pet1', { vol: 1, R: 4, shoulder: 7.5, mass: 35 }, { cap: '#dc2626', label: 'cola' }),
  pet('pet600', { vol: 0.6, R: 3.4, shoulder: 6, waist: 0.07, mass: 25 }, { cap: '#dc2626', label: 'cola' }),
  pet('pet250', { vol: 0.25, R: 2.7, shoulder: 4.5, mass: 18 }, { cap: '#15803d', label: 'guarana' }),
  pet('water15', { vol: 1.5, R: 4.45, shoulder: 6.5, ribs: 11, mass: 30, wall: 0.22 }, { tint: '#cfeaff', cap: '#2563eb', label: 'water' }),
  pet('water500', { vol: 0.5, R: 3.2, shoulder: 4.5, ribs: 9, mass: 13, wall: 0.18 }, { tint: '#cfeaff', cap: '#2563eb', label: 'water' }),
  pet('sport', { vol: 0.5, R: 3.5, shoulder: 5, waist: 0.1, mass: 32, neckR: 1.7 }, { cap: '#f59e0b', label: 'sport' }),
  pet('preform', { vol: 0.045, R: 1.32, shoulder: 0.4, mass: 48, wall: 3.6, neckR: 1.31 }, { petals: false, cap: '#64748b' }),

  tube('towelRoll', 2.1, 22, 11, { surface: 'spiral' }, { wall: 1 }),
  tube('toiletRoll', 2.1, 10, 4.5, { surface: 'spiral', tone: '#c9b18c' }, { wall: 0.8 }),
  tube('foilRoll', 1.7, 30, 26, { surface: 'spiral', tone: '#a98a63' }, { wall: 1.6 }),
  tube('giftRoll', 2.3, 50, 48, { surface: 'spiral', tone: '#bfa27a' }, { wall: 1.2 }),
  tube('mailTube', 3.1, 45, 105, { surface: 'spiral', tone: '#b98f5e' }, { wall: 2 }),
  tube('kraftThin', 1.24, 45, 11, { surface: 'spiral', tone: '#d8c39d' }, { wall: 0.35 }),
  tube('kraftMid', 2.08, 45, 21, { surface: 'spiral', tone: '#d8c39d' }, { wall: 0.5 }),
  tube('kraftWide', 3.3, 45, 39, { surface: 'spiral', tone: '#d8c39d' }, { wall: 0.6 }),
  tube('cardstock', 2.5, 30, 14, { surface: 'cardstock', tone: '#2563eb' }, { wall: 0.3 }),
  tube('snackCan', 3.75, 23, 36, { surface: 'snack' }, { wall: 0.7, closedBottom: true }),
  tube('sodaCan', 3.3, 12.2, 13, { surface: 'can', label: 'colacan' }, { wall: 0.1, density: 2.7, material: 'aluminum', closedBottom: true, closedTop: true, profile: [[2.3, 0], [2.95, 0.6], [3.3, 1.5], [3.3, 11.0], [2.75, 11.9], [2.7, 12.2]] }),
  tube('tallCan', 3.3, 16.8, 16, { surface: 'can', label: 'energycan' }, { wall: 0.1, density: 2.7, material: 'aluminum', closedBottom: true, closedTop: true, profile: [[2.3, 0], [2.95, 0.6], [3.3, 1.5], [3.3, 15.6], [2.75, 16.5], [2.7, 16.8]] }),
  tube('tinCan', 3.65, 11, 55, { surface: 'tin' }, { wall: 0.2, density: 7.8, material: 'aluminum', closedBottom: true }),
  tube('pvc20', 1, 50, 65, { surface: 'plastic', tone: '#7a4a2a' }, { wall: 1.5, density: 1.38, material: 'pvc' }),
  tube('pvc25', 1.25, 50, 95, { surface: 'plastic', tone: '#7a4a2a' }, { wall: 1.7, density: 1.38, material: 'pvc' }),
  tube('pvc40', 2, 50, 100, { surface: 'plastic', tone: '#f1f5f9' }, { wall: 1.2, density: 1.38, material: 'pvc' }),
  tube('pvc50', 2.5, 50, 170, { surface: 'plastic', tone: '#f1f5f9' }, { wall: 1.6, density: 1.38, material: 'pvc' }),
  tube('conduit', 1.25, 40, 34, { surface: 'plastic', tone: '#facc15' }, { wall: 0.9, density: 1.38, material: 'pvc' }),
  tube('bamboo', 1.6, 40, 95, { surface: 'bamboo' }, { wall: 4, density: 0.65, material: 'plywood' }),
  tube('poolNoodle', 3.25, 40, 35, { surface: 'foam', tone: '#22c55e' }, { wall: 22, density: 0.03, material: 'matte' }),
  tube('carbonTube', 2, 50, 95, { surface: 'carbon' }, { wall: 1, density: 1.55, material: 'carbon' }),
  tube('fiberTube', 2.75, 50, 165, { surface: 'fiberglass', tone: '#d9e6c8' }, { wall: 1.1, density: 1.85, material: 'fiberglass' }),
  tube('acrylicTube', 2.5, 30, 105, { surface: 'clear', tint: '#e8f6ff' }, { wall: 2, density: 1.19, material: 'pvc' }),

  nose('pingpong', sphere(2), 2.7, { surface: 'plastic', tone: '#fff7ed' }, { density: 0.08, material: 'abs' }),
  nose('tennis', sphere(3.3), 58, { surface: 'felt' }, { density: 0.4 }),
  nose('foamBall75', sphere(3.75), 5, { surface: 'styrofoam' }, { density: 0.02 }),
  nose('foamBall100', sphere(5), 10, { surface: 'styrofoam' }, { density: 0.02 }),
  nose('foamBall50', sphere(2.5), 1.8, { surface: 'styrofoam' }, { density: 0.02 }),
  nose('foamCone', cone(3.5, 15, 0.25), 6, { surface: 'styrofoam' }, { density: 0.02 }),
  nose('foamConeBig', cone(5.2, 20, 0.3), 14, { surface: 'styrofoam' }, { density: 0.02 }),
  nose('plasticEgg', dome(2.4, 3.8, 0.55), 4, { surface: 'plastic', tone: '#f472b6' }, { openBottom: true, material: 'abs' }),
  nose('partyHat', cone(5.3, 17, 0.1), 11, { surface: 'cardstock', tone: '#facc15', dots: true }, { openBottom: true, wall: 0.4 }),
  nose('paperCone', cone(2.1, 9, 0.05), 4, { surface: 'cardstock', tone: '#ef4444' }, { openBottom: true, wall: 0.3 }),
  nose('funnel', [[5, 0], [5, 1], [1, 6.5], [0.7, 12]], 28, { surface: 'plastic', tone: '#ef4444' }, { openBottom: true, material: 'abs', wall: 1.2 }),
  nose('cup200', [[3.5, 0], [2.3, 8]], 2.2, { surface: 'plastic', tone: '#ffffff' }, { openBottom: true, wall: 0.2, material: 'abs' }),
  nose('paperCup', [[4, 0], [2.7, 9.5]], 8, { surface: 'cardstock', tone: '#b45309', stripes: true }, { openBottom: true, wall: 0.4 }),
  nose('yogurt', [[3.2, 0], [3.2, 0.4], [2.5, 6.5]], 5, { surface: 'plastic', tone: '#fbcfe8' }, { openBottom: true, wall: 0.4, material: 'abs' }),
  nose('printedOgive', ogive(2.08, 11), 21, { surface: 'printed', tone: '#f97316' }, { openBottom: true, material: 'pla', wall: 1.2 }),
  nose('printedBig', ogive(5.25, 16), 62, { surface: 'printed', tone: '#0ea5e9' }, { openBottom: true, material: 'pla', wall: 1 }),
  nose('printedNose15', printedNose(4.75, 7.6, 2.5), 0, { surface: 'printed', tone: '#0ea5e9' }, { openBottom: true, material: 'pla', wall: 0.6, lip: true }),
  nose('printedLong15', printedNose(4.75, 18, 2.5), 0, { surface: 'printed', tone: '#dc2626' }, { openBottom: true, material: 'pla', wall: 0.6, lip: true }),
  tail('printedTail15', printedTail(4.75, 1.75, 21, 2.5), { surface: 'printed', tone: '#0ea5e9' }),
  tail('printedShort15', printedTail(4.75, 2.2, 13.5, 2.5), { surface: 'printed', tone: '#dc2626' }),
  nose('printedNose2', printedNose(5.2, 8.2, 2.5), 0, { surface: 'printed', tone: '#0ea5e9' }, { openBottom: true, material: 'pla', wall: 0.6, lip: true }),
  tail('printedTail2', printedTail(5.2, 1.75, 24, 2.5), { surface: 'printed', tone: '#0ea5e9' }),
  nose('balsaNose', ogive(1.24, 7), 4.5, { surface: 'balsa' }, { material: 'balsa', density: 0.16 }),
  nose('spinTop', dome(2.6, 5.5, 0.8), 32, { surface: 'wood', tone: '#c98d4b' }, { material: 'plywood', density: 0.6 }),
  nose('softBall', sphere(4), 26, { surface: 'foam', tone: '#3b82f6' }, { density: 0.1 }),
  nose('shampooCap', dome(2.6, 5, 0.3), 14, { surface: 'plastic', tone: '#a78bfa' }, { openBottom: true, material: 'abs' }),
];

/* ------------------------------------------------------------------ */
/* Sheets for fins (thickness mm, gsm = g/m²)                          */
/* ------------------------------------------------------------------ */

const sheet = (id, thickness, gsm, material, look, o = {}) => ({ id, group: 'fins', kind: 'sheet', thickness, gsm, material, look, ...o });

const SHEETS = [
  sheet('polionda2', 2, 300, 'pvc', { surface: 'flute', tone: '#2563eb' }, { colors: true }),
  sheet('polionda3', 3, 500, 'pvc', { surface: 'flute', tone: '#eab308' }, { colors: true }),
  sheet('folder', 0.5, 450, 'pvc', { surface: 'plastic', tone: '#15803d' }, { colors: true }),
  sheet('petSheet', 0.3, 414, 'pet', { surface: 'clear', tint: '#dff1fb' }),
  sheet('foamBoard', 5, 560, 'matte', { surface: 'foamboard', tone: '#f8fafc' }, { colors: true }),
  sheet('foamTray', 3, 110, 'matte', { surface: 'styrofoam' }),
  sheet('corrugated', 3, 420, 'kraft', { surface: 'cardboard' }),
  sheet('pizzaBox', 1.5, 380, 'kraft', { surface: 'pizza' }),
  sheet('cerealBox', 0.5, 350, 'kraft', { surface: 'cereal' }),
  sheet('milkCarton', 0.45, 330, 'kraft', { surface: 'carton' }),
  sheet('eva', 5, 500, 'matte', { surface: 'foam', tone: '#ec4899' }, { colors: true }),
  sheet('cd', 1.2, 1440, 'abs', { surface: 'cd' }),
  sheet('xray', 0.2, 280, 'pet', { surface: 'xray' }),
  sheet('iceLid', 1, 910, 'abs', { surface: 'plastic', tone: '#e2e8f0' }, { colors: true }),
  sheet('ruler', 2.5, 2650, 'abs', { surface: 'ruler', tint: '#fef9c3' }),
  sheet('acrylic', 2, 2380, 'abs', { surface: 'clear', tint: '#fda4af' }, { colors: true }),
  sheet('plasticCard', 0.76, 1060, 'pvc', { surface: 'card' }),
  sheet('pvcCeiling', 7, 1700, 'pvc', { surface: 'flute', tone: '#f8fafc' }),
  sheet('foamPvc', 3, 1650, 'pvc', { surface: 'plastic', tone: '#ffffff' }),
  sheet('balsa2', 2, 320, 'balsa', { surface: 'balsa' }),
  sheet('balsa3', 3, 480, 'balsa', { surface: 'balsa' }),
  sheet('popsicle', 2, 1100, 'balsa', { surface: 'popsicle' }),
  sheet('plywood3', 3, 1900, 'plywood', { surface: 'wood', tone: '#dcb27c' }),
  sheet('mdf3', 3, 2250, 'plywood', { surface: 'mdf' }),
  sheet('aluminum1', 1, 2700, 'aluminum', { surface: 'metal' }),
  sheet('canSheet', 0.1, 270, 'aluminum', { surface: 'metal' }),
  sheet('carbon1', 1, 1550, 'carbon', { surface: 'carbon' }),
  sheet('fiber15', 1.5, 2775, 'fiberglass', { surface: 'fiberglass', tone: '#d9e6c8' }),
  sheet('printed1', 1, 1240, 'pla', { surface: 'printed', tone: '#f97316' }, { colors: true, edge: 'airfoil' }),
  sheet('printed2', 2, 1800, 'pla', { surface: 'printed', tone: '#f97316' }, { colors: true }),
];

/* ------------------------------------------------------------------ */
/* Nose weights and payloads (unit g, dens = packed density g/cm³)     */
/* ------------------------------------------------------------------ */

const weight = (id, unit, start, dens, shape, look, o = {}) => ({ id, group: 'weights', kind: 'weight', unit, start, dens, shape, look, ...o });

const WEIGHTS = [
  weight('clay', 5, 50, 1.7, 'blob', { surface: 'clay', tone: '#f97316' }, { loose: true }),
  weight('waterBalloon', 5, 50, 1, 'balloon', { surface: 'rubber', tone: '#3b82f6' }, { loose: true }),
  weight('sandBag', 5, 50, 1.6, 'blob', { surface: 'sand', tone: '#d6b98c' }, { loose: true }),
  weight('riceBag', 5, 40, 0.85, 'grains', { surface: 'plastic', tone: '#fefce8' }, { loose: true }),
  weight('nuts', 5, 40, 4, 'nuts', { surface: 'metal' }),
  weight('bolt', 30, 30, 4.5, 'bolt', { surface: 'metal' }),
  weight('washers', 6, 36, 5, 'washers', { surface: 'metal' }),
  weight('coins', 7, 49, 5.5, 'coins', { surface: 'metal', tone: '#d4a94a' }),
  weight('marbles', 5, 50, 1.6, 'marbles', { surface: 'glass', tone: '#22c55e' }),
  weight('sinkers', 10, 40, 7, 'marbles', { surface: 'metal', tone: '#6b7280' }),
  weight('pebbles', 8, 48, 1.7, 'pebbles', { surface: 'stone' }),
  weight('epoxyPutty', 5, 40, 1.9, 'blob', { surface: 'clay', tone: '#9ca3af' }, { loose: true }),
  weight('plaster', 5, 50, 1.3, 'blob', { surface: 'clay', tone: '#f8fafc' }, { loose: true }),
  weight('battery', 23, 23, 2.6, 'battery', { surface: 'plastic', tone: '#111827' }),
  weight('egg', 60, 60, 1.05, 'egg', { surface: 'clay', tone: '#f3d3b0' }, { payload: true }),
  weight('altimeter', 9, 9, 0.9, 'board', { surface: 'pcb' }, { payload: true }),
  weight('camera', 30, 30, 0.9, 'board', { surface: 'plastic', tone: '#111827' }, { payload: true }),
];

/* ------------------------------------------------------------------ */
/* Recovery (gsm = g/m² of the cloth)                                  */
/* ------------------------------------------------------------------ */

const chute = (id, gsm, color, o = {}) => ({ id, group: 'chutes', kind: 'chute', gsm, color, cd: 0.75, size: 60, look: { surface: 'cloth', tone: color }, ...o });

const CHUTES = [
  chute('trashBag', 25, '#1f2937'),
  chute('shopBag', 15, '#f8fafc', { size: 45 }),
  chute('umbrella', 70, '#7c3aed', { size: 90, cd: 0.8 }),
  chute('nonwoven', 40, '#ef4444'),
  chute('ripstop', 48, '#f97316', { cd: 0.8 }),
  chute('emergencyFoil', 17, '#cbd5e1', { look: { surface: 'foil' } }),
  chute('newspaperChute', 48, '#d6d3c8', { size: 40, look: { surface: 'news' } }),
  chute('crepeStreamer', 30, '#facc15', { streamer: true, size: 150, width: 5, cd: 0.6 }),
  chute('barrierTape', 40, '#facc15', { streamer: true, size: 200, width: 7, cd: 0.6, look: { surface: 'hazard' } }),
];

/* ------------------------------------------------------------------ */
/* Tape, glue and launch guides                                        */
/* ------------------------------------------------------------------ */

/** Mass per joint for a 10 cm wide body, in grams; it scales with the size of the joint. */
const tape = (id, mass, look, o = {}) => ({ id, group: 'fixing', kind: 'fix', mass, width: 1.9, look, ...o });
const guide = (id, o) => ({ id, group: 'fixing', kind: 'guide', ...o });

const FIXING = [
  tape('ductTape', 5, { surface: 'duct', tone: '#a3aab5' }, { width: 4.8 }),
  tape('ductBlack', 5, { surface: 'duct', tone: '#1f2937' }, { width: 4.8 }),
  tape('clearTape', 2.2, { surface: 'clear', tint: '#f3ead0' }, { width: 4.5 }),
  tape('electricBlack', 2, { surface: 'plastic', tone: '#111827' }),
  tape('electricRed', 2, { surface: 'plastic', tone: '#dc2626' }),
  tape('electricBlue', 2, { surface: 'plastic', tone: '#2563eb' }),
  tape('electricYellow', 2, { surface: 'plastic', tone: '#facc15' }),
  tape('maskingTape', 1.6, { surface: 'masking', tone: '#ead9b0' }, { width: 2.4 }),
  tape('doubleSided', 2, { surface: 'plastic', tone: '#f8fafc' }),
  tape('hotGlue', 3, { surface: 'glue', tint: '#fffbeb' }, { bead: true }),
  tape('silicone', 4, { surface: 'glue', tint: '#e2e8f0' }, { bead: true }),
  tape('superGlue', 0.6, { surface: 'glue', tint: '#f8fafc' }, { bead: true, thin: true }),
  tape('epoxyGlue', 2.5, { surface: 'glue', tint: '#f6e3a1' }, { bead: true }),
  guide('straw', { length: 8, diameter: 0.6, wall: 0.2, density: 0.9, look: { surface: 'straw', tone: '#ef4444' } }),
  guide('penTube', { length: 9, diameter: 0.8, wall: 1.2, density: 1.05, look: { surface: 'clear', tint: '#e0f2fe' } }),
  guide('pvcRing', { length: 3, diameter: 2.5, wall: 1.7, density: 1.38, look: { surface: 'plastic', tone: '#7a4a2a' } }),
  guide('paperGuide', { length: 6, diameter: 0.7, wall: 0.4, density: 0.7, look: { surface: 'spiral' } }),
];

/* ------------------------------------------------------------------ */
/* Paint and coverings                                                 */
/* ------------------------------------------------------------------ */

const paint = (id, look, gsm, o = {}) => ({ id, group: 'finish', kind: 'finish', look, gsm, ...o });
const spray = (id, tone) => paint(id, { surface: 'paint', tone }, 35, { can: true });

const FINISHES = [
  spray('sprayRed', '#dc2626'), spray('sprayOrange', '#f97316'), spray('sprayYellow', '#facc15'), spray('sprayGreen', '#16a34a'),
  spray('sprayBlue', '#2563eb'), spray('sprayPurple', '#7c3aed'), spray('sprayPink', '#ec4899'), spray('sprayWhite', '#f8fafc'),
  spray('sprayBlack', '#111827'), spray('spraySilver', '#b8c0cc'),
  paint('foilWrap', { surface: 'foil' }, 40),
  paint('newsWrap', { surface: 'news' }, 90),
  paint('giftWrap', { surface: 'gift' }, 80),
  paint('contactChecker', { surface: 'checker' }, 100),
  paint('contactStripes', { surface: 'stripes' }, 100),
  paint('contactWood', { surface: 'wood', tone: '#a56a35' }, 100),
  paint('contactFlames', { surface: 'flames' }, 100),
  paint('contactStars', { surface: 'stars' }, 100),
];

/* ------------------------------------------------------------------ */
/* Power                                                               */
/* ------------------------------------------------------------------ */

const motor = (id, motorId, tone) => ({ id, group: 'power', kind: 'motor', motorId, look: { surface: 'motor', tone } });

const POWER = [
  { id: 'waterPump', group: 'power', kind: 'water', look: { surface: 'pump' } },
  { id: 'vinegarSoda', group: 'power', kind: 'vinegar', look: { surface: 'vinegar' } },
  motor('motorHalfA3', 'Estes 1/2A3', '#b91c1c'),
  motor('motorA8', 'Estes A8', '#b91c1c'),
  motor('motorB6', 'Estes B6', '#15803d'),
  motor('motorC6', 'Estes C6', '#1d4ed8'),
  motor('motorD12', 'Estes D12', '#7c2d12'),
  motor('motorF15', 'Estes F15', '#111827'),
];

export const CATALOG = [...BODIES, ...SHEETS, ...WEIGHTS, ...CHUTES, ...FIXING, ...FINISHES, ...POWER];
const BY_ID = new Map(CATALOG.map(i => [i.id, i]));

for (const it of CATALOG) {
  if (it.kind !== 'body') continue;
  if (!it.mass) it.mass = printedMass(it);
  it.H = it.profile[it.profile.length - 1][1];
  it.R = Math.max(...it.profile.map(p => p[0]));
}

export function getItem(id) { return BY_ID.get(id) || null; }
export function itemsOf(group) { return CATALOG.filter(i => i.group === group); }

/** Colors offered for sheets sold in many colors. */
export const SHEET_COLORS = ['#dc2626', '#f97316', '#facc15', '#16a34a', '#2563eb', '#7c3aed', '#ec4899', '#111827', '#f8fafc'];
