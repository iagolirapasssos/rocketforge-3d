/**
 * Rocket component model (OpenRocket style).
 *
 * A rocket is an ordered list of *axial* components from tip to tail
 * (nose cone, body tubes, transitions). Body tubes can hold *child* components
 * (fin sets, launch lugs, inner tubes, mass objects, parachutes and imported 3D parts).
 *
 * Units: lengths and diameters in cm, wall/fin thickness in mm, masses in g, angles in degrees.
 */

export const AXIAL_TYPES = ['nosecone', 'bodytube', 'transition'];
export const CHILD_TYPES = ['finset', 'launchlug', 'innertube', 'mass', 'parachute', 'custom'];

/** Icon (Material Symbols) and accent color for each component type. */
export const COMPONENT_META = {
  nosecone:   { icon: 'change_history',       color: 'text-sky-400' },
  bodytube:   { icon: 'view_column',          color: 'text-emerald-400' },
  transition: { icon: 'filter_alt',           color: 'text-cyan-400' },
  finset:     { icon: 'polyline',             color: 'text-amber-400' },
  launchlug:  { icon: 'more_vert',            color: 'text-slate-300' },
  innertube:  { icon: 'radio_button_checked', color: 'text-lime-400' },
  mass:       { icon: 'scale',                color: 'text-teal-400' },
  parachute:  { icon: 'paragliding',          color: 'text-pink-400' },
  custom:     { icon: 'deployed_code',        color: 'text-fuchsia-400' },
};

let idCounter = 0;
/** Returns a short unique id for a new component. */
export function newId(type) {
  idCounter += 1;
  return `${type}-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

/** Default values for a new component of the given type. */
export function createComponent(type, overrides = {}) {
  const base = { id: newId(type), type, name: '' };
  const defaults = {
    nosecone: { profile: 'ogive', length: 12, diameter: 4.1, autoDiameter: true, wallThickness: 1.5, material: 'glossy', color: '#dc2626', texture: 'auto', ballast: 0 },
    bodytube: { length: 30, diameter: 4.1, wallThickness: 1.0, material: 'kraft', color: '#e2e8f0', texture: 'auto', style: 'tube', children: [] },
    transition: { shape: 'conical', length: 4, foreDiameter: 4.1, autoForeDiameter: true, aftDiameter: 2.5, wallThickness: 1.0, material: 'glossy', color: '#94a3b8', texture: 'auto' },
    finset: { mode: 'trapezoidal', count: 3, rootChord: 8, tipChord: 4, span: 6, sweep: 4, thickness: 3, positionRef: 'bottom', offset: 0, rotationDeg: 0, material: 'balsa', color: '#0f172a', texture: 'auto', points: [[0, 0], [4, 6], [8, 6], [8, 0]] },
    launchlug: { length: 5, diameter: 0.6, positionRef: 'top', offset: 10, angleDeg: 0, color: '#94a3b8' },
    innertube: { length: 7, diameter: 1.9, positionRef: 'bottom', offset: 0, wallThickness: 0.5, material: 'kraft', color: '#d6b98c', motorMount: true },
    mass: { kind: 'payload', mass: 20, length: 3, positionRef: 'top', offset: 2, color: '#14b8a6' },
    parachute: { enabled: true, diameter: 45, cd: 0.8, deployMode: 'apogee', deployDelay: 0, packedLength: 4, positionRef: 'top', offset: 2, color: '#f43f5e' },
    custom: { assetId: null, units: 'mm', positionRef: 'top', offset: 5, radial: 'surface', radialOffset: 0, angleDeg: 0, rotX: 0, rotY: 0, rotZ: 0, scale: 1, mass: 10, fillPct: 100, cdAdd: 0, material: 'pla', color: '#a855f7' },
  }[type];
  if (!defaults) throw new Error(`Unknown component type: ${type}`);
  return deepClone({ ...base, ...defaults, ...overrides });
}

export function deepClone(o) {
  return JSON.parse(JSON.stringify(o));
}

/** Gives every component (and child) a fresh unique id. Used after duplicating. */
export function reassignIds(comp) {
  comp.id = newId(comp.type);
  (comp.children || []).forEach(reassignIds);
  return comp;
}

/* ------------------------------------------------------------------ */
/* Tree helpers                                                        */
/* ------------------------------------------------------------------ */

/** Calls fn(component, parent, index, list) for every component in the rocket. */
export function walkComponents(config, fn) {
  config.components.forEach((c, i, list) => {
    fn(c, null, i, list);
    (c.children || []).forEach((ch, j, chList) => fn(ch, c, j, chList));
  });
}

/** Finds a component by id. Returns { comp, parent, index, list } or null. */
export function findComponent(config, id) {
  let found = null;
  walkComponents(config, (comp, parent, index, list) => {
    if (!found && comp.id === id) found = { comp, parent, index, list };
  });
  return found;
}

/** All components of a type (in tree order). */
export function componentsOfType(config, type) {
  const out = [];
  walkComponents(config, c => { if (c.type === type) out.push(c); });
  return out;
}

export function isAxial(type) { return AXIAL_TYPES.includes(type); }

/**
 * Inserts a new component. Axial components go after `afterId` (or at the end).
 * Child components go into the body tube `parentId` (or the last body tube).
 * Returns the new component, or null if there is nowhere to put it.
 */
export function addComponent(config, type, { afterId = null, parentId = null, overrides = {} } = {}) {
  const comp = createComponent(type, overrides);
  if (isAxial(type)) {
    if (type === 'nosecone' && config.components.some(c => c.type === 'nosecone')) return null;
    const list = config.components;
    let idx = list.length;
    if (afterId) {
      const at = list.findIndex(c => c.id === afterId);
      if (at >= 0) idx = at + 1;
    }
    if (type === 'nosecone') idx = 0;
    // Match the diameter of the neighbour so the new part fits.
    const prev = list[idx - 1];
    const d = prev ? (prev.type === 'transition' ? prev.aftDiameter : prev.diameter) : 4.1;
    if (type === 'bodytube') comp.diameter = d;
    if (type === 'transition') { comp.foreDiameter = d; comp.aftDiameter = +(d * 0.7).toFixed(1); }
    list.splice(idx, 0, comp);
    return comp;
  }
  const tubes = config.components.filter(c => c.type === 'bodytube');
  const parent = tubes.find(t => t.id === parentId) || tubes[tubes.length - 1];
  if (!parent) return null;
  parent.children = parent.children || [];
  if (type === 'innertube') comp.diameter = Math.min(comp.diameter, +(parent.diameter * 0.8).toFixed(1));
  parent.children.push(comp);
  return comp;
}

/** Removes a component. The nose cone and the last body tube cannot be removed. */
export function removeComponent(config, id) {
  const f = findComponent(config, id);
  if (!f) return false;
  if (!f.parent) {
    if (f.comp.type === 'nosecone') return false;
    if (f.comp.type === 'bodytube' && config.components.filter(c => c.type === 'bodytube').length <= 1) return false;
  }
  f.list.splice(f.index, 1);
  return true;
}

/** Moves a component up (-1) or down (+1) inside its list. The nose cone stays first. */
export function moveComponent(config, id, dir) {
  const f = findComponent(config, id);
  if (!f) return false;
  const j = f.index + dir;
  if (j < 0 || j >= f.list.length) return false;
  if (!f.parent && (f.comp.type === 'nosecone' || f.list[j].type === 'nosecone')) return false;
  [f.list[f.index], f.list[j]] = [f.list[j], f.list[f.index]];
  return true;
}

/** Duplicates a component right after itself. */
export function duplicateComponent(config, id) {
  const f = findComponent(config, id);
  if (!f || f.comp.type === 'nosecone') return null;
  const copy = reassignIds(deepClone(f.comp));
  f.list.splice(f.index + 1, 0, copy);
  return copy;
}

/* ------------------------------------------------------------------ */
/* Imported 3D parts                                                   */
/* ------------------------------------------------------------------ */

/** Centimeters per file unit. */
export const UNIT_TO_CM = { mm: 0.1, cm: 1, m: 100, in: 2.54 };

/** Centimeters per unit of the asset geometry for a custom part (file units x scale). */
export function customScaleCm(ch, asset) {
  return (UNIT_TO_CM[ch.units || asset?.defaultUnits || 'mm'] || 0.1) * (ch.scale || 1);
}

/**
 * Size [x, y, z] in cm of an imported part after scaling and rotation (Euler XYZ, like three.js).
 * y is along the rocket axis.
 */
export function customExtent(ch, asset) {
  const s = customScaleCm(ch, asset);
  const h = asset.size.map(v => (v * s) / 2);
  const d = Math.PI / 180;
  const [ax, ay, az] = [(ch.rotX || 0) * d, (ch.rotY || 0) * d, (ch.rotZ || 0) * d];
  const rot = (v) => {
    // v' = Rx * Ry * Rz * v
    let [x, y, z] = v;
    [x, y] = [x * Math.cos(az) - y * Math.sin(az), x * Math.sin(az) + y * Math.cos(az)];
    [x, z] = [x * Math.cos(ay) + z * Math.sin(ay), -x * Math.sin(ay) + z * Math.cos(ay)];
    [y, z] = [y * Math.cos(ax) - z * Math.sin(ax), y * Math.sin(ax) + z * Math.cos(ax)];
    return [x, y, z];
  };
  const max = [0, 0, 0];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const r = rot([sx * h[0], sy * h[1], sz * h[2]]);
    for (let i = 0; i < 3; i++) max[i] = Math.max(max[i], Math.abs(r[i]));
  }
  return max.map(v => v * 2);
}

/* ------------------------------------------------------------------ */
/* Layout: absolute positions and diameters                            */
/* ------------------------------------------------------------------ */

/** Axial length of a child component (cm). */
export function childLength(ch, assets = {}) {
  switch (ch.type) {
    case 'finset': return ch.mode === 'freeform' && ch.points?.length ? Math.max(...ch.points.map(p => p[0])) - Math.min(...ch.points.map(p => p[0])) : ch.rootChord;
    case 'parachute': return ch.packedLength || 4;
    case 'custom': {
      const a = assets[ch.assetId];
      return a?.size ? customExtent(ch, a)[1] : 2;
    }
    default: return ch.length || 0;
  }
}

/**
 * Computes absolute positions (cm from the nose tip) of every component.
 * Returns { items, totalLength, maxDiameter } where each item is
 * { comp, x0, length, foreD, aftD, children: [{ comp, x0, length, parentR }] }.
 */
export function layoutRocket(config, assets = {}) {
  const list = config.components;
  // Diameter of the first explicit neighbour after index i (for automatic nose/transition fore diameters).
  const nextExplicit = (i) => {
    for (let k = i + 1; k < list.length; k++) {
      const c = list[k];
      if (c.type === 'bodytube') return c.diameter;
      if (c.type === 'transition') return c.autoForeDiameter ? null : c.foreDiameter;
    }
    return null;
  };
  const items = [];
  let x = 0, prevAft = null, maxD = 0;
  list.forEach((c, i) => {
    let foreD, aftD;
    if (c.type === 'nosecone') {
      foreD = 0;
      aftD = c.autoDiameter ? (nextExplicit(i) ?? c.diameter) : c.diameter;
    } else if (c.type === 'bodytube') {
      foreD = aftD = c.diameter;
    } else {
      foreD = c.autoForeDiameter && prevAft != null ? prevAft : c.foreDiameter;
      aftD = c.aftDiameter;
    }
    const item = { comp: c, x0: x, length: c.length, foreD, aftD, children: [] };
    for (const ch of c.children || []) {
      const len = childLength(ch, assets);
      const off = ch.offset || 0;
      const cx0 = ch.positionRef === 'bottom' ? x + c.length - len - off : x + off;
      item.children.push({ comp: ch, x0: cx0, length: len, parentR: aftD / 2 });
    }
    items.push(item);
    maxD = Math.max(maxD, foreD, aftD);
    prevAft = aftD;
    x += c.length;
  });
  return { items, totalLength: x, maxDiameter: maxD || 1 };
}

/** The tube that holds the motor: an inner tube marked as motor mount, or the last body tube. */
export function findMotorMount(layout) {
  for (const it of layout.items) {
    const mm = it.children.find(ch => ch.comp.type === 'innertube' && ch.comp.motorMount);
    if (mm) return { x0: mm.x0, length: mm.length, diameter: mm.comp.diameter };
  }
  const tubes = layout.items.filter(it => it.comp.type === 'bodytube');
  const last = tubes[tubes.length - 1] || layout.items[layout.items.length - 1];
  return { x0: last.x0, length: last.length, diameter: last.aftD };
}

/** Pressure vessel for water / CO2 rockets: the body tube styled as a PET bottle, or the last body tube. */
export function findPressureVessel(layout) {
  const tubes = layout.items.filter(it => it.comp.type === 'bodytube');
  return tubes.find(it => it.comp.style === 'refpet') || tubes[tubes.length - 1] || null;
}

/** First enabled parachute, used by the flight simulation. */
export function getRecovery(config) {
  return componentsOfType(config, 'parachute').find(p => p.enabled !== false) || null;
}

/** The nose cone (always the first axial component). */
export function getNoseCone(config) {
  return config.components.find(c => c.type === 'nosecone') || null;
}
